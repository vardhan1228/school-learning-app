// One unit as a lesson path: a header with the unit's progress and a "Continue" button, then each
// week as a board-game trail of stones (one per activity, with its picture, ringed in its kind's
// colour) that ends in the week's trophy, and the unit's cap at the very end. The trail runs across
// the whole width, a row at a time, turning at the edges (the user asked for a tidier path that
// uses the edges, 2026-12-04), with each stone's name under it. Done stones are coloured in, the
// next one is big and pulsing, and the page scrolls to it. Teachers see every stone open, without
// progress. The pictures were made with Gemini (the user asked for pictures, not emojis).
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Link } from "../router";
import { useApp } from "../state";
import { KIND_TONE, KINDS } from "../stats";
import type { Activity, Kind, Period } from "../types";
import { BackLink, ErrorBox, Page, Ring, Stars } from "./ui";

// The pictures on the path (public/path/, Gemini 3 Pro Image).
const PICTURE: Record<Kind | "trophy" | "graduate", string> = {
  quiz: "/path/quiz.webp",
  listen: "/path/listen.webp",
  words: "/path/words.webp",
  repeat: "/path/repeat.webp",
  roleplay: "/path/roleplay.webp",
  speak: "/path/speak.webp",
  present: "/path/present.webp",
  checklist: "/path/checklist.webp",
  trophy: "/path/trophy.webp",
  graduate: "/path/graduate.webp",
};
const UNIT_PICTURE: Record<number, string> = { 1: "/path/unit-1.webp", 2: "/path/unit-2.webp" };
export const unitPicture = (unitNo: number) => UNIT_PICTURE[unitNo];

type Stone = { kind: "activity"; activity: Activity; period: Period; firstInPeriod: boolean } | { kind: "trophy"; name: string; how: string; picture: "trophy" | "graduate"; earned: boolean };

// The stone's middle is this far down its row (the CSS pads the stone to sit there).
const STONE_Y = 66;

// The trail for a board this wide: as many stones a row as fit (2 to 6), the first and last of each
// row near the board's edges, rows going left to right then right to left, the rows' height, and
// how wide each stone's name can be.
function layout(width: number, count: number) {
  const phone = width < 520;
  const edge = phone ? 60 : 84;
  const cols = Math.max(2, Math.min(6, Math.floor((width - edge * 2) / 185) + 1));
  const gap = (width - edge * 2) / (cols - 1);
  const row = phone ? 204 : 218;
  const points = Array.from({ length: count }, (_, i) => {
    const r = Math.floor(i / cols);
    const c = r % 2 ? cols - 1 - (i % cols) : i % cols;
    return { x: edge + c * gap, y: r * row + STONE_Y, r };
  });
  // Names near an edge are nudged inwards, so they are narrow enough never to meet the next one.
  const label = Math.min(230, gap - 10, cols === 2 ? (width - 8) / 2 : ((edge + gap - 8) * 2) / 3);
  return { edge, points, label, height: Math.ceil(count / cols) * row };
}

// From one stone to the next: a gentle wave along a row, or a U-turn out to the edge between rows.
function link(a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }, width: number, edge: number) {
  if (a.r === b.r) return `M ${a.x} ${a.y} C ${a.x + (b.x - a.x) / 3} ${a.y - 18}, ${a.x + ((b.x - a.x) * 2) / 3} ${a.y + 18}, ${b.x} ${b.y}`;
  const out = (a.x > width / 2 ? 1 : -1) * (edge - 8) * (4 / 3);
  return `M ${a.x} ${a.y} C ${a.x + out} ${a.y}, ${b.x + out} ${b.y}, ${b.x} ${b.y}`;
}

// A week's board: it measures its own width and places the stones (render gets each one's spot).
function TrailBoard({ count, walked, render }: { count: number; walked: (i: number) => boolean; render: (i: number, style: CSSProperties) => ReactNode }) {
  const board = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => Math.max(300, Math.min(innerWidth - 60, 1500)));
  useLayoutEffect(() => {
    const el = board.current!;
    const resized = () => setWidth(el.clientWidth);
    const watch = new ResizeObserver(resized);
    watch.observe(el);
    resized();
    return () => watch.disconnect();
  }, []);
  const { edge, points, label, height } = layout(width, count);
  return (
    <div ref={board} className="path-board" style={{ height }}>
      <svg className="path-lines" viewBox={`0 0 ${width} ${height}`} aria-hidden>
        {points.slice(1).map((b, k) => (
          <path key={k} className={walked(k) ? "walked" : undefined} d={link(points[k], b, width, edge)} />
        ))}
      </svg>
      <ol className="path-trail">
        {points.map((p, i) => {
          const left = Math.min(Math.max(p.x - label / 2, 0), width - label);
          return render(i, { left, top: p.y - STONE_Y, width: label, "--dx": `${p.x - left}px` } as CSSProperties);
        })}
      </ol>
    </div>
  );
}

