// The world behind every page: a sunny cartoon forest. Sky and sun at the top, rows of round
// trees, big trees framing the sides, grass with flowers and mushrooms, and butterflies. A soft
// light in the middle (a clearing) keeps the page easy to read. Drawn once, fixed behind the app.
import type { CSSProperties } from "react";

// Rounded tree tops along the horizon.
function treeLine(y: number, step: number, rise: number): string {
  let d = `M0 ${y}`;
  for (let x = 0; x < 1440; x += step) {
    const up = rise * (0.7 + (((x * 37) % 23) / 23) * 0.6);
    d += ` Q${x + step / 2} ${y - up} ${x + step} ${y}`;
  }
  return `${d} L1440 900 L0 900 Z`;
}

const MID_TREES = [
  { x: 330, y: 640, r: 54 },
  { x: 470, y: 660, r: 42 },
  { x: 610, y: 630, r: 48 },
  { x: 860, y: 650, r: 44 },
  { x: 990, y: 630, r: 56 },
  { x: 1120, y: 660, r: 40 },
];
const PINES = [
  { x: 400, y: 700, s: 1 },
  { x: 760, y: 690, s: 1.15 },
  { x: 1060, y: 705, s: 0.9 },
];
const FLOWERS = [
  { x: 240, y: 842, c: "#ff7eb6" },
  { x: 420, y: 812, c: "#ffd23f" },
  { x: 520, y: 858, c: "#b794f6" },
  { x: 700, y: 828, c: "#fff" },
  { x: 880, y: 850, c: "#ff7eb6" },
  { x: 1010, y: 818, c: "#ffd23f" },
  { x: 1180, y: 852, c: "#b794f6" },
  { x: 1330, y: 868, c: "#fff" },
  { x: 120, y: 880, c: "#ffd23f" },
  { x: 640, y: 884, c: "#ff7eb6" },
];

function RoundTree({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <rect x={x - r * 0.14} y={y - r * 0.2} width={r * 0.28} height={r * 1.4} rx={r * 0.1} fill="#b07a4b" />
      <circle cx={x - r * 0.6} cy={y - r * 0.15} r={r * 0.72} fill="#7cc76a" />
      <circle cx={x + r * 0.6} cy={y - r * 0.15} r={r * 0.72} fill="#7cc76a" />
      <circle cx={x} cy={y - r * 0.65} r={r} fill="#8fd47a" />
      <circle cx={x - r * 0.3} cy={y - r * 0.95} r={r * 0.35} fill="#a8e391" />
    </g>
  );
}

function Pine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-7" y="-10" width="14" height="40" rx="4" fill="#9a6a40" />
      <path d="M0 -150 L45 -70 L-45 -70 Z M0 -115 L58 -30 L-58 -30 Z M0 -80 L70 0 L-70 0 Z" fill="#5fb75c" strokeLinejoin="round" stroke="#5fb75c" strokeWidth="10" />
    </g>
  );
}

// A big tree at the edge of the picture, leaning into the page.
function BigTree({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={flip ? `translate(${x * 2} 0) scale(-1 1)` : undefined}>
      <path d={`M${x - 34} 900 C${x - 30} 700 ${x - 40} 520 ${x - 10} 360 L${x + 34} 360 C${x + 50} 520 ${x + 30} 700 ${x + 44} 900 Z`} fill="#8d5a3b" />
      <path d={`M${x + 20} 470 C${x + 70} 440 ${x + 110} 430 ${x + 150} 400`} stroke="#8d5a3b" strokeWidth="18" strokeLinecap="round" fill="none" />
      <path d={`M${x - 10} 600 q8 30 0 60 M${x + 12} 720 q-8 30 0 60`} stroke="#6f452c" strokeWidth="5" strokeLinecap="round" fill="none" />
      <g className="forest-sway">
        <circle cx={x - 90} cy="250" r="130" fill="#3f9e46" />
        <circle cx={x + 70} cy="180" r="150" fill="#4caf50" />
        <circle cx={x + 170} cy="360" r="90" fill="#43a648" />
        <circle cx={x - 40} cy="380" r="100" fill="#4caf50" />
        <circle cx={x + 40} cy="110" r="70" fill="#66c35a" />
        <circle cx={x - 120} cy="160" r="60" fill="#5cbb54" />
        <circle cx={x + 120} cy="270" r="40" fill="#66c35a" />
        {/* Apples */}
        <circle cx={x + 10} cy="300" r="11" fill="#ff5a5f" />
        <circle cx={x + 110} cy="210" r="11" fill="#ff5a5f" />
        <circle cx={x - 100} cy="300" r="11" fill="#ff5a5f" />
      </g>
    </g>
  );
}

