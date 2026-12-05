// The big microphone button. Tap to talk; it stops by itself when the child goes quiet (or tap
// again). What was heard comes back through onResult. Without a mic, the child can type.
// Hands-free: each time `listen` goes up, the mic opens by itself (Tara has just finished
// talking), and closes again quietly if the child says nothing for a minute. Only real talking
// counts: louder than the room for a quarter of a second, so a click, a fan or the end of Tara's
// voice never turns into an answer, and nothing is sent when nobody spoke (the user found Tara
// saying "Sorry, I didn't catch that" before the child had said a word, 2026-12-04). If Tara can't
// make out the words, she asks once, out loud, and listens again. If the child speaks another language, Tara asks for
// English only and shows how to say it (a word, a short sentence, a full sentence), then listens.
import { useEffect, useRef, useState, type FormEvent } from "react";

import { api } from "../api";
import { Recorder, speak, speakAll, stopSpeaking } from "../speech";
import { Tara } from "./Tara";

type Props = {
  onResult: (text: string) => void;
  maxSeconds?: number;
  // How long a pause ends the recording once the child has started talking.
  quietMs?: number;
  label?: string;
  disabled?: boolean;
  // Offer "type instead" (off when the screen has its own text box).
  allowTyping?: boolean;
  listen?: number;
  // What Tara just said, or the answer the screen expects: helps hear a child's words.
  hint?: string;
};

// How long the mic waits for the child to start talking: a whole minute when it opened by itself,
// so a child who thinks first is still heard; 20 seconds after a tap.
const WAIT_AUTO_MS = 60000;
const WAIT_TAP_MS = 20000;
// Talking: louder than the room for this long.
const VOICE_MS = 250;
// Kept from just before the child started, so their first sound isn't cut off.
const LEAD_S = 0.6;
const SAY_AGAIN = "Sorry, I didn't catch that. Can you say it again?";
// How many times in a row Tara helps a child say it in English before she waits for a tap.
const ENGLISH_HELPS = 3;

type Phase = "idle" | "recording" | "working";

