// One unit as a path: weeks, their periods, and each period's activities with stars.
import { Link } from "../router";
import { useApp } from "../state";
import { KINDS, studentStats, unitProgress } from "../stats";
import { BackLink, Bar, ErrorBox, Page, Stars } from "./ui";

export function UnitPage({ unitId }: { unitId: number }) {
  const { course, progress, days, user, studio } = useApp();
  const unit = course.units.find((u) => u.id === unitId);
  if (!unit) return <Page><ErrorBox message="That unit doesn't exist." /></Page>;
  const up = unitProgress(unit, progress);
  const nextId = user.role !== "teacher" ? studentStats(course, progress, days, studio).next?.activity.id : undefined;

  return (
    <Page>
      <BackLink to={user.role === "parent" ? "/kids" : "/"} label={user.role === "teacher" ? "Classes" : "Home"} />
      <header className="unit-head card">
        <span className="unit-emoji big" aria-hidden>
          {unit.emoji}
        </span>
        <div>
          <p className="eyebrow">
            Unit {unit.unitNo} · {unit.covers}
          </p>
          <h1>{unit.title}</h1>
          <p className="muted">{unit.summary}</p>
          {user.role !== "teacher" && (
            <>
              <Bar value={up.fraction} label="Unit progress" />
              <p className="small muted">
                {up.finished} of {up.total} activities done
              </p>
            </>
          )}
          {user.role === "teacher" && <p className="small muted">Student view: you can try every activity. Teachers' tries aren't saved.</p>}
        </div>
      </header>

      {unit.weeks.map((week) => (
        <section key={week.id} className="week">
          <div className="week-head">
            <span className="week-no">Week {week.weekNo}</span>
            <div>
              <h2>{week.title}</h2>
              <p className="muted">{week.goal}</p>
            </div>
          </div>
          <div className="period-list">
            {week.periods.map((period) => (
              <div key={period.id} className="period card">
                <div className="period-head">
                  <strong>Period {period.periodNo}</strong>
                  {period.lab && <span className="tag">🎧 Lab day</span>}
                </div>
                <ul className="activity-list">
                  {period.activities.map((a) => {
                    const row = progress.get(a.id);
                    return (
                      <li key={a.id}>
                        <Link to={`/activity/${a.id}`} className={`activity-row ${a.id === nextId ? "next" : ""} ${row?.stars ? "done" : ""}`}>
                          <span className="kind-icon" aria-hidden>
                            {KINDS[a.kind].emoji}
                          </span>
                          <span className="activity-name">
                            {a.title}
                            <span className="small muted">{KINDS[a.kind].label}</span>
                          </span>
                          {a.id === nextId && <span className="tag tag-next">Next</span>}
                          {user.role !== "teacher" && <Stars count={row?.stars ?? 0} size="sm" />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </Page>
  );
}
