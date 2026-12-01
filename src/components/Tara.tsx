// Tara, the tutor: a cute cartoon elephant drawn in SVG, with soft shading, big shiny eyes, a
// yellow bow and a curled-up trunk. She bobs, blinks and flaps her ears (CSS in styles.css, still
// with reduced motion). `full` stands her up in her purple polka-dot dress, waving hello.
import { useId } from "react";

// From between the eyes, down below the chin, curling up to the right (open at the top, so the
// outline doesn't cross the face).
const TRUNK = "M70 80 C67 96 68 114 80 122 C92 130 110 124 112 110 C113 102 104 100 102 107 C100 113 93 115 88 112 C83 108 84 96 89 80";

export function Tara({ size = 56, full = false, className = "" }: { size?: number; full?: boolean; className?: string }) {
  // Gradient ids must be unique on the page, since Tara often appears more than once.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const skin = `tara-skin-${id}`;
  const ear = `tara-ear-${id}`;
  const inner = `tara-inner-${id}`;
  const dress = `tara-dress-${id}`;
  const height = full ? 208 : 130;
  return (
    <svg className={`tara ${full ? "tara-full" : ""} ${className}`} viewBox={`0 0 160 ${height}`} width={size} height={(size * height) / 160} aria-hidden>
      <defs>
        {/* One light for the head and trunk together, so the trunk joins the face smoothly. */}
        <radialGradient id={skin} gradientUnits="userSpaceOnUse" cx="64" cy="44" r="78">
          <stop offset="0" stopColor="#dbe2fd" />
          <stop offset="0.55" stopColor="#aab8f0" />
          <stop offset="1" stopColor="#8593da" />
        </radialGradient>
        <radialGradient id={ear} cx="0.55" cy="0.4" r="0.7">
          <stop offset="0" stopColor="#b8c4f4" />
          <stop offset="1" stopColor="#7f8ed6" />
        </radialGradient>
        <radialGradient id={inner} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#ffd6e5" />
          <stop offset="1" stopColor="#f48db3" />
        </radialGradient>
        <linearGradient id={dress} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b197fc" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>

      {full && (
        <g className="tara-body">
          <ellipse cx="64" cy="198" rx="14" ry="8" fill="#8593da" />
          <ellipse cx="96" cy="198" rx="14" ry="8" fill="#8593da" />
          <path d="M58 200 q6 -4 12 0 M90 200 q6 -4 12 0" stroke="#e8ecff" strokeWidth="2" fill="none" strokeLinecap="round" />
          <ellipse cx="45" cy="138" rx="9" ry="17" transform="rotate(28 45 138)" fill={`url(#${skin})`} />
          <path d="M56 112 Q80 104 104 112 L120 176 Q122 188 110 190 Q80 197 50 190 Q38 188 40 176 Z" fill={`url(#${dress})`} />
          <path d="M41 174 Q80 186 119 174" stroke="#fff" strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round" fill="none" opacity="0.8" />
          <g fill="#fff" opacity="0.45">
            <circle cx="60" cy="140" r="4" />
            <circle cx="98" cy="132" r="3.5" />
            <circle cx="77" cy="160" r="4.5" />
            <circle cx="106" cy="166" r="3.5" />
            <circle cx="55" cy="170" r="3.5" />
            <circle cx="86" cy="136" r="2.5" />
          </g>
          <path d="M88 148 h18 v10 q0 6 -6 6 h-6 q-6 0 -6 -6 z" fill="#8b5cf6" stroke="#6d28d9" strokeWidth="1.5" />
          <path d="M62 112 Q80 125 98 112 Q80 118 62 112 Z" fill="#fff" />
          {/* The waving arm. */}
          <g className="tara-wave">
            <ellipse cx="117" cy="104" rx="9" ry="17" transform="rotate(-38 117 104)" fill={`url(#${skin})`} />
            <circle cx="126" cy="91" r="9" fill="#aab8f0" />
          </g>
        </g>
      )}

      <g className="tara-ear tara-ear-l">
        <ellipse cx="34" cy="66" rx="31" ry="35" transform="rotate(-14 34 66)" fill={`url(#${ear})`} />
        <ellipse cx="38" cy="68" rx="20" ry="24" transform="rotate(-14 38 68)" fill={`url(#${inner})`} />
      </g>
      <g className="tara-ear tara-ear-r">
        <ellipse cx="126" cy="66" rx="31" ry="35" transform="rotate(14 126 66)" fill={`url(#${ear})`} />
        <ellipse cx="122" cy="68" rx="20" ry="24" transform="rotate(14 122 68)" fill={`url(#${inner})`} />
      </g>

      <path d="M76 31 C71 21 78 14 85 18 C80 19 79 24 82 30" fill="none" stroke="#7f8ed6" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="80" cy="68" rx="44" ry="40" fill={`url(#${skin})`} />
      <ellipse cx="66" cy="40" rx="14" ry="6.5" transform="rotate(-12 66 40)" fill="#fff" opacity="0.35" />

      {/* The trunk curls up to the right. */}
      <path d={TRUNK + " Z"} fill={`url(#${skin})`} />
      <path d={TRUNK} stroke="#8190d8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M71.5 92 Q78.5 95 86 92 M71 100 Q78 103 85 100.5 M73 108 Q79 111 85 109" stroke="#8796db" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="107" cy="106.5" rx="2.8" ry="2" fill="#7584cf" />
      <path d="M55 94 Q60 103 67.5 100" stroke="#5b3a6e" strokeWidth="2.6" fill="none" strokeLinecap="round" />

      <ellipse cx="48" cy="84" rx="8.5" ry="5" fill="#ff8fb5" opacity="0.55" />
      <ellipse cx="112" cy="84" rx="8.5" ry="5" fill="#ff8fb5" opacity="0.55" />
      <path d="M53 47 Q61 42 69 46 M91 46 Q99 42 107 47" stroke="#7383cc" strokeWidth="2.6" fill="none" strokeLinecap="round" />

      <g className="tara-eyes">
        <ellipse cx="62" cy="65" rx="10" ry="12.5" fill="#241c48" />
        <ellipse cx="98" cy="65" rx="10" ry="12.5" fill="#241c48" />
        <circle cx="65.5" cy="60" r="4.2" fill="#fff" />
        <circle cx="101.5" cy="60" r="4.2" fill="#fff" />
        <circle cx="58.5" cy="70.5" r="2" fill="#fff" />
        <circle cx="94.5" cy="70.5" r="2" fill="#fff" />
        <path d="M53 58.5 L46.5 54.5 M52.2 63.5 L45.5 62.5 M107 58.5 L113.5 54.5 M107.8 63.5 L114.5 62.5" stroke="#241c48" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      <g className="tara-bow">
        <path d="M80 27 C72 15 61 19 65 28 C67 34 76 32 80 27 Z" fill="#ffd23f" stroke="#f5b700" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M80 27 C88 15 99 19 95 28 C93 34 84 32 80 27 Z" fill="#ffd23f" stroke="#f5b700" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="80" cy="27" r="4" fill="#ffb703" />
      </g>
    </svg>
  );
}
