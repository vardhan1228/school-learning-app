// Marks: a teacher's exams for a class, each with subjects and maximum marks, and every student's
// marks. Totals, percentages, grades and ranks are worked out in the app from these.
import type { User } from "./auth";
import { HttpError, json, nowIso, readJson, str, type Env } from "./http";

const MAX_SUBJECTS = 15;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

type SubjectRow = { id: number; name: string; max_marks: number };

async function ownClass(env: Env, teacher: User, classId: string) {
  const row = await env.DB.prepare("SELECT id, name, teacher_name AS teacherName FROM classes WHERE id = ?1 AND teacher_id = ?2")
    .bind(classId, teacher.id)
    .first<{ id: string; name: string; teacherName: string | null }>();
  if (!row) throw new HttpError(404, "Class not found.");
  return row;
}

async function ownExam(env: Env, teacher: User, examId: string) {
  const row = await env.DB.prepare(
    `SELECT e.id, e.name, e.held_on, c.id AS class_id, c.name AS class_name
     FROM exams e JOIN classes c ON c.id = e.class_id WHERE e.id = ?1 AND c.teacher_id = ?2`,
  )
    .bind(examId, teacher.id)
    .first<{ id: string; name: string; held_on: string | null; class_id: string; class_name: string }>();
  if (!row) throw new HttpError(404, "Exam not found.");
  return row;
}

type ExamInput = { name?: unknown; heldOn?: unknown; subjects?: { id?: unknown; name?: unknown; maxMarks?: unknown }[] };

// The exam's name, date and subjects from the form, checked.
function readExam(input: ExamInput) {
  const name = str(input.name, 60);
  if (!name) throw new HttpError(422, "Give the exam a name, like “Unit Test 1”.");
  const heldOn = typeof input.heldOn === "string" && DAY_RE.test(input.heldOn) ? input.heldOn : null;
  const subjects = (Array.isArray(input.subjects) ? input.subjects : [])
    .map((s) => ({ id: Number(s.id) || null, name: str(s.name, 40), maxMarks: Math.round(Number(s.maxMarks)) }))
    .filter((s) => s.name);
  if (!subjects.length) throw new HttpError(422, "Add at least one subject.");
  if (subjects.length > MAX_SUBJECTS) throw new HttpError(422, `An exam can have up to ${MAX_SUBJECTS} subjects.`);
  const bad = subjects.find((s) => !(s.maxMarks >= 1 && s.maxMarks <= 1000));
  if (bad) throw new HttpError(422, `Give ${bad.name} its maximum marks (1 to 1000).`);
  const names = new Set(subjects.map((s) => s.name.toLowerCase()));
  if (names.size !== subjects.length) throw new HttpError(422, "Two subjects have the same name.");
  return { name, heldOn, subjects };
}

// GET /api/classes/:id/exams: the class's exams, newest first, with their subjects and how many
// marks are in.
export async function listExams(env: Env, teacher: User, classId: string): Promise<Response> {
  const cls = await ownClass(env, teacher, classId);
  const [exams, subjects, counts, students] = await env.DB.batch([
    env.DB.prepare("SELECT id, name, held_on, created_at FROM exams WHERE class_id = ?1 ORDER BY COALESCE(held_on, created_at) DESC, created_at DESC").bind(
      classId,
    ),
    env.DB.prepare(
      "SELECT s.id, s.exam_id, s.name, s.max_marks FROM exam_subjects s JOIN exams e ON e.id = s.exam_id WHERE e.class_id = ?1 ORDER BY s.position",
    ).bind(classId),
    env.DB.prepare(
      `SELECT s.exam_id, COUNT(m.user_id) AS entered FROM exam_subjects s JOIN exams e ON e.id = s.exam_id
       JOIN marks m ON m.subject_id = s.id JOIN users u ON u.id = m.user_id AND u.class_id = e.class_id
       WHERE e.class_id = ?1 GROUP BY s.exam_id`,
    ).bind(classId),
    env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE class_id = ?1 AND role = 'student'").bind(classId),
  ]);
  const subs = subjects.results as (SubjectRow & { exam_id: string })[];
  const entered = new Map((counts.results as { exam_id: string; entered: number }[]).map((c) => [c.exam_id, c.entered]));
  return json({
    class: cls,
    students: (students.results[0] as { n: number }).n,
    exams: (exams.results as { id: string; name: string; held_on: string | null; created_at: string }[]).map((e) => ({
      id: e.id,
      name: e.name,
      heldOn: e.held_on,
      subjects: subs.filter((s) => s.exam_id === e.id).map((s) => ({ id: s.id, name: s.name, maxMarks: s.max_marks })),
      entered: entered.get(e.id) ?? 0,
    })),
  });
}