export function MicButton({ onResult, maxSeconds = 10, quietMs = 2000, label = "Tap and speak", disabled, allowTyping = true, listen = 0, hint = "" }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  // The child has started talking in this recording.
  const [talking, setTalking] = useState(false);
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState("");
  // Tara's help when the child spoke another language, shown while they try in English.
  const [tip, setTip] = useState("");
  const [typing, setTyping] = useState(!Recorder.supported());
  const [typed, setTyped] = useState("");
  const recorder = useRef<Recorder | null>(null);
  // Where in the recording the child started (seconds), so the silence before isn't sent.
  const from = useRef(0);
  const frame = useRef(0);
  // The latest onResult, since a recording can end several renders after it started.
  const resultRef = useRef(onResult);
  resultRef.current = onResult;
  // Tara has already asked the child to say it again since she last spoke, and how many times in
  // a row she has asked for English.
  const askedAgain = useRef(false);
  const helped = useRef(0);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      recorder.current?.cancel();
    },
    [],
  );

  const finish = async (handsFree = false) => {
    const rec = recorder.current;
    if (!rec) return;
    recorder.current = null;
    cancelAnimationFrame(frame.current);
    setPhase("working");
    let again = false;
    let help = "";
    try {
      const { text, other } = await api.transcribe(await rec.stop(from.current), { hint, auto: handsFree });
      if (text) {
        askedAgain.current = false;
        helped.current = 0;
        setTip("");
        resultRef.current(text);
      } else if (other) help = other.reply;
      else if (handsFree && !askedAgain.current) again = askedAgain.current = true;
      else setMessage("I didn't catch that. Try again, a little louder!");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setPhase("idle");
      setTalking(false);
      setLevel(0);
    }
    if (help) {
      setTip(help);
      if ((await speakAll([{ text: help, once: true }])) && ++helped.current <= ENGLISH_HELPS) void start(true);
    } else if (again) {
      if (await speak(SAY_AGAIN)) void start(true);
      else setMessage("I didn't catch that. Try again, a little louder!");
    }
  };

  const start = async (auto = false) => {
    if (recorder.current) return;
    stopSpeaking();
    setMessage("");
    const rec = new Recorder();
    try {
      await rec.start();
    } catch {
      setMessage(allowTyping ? "I can't use the microphone. Allow it in the browser, or type your answer." : "I can't use the microphone. Allow it in the browser, or type below.");
      setTyping(true);
      return;
    }
    recorder.current = rec;
    from.current = 0;
    setPhase("recording");
    setTalking(false);
    const began = performance.now();
    // The room's own sound level, learnt while nobody is talking (a fan, a TV, traffic).
    let room = -1;
    let loudSince = 0;
    let lastLoud = 0;
    let spokeAt = 0;
    let quietSince = 0;
    const tick = () => {
      if (recorder.current !== rec) return;
      const now = performance.now();
      const l = rec.level();
      setLevel(l);
      // A child who starts the moment the mic opens mustn't be taken for the room.
      if (room < 0) room = Math.min(l, 0.03);
      const loud = l > Math.min(0.4, Math.max(0.08, room * 3));
      if (!spokeAt) {
        if (loud) {
          loudSince ||= now;
          lastLoud = now;
          if (now - loudSince >= VOICE_MS) {
            spokeAt = loudSince;
            from.current = Math.max(0, (spokeAt - began) / 1000 - LEAD_S);
            setTalking(true);
          }
        } else {
          if (loudSince && now - lastLoud > 150) loudSince = 0;
          room = room * 0.97 + l * 0.03;
        }
      } else if (loud) quietSince = 0;
      else quietSince ||= now;
      setSeconds(Math.floor((now - (spokeAt || began)) / 1000));
      // Nobody talked: close without a fuss, and send nothing.
      if (!spokeAt && rec.metered && now - began > (auto ? WAIT_AUTO_MS : WAIT_TAP_MS)) {
        recorder.current = null;
        rec.cancel();
        setPhase("idle");
        setLevel(0);
        setMessage(auto ? "Tap the 🎤 when you want to talk!" : "I didn't hear anything. Tap the 🎤 and talk!");
        return;
      }
      // Without a working meter it can't tell, so it records for maxSeconds from the start.
      const tooLong = rec.metered ? spokeAt > 0 && now - spokeAt > maxSeconds * 1000 : now - began > maxSeconds * 1000;
      if (tooLong || (spokeAt && quietSince && now - quietSince > quietMs)) {
        void finish(auto);
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  // The latest start and state, for the hands-free effect below.
  const auto = useRef({ start, phase, disabled });
  auto.current = { start, phase, disabled };
  useEffect(() => {
    const { start, phase, disabled } = auto.current;
    askedAgain.current = false;
    helped.current = 0;
    if (listen && phase === "idle" && !disabled) void start(true);
  }, [listen]);

  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    onResult(typed.trim());
    setTyped("");
  };

  return (
    <div className="mic">
      <button
        type="button"
        className={`mic-btn ${phase}`}
        onClick={phase === "recording" ? () => void finish() : () => void start()}
        disabled={disabled || phase === "working"}
        aria-label={phase === "recording" ? "Stop recording" : label}
        style={{ ["--level" as string]: level.toFixed(2) }}
      >
        <span className="mic-ring" aria-hidden />
        <span className="mic-icon" aria-hidden>
          {phase === "working" ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="mic-spin">
              <path d="M21 12a9 9 0 1 1-6.2-8.6" />
            </svg>
          ) : phase === "recording" ? (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 10v2a7 7 0 0 1-14 0v-2M12 19v3" />
            </svg>
          )}
        </span>
      </button>
      <p className="mic-label" aria-live="polite">
        {phase === "recording"
          ? talking
            ? `Listening… tap ■ when you finish (${Math.max(0, maxSeconds - seconds)}s)`
            : "I'm listening… talk when you're ready!"
          : phase === "working"
            ? "Checking what you said…"
            : label}
      </p>
      {tip && (
        <p className="mic-tip" role="status">
          <Tara size={44} />
          <span>{tip}</span>
        </p>
      )}
      {message && <p className="mic-message">{message}</p>}
      {!allowTyping ? null : typing ? (
        <form className="type-instead" onSubmit={submitTyped}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type what you would say" aria-label="Type your answer" />
          <button className="btn btn-soft btn-sm">Send</button>
        </form>
      ) : (
        <button type="button" className="link-btn small" onClick={() => setTyping(true)}>
          No microphone? Type instead
        </button>
      )}
    </div>
  );
}

// A round "hear it" button.
export function SpeakButton({ onClick, label = "Listen", slow }: { onClick: () => void; label?: string; slow?: boolean }) {
  return (
    <button type="button" className={slow ? "btn btn-soft btn-sm" : "btn btn-soft"} onClick={onClick}>
      <span aria-hidden>{slow ? "🐢" : "🔊"}</span> {label}
    </button>
  );
}
