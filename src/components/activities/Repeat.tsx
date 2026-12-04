// Listen and repeat: Tara says a line, the child says it back, and sees which words landed. Tara
// praises a good try, or says the missed words and the line again, then listens for another go.
import { useEffect, useState } from "react";

import { average, similarity, starsFor, wordMarks } from "../../score";
import { sounds } from "../../sounds";
import { speak } from "../../speech";
import { useApp } from "../../state";
import type { Activity, Finish } from "../../types";
import { MicButton, SpeakButton } from "../MicButton";
import { Stars } from "../ui";

export function Marks({ target, said }: { target: string; said: string }) {
  return (
    <p className="marks" aria-label={`You said: ${said}`}>
      {wordMarks(target, said).map((m, i) => (
        <span key={i} className={m.heard ? "mark heard" : "mark missed"}>
          {m.word}{" "}
        </span>
      ))}
    </p>
  );
}

export function Repeat({ activity, onFinish }: { activity: Activity<"repeat">; onFinish: Finish }) {
  const { lines } = activity.data;
  const [index, setIndex] = useState(0);
  const [best, setBest] = useState<number[]>(() => lines.map(() => 0));
  const [said, setSaid] = useState<string[]>(() => lines.map(() => ""));
  const line = lines[index];
  const [listen, setListen] = useState(0);
  const first = useApp().user.name.split(" ")[0];

  useEffect(() => {
    void speak(line.text);
  }, [line]);

  const onSaid = (text: string) => {
    const score = Math.round(similarity(line.text, text) * 100);
    if (score >= 70) sounds.right();
    setSaid((s) => s.map((v, i) => (i === index ? text : v)));
    setBest((b) => b.map((v, i) => (i === index ? Math.max(v, score) : v)));
    if (score >= 90) return void speak(`Perfect, ${first}!`);
    if (score >= 70) return void speak(`Great job, ${first}!`);
    const missed = wordMarks(line.text, text)
      .filter((m) => !m.heard)
      .map((m) => m.word.replace(/[^\p{L}\p{N}']/gu, ""))
      .filter(Boolean);
    const tip = missed.length ? `You missed ${missed.length === 1 ? "the word" : "the words"} ${missed.slice(0, 3).join(", ")}. ` : "";
    void speak(`Good try, ${first}! ${tip}Listen: ${line.text} Now you say it!`).then((all) => all && setListen((n) => n + 1));
  };

  const last = index === lines.length - 1;
  const finish = () => onFinish(average(best), lines.map((_, i) => `“${said[i] || "—"}” (${best[i]}%)`).join(" · "));

  return (
    <div className="repeat">
      <ol className="lines">
        {lines.map((l, i) => (
          <li key={i} className={i === index ? "line now" : i < index ? "line done" : "line"}>
            <button type="button" className="line-btn" onClick={() => setIndex(i)}>
              <span>{l.text}</span>
              {said[i] && <Stars count={starsFor(best[i])} size="sm" />}
            </button>
          </li>
        ))}
      </ol>

      <div className="card-soft repeat-focus">
        <p className="label">
          Line {index + 1} of {lines.length}
        </p>
        <p className="say-line">{line.text}</p>
        <div className="row-center">
          <SpeakButton onClick={() => void speak(line.text)} />
          <SpeakButton slow label="Slow" onClick={() => void speak(line.text, { slow: true })} />
        </div>
        <MicButton key={index} onResult={onSaid} maxSeconds={12} label="Now you say it!" listen={listen} hint={line.text} />
        {said[index] && (
          <div className="result">
            <Marks target={line.text} said={said[index]} />
            <p className={best[index] >= 70 ? "feedback good" : "feedback bad"}>
              {best[index] >= 90 ? "Perfect! 🌟" : best[index] >= 70 ? "Great job!" : "Good try! Listen again and say the grey words too."}
            </p>
          </div>
        )}
      </div>

      <div className="finish-row">
        {!last ? (
          <button className="btn btn-primary" onClick={() => setIndex(index + 1)} disabled={!said[index]}>
            Next line →
          </button>
        ) : (
          <button className="btn btn-primary" onClick={finish} disabled={!said[index]}>
            See my stars
          </button>
        )}
      </div>
    </div>
  );
}
