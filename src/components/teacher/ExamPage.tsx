// One exam's marks sheet: students down the side, subjects across. Marks save a moment after
// they're typed; totals, percentage, grade, rank and pass or fail work themselves out, with each
// subject's class average and top mark underneath.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { api } from "../../api";
import { fmt, GRADE_SCALE, parseCell, PASS_PERCENT, ranks, resultFor, type Cell, type Result } from "../../marks";
import { Link, navigate } from "../../router";
import type { ExamDetail, MarkEntry } from "../../types";
import { BackLink, ErrorBox, Page, Spinner } from "../ui";
import { ExamForm, examDate } from "./MarksPage";

const SAVE_AFTER_MS = 700;
const key = (studentId: string, subjectId: number) => `${studentId}:${subjectId}`;
const shown = (c: Cell) => (c.absent ? "AB" : c.marks === null ? "" : fmt(c.marks));

export function ExamPage({ examId }: { examId: string }) {
  const [data, setData] = useState<ExamDetail | null>(null);
  const [error, setError] = useState("");
  // What's typed in each cell, as typed.
  const [draft, setDraft] = useState(new Map<string, string>());
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const pending = useRef(new Map<string, MarkEntry>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = () => {
    setError("");
    api.exam(examId).then(
      (d) => {
        setData(d);
        setDraft(new Map(d.marks.map((m) => [key(m.studentId, m.subjectId), shown(m)])));
      },
      (e: Error) => setError(e.message),
    );
  };
  useEffect(load, [examId]);

  const flush = async () => {
    clearTimeout(timer.current);
    if (!pending.current.size) return;
    const batch = [...pending.current.values()];
    pending.current = new Map();
    setSaving(true);
    try {
      await api.saveMarks(examId, batch);
      setSaveError("");
    } catch (e) {
      // Put them back, unless they've been typed over since.
      for (const m of batch) {
        const k = key(m.studentId, m.subjectId);
        if (!pending.current.has(k)) pending.current.set(k, m);
      }
      setSaveError(e instanceof Error ? e.message : "Couldn't save the marks.");
    } finally {
      setSaving(false);
    }
  };
  // Anything not yet saved goes when the page is left.
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => void flushRef.current(), []);

  if (error) return <Page><BackLink to="/" label="Classes" /><ErrorBox message={error} onRetry={load} /></Page>;
  if (!data) return <Page><Spinner /></Page>;
  const { exam, subjects, students } = data;
  const maxTotal = subjects.reduce((n, s) => n + s.maxMarks, 0);

  // Each typed cell as marks, AB, or a mistake.
  const parsed = new Map<string, ReturnType<typeof parseCell>>();
  for (const st of students) for (const s of subjects) parsed.set(key(st.id, s.id), parseCell(draft.get(key(st.id, s.id)) ?? "", s.maxMarks));
  const cellOf = (studentId: string) => (subjectId: number) => {
    const p = parsed.get(key(studentId, subjectId));
    return p && "cell" in p ? p.cell : undefined;
  };
  const results = new Map<string, Result>(students.map((st) => [st.id, resultFor(subjects, cellOf(st.id))]));
  const rankOf = ranks(results);
  const complete = [...results.values()].filter((r) => r.complete);
  const passed = complete.filter((r) => r.pass).length;
  const classAvg = complete.length ? complete.reduce((n, r) => n + (r.pct ?? 0), 0) / complete.length : null;
  const topId = [...rankOf].find(([, r]) => r === 1)?.[0];
  const subjectStats = subjects.map((s) => {
    const got = students.map((st) => cellOf(st.id)(s.id)).filter((c): c is Cell => !!c && c.marks !== null && !c.absent).map((c) => c.marks!);
    return { avg: got.length ? got.reduce((a, b) => a + b, 0) / got.length : null, top: got.length ? Math.max(...got) : null };
  });

  const type = (studentId: string, subjectId: number, max: number, raw: string) => {
    setDraft((d) => new Map(d).set(key(studentId, subjectId), raw));
    const p = parseCell(raw, max);
    if ("error" in p) {
      pending.current.delete(key(studentId, subjectId));
      return;
    }
    pending.current.set(key(studentId, subjectId), { studentId, subjectId, ...p.cell });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
  };

  // Enter and the arrow keys move around the sheet like a spreadsheet.
  const move = (e: KeyboardEvent<HTMLInputElement>, row: number, col: number) => {
    const to =
      e.key === "Enter" || e.key === "ArrowDown" ? [row + (e.shiftKey && e.key === "Enter" ? -1 : 1), col] : e.key === "ArrowUp" ? [row - 1, col] : null;
    if (!to) return;
    const next = document.querySelector<HTMLInputElement>(`input[data-cell="${to[0]}:${to[1]}"]`);
    if (next) {
      e.preventDefault();
      next.focus();
      next.select();
    }
  };

  const remove = async () => {
    if (!confirm(`Delete ${exam.name} and all its marks? This can't be undone.`)) return;
    try {
      await api.deleteExam(exam.id);
      navigate(`/class/${exam.classId}/marks`, { replace: true });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Couldn't delete the exam.");
    }
  };

  const unsaved = pending.current.size > 0;
  const mistakes = [...parsed.values()].filter((p) => "error" in p).length;

  return (
    <Page wide>
      <div className="no-print">
        <BackLink to={`/class/${exam.classId}/marks`} label={`Marks · ${exam.className}`} />
      </div>
      <header className="att-head">
        <div>
          <p className="eyebrow">Marks sheet · {exam.className}</p>
          <h1>{exam.name}</h1>
          <p className="muted">
            {examDate(exam.heldOn)} · {subjects.length} {subjects.length === 1 ? "subject" : "subjects"} · {maxTotal} marks in all
          </p>
        </div>
        <div className="row-tools no-print">
          <button className="btn btn-ghost btn-sm" onClick={() => setEditing((v) => !v)}>
            Edit exam
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => void flush().then(() => window.print())}>
            Print
          </button>
          <button className="btn btn-ghost btn-sm danger-text" onClick={() => void remove()}>
            Delete
          </button>
        </div>
      </header>

      {editing && (
        <div className="no-print">
          <ExamForm
            title="Edit exam"
            initial={{ name: exam.name, heldOn: exam.heldOn, subjects }}
            submitLabel="Save exam"
            onCancel={() => setEditing(false)}
            onSubmit={async (changed) => {
              await flush();
              await api.updateExam(exam.id, changed);
              setEditing(false);
              load();
            }}
          />
        </div>
      )}

      <section className="kpi-row marks-kpis" aria-label="Class results">
        <div className="card kpi">
          <span className="kpi-label">Class average</span>
          <strong className="kpi-value">{classAvg === null ? "—" : `${fmt(Math.round(classAvg * 10) / 10)}%`}</strong>
          <span className="kpi-sub">Students with every subject entered</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Passed</span>
          <strong className="kpi-value">
            {passed} <small>of {complete.length}</small>
          </strong>
          <span className="kpi-sub">{PASS_PERCENT}% or more in every subject</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Top of the class</span>
          <strong className="kpi-value kpi-name">{topId ? students.find((s) => s.id === topId)?.name : "—"}</strong>
          <span className="kpi-sub">{topId ? `${fmt(results.get(topId)!.total)} / ${maxTotal} · ${fmt(Math.round(results.get(topId)!.pct! * 10) / 10)}%` : "Waiting for marks"}</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Marks entered</span>
          <strong className="kpi-value">
            {[...parsed.values()].filter((p) => "cell" in p && (p.cell.marks !== null || p.cell.absent)).length} <small>of {students.length * subjects.length}</small>
          </strong>
          <span className="kpi-sub save-state" aria-live="polite">
            {saveError ? (
              <span className="form-error">
                {saveError}{" "}
                <button type="button" className="link-btn" onClick={() => void flush()}>
                  Try again
                </button>
              </span>
            ) : saving || unsaved ? (
              "Saving…"
            ) : mistakes ? (
              `${mistakes} ${mistakes === 1 ? "mark needs" : "marks need"} fixing`
            ) : (
              "All changes saved"
            )}
          </span>
        </div>
      </section>

      {students.length === 0 ? (
        <div className="card empty">
          <p>
            No students in {exam.className} yet. <Link to={`/class/${exam.classId}`}>Add students</Link> first.
          </p>
        </div>
      ) : (
        <section className="card marks-card">
          <div className="table-wrap">
            <table className="table marks-sheet">
              <thead>
                <tr>
                  <th className="ms-no">#</th>
                  <th className="ms-name">Student</th>
                  {subjects.map((s) => (
                    <th key={s.id} className="ms-subject">
                      {s.name}
                      <small>/{s.maxMarks}</small>
                    </th>
                  ))}
                  <th className="ms-calc">
                    Total
                    <small>/{maxTotal}</small>
                  </th>
                  <th className="ms-calc">%</th>
                  <th className="ms-calc">Grade</th>
                  <th className="ms-calc">Rank</th>
                  <th className="ms-calc">Result</th>
                </tr>
              </thead>
              <tbody>
                {students.map((st, row) => {
                  const r = results.get(st.id)!;
                  return (
                    <tr key={st.id}>
                      <td className="ms-no">{row + 1}</td>
                      <th className="ms-name" scope="row">
                        <Link to={`/student/${st.id}`}>{st.name}</Link>
                      </th>
                      {subjects.map((s, col) => {
                        const k = key(st.id, s.id);
                        const p = parsed.get(k)!;
                        const c = "cell" in p ? p.cell : null;
                        const low = c && (c.absent || (c.marks !== null && (c.marks / s.maxMarks) * 100 < PASS_PERCENT));
                        return (
                          <td key={s.id} className="ms-cell">
                            <input
                              data-cell={`${row}:${col}`}
                              className={"error" in p ? "bad" : low ? "low" : c?.absent ? "ab" : ""}
                              value={draft.get(k) ?? ""}
                              onChange={(e) => type(st.id, s.id, s.maxMarks, e.target.value)}
                              onKeyDown={(e) => move(e, row, col)}
                              onFocus={(e) => e.target.select()}
                              onBlur={() => void flush()}
                              inputMode="decimal"
                              maxLength={5}
                              aria-label={`${st.name}, ${s.name}, out of ${s.maxMarks}`}
                              aria-invalid={"error" in p}
                              title={"error" in p ? p.error : undefined}
                            />
                          </td>
                        );
                      })}
                      <td className="ms-calc strong">{r.filled ? fmt(r.total) : "—"}</td>
                      <td className="ms-calc">{r.pct === null ? "—" : `${fmt(Math.round(r.pct * 10) / 10)}`}</td>
                      <td className="ms-calc">{r.grade ? <span className={`grade g-${r.grade[0]}`}>{r.grade}</span> : "—"}</td>
                      <td className="ms-calc">{rankOf.get(st.id) ?? "—"}</td>
                      <td className="ms-calc">
                        {r.pass === null ? <span className="muted small">{r.filled ? `${r.filled}/${subjects.length}` : "—"}</span> : r.pass ? <span className="result pass">Pass</span> : <span className="result fail">Fail</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td />
                  <th className="ms-name" scope="row">
                    Class average
                  </th>
                  {subjectStats.map((s, i) => (
                    <td key={subjects[i].id} className="ms-calc">
                      {s.avg === null ? "—" : fmt(Math.round(s.avg * 10) / 10)}
                    </td>
                  ))}
                  <td colSpan={5} />
                </tr>
                <tr>
                  <td />
                  <th className="ms-name" scope="row">
                    Highest
                  </th>
                  {subjectStats.map((s, i) => (
                    <td key={subjects[i].id} className="ms-calc">
                      {s.top === null ? "—" : fmt(s.top)}
                    </td>
                  ))}
                  <td colSpan={5} />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="small muted marks-help">
            Type each mark and it saves by itself; press Enter to go down. Type <strong>AB</strong> if a student was absent. Totals, %, grade and rank
            work themselves out. Rank and Pass/Fail show once every subject is in. Pass mark: {PASS_PERCENT}% in each subject. Grades: {GRADE_SCALE}.
          </p>
        </section>
      )}
    </Page>
  );
}
