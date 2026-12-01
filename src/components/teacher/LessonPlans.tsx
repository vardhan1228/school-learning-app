// The teachers' lesson plans, read from D1: the unit overview, the period allocation table, and
// each period's plan, resources and homework, with the student activities beside them.
import { useState } from "react";

import { useApp } from "../../state";
import { KINDS } from "../../stats";
import { BackLink, ErrorBox, Page } from "../ui";

export function LessonPlans() {
  const { course } = useApp();
  const [unitId, setUnitId] = useState(course.units[0]?.id);
  const unit = course.units.find((u) => u.id === unitId);
  if (!unit) return <Page><ErrorBox message="No lesson plans yet." /></Page>;

  return (
    <Page wide>
      <div className="no-print">
        <BackLink to="/" label="Classes" />
      </div>
      <header className="plan-head">
        <div className="plan-banner">
          <span className="plan-level">Lesson plan</span>
          <h1>
            <span className="plan-no">{unit.unitNo}</span> {unit.title}
          </h1>
        </div>
        <div className="plan-meta">
          <div>
            <h3>This unit covers</h3>
            <p>{unit.covers}</p>
          </div>
          <div>
            <h3>Teaching learning materials</h3>
            <ul>
              {unit.materials.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
          <div className="no-print plan-actions">
            {course.units.length > 1 && (
              <select value={unit.id} onChange={(e) => setUnitId(Number(e.target.value))} aria-label="Unit">
                {course.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNo}: {u.title}
                  </option>
                ))}
              </select>
            )}
            <button className="btn btn-soft" onClick={() => window.print()}>
              🖨️ Print
            </button>
          </div>
        </div>
      </header>

      <section className="card">
        <h2>Period allocation ({unit.totalPeriods} periods)</h2>
        <div className="table-wrap">
          <table className="table plan-table">
            <thead>
              <tr>
                <th>Weeks</th>
                <th>Sections covered</th>
                <th>Period no.</th>
              </tr>
            </thead>
            <tbody>
              {unit.weeks.flatMap((week) =>
                week.periods.map((p, i) => (
                  <tr key={p.id}>
                    {i === 0 && (
                      <td rowSpan={week.periods.length} className="week-cell">
                        Week {week.weekNo}: {week.title}
                      </td>
                    )}
                    <td>{p.sectionsCovered}</td>
                    <td className="center">{p.periodNo}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </section>

      {unit.weeks.map((week) => (
        <section key={week.id} className="plan-week">
          <h2 className="section-title">
            Week {week.weekNo}: {week.title}
          </h2>
          {week.periods.map((p) => (
            <article key={p.id} className="card plan-period">
              <header className="plan-period-head">
                <h3>Period {p.periodNo}</h3>
                {p.pages && <span className="tag">Page {p.pages}</span>}
                {p.lab && <span className="tag">🎧 Lab day</span>}
              </header>
              <div className="plan-cols">
                <div>
                  <h4>Sections covered in this lesson</h4>
                  <ul>
                    {(p.sections ?? []).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Digital resources</h4>
                  {p.resources?.length ? (
                    <ul>
                      {p.resources.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted">—</p>
                  )}
                </div>
              </div>
              {p.note && <p className="lab-note">🧪 {p.note}</p>}
              {p.plan && p.plan.length > 0 && (
                <div className="plan-steps">
                  <h4>Lesson plan</h4>
                  {p.plan.map((step) => (
                    <div key={step.heading} className="plan-step">
                      <strong>{step.heading}</strong>
                      <ul>
                        {step.points.map((pt) => (
                          <li key={pt}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              {!p.plan?.length && !p.note && <p className="muted small">The detailed plan for this period hasn't been added yet.</p>}
              {p.homework && p.homework.length > 0 && (
                <div className="homework">
                  <h4>Suggested homework</h4>
                  <ul>
                    {p.homework.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="student-acts">
                <h4>In the student app</h4>
                <div className="chips">
                  {p.activities.map((a) => (
                    <span key={a.id} className="chip">
                      {KINDS[a.kind].emoji} {a.title}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </section>
      ))}
    </Page>
  );
}
