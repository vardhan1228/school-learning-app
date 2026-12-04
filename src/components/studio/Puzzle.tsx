// Picture Puzzle: Tara makes a new picture for this child (so no two students get the same one)
// and cuts it into 6 pieces. Tap a piece, then another, to swap them. Once the picture is whole,
// party poppers go off across the whole screen, then Tara says what it is and the child says it
// back. Groq can't paint, so the browser draws the scene from emoji (an AI painting is used if the
// server ever sends one).
import { useEffect, useRef, useState } from "react";

import { api } from "../../api";
import { shrinkImage } from "../../images";
import { saidWord } from "../../score";
import { sounds } from "../../sounds";
import { speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import type { GameState } from "../../types";
import { MicButton } from "../MicButton";
import { Page, PartyPop, Spinner } from "../ui";
import { StudioHead } from "./StudioHead";

const COLS = 3;
const ROWS = 2;
const PIECES = COLS * ROWS;

const ANIMALS: Record<string, string> = {
  elephant: "🐘",
  monkey: "🐒",
  giraffe: "🦒",
  lion: "🦁",
  tiger: "🐅",
  rabbit: "🐇",
  parrot: "🦜",
  peacock: "🦚",
  turtle: "🐢",
  duck: "🦆",
  frog: "🐸",
  cat: "🐈",
  dog: "🐕",
  cow: "🐄",
  zebra: "🦓",
  camel: "🐫",
  owl: "🦉",
  bear: "🐻",
  horse: "🐎",
  hen: "🐔",
  fish: "🐟",
  butterfly: "🦋",
};
const DOING: Record<string, string> = {
  kite: "🪁",
  book: "📖",
  mango: "🥭",
  football: "⚽",
  bicycle: "🚲",
  painting: "🎨",
  rain: "☔",
  picnic: "🧺",
  sandcastle: "🏰",
  drum: "🥁",
  flowers: "🌷",
  umbrella: "☂️",
};
// Sky, ground and the little things around, for each place.
const PLACES: Record<string, { sky: [string, string]; ground: string; things: [string, number, number, number][] }> = {
  park: {
    sky: ["#8fd3ff", "#e3f6ff"],
    ground: "#7cc96b",
    things: [
      ["🌳", 0.12, 0.55, 190],
      ["🌳", 0.9, 0.52, 160],
      ["🌼", 0.3, 0.9, 60],
      ["🌼", 0.75, 0.93, 54],
    ],
  },
  river: {
    sky: ["#9ad8ff", "#eaf8ff"],
    ground: "#86cf72",
    things: [
      ["🌿", 0.1, 0.72, 90],
      ["🪨", 0.85, 0.9, 70],
      ["🌾", 0.92, 0.66, 90],
    ],
  },
  garden: {
    sky: ["#a7dcff", "#f1fbff"],
    ground: "#79c766",
    things: [
      ["🌻", 0.1, 0.7, 110],
      ["🌷", 0.22, 0.88, 70],
      ["🌹", 0.86, 0.86, 70],
      ["🌸", 0.92, 0.66, 80],
      ["🌼", 0.6, 0.94, 56],
    ],
  },
  beach: {
    sky: ["#7ccfff", "#fff3d6"],
    ground: "#f3d89a",
    things: [
      ["🌴", 0.1, 0.5, 200],
      ["🐚", 0.82, 0.9, 60],
      ["⛱️", 0.9, 0.62, 120],
    ],
  },
  village: {
    sky: ["#9fd6ff", "#fff1dd"],
    ground: "#9bc56b",
    things: [
      ["🛖", 0.12, 0.55, 140],
      ["🏡", 0.88, 0.54, 130],
      ["🌾", 0.3, 0.9, 70],
    ],
  },
  forest: {
    sky: ["#8ccff0", "#d9f3e3"],
    ground: "#4e9e55",
    things: [
      ["🌲", 0.08, 0.5, 200],
      ["🌲", 0.92, 0.48, 210],
      ["🌳", 0.78, 0.6, 150],
      ["🍄", 0.25, 0.92, 60],
    ],
  },
  rainbow: {
    sky: ["#86ccff", "#fde8ff"],
    ground: "#83cf6f",
    things: [
      ["🌈", 0.5, 0.2, 300],
      ["🌼", 0.12, 0.88, 60],
      ["🌷", 0.88, 0.9, 60],
    ],
  },
  hill: {
    sky: ["#8fd0ff", "#fff6dc"],
    ground: "#6fbf5f",
    things: [
      ["⛰️", 0.82, 0.42, 160],
      ["🌳", 0.1, 0.56, 150],
      ["🌼", 0.7, 0.92, 56],
    ],
  },
};
const word = (list: Record<string, string>, text: string, fallback: string) => list[Object.keys(list).find((k) => text.includes(k)) ?? ""] ?? fallback;

// Draws the scene ("a camel" "flying a kite" "on a beach") as a square picture, for when Tara
// couldn't paint one.
function drawScene(scene: NonNullable<GameState["scene"]>): string {
  const size = 768;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const place = PLACES[Object.keys(PLACES).find((k) => scene.where.includes(k)) ?? "park"];
  const horizon = size * 0.58;
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, place.sky[0]);
  sky.addColorStop(1, place.sky[1]);
  c.fillStyle = sky;
  c.fillRect(0, 0, size, horizon);
  c.fillStyle = place.ground;
  if (scene.where.includes("hill")) {
    c.fillRect(0, horizon, size, size - horizon);
    c.beginPath();
    c.ellipse(size * 0.35, horizon + 20, size * 0.7, 150, 0, Math.PI, 0);
    c.fill();
  } else c.fillRect(0, horizon, size, size - horizon);
  if (scene.where.includes("beach") || scene.where.includes("river")) {
    c.fillStyle = "#4fb3e8";
    if (scene.where.includes("beach")) c.fillRect(0, horizon - 10, size, 70);
    else c.fillRect(0, size * 0.8, size, 70);
  }
  const emoji = (e: string, x: number, y: number, px: number) => {
    c.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(e, x * size, y * size);
  };
  emoji(scene.doing.includes("rain") ? "🌧️" : "☀️", 0.84, 0.13, 110);
  emoji("☁️", 0.22, 0.12, 100);
  emoji("☁️", 0.55, 0.2, 80);
  for (const [e, x, y, px] of place.things) emoji(e, x, y, px);
  emoji(word(ANIMALS, scene.animal, "🐾"), 0.43, 0.6, 300);
  emoji(word(DOING, scene.doing, "⭐"), 0.72, 0.56, 170);
  return canvas.toDataURL("image/jpeg", 0.85);
}