// POST /api/classes/:id/exams {name, heldOn, subjects: [{name, maxMarks}]}
export async function createExam(request: Request, env: Env, teacher: User, classId: string): Promise<Response> {
  await ownClass(env, teacher, classId);
  const exam = readExam(await readJson<ExamInput>(request));
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM exams WHERE class_id = ?1").bind(classId).first<number>("n");
  if ((count ?? 0) >= 100) throw new HttpError(422, "This class already has 100 exams.");
  const id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO exams (id, class_id, name, held_on, created_at) VALUES (?1, ?2, ?3, ?4, ?5)").bind(
      id,
      classId,
      exam.name,
      exam.heldOn,
      nowIso(),
    ),
    ...exam.subjects.map((s, i) =>
      env.DB.prepare("INSERT INTO exam_subjects (exam_id, name, max_marks, position) VALUES (?1, ?2, ?3, ?4)").bind(id, s.name, s.maxMarks, i),
    ),
  ]);
  return json({ id }, 201);
}

// GET /api/exams/:id: the exam, its subjects, the class's students and every mark.
export async function examDetail(env: Env, teacher: User, examId: string): Promise<Response> {
  const exam = await ownExam(env, teacher, examId);
  const [subjects, students, marks] = await env.DB.batch([
    env.DB.prepare("SELECT id, name, max_marks FROM exam_subjects WHERE exam_id = ?1 ORDER BY position").bind(examId),
    env.DB.prepare("SELECT id, name, login, avatar FROM users WHERE class_id = ?1 AND role = 'student' ORDER BY name COLLATE NOCASE").bind(exam.class_id),
    env.DB.prepare("SELECT m.subject_id, m.user_id, m.marks, m.absent FROM marks m JOIN exam_subjects s ON s.id = m.subject_id WHERE s.exam_id = ?1").bind(
      examId,
    ),
  ]);
  return json({
    exam: { id: exam.id, name: exam.name, heldOn: exam.held_on, classId: exam.class_id, className: exam.class_name },
    subjects: (subjects.results as SubjectRow[]).map((s) => ({ id: s.id, name: s.name, maxMarks: s.max_marks })),
    students: students.results,
    marks: (marks.results as { subject_id: number; user_id: string; marks: number | null; absent: number }[]).map((m) => ({
      subjectId: m.subject_id,
      studentId: m.user_id,
      marks: m.marks,
      absent: m.absent === 1,
    })),
  });
}

// POST /api/exams/:id {name, heldOn, subjects: [{id?, name, maxMarks}]}: rename, re-date, and
// change the subjects. A subject left out is removed with its marks.
export async function updateExam(request: Request, env: Env, teacher: User, examId: string): Promise<Response> {
  await ownExam(env, teacher, examId);
  const exam = readExam(await readJson<ExamInput>(request));
  const { results } = await env.DB.prepare("SELECT id, max_marks FROM exam_subjects WHERE exam_id = ?1").bind(examId).all<{ id: number; max_marks: number }>();
  const existing = new Map(results.map((r) => [r.id, r]));
  const kept = new Set(exam.subjects.filter((s) => s.id && existing.has(s.id)).map((s) => s.id));
  await env.DB.batch([
    env.DB.prepare("UPDATE exams SET name = ?1, held_on = ?2 WHERE id = ?3").bind(exam.name, exam.heldOn, examId),
    ...results.filter((r) => !kept.has(r.id)).map((r) => env.DB.prepare("DELETE FROM exam_subjects WHERE id = ?1").bind(r.id)),
    ...exam.subjects.flatMap((s, i) =>
      s.id && existing.has(s.id)
        ? [
            env.DB.prepare("UPDATE exam_subjects SET name = ?1, max_marks = ?2, position = ?3 WHERE id = ?4").bind(s.name, s.maxMarks, i, s.id),
            // A lower maximum can't leave marks above it.
            env.DB.prepare("UPDATE marks SET marks = ?1 WHERE subject_id = ?2 AND marks > ?1").bind(s.maxMarks, s.id),
          ]
        : [env.DB.prepare("INSERT INTO exam_subjects (exam_id, name, max_marks, position) VALUES (?1, ?2, ?3, ?4)").bind(examId, s.name, s.maxMarks, i)],
    ),
  ]);
  return json({ ok: true });
}

export async function deleteExam(env: Env, teacher: User, examId: string): Promise<Response> {
  await ownExam(env, teacher, examId);
  await env.DB.prepare("DELETE FROM exams WHERE id = ?1").bind(examId).run();
  return json({ ok: true });
}

