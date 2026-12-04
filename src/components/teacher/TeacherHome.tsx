// A teacher's dashboard: today across all their classes (students, attendance, who practised in
// the app, latest exam averages); for one class, today's note to parents with the newest drawings
// from AI Studio, quick actions, and today's attendance as a row of faces; parents' leave requests
// to approve or reject; then every class.
import { useEffect, useRef, useState, type FormEvent, type Ref } from "react";

import { api } from "../../api";
import { Link } from "../../router";
import { rememberClassInfo } from "../../classInfo";
import type { ClassDrawing, ClassSummary } from "../../types";
import { Bar, ErrorBox, Icon, Page, Spinner } from "../ui";
import { TeacherLeave } from "../Leave";
import { ClassTeacher } from "./ClassHeader";
import { ClassRoll } from "./ClassRoll";
import { lastClass, rememberClass } from "./OpenClass";

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
// "Ms Rao" stays "Ms Rao"; "Anita Rao" becomes "Anita".
const callName = (name: string) => (/^(mr|mrs|ms|miss|dr|sir|madam)\.?$/i.test(name.split(" ")[0]) ? name : name.split(" ")[0]);
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

export function TeacherHome() {
  const [classes, setClasses] = useState<ClassSummary[] | null>(null);
  const [drawings, setDrawings] = useState<ClassDrawing[]>([]);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [busy, setBusy] = useState(false);
  // The class the updates, quick actions and faces are for.
  const [picked, setPicked] = useState(lastClass);
  const [writing, setWriting] = useState(false);
  const updates = useRef<HTMLElement>(null);

  const load = () => {
    setError("");
    api.classes().then(
      (r) => {
        setClasses(r.classes);
        setDrawings(r.drawings);
      },
      (e: Error) => setError(e.message),
    );
  };
  useEffect(load, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.createClass(name, teacherName);
      setName("");
      setTeacherName("");
      setAdding(false);
      pick(r.class.id);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make the class.");
    } finally {
      setBusy(false);
    }
  };

  const pick = (id: string) => {
    setPicked(id);
    setWriting(false);
    rememberClass(id);
  };

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const list = classes ?? [];
  const cls = list.find((c) => c.id === picked) ?? list.find((c) => c.students > 0) ?? list[0];
  const students = list.reduce((n, c) => n + c.students, 0);
  const sum = (f: (c: ClassSummary) => number) => list.reduce((n, c) => n + f(c), 0);
  const presentToday = sum((c) => c.stats?.today.present ?? 0);
  const markedToday = sum((c) => c.stats?.today.marked ?? 0);
  const practised = sum((c) => c.activeToday ?? 0);
  const examPcts = list.map((c) => c.stats?.latestExam?.pct).filter((p): p is number => typeof p === "number");
  const examAvg = examPcts.length ? examPcts.reduce((a, b) => a + b, 0) / examPcts.length : null;
  const toTake = list.find((c) => c.students > 0 && (c.stats?.today.marked ?? 0) < c.students);
  useEffect(() => {
    if (cls) rememberClassInfo({ id: cls.id, name: cls.name, teacherName: cls.teacherName ?? null });
  }, [cls?.id, cls?.name, cls?.teacherName]);
  const savedClass = (c: { name: string; teacherName: string | null }) => setClasses((all) => all && all.map((x) => (x.id === cls?.id ? { ...x, ...c } : x)));

  const newClassForm = (
    <form className="card new-class-form" onSubmit={create}>
      <h2>New class</h2>
      <p className="muted small">The class as students know it, like “2A”, and its class teacher, whose name parents see. You'll add students next.</p>
      <div className="inline-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Class, like 2A" maxLength={60} aria-label="Class" autoFocus required />
        <input
          value={teacherName}
          onChange={(e) => setTeacherName(e.target.value)}
          placeholder="Class teacher, like Mrs Lakshmi"
          maxLength={60}
          aria-label="Class teacher"
          required
        />
        <button className="btn btn-primary" disabled={busy || !name.trim() || !teacherName.trim()}>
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
            {greeting()}
            {cls?.teacherName ? `, ${callName(cls.teacherName)}` : ""}{" "}
            <span className="wave" aria-hidden>
              💜
            </span>
          </h1>
          <p className="muted">
            {classes ? `${list.length} ${list.length === 1 ? "class" : "classes"} · ${students} ${students === 1 ? "student" : "students"}` : " "}
          </p>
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
              <span className="kpi-label">Attendance today</span>
              <strong className="kpi-value">{markedToday ? `${presentToday}/${markedToday}` : "—"}</strong>
              <span className="kpi-sub">{markedToday ? `${pct(presentToday, markedToday)} present` : "Not taken yet"}</span>
              {markedToday > 0 && <Bar value={presentToday / markedToday} tone="good" label={`${presentToday} of ${markedToday} present`} />}
            </div>
            <div className="card kpi has-icon tone-pink">
              <span className="kpi-icon" aria-hidden>
                <Icon name="sparkles" />
              </span>
              <span className="kpi-label">Practised today</span>
              <strong className="kpi-value">{practised}</strong>
              <span className="kpi-sub">{students ? `of ${students} used the app` : "No students yet"}</span>
            </div>
            <div className="card kpi has-icon tone-blue">
              <span className="kpi-icon" aria-hidden>
                <Icon name="chart" />
              </span>
              <span className="kpi-label">Latest exams</span>
              <strong className="kpi-value">{examAvg === null ? "—" : `${Math.round(examAvg)}%`}</strong>
              <span className="kpi-sub">{examPcts.length ? "Class average" : "No marks yet"}</span>
            </div>
          </section>

          {(adding || list.length === 0) && newClassForm}

          {cls && (
            <>
              {list.length > 1 && (
                <div className="roll-tabs dash-class-tabs" role="tablist" aria-label="Class">
                  {list.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="tab"
                      aria-selected={c.id === cls.id}
                      className={c.id === cls.id ? "on" : ""}
                      onClick={() => pick(c.id)}
                    >
                      {c.name}
                      {(c.leaveWaiting ?? 0) > 0 && (
                        <span className="tab-count" title={`${c.leaveWaiting} leave ${c.leaveWaiting === 1 ? "request" : "requests"} waiting`}>
                          {c.leaveWaiting}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              <ClassTeacher key={`teacher-${cls.id}`} classId={cls.id} name={cls.name} teacherName={cls.teacherName ?? null} onSaved={savedClass} />

              <div className="dash-today">
                <TodayUpdate
                  key={cls.id}
                  cardRef={updates}
                  cls={cls}
                  drawings={drawings.filter((d) => d.classId === cls.id)}
                  writing={writing}
                  setWriting={setWriting}
                  onSaved={(note) => setClasses((all) => all && all.map((c) => (c.id === cls.id ? { ...c, note } : c)))}
                />

                <section className="card quick-card">
                  <h2>
                    <span className="quick-bolt" aria-hidden>
                      ⚡
                    </span>{" "}
                    Quick actions
                  </h2>
                  <nav className="quick-actions">
                    <button
                      type="button"
                      className="quick tone-purple"
                      onClick={() => {
                        setWriting(true);
                        updates.current?.scrollIntoView({ block: "nearest" });
                      }}
                    >
                      <Icon name="pencil" /> Write today's note <Icon name="arrow" />
                    </button>
                    <Link to={`/class/${(toTake ?? cls).id}/attendance`} className="quick tone-green">
                      <Icon name="calendar" /> Mark attendance <Icon name="arrow" />
                    </Link>
                    <Link to={`/class/${cls.id}/marks`} className="quick tone-blue">
                      <Icon name="clipboard" /> Enter marks <Icon name="arrow" />
                    </Link>
                    <Link to={`/class/${cls.id}`} className="quick tone-pink">
                      <Icon name="plus" /> Add students <Icon name="arrow" />
                    </Link>
                  </nav>
                </section>
              </div>

              {cls.students > 0 && <ClassRoll key={cls.id} classId={cls.id} />}

              <TeacherLeave
                key={`leave-${cls.id}`}
                classId={cls.id}
                className={cls.name}
                onChange={(n) => setClasses((all) => all && all.map((c) => (c.id === cls.id ? { ...c, leaveWaiting: n } : c)))}
              />
            </>
          )}

          {list.length > 0 && (
            <section className="dash-classes">
              <h2 className="section-title">My classes</h2>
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
                          <dd>{!c.students ? "—" : t?.marked ? `${t.present}/${t.marked}` : <span className="tag warn">Not taken</span>}</dd>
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
            </section>
          )}
        </>
      )}
    </Page>
  );
}

// Today's update for one class: the teacher's note to parents (they see it on their child's page)
// and the class's newest drawings from AI Studio.
function TodayUpdate({
  cardRef,
  cls,
  drawings,
  writing,
  setWriting,
  onSaved,
}: {
  cardRef: Ref<HTMLElement>;
  cls: ClassSummary;
  drawings: ClassDrawing[];
  writing: boolean;
  setWriting: (on: boolean) => void;
  onSaved: (note: string) => void;
}) {
  const [text, setText] = useState(cls.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api.saveNote(cls.id, new Date().toLocaleDateString("en-CA"), text);
      onSaved(r.text);
      setWriting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the note.");
    } finally {
      setBusy(false);
    }
  };
  const cancel = () => {
    setText(cls.note ?? "");
    setError("");
    setWriting(false);
  };

  return (
    <section className="card today-update" ref={cardRef}>
      <header className="today-update-head">
        <h2>
          <Icon name="clipboard" /> Today's update
        </h2>
        <span className="small muted">{cls.name} parents see this</span>
      </header>
      {writing ? (
        <form className="note-form" onSubmit={save}>
          <label htmlFor="daily-note" className="note-title">
            Daily note
          </label>
          <textarea
            id="daily-note"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="What did the class do today? For example: We read a story about a lion and sang the colours song."
            autoFocus
          />
          {error && <p className="form-error">{error}</p>}
          <div className="note-actions">
            <button className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? "Saving…" : "Save note"}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={cancel}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <button type="button" className="note-title" onClick={() => setWriting(true)}>
            Daily note <Icon name="pencil" />
          </button>
          {cls.note ? (
            <p className="note-text">{cls.note}</p>
          ) : (
            <p className="muted note-text">No note yet today. Write a few lines about the class's day, and parents see it on their child's page.</p>
          )}
        </>
      )}
      <div className="today-pics">
        {drawings.length ? (
          drawings.map((d) => (
            <Link key={d.id} to={`/student/${d.studentId}`} className="today-pic">
              <img src={`/api/drawings/${encodeURIComponent(d.id)}`} alt={`${d.studentName}'s drawing${d.title ? ` of ${d.title}` : ""}`} loading="lazy" />
              <span className="small">
                <strong>{d.studentName.split(" ")[0]}</strong>
                {d.title && ` · ${d.title}`}
              </span>
            </Link>
          ))
        ) : (
          <p className="muted small today-pics-empty">
            <Icon name="image" /> Drawings your students make in AI Studio show up here.
          </p>
        )}
      </div>
    </section>
  );
}
