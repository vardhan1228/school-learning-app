// A listening game (listening.ts): Tara says something, the child taps the picture. 10 rounds;
// a wrong tap gets her saying it again, and only a right first tap counts. The next round's line
// loads while the child plays this one, so she speaks the moment it starts. Saved with the maths
// games, for the child, their teacher and parent.
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { api } from "../../api";
import { COLOURS, LISTEN_GAMES, LISTEN_ROUND, LISTEN_TOPIC, listenRounds, type ListenGameId, type ListenRound } from "../../listening";
import { myGrade, starsFor } from "../../maths";
import { navigate } from "../../router";
import { sounds } from "../../sounds";
import { preload, speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import { BackLink, Page, PartyPop, Stars } from "../ui";

export function ListenGame({ game }: { game: ListenGameId }) {
  const { user, bumpStudio } = useApp();
  const grade = myGrade(user.className);
  const info = LISTEN_GAMES.find((g) => g.id === game)!;
  const [rounds, setRounds] = useState<ListenRound[]>(() => listenRounds(game, grade));
  const [phase, setPhase] = useState<"ready" | "play" | "done">("ready");
  const [at, setAt] = useState(0);
  const [right, setRight] = useState(0);
  // This round: the wrong cards tapped, and whether it's been answered.
  const [missed, setMissed] = useState<string[]>([]);
  const [got, setGot] = useState(false);
  const [party, setParty] = useState(false);
  const started = useRef(0);
  const round = rounds[at];

  // The first lines load while the start card shows.
  useEffect(() => {
    rounds.slice(0, 2).forEach((r) => preload(r.say));
    return stopSpeaking;
  }, [rounds]);

  const ask = (i: number, list = rounds) => {
    setAt(i);
    setMissed([]);
    setGot(false);
    void speak(list[i].say);
    if (list[i + 1]) preload(list[i + 1].say);
  };

  const start = () => {
    setRight(0);
    setParty(false);
    started.current = performance.now();
    setPhase("play");
    ask(0);
  };

  const again = () => {
    const fresh = listenRounds(game, grade);
    setRounds(fresh);
    setRight(0);
    setParty(false);
    started.current = performance.now();
    setPhase("play");
    ask(0, fresh);
  };

  const finish = (correct: number) => {
    stopSpeaking();
    setPhase("done");
    const won = correct >= LISTEN_ROUND * 0.8;
    if (correct === LISTEN_ROUND) {
      setParty(true);
      sounds.party();
    } else sounds.finish();
    setTimeout(() => void speak(correct === LISTEN_ROUND ? "Wow! You got every one right!" : won ? "Great listening! Well done!" : "Good try! Let's listen again."), correct === LISTEN_ROUND ? 900 : 300);
    bumpStudio("maths");
    const seconds = Math.round((performance.now() - started.current) / 100) / 10;
    void api.saveMaths({ grade, topic: LISTEN_TOPIC, game, correct, total: LISTEN_ROUND, seconds, won }).catch(() => undefined);
  };

  const tap = (id: string) => {
    if (got || missed.includes(id)) return;
    if (id === round.answer) {
      sounds.right();
      setGot(true);
      const correct = right + (missed.length === 0 ? 1 : 0);
      setRight(correct);
      setTimeout(() => (at + 1 < rounds.length ? ask(at + 1) : finish(correct)), 1000);
    } else {
      sounds.wrong();
      setMissed((m) => [...m, id]);
      void speak(`Listen again. ${round.say}`);
    }
  };

  return (
    <Page>
      {party && <PartyPop emoji="👂" title="Super listener!" message={`${LISTEN_ROUND} of ${LISTEN_ROUND} right!`} onDone={() => setParty(false)} />}
      <BackLink to="/maths" label="Games" />
      <header className="talk-head">
        <span className="tutor-face" aria-hidden>
          {info.emoji}
        </span>
        <div>
          <h1>{info.name}</h1>
          <p className="muted">✨ AI game · 👂 Listening</p>
        </div>
      </header>

      {phase === "ready" && (
        <section className="card maths-ready">
          <span className="maths-ready-emoji" aria-hidden>
            {info.emoji}
          </span>
          <h2>{info.about}</h2>
          <p className="muted">Turn your sound on. Tara says it, you tap it! {LISTEN_ROUND} rounds.</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={start}>
            ▶ Play
          </button>
        </section>
      )}

      {phase === "play" && round && (
        <section className="card listen-play">
          <div className="game-board-top">
            <span className="tag">
              Round {at + 1} of {rounds.length}
            </span>
            <span className="tag good">⭐ {right}</span>
          </div>
          <div className="listen-ear">
            <button type="button" className="listen-hear" onClick={() => void speak(round.say)} aria-label="Hear it again">
              🔊
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void speak(round.say, { slow: true })}>
              🐢 Slowly
            </button>
          </div>
          {round.shown && (
            <div className="listen-shown">
              <span aria-hidden>{round.shown.emoji}</span>
              <strong>{round.shown.word}</strong>
            </div>
          )}
          <div className={`listen-choices n${round.choices.length}`} key={at}>
            {round.choices.map((c, i) => (
              <button
                key={c.id}
                type="button"
                className={`listen-choice${c.colour ? " coloured" : ""}${missed.includes(c.id) ? " miss" : ""}${got && c.id === round.answer ? " hit" : ""}`}
                style={{ ...(c.colour ? { "--card": COLOURS[c.colour] } : {}), animationDelay: `${i * 50}ms` } as CSSProperties}
                onClick={() => tap(c.id)}
                aria-label={c.colour ? `${c.word} on the ${c.colour} card` : c.word}
              >
                <span aria-hidden>{c.emoji}</span>
              </button>
            ))}
          </div>
          {got && <p className="feedback good">Yes! {round.choices.find((c) => c.id === round.answer)?.word} 🎉</p>}
        </section>
      )}

      {phase === "done" && (
        <section className="card maths-done">
          <span className="maths-ready-emoji" aria-hidden>
            {right >= LISTEN_ROUND * 0.8 ? "🏆" : "👂"}
          </span>
          <h2>{right >= LISTEN_ROUND * 0.8 ? "Great listening!" : "Good try! Listen again"}</h2>
          <Stars count={starsFor(right, LISTEN_ROUND)} size="lg" label={`${starsFor(right, LISTEN_ROUND)} of 3 stars`} />
          <p className="maths-score">
            {right} of {LISTEN_ROUND} right first time
          </p>
          <div className="row-center">
            <button type="button" className="btn btn-primary" onClick={again}>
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
