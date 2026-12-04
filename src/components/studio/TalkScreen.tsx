// Talk with Tara: a free chat. The child speaks (or types), Tara answers out loud. With her voice
// on, it runs hands-free: Tara says hello by herself, and each time she finishes talking the mic
// opens for the child's answer and closes when they go quiet. Her reply appears as she starts to
// say it, not before (the user asked for the words and the voice together, 2026-12-04).
import { useEffect, useRef, useState, type FormEvent } from "react";

import { api } from "../../api";
import { speak, speakAll, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import type { ChatTurn } from "../../types";
import { Avatar } from "../Avatar";
import { MicButton } from "../MicButton";
import { Tara } from "../Tara";
import { Page } from "../ui";
import { StudioHead } from "./StudioHead";

const TOPICS = [
  { emoji: "🏫", text: "Let's talk about my school." },
  { emoji: "🍛", text: "I want to tell you about my favourite food." },
  { emoji: "🐘", text: "Can we talk about animals?" },
  { emoji: "⚽", text: "Let's talk about games I play." },
  { emoji: "👨‍👩‍👧", text: "I want to tell you about my family." },
  { emoji: "🪔", text: "Let's talk about festivals." },
  { emoji: "📖", text: "Can you tell me a short story?" },
];

export function TalkScreen() {
  const { user, bumpStudio } = useApp();
  const first = user.name.split(" ")[0];
  const hello = `Hi ${first}! I'm Tara. What did you do at school today?`;
  const [turns, setTurns] = useState<ChatTurn[]>([{ role: "assistant", content: hello }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [voice, setVoice] = useState(true);
  const [typed, setTyped] = useState("");
  const [listen, setListen] = useState(0);
  const bottom = useRef<HTMLDivElement>(null);
  // Longest a reply waits for her voice before it shows anyway.
  const VOICE_WAIT_MS = 8000;

  // Tara says it, then the mic opens (unless she was stopped: the child tapped, or left). It opens
  // even if her voice couldn't play, so the chat never gets stuck.
  const say = (text: string, once: boolean) => {
    if (!voice) return;
    void speakAll([{ text, once }]).then((turn) => turn && setListen((n) => n + 1));
  };

  // Braces matter: newer browsers return a promise from scrollIntoView, and React would call it.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns, busy]);
  useEffect(() => {
    say(hello, false);
    return stopSpeaking;
    // Only when the page opens: her hello.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Shows a reply when Tara starts saying it (or straight away with her voice off, or if it's
  // slow to come), then the mic opens once she has said it.
  const answer = (reply: string) =>
    new Promise<void>((shown) => {
      let out = false;
      const show = () => {
        if (out) return;
        out = true;
        clearTimeout(late);
        setTurns((t) => [...t, { role: "assistant", content: reply }]);
        shown();
      };
      const late = setTimeout(show, VOICE_WAIT_MS);
      if (!voice) return show();
      void speakAll([{ text: reply, once: true, onStart: show }]).then((turn) => {
        show();
        if (turn) setListen((n) => n + 1);
      });
    });

  const send = async (message: string, typed = false) => {
    const text = message.trim();
    if (!text || busy) return;
    stopSpeaking();
    setError("");
    const history = turns;
    setTurns([...history, { role: "user", content: text }]);
    setBusy(true);
    try {
      const { reply } = await api.talk(text, history, typed);
      bumpStudio("talks");
      await answer(reply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tara didn't catch that. Try again!");
      setTurns(history);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(typed, true);
    setTyped("");
  };

  const restart = () => {
    stopSpeaking();
    setTurns([{ role: "assistant", content: hello }]);
    setError("");
    say(hello, false);
  };

  return (
    <Page full>
      <StudioHead
        back={{ to: "/studio", label: "AI Studio" }}
        pic="roleplay"
        tone="blue"
        title="Talk with Tara"
        about={voice ? "Just talk to Tara in English. She listens after she speaks." : "Tap the microphone and say anything in English. Tara will answer you."}
      >
        <button type="button" className="btn btn-soft btn-sm" onClick={() => setVoice((v) => !v)} aria-pressed={voice}>
          {voice ? "🔊 Voice on" : "🔇 Voice off"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={restart}>
          New chat
        </button>
      </StudioHead>

      <div className="studio-split">
        <section className="card talk-card studio-main">
          <div className="chat talk-chat" aria-live="polite">
            {turns.map((t, i) => (
              <div key={i} className={t.role === "user" ? "bubble-row me" : "bubble-row"}>
                <span className={t.role === "user" ? "who" : "who who-tara"} aria-hidden>
                  {t.role === "user" ? <Avatar value={user.avatar} size="sm" /> : <Tara size={52} />}
                </span>
                <p className={t.role === "user" ? "chat-bubble me" : "chat-bubble"}>
                  {t.role === "assistant" && <span className="bubble-name">Teacher Tara</span>}
                  {t.content}
                  {t.role === "assistant" && (
                    <button type="button" className="replay" onClick={() => void speak(t.content, { once: i > 0 })} aria-label="Hear it again">
                      🔊
                    </button>
                  )}
                </p>
              </div>
            ))}
            {busy && (
              <div className="bubble-row">
                <span className="who who-tara" aria-hidden>
                  <Tara size={52} />
                </span>
                <p className="chat-bubble typing-dots" aria-label="Tara is thinking">
                  <span />
                  <span />
                  <span />
                </p>
              </div>
            )}
            <div ref={bottom} />
          </div>

          {error && <p className="feedback bad">{error}</p>}

          <MicButton
            onResult={(text) => void send(text)}
            disabled={busy}
            maxSeconds={20}
            quietMs={2200}
            label="Tap and talk to Tara"
            allowTyping={false}
            listen={listen}
            hint={[...turns].reverse().find((t) => t.role === "assistant")?.content}
          />
          <form className="talk-type" onSubmit={submit}>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Or type a message…"
              aria-label="Type a message to Tara"
              maxLength={600}
            />
            <button className="btn btn-primary" disabled={busy || !typed.trim()}>
              Send
            </button>
          </form>
        </section>
        <aside className="studio-aside">
          <section className="studio-panel">
            <h2>Ideas to talk about</h2>
            <p className="small muted">Tap one, or just say anything.</p>
            <div className="studio-ideas" role="group" aria-label="Ideas to talk about">
              {TOPICS.map((t) => (
                <button key={t.text} type="button" className="studio-idea" onClick={() => void send(t.text)} disabled={busy}>
                  <span aria-hidden>{t.emoji}</span> {t.text}
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </Page>
  );
}
