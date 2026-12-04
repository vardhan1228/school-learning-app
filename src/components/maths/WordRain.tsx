// Word Rain, the typing game: 20 words fall from the sky, one after another and a little faster
// each time, and the child types each one before it lands. Three words on the ground and the
// round is over. Tara says each word as it appears; the round is saved with the maths games.
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { api } from "../../api";
import { myGrade, RAIN_FALL, RAIN_FASTEST, RAIN_GAP, RAIN_LIVES, RAIN_ROUND, RAIN_WORDS, starsFor, TYPING_GAME } from "../../maths";
import { navigate } from "../../router";
import { sounds } from "../../sounds";
import { preload, speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import { BackLink, Page, PartyPop, Stars } from "../ui";

type Drop = { id: number; text: string; lane: number; born: number; fall: number; state: "fall" | "pop" | "miss"; at: number };
type Phase = "ready" | "play" | "done";
// Where words fall, across the sky (the middle of each word, in %).
const LANES = [14, 32, 50, 68, 86];

export function WordRain() {
  const { user, bumpStudio } = useApp();
  const grade = myGrade(user.className);
  const [phase, setPhase] = useState<Phase>("ready");
  const [typed, setTyped] = useState("");
  const [voice, setVoice] = useState(true);
  const [party, setParty] = useState(false);
  const [best, setBest] = useState<number | null>(null);
  const [result, setResult] = useState({ popped: 0, total: 0, survived: false });
  // The round itself changes every frame, so it lives in a ref and the page redraws each frame.
  const round = useRef({ drops: [] as Drop[], words: [] as string[], spawned: 0, popped: 0, lives: RAIN_LIVES, next: 0, start: 0, id: 0, ended: false });
  const [, redraw] = useState(0);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const bestRef = useRef(best);
  bestRef.current = best;
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.maths().then(
      ({ best: all }) => setBest(all.find((b) => b.grade === grade && b.topic === "words" && b.game === TYPING_GAME.id)?.bestCorrect ?? null),
      () => undefined,
    );
    return stopSpeaking;
  }, []);

  const start = () => {
    const r = round.current;
    // Every word once, in a new order each round.
    r.words = [...RAIN_WORDS[grade]].sort(() => Math.random() - 0.5).slice(0, RAIN_ROUND);
    Object.assign(r, { drops: [], spawned: 0, popped: 0, lives: RAIN_LIVES, next: performance.now() + 600, start: performance.now(), ended: false });
    if (voiceRef.current) preload(r.words[0]);
    setTyped("");
    setParty(false);
    setPhase("play");
    setTimeout(() => input.current?.focus(), 50);
  };

  const finish = () => {
    const r = round.current;
    r.ended = true;
    stopSpeaking();
    const survived = r.lives > 0;
    const isBest = r.popped > (bestRef.current ?? 0);
    setResult({ popped: r.popped, total: r.spawned, survived });
    setPhase("done");
    const great = r.popped === RAIN_ROUND || (isBest && r.popped > 0);
    if (great) {
      setParty(true);
      sounds.party();
    } else sounds.finish();
    if (isBest) setBest(r.popped);
    const line = survived ? `Well done! You typed ${r.popped} words!` : `The rain got you this time. You typed ${r.popped} words. Try again!`;
    setTimeout(() => voiceRef.current && void speak(line), great ? 900 : 300);
    bumpStudio("maths");
    const seconds = Math.round((performance.now() - r.start) / 100) / 10;
    void api.saveMaths({ grade, topic: "words", game: TYPING_GAME.id, correct: r.popped, total: r.spawned, seconds, won: survived }).catch(() => undefined);
  };

  // The rain: a new word every couple of seconds, words landing, and the end of the round.
  useEffect(() => {
    if (phase !== "play") return;
    let frame = 0;
    const tick = (now: number) => {
      const r = round.current;
      if (r.ended) return;
      if (r.spawned < r.words.length && now >= r.next) {
        const text = r.words[r.spawned];
        // Not in the same place as the last two words.
        const used = r.drops.slice(-2).map((d) => d.lane);
        const lanes = LANES.map((_, i) => i).filter((i) => !used.includes(i));
        const speedUp = Math.max(RAIN_FASTEST, 1 - r.spawned * 0.011);
        r.drops.push({ id: ++r.id, text, lane: lanes[Math.floor(Math.random() * lanes.length)], born: now, fall: RAIN_FALL[grade] * speedUp, state: "fall", at: 0 });
        r.spawned++;
        r.next = now + RAIN_GAP[grade] * speedUp;
        if (voiceRef.current) void speak(text);
        // The next word's voice loads now, so Tara says it the moment it appears.
        const coming = r.words[r.spawned];
        if (voiceRef.current && coming) preload(coming);
      }
      for (const d of r.drops) {
        if (d.state === "fall" && now - d.born >= d.fall * 1000) {
          d.state = "miss";
          d.at = now;
          r.lives--;
          sounds.wrong();
        }
      }
      r.drops = r.drops.filter((d) => d.state === "fall" || now - d.at < 700);
      if (r.lives <= 0 || (r.spawned >= r.words.length && !r.drops.some((d) => d.state === "fall"))) return finish();
      redraw(now);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  // A word is caught as soon as it's typed in full; the lowest one first if two are the same.
  const type = (e: ChangeEvent<HTMLInputElement>) => {
    const r = round.current;
    const value = e.target.value.replace(/\s+/g, "").slice(0, 12);
    const match = r.drops.filter((d) => d.state === "fall" && d.text.toLowerCase() === value.toLowerCase()).sort((a, b) => a.born - b.born)[0];
    if (match) {
      match.state = "pop";
      match.at = performance.now();
      r.popped++;
      sounds.right();
      setTyped("");
    } else setTyped(value);
  };

  const r = round.current;
  const now = performance.now();
  const falling = r.drops.filter((d) => d.state === "fall");
  // Typed letters that don't start any falling word.
  const off = typed !== "" && !falling.some((d) => d.text.toLowerCase().startsWith(typed.toLowerCase()));

  return (
    <Page>
      {party && (
        <PartyPop emoji="🌈" title={result.popped === RAIN_ROUND ? "Every word!" : "New best!"} message={`${result.popped} of ${result.total} words`} onDone={() => setParty(false)} />
      )}
      <BackLink to="/maths" label="Games" />
      <header className="talk-head">
        <span className="tutor-face" aria-hidden>
          {TYPING_GAME.emoji}
        </span>
        <div>
          <h1>{TYPING_GAME.name}</h1>
          <p className="muted">✨ AI game · ⌨️ Typing</p>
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
            🌧️
          </span>
          <h2>{TYPING_GAME.about}</h2>
          <p className="muted">
            {grade === "LKG" ? "Type each letter" : "Type each word"} and it pops! {RAIN_LIVES} on the ground and the round is over.
            {best ? ` Your best: ${best} words.` : ""}
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={start}>
            ▶ Start
          </button>
        </section>
      )}

      {phase === "play" && (
        <section className="card maths-play">
          <div className="game-board-top">
            <span className="tag" aria-label={`${r.lives} of ${RAIN_LIVES} lives left`}>
              {"❤️".repeat(Math.max(0, r.lives))}
              {"🤍".repeat(RAIN_LIVES - Math.max(0, r.lives))}
            </span>
            <span className="tag good">
              {r.popped} of {RAIN_ROUND} words
            </span>
          </div>
          <div className="rain-sky" onClick={() => input.current?.focus()}>
            {r.drops.map((d) => {
              const y = d.state === "fall" ? (now - d.born) / (d.fall * 1000) : Math.min(1, (d.at - d.born) / (d.fall * 1000));
              const lead = d.state === "fall" && typed && d.text.toLowerCase().startsWith(typed.toLowerCase()) ? typed.length : 0;
              return (
                <span key={d.id} className={`rain-word ${d.state}`} style={{ left: `${LANES[d.lane]}%`, top: `calc(${y} * (100% - 2.8rem))` }}>
                  {d.state === "pop" ? (
                    "✨"
                  ) : (
                    <>
                      <b>{d.text.slice(0, lead)}</b>
                      {d.text.slice(lead)}
                    </>
                  )}
                </span>
              );
            })}
            <span className="rain-ground" aria-hidden />
          </div>
          <input
            ref={input}
            className={off ? "rain-input off" : "rain-input"}
            value={typed}
            onChange={type}
            onKeyDown={(e) => e.key === "Enter" && setTyped("")}
            placeholder={grade === "LKG" ? "Type the letter…" : "Type the word…"}
            aria-label="Type the falling word"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
          />
        </section>
      )}

      {phase === "done" && (
        <section className="card maths-done">
          <span className="maths-ready-emoji" aria-hidden>
            {result.survived ? "🌈" : "🌧️"}
          </span>
          <h2>{result.survived ? "You beat the rain!" : "The rain got you this time"}</h2>
          <Stars count={starsFor(result.popped, RAIN_ROUND)} size="lg" label={`${starsFor(result.popped, RAIN_ROUND)} of 3 stars`} />
          <p className="maths-score">
            {result.popped} of {result.total} words
          </p>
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
