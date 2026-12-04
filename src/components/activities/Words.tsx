// New words: hear each word in a sentence, act it out, and say it. A miss gets Tara saying the
// word again, then the mic listens for another go.
import { useEffect, useState } from "react";

import { saidPhrase, saidWord, words as wordsOf } from "../../score";
import { sounds } from "../../sounds";
import { speak } from "../../speech";
import type { Activity, Finish } from "../../types";
import { MicButton, SpeakButton } from "../MicButton";

export function Words({ activity, onFinish }: { activity: Activity<"words">; onFinish: Finish }) {
  const { words } = activity.data;
  const [current, setCurrent] = useState(0);
  const [heard, setHeard] = useState<Record<number, boolean>>({});
  const [said, setSaid] = useState<Record<number, string>>({});
  const card = words[current];
  const [listen, setListen] = useState(0);

  const hear = async (i: number) => {
    if (await speak(words[i].word)) await speak(words[i].sentence);
  };

  useEffect(() => {
    // Each new card is read out once.
    void hear(current);
  }, [current]);

  const onSaid = (text: string) => {
    const ok = wordsOf(card.word).length > 1 ? saidPhrase(text, card.word) : saidWord(text, card.word);
    setSaid((s) => ({ ...s, [current]: text }));
    if (!ok) void speak(`Good try! Listen: ${card.word}. ${card.word}. Now you say it!`).then((all) => all && setListen((n) => n + 1));
    if (ok) {
      sounds.right();
      void speak(`Yes! ${card.word}!`);
      setHeard((h) => ({ ...h, [current]: true }));
      const next = words.findIndex((_, i) => i !== current && !heard[i]);
      if (next >= 0) setTimeout(() => setCurrent(next), 1100);
    }
  };

  const heardCount = Object.values(heard).filter(Boolean).length;
  const triedAll = words.every((_, i) => i in said);

  const finish = () => {
    const detail = words.map((w, i) => `${w.word}: ${heard[i] ? "✓" : said[i] ? `heard “${said[i]}”` : "skipped"}`).join(" · ");
    onFinish(Math.round((heardCount / words.length) * 100), detail);
  };

  return (
    <div className="words">
      <div className="word-grid" role="list">
        {words.map((w, i) => (
          <button
            key={w.word}
            type="button"
            role="listitem"
            className={`word-card ${i === current ? "on" : ""} ${heard[i] ? "heard" : ""}`}
            onClick={() => (i === current ? void hear(i) : setCurrent(i))}
          >
            <span className="emoji-md" aria-hidden>
              {w.emoji}
            </span>
            <span className="word">{w.word}</span>
            {heard[i] && (
              <span className="tick" aria-label="said">
                ✓
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="card-soft word-focus">
        <div className="emoji-xl" aria-hidden>
          {card.emoji}
        </div>
        <p className="big-word">{card.word}</p>
        <p className="sentence">{card.sentence}</p>
        <div className="row-center">
          <SpeakButton onClick={() => void hear(current)} />
          <SpeakButton slow label="Slow" onClick={() => void speak(card.word, { slow: true }).then(() => speak(card.sentence, { slow: true }))} />
        </div>
        <p className="act-it">🤸 Act it out, then say “{card.word}”!</p>
        <MicButton key={current} onResult={onSaid} maxSeconds={8} quietMs={1500} label={`Say “${card.word}”`} listen={listen} hint={`${card.word}. ${card.sentence}`} />
        {said[current] !== undefined && (
          <p className={heard[current] ? "feedback good" : "feedback bad"}>
            {heard[current] ? `Great! You said “${card.word}”.` : `I heard “${said[current]}”. Try saying “${card.word}” again!`}
          </p>
        )}
      </div>

      <div className="finish-row">
        <span className="muted">
          {heardCount} of {words.length} words said
        </span>
        <button className="btn btn-primary" onClick={finish} disabled={!triedAll && heardCount < words.length}>
          I'm done!
        </button>
      </div>
    </div>
  );
}
