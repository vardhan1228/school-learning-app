// Present: the child talks for a while on a topic; the app counts target words and sentences,
// and Tara gives friendly feedback. Laid out so a child can tell what to do (the user asked for
// "Talk with Tutor Tara" to be made clear, 2026-12-04): three numbered steps across the top (talk,
// Tara's tips, finish), Tara on the left saying what to do now and then her tips, and on the right
// the task, the microphone, and the sentences and words to say (they light up as they're said).
// On a phone the task and the microphone come first.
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

  // 1 talk, 2 Tara's tips (or, without the tutor, how it went), 3 finish.
  const step = !said ? 1 : tutor && !feedback && !tutorError ? 2 : 3;
  const steps = ["Talk to Tara", tutor ? "Hear Tara's tips" : "See how you did", "Finish"];
  const sentences = Math.min(local?.sentences ?? 0, min);
  const used = local?.used.length ?? 0;

  // What Tara's bubble says now.
  const bubble = !said
    ? tutor
      ? "Read the task, then tap the pink microphone and talk to me. I'll listen and give you tips!"
      : "Read the task, then tap the pink microphone and talk. I'll count your sentences and words!"
    : asking
      ? "I'm listening to your talk…"
      : tutorError
        ? tutorError
        : feedback
          ? null
          : `You said ${local!.sentences} ${local!.sentences === 1 ? "sentence" : "sentences"} and used ${used} of the words. ${
              local!.score >= 70 ? "Well done!" : "Try again to say a little more!"
            }`;

  return (
    <div className="present">
      <ol className="present-steps" aria-label="Steps">
        {steps.map((name, i) => (
          <li key={name} className={i + 1 < step ? "done" : i + 1 === step ? "on" : ""} aria-current={i + 1 === step ? "step" : undefined}>
            <b aria-hidden>{i + 1 < step ? "✓" : i + 1}</b>
            {name}
          </li>
        ))}
      </ol>

      <div className="present-grid">
        <section className="present-tara" aria-live="polite">
          <span className={asking ? "present-face thinking" : "present-face"} aria-hidden>
            <Tara size={150} full />
          </span>
          <div className="present-bubble">
            {bubble !== null ? (
              <p>{bubble}</p>
            ) : (
              <>
                <p className="praise">{feedback!.praise}</p>
                {feedback!.tip && <p>{feedback!.tip}</p>}
                {feedback!.trySaying && (
                  <p className="try-saying">
                    Try saying: “{feedback!.trySaying}”{" "}
                    <button className="link-btn" onClick={() => void speak(feedback!.trySaying)} aria-label="Hear it">
                      🔊
                    </button>
                  </p>
                )}
              </>
            )}
            {tutor && said && !asking && (tutorError || !feedback) && (
              <button className="btn btn-soft btn-sm" onClick={() => void askTara(said)}>
                Ask Tara again
              </button>
            )}
          </div>
        </section>

        <section className="present-task">
          <p className="present-kicker">Your task</p>
          <p className="present-prompt">{prompt}</p>
          <div className="present-task-tools">
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void speak(prompt)}>
              <span aria-hidden>🔊</span> Hear it
            </button>
            <button className="btn btn-soft btn-sm" onClick={() => setShowExample(!showExample)} aria-expanded={showExample}>
              {showExample ? "Hide the example" : "Need an example?"}
            </button>
          </div>
          {showExample && (
            <p className="present-example">
              “{example}” <SpeakButton label="Hear it" onClick={() => void speak(example)} />
            </p>
          )}
        </section>

        <section className="present-goals" aria-label="What to say">
          <div className="present-goal">
            <p className="present-goal-head">
              <strong>
                Say {min} {min === 1 ? "sentence" : "sentences"}
              </strong>
              <span>
                {sentences} of {min}
              </span>
            </p>
            <span className="present-dots" aria-hidden>
              {Array.from({ length: min }, (_, i) => (
                <i key={i} className={i < sentences ? "on" : ""} />
              ))}
            </span>
          </div>
          <div className="present-goal">
            <p className="present-goal-head">
              <strong>Try to use {Math.min(min, targets.length)} of these words</strong>
              <span>{used} used</span>
            </p>
            <div className="target-chips" aria-label="Words to use">
              {targets.map((t) => (
                <span key={t} className={local?.used.includes(t) ? "chip lit" : "chip"}>
                  {local?.used.includes(t) && "✓ "}
                  {t}
                </span>
              ))}
            </div>
          </div>
          {hints.length > 0 && (
            <ul className="present-tips">
              {hints.map((h) => (
                <li key={h}>💡 {h}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="present-mic">
          <MicButton onResult={onSaid} maxSeconds={60} quietMs={3200} label={said ? "Tap to talk again" : "Tap and start talking"} />
          {said && (
            <div className="present-said">
              <p className="label">You said:</p>
              <p className="said">“{said}”</p>
            </div>
          )}
        </section>
      </div>

      <div className="finish-row present-finish">
        {!said && <span className="small muted">Talk to Tara first, then tap I'm done.</span>}
        <button className="btn btn-primary" onClick={() => onFinish(finalScore, said)} disabled={!said || asking}>
          I'm done!
        </button>
      </div>
    </div>
  );
}
