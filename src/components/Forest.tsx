// The world behind every page: a sunny cartoon forest that's alive. A turning sun, clouds and
// birds drifting across the sky, rows of trees, the big trees' leaves swaying, leaves falling,
// fireflies twinkling in the grass and butterflies. A soft light in the middle (a clearing) keeps
// the page easy to read. Drawn once, fixed behind the app.
//
// The picture is drawn in depth layers (far hills, middle trees, near ground, each big tree's
// leaves), each its own full-size SVG with the same view so they line up. Everything that moves
// moves a whole element (translate, rotate, opacity), which the graphics card does without
// redrawing the picture. With a mouse, nearer layers shift a little more with the pointer.
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

const W = 1440;
const H = 900;

// Rounded tree tops along the horizon, drawn past the edges so the layer can shift.
function treeLine(y: number, step: number, rise: number): string {
  let d = `M-120 ${y}`;
  for (let x = -120; x < W + 120; x += step) {
    const up = rise * (0.7 + ((((x + 120) * 37) % 23) / 23) * 0.6);
    d += ` Q${x + step / 2} ${y - up} ${x + step} ${y}`;
  }
  return `${d} L${W + 120} ${H + 60} L-120 ${H + 60} Z`;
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
// Drifting clouds: how high, how big, how long one crossing takes, and where it rests when
// motion is turned down.
const CLOUDS = [
  { top: "5%", w: 190, dur: 95, delay: -20, rest: "8vw", o: 0.95 },
  { top: "13%", w: 120, dur: 130, delay: -75, rest: "58vw", o: 0.8 },
  { top: "21%", w: 230, dur: 160, delay: -120, rest: "30vw", o: 0.9 },
  { top: "9%", w: 90, dur: 75, delay: -40, rest: "80vw", o: 0.75 },
];
const LEAVES = [
  { left: "5%", c: "#7cc76a", dur: 17, delay: -2 },
  { left: "11%", c: "#ffb703", dur: 22, delay: -10 },
  { left: "89%", c: "#66c35a", dur: 19, delay: -6 },
  { left: "95%", c: "#ff8a3d", dur: 25, delay: -15 },
  { left: "47%", c: "#a8e391", dur: 27, delay: -19 },
];
// Fireflies in the grass: across (%), up from the bottom (%).
const SPARKLES = [
  [7, 11],
  [17, 21],
  [29, 8],
  [43, 16],
  [56, 7],
  [68, 19],
  [80, 10],
  [92, 18],
];

// One depth layer: the whole view, scaled to cover the screen and sitting on the bottom.
// `depth` is how much it follows the pointer; `anchor` is the point in the view it turns about.
function Layer({ className, depth, anchor, children }: { className: string; depth?: number; anchor?: string; children: ReactNode }) {
  return (
    <svg className={`forest-layer ${className}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" data-depth={depth} data-anchor={anchor} aria-hidden>
      {children}
    </svg>
  );
}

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

// A big tree at the edge of the picture, leaning into the page: its trunk (in the near layer) and
// its leaves (a layer of their own, so they can sway).
const flipAt = (x: number, flip?: boolean) => (flip ? `translate(${x * 2} 0) scale(-1 1)` : undefined);

function Trunk({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={flipAt(x, flip)}>
      <path d={`M${x - 34} ${H + 60} C${x - 30} 700 ${x - 40} 520 ${x - 10} 360 L${x + 34} 360 C${x + 50} 520 ${x + 30} 700 ${x + 44} ${H + 60} Z`} fill="#8d5a3b" />
      <path d={`M${x + 20} 470 C${x + 70} 440 ${x + 110} 430 ${x + 150} 400`} stroke="#8d5a3b" strokeWidth="18" strokeLinecap="round" fill="none" />
      <path d={`M${x - 10} 600 q8 30 0 60 M${x + 12} 720 q-8 30 0 60`} stroke="#6f452c" strokeWidth="5" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Canopy({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={flipAt(x, flip)}>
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

// The forest's light, and the pointer parallax: turning points for the sun and the swaying
// leaves are worked out from where the view lands on screen, and with a mouse each layer is
// moved directly (never through a shared CSS variable, which would restyle every child).
function useForest(root: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const anchored = [...el.querySelectorAll<SVGSVGElement>("[data-anchor]")];
    const place = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const s = Math.max(w / W, h / H);
      for (const a of anchored) {
        const [x, y] = (a.dataset.anchor ?? "0,0").split(",").map(Number);
        a.style.transformOrigin = `${((w - W * s) / 2 + x * s).toFixed(1)}px ${(h - H * s + y * s).toFixed(1)}px`;
      }
    };
    place();
    window.addEventListener("resize", place);

    const pointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!pointer || still) return () => window.removeEventListener("resize", place);

    el.classList.add("forest-parallax");
    const layers = [...el.querySelectorAll<HTMLElement | SVGSVGElement>("[data-depth]")].map((l) => ({ l, d: Number(l.dataset.depth) }));
    const goal = { x: 0, y: 0 };
    const now = { x: 0, y: 0 };
    let frame = 0;
    const step = () => {
      now.x += (goal.x - now.x) * 0.06;
      now.y += (goal.y - now.y) * 0.06;
      for (const { l, d } of layers) l.style.translate = `${(-now.x * 24 * d).toFixed(2)}px ${(-now.y * 10 * d).toFixed(2)}px`;
      frame = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      goal.x = (e.clientX / window.innerWidth) * 2 - 1;
      goal.y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!frame) frame = requestAnimationFrame(step);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, [root]);
}

export function Forest() {
  const root = useRef<HTMLDivElement>(null);
  useForest(root);
  return (
    <div className="forest" ref={root} aria-hidden>
      <div className="forest-sky" />
      <Layer className="forest-sun" depth={0.08} anchor="1130,150">
        <defs>
          <radialGradient id="forest-sun-glow">
            <stop offset="0" stopColor="#fff7c2" />
            <stop offset="0.45" stopColor="#ffe99a" stopOpacity="0.7" />
            <stop offset="1" stopColor="#ffe99a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="1130" cy="150" r="200" fill="url(#forest-sun-glow)" />
        <g stroke="#ffd84d" strokeWidth="11" strokeLinecap="round" opacity="0.85">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            const long = i % 2 ? 98 : 112;
            return <line key={i} x1={1130 + Math.cos(a) * 80} y1={150 + Math.sin(a) * 80} x2={1130 + Math.cos(a) * long} y2={150 + Math.sin(a) * long} />;
          })}
        </g>
        <circle cx="1130" cy="150" r="62" fill="#ffe066" />
        <circle cx="1116" cy="136" r="30" fill="#fff3a6" opacity="0.6" />
      </Layer>

      <div className="forest-clouds" data-depth={0.15}>
        {CLOUDS.map((c) => (
          <svg
            key={c.top + c.w}
            className="cloud"
            viewBox="0 0 120 62"
            style={{ top: c.top, width: c.w, opacity: c.o, "--drift": `${c.dur}s`, "--delay": `${c.delay}s`, "--rest": c.rest } as CSSProperties}
            aria-hidden
          >
            <g fill="#fff">
              <circle cx="36" cy="38" r="19" />
              <circle cx="60" cy="27" r="24" />
              <circle cx="86" cy="38" r="18" />
              <rect x="18" y="36" width="86" height="21" rx="10.5" />
            </g>
          </svg>
        ))}
      </div>

      <div className="bird-flock" aria-hidden>
        {[
          [0, 0, 1],
          [36, 16, 0.8],
          [66, -8, 0.9],
        ].map(([x, y, s], i) => (
          <svg key={i} className="bird" viewBox="0 0 40 20" style={{ left: x, top: y, width: 30 * s, "--flap": `${-i * 0.14}s` } as CSSProperties}>
            <path className="bird-wings" d="M2 8 Q10 0 20 10 Q30 0 38 8" fill="none" stroke="#4b3f7a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ))}
      </div>

      <Layer className="forest-far" depth={0.25}>
        <path d={treeLine(600, 90, 70)} fill="#c6ecaf" />
        <path d={treeLine(660, 120, 60)} fill="#b2e398" />
      </Layer>
      <Layer className="forest-mid" depth={0.55}>
        {MID_TREES.map((t) => (
          <RoundTree key={t.x} {...t} />
        ))}
        {PINES.map((t) => (
          <Pine key={t.x} {...t} />
        ))}
      </Layer>
      <Layer className="forest-near" depth={1}>
        <defs>
          <linearGradient id="forest-grass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#97e46a" />
            <stop offset="1" stopColor="#62c446" />
          </linearGradient>
        </defs>
        <path d={`M-120 770 Q360 700 720 752 Q1080 804 ${W + 120} 738 L${W + 120} ${H + 60} L-120 ${H + 60} Z`} fill="url(#forest-grass)" />
        <Trunk x={110} />
        <Trunk x={1330} flip />
        <path d={`M-120 840 Q300 798 640 834 Q1000 872 ${W + 120} 822 L${W + 120} ${H + 60} L-120 ${H + 60} Z`} fill="#56b83f" />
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
      </Layer>
      <Layer className="forest-canopy" depth={1} anchor="110,430">
        <Canopy x={110} />
      </Layer>
      <Layer className="forest-canopy forest-canopy-r" depth={1} anchor="1330,430">
        <Canopy x={1330} flip />
      </Layer>

      <div className="forest-light" />

      {LEAVES.map((l) => (
        <svg key={l.left} className="leaf" viewBox="0 0 20 20" style={{ left: l.left, "--fall": `${l.dur}s`, "--delay": `${l.delay}s` } as CSSProperties} aria-hidden>
          <path d="M10 1 C17 5 17 14 10 19 C3 14 3 5 10 1 Z" fill={l.c} />
          <path d="M10 3 V17" stroke="rgb(0 0 0 / 0.16)" strokeWidth="1.2" />
        </svg>
      ))}
      {SPARKLES.map(([x, y], i) => (
        <span key={x} className="sparkle" style={{ left: `${x}%`, bottom: `${y}%`, "--delay": `${-i * 0.7}s` } as CSSProperties} />
      ))}
      <Butterfly color="#ff7eb6" style={{ "--fly": "26s", "--delay": "0s", top: "26%" } as CSSProperties} />
      <Butterfly color="#ffd23f" style={{ "--fly": "34s", "--delay": "-12s", top: "52%" } as CSSProperties} />
      <Butterfly color="#8b5cf6" style={{ "--fly": "30s", "--delay": "-21s", top: "14%" } as CSSProperties} />
    </div>
  );
}
