// The badges as medals: the ones won in gold first, then the ones still to win, greyed with a lock.
// On the Learn page ("My badges", the next few to win and a "See all" button) and in the parent's
// Overview (the user asked for the Learn page's badges there too, 2026-12-04: all of them, each
// with how to win it).
import { useState } from "react";

import type { Badge } from "../stats";

export function BadgeGrid({ badges, show, how = false }: { badges: Badge[]; show?: number; how?: boolean }) {
  const [all, setAll] = useState(false);
  const won = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);
  const shown = [...won, ...(all || show === undefined ? locked : locked.slice(0, show))];
  return (
    <>
      <div className={how ? "home-badges with-how" : "home-badges"}>
        {shown.map((b, i) => (
          <div
            key={b.id}
            className={b.earned ? "home-badge won" : "home-badge"}
            title={`${b.name}: ${b.how}`}
            style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
          >
            <span className="home-medal" aria-hidden>
              {b.emoji}
              {!b.earned && <i>🔒</i>}
            </span>
            <strong>{b.name}</strong>
            {how && <span className="home-badge-how">{b.how}</span>}
          </div>
        ))}
      </div>
      {show !== undefined && locked.length > show && (
        <button type="button" className="btn btn-soft btn-sm home-more" onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? "Show fewer badges" : `See all ${badges.length} badges`}
        </button>
      )}
    </>
  );
}
