// Tara, the tutor: a cute cartoon elephant with bold outlines, floppy ears, big shiny eyes, a
// yellow bow and a curled trunk. She bobs, blinks and flaps her ears (CSS in styles.css, still
// with reduced motion). `full` stands her up in her purple polka-dot dress, waving hello;
// otherwise just her head shows.
import { useId } from "react";

// The trunk: from between the eyes, down, curling up to the right. Open at the top, so its
// outline doesn't cross the face.
const TRUNK = "M86 104 C84 126 88 146 104 153 C120 160 138 150 137 134 C136.5 126 125 125 124.5 133 C124 141 114 144 109 137 C104 130 110 118 114 104";
const LINE = "#3a3170";

export function Tara({ size = 56, full = false, className = "" }: { size?: number; full?: boolean; className?: string }) {
  // Gradient ids must be unique on the page, since Tara often appears more than once.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const skin = `url(#tara-skin-${id})`;
  const [top, height] = full ? [0, 236] : [18, 146];
  return (
    <svg className={`tara ${full ? "tara-full" : ""} ${className}`} viewBox={`0 ${top} 200 ${height}`} width={size} height={(size * height) / 200} aria-hidden>
      <defs>
        {/* One light for the head, trunk and limbs, so the trunk joins the face smoothly. */}
        <radialGradient id={`tara-skin-${id}`} gradientUnits="userSpaceOnUse" cx="84" cy="62" r="110">
          <stop offset="0" stopColor="#d3dbfc" />
          <stop offset="0.6" stopColor="#a9b6ee" />
          <stop offset="1" stopColor="#8e9de3" />
        </radialGradient>
        <linearGradient id={`tara-dress-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b08cff" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <g stroke={LINE} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <g className="tara-ear tara-ear-l">
          <path d="M64 58 C38 32 4 44 6 84 C8 118 36 130 62 118 Z" fill="#97a6e8" />
          <path d="M57 67 C40 53 19 61 19 86 C21 106 37 114 54 108 Z" fill="#f9a8c9" stroke="none" />
        </g>
        <g className="tara-ear tara-ear-r">
          <path d="M136 58 C162 32 196 44 194 84 C192 118 164 130 138 118 Z" fill="#97a6e8" />
          <path d="M143 67 C160 53 181 61 181 86 C179 106 163 114 146 108 Z" fill="#f9a8c9" stroke="none" />
        </g>

        {full && (
          <g className="tara-body">
            <path d="M74 200 V218 Q74 228 85 228 H92 Q102 228 102 218 V202" fill={skin} />
            <path d="M100 202 V218 Q100 228 110 228 H117 Q128 228 128 218 V200" fill={skin} />
            <path d="M80 226 v-3 M88 226 v-3 M95 226 v-3 M106 226 v-3 M114 226 v-3 M121 226 v-3" stroke="#fff" strokeWidth="3" />
            <path d="M72 142 C58 150 50 168 55 178 C60 187 72 182 74 170" fill={skin} />
            <path d="M72 130 C68 158 58 186 58 204 C82 213 118 213 142 204 C142 186 132 158 128 130 Z" fill={`url(#tara-dress-${id})`} />
            <path d="M60 196 C84 204 116 204 140 196" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="0.5 8" opacity="0.9" />
            <g fill="#fff" stroke="none" opacity="0.5">
              <circle cx="82" cy="168" r="4.5" />
              <circle cx="118" cy="160" r="4" />
              <circle cx="100" cy="186" r="5" />
              <circle cx="76" cy="190" r="3.5" />
              <circle cx="124" cy="186" r="3.5" />
            </g>
            <path className="tara-wave" d="M124 146 C142 146 158 134 165 120 C170 110 184 115 179 128 C172 146 152 160 130 163 Z" fill={skin} />
          </g>
        )}

        <path d="M100 36 C136 36 158 60 158 92 C158 120 136 138 100 138 C64 138 42 120 42 92 C42 60 64 36 100 36 Z" fill={skin} />
        <ellipse cx="82" cy="54" rx="22" ry="9" transform="rotate(-14 82 54)" fill="#fff" opacity="0.35" stroke="none" />
        <path d="M94 37 C88 26 96 20 102 24 M100 36 C100 26 108 22 112 28" fill="none" />

        <path d={`${TRUNK} Z`} fill={skin} stroke="none" />
        <path d={TRUNK} fill="none" />
        <path d="M89 118 q10 4 21 -1 M91 131 q8 4 16 -1" fill="none" stroke="#7f8fd6" strokeWidth="2.5" />
        <ellipse cx="130.8" cy="130.5" rx="3.2" ry="2.2" fill="#6d7cc8" stroke="none" />
        <path d="M66 112 Q72 126 85 123" fill="none" />

        <ellipse cx="56" cy="104" rx="10" ry="6.5" fill="#ff8fb5" opacity="0.6" stroke="none" />
        <ellipse cx="144" cy="104" rx="10" ry="6.5" fill="#ff8fb5" opacity="0.6" stroke="none" />
        <path d="M60 64 q10 -7 20 -1 M120 63 q10 -6 20 1" fill="none" strokeWidth="3" />

        <g className="tara-eyes">
          <ellipse cx="71" cy="86" rx="11" ry="14" fill="#2b2357" stroke="none" />
          <ellipse cx="129" cy="86" rx="11" ry="14" fill="#2b2357" stroke="none" />
          <circle cx="75" cy="80" r="5" fill="#fff" stroke="none" />
          <circle cx="133" cy="80" r="5" fill="#fff" stroke="none" />
          <circle cx="67" cy="93" r="2.3" fill="#fff" stroke="none" />
          <circle cx="125" cy="93" r="2.3" fill="#fff" stroke="none" />
          <path d="M60.5 79 L54 75 M60 85 L52.5 84 M139.5 79 L146 75 M140 85 L147.5 84" fill="none" strokeWidth="3" />
        </g>

        <g transform="translate(128 44) rotate(20)">
          <path d="M0 0 C-8 -12 -20 -9 -18 1 C-16 10 -6 7 0 0 Z" fill="#ffd23f" />
          <path d="M0 0 C8 -12 20 -9 18 1 C16 10 6 7 0 0 Z" fill="#ffd23f" />
          <circle r="4.5" fill="#ffb703" />
        </g>
      </g>
    </svg>
  );
}
