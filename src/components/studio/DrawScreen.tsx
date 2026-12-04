// Draw & Guess: draw with the mouse or a finger, then Tara (a vision model) guesses the picture.
// Strokes are kept in 0–1 coordinates so the canvas can resize and undo can redraw them.
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";

import { api } from "../../api";
import { sounds } from "../../sounds";
import { speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import type { Drawing } from "../../types";
import { Tara } from "../Tara";
import { Page } from "../ui";
import { StudioHead } from "./StudioHead";

const IDEAS = [
  { word: "sun", emoji: "☀️" },
  { word: "house", emoji: "🏠" },
  { word: "tree", emoji: "🌳" },
  { word: "cat", emoji: "🐱" },
  { word: "apple", emoji: "🍎" },
  { word: "book", emoji: "📕" },
  { word: "ball", emoji: "⚽" },
  { word: "flower", emoji: "🌸" },
  { word: "fish", emoji: "🐟" },
  { word: "car", emoji: "🚗" },
  { word: "star", emoji: "⭐" },
  { word: "pencil", emoji: "✏️" },
  { word: "umbrella", emoji: "☂️" },
  { word: "butterfly", emoji: "🦋" },
  { word: "rainbow", emoji: "🌈" },
  { word: "boat", emoji: "⛵" },
  { word: "kite", emoji: "🪁" },
  { word: "school bag", emoji: "🎒" },
  { word: "ice cream", emoji: "🍦" },
  { word: "moon", emoji: "🌙" },
];
const COLORS = ["#1f2a44", "#e63946", "#ff8c1a", "#ffd23f", "#2bb673", "#2f80ed", "#8e5cf7", "#8b5a2b", "#ff70a6"];
const SIZES = [
  { name: "Thin", value: 0.008 },
  { name: "Medium", value: 0.016 },
  { name: "Thick", value: 0.032 },
];
const PAPER = "#ffffff";
const EXPORT_W = 640;
const EXPORT_H = 480;

type Stroke = { color: string; size: number; points: [number, number][] };

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number) {
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.size * w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const [first, ...rest] = s.points;
  if (!first) return;
  if (rest.length === 0) {
    ctx.beginPath();
    ctx.arc(first[0] * w, first[1] * h, (s.size * w) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(first[0] * w, first[1] * h);
  for (const [x, y] of rest) ctx.lineTo(x * w, y * h);
  ctx.stroke();
}

function paint(ctx: CanvasRenderingContext2D, strokes: Stroke[], w: number, h: number) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  for (const s of strokes) drawStroke(ctx, s, w, h);
}

const randomIdea = (not?: string) => {
  const choices = IDEAS.filter((i) => i.word !== not);
  return choices[Math.floor(Math.random() * choices.length)];
};

export function DrawScreen() {
  const { bumpStudio } = useApp();
  const [idea, setIdea] = useState<(typeof IDEAS)[number] | null>(() => randomIdea());
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1].value);
  const [erasing, setErasing] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Drawing | null>(null);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef<Stroke | null>(null);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;

  const redraw = useCallback(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    paint(ctx, current.current ? [...strokesRef.current, current.current] : strokesRef.current, c.width, c.height);
  }, []);

  // Keeps the canvas sharp at its on-screen size, and repaints when that changes.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
      redraw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
  }, [redraw]);

  useEffect(redraw, [strokes, redraw]);
  useEffect(() => stopSpeaking, []);

  const at = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (busy || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setResult(null);
    current.current = { color: erasing ? PAPER : color, size: erasing ? size * 2.5 : size, points: [at(e)] };
    redraw();
  };

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const s = current.current;
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!s || !c || !ctx) return;
    const r = c.getBoundingClientRect();
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    const before = s.points.length;
    for (const ev of events)
      s.points.push([Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))]);
    // Draw just the new piece; a full repaint happens when the stroke ends.
    drawStroke(ctx, { ...s, points: s.points.slice(Math.max(0, before - 1)) }, c.width, c.height);
  };

  const up = () => {
    const s = current.current;
    if (!s) return;
    current.current = null;
    setStrokes((all) => [...all, s]);
  };

  const clear = () => {
    setStrokes([]);
    setResult(null);
    setError("");
  };

  const newIdea = (free = false) => {
    stopSpeaking();
    setIdea(free ? null : randomIdea(idea?.word));
    clear();
  };

  const show = async () => {
    if (!strokes.length || busy) return;
    setBusy(true);
    setError("");
    stopSpeaking();
    const out = document.createElement("canvas");
    out.width = EXPORT_W;
    out.height = EXPORT_H;
    paint(out.getContext("2d")!, strokes, EXPORT_W, EXPORT_H);
    try {
      const { drawing } = await api.saveDrawing(idea?.word ?? "", out.toDataURL("image/png"));
      setResult(drawing);
      bumpStudio("drawings");
      if (drawing.matched) sounds.finish();
      const said = drawing.guess ? `${verdict(drawing)} ${drawing.comment}` : "I saved your picture!";
      void speak(said.trim(), { once: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send your picture. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page full>
      <StudioHead
        back={{ to: "/studio", label: "AI Studio" }}
        pic="draw"
        tone="purple"
        title="Draw & Guess"
        about="Draw with the mouse or your finger, then show Tara. Can she guess it?"
      />
      <div className="studio-draw">
        <div className="draw-idea studio-panel">
          {idea ? (
            <>
              <span className="label">Draw this</span>
              <span key={idea.word} className="idea-picture" aria-hidden>
                {idea.emoji}
              </span>
              <strong className="idea-word">
                {/^[aeiou]/.test(idea.word) ? "an" : "a"} {idea.word}
              </strong>
            </>
          ) : (
            <>
              <span className="label">Free drawing</span>
              <strong className="idea-word">Draw anything you like!</strong>
            </>
          )}
          <div className="row-center">
            <button type="button" className="btn btn-soft btn-sm" onClick={() => newIdea()}>
              🔀 New idea
            </button>
            {idea && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => newIdea(true)}>
                Free draw
              </button>
            )}
          </div>
        </div>
        <section className="card draw-card">
          <div className="draw-tools" role="toolbar" aria-label="Drawing tools">
            <div className="swatches" role="group" aria-label="Colours">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={!erasing && c === color ? "swatch on" : "swatch"}
                  style={{ background: c }}
                  aria-label={`Colour ${c}`}
                  aria-pressed={!erasing && c === color}
                  onClick={() => {
                    setColor(c);
                    setErasing(false);
                  }}
                />
              ))}
            </div>
            <div className="sizes" role="group" aria-label="Brush size">
              {SIZES.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  className={s.value === size ? "size-btn on" : "size-btn"}
                  aria-label={s.name}
                  aria-pressed={s.value === size}
                  onClick={() => setSize(s.value)}
                >
                  <span style={{ width: 6 + s.value * 500, height: 6 + s.value * 500 }} />
                </button>
              ))}
            </div>
            <div className="row-tools">
              <button
                type="button"
                className={erasing ? "btn btn-soft btn-sm on" : "btn btn-ghost btn-sm"}
                aria-pressed={erasing}
                onClick={() => setErasing((v) => !v)}
              >
                🧽 Eraser
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStrokes((s) => s.slice(0, -1))} disabled={!strokes.length}>
                ↩️ Undo
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={clear} disabled={!strokes.length}>
                🗑️ Clear
              </button>
            </div>
          </div>

          <canvas
            ref={canvas}
            className={erasing ? "draw-canvas erasing" : "draw-canvas"}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            aria-label="Drawing paper"
            role="img"
          />
        </section>
        <div className="draw-act">
          {error && <p className="feedback bad">{error}</p>}
          {result && (
            <div className={result.matched ? "draw-result good" : "draw-result"} aria-live="polite">
              <span className="tutor-face" aria-hidden>
                <Tara size={64} />
              </span>
              <div>
                <strong>{result.guess ? verdict(result) : "I saved your picture!"}</strong>
                {result.comment && <p>{result.comment}</p>}
              </div>
            </div>
          )}

          <div className="row-center">
            {result ? (
              <>
                <button className="btn btn-primary btn-lg" onClick={() => newIdea(!idea)}>
                  Draw another ✏️
                </button>
                <button className="btn btn-soft btn-lg" onClick={() => setResult(null)}>
                  Keep drawing
                </button>
              </>
            ) : (
              <button className="btn btn-primary btn-lg" onClick={() => void show()} disabled={!strokes.length || busy}>
                {busy ? "Tara is looking…" : "Show Tara 👀"}
              </button>
            )}
          </div>
        </div>
      </div>
    </Page>
  );
}

function verdict(d: Drawing): string {
  if (!d.prompt) return `I think it's ${d.guess}!`;
  return d.matched ? `Yes! I can see a ${d.prompt}!` : `Hmm, it looks like ${d.guess} to me.`;
}
