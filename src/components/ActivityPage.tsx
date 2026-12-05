// Plays one activity, saves the result to D1, and celebrates. In a lesson set (lessons.ts) it shows
// "Lesson 3 of 8", goes on to the set's next activity, and after the last one asks whether the
// child wants more lessons or to stop. "Next" never goes to an activity the child has finished.
// Before each activity, Tara says what to do, by name ("Hey Abi! Shall we start to learn today?"
// for the first), and the activity starts when she's done.
import { useEffect, useState } from "react";

import { api } from "../api";
import { endSet, isDone, readSet } from "../lessons";
import { navigate } from "../router";
import { starsFor } from "../score";
import { sounds } from "../sounds";
import { speak, stopSpeaking } from "../speech";
import { useApp } from "../state";
import { allActivities, KINDS } from "../stats";
import type { Activity, Finish, Kind } from "../types";
import { Checklist } from "./activities/Checklist";
import { Present } from "./activities/Present";
import { Quiz } from "./activities/Quiz";
import { Repeat } from "./activities/Repeat";
import { Roleplay } from "./activities/Roleplay";
import { Speak } from "./activities/Speak";
import { Words } from "./activities/Words";
import { Tara } from "./Tara";
import { BackLink, Confetti, ErrorBox, Page, Stars } from "./ui";

function Runner({ activity, onFinish }: { activity: Activity; onFinish: Finish }) {
  switch (activity.kind) {
    case "quiz":
    case "listen":
      return <Quiz activity={activity as Activity<"quiz">} onFinish={onFinish} />;
    case "words":
      return <Words activity={activity as Activity<"words">} onFinish={onFinish} />;
    case "repeat":
      return <Repeat activity={activity as Activity<"repeat">} onFinish={onFinish} />;
    case "roleplay":
      return <Roleplay activity={activity as Activity<"roleplay">} onFinish={onFinish} />;
    case "speak":
      return <Speak activity={activity as Activity<"speak">} onFinish={onFinish} />;
    case "present":
      return <Present activity={activity as Activity<"present">} onFinish={onFinish} />;
    case "checklist":
      return <Checklist activity={activity as Activity<"checklist">} onFinish={onFinish} />;
  }
}

// What Tara says before each kind of activity (the user asked for her voice to start the lessons,
// 2026-12-04), after the child's name.
const INTRO: Record<Kind, string> = {
  speak: "complete the sentence by looking at the picture. Speak out the whole sentence, and I'll correct you!",
  repeat: "listen to me say each sentence, then say it after me. I'll help you if you miss a word!",
  words: "let's learn some new words! Listen to each word, then say it after me. I'll help you!",
  quiz: "read each question and tap the right answer.",
  listen: "listen carefully, then tap the right answer.",
  roleplay: "let's talk together! I'll say my line, then you say yours.",
  present: "it's time to talk! Read the task, tap the pink microphone and speak. Try to use the words on the screen, and I'll tell you how you did.",
  checklist: "let's check what you can do. Tap each thing you can do.",
};

// Tara says what to do; the activity starts when she has said it, or at a tap.
function Intro({ text, onDone }: { text: string; onDone: () => void }) {
  const [said, setSaid] = useState(false);
  useEffect(() => {
    let live = true;
    void speak(text).then((all) => {
      if (!live) return;
      setSaid(true);
      if (all) setTimeout(() => live && onDone(), 600);
    });
    return () => {
      live = false;
    };
  }, [text]);
  return (
    <div className="lesson-intro">
      <span className="lesson-intro-tara" aria-hidden>
        <Tara size={130} full />
      </span>
      <div className="lesson-intro-text">
        <p className="bubble bubble-in">{text}</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={onDone}>
          {said ? "Let's start! →" : "Skip →"}
        </button>
      </div>
    </div>
  );
}

const CHEERS = ["Let's try again! You can do it 💪", "Good try! Keep practising 🙂", "Great job! 🎉", "Superstar! 🌟"];

type Result = { score: number; stars: number; best: number; saving: boolean; error: string };

