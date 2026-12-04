// One student, for their teacher: every try with what they said or chose, a new password, and
// removing them from the class or deleting them for good.
import { useEffect, useState, type FormEvent } from "react";

import { api } from "../../api";
import { fmt, resultFor } from "../../marks";
import { Link, navigate } from "../../router";
import { useApp } from "../../state";
import type { StudentDetail } from "../../types";
import { Avatar, hasPhoto } from "../Avatar";
import { PhotoButtons } from "../Photo";
import { StudentActivityView } from "../StudentActivity";
import { activeAt, BackLink, Bar, ErrorBox, Page, Spinner } from "../ui";
import { showMobile } from "./AddStudents";
import { examDate } from "./MarksPage";

export function StudentPage({ studentId }: { studentId: string }) {
  const { course } = useApp();
  const [data, setData] = useState<StudentDetail | null>(null);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");
  const [deleteNote, setDeleteNote] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [phone, setPhone] = useState("");
  const [phoneNote, setPhoneNote] = useState("");

  const load = () => {
    setError("");
    api.student(studentId).then(setData, (e: Error) => setError(e.message));
  };
  useEffect(load, [studentId]);

  if (error) return <Page><BackLink to="/" label="Classes" /><ErrorBox message={error} onRetry={load} /></Page>;
  if (!data) return <Page><Spinner /></Page>;
  const { student } = data;

  const reset = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.resetPassword(student.id, password);
      setNote(`New password set. Tell ${student.name} to sign in with it.`);
      setPassword("");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Couldn't set the password.");
    }
  };

  const savePhone = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const { parentPhone } = await api.setParentPhone(student.id, phone);
      setData((d) => d && { ...d, student: { ...d.student, parentPhone } });
      setPhone("");
      setPhoneNote("Saved.");
    } catch (err) {
      setPhoneNote(err instanceof Error ? err.message : "Couldn't save the number.");
    }
  };

  const remove = async () => {
    if (!confirm(`Remove ${student.name} from ${student.className}? They can't practise until they join a class with a code. Their stars are kept.`)) return;
    try {
      await api.removeStudent(student.id);
      navigate(`/class/${student.classId}`, { replace: true });
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Couldn't remove the student.");
    }
  };

  const deleteForGood = async () => {
    if (!confirm(`Delete ${student.name} for good? Their account, stars, every try, chats with Tara, typing and drawings are all deleted. This can't be undone.`)) return;
    setDeleting(true);
    setDeleteNote("");
    try {
      await api.deleteStudent(student.id);
      navigate(`/class/${student.classId}`, { replace: true });
    } catch (err) {
      setDeleting(false);
      setDeleteNote(err instanceof Error ? err.message : "Couldn't delete the student.");
    }
  };

  const first = student.name.split(" ")[0];
  const present = data.attendance.filter((a) => a.status === "present").length;
  const latest = data.marks.find((e) => e.subjects.some((x) => x.marks !== null || x.absent));
  const latestResult = latest && resultFor(latest.subjects.map((x, i) => ({ id: i, name: x.name, maxMarks: x.maxMarks })), (i) => latest.subjects[i]);
  const total = course.units.reduce((n, u) => n + u.weeks.reduce((m, w) => m + w.periods.reduce((k, p) => k + p.activities.length, 0), 0), 0);

  return (
    <Page wide>
      <BackLink to={`/class/${student.classId}`} label={student.className} />
      <header className="card report-head">
        <Avatar value={student.avatar} size="lg" />
        <div className="report-title">
          <p className="eyebrow">Student</p>
          <h1>{student.name}</h1>
          <dl className="report-meta">
            <div>
              <dt>Class</dt>
              <dd>
                <Link to={`/class/${student.classId}`}>{student.className}</Link>
              </dd>
            </div>
            <div>
              <dt>Username</dt>
              <dd>{student.login}</dd>
            </div>
            <div>
              <dt>Parent's mobile</dt>
              <dd>{student.parentPhone ? <a href={`tel:${student.parentPhone}`}>{showMobile(student.parentPhone)}</a> : <span className="tag warn">Not given</span>}</dd>
            </div>
            <div>
              <dt>Last practice</dt>
              <dd>{activeAt(data.summary.lastActive)}</dd>
            </div>
          </dl>
        </div>
      </header>

      <section className="kpi-row" aria-label={`${first} at a glance`}>
        <div className="card kpi">
          <span className="kpi-label">Attendance</span>
          <strong className="kpi-value">{data.attendance.length ? `${Math.round((present / data.attendance.length) * 100)}%` : "—"}</strong>
          <span className="kpi-sub">{data.attendance.length ? `${present} present · ${data.attendance.length - present} absent` : "Not marked yet"}</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">{latest ? latest.name : "Latest exam"}</span>
          <strong className="kpi-value">
            {latestResult?.pct != null ? (
              <>
                {fmt(Math.round(latestResult.pct * 10) / 10)}% <span className={`grade g-${latestResult.grade![0]}`}>{latestResult.grade}</span>
              </>
            ) : (
              "—"
            )}
          </strong>
          <span className="kpi-sub">{latestResult ? `${fmt(latestResult.total)} of ${latestResult.max} marks` : "No marks yet"}</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Activities done</span>
          <strong className="kpi-value">
            {data.summary.done} <small>of {total}</small>
          </strong>
          <Bar value={total ? data.summary.done / total : 0} label={`${data.summary.done} of ${total} activities done`} />
        </div>
        <div className="card kpi">
          <span className="kpi-label">Stars</span>
          <strong className="kpi-value">
            {data.summary.stars} <small>of {total * 3}</small>
          </strong>
          <span className="kpi-sub">From lesson activities</span>
        </div>
      </section>

      <div className="report-grid">
        <StudentAttendance attendance={data.attendance} classId={student.classId} name={student.name} />
        <StudentMarks exams={data.marks} classId={student.classId} name={student.name} />
      </div>

      <StudentActivityView activity={data} name={student.name} />

      <h2 className="section-title">Manage {first}'s account</h2>
      <div className="manage-grid">
        <section className="card">
          <h3>Photo</h3>
          <p className="small muted">
            {hasPhoto(student.avatar) ? `${first}'s photo, added by the parent or you.` : `No photo yet. The parent is asked for it when they sign in, or you can add it now.`}
          </p>
          <PhotoButtons
            again={hasPhoto(student.avatar)}
            save={async (photo) => {
              const { avatar } = await api.studentPhoto(student.id, photo);
              setData((d) => d && { ...d, student: { ...d.student, avatar } });
            }}
          />
        </section>
        <section className="card">
          <h3>Parent's mobile</h3>
          <p className="small muted">The parent signs in with this number and {first}'s username.</p>
          <form className="inline-form" onSubmit={savePhone}>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={student.parentPhone ? showMobile(student.parentPhone) : "98765 43210"}
              inputMode="tel"
              maxLength={16}
              aria-label="Parent's mobile number"
              required
            />
            <button className="btn btn-primary">{student.parentPhone ? "Change" : "Save"}</button>
          </form>
          {phoneNote && <p className="form-note">{phoneNote}</p>}
        </section>

        <section className="card">
          <h3>New password</h3>
          <p className="small muted">For when {first} forgets theirs. They're signed out until they use the new one.</p>
          <form className="inline-form" onSubmit={reset}>
            <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="4+ characters, like 5831" minLength={4} aria-label="New password" required />
            <button className="btn btn-primary">Set</button>
          </form>
          {note && <p className="form-note">{note}</p>}
        </section>

        <section className="card danger-zone">
          <h3>Remove or delete</h3>
          <p className="small muted">Removing keeps {first}'s stars and work, and they can join another class with its code. Deleting erases everything and can't be undone.</p>
          <div className="row-tools">
            <button type="button" className="btn btn-ghost" onClick={() => void remove()}>
              Remove from class
            </button>
            <button type="button" className="btn btn-danger" disabled={deleting} onClick={() => void deleteForGood()}>
              {deleting ? "Deleting…" : "Delete for good"}
            </button>
          </div>
          {deleteNote && <p className="form-note">{deleteNote}</p>}
        </section>
      </div>
    </Page>
  );
}

