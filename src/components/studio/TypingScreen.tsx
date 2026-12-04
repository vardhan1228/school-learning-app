// Sentence typing: copy (or listen to) a sentence and type it. A wrong key doesn't go in, so the
// child never has to rub anything out; the on-screen keyboard shows the next key and its finger.
import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from "react";

import { api } from "../../api";
import type { Pic } from "../../pictures";
import { sounds } from "../../sounds";
import { speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import { Page, Stars } from "../ui";
import { StudioHead, StudioTile } from "./StudioHead";

const LEVELS: Record<"words" | "short" | "long", { pic: Pic; tone: string; name: string; about: string; items: string[] }> = {
  words: {
    pic: "hatch",
    tone: "green",
    name: "Words",
    about: "Short school words",
    items: ["read write play", "sing draw eat", "book pen bag", "class friend teacher", "learn run jump", "desk chair board", "red blue green", "cat dog bird"],
  },
  short: {
    pic: "chick",
    tone: "yellow",
    name: "Short sentences",
    about: "Little sentences with a full stop",
    items: [
      "I read.",
      "I write.",
      "I play with my friends.",
      "I sing a song.",
      "I draw a tree.",
      "I eat my lunch.",
      "I learn new words.",
      "My bag is red.",
      "I like my school.",
      "We sit in class.",
    ],
  },
  long: {
    pic: "eagle",
    tone: "purple",
    name: "Long sentences",
    about: "Commas, capitals and questions",
    items: [
      "At school, I read books with my class.",
      "I write my name in my notebook.",
      "We play games in the school ground.",
      "My teacher helps me learn new words.",
      "I share my crayons with my friend.",
      "We sing a song in the morning.",
      "I listen when my friend is talking.",
      "After lunch, we draw and paint pictures.",
      "I put my books back in my bag.",
      "Can I borrow your pencil, please?",
    ],
  },
} as const;
type Level = keyof typeof LEVELS;
const ROUND = 5;

// Which finger presses each key, for the colours and the hint under the keyboard.
const FINGERS = ["little", "ring", "middle", "pointer", "pointer", "middle", "ring", "little"] as const;
const ROWS = ["1234567890-", "qwertyuiop", "asdfghjkl;'", "zxcvbnm,./"];
const KEY_COLUMNS: Record<string, number> = {};
for (const row of ROWS)
  [...row].forEach((k, i) => {
    KEY_COLUMNS[k] = [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7][i];
  });
const SHIFTED: Record<string, string> = { "?": "/", "!": "1" };

const keyFor = (ch: string) => (ch === " " ? " " : (SHIFTED[ch] ?? ch.toLowerCase()));
function fingerFor(ch: string): string {
  if (ch === " ") return "either thumb";
  const col = KEY_COLUMNS[keyFor(ch)];
  if (col === undefined) return "";
  return `${col < 4 ? "left" : "right"} ${FINGERS[col]} finger`;
}
const needsShift = (ch: string) => ch in SHIFTED || (ch !== ch.toLowerCase() && ch === ch.toUpperCase());
// Phone keyboards type curly quotes and other look-alikes.
const normal = (ch: string) => ch.replace(/[‘’`]/g, "'").replace(/ /g, " ").toLowerCase();

type Result = { text: string; wpm: number; accuracy: number; seconds: number };
const starsForTyping = (accuracy: number) => (accuracy >= 95 ? 3 : accuracy >= 85 ? 2 : 1);

function pick(level: Level): string[] {
  const items = [...LEVELS[level].items];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items.slice(0, ROUND);
}

export function TypingScreen() {
  const [level, setLevel] = useState<Level | null>(null);
  const [listen, setListen] = useState(false);
  const [round, setRound] = useState<string[]>([]);
  const [results, setResults] = useState<Result[]>([]);

  const start = (l: Level) => {
    setLevel(l);
    setRound(pick(l));
    setResults([]);
  };

  if (!level) {
    return (
      <Page full>
        <StudioHead
          back={{ to: "/studio", label: "AI Studio" }}
          pic="typing"
          tone="orange"
          title="Sentence Typing"
          about={`Pick a level. You'll type ${ROUND} of them.`}
        >
          <div className="mode-toggle" role="group" aria-label="How to see the sentence">
            <button type="button" className={listen ? "chip" : "chip lit"} aria-pressed={!listen} onClick={() => setListen(false)}>
              👀 Look and type
            </button>
            <button type="button" className={listen ? "chip lit" : "chip"} aria-pressed={listen} onClick={() => setListen(true)}>
              👂 Listen and type
            </button>
          </div>
        </StudioHead>
        <section className="studio-tiles levels" aria-label="Levels">
          {(Object.keys(LEVELS) as Level[]).map((l, i) => (
            <StudioTile
              key={l}
              onClick={() => start(l)}
              pic={LEVELS[l].pic}
              tone={LEVELS[l].tone}
              name={LEVELS[l].name}
              about={LEVELS[l].about}
              stat={`“${LEVELS[l].items[0]}”`}
              delay={80 + i * 60}
            />
          ))}
        </section>
      </Page>
    );
  }

  const index = results.length;
  if (index >= round.length) {
    const wpm = Math.round(results.reduce((s, r) => s + r.wpm, 0) / results.length);
    const accuracy = Math.round(results.reduce((s, r) => s + r.accuracy, 0) / results.length);
    return (
      <Page full>
        <StudioHead
          back={{ onClick: () => setLevel(null), label: "Levels" }}
          pic={LEVELS[level].pic}
          tone={LEVELS[level].tone}
          title={LEVELS[level].name}
          about="All done! Here's how you did."
        />
        <div className="studio-stage">
          <section className="card result-card">
            <p className="emoji-xxl" aria-hidden>
              {accuracy >= 95 ? "🏆" : accuracy >= 85 ? "🎉" : "👍"}
            </p>
            <h1>All done!</h1>
            <Stars count={starsForTyping(accuracy)} size="lg" />
            <p className="lead">
              <strong>{wpm}</strong> words a minute · <strong>{accuracy}%</strong> right
            </p>
            <ul className="typing-log">
              {results.map((r, i) => (
                <li key={i}>
                  <span className="typing-log-text">{r.text}</span>
                  <span className="small muted nowrap">
                    {r.wpm} wpm · {r.accuracy}%
                  </span>
                </li>
              ))}
            </ul>
            <div className="result-actions">
              <button className="btn btn-primary btn-lg" onClick={() => start(level)}>
                Play again
              </button>
              <button className="btn btn-soft btn-lg" onClick={() => setLevel(null)}>
                Change level
              </button>
            </div>
          </section>
        </div>
      </Page>
    );
  }

  return (
    <Page full>
      <StudioHead
        back={{ onClick: () => setLevel(null), label: "Levels" }}
        pic={LEVELS[level].pic}
        tone={LEVELS[level].tone}
        title={LEVELS[level].name}
        about={`${index + 1} of ${round.length} · ${listen ? "Listen, then type what you hear." : "Type the words you see."}`}
      />
      <div className="studio-split">
        <TypeOne key={`${round.join("|")}#${index}`} text={round[index]} listen={listen} onDone={(r) => setResults((rs) => [...rs, r])} />
        <aside className="studio-aside">
          <section className="studio-panel">
            <h2>
              {listen ? "Sentence" : "Line"} {index + 1} of {round.length}
            </h2>
            <ol className="studio-steps" aria-hidden>
              {round.map((_, i) => (
                <li key={i} className={i < index ? "done" : i === index ? "now" : ""}>
                  {i < index ? "✓" : i + 1}
                </li>
              ))}
            </ol>
            {results.length > 0 && (
              <ul className="typing-log">
                {results.map((r, i) => (
                  <li key={i}>
                    <span className="typing-log-text">{r.text}</span>
                    <span className="small muted nowrap">
                      {r.wpm} wpm · {r.accuracy}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="small muted">Each key's colour shows which finger presses it. The glowing key is the next one.</p>
          </section>
        </aside>
      </div>
    </Page>
  );
}

function TypeOne({ text, listen, onDone }: { text: string; listen: boolean; onDone: (r: Result) => void }) {
  const { bumpStudio } = useApp();
  const [typed, setTyped] = useState("");
  const [errors, setErrors] = useState(0);
  const [wrong, setWrong] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const began = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const next = text[typed.length] ?? "";

  useEffect(() => {
    input.current?.focus();
    if (listen) void speak(text);
    return stopSpeaking;
  }, [text, listen]);

  // A key typed while the focus is somewhere else on the page still goes into the sentence. Tapping
  // "Hear it" used to take the focus, and then a real keyboard typed nothing (and space replayed
  // the sentence).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (result || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      input.current?.focus();
      press(e.key);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // Takes keys one at a time; a wrong one is counted and left out.
  const press = (keys: string) => {
    if (result) return;
    let done = typed;
    for (const k of keys) {
      began.current ||= performance.now();
      const want = text[done.length];
      if (want === undefined) break;
      if (normal(k) !== normal(want)) {
        setErrors((e) => e + 1);
        setWrong(true);
        setTimeout(() => setWrong(false), 260);
        sounds.wrong();
        break;
      }
      done += want;
    }
    setTyped(done);
    if (done.length === text.length) finish(done);
  };

  const finish = (done: string) => {
    const seconds = Math.max(1, (performance.now() - began.current) / 1000);
    const r: Result = {
      text: done,
      seconds: Math.round(seconds * 10) / 10,
      wpm: Math.round(done.length / 5 / (seconds / 60)),
      accuracy: Math.round((done.length / (done.length + errors)) * 100),
    };
    setResult(r);
    if (r.accuracy >= 85) sounds.right();
    void api.saveTyping(r).then(
      () => r.accuracy >= 90 && bumpStudio("typed"),
      () => {},
    );
  };

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Only new keys at the end count; rubbing out isn't needed.
    if (value.length > typed.length && value.startsWith(typed)) press(value.slice(typed.length));
    else if (value.length > typed.length) press(value.slice(-1));
  };

  return (
    <section className="card type-card">
      <div className={`type-box ${wrong ? "shake" : ""}`} onClick={() => input.current?.focus()}>
        <p className="type-text" aria-label={listen && !result ? "Hidden sentence" : text}>
          {[...text].map((ch, i) => {
            const state = i < typed.length ? "done" : i === typed.length ? "now" : "todo";
            const hide = listen && !result && i >= typed.length && /[a-z0-9]/i.test(ch);
            return (
              <span key={i} className={`ch ${state} ${ch === " " ? "space" : ""}`}>
                {hide ? "_" : ch}
              </span>
            );
          })}
        </p>
        <input
          ref={input}
          className="type-input"
          value={typed}
          onChange={onChange}
          aria-label="Type here"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          onKeyDown={(e) => e.key === "Enter" && result && onDone(result)}
        />
      </div>

      {result ? (
        <div className="type-result">
          <Stars count={starsForTyping(result.accuracy)} />
          <p className="lead">
            <strong>{result.wpm}</strong> words a minute · <strong>{result.accuracy}%</strong> right · {result.seconds}s
          </p>
          <button className="btn btn-primary btn-lg" onClick={() => onDone(result)} autoFocus>
            Next →
          </button>
        </div>
      ) : (
        <>
          <div className="row-center">
            {/* Like the on-screen keys, these leave the focus in the typing box. */}
            <button type="button" className="btn btn-soft btn-sm" onPointerDown={(e) => e.preventDefault()} onClick={() => void speak(text)}>
              🔊 Hear it
            </button>
            <button type="button" className="btn btn-soft btn-sm" onPointerDown={(e) => e.preventDefault()} onClick={() => void speak(text, { slow: true })}>
              🐢 Slowly
            </button>
            <span className="small muted">Mistakes: {errors}</span>
          </div>
          <Keyboard next={next} onKey={(k) => press(k)} />
          <p className="finger-hint" aria-live="polite">
            {next && (
              <>
                Next: <kbd>{next === " " ? "space" : next}</kbd> · use your {fingerFor(next)}
                {needsShift(next) && " (hold Shift for a capital or a ? !)"}
              </>
            )}
          </p>
        </>
      )}
    </section>
  );
}

function Keyboard({ next, onKey }: { next: string; onKey: (key: string) => void }) {
  const target = next ? keyFor(next) : "";
  const shift = next ? needsShift(next) : false;
  // Tapping keeps the focus in the typing box, so a phone keyboard doesn't flicker.
  const tap = (k: string) => (e: PointerEvent) => {
    e.preventDefault();
    // The highlighted key types what's needed, so "/" gives "?" and "q" gives "Q".
    onKey(k === target ? next : k);
  };
  return (
    <div className="keyboard" aria-hidden>
      {ROWS.map((row, r) => (
        <div key={row} className={`key-row row-${r}`}>
          {r === 3 && <span className={`key key-wide ${shift ? "next" : ""}`}>⇧</span>}
          {[...row].map((k) => (
            <button key={k} type="button" tabIndex={-1} className={`key f${KEY_COLUMNS[k]} ${k === target ? "next" : ""}`} onPointerDown={tap(k)}>
              {k}
            </button>
          ))}
          {r === 3 && <span className={`key key-wide ${shift ? "next" : ""}`}>⇧</span>}
        </div>
      ))}
      <div className="key-row">
        <button type="button" tabIndex={-1} className={`key key-space ${target === " " ? "next" : ""}`} onPointerDown={tap(" ")}>
          space
        </button>
      </div>
    </div>
  );
}
