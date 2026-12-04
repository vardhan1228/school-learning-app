// The parent's page: their child's class and class teacher (the name set on the class, never the
// teacher's account name, which can be a shared "admin"), the teacher's latest notes to parents, their
// progress card (marks in every exam), school attendance and class holidays for the last year, and
// everything the child has done. Parents
// sign in on the child's account (see auth.ts).
import type { User } from "./auth";
import { json, type Env } from "./http";
import { studentMarks } from "./marks";
import { studentActivity } from "./teacher";

export async function parentHome(env: Env, parent: User): Promise<Response> {
  const row = await env.DB.prepare("SELECT c.teacher_name FROM users u LEFT JOIN classes c ON c.id = u.class_id WHERE u.id = ?1")
    .bind(parent.id)
    .first<{ teacher_name: string | null }>();
  const { results: attendance } = await env.DB.prepare(
    "SELECT day, status FROM attendance WHERE user_id = ?1 AND day >= date('now', '-365 days') ORDER BY day DESC",
  )
    .bind(parent.id)
    .all<{ day: string; status: "present" | "absent" }>();
  const { results: holidays } = await env.DB.prepare("SELECT day, name FROM holidays WHERE class_id = ?1 AND day >= date('now', '-365 days') ORDER BY day DESC")
    .bind(parent.classId)
    .all<{ day: string; name: string }>();
  const { results: notes } = await env.DB.prepare("SELECT day, text FROM class_notes WHERE class_id = ?1 ORDER BY day DESC LIMIT 5")
    .bind(parent.classId)
    .all<{ day: string; text: string }>();
  return json({
    ...(await studentActivity(env, parent.id)),
    notes,
    attendance,
    holidays,
    marks: parent.classId ? await studentMarks(env, parent.id, parent.classId) : [],
    child: { name: parent.name, login: parent.login, avatar: parent.avatar, className: parent.className, teacherName: row?.teacher_name ?? null },
  });
}
