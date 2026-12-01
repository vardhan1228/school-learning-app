// Picture quizzes and listening games: one question at a time, tap the answer.
import { useEffect, useMemo, useRef, useState } from "react";

import { sounds } from "../../sounds";
import { speak } from "../../speech";
import type { Activity, Finish } from "../../types";
import { SpeakButton } from "../MicButton";

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function Quiz({ activity, onFinish }: { activity: Activity<"quiz"> | Activity<"listen">; onFinish: Finish }) {
  const { questions, shuffle } = activity.data;
  const listening = activity.kind === "listen";
  const order = useMemo(() => questions.map((q) => (shuffle === false ? q.options.map((_, i) => i) : shuffled(q.options.length))), [questions, shuffle]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const answers = useRef<{ ok: boolean; text: string }[]>([]);
  const q = questions[index];

  useEffect(() => {
    if (q.say) void speak(q.say);
  }, [q]);

  const advance = () => {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setPicked(null);
      return;
    }
    const right = answers.current.filter((a) => a.ok).length;
    const detail = answers.current.map((a, i) => `Q${i + 1} ${a.ok ? "✓" : "✗"} ${a.text}`).join(" · ");
    onFinish(Math.round((right / questions.length) * 100), detail);
  };

  const pick = (option: number) => {
    if (picked !== null) return;
    setPicked(option);
    const ok = option === q.answer;
    answers.current[index] = { ok, text: q.options[option] };
    if (ok) {
      sounds.right();
      setTimeout(advance, 900);
    } else {
      sounds.wrong();
    }
  };

  return (
    <div className="quiz">
      <div className="dots" aria-label={`Question ${index + 1} of ${questions.length}`}>
        {questions.map((_, i) => (
          <span key={i} className={i < index ? "dot done" : i === index ? "dot now" : "dot"} />
        ))}
      </div>

      <div className="question card-soft">
        {listening ? (
          <div className="listen-prompt">
            <button type="button" className="play-big" onClick={() => q.say && void speak(q.say)} aria-label="Play again">
              🔊
            </button>
            <p>What did you hear?</p>
            <SpeakButton slow label="Slow" onClick={() => q.say && void speak(q.say, { slow: true })} />
          </div>
        ) : (
          <>
            {q.emoji && (
              <div className="emoji-xl" aria-hidden>
                {q.emoji}
              </div>
            )}
            <p className="question-text">{q.prompt}</p>
          </>
        )}
      </div>

      <div className="options">
        {order[index].map((option) => {
          const state = picked === null ? "" : option === q.answer ? "right" : option === picked ? "wrong" : "faded";
          return (
            <button key={option} type="button" className={`option ${state}`} onClick={() => pick(option)} disabled={picked !== null}>
              {q.options[option]}
              {state === "right" && <span aria-label="right"> ✓</span>}
              {state === "wrong" && <span aria-label="wrong"> ✗</span>}
            </button>
          );
        })}
      </div>

      {picked !== null && picked !== q.answer && (
        <div className="feedback-row">
          <p className="feedback bad">Not quite! The answer is “{q.options[q.answer]}”.</p>
          <button className="btn btn-primary" onClick={advance}>
            {index + 1 < questions.length ? "Next question →" : "See my stars"}
          </button>
        </div>
      )}
      {picked === q.answer && <p className="feedback good">Yes! Well done! 🎉</p>}
    </div>
  );
}
