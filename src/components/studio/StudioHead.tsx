// The look shared by every AI Studio page: a header card with the page's icon, its name, a line on
// what to do and its buttons, and the tiles used for the tools, the games and the typing levels.
// Restyled like the school portal's dashboard on 2026-12-05 (the user asked for a professional
// look, without the 3D clip-art): white cards, thin borders, and line icons in a soft tinted square
// instead of pictures. Styles: "AI Studio, dashboard style" at the end of styles.css.
import type { CSSProperties, ReactNode } from "react";

import type { Pic } from "../../pictures";
import { Link } from "../../router";

// A line icon (Lucide's shapes, ISC licence) for each picture a page asks for, and a few more for
// the games page.
export type Glyph = Pic | "tara" | "music" | "timer" | "car" | "balloon" | "rain" | "target";
const ICON_PATHS: Record<Glyph, ReactNode> = {
  music: (
    <>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </>
  ),
  timer: (
    <>
      <path d="M10 2h4M12 14l3-3" />
      <circle cx="12" cy="14" r="8" />
    </>
  ),
  car: (
    <>
      <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18.4 10.5 16 7H8l-2.4 3.5L3.5 11.1C2.7 11.3 2 12.1 2 13v3c0 .6.4 1 1 1h2M9 17h6" />
      <circle cx="7" cy="17" r="2" />
      <circle cx="17" cy="17" r="2" />
    </>
  ),
  balloon: (
    <>
      <path d="M12 16c3.3 0 6-3.1 6-7a6 6 0 0 0-12 0c0 3.9 2.7 7 6 7zM12 16l-1 2h2zM12 18c0 2-2 2-2 4" />
    </>
  ),
  rain: <path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M16 14v6M8 14v6M12 16v6" />,
  target: (
    <>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  tara: (
    <>
      <path d="M9.94 14.06 4 20M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z" />
    </>
  ),
  quiz: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" />
    </>
  ),
  listen: <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />,
  words: <path d="M4 7V4h16v3M9 20h6M12 4v16" />,
  repeat: <path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" />,
  roleplay: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  speak: <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 10v2a7 7 0 0 1-14 0v-2M12 19v3" />,
  present: <path d="M2 3h20M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3M7 21l5-5 5 5" />,
  checklist: <path d="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" />,
  trophy: <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1 1.2C7.9 18.8 7 20.2 7 22M14 14.7V17c0 .6.5 1 1 1.2 1.1.6 2 2 2 3.8M18 2H6v7a6 6 0 0 0 12 0Z" />,
  graduate: <path d="M22 10v6M2 10l10-5 10 5-10 5zM6 12v5c3 3 9 3 12 0v-5" />,
  book: <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />,
  stories: <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />,
  maths: (
    <>
      <rect width="16" height="20" x="4" y="2" rx="2" />
      <path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01" />
    </>
  ),
  draw: <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.7-1.7h2c3 0 5.5-2.5 5.5-5.5C22 6 17.5 2 12 2zM13.5 6.5h.01M17.5 10.5h.01M8.5 7.5h.01M6.5 12.5h.01" />,
  typing: (
    <>
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" />
    </>
  ),
  dice: <path d="M6 11h4M8 9v4M15 12h.01M18 10h.01M17.3 5H6.7a4 4 0 0 0-4 3.6C2.6 9.4 2 14.5 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.4-1.4a2 2 0 0 1 1.4-.6h4.4a2 2 0 0 1 1.4.6L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.5-.6-6.6-.7-7.3A4 4 0 0 0 17.3 5z" />,
  star: <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />,
  flame: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4.1 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z" />,
  rocket: <path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1zM12 15l-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2zM9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5" />,
  magnifier: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  hatch: <path d="M12 22c6.2 0 7.9-5.6 7.5-10C19.1 7.7 15.5 2 12 2S4.9 7.7 4.5 12c-.4 4.4 1.3 10 7.5 10z" />,
  chick: <path d="M16 7h.01M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.3-2.3L2 20M20 7l2 .5-2 .5M10 18v3M14 17.8V21M7 18a6 6 0 0 0 3.8-10.6" />,
  eagle: <path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1zM12 15l-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2z" />,
  family: (
    <>
      <circle cx="9" cy="7" r="4" />
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
    </>
  ),
};

export function LineIcon({ pic }: { pic: Glyph }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICON_PATHS[pic]}
    </svg>
  );
}

type Back = { to: string; label: string } | { onClick: () => void; label: string };

export function StudioHead({
  back,
  pic,
  tone,
  title,
  about,
  children,
}: {
  back?: Back;
  // Which icon: one per picture name, or Tara's sparkle.
  pic: Glyph;
  tone: string;
  title: string;
  about: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className={`studio-head tone-${tone}`}>
      {back &&
        ("to" in back ? (
          <Link to={back.to} className="studio-back">
            ← {back.label}
          </Link>
        ) : (
          <button type="button" className="studio-back" onClick={back.onClick}>
            ← {back.label}
          </button>
        ))}
      <div className="studio-head-row">
        <span className="studio-head-pic" aria-hidden>
          <LineIcon pic={pic} />
        </span>
        <div className="studio-head-text">
          <h1>{title}</h1>
          <p>{about}</p>
        </div>
        {children && <div className="studio-head-tools">{children}</div>}
      </div>
    </header>
  );
}

// A tile that opens a tool or a game (`to`), or starts something on the page (`onClick`).
export function StudioTile({
  to,
  onClick,
  pic,
  tone,
  name,
  about,
  stat,
  size,
  delay = 0,
}: {
  to?: string;
  onClick?: () => void;
  pic: Glyph;
  tone: string;
  name: string;
  about: string;
  stat?: ReactNode;
  size?: "big" | "wide" | "full";
  delay?: number;
}) {
  const className = `studio-tile tone-${tone}${size ? ` ${size}` : ""}`;
  const style = { animationDelay: `${delay}ms` } as CSSProperties;
  const inside = (
    <>
      <span className="studio-tile-pic" aria-hidden>
        <LineIcon pic={pic} />
      </span>
      <span className="studio-tile-text">
        <strong>{name}</strong>
        <span>{about}</span>
        {stat && <span className="studio-tile-stat">{stat}</span>}
      </span>
      <span className="studio-tile-go" aria-hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </>
  );
  return to ? (
    <Link to={to} className={className} style={style}>
      {inside}
    </Link>
  ) : (
    <button type="button" className={className} style={style} onClick={onClick}>
      {inside}
    </button>
  );
}
