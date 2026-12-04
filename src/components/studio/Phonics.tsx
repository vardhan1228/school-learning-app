// Phonics in AI Studio for LKG and UKG (src/phonics.ts): tap a letter to hear its sound and a word
// that starts with it, or a number to count up to it, then play a sound hunt with Tara.
import { useEffect, useRef, useState } from "react";

import { api } from "../../api";
import { myGrade, starsFor } from "../../maths";
import {
  LETTERS,
  letterLine,
  NUMBERS,
  numberLine,
  numberWord,
  PHONICS_GAMES,
  PHONICS_ROUND,
  PHONICS_TOPIC,
  phonicsRounds,
  type PhonicsGameId,
  type PhonicsRound,
} from "../../phonics";
import { Link, navigate } from "../../router";
import { sounds } from "../../sounds";
import { preload, speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import { Page, PartyPop, Stars } from "../ui";
import { StudioHead } from "./StudioHead";

export function PhonicsHome() {
  const [tab, setTab] = useState<"letters" | "numbers">("letters");
  const [said, setSaid] = useState("");
  useEffect(() => stopSpeaking, []);

  const say = (key: string, line: string) => {
    stopSpeaking();
    setSaid(key);
    void speak(line).finally(() => setSaid((k) => (k === key ? "" : k)));
  };

  return (
    <Page full>
      <StudioHead
        back={{ to: "/studio", label: "AI Studio" }}
        pic="words"
        tone="teal"
        title="Phonics: ABC & 123"
        about="Tap a card and Tara says it. Then play a game!"
      />

      <div className="phonics-tabs" role="tablist" aria-label="Letters or numbers">
        <button type="button" role="tab" aria-selected={tab === "letters"} className={tab === "letters" ? "on" : ""} onClick={() => setTab("letters")}>
          🔤 Letters
        </button>
        <button type="button" role="tab" aria-selected={tab === "numbers"} className={tab === "numbers" ? "on" : ""} onClick={() => setTab("numbers")}>
          🔢 Numbers
        </button>
      </div>

      <section className="phonics-play-row">
        {PHONICS_GAMES.filter((g) => g.id === tab).map((g) => (
          <Link key={g.id} to={`/studio/phonics/${g.id}`} className="btn btn-primary btn-lg">
            🎮 Play {g.name}
          </Link>
        ))}
      </section>

      {tab === "letters" ? (
        <section className="phonics-grid" key="letters">
          {LETTERS.map((l, i) => (
            <button
              key={l.letter}
              type="button"
              className={`phonics-card tone-${TONES[i % TONES.length]}${said === l.letter ? " saying" : ""}`}
              style={{ animationDelay: `${Math.min(i, 20) * 25}ms` }}
              onClick={() => say(l.letter, letterLine(l))}
              aria-label={`${l.letter}, says ${l.sound}, ${l.word}`}
            >
              <span className="phonics-big">
                {l.letter}
                <small>{l.letter.toLowerCase()}</small>
              </span>
              <span className="phonics-pic" aria-hidden>
                {l.emoji}
              </span>
              <span className="phonics-word">
                <b>{l.word[0]}</b>
                {l.word.slice(1)}
              </span>
            </button>
          ))}
        </section>
      ) : (
        <section className="phonics-grid numbers" key="numbers">
          {NUMBERS.map((n, i) => (
            <button
              key={n}
              type="button"
              className={`phonics-card tone-${TONES[i % TONES.length]}${said === String(n) ? " saying" : ""}`}
              style={{ animationDelay: `${i * 25}ms` }}
              onClick={() => say(String(n), numberLine(n))}
              aria-label={numberWord(n)}
            >
              <span className="phonics-big">{n}</span>
              <span className="phonics-dots" aria-hidden>
                {n > 10 && <i className="ten">10</i>}
                {Array.from({ length: n > 10 ? n - 10 : n }, (_, k) => (
                  <i key={k} />
                ))}
              </span>
              <span className="phonics-word">{numberWord(n)}</span>
            </button>
          ))}
        </section>
      )}
    </Page>
  );
}

const TONES = ["orange", "blue", "green", "pink", "purple", "teal", "yellow", "red"];

// The sound hunt: Tara says a sound (or a number) and the child taps it. 10 rounds; a wrong tap gets
// her saying it again, and only a right first tap counts.
export function PhonicsGame({ game }: { game: PhonicsGameId }) {
  const { user, bumpStudio } = useApp();
  const grade = myGrade(user.className);
  const info = PHONICS_GAMES.find((g) => g.id === game)!;
  const [rounds, setRounds] = useState<PhonicsRound[]>(() => phonicsRounds(game, grade));
  const [phase, setPhase] = useState<"ready" | "play" | "done">("ready");
  const [at, setAt] = useState(0);
  const [right, setRight] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [got, setGot] = useState(false);
  const [party, setParty] = useState(false);
  const started = useRef(0);
  const round = rounds[at];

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

  const start = (fresh = false) => {
    const list = fresh ? phonicsRounds(game, grade) : rounds;
    if (fresh) setRounds(list);
    setRight(0);
    setParty(false);
    started.current = performance.now();
    setPhase("play");
    ask(0, list);
  };

  const finish = (correct: number) => {
    stopSpeaking();
    setPhase("done");
    const won = correct >= PHONICS_ROUND * 0.8;
    if (correct === PHONICS_ROUND) {
      setParty(true);
      sounds.party();
    } else sounds.finish();
    setTimeout(
      () => void speak(correct === PHONICS_ROUND ? "Wow! You got every one right!" : won ? "Super! Well done!" : "Good try! Let's play again."),
      correct === PHONICS_ROUND ? 900 : 300,
    );
    bumpStudio("maths");
    const seconds = Math.round((performance.now() - started.current) / 100) / 10;
    void api.saveMaths({ grade, topic: PHONICS_TOPIC, game, correct, total: PHONICS_ROUND, seconds, won }).catch(() => undefined);
  };

  const tap = (choice: string) => {
    if (got || missed.includes(choice)) return;
    if (choice === round.answer) {
      sounds.right();
      setGot(true);
      const correct = right + (missed.length === 0 ? 1 : 0);
      setRight(correct);
      const letter = LETTERS.find((l) => l.letter === choice);
      void speak(letter ? `Yes! ${letter.letter} for ${letter.word}!` : `Yes! ${numberWord(Number(choice))}!`);
      setTimeout(() => (at + 1 < rounds.length ? ask(at + 1) : finish(correct)), 1600);
    } else {
      sounds.wrong();
      setMissed((m) => [...m, choice]);
      void speak(`Listen again. ${round.say}`);
    }
  };

  return (
    <Page full>
      {party && <PartyPop emoji="🌟" title="Phonics star!" message={`${PHONICS_ROUND} of ${PHONICS_ROUND} right!`} onDone={() => setParty(false)} />}
      <StudioHead
        back={{ to: "/studio/phonics", label: "Phonics" }}
        pic={game === "letters" ? "words" : "maths"}
        tone="teal"
        title={info.name}
        about="✨ AI game · Listen to Tara, then tap the right card."
      />
      <div className="studio-stage">
        {phase === "ready" && (
          <section className="card maths-ready">
            <span className="maths-ready-emoji" aria-hidden>
              {info.emoji}
            </span>
            <h2>{info.about}</h2>
            <p className="muted">Turn your sound on. {PHONICS_ROUND} rounds.</p>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => start()}>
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
            <div className={`listen-choices n${round.choices.length}`} key={at}>
              {round.choices.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  className={`listen-choice phonics-choice${missed.includes(c) ? " miss" : ""}${got && c === round.answer ? " hit" : ""}`}
                  style={{ animationDelay: `${i * 50}ms` }}
                  onClick={() => tap(c)}
                  aria-label={game === "numbers" ? numberWord(Number(c)) : `Letter ${c}`}
                >
                  {game === "letters" ? (
                    <>
                      {c}
                      <small>{c.toLowerCase()}</small>
                    </>
                  ) : (
                    c
                  )}
                </button>
              ))}
            </div>
            {got && <p className="feedback good">Yes! 🎉</p>}
          </section>
        )}

        {phase === "done" && (
          <section className="card maths-done">
            <span className="maths-ready-emoji" aria-hidden>
              {right >= PHONICS_ROUND * 0.8 ? "🏆" : info.emoji}
            </span>
            <h2>{right >= PHONICS_ROUND * 0.8 ? "Super phonics!" : "Good try! Play again"}</h2>
            <Stars count={starsFor(right, PHONICS_ROUND)} size="lg" label={`${starsFor(right, PHONICS_ROUND)} of 3 stars`} />
            <p className="maths-score">
              {right} of {PHONICS_ROUND} right first time
            </p>
            <div className="row-center">
              <button type="button" className="btn btn-primary" onClick={() => start(true)}>
                🔁 Play again
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => navigate("/studio/phonics")}>
                Back to the cards
              </button>
            </div>
          </section>
        )}
      </div>
    </Page>
  );
}