// The pieces in a random order that isn't already solved.
function shuffled(): number[] {
  const p = Array.from({ length: PIECES }, (_, i) => i);
  do {
    for (let i = p.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
  } while (p.every((v, i) => v === i));
  return p;
}

export function PuzzleGame() {
  const { bumpStudio } = useApp();
  const [g, setG] = useState<GameState | null>(null);
  const [error, setError] = useState("");
  // The picture the board is cut from: the shrunk copy, which is also the one the Worker keeps.
  const [picture, setPicture] = useState("");
  const loaded = picture !== "";
  // cells[i] is the piece now sitting in cell i; solved when every piece is in its own cell.
  const [cells, setCells] = useState<number[]>(shuffled);
  const [picked, setPicked] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [peek, setPeek] = useState(false);
  const [voice, setVoice] = useState(true);
  const [heard, setHeard] = useState<{ text: string; ok: boolean } | null>(null);
  const [party, setParty] = useState(false);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const solved = cells.every((p, i) => p === i);

  // Lines everyone hears (the opening, "Great speaking!") are saved and cost nothing after the
  // first time; the rest are one-off.
  const say = (text: string, keep = false) => {
    if (voiceRef.current) void speak(text, { once: !keep });
  };

  const start = async () => {
    stopSpeaking();
    setG(null);
    setError("");
    setPicture("");
    setCells(shuffled());
    setPicked(null);
    setMoves(0);
    setPeek(false);
    setHeard(null);
    setParty(false);
    try {
      const next = await api.startGame("puzzle");
      const small = next.image
        ? await shrinkImage(next.image).catch(() => next.image)
        : drawScene(next.scene ?? { animal: next.caption, doing: "", where: "" });
      setPicture(small);
      setG(next);
      say(next.say, true);
      if (small !== next.image) void api.keepPuzzlePicture(next.id, small).catch(() => undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tara couldn't make a picture. Try again!");
    }
  };
  useEffect(() => {
    void start();
    return stopSpeaking;
  }, []);

  // The last swap made the picture whole: tell the Worker, and Tara says what it is.
  useEffect(() => {
    if (!g || g.done || !solved || !loaded) return;
    setParty(true);
    sounds.party();
    api.playGame(g.id, { solved: true, moves }).then(
      (next) => {
        setG(next);
        bumpStudio("games");
        // Tara speaks once the poppers have gone off.
        setTimeout(() => say(next.say), 900);
      },
      () => setG({ ...g, done: true, won: true }),
    );
  }, [solved]);

  const tap = (cell: number) => {
    if (!g || g.done || solved) return;
    if (picked === null) return setPicked(cell);
    if (picked !== cell) {
      setCells((c) => {
        const next = [...c];
        [next[picked], next[cell]] = [next[cell], next[picked]];
        return next;
      });
      setMoves((m) => m + 1);
      sounds.right();
    }
    setPicked(null);
  };

  const showMe = async () => {
    if (!g) return;
    try {
      const next = await api.playGame(g.id, { giveUp: true });
      setG(next);
      setCells(Array.from({ length: PIECES }, (_, i) => i));
      say(next.say);
    } catch {
      // The board stays as it is.
    }
  };

  // "A monkey reading a book in a garden." -> the child should say "monkey".
  const animal = g?.caption.split(" ")[1] ?? "";
  const check = (text: string) => {
    const ok = saidWord(text, animal);
    setHeard({ text, ok });
    if (ok) {
      sounds.right();
      say("Great speaking!", true);
    }
  };

  const right = cells.filter((p, i) => p === i).length;
  return (
    <Page full>
      {party && (
        <PartyPop title="You did it!" message={`You solved the puzzle in ${moves} ${moves === 1 ? "move" : "moves"}!`} onDone={() => setParty(false)} />
      )}
      <StudioHead
        back={{ to: "/studio/games", label: "AI Games" }}
        pic="quiz"
        tone="yellow"
        title="Picture Puzzle"
        about="Tap a piece, then tap another piece to swap them. Make the whole picture!"
      >
        <button type="button" className="btn btn-soft btn-sm" onClick={() => setVoice((v) => !v)} aria-pressed={voice}>
          {voice ? "🔊 Voice on" : "🔇 Voice off"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void start()} disabled={!g && !error}>
          New picture
        </button>
      </StudioHead>
      <div className="studio-play">
        <div className="studio-play-main">
          {error && (
            <p className="feedback bad">
              {error}{" "}
              <button type="button" className="link-btn" onClick={() => void start()}>
                Try again
              </button>
            </p>
          )}

          {(!g || !loaded) && !error && (
            <section className="card puzzle-wait">
              <span className="paint-brush" aria-hidden>
                🎨
              </span>
              <Spinner label="Tara is making a new picture just for you…" />
            </section>
          )}

          {g && loaded && (
            <section className={g.done ? "card puzzle-card done" : "card puzzle-card"}>
              <div className="game-board-top">
                <span className="tag">
                  {PIECES} pieces · {moves} {moves === 1 ? "move" : "moves"}
                </span>
                <span className="small muted">{g.done ? (g.won ? "Solved!" : "Here's the picture") : `${right} of ${PIECES} in the right place`}</span>
              </div>
              <div className={solved ? "puzzle solved" : "puzzle"} role="group" aria-label="Puzzle pieces">
                {cells.map((piece, cell) => (
                  <button
                    key={cell}
                    type="button"
                    className={`piece${picked === cell ? " picked" : ""}${piece === cell && !solved ? " home" : ""}`}
                    style={{
                      backgroundImage: `url(${picture})`,
                      backgroundPosition: `${((piece % COLS) / (COLS - 1)) * 100}% ${(Math.floor(piece / COLS) / (ROWS - 1)) * 100}%`,
                    }}
                    aria-label={`Piece ${piece + 1}${piece === cell ? ", in the right place" : ""}`}
                    aria-pressed={picked === cell}
                    disabled={g.done}
                    onClick={() => tap(cell)}
                  />
                ))}
                {peek && !g.done && <img className="puzzle-peek" src={picture} alt="The whole picture" />}
              </div>
              {!g.done && (
                <div className="row-center puzzle-tools">
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => setPeek((p) => !p)} aria-pressed={peek}>
                    {peek ? "🙈 Hide the picture" : "👀 Peek at the picture"}
                  </button>
                  <button type="button" className="link-btn small" onClick={() => void showMe()}>
                    Show me the answer
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
        <aside className="studio-play-side">
          {g?.done && g.caption && (
            <section className="card puzzle-end">
              <p className="label">What's in the picture?</p>
              <p className="puzzle-caption">
                {g.caption}
                <button type="button" className="replay" onClick={() => void speak(g.caption)} aria-label="Hear it">
                  🔊
                </button>
              </p>
              <p className="muted">
                Now you say it, like “I see {/^[aeiou]/i.test(animal) ? "an" : "a"} {animal}!”
              </p>
              <MicButton
                onResult={check}
                maxSeconds={10}
                quietMs={1800}
                label="Tap and say what you see"
                hint={`What's in the picture? I see ${/^[aeiou]/i.test(animal) ? "an" : "a"} ${animal}.`}
              />
              {heard && (
                <p className={heard.ok ? "feedback good" : "feedback bad"}>
                  {heard.ok ? `🌟 Great speaking! You said “${heard.text}”.` : `I heard “${heard.text}”. Try again and say “${animal}”.`}
                </p>
              )}
              <div className="row-center">
                <button type="button" className="btn btn-primary" onClick={() => void start()}>
                  🧩 New picture
                </button>
              </div>
            </section>
          )}
          {!g?.done && (
            <section className="studio-panel">
              <h2>How to play</h2>
              <ol className="studio-how">
                <li>Tap a piece, then tap another one to swap them.</li>
                <li>A piece in the right place gets a green line.</li>
                <li>Stuck? Peek at the whole picture.</li>
                <li>When it's done, say what you see!</li>
              </ol>
            </section>
          )}
        </aside>
      </div>
    </Page>
  );
}
