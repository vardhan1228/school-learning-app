// Leave requests (the user asked for them on 2026-12-04): a parent asks for their child to be away
// from school for some days, with a reason; the class teacher approves or rejects it, with an
// optional note back. The parent sees each request's answer and can take back one still waiting.
// Parents sign in on the child's account (auth.ts), so the parent's user is the child. A request
// goes to the child's own class only (the user asked, 2026-12-04): only that class's teacher sees
// it, class by class, and only while the child is still in that class.
import type { User } from "./auth";
import { allow, HttpError, json, nowIso, readJson, str, type Env } from "./http";
import { ownClass } from "./teacher";

type Row = {
  id: string;
  student_id: string;
  from_day: string;
  to_day: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  note: string | null;
  created_at: string;
  decided_at: string | null;
  name?: string;
  avatar?: string;
  class_name?: string;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 30;
const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

const view = (r: Row) => ({
  id: r.id,
  from: r.from_day,
  to: r.to_day,
  reason: r.reason,
  status: r.status,
  note: r.note,
  createdAt: r.created_at,
  decidedAt: r.decided_at,
  ...(r.name !== undefined ? { student: { id: r.student_id, name: r.name, avatar: r.avatar ?? "", className: r.class_name ?? "" } } : {}),
});

async function childRequests(env: Env, child: User) {
  const { results } = await env.DB.prepare(
    "SELECT id, student_id, from_day, to_day, reason, status, note, created_at, decided_at FROM leave_requests WHERE student_id = ?1 ORDER BY created_at DESC LIMIT 50",
  )
    .bind(child.id)
    .all<Row>();
  return results.map(view);
}

// The parent's requests, or, for a teacher, one of their classes' (?class=): every request still
// waiting and the ones answered in the last 30 days.
export async function listLeave(env: Env, user: User, url: URL): Promise<Response> {
  if (user.role === "parent") return json({ requests: await childRequests(env, user) });
  if (user.role !== "teacher") throw new HttpError(403, "Only parents and teachers see leave requests.");
  return json({ requests: await classRequests(env, user, url.searchParams.get("class") ?? "") });
}

async function classRequests(env: Env, teacher: User, classId: string) {
  const cls = await ownClass(env, teacher, classId);
  const { results } = await env.DB.prepare(
    `SELECT l.id, l.student_id, l.from_day, l.to_day, l.reason, l.status, l.note, l.created_at, l.decided_at, u.name, u.avatar
     FROM leave_requests l JOIN users u ON u.id = l.student_id AND u.class_id = l.class_id
     WHERE l.class_id = ?1 AND (l.status = 'pending' OR l.decided_at >= ?2)
     ORDER BY l.status = 'pending' DESC, l.created_at DESC LIMIT 100`,
  )
    .bind(cls.id, new Date(Date.now() - 30 * 86_400_000).toISOString())
    .all<Row>();
  return results.map((r) => view({ ...r, class_name: cls.name }));
}

// A parent sends a request to the class teacher.
export async function askLeave(request: Request, env: Env, child: User): Promise<Response> {
  if (!child.classId) throw new HttpError(422, "Your child isn't in a class yet, so there's no teacher to ask.");
  const input = await readJson<{ from: string; to: string; reason: string }>(request);
  const from = String(input.from ?? "");
  const to = String(input.to ?? "") || from;
  if (!DAY.test(from) || !DAY.test(to) || Number.isNaN(dayNumber(from)) || Number.isNaN(dayNumber(to))) throw new HttpError(422, "Pick the days of the leave.");
  if (to < from) throw new HttpError(422, "The last day can't be before the first day.");
  if (dayNumber(to) - dayNumber(from) + 1 > MAX_DAYS) throw new HttpError(422, `A leave can be at most ${MAX_DAYS} days. Send another request for more.`);
  const today = dayNumber(nowIso().slice(0, 10));
  if (dayNumber(from) < today - 30) throw new HttpError(422, "That's more than a month ago. Please speak to the teacher.");
  if (dayNumber(from) > today + 180) throw new HttpError(422, "That's more than six months away. Please send it nearer the time.");
  const reason = str(input.reason, 500);
  if (reason.length < 3) throw new HttpError(422, "Write a short reason for the leave.");
  if (!(await allow(env.DB, `leave:${child.id}`, 10))) throw new HttpError(429, "That's a lot of requests today. Please try again tomorrow.");
  await env.DB.prepare("INSERT INTO leave_requests (id, student_id, class_id, from_day, to_day, reason, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
    .bind(crypto.randomUUID(), child.id, child.classId, from, to, reason, nowIso())
    .run();
  return json({ requests: await childRequests(env, child) });
}

// A parent takes back a request the teacher hasn't answered yet.
export async function cancelLeave(env: Env, child: User, id: string): Promise<Response> {
  const done = await env.DB.prepare("DELETE FROM leave_requests WHERE id = ?1 AND student_id = ?2 AND status = 'pending'").bind(id, child.id).run();
  if (!done.meta.changes) throw new HttpError(409, "The teacher has already answered this request.");
  return json({ requests: await childRequests(env, child) });
}

// The class teacher approves or rejects a waiting request from a child in their class.
export async function decideLeave(request: Request, env: Env, teacher: User, id: string): Promise<Response> {
  const input = await readJson<{ status: string; note: string }>(request);
  const status = input.status === "approved" || input.status === "rejected" ? input.status : null;
  if (!status) throw new HttpError(422, "Approve or reject the request.");
  const note = str(input.note, 300) || null;
  const row = await env.DB.prepare(
    `SELECT l.class_id FROM leave_requests l JOIN classes c ON c.id = l.class_id JOIN users u ON u.id = l.student_id AND u.class_id = l.class_id
     WHERE l.id = ?1 AND c.teacher_id = ?2`,
  )
    .bind(id, teacher.id)
    .first<{ class_id: string }>();
  if (!row) throw new HttpError(404, "This request isn't for your class.");
  const done = await env.DB.prepare("UPDATE leave_requests SET status = ?1, note = ?2, decided_at = ?3 WHERE id = ?4 AND status = 'pending'")
    .bind(status, note, nowIso(), id)
    .run();
  if (!done.meta.changes) throw new HttpError(409, "This request has already been answered.");
  return json({ requests: await classRequests(env, teacher, row.class_id) });
}
