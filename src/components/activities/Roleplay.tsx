// Talk together: the child picks a part, Tara plays the other one, line by line like a chat.
import { useEffect, useRef, useState } from "react";

import { average, similarity, starsFor } from "../../score";
import { sounds } from "../../sounds";
import { speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import type { Activity, Finish } from "../../types";
import { Avatar } from "../Avatar";
import { MicButton, SpeakButton } from "../MicButton";
import { Tara } from "../Tara";
import { Stars } from "../ui";
import { Marks } from "./Repeat";

export function Roleplay({ activity, onFinish }: { activity: Activity<"roleplay">; onFinish: Finish }) {
  const { roles, lines } = activity.data;
  const { user } = useApp();
  const [mine, setMine] = useState<"A" | "B" | null>(null);
  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [said, setSaid] = useState<Record<number, string>>({});
  const bottom = useRef<HTMLDivElement>(null);
  const line = lines[index];
  const myTurn = mine !== null && line?.speaker === mine;

  // Tara reads her lines, then the chat moves on by itself.
  useEffect(() => {
    if (mine === null || !line || line.speaker === mine) return;
    let cancelled = false;
    void speak(line.text).then(() => {
      if (!cancelled) setTimeout(() => !cancelled && setIndex((i) => i + 1), 350);
    });
    return () => {
      cancelled = true;
      stopSpeaking();
    };
  }, [mine, line]);

  // Braces matter: newer browsers return a promise from scrollIntoView, and React would call it.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [index, said]);

  const finished = mine !== null && index >= lines.length;
  const reported = useRef(false);
  useEffect(() => {
    if (!finished || reported.current) return;
    reported.current = true;
    const myLines = lines.map((l, i) => ({ l, i })).filter(({ l }) => l.speaker === mine);
    onFinish(
      average(myLines.map(({ i }) => scores[i] ?? 0)),
      myLines.map(({ i }) => `“${said[i] ?? "—"}” (${scores[i] ?? 0}%)`).join(" · "),
    );
  }, [finished, lines, mine, scores, said, onFinish]);

  if (mine === null) {
    return (
      <div className="role-pick">
        <p className="lead">Which part do you want to say?</p>
        <div className="role-cards">
          {(["A", "B"] as const).map((r) => (
            <button key={r} type="button" className="role-card" onClick={() => setMine(r)}>
              <span className="emoji-lg" aria-hidden>
                {r === "A" ? "🧑" : "🧒"}
              </span>
              <span className="role-name">{roles[r]}</span>
              <span className="muted">{lines.filter((l) => l.speaker === r).length} lines</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const onSaid = (text: string) => {
    const score = Math.round(similarity(line.text, text) * 100);
    if (score >= 70) sounds.right();
    setSaid((s) => ({ ...s, [index]: text }));
    setScores((s) => ({ ...s, [index]: Math.max(s[index] ?? 0, score) }));
  };

  return (
    <div className="roleplay">
      <div className="chat">
        {lines.slice(0, Math.min(index + 1, lines.length)).map((l, i) => {
          const me = l.speaker === mine;
          return (
            <div key={i} className={me ? "bubble-row me" : "bubble-row"}>
              <span className={me ? "who" : "who who-tara"} aria-hidden>
                {me ? <Avatar value={user.avatar} size="sm" /> : <Tara size={52} />}
              </span>
              <div className={me ? "chat-bubble me" : "chat-bubble"}>
                <span className="speaker">{me ? `You (${roles[l.speaker!]})` : `Tara (${roles[l.speaker!]})`}</span>
                {me && said[i] ? <Marks target={l.text} said={said[i]} /> : <p>{l.text}</p>}
                {me && said[i] && <Stars count={starsFor(scores[i] ?? 0)} size="sm" />}
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {!finished && myTurn && (
        <div className="card-soft turn">
          <p className="label">Your turn! Say:</p>
          <p className="say-line">{line.text}</p>
          <div className="row-center">
            <SpeakButton label="Hear it first" onClick={() => void speak(line.text)} />
          </div>
          <MicButton key={index} onResult={onSaid} maxSeconds={10} label="Say your line" />
          {said[index] && (
            <button className="btn btn-primary" onClick={() => setIndex(index + 1)}>
              {index + 1 < lines.length ? "Next →" : "Finish"}
            </button>
          )}
        </div>
      )}
      {!finished && !myTurn && (
        <div className="turn waiting">
          <p className="muted">Tara is talking… listen!</p>
          <button className="link-btn small" onClick={() => setIndex(index + 1)}>
            Skip ahead
          </button>
        </div>
      )}
    </div>
  );
}
