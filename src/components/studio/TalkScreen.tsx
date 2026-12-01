// Talk with Tara: a free chat. The child speaks (or types), Tara answers out loud.
import { useEffect, useRef, useState, type FormEvent } from "react";

import { api } from "../../api";
import { speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import type { ChatTurn } from "../../types";
import { Avatar } from "../Avatar";
import { MicButton } from "../MicButton";
import { Tara } from "../Tara";
import { BackLink, Page } from "../ui";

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
  const bottom = useRef<HTMLDivElement>(null);

  // Braces matter: newer browsers return a promise from scrollIntoView, and React would call it.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns, busy]);
  useEffect(() => stopSpeaking, []);

  const send = async (message: string) => {
    const text = message.trim();
    if (!text || busy) return;
    stopSpeaking();
    setError("");
    const history = turns;
    setTurns([...history, { role: "user", content: text }]);
    setBusy(true);
    try {
      const { reply } = await api.talk(text, history);
      setTurns((t) => [...t, { role: "assistant", content: reply }]);
      bumpStudio("talks");
      if (voice) void speak(reply, { once: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tara didn't catch that. Try again!");
      setTurns(history);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(typed);
    setTyped("");
  };

  const restart = () => {
    stopSpeaking();
    setTurns([{ role: "assistant", content: hello }]);
    setError("");
  };

  return (
    <Page>
      <BackLink to="/studio" label="AI Studio" />
      <header className="talk-head">
        <span className="tutor-face" aria-hidden>
          <Tara size={52} />
        </span>
        <div>
          <h1>Talk with Tara</h1>
          <p className="muted">Tap the microphone and say anything in English. Tara will answer you.</p>
        </div>
        <div className="talk-tools">
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setVoice((v) => !v)} aria-pressed={voice}>
            {voice ? "🔊 Voice on" : "🔇 Voice off"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={restart}>
            New chat
          </button>
        </div>
      </header>

      <section className="card talk-card">
        <div className="chat talk-chat" aria-live="polite">
          {turns.map((t, i) => (
            <div key={i} className={t.role === "user" ? "bubble-row me" : "bubble-row"}>
              <span className={t.role === "user" ? "who" : "who who-tara"} aria-hidden>
                {t.role === "user" ? <Avatar value={user.avatar} size="sm" /> : <Tara size={40} />}
              </span>
              <p className={t.role === "user" ? "chat-bubble me" : "chat-bubble"}>
                {t.role === "assistant" && <span className="bubble-name">Tara 🐘</span>}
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
                <Tara size={40} />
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

        {turns.length <= 2 && (
          <div className="chips topic-chips" role="group" aria-label="Ideas to talk about">
            {TOPICS.map((t) => (
              <button key={t.text} type="button" className="chip" onClick={() => void send(t.text)} disabled={busy}>
                <span aria-hidden>{t.emoji}</span> {t.text}
              </button>
            ))}
          </div>
        )}

        {error && <p className="feedback bad">{error}</p>}

        <MicButton onResult={(text) => void send(text)} disabled={busy} maxSeconds={15} quietMs={1100} label="Tap and talk to Tara" allowTyping={false} />
        <form className="talk-type" onSubmit={submit}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type a message…" aria-label="Type a message to Tara" maxLength={600} />
          <button className="btn btn-primary" disabled={busy || !typed.trim()}>
            Send
          </button>
        </form>
      </section>
    </Page>
  );
}
