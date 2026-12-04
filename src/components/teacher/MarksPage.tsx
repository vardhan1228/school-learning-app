// A class's exams: make a new one (its name, date, subjects and maximum marks) and open any
// exam's marks sheet.
import { useEffect, useState, type FormEvent } from "react";

import { api } from "../../api";
import { DEFAULT_SUBJECTS, SUGGESTED_EXAMS } from "../../marks";
import { Link, navigate } from "../../router";
import type { ExamInput, ExamList } from "../../types";
import { BackLink, Bar, ErrorBox, Icon, Page, Spinner } from "../ui";
import { ClassHeader } from "./ClassHeader";

export const examDate = (day: string | null) =>
  day ? new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "No date";

export function MarksPage({ classId }: { classId: string }) {
  const [data, setData] = useState<ExamList | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  const load = () => {
    setError("");
    api.exams(classId).then(setData, (e: Error) => setError(e.message));
  };
  useEffect(load, [classId]);

  if (error)
    return (
      <Page>
        <BackLink to={`/class/${classId}`} label="Class" />
        <ErrorBox message={error} onRetry={load} />
      </Page>
    );
  if (!data)
    return (
      <Page>
        <Spinner />
      </Page>
    );

  // A new exam starts with the latest exam's subjects, or the usual ones.
  const latest = data.exams[0];
  const blank: ExamInput = {
    name: SUGGESTED_EXAMS.find((n) => !data.exams.some((e) => e.name === n)) ?? "",
    heldOn: null,
    subjects: latest ? latest.subjects.map((s) => ({ name: s.name, maxMarks: s.maxMarks })) : DEFAULT_SUBJECTS.map((name) => ({ name, maxMarks: 100 })),
  };

  return (
    <Page wide>
      <ClassHeader classId={classId} name={data.class.name} teacherName={data.class.teacherName ?? null} active="marks">
        {!adding && (
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Icon name="plus" /> New exam
          </button>
        )}
      </ClassHeader>

      {adding && (
        <ExamForm
          title="New exam"
          initial={blank}
          submitLabel="Make exam and enter marks"
          onCancel={() => setAdding(false)}
          onSubmit={async (exam) => {
            const { id } = await api.createExam(classId, exam);
            navigate(`/exam/${id}`);
          }}
        />
      )}

      {data.exams.length === 0 ? (
        !adding && (
          <div className="card empty">
            <span className="emoji-lg" aria-hidden>
              📝
            </span>
            <p>No exams yet. Make one, like “Unit Test 1”, then type each student's marks.</p>
          </div>
        )
      ) : (
        <section className="exam-grid">
          {data.exams.map((e) => {
            const cells = e.subjects.length * data.students;
            const max = e.subjects.reduce((n, s) => n + s.maxMarks, 0);
            return (
              <Link key={e.id} to={`/exam/${e.id}`} className="card exam-card">
                <p className="eyebrow">{examDate(e.heldOn)}</p>
                <h2>{e.name}</h2>
                <p className="small muted">
                  {e.subjects.length} {e.subjects.length === 1 ? "subject" : "subjects"} · {max} marks in all
                </p>
                <ul className="exam-subjects">
                  {e.subjects.map((s) => (
                    <li key={s.id}>
                      {s.name} <span className="muted">/{s.maxMarks}</span>
                    </li>
                  ))}
                </ul>
                <Bar value={cells ? Math.min(1, e.entered / cells) : 0} label={`${e.entered} of ${cells} marks entered`} />
                <p className="small muted">
                  {e.entered >= cells && cells > 0 ? "All marks entered" : `${e.entered} of ${cells} marks entered`} · Open marks sheet →
                </p>
              </Link>
            );
          })}
        </section>
      )}
    </Page>
  );
}

// The exam's name, date and subjects with maximum marks; the total maximum adds itself up.
export function ExamForm({
  title,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  title: string;
  initial: ExamInput;
  submitLabel: string;
  onSubmit: (exam: ExamInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [heldOn, setHeldOn] = useState(initial.heldOn ?? "");
  const [subjects, setSubjects] = useState(() => initial.subjects.map((s) => ({ ...s, maxMarks: String(s.maxMarks) })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = subjects.reduce((n, s) => n + (Number(s.maxMarks) || 0), 0);
  const edit = (i: number, change: Partial<(typeof subjects)[number]>) => setSubjects((ss) => ss.map((s, j) => (j === i ? { ...s, ...change } : s)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit({
        name,
        heldOn: heldOn || null,
        subjects: subjects.filter((s) => s.name.trim()).map((s) => ({ id: s.id, name: s.name.trim(), maxMarks: Number(s.maxMarks) })),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the exam.");
      setBusy(false);
    }
  };

  return (
    <form className="card exam-form" onSubmit={submit}>
      <h2>{title}</h2>
      <div className="exam-form-top">
        <label className="field">
          <span>Exam name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} list="exam-names" maxLength={60} placeholder="Unit Test 1" required />
          <datalist id="exam-names">
            {SUGGESTED_EXAMS.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Date (optional)</span>
          <input type="date" value={heldOn} onChange={(e) => setHeldOn(e.target.value)} />
        </label>
      </div>

      <div className="subject-rows">
        <div className="subject-row subject-row-head" aria-hidden>
          <span>Subject</span>
          <span>Maximum marks</span>
          <span />
        </div>
        {subjects.map((s, i) => (
          <div key={i} className="subject-row">
            <input value={s.name} onChange={(e) => edit(i, { name: e.target.value })} maxLength={40} placeholder="Subject" aria-label={`Subject ${i + 1}`} />
            <input
              value={s.maxMarks}
              onChange={(e) => edit(i, { maxMarks: e.target.value.replace(/\D/g, "") })}
              inputMode="numeric"
              maxLength={4}
              placeholder="100"
              aria-label={`${s.name || `Subject ${i + 1}`} maximum marks`}
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label={`Remove ${s.name || `subject ${i + 1}`}`}
              onClick={() => setSubjects((ss) => ss.filter((_, j) => j !== i))}
              disabled={subjects.length === 1}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <div className="exam-form-foot">
        <button
          type="button"
          className="link-btn"
          onClick={() => setSubjects((ss) => [...ss, { name: "", maxMarks: ss.at(-1)?.maxMarks ?? "100" }])}
          disabled={subjects.length >= 15}
        >
          ＋ Add subject
        </button>
        <span className="muted">
          Total: <strong>{total}</strong> marks
        </span>
      </div>
      {initial.subjects.some((s) => s.id) && <p className="small muted">Removing a subject also removes the marks typed for it.</p>}
      {error && <p className="form-error">{error}</p>}
      <div className="row-tools">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