export function UnitPage({ unitId }: { unitId: number }) {
  const { course, progress, user } = useApp();
  const here = useRef<HTMLLIElement>(null);
  const unit = course.units.find((u) => u.id === unitId);
  const learner = user.role !== "teacher";

  // Braces matter: newer browsers return a promise from scrollIntoView, and React would call it.
  // Only once the unit is started and the next stone is out of sight: before that, the header
  // (with its Start button) shows first.
  const started = !!unit?.weeks.some((w) => w.periods.some((p) => p.activities.some((a) => (progress.get(a.id)?.stars ?? 0) > 0)));
  useEffect(() => {
    const el = here.current;
    if (started && el && el.getBoundingClientRect().top > innerHeight - 140) {
      el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    // Only when the page opens (or another unit does), not on every new star.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitId]);

  if (!unit)
    return (
      <Page>
        <ErrorBox message="That unit doesn't exist." />
      </Page>
    );

  const starsOf = (a: Activity) => progress.get(a.id)?.stars ?? 0;
  const activities = unit.weeks.flatMap((w) => w.periods.flatMap((p) => p.activities));
  const finished = activities.filter((a) => starsOf(a) > 0).length;
  const stars = activities.reduce((n, a) => n + starsOf(a), 0);
  const weekDone = (w: (typeof unit.weeks)[number]) => w.periods.every((p) => p.activities.every((a) => starsOf(a) > 0));
  const weeksWon = unit.weeks.filter(weekDone).length;
  const allDone = finished === activities.length && activities.length > 0;
  // The next stone in this unit: the first not done yet, then (once all are) the first under 3 stars.
  const next = learner ? (activities.find((a) => starsOf(a) === 0) ?? activities.find((a) => starsOf(a) < 3)) : undefined;
  const cta = finished === 0 ? "Start the unit" : allDone ? "Go for 3 stars" : "Continue";
  const others = course.units.filter((u) => u.id !== unit.id);

  const jump = (weekNo: number) => {
    document.getElementById(`week-${weekNo}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <Page full>
      <BackLink to={user.role === "parent" ? "/kids" : "/"} label={user.role === "teacher" ? "Classes" : "Home"} />

      <header className="path-hero card">
        <div className="path-hero-main">
          <span className="path-hero-emoji" aria-hidden>
            {unitPicture(unit.unitNo) ? <img src={unitPicture(unit.unitNo)} alt="" width={256} height={256} /> : unit.emoji}
          </span>
          <div>
            <p className="eyebrow">
              Unit {unit.unitNo} · {unit.covers}
            </p>
            <h1>{unit.title}</h1>
            <p className="muted">{unit.summary}</p>
          </div>
        </div>
        {learner ? (
          <div className="path-hero-stats">
            <Ring value={activities.length ? finished / activities.length : 0} label={`${finished} of ${activities.length} activities done`} />
            <ul>
              <li>
                <span aria-hidden>⭐</span>
                <strong>{stars}</strong>/{activities.length * 3} stars
              </li>
              <li>
                <span aria-hidden>✅</span>
                <strong>{finished}</strong>/{activities.length} activities
              </li>
              <li>
                <img className="path-mini" src={PICTURE.trophy} alt="" width={256} height={256} />
                <strong>{weeksWon}</strong>/{unit.weeks.length} weeks won
              </li>
            </ul>
          </div>
        ) : (
          <p className="path-hero-note small muted">Student view: every activity is open. Teachers' tries aren't saved.</p>
        )}
        {next && (
          <Link to={`/activity/${next.id}`} className="btn btn-primary btn-lg path-continue">
            <span>
              {cta}
              <small>{next.title}</small>
            </span>
            <span aria-hidden>→</span>
          </Link>
        )}
        <nav className="path-weeks" aria-label="Weeks in this unit">
          {unit.weeks.map((w) => {
            const items = w.periods.flatMap((p) => p.activities);
            const n = items.filter((a) => starsOf(a) > 0).length;
            return (
              <button key={w.id} type="button" className={learner && weekDone(w) ? "path-week-chip won" : "path-week-chip"} onClick={() => jump(w.weekNo)}>
                <strong>Week {w.weekNo}</strong>
                {learner ? <span>{weekDone(w) ? "Won" : `${n}/${items.length}`}</span> : <span>{items.length} activities</span>}
              </button>
            );
          })}
        </nav>
      </header>

      {unit.weeks.map((week, wi) => {
        const items = week.periods.flatMap((p) => p.activities);
        const n = items.filter((a) => starsOf(a) > 0).length;
        const won = learner && weekDone(week);
        const stones: Stone[] = week.periods.flatMap((period) =>
          period.activities.map((activity, i) => ({ kind: "activity" as const, activity, period, firstInPeriod: i === 0 })),
        );
        stones.push({
          kind: "trophy",
          picture: "trophy",
          name: `Week ${week.weekNo} Champ`,
          how: won ? "You won this trophy!" : `Finish all ${items.length} to win it`,
          earned: won,
        });
        if (wi === unit.weeks.length - 1)
          stones.push({
            kind: "trophy",
            picture: "graduate",
            name: `${unit.title} Graduate`,
            how: allDone && learner ? "You finished the unit!" : "Finish the whole unit",
            earned: learner && allDone,
          });

        return (
          <section key={week.id} id={`week-${week.weekNo}`} className="path-week" aria-labelledby={`week-${week.weekNo}-title`}>
            <div className="path-week-head">
              <span className="path-week-no">Week {week.weekNo}</span>
              <div>
                <h2 id={`week-${week.weekNo}-title`}>{week.title}</h2>
                <p className="muted">{week.goal}</p>
              </div>
              {learner && (
                <span className={won ? "path-week-count won" : "path-week-count"}>
                  {won ? <img className="path-mini" src={PICTURE.trophy} alt="Won" width={256} height={256} /> : `${n}/${items.length}`}
                </span>
              )}
            </div>

            <TrailBoard
              count={stones.length}
              walked={(k) => {
                const prev = stones[k];
                return learner && (prev.kind === "trophy" ? prev.earned : starsOf(prev.activity) > 0);
              }}
              render={(i, style) => {
                const stone = stones[i];

                if (stone.kind === "trophy")
                  return (
                    <li key={stone.name} className={`path-step trophy ${stone.earned ? "earned" : ""}`} style={style}>
                      <div className="path-hit" role="img" aria-label={`${stone.name}: ${stone.how}`}>
                        <span className="path-stone">
                          <img src={PICTURE[stone.picture]} alt="" width={256} height={256} loading="lazy" />
                        </span>
                        <span className="path-label">
                          <strong>{stone.name}</strong>
                          <span className="small muted">{stone.how}</span>
                        </span>
                      </div>
                    </li>
                  );

                const { activity, period } = stone;
                const got = starsOf(activity);
                const state = !learner ? "open" : activity.id === next?.id ? "now" : got > 0 ? "done" : "ahead";
                const what = KINDS[activity.kind];
                return (
                  <li key={activity.id} ref={state === "now" ? here : undefined} className={`path-step ${state}`} style={style}>
                    <Link
                      to={`/activity/${activity.id}`}
                      className={`path-hit tone-${KIND_TONE[activity.kind]}`}
                      aria-label={`${activity.title}, ${what.label}${learner ? `, ${got} of 3 stars` : ""}${state === "now" ? ", up next" : ""}`}
                    >
                      <span className="path-stone">
                        <img src={PICTURE[activity.kind]} alt="" width={256} height={256} loading="lazy" />
                        {state === "done" && (
                          <span className="path-tick" aria-hidden>
                            ✓
                          </span>
                        )}
                        {state === "now" && (
                          <span className="path-flag" aria-hidden>
                            {finished === 0 ? "Start" : "Next"}
                          </span>
                        )}
                        {stone.firstInPeriod && (
                          <span className="path-period" aria-hidden>
                            P{period.periodNo}
                            {period.lab && " · Lab"}
                          </span>
                        )}
                      </span>
                      <span className="path-label">
                        <strong>{activity.title}</strong>
                        <span className="path-kind">{what.label}</span>
                        {learner && <Stars count={got} size="sm" />}
                      </span>
                    </Link>
                  </li>
                );
              }}
            />
          </section>
        );
      })}

      {others.length > 0 && (
        <section className="path-more" aria-label="More units">
          <h2 className="kid-title">More units</h2>
          <div className="path-more-list">
            {others.map((u) => {
              const list = u.weeks.flatMap((w) => w.periods.flatMap((p) => p.activities));
              const d = list.filter((a) => starsOf(a) > 0).length;
              return (
                <Link key={u.id} to={`/unit/${u.id}`} className="path-more-card card">
                  <span className="path-more-emoji" aria-hidden>
                    {unitPicture(u.unitNo) ? <img src={unitPicture(u.unitNo)} alt="" width={256} height={256} loading="lazy" /> : u.emoji}
                  </span>
                  <span>
                    <span className="eyebrow">
                      Unit {u.unitNo} · {u.covers}
                    </span>
                    <strong>{u.title}</strong>
                    {learner && (
                      <span className="small muted">
                        {d} of {list.length} done
                      </span>
                    )}
                  </span>
                  <span className="path-more-go" aria-hidden>
                    →
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </Page>
  );
}
