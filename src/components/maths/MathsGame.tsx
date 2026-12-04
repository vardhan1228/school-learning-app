// One maths game, for the topic in the address (?topic=tables-easy), with sums for the child's class:
// - Balloon Pop: 10 sums; tap the balloon with the right answer. Only first tries count.
// - Beat the Clock: as many sums as you can in 60 seconds.
// - Maths Race: each right answer moves your car; get 10 right before Tara's car finishes.
// LKG and UKG tap their answer; from Class 1 children type it on a number pad (or the keyboard).
// Tara reads each sum aloud, and the round is saved for the child, their teacher and parent.
import { useEffect, useRef, useState } from "react";

import { api } from "../../api";
import {
  CLOCK_SECONDS,
  MATHS_GAMES,
  MIXED,
  myGrade,
  question,
  RACE_SECONDS,
  ROUND,
  starsFor,
  topicFor,
  usesPad,
  type MathsGame as Game,
  type Picture,
  type Question,
} from "../../maths";
import { navigate } from "../../router";
import { sounds } from "../../sounds";
import { preload, speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import { BackLink, Page, PartyPop, Stars } from "../ui";
import { mathsResult } from "./MathsHome";

type Phase = "ready" | "play" | "done";

export function MathsGame({ game }: { game: Game }) {
  const { user, bumpStudio } = useApp();
  const grade = myGrade(user.className);
  const topic = topicFor(grade, new URLSearchParams(location.search).get("topic") ?? MIXED.id) ?? topicFor(grade, MIXED.id)!;
  const info = MATHS_GAMES.find((g) => g.id === game)!;
  const pad = game !== "balloon" && usesPad(grade);
  const choices = grade === "LKG" ? 3 : 4;

  const [phase, setPhase] = useState<Phase>("ready");
  const [q, setQ] = useState<Question | null>(null);
  const [asked, setAsked] = useState(0);
  const [right, setRight] = useState(0);
  // Balloons tapped wrong on this question; the right one once it's popped.
  const [missed, setMissed] = useState<number[]>([]);
  const [popped, setPopped] = useState<number | null>(null);
  const [typed, setTypedState] = useState("");
  // Kept in a ref too, so two quick key presses both land.
  const typedRef = useRef("");
  const setTyped = (t: string) => {
    typedRef.current = t;
    setTypedState(t);
  };
  const [shake, setShake] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [won, setWon] = useState(false);
  const [party, setParty] = useState(false);
  const [best, setBest] = useState<{ correct: number; seconds: number | null } | null>(null);
  const [voice, setVoice] = useState(true);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const started = useRef(0);
  const ended = useRef(false);
  const firstTry = useRef(true);
  const rightRef = useRef(0);
  rightRef.current = right;

  // Small numbers come up again and again, so those lines are saved; big ones are one-off.
  const once = (text: string) => /\d{3,}/.test(text);
  const say = (text: string) => {
    if (voiceRef.current) void speak(text, { once: once(text) });
  };
  // The question after this one, made ahead so its voice can load while the child answers (the
  // user found Tara sometimes reading a sum late, 2026-12-04).
  const upcoming = useRef<Question | null>(null);

  const ask = (last?: Question) => {
    const next = upcoming.current && upcoming.current.say !== last?.say ? upcoming.current : question(topic, choices, last);
    upcoming.current = question(topic, choices, next);
    if (voiceRef.current) preload(upcoming.current.say, { once: once(upcoming.current.say) });
    setQ(next);
    setAsked((n) => n + 1);
    setMissed([]);
    setPopped(null);
    setTyped("");
    firstTry.current = true;
    say(next.say);
  };

  const start = () => {
    setRight(0);
    setAsked(0);
    setElapsed(0);
    setWon(false);
    setParty(false);
    started.current = performance.now();
    ended.current = false;
    setPhase("play");
    ask();
  };

  // The first question, ready before Play is tapped.
  useEffect(() => {
    upcoming.current = question(topic, choices);
    if (voiceRef.current) preload(upcoming.current.say, { once: once(upcoming.current.say) });
  }, []);

  // The best so far in this grade, topic and game, to beat.
  useEffect(() => {
    api.maths().then(
      ({ best: all }) => {
        const b = all.find((x) => x.grade === grade && x.topic === topic.id && x.game === game);
        setBest(b ? { correct: b.bestCorrect, seconds: b.bestSeconds } : null);
      },
      () => undefined,
    );
    return stopSpeaking;
  }, []);

  // The clock for Beat the Clock and Maths Race.
  useEffect(() => {
    if (phase !== "play" || game === "balloon") return;
    const timer = setInterval(() => setElapsed((performance.now() - started.current) / 1000), 100);
    return () => clearInterval(timer);
  }, [phase]);

  const finish = (result: { won: boolean }) => {
    // The last answer and the clock can both end a round at the same moment.
    if (ended.current) return;
    ended.current = true;
    stopSpeaking();
    setPhase("done");
    setWon(result.won);
    const seconds = (performance.now() - started.current) / 1000;
    const correct = rightRef.current;
    const total = game === "balloon" ? ROUND : Math.max(asked, correct);
    const newBest = game === "clock" ? correct > (best?.correct ?? 0) : game === "race" ? result.won && (best?.seconds == null || seconds < best.seconds) : correct > (best?.correct ?? 0);
    const great = game === "balloon" ? correct === ROUND : game === "race" ? result.won : newBest && correct > 0;
    if (great) {
      setParty(true);
      sounds.party();
    } else sounds.finish();
    const line =
      game === "balloon"
        ? `You got ${correct} out of ${ROUND} right!`
        : game === "clock"
          ? `Time's up! You did ${correct} ${correct === 1 ? "sum" : "sums"}!`
          : result.won
            ? `You won the race in ${Math.round(seconds)} seconds!`
            : `Tara's car won this time. Try again!`;
    setTimeout(() => say(line), great ? 900 : 300);
    if (newBest) setBest({ correct: Math.max(correct, best?.correct ?? 0), seconds: game === "race" ? seconds : (best?.seconds ?? null) });
    bumpStudio("maths");
    void api.saveMaths({ grade, topic: topic.id, game, correct, total, seconds: Math.round(seconds * 10) / 10, won: result.won }).catch(() => undefined);
  };

  // Time runs out: the clock stops, or Tara's car crosses the line.
  useEffect(() => {
    if (phase !== "play") return;
    if (game === "clock" && elapsed >= CLOCK_SECONDS) finish({ won: false });
    if (game === "race" && elapsed >= RACE_SECONDS[grade]) finish({ won: false });
  }, [elapsed]);

  const correctAnswer = (choice?: number) => {
    sounds.right();
    const got = rightRef.current + (firstTry.current || game !== "balloon" ? 1 : 0);
    setRight(got);
    if (choice !== undefined) setPopped(choice);
    const done = game === "balloon" ? asked >= ROUND : game === "race" ? got >= ROUND : false;
    setTimeout(
      () => {
        if (ended.current) return;
        if (done) finish({ won: game === "race" });
        else ask(q ?? undefined);
      },
      game === "balloon" ? 650 : 250,
    );
  };

  const wrongAnswer = (choice?: number) => {
    sounds.wrong();
    // The sum stays until they get it; in Balloon Pop only first tries count.
    firstTry.current = false;
    if (choice !== undefined) setMissed((m) => [...m, choice]);
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };

  const pickChoice = (c: number) => {
    if (!q || phase !== "play" || popped !== null || missed.includes(c)) return;
    if (c === q.answer) correctAnswer(c);
    else wrongAnswer(c);
  };

  // The number pad: the answer is checked as soon as it's as long as the right one.
  const press = (key: string) => {
    if (!q || phase !== "play" || popped !== null) return;
    if (key === "back") return setTyped(typedRef.current.slice(0, -1));
    const next = (typedRef.current + key).slice(0, 6);
    setTyped(next);
    if (next.length >= String(q.answer).length) {
      if (Number(next) === q.answer) {
        setPopped(q.answer);
        correctAnswer();
      } else {
        wrongAnswer();
        setTimeout(() => setTyped(""), 350);
      }
    }
  };
  useEffect(() => {
    if (!pad || phase !== "play") return;
    const key = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("back");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const left = Math.max(0, Math.ceil(CLOCK_SECONDS - elapsed));
  const taraAt = Math.min(1, elapsed / RACE_SECONDS[grade]);
  const youAt = Math.min(1, right / ROUND);

  return (
    <Page>
      {party && (
        <PartyPop
          emoji={game === "race" ? "🏁" : "🏆"}
          title={game === "race" ? "You won!" : game === "clock" ? "New best!" : "Perfect score!"}
          message={mathsResult({ game, correct: right, total: game === "balloon" ? ROUND : asked, seconds: (performance.now() - started.current) / 1000, won })}
          onDone={() => setParty(false)}
        />
      )}
      <BackLink to="/maths" label="Games" />
      <header className="talk-head">
        <span className="tutor-face" aria-hidden>
          {info.emoji}
        </span>
        <div>
          <h1>{info.name}</h1>
          <p className="muted">
            ✨ AI game · {topic.emoji} {topic.name}
          </p>
        </div>
        <div className="talk-tools">
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => {
              if (voice) stopSpeaking();
              setVoice((v) => !v);
            }}
            aria-pressed={voice}
          >
            {voice ? "🔊 Voice on" : "🔇 Voice off"}
          </button>
        </div>
      </header>

      {phase === "ready" && (
        <section className="card maths-ready">
          <span className="maths-ready-emoji" aria-hidden>
            {info.emoji}
          </span>
          <h2>{info.about}</h2>
          <p className="muted">
            {pad ? "Type the answer with the number pad or your keyboard." : "Tap the right answer."}
            {best && (game === "race" ? best.seconds != null && ` Your best: won in ${Math.round(best.seconds)} s.` : ` Your best: ${best.correct}${game === "balloon" ? ` of ${ROUND}` : " sums"}.`)}
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={start}>
            ▶ Start
          </button>
        </section>
      )}

      {phase === "play" && q && (
        <section className={`card maths-play maths-play-${game}`}>
          <div className="game-board-top">
            {game === "balloon" && (
              <span className="tag">
                Sum {asked} of {ROUND} · {right} right
              </span>
            )}
            {game === "clock" && (
              <span className={left <= 10 ? "tag maths-time low" : "tag maths-time"} aria-live="off">
                ⏱️ {left} s
              </span>
            )}
            {game === "race" && <span className="tag">{right} of {ROUND} right</span>}
            {game === "clock" && <span className="tag good">{right} right</span>}
          </div>

          {game === "race" && (
            <div className="race-track" aria-label={`Your car ${right} of ${ROUND}. Tara's car is ${Math.round(taraAt * 100)}% of the way.`}>
              <div className="race-lane">
                <span className="race-car you" style={{ left: `calc(${youAt} * (100% - 3rem))` }} aria-hidden>
                  🏎️
                </span>
                <span className="race-name">You</span>
              </div>
              <div className="race-lane">
                <span className="race-car tara" style={{ left: `calc(${taraAt} * (100% - 3rem))` }} aria-hidden>
                  🚙
                </span>
                <span className="race-name">Tara</span>
              </div>
              <span className="race-flag" aria-hidden>
                🏁
              </span>
            </div>
          )}

          {q.picture && <SumPicture picture={q.picture} />}
          <p key={q.text + asked} className={shake ? "maths-sum shake" : "maths-sum"}>
            {pad ? q.text.replace("?", "") : q.text}
            {pad && <span className={popped !== null ? "maths-typed right" : "maths-typed"}>{typed || "?"}</span>}
            <button type="button" className="replay" onClick={() => void speak(q.say, { once: /\d{3,}/.test(q.say) })} aria-label="Hear it again">
              🔊
            </button>
          </p>

          {game === "balloon" ? (
            <div className="balloons" key={asked}>
              {q.choices.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  className={`balloon b${i}${missed.includes(c) ? " missed" : ""}${popped === c ? " popped" : ""}`}
                  style={{ animationDelay: `${i * 0.12}s, ${0.8 + i * 0.3}s` }}
                  onClick={() => pickChoice(c)}
                  aria-label={`${c}${missed.includes(c) ? ", not this one" : ""}`}
                >
                  <span>{c}</span>
                </button>
              ))}
            </div>
          ) : pad ? (
            <div className="number-pad" role="group" aria-label="Number pad">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "back", "0"].map((k) => (
                <button key={k} type="button" className={k === "back" ? "pad-key back" : "pad-key"} onClick={() => press(k)} aria-label={k === "back" ? "Delete" : k}>
                  {k === "back" ? "⌫" : k}
                </button>
              ))}
            </div>
          ) : (
            <div className="answer-choices" role="group" aria-label="Answers">
              {q.choices.map((c) => (
                <button key={c} type="button" className={`answer-btn${missed.includes(c) ? " missed" : ""}${popped === c ? " right" : ""}`} onClick={() => pickChoice(c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {phase === "done" && (
        <section className="card maths-done">
          <span className="maths-ready-emoji" aria-hidden>
            {game === "race" ? (won ? "🏁" : "🚙") : game === "clock" ? "⏱️" : "🎈"}
          </span>
          <h2>{game === "race" ? (won ? "You won the race!" : "Tara's car won this time") : game === "clock" ? "Time's up!" : "All done!"}</h2>
          {game === "balloon" && <Stars count={starsFor(right)} size="lg" label={`${starsFor(right)} of 3 stars`} />}
          <p className="maths-score">{mathsResult({ game, correct: right, total: game === "balloon" ? ROUND : asked, seconds: (performance.now() - started.current) / 1000, won })}</p>
          {game === "race" && !won && (
            <p className="muted">
              You got {right} of {ROUND} before Tara's car finished. Try again!
            </p>
          )}
          <div className="row-center">
            <button type="button" className="btn btn-primary" onClick={start}>
              🔁 Play again
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate("/maths")}>
              Other games
            </button>
          </div>
        </section>
      )}
    </Page>
  );
}

// Pictures for the little ones: things to count, two groups to add, or some taken away.
function SumPicture({ picture: p }: { picture: Picture }) {
  const row = (n: number, gone = 0) =>
    Array.from({ length: n }, (_, i) => (
      <span key={i} className={i >= n - gone ? "pic gone" : "pic"} style={{ animationDelay: `${i * 0.04}s` }}>
        {p.emoji}
      </span>
    ));
  return (
    <div className="sum-picture" aria-hidden>
      {p.kind === "count" && <div className="pic-group">{row(p.n)}</div>}
      {p.kind === "add" && (
        <>
          <div className="pic-group">{row(p.a)}</div>
          <span className="pic-op">+</span>
          <div className="pic-group">{row(p.b)}</div>
        </>
      )}
      {p.kind === "take" && <div className="pic-group">{row(p.a, p.b)}</div>}
    </div>
  );
}
