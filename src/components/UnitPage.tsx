// One unit as a lesson path: a header with the unit's progress and a "Continue" button, then each
// week as a winding trail of stepping stones (one per activity, coloured by kind) that ends in the
// week's trophy, and the unit's cap at the very end. Done stones are coloured in, the next one is
// big and pulsing, and the page scrolls to it. Teachers see every stone open, without progress.
import { useEffect, useRef, type CSSProperties } from "react";

import { Link } from "../router";
import { useApp } from "../state";
import { KINDS } from "../stats";
import type { Activity, Kind, Period } from "../types";
import { BackLink, ErrorBox, Page, Stars } from "./ui";

const KIND_TONE: Record<Kind, string> = {
  quiz: "orange",
  listen: "blue",
  words: "purple",
  repeat: "teal",
  roleplay: "pink",
  speak: "green",
  present: "red",
  checklist: "yellow",
};
// Where each stone sits across the trail (-1 is far left, 1 far right): a gentle wave.
const WAVE = [-0.9, -0.3, 0.35, 0.9, 0.35, -0.3];
// How far the wave swings, as a percentage of the trail's width (the CSS uses the same).
const SWING = 26;
const xAt = (i: number) => WAVE[i % WAVE.length];
const centre = (x: number) => 50 + x * SWING;

type Stone = { kind: "activity"; activity: Activity; period: Period; firstInPeriod: boolean } | { kind: "trophy"; name: string; how: string; emoji: string; earned: boolean };

// The trail between one stone and the next, as a curve in a 100 × 100 box stretched over the gap.
function TrailLink({ from, to, walked }: { from: number; to: number; walked: boolean }) {
  const a = centre(from);
  const b = centre(to);
  return (
    <svg className={walked ? "trail walked" : "trail"} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <path d={`M ${a} 0 C ${a} 55, ${b} 45, ${b} 100`} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Ring({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const r = 42;
  const around = 2 * Math.PI * r;
  return (
    <div className="path-ring" role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r={r} className="path-ring-track" />
        <circle cx="50" cy="50" r={r} className="path-ring-fill" strokeDasharray={`${(around * pct) / 100} ${around}`} />
      </svg>
      <span>
        <strong>{pct}%</strong>
        <small>done</small>
      </span>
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
    <Page>
      <BackLink to={user.role === "parent" ? "/kids" : "/"} label={user.role === "teacher" ? "Classes" : "Home"} />

      <header className="path-hero card">
        <div className="path-hero-main">
          <span className="path-hero-emoji" aria-hidden>
            {unit.emoji}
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
                <span aria-hidden>🏆</span>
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
                  <span>{weekDone(w) ? "🏆 Won" : `${n}/${items.length}`}</span>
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
        stones.push({ kind: "trophy", emoji: "🏆", name: `Week ${week.weekNo} Champ`, how: won ? "You won this trophy!" : `Finish all ${items.length} to win it`, earned: won });
        if (wi === unit.weeks.length - 1)
          stones.push({ kind: "trophy", emoji: "🎓", name: `${unit.title} Graduate`, how: allDone && learner ? "You finished the unit!" : "Finish the whole unit", earned: learner && allDone });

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
                  {won ? "🏆" : `${n}/${items.length}`}
                </span>
              )}
            </div>

            <ol className="path-trail">
              {stones.map((stone, i) => {
                const x = stone.kind === "trophy" ? 0 : xAt(i);
                const prev = i > 0 ? stones[i - 1] : null;
                const px = prev ? (prev.kind === "trophy" ? 0 : xAt(i - 1)) : 0;
                const walked = !!prev && learner && (prev.kind === "trophy" ? prev.earned : starsOf(prev.activity) > 0);
                const side = x > 0 ? "left" : "right";
                const style = { "--x": x } as CSSProperties;

                if (stone.kind === "trophy")
                  return (
                    <li key={stone.name} className={`path-step trophy ${stone.earned ? "earned" : ""}`} style={style}>
                      {prev && <TrailLink from={px} to={x} walked={walked} />}
                      <div className="path-hit" role="img" aria-label={`${stone.name}: ${stone.how}`}>
                        <span className="path-stone">
                          <span aria-hidden>{stone.emoji}</span>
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
                  <li key={activity.id} ref={state === "now" ? here : undefined} className={`path-step ${state} ${side}`} style={style}>
                    {prev && <TrailLink from={px} to={x} walked={walked} />}
                    <Link
                      to={`/activity/${activity.id}`}
                      className={`path-hit tone-${KIND_TONE[activity.kind]}`}
                      aria-label={`${activity.title}, ${what.label}${learner ? `, ${got} of 3 stars` : ""}${state === "now" ? ", up next" : ""}`}
                    >
                      <span className="path-stone">
                        <span aria-hidden>{what.emoji}</span>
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
                      </span>
                      <span className="path-label">
                        {stone.firstInPeriod && (
                          <span className="path-period">
                            Period {period.periodNo}
                            {period.lab && " · 🎧 Lab"}
                          </span>
                        )}
                        <strong>{activity.title}</strong>
                        <span className="path-kind">{what.label}</span>
                        {learner && <Stars count={got} size="sm" />}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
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
                    {u.emoji}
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
