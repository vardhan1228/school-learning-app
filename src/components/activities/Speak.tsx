// Speak: look at the picture and finish the sentence out loud ("At school, I ___."). Tara says
// how it went: well done, or the right sentence and the words that were missed, and then the mic
// opens again for another try.
import { useState } from "react";

import { average, saidPhrase, similarity, wordMarks } from "../../score";
import { sounds } from "../../sounds";
import { speak } from "../../speech";
import { useApp } from "../../state";
import type { Activity, Finish } from "../../types";
import { MicButton, SpeakButton } from "../MicButton";

export function Speak({ activity, onFinish }: { activity: Activity<"speak">; onFinish: Finish }) {
  const { frame, prompts } = activity.data;
  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState<number[]>(() => prompts.map(() => 0));
  const [said, setSaid] = useState<string[]>(() => prompts.map(() => ""));
  const [hint, setHint] = useState(false);
  const [listen, setListen] = useState(0);
  const first = useApp().user.name.split(" ")[0];
  const p = prompts[index];
  const got = said[index] !== "" && saidPhrase(said[index], p.answer);
  const [before, after] = frame.split("___");

  const onSaid = (text: string) => {
    const ok = saidPhrase(text, p.answer);
    const sim = similarity(p.sentence, text);
    const score = Math.round(ok ? 60 + 40 * sim : 30 * sim);
    if (ok) sounds.right();
    setSaid((s) => s.map((v, i) => (i === index ? text : v)));
    setScores((s) => s.map((v, i) => (i === index ? Math.max(v, score) : v)));
    if (ok && sim >= 0.75) {
      void speak(`Yes! Well done, ${first}! ${p.sentence}`);
      return;
    }
    // Tara corrects: the words that were missed, the right sentence, then another try.
    const missed = wordMarks(p.sentence, text)
      .filter((m) => !m.heard)
      .map((m) => m.word.replace(/[^\p{L}\p{N}']/gu, ""))
      .filter(Boolean);
    const tip = missed.length ? `You missed ${missed.length === 1 ? "the word" : "the words"} ${missed.slice(0, 3).join(", ")}. ` : "";
    void speak(`${ok ? "Almost" : "Good try"}, ${first}! ${tip}Say it like this: ${p.sentence} Now you say it!`).then((all) => all && setListen((n) => n + 1));
  };

  const next = () => {
    if (index + 1 < prompts.length) {
      setIndex(index + 1);
      setHint(false);
    } else {
      onFinish(average(scores), prompts.map((pr, i) => `${pr.answer}: “${said[i] || "—"}”`).join(" · "));
    }
  };

  return (
    <div className="speak">
      <div className="dots">
        {prompts.map((_, i) => (
          <span key={i} className={i < index ? "dot done" : i === index ? "dot now" : "dot"} />
        ))}
      </div>
      <div className="card-soft speak-card">
        <div className="emoji-xxl" aria-hidden>
          {p.emoji}
        </div>
        <p className="frame">
          {before}
          <span className={got ? "blank filled" : "blank"}>{got || hint ? p.answer : "?"}</span>
          {after}
        </p>
        <div className="row-center">
          {!hint && !got && (
            <button className="btn btn-soft btn-sm" onClick={() => setHint(true)}>
              💡 Hint
            </button>
          )}
          {(got || hint) && <SpeakButton label="Hear it" onClick={() => void speak(p.sentence)} />}
        </div>
        <MicButton key={index} onResult={onSaid} maxSeconds={10} label="Say the whole sentence" listen={listen} hint={p.sentence} />
        {said[index] && (
          <p className={got ? "feedback good" : "feedback bad"}>
            {got ? `Yes! “${p.sentence}” 🎉` : `I heard “${said[index]}”. Try: “${p.sentence}”`}
          </p>
        )}
      </div>
      <div className="finish-row">
        <button className="btn btn-primary" onClick={next} disabled={!said[index]}>
          {index + 1 < prompts.length ? "Next picture →" : "See my stars"}
        </button>
      </div>
    </div>
  );
}