// The last 120 days of attendance: totals, and the days they were away.
function StudentAttendance({ attendance, classId, name }: { attendance: StudentDetail["attendance"]; classId: string; name: string }) {
  const present = attendance.filter((a) => a.status === "present").length;
  const away = attendance.filter((a) => a.status === "absent");
  const first = name.split(" ")[0];
  const date = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  return (
    <section className="card">
      <div className="att-day-head">
        <h2>Attendance</h2>
        <Link to={`/class/${classId}/attendance`} className="btn btn-ghost btn-sm">
          Open register
        </Link>
      </div>
      {attendance.length === 0 ? (
        <p className="muted">No attendance marked for {first} yet.</p>
      ) : (
        <>
          <p className="att-counts">
            <span className="att-pill present">{present} present</span>
            <span className="att-pill absent">{away.length} absent</span>
            <span className="small muted">
              {Math.round((present / attendance.length) * 100)}% of {attendance.length} marked days in the last 4 months
            </span>
          </p>
          {away.length > 0 && (
            <>
              <h3 className="report-sub">Days absent</h3>
              <ul className="att-dates">
                {away.map((a) => (
                  <li key={a.day}>{date(a.day)}</li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

// Their marks in every exam of the class, with the total, percentage, grade and result.
function StudentMarks({ exams, classId, name }: { exams: StudentDetail["marks"]; classId: string; name: string }) {
  return (
    <section className="card">
      <div className="att-day-head">
        <h2>Marks</h2>
        <Link to={`/class/${classId}/marks`} className="btn btn-ghost btn-sm">
          All exams
        </Link>
      </div>
      {exams.length === 0 ? (
        <p className="muted">No exams yet for {name.split(" ")[0]}'s class.</p>
      ) : (
        <div className="student-exams">
          {exams.map((e) => {
            const subjects = e.subjects.map((s, i) => ({ id: i, name: s.name, maxMarks: s.maxMarks }));
            const r = resultFor(subjects, (i) => e.subjects[i]);
            return (
              <Link key={e.id} to={`/exam/${e.id}`} className="student-exam">
                <div className="student-exam-head">
                  <strong>{e.name}</strong>
                  <span className="small muted">{examDate(e.heldOn)}</span>
                </div>
                <table className="table compact">
                  <tbody>
                    {e.subjects.map((s) => (
                      <tr key={s.name}>
                        <td>{s.name}</td>
                        <td className="num">{s.absent ? <span className="result fail">AB</span> : s.marks === null ? <span className="muted">—</span> : fmt(s.marks)}</td>
                        <td className="num muted">/{s.maxMarks}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th>Total</th>
                      <th className="num">{r.filled ? fmt(r.total) : "—"}</th>
                      <th className="num muted">/{subjects.reduce((n, s) => n + s.maxMarks, 0)}</th>
                    </tr>
                  </tfoot>
                </table>
                <p className="student-exam-foot">
                  {r.pct === null ? (
                    <span className="muted small">No marks yet</span>
                  ) : (
                    <>
                      <span>{fmt(Math.round(r.pct * 10) / 10)}%</span>
                      <span className={`grade g-${r.grade![0]}`}>{r.grade}</span>
                      {r.pass !== null && <span className={r.pass ? "result pass" : "result fail"}>{r.pass ? "Pass" : "Fail"}</span>}
                    </>
                  )}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