export function ActivityPage({ activityId }: { activityId: number }) {
  const { course, user, saveBest, progress } = useApp();
  const list = allActivities(course);
  const at = list.findIndex((l) => l.activity.id === activityId);
  const here = list[at];
  const learner = user.role !== "teacher";
  const set = learner ? readSet() : [];
  const pos = set.indexOf(activityId);
  const inSet = pos >= 0;
  const byId = (id: number) => list.find((l) => l.activity.id === id);
  // In a set: its next activity not finished yet (the last one asks for more instead). Otherwise
  // the next one in the course the child hasn't finished; teachers just go in order.
  const next = inSet
    ? set
        .slice(pos + 1)
        .filter((id) => !isDone(progress, id))
        .map(byId)
        .find(Boolean)
    : learner
      ? list.slice(at + 1).find((l) => !isDone(progress, l.activity.id))
      : list[at + 1];
  const lastInSet = inSet && !next;
  const home = user.role === "teacher" ? "/" : "/studio";
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  // The activity whose intro Tara has finished (teachers skip it).
  const [introDone, setIntroDone] = useState<number | null>(null);
  const first = user.name.split(" ")[0];

  useEffect(() => {
    setResult(null);
    setRound(0);
    return () => stopSpeaking();
  }, [activityId]);

  if (!here)
    return (
      <Page>
        <ErrorBox message="That activity doesn't exist." />
      </Page>
    );
  const { activity, period, week, unit } = here;

  const onFinish: Finish = async (score, detail) => {
    stopSpeaking();
    const stars = starsFor(score);
    const before = progress.get(activity.id)?.stars ?? 0;
    setResult({ score, stars, best: Math.max(before, stars), saving: learner, error: "" });
    if (stars >= 2) sounds.finish();
    if (!learner) return;
    try {
      const saved = await api.saveAttempt(activity.id, score, detail);
      saveBest(saved.best);
      setResult((r) => r && { ...r, saving: false, best: saved.best.stars });
    } catch (e) {
      setResult((r) => r && { ...r, saving: false, error: e instanceof Error ? e.message : "Couldn't save your stars." });
    }
  };

  return (
    <Page>
      <BackLink to={`/unit/${unit.id}`} label={`${unit.title}`} />
      <header className="activity-head">
        <span className="kind-badge">
          {KINDS[activity.kind].emoji} {KINDS[activity.kind].label}
        </span>
        {inSet && (
          <span className="set-progress" aria-label={`Lesson ${pos + 1} of ${set.length}`}>
            <strong>
              Lesson {pos + 1} of {set.length}
            </strong>
            <span className="set-dots" aria-hidden>
              {set.map((id, i) => (
                <span key={id} className={i < pos || isDone(progress, id) ? "on" : i === pos ? "now" : ""} />
              ))}
            </span>
          </span>
        )}
        <h1>{activity.title}</h1>
        <p className="muted">
          Week {week.weekNo} · Period {period.periodNo}
          {period.lab && " · 🎧 Put on your headphones"}
        </p>
        <p className="instructions">{activity.instructions}</p>
      </header>

      <div className="activity-body card">
        {learner && introDone !== activity.id ? (
          <Intro
            key={activity.id}
            text={
              !inSet || pos === 0
                ? `Hey ${first}! Shall we start to learn today? So, ${first}, ${INTRO[activity.kind]}`
                : `Now, ${first}, ${INTRO[activity.kind]}`
            }
            onDone={() => setIntroDone(activity.id)}
          />
        ) : (
          <Runner key={`${activity.id}-${round}`} activity={activity} onFinish={onFinish} />
        )}
      </div>

      {result && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="result-title">
          {result.stars >= 2 && <Confetti />}
          {lastInSet ? (
            <div className="result-card card set-done">
              <Stars count={result.stars} size="lg" />
              <h2 id="result-title">
                You finished {set.length} {set.length === 1 ? "lesson" : "lessons"}! 🎉
              </h2>
              <p className="muted">
                {activity.title}: {result.score}%{result.error && ` · ${result.error}`}
              </p>
              <p className="set-stars">
                ⭐ {set.reduce((n, id) => n + (id === activity.id ? Math.max(result.best, result.stars) : (progress.get(id)?.stars ?? 0)), 0)} stars in these
                lessons
              </p>
              <p className="set-ask">Do you want more lessons?</p>
              <div className="result-actions">
                {/* After the save, so the lesson just played can't come back in the new set. */}
                <button className="btn btn-primary btn-lg" onClick={() => navigate("/lessons")} disabled={result.saving}>
                  {result.saving ? "Saving your stars…" : "Yes, more lessons! →"}
                </button>
                <button
                  className="btn btn-soft btn-lg"
                  onClick={() => {
                    endSet();
                    navigate(home);
                  }}
                >
                  No, I'm done 🏠
                </button>
              </div>
              <button
                className="link-btn"
                onClick={() => {
                  setResult(null);
                  setRound(round + 1);
                }}
              >
                🔁 Try this one again
              </button>
            </div>
          ) : (
            <div className="result-card card">
              <Stars count={result.stars} size="lg" />
              <h2 id="result-title">{CHEERS[result.stars]}</h2>
              <p className="score">{result.score}%</p>
              {learner && (
                <p className="muted">
                  {result.saving
                    ? "Saving your stars…"
                    : result.error
                      ? result.error
                      : result.best > result.stars
                        ? `Your best is still ${result.best} stars.`
                        : "Your stars are saved!"}
                </p>
              )}
              {inSet && (
                <p className="small muted">
                  Lesson {pos + 1} of {set.length} done
                </p>
              )}
              <div className="result-actions">
                <button
                  className="btn btn-soft"
                  onClick={() => {
                    setResult(null);
                    setRound(round + 1);
                  }}
                >
                  🔁 Try again
                </button>
                {next ? (
                  <button className="btn btn-primary" onClick={() => navigate(`/activity/${next.activity.id}`)}>
                    Next: {next.activity.title} →
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={() => navigate(home)}>
                    Back home 🏠
                  </button>
                )}
              </div>
              <button className="link-btn" onClick={() => navigate(`/unit/${unit.id}`)}>
                Back to the lesson path
              </button>
            </div>
          )}
        </div>
      )}
    </Page>
  );
}
