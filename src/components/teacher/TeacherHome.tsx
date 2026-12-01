// A teacher's dashboard: today across all their classes (attendance, the 30-day rate, latest exam
// averages), quick actions, which classes still need attendance today, every class with its
// shortcuts, and today's attendance for one class as a row of faces.
import { useEffect, useState, type FormEvent } from "react";

import { api } from "../../api";
import { Link } from "../../router";
import { useApp } from "../../state";
import type { AttendanceMonth, ClassSummary } from "../../types";
import { Avatar } from "../Avatar";
import { Bar, ErrorBox, Icon, Page, Spinner } from "../ui";

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
// "Ms Rao" stays "Ms Rao"; "Anita Rao" becomes "Anita".
const callName = (name: string) => (/^(mr|mrs|ms|miss|dr|sir|madam)\.?$/i.test(name.split(" ")[0]) ? name : name.split(" ")[0]);
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

export function TeacherHome() {
  const { user, course } = useApp();
  const [classes, setClasses] = useState<ClassSummary[] | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError("");
    api.classes().then((r) => setClasses(r.classes), (e: Error) => setError(e.message));
  };
  useEffect(load, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.createClass(name);
      setName("");
      setAdding(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make the class.");
    } finally {
      setBusy(false);
    }
  };

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const list = classes ?? [];
  const students = list.reduce((n, c) => n + c.students, 0);
  const sum = (f: (c: ClassSummary) => number) => list.reduce((n, c) => n + f(c), 0);
  const presentToday = sum((c) => c.stats?.today.present ?? 0);
  const markedToday = sum((c) => c.stats?.today.marked ?? 0);
  const present30 = sum((c) => c.stats?.attendance30.present ?? 0);
  const marked30 = sum((c) => c.stats?.attendance30.marked ?? 0);
  const examPcts = list.map((c) => c.stats?.latestExam?.pct).filter((p): p is number => typeof p === "number");
  const examAvg = examPcts.length ? examPcts.reduce((a, b) => a + b, 0) / examPcts.length : null;
  const toTake = list.filter((c) => c.students > 0 && (c.stats?.today.marked ?? 0) < c.students);
  const unit = course.units[0];

  const newClassForm = (
    <form className="card new-class-form" onSubmit={create}>
      <h2>New class</h2>
      <p className="muted small">Give it the name students know, like “Class 2 A”. You'll add students next.</p>
      <div className="inline-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Class 2 A" maxLength={60} aria-label="Class name" autoFocus required />
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Making…" : "Make class"}
        </button>
        {list.length > 0 && (
          <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );

  return (
    <Page wide>
      <header className="dash-head">
        <div>
          <p className="eyebrow">{today}</p>
          <h1>
            {greeting()}, {callName(user.name)} <span className="wave" aria-hidden>💜</span>
          </h1>
          <p className="muted">{classes ? `${list.length} ${list.length === 1 ? "class" : "classes"} · ${students} ${students === 1 ? "student" : "students"}` : " "}</p>
        </div>
        {!adding && list.length > 0 && (
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Icon name="plus" /> New class
          </button>
        )}
      </header>

      {error && <ErrorBox message={error} onRetry={load} />}
      {!classes && !error && <Spinner />}

      {classes && (
        <>
          <section className="kpi-row" aria-label="Today">
            <div className="card kpi has-icon tone-purple">
              <span className="kpi-icon" aria-hidden>
                <Icon name="classes" />
              </span>
              <span className="kpi-label">Students</span>
              <strong className="kpi-value">{students}</strong>
              <span className="kpi-sub">
                in {list.length} {list.length === 1 ? "class" : "classes"}
              </span>
            </div>
            <div className="card kpi has-icon tone-green">
              <span className="kpi-icon" aria-hidden>
                <Icon name="calendar" />
              </span>
              <span className="kpi-label">Present today</span>
              <strong className="kpi-value">{markedToday ? `${presentToday}/${markedToday}` : "—"}</strong>
              <span className="kpi-sub">{markedToday ? `${pct(presentToday, markedToday)} present` : "Attendance not taken yet"}</span>
              {markedToday > 0 && <Bar value={presentToday / markedToday} tone="good" label={`${presentToday} of ${markedToday} present`} />}
            </div>
            <div className="card kpi has-icon tone-pink">
              <span className="kpi-icon" aria-hidden>
                <Icon name="check" />
              </span>
              <span className="kpi-label">Attendance, 30 days</span>
              <strong className="kpi-value">{pct(present30, marked30)}</strong>
              <span className="kpi-sub">{marked30 ? `${present30} of ${marked30} student-days` : "No attendance yet"}</span>
            </div>
            <div className="card kpi has-icon tone-blue">
              <span className="kpi-icon" aria-hidden>
                <Icon name="clipboard" />
              </span>
              <span className="kpi-label">Latest exams</span>
              <strong className="kpi-value">{examAvg === null ? "—" : `${Math.round(examAvg)}%`}</strong>
              <span className="kpi-sub">{examPcts.length ? `Class average, ${examPcts.length} ${examPcts.length === 1 ? "class" : "classes"}` : "No marks yet"}</span>
            </div>
          </section>

          {(adding || list.length === 0) && newClassForm}

          <div className="dash-grid">
            <section>
              <h2 className="section-title dash-title">My classes</h2>
              {list.length === 0 ? (
                <div className="card empty">
                  <p>No classes yet. Make your first class above, then add your students.</p>
                </div>
              ) : (
                <div className="class-tiles">
                  {list.map((c) => {
                    const t = c.stats?.today;
                    const exam = c.stats?.latestExam;
                    return (
                      <article key={c.id} className="card class-tile">
                        <Link to={`/class/${c.id}`} className="class-tile-head">
                          <span className="class-tile-badge" aria-hidden>
                            {c.name.replace(/^class\s*/i, "").slice(0, 4) || c.name.slice(0, 2)}
                          </span>
                          <span>
                            <strong>{c.name}</strong>
                            <span className="small muted">
                              {c.students} {c.students === 1 ? "student" : "students"} · code {c.code}
                            </span>
                          </span>
                        </Link>
                        <dl className="class-tile-stats">
                          <div>
                            <dt>Today</dt>
                            <dd>
                              {!c.students ? "—" : t?.marked ? `${t.present}/${t.marked}` : <span className="tag warn">Not taken</span>}
                            </dd>
                          </div>
                          <div>
                            <dt>30 days</dt>
                            <dd>{pct(c.stats?.attendance30.present ?? 0, c.stats?.attendance30.marked ?? 0)}</dd>
                          </div>
                          <div>
                            <dt>{exam ? exam.name : "Exams"}</dt>
                            <dd>{exam?.pct != null ? `${Math.round(exam.pct)}%` : "—"}</dd>
                          </div>
                        </dl>
                        <div className="class-tile-actions">
                          <Link to={`/class/${c.id}/attendance`} className="btn btn-soft btn-sm">
                            <Icon name="calendar" /> Attendance
                          </Link>
                          <Link to={`/class/${c.id}/marks`} className="btn btn-soft btn-sm">
                            <Icon name="clipboard" /> Marks
                          </Link>
                          <Link to={`/class/${c.id}`} className="btn btn-ghost btn-sm">
                            Open <Icon name="arrow" />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <aside className="dash-side">
              <section className="card">
                <h2>
                  <span aria-hidden>⚡</span> Quick actions
                </h2>
                <nav className="quick-actions">
                  {(toTake[0] ?? list[0]) && (
                    <Link to={`/class/${(toTake[0] ?? list[0]).id}/attendance`} className="quick tone-green">
                      <Icon name="calendar" /> Mark attendance <Icon name="arrow" />
                    </Link>
                  )}
                  {list[0] && (
                    <Link to={`/class/${list[0].id}`} className="quick tone-purple">
                      <Icon name="plus" /> Add students <Icon name="arrow" />
                    </Link>
                  )}
                  {list[0] && (
                    <Link to={`/class/${list[0].id}/marks`} className="quick tone-pink">
                      <Icon name="clipboard" /> Enter marks <Icon name="arrow" />
                    </Link>
                  )}
                  <Link to="/plans" className="quick tone-blue">
                    <Icon name="book" /> Lesson plans <Icon name="arrow" />
                  </Link>
                </nav>
              </section>

              <section className="card">
                <h2>Today's attendance</h2>
                {list.length === 0 ? (
                  <p className="muted small">Your classes will show here.</p>
                ) : toTake.length === 0 ? (
                  <p className="done-note">
                    <Icon name="check" /> {markedToday ? "Taken for every class. Well done!" : "Nothing to take."}
                  </p>
                ) : (
                  <ul className="todo-list">
                    {list.map((c) => {
                      const t = c.stats?.today;
                      const done = c.students > 0 && (t?.marked ?? 0) >= c.students;
                      return (
                        <li key={c.id}>
                          <span>
                            <strong>{c.name}</strong>
                            <span className="small muted">{!c.students ? "No students yet" : done ? `${t!.present} of ${c.students} present` : t?.marked ? `${t.marked} of ${c.students} marked` : "Not taken yet"}</span>
                          </span>
                          {done ? (
                            <span className="tag good">
                              <Icon name="check" /> Done
                            </span>
                          ) : c.students ? (
                            <Link to={`/class/${c.id}/attendance`} className="btn btn-primary btn-sm">
                              Take
                            </Link>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="card">
                <h2>Shortcuts</h2>
                <nav className="shortcut-list">
                  <Link to="/plans">
                    <Icon name="book" />
                    <span>
                      <strong>Lesson plans</strong>
                      <span className="small muted">Period-by-period plans, ready to print</span>
                    </span>
                  </Link>
                  {unit && (
                    <Link to={`/unit/${unit.id}`}>
                      <Icon name="cap" />
                      <span>
                        <strong>Student view</strong>
                        <span className="small muted">Try the activities in “{unit.title}”</span>
                      </span>
                    </Link>
                  )}
                  <Link to="/studio">
                    <Icon name="sparkles" />
                    <span>
                      <strong>AI Studio</strong>
                      <span className="small muted">Talk, typing and drawing with Tara</span>
                    </span>
                  </Link>
                </nav>
              </section>
            </aside>
          </div>

          {list.some((c) => c.students > 0) && <ClassRoll classes={list.filter((c) => c.students > 0)} />}
        </>
      )}
    </Page>
  );
}

// Today's attendance for one class as a row of faces, like a class photo. Tabs switch class.
function ClassRoll({ classes }: { classes: ClassSummary[] }) {
  const [classId, setClassId] = useState(classes[0].id);
  const [month, setMonth] = useState<AttendanceMonth | null>(null);
  const today = new Date().toLocaleDateString("en-CA");
  useEffect(() => {
    setMonth(null);
    api.attendance(classId, today.slice(0, 7)).then(setMonth, () => setMonth(null));
  }, [classId, today]);
  const status = new Map(month?.marks.filter((m) => m.day === today).map((m) => [m.studentId, m.status]));
  return (
    <section className="card class-roll">
      <header className="class-roll-head">
        <h2>
          <Icon name="classes" /> Class attendance
        </h2>
        {classes.length > 1 && (
          <div className="roll-tabs" role="tablist" aria-label="Class">
            {classes.map((c) => (
              <button key={c.id} type="button" role="tab" aria-selected={c.id === classId} className={c.id === classId ? "on" : ""} onClick={() => setClassId(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
        )}
        <Link to={`/class/${classId}/attendance`} className="roll-link">
          View attendance <Icon name="arrow" />
        </Link>
      </header>
      {!month ? (
        <Spinner />
      ) : (
        <ul className="roll">
          {month.students.map((st) => {
            const s = status.get(st.id);
            return (
              <li key={st.id}>
                <Link to={`/student/${st.id}`}>
                  <Avatar value={st.avatar} size="lg" />
                  <strong>{st.name.split(" ")[0]}</strong>
                  <span className={s === "present" ? "tag good" : s === "absent" ? "tag bad" : "tag"}>{s === "present" ? "Present" : s === "absent" ? "Absent" : "Not marked"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
