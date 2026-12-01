// Tara, the tutor: a friendly cartoon elephant drawn in SVG. She bobs, blinks and flaps her ears
// (CSS in styles.css, still with reduced motion). `full` stands her up in her purple dress,
// reading a book.

export function Tara({ size = 56, full = false, className = "" }: { size?: number; full?: boolean; className?: string }) {
  return (
    <svg
      className={`tara ${full ? "tara-full" : ""} ${className}`}
      viewBox={full ? "0 0 120 152" : "0 0 120 112"}
      width={size}
      height={full ? (size * 152) / 120 : (size * 112) / 120}
      aria-hidden
    >
      {full && (
        <g className="tara-body">
          <ellipse cx="44" cy="144" rx="12" ry="6.5" fill="#93a3e0" />
          <ellipse cx="76" cy="144" rx="12" ry="6.5" fill="#93a3e0" />
          <path d="M36 88 Q60 78 84 88 L97 136 Q60 148 23 136 Z" fill="#8b5cf6" />
          <path d="M30 128 Q60 138 90 128 L97 136 Q60 148 23 136 Z" fill="#7c3aed" />
          <circle cx="46" cy="112" r="3" fill="#c4b5fd" />
          <circle cx="74" cy="118" r="3" fill="#c4b5fd" />
          <circle cx="58" cy="128" r="3" fill="#c4b5fd" />
          <circle cx="40" cy="126" r="2.4" fill="#f9a8d4" />
          <circle cx="80" cy="102" r="2.4" fill="#f9a8d4" />
        </g>
      )}
      <g className="tara-ear tara-ear-l">
        <ellipse cx="25" cy="50" rx="23" ry="27" transform="rotate(-12 25 50)" fill="#94a6e6" />
        <ellipse cx="28" cy="52" rx="14" ry="18" transform="rotate(-12 28 52)" fill="#f8b4cf" />
      </g>
      <g className="tara-ear tara-ear-r">
        <ellipse cx="95" cy="50" rx="23" ry="27" transform="rotate(12 95 50)" fill="#94a6e6" />
        <ellipse cx="92" cy="52" rx="14" ry="18" transform="rotate(12 92 52)" fill="#f8b4cf" />
      </g>
      <ellipse cx="60" cy="48" rx="33" ry="31" fill="#a9b8ef" />
      <ellipse cx="51" cy="31" rx="13" ry="7" fill="#fff" opacity="0.35" />
      <path d="M57 19 q2 -9 9 -6" stroke="#94a6e6" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M60 58 C59 72 57 84 63 92 C68 98 76 97 76 90" stroke="#a9b8ef" strokeWidth="14" fill="none" strokeLinecap="round" />
      <path d="M53.5 70 h12 M53 78 h11.5 M55 86 l9 -2.5" stroke="#8c9de0" strokeWidth="2" strokeLinecap="round" />
      <path d="M41 65 q5 6 10 3 M70 68 q5 2 9 -3" stroke="#5b4a8a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <ellipse cx="36" cy="60" rx="6" ry="3.8" fill="#ff8fb5" opacity="0.6" />
      <ellipse cx="84" cy="60" rx="6" ry="3.8" fill="#ff8fb5" opacity="0.6" />
      <g className="tara-eyes">
        <ellipse cx="46" cy="46" rx="5.5" ry="7" fill="#2b2350" />
        <ellipse cx="74" cy="46" rx="5.5" ry="7" fill="#2b2350" />
        <circle cx="48" cy="43" r="2.2" fill="#fff" />
        <circle cx="76" cy="43" r="2.2" fill="#fff" />
        <circle cx="44.5" cy="49" r="1" fill="#fff" />
        <circle cx="72.5" cy="49" r="1" fill="#fff" />
      </g>
      {full && (
        <g className="tara-book">
          <path d="M60 104 C52 98 40 98 31 102 L31 122 C40 118 52 118 60 124 Z" fill="#fff" stroke="#ff5fa2" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M60 104 C68 98 80 98 89 102 L89 122 C80 118 68 118 60 124 Z" fill="#fff" stroke="#ff5fa2" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M37 108 q8 -3 17 0 M37 113 q8 -3 17 0 M66 108 q8 -3 17 0 M66 113 q8 -3 17 0" stroke="#c4b5fd" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <ellipse cx="29" cy="114" rx="7.5" ry="10" fill="#a9b8ef" />
          <ellipse cx="91" cy="114" rx="7.5" ry="10" fill="#a9b8ef" />
        </g>
      )}
      <g transform="translate(83 21) rotate(18)">
        <path d="M0 0 L-11 -7 L-11 7 Z M0 0 L11 -7 L11 7 Z" fill="#ff5fa2" strokeLinejoin="round" stroke="#ff5fa2" strokeWidth="2" />
        <circle r="3.4" fill="#ffd1e6" />
      </g>
    </svg>
  );
}
