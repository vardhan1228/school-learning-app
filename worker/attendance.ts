// Attendance: the class teacher marks each student present or absent for a day, or marks the day
// a holiday, and sees the month as a register.
import type { User } from "./auth";
import { HttpError, json, nowIso, readJson, str, type Env } from "./http";

type Status = "present" | "absent";
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

async function ownClass(env: Env, teacher: User, classId: string) {
  const row = await env.DB.prepare("SELECT id, name, teacher_name AS teacherName FROM classes WHERE id = ?1 AND teacher_id = ?2")
    .bind(classId, teacher.id)
    .first<{ id: string; name: string; teacherName: string | null }>();
  if (!row) throw new HttpError(404, "Class not found.");
  return row;
}

// A real calendar date that isn't after tomorrow (the teacher's today can be ahead of UTC).
function validDay(day: unknown): string {
  const d = String(day ?? "");
  const t = Date.parse(`${d}T00:00:00Z`);
  if (!DAY_RE.test(d) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) throw new HttpError(422, "Pick a date.");
  if (t > Date.now() + 86_400_000) throw new HttpError(422, "Attendance can't be marked for a day that hasn't come yet.");
  return d;
}

// GET /api/classes/:id/attendance?month=YYYY-MM: the class's students and every mark that month.
export async function classAttendance(env: Env, teacher: User, classId: string, url: URL): Promise<Response> {
  const cls = await ownClass(env, teacher, classId);
  const month = url.searchParams.get("month") ?? "";
  if (!MONTH_RE.test(month)) throw new HttpError(422, "Pick a month.");
  const [students, marks, holidays] = await env.DB.batch([
    env.DB.prepare("SELECT id, name, login, avatar FROM users WHERE class_id = ?1 AND role = 'student' ORDER BY name COLLATE NOCASE").bind(classId),
    env.DB.prepare("SELECT user_id, day, status FROM attendance WHERE class_id = ?1 AND day BETWEEN ?2 AND ?3").bind(classId, `${month}-01`, `${month}-31`),
    env.DB.prepare("SELECT day, name FROM holidays WHERE class_id = ?1 AND day BETWEEN ?2 AND ?3 ORDER BY day").bind(classId, `${month}-01`, `${month}-31`),
  ]);
  return json({
    class: cls,
    month,
    students: students.results,
    marks: (marks.results as { user_id: string; day: string; status: Status }[]).map((m) => ({ studentId: m.user_id, day: m.day, status: m.status })),
    holidays: holidays.results,
  });
}

// POST /api/classes/:id/attendance {day, marks: [{studentId, status: "present" | "absent" | null}]}.
// null takes a mark off.
export async function saveAttendance(request: Request, env: Env, teacher: User, classId: string): Promise<Response> {
  await ownClass(env, teacher, classId);
  const input = await readJson<{ day: string; marks: { studentId?: unknown; status?: unknown }[] }>(request);
  const day = validDay(input.day);
  if (await env.DB.prepare("SELECT 1 FROM holidays WHERE class_id = ?1 AND day = ?2").bind(classId, day).first())
    throw new HttpError(422, "That day is a holiday. Undo the holiday to mark attendance.");
  const marks = Array.isArray(input.marks) ? input.marks.slice(0, 100) : [];
  if (!marks.length) throw new HttpError(422, "Mark at least one student.");

  // Only students in this class can be marked.
  const { results } = await env.DB.prepare("SELECT id FROM users WHERE class_id = ?1 AND role = 'student'").bind(classId).all<{ id: string }>();
  const inClass = new Set(results.map((r) => r.id));
  const now = nowIso();
  const writes = marks
    .filter((m) => inClass.has(String(m.studentId)))
    .map((m) =>
      m.status === "present" || m.status === "absent"
        ? env.DB.prepare(
            `INSERT INTO attendance (user_id, day, class_id, status, marked_at) VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT (user_id, day) DO UPDATE SET class_id = excluded.class_id, status = excluded.status, marked_at = excluded.marked_at`,
          ).bind(String(m.studentId), day, classId, m.status, now)
        : env.DB.prepare("DELETE FROM attendance WHERE user_id = ?1 AND day = ?2").bind(String(m.studentId), day),
    );
  if (!writes.length) throw new HttpError(422, "Those students aren't in this class.");
  await env.DB.batch(writes);
  return json({ ok: true, saved: writes.length });
}

// POST /api/classes/:id/holiday {day, name, holiday}: makes the day a holiday for the class (its
// attendance marks are cleared), or makes it a school day again. Future days can be holidays.
export async function setHoliday(request: Request, env: Env, teacher: User, classId: string): Promise<Response> {
  await ownClass(env, teacher, classId);
  const input = await readJson<{ day: string; name: string; holiday: boolean }>(request);
  const d = String(input.day ?? "");
  if (!DAY_RE.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`))) throw new HttpError(422, "Pick a date.");
  if (input.holiday === false) {
    await env.DB.prepare("DELETE FROM holidays WHERE class_id = ?1 AND day = ?2").bind(classId, d).run();
    return json({ ok: true });
  }
  const name = str(input.name, 60);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO holidays (class_id, day, name) VALUES (?1, ?2, ?3) ON CONFLICT (class_id, day) DO UPDATE SET name = excluded.name").bind(
      classId,
      d,
      name,
    ),
    env.DB.prepare("DELETE FROM attendance WHERE class_id = ?1 AND day = ?2").bind(classId, d),
  ]);
  return json({ ok: true });
}

export type ClassAttendance = { today: { present: number; marked: number }; attendance30: { present: number; marked: number } };

// Each of a teacher's classes (or one class): how many are marked and present on `day`, and over
// the last 30 days. Only students still in the class count.
export async function attendanceByClass(env: Env, teacherId: string, day: string, classId: string | null = null) {
  const { results } = await env.DB.prepare(
    `SELECT a.class_id, SUM(a.day = ?2 AND a.status = 'present') AS present_today, SUM(a.day = ?2) AS marked_today,
            SUM(a.day >= date('now', '-30 days') AND a.status = 'present') AS present30, SUM(a.day >= date('now', '-30 days')) AS marked30
     FROM attendance a JOIN classes c ON c.id = a.class_id JOIN users u ON u.id = a.user_id AND u.class_id = a.class_id
     WHERE c.teacher_id = ?1 AND (?3 IS NULL OR a.class_id = ?3) AND a.day >= date('now', '-31 days') GROUP BY a.class_id`,
  )
    .bind(teacherId, day, classId)
    .all<{ class_id: string; present_today: number; marked_today: number; present30: number; marked30: number }>();
  return new Map<string, ClassAttendance>(
    results.map((r) => [
      r.class_id,
      { today: { present: r.present_today, marked: r.marked_today }, attendance30: { present: r.present30, marked: r.marked30 } },
    ]),
  );
}

// The teacher's date, from the app; UTC today if it didn't send a sensible one.
export function dayParam(url: URL): string {
  const d = url.searchParams.get("day") ?? "";
  return DAY_RE.test(d) ? d : new Date().toISOString().slice(0, 10);
}
