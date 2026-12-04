// The look shared by every AI Studio page (redesigned 2026-12-04, when the user asked for the whole
// studio redone like the Learn page, across the full width): a coloured banner at the top with the
// page's 3D picture, its name, a line on what to do and its buttons, and the big picture tiles used
// for the tools, the games and the typing levels. Styles: "AI Studio" in styles.css.
import type { CSSProperties, ReactNode } from "react";

import { PICS, type Pic } from "../../pictures";
import { Link } from "../../router";
import { Tara } from "../Tara";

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
  // A 3D picture, or Tara herself.
  pic: Pic | "tara";
  tone: string;
  title: string;
  about: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className={`studio-head tone-${tone}`}>
      <span className="studio-head-glow" aria-hidden />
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
        <span className={pic === "tara" ? "studio-head-pic tara" : "studio-head-pic"} aria-hidden>
          {pic === "tara" ? <Tara size={84} /> : <img src={PICS[pic]} alt="" width={256} height={256} />}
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

// A big picture tile that opens a tool or a game (`to`), or starts something on the page (`onClick`).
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
  pic: Pic;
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
        <img src={PICS[pic]} alt="" width={256} height={256} />
      </span>
      <span className="studio-tile-text">
        <strong>{name}</strong>
        <span>{about}</span>
        {stat && <span className="studio-tile-stat">{stat}</span>}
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
