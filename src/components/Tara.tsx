// Tara, the tutor: a cute cartoon girl teacher with bold outlines, swinging pigtails, big shiny
// eyes, a yellow bow and a happy smile. She bobs, blinks and swings her pigtails (CSS in
// styles.css, still with reduced motion). `full` stands her up in her purple polka-dot dress,
// holding a book and waving hello; otherwise just her head shows.
import { useId } from "react";

const LINE = "#3a3170";
const HAIR = "#5a3825";
const HAIR_SHINE = "#8a5a3c";

export function Tara({ size = 56, full = false, className = "" }: { size?: number; full?: boolean; className?: string }) {
  // Gradient ids must be unique on the page, since Tara often appears more than once.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const skin = `url(#tara-skin-${id})`;
  const [top, height] = full ? [0, 236] : [18, 146];
  return (
    <svg className={`tara ${full ? "tara-full" : ""} ${className}`} viewBox={`0 ${top} 200 ${height}`} width={size} height={(size * height) / 200} aria-hidden>
      <defs>
        <radialGradient id={`tara-skin-${id}`} gradientUnits="userSpaceOnUse" cx="88" cy="84" r="80">
          <stop offset="0" stopColor="#ffe0c7" />
          <stop offset="1" stopColor="#f2b98f" />
        </radialGradient>
        <linearGradient id={`tara-dress-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b08cff" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <g stroke={LINE} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        {/* Pigtails, tied with pink bobbles; they swing (the tara-ear classes). */}
        <g className="tara-ear tara-ear-l">
          <ellipse cx="30" cy="114" rx="17" ry="25" transform="rotate(18 30 114)" fill={HAIR} />
          <path d="M24 100 q-4 12 2 26" fill="none" stroke={HAIR_SHINE} strokeWidth="3" />
          <circle cx="46" cy="92" r="6.5" fill="#ff7eb6" />
        </g>
        <g className="tara-ear tara-ear-r">
          <ellipse cx="170" cy="114" rx="17" ry="25" transform="rotate(-18 170 114)" fill={HAIR} />
          <path d="M176 100 q4 12 -2 26" fill="none" stroke={HAIR_SHINE} strokeWidth="3" />
          <circle cx="154" cy="92" r="6.5" fill="#ff7eb6" />
        </g>
        <path d="M48 110 C38 64 62 30 100 30 C138 30 162 64 152 110 Z" fill={HAIR} />

        {full && (
          <g className="tara-body">
            <path d="M80 212 V226 M120 212 V226" strokeWidth="12" />
            <path d="M80 212 V226 M120 212 V226" strokeWidth="5.5" stroke="#f2b98f" />
            <path d="M70 224 Q70 234 80 234 H90 Q96 234 96 228 Q96 222 88 222 H76 Q70 222 70 224 Z" fill="#ff5a8a" />
            <path d="M130 224 Q130 234 120 234 H110 Q104 234 104 228 Q104 222 112 222 H124 Q130 222 130 224 Z" fill="#ff5a8a" />
            <path d="M91 134 V150 H109 V134" fill={skin} />
            <path d="M66 160 C70 150 84 146 100 146 C116 146 130 150 134 160 C140 182 144 200 148 214 C118 224 82 224 52 214 C56 200 60 182 66 160 Z" fill={`url(#tara-dress-${id})`} />
            <path d="M55 206 C84 215 116 215 145 206" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="0.5 8" opacity="0.9" />
            <g fill="#fff" stroke="none" opacity="0.5">
              <circle cx="118" cy="176" r="4" />
              <circle cx="104" cy="200" r="5" />
              <circle cx="128" cy="198" r="3.5" />
              <circle cx="80" cy="206" r="3.5" />
            </g>
            <path d="M86 147 C84 158 94 163 100 155 C106 163 116 158 114 147 C108 150 92 150 86 147 Z" fill="#fff" />
            {/* Her book, held in one arm. */}
            <g transform="rotate(-10 78 184)">
              <rect x="58" y="168" width="40" height="30" rx="3" fill="#ff8a3d" />
              <path d="M62 171 V195" stroke="#d9601a" strokeWidth="3" />
              <path d="M80 176 l2.6 5.4 5.9 0.8 -4.3 4.1 1 5.8 -5.2 -2.8 -5.2 2.8 1 -5.8 -4.3 -4.1 5.9 -0.8 Z" fill="#ffd23f" strokeWidth="2" />
            </g>
            <path d="M70 160 C56 168 50 184 56 196 C60 203 72 202 74 194" fill={skin} />
            <path className="tara-wave" d="M130 160 C142 158 156 144 162 130 C166 118 182 122 177 136 C170 154 152 168 134 172 Z" fill={skin} />
          </g>
        )}

        <ellipse cx="51" cy="100" rx="7" ry="10" fill={skin} />
        <ellipse cx="149" cy="100" rx="7" ry="10" fill={skin} />
        <circle cx="50" cy="113" r="3.2" fill="#ffd23f" strokeWidth="2" />
        <circle cx="150" cy="113" r="3.2" fill="#ffd23f" strokeWidth="2" />
        <path d="M100 46 C130 46 150 66 150 96 C150 124 128 140 100 140 C72 140 50 124 50 96 C50 66 70 46 100 46 Z" fill={skin} />
        <path
          d="M50 98 C44 58 70 38 100 38 C132 38 156 58 150 98 C147 86 142 76 134 70 C128 78 116 82 102 80 C108 74 110 68 110 62 C98 74 78 80 58 80 C54 86 51 92 50 98 Z"
          fill={HAIR}
        />
        <path d="M70 52 C80 44 96 42 108 44" fill="none" stroke={HAIR_SHINE} strokeWidth="3" />
        <path d="M71 86 q8 -5 17 -1 M112 85 q9 -4 17 1" fill="none" stroke={HAIR} strokeWidth="3" />

        <g className="tara-eyes">
          <ellipse cx="80" cy="102" rx="8.5" ry="11" fill="#2b2357" stroke="none" />
          <ellipse cx="120" cy="102" rx="8.5" ry="11" fill="#2b2357" stroke="none" />
          <circle cx="83" cy="97" r="3.6" fill="#fff" stroke="none" />
          <circle cx="123" cy="97" r="3.6" fill="#fff" stroke="none" />
          <circle cx="77.5" cy="106" r="1.7" fill="#fff" stroke="none" />
          <circle cx="117.5" cy="106" r="1.7" fill="#fff" stroke="none" />
          <path d="M71.8 96 L66.5 92.5 M71.3 101 L65.5 100.5 M128.2 96 L133.5 92.5 M128.7 101 L134.5 100.5" fill="none" strokeWidth="2.6" />
        </g>

        <path d="M97.5 113 q2.5 2.5 5 0" fill="none" stroke="#c98a66" strokeWidth="2.6" />
        <path d="M88 120 Q100 136 112 120 Z" fill="#ff6b8b" />
        <ellipse cx="66" cy="117" rx="9" ry="6" fill="#ff8fb5" opacity="0.6" stroke="none" />
        <ellipse cx="134" cy="117" rx="9" ry="6" fill="#ff8fb5" opacity="0.6" stroke="none" />

        <g transform="translate(136 44) rotate(22)">
          <path d="M0 0 C-8 -12 -20 -9 -18 1 C-16 10 -6 7 0 0 Z" fill="#ffd23f" />
          <path d="M0 0 C8 -12 20 -9 18 1 C16 10 6 7 0 0 Z" fill="#ffd23f" />
          <circle r="4.5" fill="#ffb703" />
        </g>
      </g>
    </svg>
  );
}