function Flower({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0 v26" stroke="#3f9e46" strokeWidth="3" />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 7} cy={Math.sin((a * Math.PI) / 180) * 7} r="6" fill={c} />
      ))}
      <circle r="4.5" fill="#ffb703" />
    </g>
  );
}

function Mushroom({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-8" y="-6" width="16" height="22" rx="6" fill="#fff3e0" />
      <path d="M-24 -2 Q-22 -30 0 -32 Q22 -30 24 -2 Z" fill="#ff5a5f" />
      <circle cx="-10" cy="-16" r="4" fill="#fff" />
      <circle cx="8" cy="-22" r="3.5" fill="#fff" />
      <circle cx="12" cy="-9" r="3" fill="#fff" />
    </g>
  );
}

function Butterfly({ color, style }: { color: string; style: CSSProperties }) {
  return (
    <svg className="butterfly" viewBox="-20 -16 40 32" style={style} aria-hidden>
      <g className="wings" fill={color}>
        <ellipse cx="-9" cy="-5" rx="9" ry="8" />
        <ellipse cx="9" cy="-5" rx="9" ry="8" />
        <ellipse cx="-7" cy="7" rx="6" ry="5.5" />
        <ellipse cx="7" cy="7" rx="6" ry="5.5" />
      </g>
      <rect x="-1.6" y="-9" width="3.2" height="20" rx="1.6" fill="#3b2f6b" />
    </svg>
  );
}

export function Forest() {
  return (
    <div className="forest" aria-hidden>
      <svg className="forest-scene" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="forest-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b9ecff" />
            <stop offset="0.5" stopColor="#e6fadc" />
            <stop offset="1" stopColor="#d4f3b4" />
          </linearGradient>
          <radialGradient id="forest-sun">
            <stop offset="0" stopColor="#fff7c2" />
            <stop offset="0.45" stopColor="#ffe99a" stopOpacity="0.7" />
            <stop offset="1" stopColor="#ffe99a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="forest-grass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#97e46a" />
            <stop offset="1" stopColor="#62c446" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#forest-sky)" />
        <circle cx="1130" cy="150" r="190" fill="url(#forest-sun)" />
        <circle className="forest-sun" cx="1130" cy="150" r="62" fill="#ffe066" />
        <g className="forest-clouds" fill="#fff">
          <path d="M180 170 c-30 0 -34 -38 -6 -44 c2 -30 42 -38 56 -16 c10 -30 60 -28 64 6 c26 -6 40 26 18 40 c4 22 -20 30 -36 20 z" opacity="0.95" />
          <path d="M700 110 c-24 0 -28 -30 -4 -36 c2 -24 34 -30 46 -12 c8 -24 48 -22 52 6 c20 -4 32 20 14 32 c4 18 -16 24 -30 16 z" opacity="0.85" />
        </g>
        <path d={treeLine(600, 90, 70)} fill="#c6ecaf" />
        <path d={treeLine(660, 120, 60)} fill="#b2e398" />
        {MID_TREES.map((t) => (
          <RoundTree key={t.x} {...t} />
        ))}
        {PINES.map((t) => (
          <Pine key={t.x} {...t} />
        ))}
        <path d="M0 760 Q360 700 720 752 Q1080 804 1440 742 L1440 900 L0 900 Z" fill="url(#forest-grass)" />
        <BigTree x={110} />
        <BigTree x={1330} flip />
        <path d="M0 836 Q300 798 640 834 Q1000 872 1440 826 L1440 900 L0 900 Z" fill="#56b83f" />
        <g fill="#3f9e46">
          <circle cx="230" cy="840" r="46" />
          <circle cx="290" cy="826" r="38" />
          <circle cx="1190" cy="832" r="44" />
          <circle cx="1240" cy="846" r="36" />
        </g>
        <g fill="#4fae47">
          <circle cx="262" cy="812" r="26" />
          <circle cx="1214" cy="808" r="24" />
        </g>
        <Mushroom x={360} y={842} />
        <Mushroom x={392} y={850} s={0.7} />
        <Mushroom x={1110} y={838} s={0.9} />
        {FLOWERS.map((f) => (
          <Flower key={f.x} {...f} />
        ))}
      </svg>
      <div className="forest-light" />
      <Butterfly color="#ff7eb6" style={{ "--fly": "26s", "--delay": "0s", top: "26%" } as CSSProperties} />
      <Butterfly color="#ffd23f" style={{ "--fly": "34s", "--delay": "-12s", top: "52%" } as CSSProperties} />
      <Butterfly color="#8b5cf6" style={{ "--fly": "30s", "--delay": "-21s", top: "14%" } as CSSProperties} />
    </div>
  );
}
