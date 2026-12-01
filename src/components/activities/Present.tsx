// Present: the child talks for a while on a topic; the app counts target words and sentences,
// and Tara gives friendly feedback.
import { useState } from "react";

import { api } from "../../api";
import { presentScore } from "../../score";
import { sounds } from "../../sounds";
import { speak } from "../../speech";
import type { Activity, Feedback, Finish } from "../../types";
import { MicButton, SpeakButton } from "../MicButton";
import { Tara } from "../Tara";

export function Present({ activity, onFinish }: { activity: Activity<"present">; onFinish: Finish }) {
  const { prompt, example, hints, targets, min, tutor } = activity.data;
  const [said, setSaid] = useState("");
  const [showExample, setShowExample] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [asking, setAsking] = useState(false);
  const [tutorError, setTutorError] = useState("");
  const local = said ? presentScore(said, targets, min) : null;
  const finalScore = local ? (feedback ? Math.round((local.score + feedback.score) / 2) : local.score) : 0;

  const askTara = async (text: string) => {
    setAsking(true);
    setTutorError("");
    try {
      const f = await api.tutor(activity.id, text);
      setFeedback(f);
      void speak(`${f.praise} ${f.tip}`);
    } catch (e) {
      setTutorError(e instanceof Error ? e.message : "Tara is busy right now.");
    } finally {
      setAsking(false);
    }
  };

  const onSaid = (text: string) => {
    setSaid(text);
    setFeedback(null);
    if (presentScore(text, targets, min).score >= 70) sounds.right();
    if (tutor) void askTara(text);
  };

  return (
    <div className="present">
      <div className="card-soft prompt-card">
        <p className="prompt">{prompt}</p>
        <ul className="hints">
          {hints.map((h) => (
            <li key={h}>💡 {h}</li>
          ))}
        </ul>
        <div className="row-center">
          <button className="btn btn-soft btn-sm" onClick={() => setShowExample(!showExample)} aria-expanded={showExample}>
            {showExample ? "Hide the example" : "Need an example?"}
          </button>
          {showExample && <SpeakButton label="Hear it" onClick={() => void speak(example)} />}
        </div>
        {showExample && <p className="example">“{example}”</p>}
      </div>

      <div className="target-chips" aria-label="Words to use">
        {targets.map((t) => (
          <span key={t} className={local?.used.includes(t) ? "chip lit" : "chip"}>
            {t}
          </span>
        ))}
      </div>

      <MicButton onResult={onSaid} maxSeconds={60} quietMs={3200} label={said ? "Tap to try again" : "Tap and start talking"} />

      {said && local && (
        <div className="card-soft said-card">
          <p className="label">You said:</p>
          <p className="said">“{said}”</p>
          <p className="muted">
            {local.used.length} key {local.used.length === 1 ? "word" : "words"} · {local.sentences} of {min} sentences
          </p>
        </div>
      )}

      {said && (asking || feedback || tutorError || !tutor) && (
        <div className="tara-card" aria-live="polite">
          <span className="tutor-face" aria-hidden>
            <Tara size={64} />
          </span>
          <div>
            {asking && <p className="muted">Tara is listening to your talk…</p>}
            {feedback && (
              <>
                <p className="praise">{feedback.praise}</p>
                {feedback.tip && <p>{feedback.tip}</p>}
                {feedback.trySaying && (
                  <p className="try-saying">
                    Try saying: “{feedback.trySaying}”{" "}
                    <button className="link-btn" onClick={() => void speak(feedback.trySaying)} aria-label="Hear it">
                      🔊
                    </button>
                  </p>
                )}
              </>
            )}
            {tutorError && <p className="feedback bad">{tutorError}</p>}
            {!asking && !feedback && (
              <button className="btn btn-soft btn-sm" onClick={() => void askTara(said)}>
                Ask Tara what she thinks
              </button>
            )}
          </div>
        </div>
      )}

      <div className="finish-row">
        <button className="btn btn-primary" onClick={() => onFinish(finalScore, said)} disabled={!said || asking}>
          I'm done!
        </button>
      </div>
    </div>
  );
}