// POST /api/exams/:id/marks {marks: [{subjectId, studentId, marks: number | null, absent}]}.
// marks null and not absent takes the mark off.
export async function saveMarks(request: Request, env: Env, teacher: User, examId: string): Promise<Response> {
  const exam = await ownExam(env, teacher, examId);
  const input = await readJson<{ marks: { subjectId?: unknown; studentId?: unknown; marks?: unknown; absent?: unknown }[] }>(request);
  const rows = Array.isArray(input.marks) ? input.marks.slice(0, 500) : [];
  const [subjects, students] = await env.DB.batch([
    env.DB.prepare("SELECT id, name, max_marks FROM exam_subjects WHERE exam_id = ?1").bind(examId),
    env.DB.prepare("SELECT id FROM users WHERE class_id = ?1 AND role = 'student'").bind(exam.class_id),
  ]);
  const subjectById = new Map((subjects.results as SubjectRow[]).map((s) => [s.id, s]));
  const inClass = new Set((students.results as { id: string }[]).map((s) => s.id));
  const now = nowIso();
  const writes = [];
  for (const r of rows) {
    const subject = subjectById.get(Number(r.subjectId));
    const studentId = String(r.studentId);
    if (!subject || !inClass.has(studentId)) continue;
    const absent = r.absent === true;
    const value = r.marks === null || r.marks === undefined || r.marks === "" ? null : Number(r.marks);
    if (value !== null && !(Number.isFinite(value) && value >= 0 && value <= subject.max_marks))
      throw new HttpError(422, `${subject.name} marks must be from 0 to ${subject.max_marks}.`);
    writes.push(
      value === null && !absent
        ? env.DB.prepare("DELETE FROM marks WHERE subject_id = ?1 AND user_id = ?2").bind(subject.id, studentId)
        : env.DB.prepare(
            `INSERT INTO marks (subject_id, user_id, marks, absent, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT (subject_id, user_id) DO UPDATE SET marks = excluded.marks, absent = excluded.absent, updated_at = excluded.updated_at`,
          ).bind(subject.id, studentId, absent ? null : Math.round(value! * 2) / 2, absent ? 1 : 0, now),
    );
  }
  if (writes.length) await env.DB.batch(writes);
  return json({ ok: true, saved: writes.length });
}

// One student's marks in every exam of their class, for the teacher's student page and the parent's
// Overview. marksAt is when the child's marks in that exam were last entered, so the Overview can
// say when results are new.
export async function studentMarks(env: Env, studentId: string, classId: string) {
  const { results } = await env.DB.prepare(
    `SELECT e.id AS exam_id, e.name AS exam_name, e.held_on, s.id AS subject_id, s.name AS subject, s.max_marks, m.marks, m.absent, m.updated_at
     FROM exams e JOIN exam_subjects s ON s.exam_id = e.id LEFT JOIN marks m ON m.subject_id = s.id AND m.user_id = ?1
     WHERE e.class_id = ?2 ORDER BY COALESCE(e.held_on, e.created_at) DESC, e.created_at DESC, s.position`,
  )
    .bind(studentId, classId)
    .all<{
      exam_id: string;
      exam_name: string;
      held_on: string | null;
      subject_id: number;
      subject: string;
      max_marks: number;
      marks: number | null;
      absent: number | null;
      updated_at: string | null;
    }>();
  const exams: {
    id: string;
    name: string;
    heldOn: string | null;
    marksAt: string | null;
    subjects: { name: string; maxMarks: number; marks: number | null; absent: boolean }[];
  }[] = [];
  for (const r of results) {
    let exam = exams.at(-1);
    if (exam?.id !== r.exam_id) exams.push((exam = { id: r.exam_id, name: r.exam_name, heldOn: r.held_on, marksAt: null, subjects: [] }));
    exam.subjects.push({ name: r.subject, maxMarks: r.max_marks, marks: r.marks, absent: r.absent === 1 });
    if ((r.marks !== null || r.absent === 1) && r.updated_at && (!exam.marksAt || r.updated_at > exam.marksAt)) exam.marksAt = r.updated_at;
  }
  return exams;
}

export type LatestExam = { id: string; name: string; heldOn: string | null; pct: number | null };

// Each class's latest exam and its class average so far (all marks typed / their maximums).
export async function latestExams(env: Env, teacherId: string, classId: string | null = null) {
  const { results } = await env.DB.prepare(
    `SELECT e.class_id, e.id, e.name, e.held_on,
            (SELECT SUM(COALESCE(m.marks, 0)) FROM marks m JOIN exam_subjects s ON s.id = m.subject_id
             JOIN users u ON u.id = m.user_id AND u.class_id = e.class_id WHERE s.exam_id = e.id) AS got,
            (SELECT SUM(s.max_marks) FROM marks m JOIN exam_subjects s ON s.id = m.subject_id
             JOIN users u ON u.id = m.user_id AND u.class_id = e.class_id WHERE s.exam_id = e.id) AS max
     FROM exams e JOIN classes c ON c.id = e.class_id
     WHERE c.teacher_id = ?1 AND (?2 IS NULL OR e.class_id = ?2)
       AND e.id = (SELECT e2.id FROM exams e2 WHERE e2.class_id = e.class_id ORDER BY COALESCE(e2.held_on, e2.created_at) DESC, e2.created_at DESC LIMIT 1)`,
  )
    .bind(teacherId, classId)
    .all<{ class_id: string; id: string; name: string; held_on: string | null; got: number | null; max: number | null }>();
  return new Map<string, LatestExam>(
    results.map((r) => [r.class_id, { id: r.id, name: r.name, heldOn: r.held_on, pct: r.max ? Math.round((r.got! / r.max) * 1000) / 10 : null }]),
  );
}
