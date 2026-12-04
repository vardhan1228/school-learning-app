// One class's overview: today's attendance, the 30-day rate and latest exam at a glance, today's
// attendance as a row of faces, adding students, the roster with totals, and a progress grid.
import { useEffect, useState } from "react";

import { api } from "../../api";
import { Link } from "../../router";
import { useApp } from "../../state";
import type { ClassDetail, NewAccount } from "../../types";
import { Avatar } from "../Avatar";
import { activeAt, BackLink, ErrorBox, Icon, Page, Spinner } from "../ui";
import { TeacherLeave } from "../Leave";
import { AddStudents, showMobile } from "./AddStudents";
import { ClassHeader } from "./ClassHeader";
import { ClassRoll } from "./ClassRoll";

export function ClassPage({ classId }: { classId: string }) {
  const { course } = useApp();
  const [data, setData] = useState<ClassDetail | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  // While login slips are on screen, printing shows only them.
  const [slips, setSlips] = useState<NewAccount[] | null>(null);

  const load = () => {
    setError("");
    api.classDetail(classId).then(setData, (e: Error) => setError(e.message));
  };
  useEffect(load, [classId]);

  if (error)
    return (
      <Page>
        <BackLink to="/" label="Classes" />
        <ErrorBox message={error} onRetry={load} />
      </Page>
    );
  if (!data)
    return (
      <Page>
        <Spinner />
      </Page>
    );

  const periods = course.units.flatMap((u) => u.weeks.flatMap((w) => w.periods));
  const total = periods.reduce((n, p) => n + p.activities.length, 0);
  const cell = new Map(data.grid.map((g) => [`${g.studentId}:${g.periodId}`, g]));

  const { today, attendance30, latestExam } = data.stats;
  const withPhone = data.students.filter((s) => s.parentPhone).length;
  const q = query.trim().toLowerCase();
  const shown = q ? data.students.filter((s) => s.name.toLowerCase().includes(q) || s.login.includes(q)) : data.students;

  return (
    <Page wide>
      <div className={slips ? "no-print" : ""}>
        <ClassHeader
          classId={classId}
          name={data.class.name}
          code={data.class.code}
          teacherName={data.class.teacherName ?? null}
          onSaved={(c) => setData((d) => d && { ...d, class: { ...d.class, ...c } })}
          active="overview"
        />
        <section className="kpi-row" aria-label="Class at a glance">
          <div className="card kpi">
            <span className="kpi-label">Students</span>
            <strong className="kpi-value">{data.students.length}</strong>
            <span className="kpi-sub">{data.students.length ? `${withPhone} with a parent's number` : "Add your students below"}</span>
          </div>
          <Link to={`/class/${classId}/attendance`} className="card kpi kpi-link">
            <span className="kpi-label">Present today</span>
            <strong className="kpi-value">
              {today.marked ? (
                <>
                  {today.present} <small>of {today.marked}</small>
                </>
              ) : (
                "—"
              )}
            </strong>
            <span className="kpi-sub">
              {today.marked
                ? today.marked < data.students.length
                  ? `${data.students.length - today.marked} not marked yet`
                  : "Everyone marked"
                : "Take attendance →"}
            </span>
          </Link>
          <div className="card kpi">
            <span className="kpi-label">Attendance, 30 days</span>
            <strong className="kpi-value">{attendance30.marked ? `${Math.round((attendance30.present / attendance30.marked) * 100)}%` : "—"}</strong>
            <span className="kpi-sub">{attendance30.marked ? `${attendance30.present} of ${attendance30.marked} student-days` : "No attendance yet"}</span>
          </div>
          <Link to={latestExam ? `/exam/${latestExam.id}` : `/class/${classId}/marks`} className="card kpi kpi-link">
            <span className="kpi-label">{latestExam ? latestExam.name : "Latest exam"}</span>
            <strong className="kpi-value">{latestExam?.pct != null ? `${Math.round(latestExam.pct)}%` : "—"}</strong>
            <span className="kpi-sub">{latestExam ? (latestExam.pct != null ? "Class average so far" : "No marks typed yet") : "Make an exam →"}</span>
          </Link>
        </section>
        {data.students.length > 0 && <ClassRoll classId={classId} />}
        <TeacherLeave classId={classId} className={data.class.name} />
      </div>

      <AddStudents key={classId} classId={classId} className={data.class.name} open={data.students.length === 0} onAdded={load} onSlips={setSlips} />

      {data.students.length === 0 ? (
        !slips && (
          <div className="card empty">
            <span className="emoji-lg" aria-hidden>
              🎒
            </span>
            <p>No students yet. Type their names above to make their accounts.</p>
          </div>
        )
      ) : (
        <div className={slips ? "no-print" : ""}>
          <div className="section-head">
            <h2 className="section-title">Students</h2>
            {data.students.length > 6 && (
              <label className="search-box">
                <Icon name="user" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a student" aria-label="Find a student" />
              </label>
            )}
          </div>
          <div className="card table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Parent's mobile</th>
                  <th>Stars</th>
                  <th>Points</th>
                  <th>Done</th>
                  <th title="Days present out of days marked, over the last 30 days">Attendance</th>
                  <th>Last practice</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link to={`/student/${s.id}`} className="student-cell">
                        <Avatar value={s.avatar} size="sm" />
                        <span>
                          {s.name}
                          <span className="small muted"> @{s.login}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="nowrap">
                      {s.parentPhone ? (
                        <a href={`tel:${s.parentPhone}`}>{showMobile(s.parentPhone)}</a>
                      ) : (
                        <Link to={`/student/${s.id}`} className="small">
                          Add number
                        </Link>
                      )}
                    </td>
                    <td>⭐ {s.stars}</td>
                    <td>{s.xp}</td>
                    <td>
                      {s.done}/{total}
                    </td>
                    <td className="nowrap">
                      {s.attendance.marked ? (
                        <>
                          {Math.round((s.attendance.present / s.attendance.marked) * 100)}%{" "}
                          <span className="small muted">
                            ({s.attendance.present}/{s.attendance.marked} days)
                          </span>
                        </>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>{activeAt(s.lastActive)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="section-title">Progress by period</h2>
          <div className="card table-wrap">
            <table className="grid-table">
              <thead>
                <tr>
                  <th>Student</th>
                  {periods.map((p) => (
                    <th key={p.id} title={p.sectionsCovered}>
                      P{p.periodNo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.students.map((s) => (
                  <tr key={s.id}>
                    <td className="grid-name">
                      <Link to={`/student/${s.id}`}>{s.name}</Link>
                    </td>
                    {periods.map((p) => {
                      const g = cell.get(`${s.id}:${p.id}`);
                      const share = g ? g.done / p.activities.length : 0;
                      const level = share === 0 ? 0 : share < 0.5 ? 1 : share < 1 ? 2 : 3;
                      return (
                        <td
                          key={p.id}
                          className={`heat heat-${level}`}
                          title={`${s.name}, period ${p.periodNo}: ${g?.done ?? 0} of ${p.activities.length} done`}
                        >
                          {g ? `${g.done}/${p.activities.length}` : ""}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small muted legend">
              <span className="heat heat-1">some</span> <span className="heat heat-2">most</span> <span className="heat heat-3">all</span> activities done in
              that period
            </p>
          </div>
        </div>
      )}
    </Page>
  );
}
