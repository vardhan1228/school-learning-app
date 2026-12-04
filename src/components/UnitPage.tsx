// One unit as a lesson path: a header with the unit's progress and a "Continue" button, then each
// week as a board-game trail of stones (one per activity, with its picture, ringed in its kind's
// colour) that ends in the week's trophy, and the unit's cap at the very end. The trail runs across
// the whole width, a row at a time, turning at the edges (the user asked for a tidier path that
// uses the edges, 2026-12-04), with each stone's name under it. Done stones are coloured in, the
// next one is big and pulsing, and the page scrolls to it. Teachers see every stone open, without
// progress. The pictures were made with Gemini (the user asked for pictures, not emojis).
import { useEffect, useRef, useState, type CSSProperties } from "react";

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

// Each row of the trail is this tall (px, a little less on phones; it's set on the board as --row),
// with the stone's middle this far down (the CSS pads the stone to sit there).
const rowHeight = (cols: number) => (cols === 2 ? 200 : 214);
const STONE_Y = 66;

// Stones per row: fewer on smaller screens.
const columnsNow = () => (matchMedia("(min-width: 1180px)").matches ? 5 : matchMedia("(min-width: 900px)").matches ? 4 : matchMedia("(min-width: 600px)").matches ? 3 : 2);
function useColumns() {
  const [cols, setCols] = useState(columnsNow);
  useEffect(() => {
    const resized = () => setCols(columnsNow());
    addEventListener("resize", resized);
    return () => removeEventListener("resize", resized);
  }, []);
  return cols;
}

// Where stone i goes: rows left to right, then right to left, like a snake.
const cellOf = (i: number, cols: number) => {
  const row = Math.floor(i / cols);
  const col = row % 2 ? cols - 1 - (i % cols) : i % cols;
  return { row, col };
};

type Stone = { kind: "activity"; activity: Activity; period: Period; firstInPeriod: boolean } | { kind: "trophy"; name: string; how: string; picture: "trophy" | "graduate"; earned: boolean };

// The trail from one stone to the next, in a box of 100 units per column and 1 unit per px down: a
// gentle wave along a row, or a U-turn out to the edge between rows.
function trailPath(from: { row: number; col: number }, to: { row: number; col: number }, cols: number) {
  const row = rowHeight(cols);
  const ax = from.col * 100 + 50;
  const bx = to.col * 100 + 50;
  const ay = from.row * row + STONE_Y;
  const by = to.row * row + STONE_Y;
  if (from.row === to.row) return `M ${ax} ${ay} C ${ax + (bx - ax) / 3} ${ay - 18}, ${ax + ((bx - ax) * 2) / 3} ${ay + 18}, ${bx} ${by}`;
  const out = (from.col === cols - 1 ? 1 : -1) * 60;
  return `M ${ax} ${ay} C ${ax + out} ${ay}, ${ax + out} ${by}, ${bx} ${by}`;
}

export function UnitPage({ unitId }: { unitId: number }) {
  const { course, progress, user } = useApp();
  const here = useRef<HTMLLIElement>(null);
  const cols = useColumns();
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
    <Page wide>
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
                {learner ? (
                  <span>{weekDone(w) ? "Won" : `${n}/${items.length}`}</span>
                ) : (
                  <span>{items.length} activities</span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {unit.weeks.map((week, wi) => {
        const items = week.periods.flatMap((p) => p.activities);
        const n = items.filter((a) => starsOf(a) > 0).length;
        const won = learner && weekDone(week);
        const stones: Stone[] = week.periods.flatMap((period) => period.activities.map((activity, i) => ({ kind: "activity" as const, activity, period, firstInPeriod: i === 0 })));
        stones.push({ kind: "trophy", picture: "trophy", name: `Week ${week.weekNo} Champ`, how: won ? "You won this trophy!" : `Finish all ${items.length} to win it`, earned: won });
        if (wi === unit.weeks.length - 1)
          stones.push({ kind: "trophy", picture: "graduate", name: `${unit.title} Graduate`, how: allDone && learner ? "You finished the unit!" : "Finish the whole unit", earned: learner && allDone });
        const rows = Math.ceil(stones.length / cols);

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

            <div className="path-board" style={{ "--cols": cols, "--row": `${rowHeight(cols)}px` } as CSSProperties}>
              <svg className="path-lines" viewBox={`0 0 ${cols * 100} ${rows * rowHeight(cols)}`} preserveAspectRatio="none" aria-hidden>
                {stones.slice(1).map((_, k) => {
                  const prev = stones[k];
                  const walked = learner && (prev.kind === "trophy" ? prev.earned : starsOf(prev.activity) > 0);
                  return <path key={k} className={walked ? "walked" : undefined} d={trailPath(cellOf(k, cols), cellOf(k + 1, cols), cols)} vectorEffect="non-scaling-stroke" />;
                })}
              </svg>
              <ol className="path-trail">
                {stones.map((stone, i) => {
                  const { row, col } = cellOf(i, cols);
                  const style = { gridRow: row + 1, gridColumn: col + 1 } as CSSProperties;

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
                })}
              </ol>
            </div>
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
