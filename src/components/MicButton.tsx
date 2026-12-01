// The big microphone button. Tap to talk; it stops by itself when the child goes quiet (or tap
// again). What was heard comes back through onResult. Without a mic, the child can type.
// Hands-free: each time `listen` goes up, the mic opens by itself (Tara has just finished
// talking), and closes again quietly if the child says nothing. If Tara can't make out the words,
// she asks once, out loud, and listens again. If the child speaks another language, Tara asks for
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
};

// How long the mic waits, when it opened by itself, for the child to start talking.
const WAIT_MS = 12000;
const SAY_AGAIN = "Sorry, I didn't catch that. Can you say it again?";
// How many times in a row Tara helps a child say it in English before she waits for a tap.
const ENGLISH_HELPS = 3;

type Phase = "idle" | "recording" | "working";

export function MicButton({ onResult, maxSeconds = 10, quietMs = 1600, label = "Tap and speak", disabled, allowTyping = true, listen = 0 }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState("");
  // Tara's help when the child spoke another language, shown while they try in English.
  const [tip, setTip] = useState("");
  const [typing, setTyping] = useState(!Recorder.supported());
  const [typed, setTyped] = useState("");
  const recorder = useRef<Recorder | null>(null);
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
      const { text, other } = await api.transcribe(await rec.stop());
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
    setPhase("recording");
    const began = performance.now();
    let spoke = false;
    let quietSince = 0;
    const tick = () => {
      if (recorder.current !== rec) return;
      const now = performance.now();
      const l = rec.level();
      setLevel(l);
      setSeconds(Math.floor((now - began) / 1000));
      if (l > 0.08) {
        spoke = true;
        quietSince = 0;
      } else if (spoke) {
        quietSince ||= now;
      }
      // Opened by itself and nobody spoke: close again without a fuss.
      if (auto && !spoke && now - began > WAIT_MS && rec.metered) {
        recorder.current = null;
        rec.cancel();
        setPhase("idle");
        setLevel(0);
        return;
      }
      if (now - began > maxSeconds * 1000 || (spoke && quietSince && now - quietSince > quietMs)) {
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
          {phase === "working" ? "⏳" : phase === "recording" ? "■" : "🎤"}
        </span>
      </button>
      <p className="mic-label" aria-live="polite">
        {phase === "recording" ? `Listening… tap ■ when you finish (${maxSeconds - seconds}s)` : phase === "working" ? "Checking what you said…" : label}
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
