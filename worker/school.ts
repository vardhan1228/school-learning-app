// The school portal's data (public/site/app.js keeps it as window.School): notices, exam dates,
// teachers' notes on a student, each class's subjects and syllabus progress, the students'
// admission records, leave requests and absences.
//
// Students, leave requests and absences are the React app's own rows (users + student_profiles,
// leave_requests, attendance), so the portal and the app always agree. The rest are JSON rows in
// school_items.
//
//   GET  /api/school        everything this user may see, in the portal's shapes
//   POST /api/school/sync   {changes: [{c, id, data} | {c, id, deleted: true}]}: the portal's edits;
//                           each is checked against the user's role, and the answer is the data
//                           again (as GET), so the page shows what was really saved.
//
// Who sees what: teachers and admins see the whole school (teachers without Aadhaar numbers);
// a parent (or a student) sees only their own children (the child they signed in as, and brothers
// and sisters with the same parent mobile), notices for everyone or for their classes, and their
// classes' exam dates. Only an admin changes student records; teachers write notices, exam dates,
// notes, syllabus progress, absences and leave answers; parents ask for and cancel leave and mark
// things as seen.
import { hashPassword, parentMobile, randomCode, type User } from "./auth";
import { HttpError, json, nowIso, parseJson, readJson, str, type Env } from "./http";

type Json = Record<string, unknown>;
type Change = { c?: unknown; id?: unknown; data?: unknown; deleted?: unknown };

const ITEM_COLLECTIONS = ["alerts", "exams", "notes", "subjects"] as const;
type ItemCollection = (typeof ITEM_COLLECTIONS)[number];
const isItemCollection = (c: string): c is ItemCollection => (ITEM_COLLECTIONS as readonly string[]).includes(c);

const GRADES = ["nursery", "lkg", "ukg", "g1", "g2", "g3", "g4"];
const GRADE_NAME: Record<string, string> = {
  nursery: "Nursery",
  lkg: "LKG",
  ukg: "UKG",
  g1: "Class 1",
  g2: "Class 2",
  g3: "Class 3",
  g4: "Class 4",
};
const ID_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TZ = "Asia/Kolkata";

// ---------------------------------------------------------------------------------------------
// Times as the portal shows them: "Just now", "Today, 9:10 AM", "Yesterday", "Nov 30".

const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const istTime = (d: Date) => d.toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

export function posted(when: string | number | null | undefined): string {
  if (when === null || when === undefined || when === "") return "";
  const d = new Date(when);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (now.getTime() - d.getTime() < 60_000) return "Just now";
  const today = istDay(now);
  const day = istDay(d);
  if (day === today) return `Today, ${istTime(d)}`;
  if (day === istDay(new Date(now.getTime() - 86_400_000))) return "Yesterday";
  return d.toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric" });
}

// ---------------------------------------------------------------------------------------------
// Students

type StudentRow = {
  id: string;
  name: string;
  login: string;
  class_id: string | null;
  parent_phone: string;
  parent_phone2: string;
  created_at: string;
  grade: string | null;
  section: string | null;
  class_name: string | null;
  teacher_name: string | null;
  data: string | null;
};

const STUDENT_SELECT = `SELECT u.id, u.name, u.login, u.class_id, u.parent_phone, u.parent_phone2, u.created_at,
  c.grade, c.section, c.name AS class_name, c.teacher_name, p.data
  FROM users u LEFT JOIN classes c ON c.id = u.class_id LEFT JOIN student_profiles p ON p.user_id = u.id
  WHERE u.role = 'student'`;

function splitName(name: string): { first: string; last: string } {
  const parts = name.trim().split(/\s+/);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

function toStudent(r: StudentRow, withIds: boolean): Json {
  const p = parseJson<Json>(r.data ?? "{}", {});
  const { first, last } = p.first ? { first: String(p.first), last: String(p.last ?? "") } : splitName(r.name);
  const out: Json = {
    adm: "",
    dob: "",
    gender: "",
    roll: "",
    aadhaar: "",
    father: { name: "", aadhaar: "", phone: "", email: "", occupation: "" },
    mother: { name: "", aadhaar: "", phone: "", email: "", occupation: "" },
    address: { line1: "", line2: "", city: "", district: "", state: "", pin: "" },
    joined: r.created_at.slice(0, 10),
    status: "Active",
    transport: "Own",
    prevSchool: "",
    docs: {},
    ...p,
    id: r.id,
    first,
    last,
    cls: r.grade ?? (p.cls as string) ?? "",
    section: r.section ?? (p.section as string) ?? "",
    login: r.login,
    classId: r.class_id,
    className: r.class_name ?? "",
    classTeacher: r.teacher_name ?? "",
  };
  if (!withIds) {
    // Teachers don't need anyone's Aadhaar number.
    out.aadhaar = "";
    for (const k of ["father", "mother"]) if (out[k] && typeof out[k] === "object") out[k] = { ...(out[k] as Json), aadhaar: "" };
  }
  return out;
}

const fullName = (s: Json) => `${s.first ?? ""} ${s.last ?? ""}`.trim();

// The children a parent (or a student) may see: the account they signed in on, and every student
// with the same parent mobile.
async function familyIds(env: Env, user: User): Promise<string[]> {
  const me = await env.DB.prepare("SELECT parent_phone, parent_phone2 FROM users WHERE id = ?1")
    .bind(user.id)
    .first<{ parent_phone: string; parent_phone2: string }>();
  const phones = [me?.parent_phone, me?.parent_phone2].filter((p): p is string => !!p);
  if (!phones.length) return [user.id];
  const marks = phones.map((_, i) => `?${i + 1}`).join(", ");
  const { results } = await env.DB.prepare(
    `SELECT id FROM users WHERE role = 'student' AND (parent_phone IN (${marks}) OR parent_phone2 IN (${marks}))`,
  )
    .bind(...phones)
    .all<{ id: string }>();
  return [...new Set([user.id, ...results.map((r) => r.id)])];
}

// ---------------------------------------------------------------------------------------------
// GET /api/school

type Scope = { staff: boolean; admin: boolean; kids: Set<string> };

async function scopeOf(env: Env, user: User): Promise<Scope> {
  const staff = user.role === "teacher";
  return { staff, admin: staff && user.isAdmin, kids: new Set(staff ? [] : await familyIds(env, user)) };
}

type LeaveRow = {
  id: string;
  student_id: string;
  from_day: string;
  to_day: string;
  reason: string;
  status: string;
  note: string | null;
  created_at: string;
  decided_at: string | null;
  details: string;
  parent_name: string;
  decided_by: string;
  parent_seen: number;
  name: string;
  grade: string | null;
};

type AbsenceRow = { user_id: string; day: string; marked_at: string; marked_by: string; parent_seen: number; name: string; grade: string | null };

async function loadAll(env: Env, user: User, scope: Scope) {
  const kidIds = [...scope.kids];
  const kidFilter = scope.staff ? "" : ` AND u.id IN (${kidIds.map((_, i) => `?${i + 1}`).join(", ") || "''"})`;
  const kidBind = scope.staff ? [] : kidIds;
  const [students, leaves, absences, items, seen] = await env.DB.batch([
    env.DB.prepare(`${STUDENT_SELECT}${kidFilter} ORDER BY u.created_at DESC`).bind(...kidBind),
    env.DB.prepare(
      `SELECT l.id, l.student_id, l.from_day, l.to_day, l.reason, l.status, l.note, l.created_at, l.decided_at, l.details, l.parent_name,
              l.decided_by, l.parent_seen, u.name, c.grade
       FROM leave_requests l JOIN users u ON u.id = l.student_id LEFT JOIN classes c ON c.id = l.class_id
       WHERE (l.status = 'pending' OR l.created_at >= date('now', '-120 days'))${kidFilter}
       ORDER BY l.created_at DESC LIMIT 300`,
    ).bind(...kidBind),
    env.DB.prepare(
      `SELECT a.user_id, a.day, a.marked_at, a.marked_by, a.parent_seen, u.name, c.grade
       FROM attendance a JOIN users u ON u.id = a.user_id LEFT JOIN classes c ON c.id = a.class_id
       WHERE a.status = 'absent' AND a.day >= date('now', '-60 days')${kidFilter}
       ORDER BY a.day DESC, a.marked_at DESC LIMIT 500`,
    ).bind(...kidBind),
    env.DB.prepare("SELECT collection, id, data, updated_at FROM school_items WHERE collection IN ('alerts', 'exams', 'notes', 'subjects')"),
    env.DB.prepare("SELECT id FROM school_items WHERE collection = 'acks' AND id LIKE ?1").bind(`${user.id}:%`),
  ]);

  const studentList = (students.results as StudentRow[]).map((r) => toStudent(r, scope.admin));
  const kidNames = new Set(studentList.map(fullName));
  const kidGrades = new Set(studentList.map((s) => String(s.cls)));
  const seenKeys = new Set((seen.results as { id: string }[]).map((r) => r.id.slice(user.id.length + 1)));

  const byCollection: Record<ItemCollection, Json[]> = { alerts: [], exams: [], notes: [], subjects: [] };
  for (const row of items.results as { collection: ItemCollection; id: string; data: string }[]) {
    const d = parseJson<Json>(row.data, {});
    if (!scope.staff) {
      // A parent sees notices for everyone or their children's classes, their classes' exams and
      // subjects, and notes about their own children.
      if (row.collection === "alerts" && d.aud !== "all" && !kidGrades.has(String(d.aud))) continue;
      if ((row.collection === "exams" || row.collection === "subjects") && !kidGrades.has(String(d.cls))) continue;
      if (row.collection === "notes" && !kidNames.has(String(d.student))) continue;
      // "New" and "unread" are each parent's own.
      if (seenKeys.has(`seen:${row.collection}:${row.id}`)) {
        if (row.collection === "notes") d.read = true;
        else d.fresh = false;
      }
    }
    if (d._t !== undefined && (row.collection === "alerts" || row.collection === "notes")) d.posted = posted(Number(d._t));
    if (row.collection === "subjects" && d._u !== undefined) d.updated = dayWord(Number(d._u));
    byCollection[row.collection].push({ ...d, id: row.id });
  }
  const t = (x: Json) => Number(x._t ?? 0);
  byCollection.alerts.sort((a, b) => t(b) - t(a));
  byCollection.notes.sort((a, b) => t(b) - t(a));
  byCollection.subjects.sort((a, b) => t(a) - t(b));

  const leaveList = (leaves.results as LeaveRow[]).map((l) => ({
    id: l.id,
    studentId: l.student_id,
    student: l.name,
    cls: l.grade ?? "",
    from: l.from_day,
    to: l.to_day,
    reason: l.reason,
    note: l.details,
    parent: l.parent_name,
    posted: posted(l.created_at),
    status: l.status,
    decidedBy: l.decided_by,
    remark: l.note ?? "",
    decided: posted(l.decided_at),
    parentSeen: !!l.parent_seen,
  }));
  const absenceList = (absences.results as AbsenceRow[]).map((a) => ({
    id: `${a.user_id}:${a.day}`,
    studentId: a.user_id,
    student: a.name,
    cls: a.grade ?? "",
    date: a.day,
    by: a.marked_by,
    time: istTime(new Date(a.marked_at)),
    seen: !!a.parent_seen,
  }));

  const acks = [...seenKeys].filter((k) => !k.startsWith("seen:"));
  return { students: studentList, leaves: leaveList, absences: absenceList, ...byCollection, acks };
}

// "Today", "Yesterday", "Dec 3": when a subject's syllabus was last moved on.
function dayWord(ms: number): string {
  const p = posted(ms);
  return p.startsWith("Today") || p === "Just now" ? "Today" : p;
}

async function teacherList(env: Env) {
  const { results } = await env.DB.prepare(
    "SELECT u.id, u.name, u.login, u.is_admin FROM users u WHERE u.role = 'teacher' ORDER BY u.name COLLATE NOCASE",
  ).all<{ id: string; name: string; login: string; is_admin: number }>();
  return results.map((t) => ({ id: t.id, name: t.name, login: t.login, admin: !!t.is_admin }));
}

async function classList(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.name, c.grade, c.section, c.teacher_name, c.code, t.name AS account,
            (SELECT COUNT(*) FROM users s WHERE s.class_id = c.id AND s.role = 'student') AS students
     FROM classes c JOIN users t ON t.id = c.teacher_id ORDER BY c.grade, c.section, c.name`,
  ).all<{ id: string; name: string; grade: string | null; section: string | null; teacher_name: string | null; code: string; account: string; students: number }>();
  return results.map((c) => ({
    id: c.id,
    name: c.name,
    grade: c.grade,
    section: c.section,
    teacher: c.teacher_name ?? "",
    account: c.account,
    code: c.code,
    students: c.students,
  }));
}

async function payload(env: Env, user: User) {
  const scope = await scopeOf(env, user);
  const data = await loadAll(env, user, scope);
  const kids = scope.staff ? [] : data.students.map((s) => ({ id: s.id, name: fullName(s), cls: s.cls, section: s.section, login: s.login }));
  // The parent's own name, for their leave requests: from the admission record of the child they
  // signed in as.
  const child = data.students.find((s) => s.id === user.id);
  const parentName = child ? String((child.mother as Json)?.name || (child.father as Json)?.name || "") : "";
  return {
    me: {
      id: user.id,
      role: user.role,
      admin: scope.admin,
      name: user.role === "parent" ? parentName || "Parent" : user.name,
      login: user.login,
      className: user.className,
      kids,
    },
    ...data,
    ...(scope.staff ? { teachers: await teacherList(env), classes: await classList(env) } : {}),
    serverTime: nowIso(),
  };
}

export async function schoolData(env: Env, user: User): Promise<Response> {
  return json(await payload(env, user));
}

// ---------------------------------------------------------------------------------------------
// POST /api/school/sync

export async function schoolSync(request: Request, env: Env, user: User): Promise<Response> {
  const input = await readJson<{ changes: Change[] }>(request);
  const changes = Array.isArray(input.changes) ? input.changes.slice(0, 200) : [];
  const scope = await scopeOf(env, user);
  const rejected: string[] = [];
  for (const ch of changes) {
    const c = String(ch.c ?? "");
    const id = String(ch.id ?? "");
    const deleted = ch.deleted === true;
    const data = ch.data && typeof ch.data === "object" && !Array.isArray(ch.data) ? (ch.data as Json) : {};
    if (!ID_RE.test(id)) {
      rejected.push(`${c}:${id}`);
      continue;
    }
    try {
      if (c === "acks") await saveAck(env, user, id, deleted);
      else if (isItemCollection(c)) await saveItem(env, user, scope, c, id, data, deleted);
      else if (c === "leaves") await saveLeave(env, user, scope, id, data, deleted);
      else if (c === "absences") await saveAbsence(env, user, scope, id, data, deleted);
      else if (c === "students") await saveStudent(env, scope, id, data, deleted);
      else throw new HttpError(422, "Unknown collection.");
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      rejected.push(`${c}:${id}: ${e.message}`);
    }
  }
  return json({ ...(await payload(env, user)), rejected });
}

async function saveAck(env: Env, user: User, id: string, deleted: boolean) {
  const key = `${user.id}:${id}`;
  if (deleted) await env.DB.prepare("DELETE FROM school_items WHERE collection = 'acks' AND id = ?1").bind(key).run();
  else
    await env.DB.prepare("INSERT OR IGNORE INTO school_items (collection, id, data, updated_at) VALUES ('acks', ?1, '{}', ?2)")
      .bind(key, nowIso())
      .run();
}

// Fields the page works out itself (or the server adds) and never stores.
const DERIVED = ["id", "posted", "updated"];

async function saveItem(env: Env, user: User, scope: Scope, c: ItemCollection, id: string, data: Json, deleted: boolean) {
  const existing = await env.DB.prepare("SELECT data FROM school_items WHERE collection = ?1 AND id = ?2").bind(c, id).first<{ data: string }>();
  if (!scope.staff) {
    // Parents only mark things as seen: a note read, an exam or a subject's news no longer new.
    if (!existing || deleted) throw new HttpError(403, "Only the school can change this.");
    if ((c === "notes" && data.read === true) || ((c === "exams" || c === "subjects") && data.fresh === false))
      await saveAck(env, user, `seen:${c}:${id}`, false);
    return;
  }
  if (deleted) {
    await env.DB.prepare("DELETE FROM school_items WHERE collection = ?1 AND id = ?2").bind(c, id).run();
    return;
  }
  const old = parseJson<Json>(existing?.data ?? "{}", {});
  const clean: Json = {};
  for (const [k, v] of Object.entries(data)) if (!DERIVED.includes(k)) clean[k] = v;
  // When it was first posted, and (for a subject) when its chapters last moved on.
  clean._t = old._t ?? Date.now();
  if (c === "subjects" && JSON.stringify(old.chapters) !== JSON.stringify(clean.chapters)) clean._u = Date.now();
  else if (old._u !== undefined) clean._u = old._u;
  const text = JSON.stringify(clean);
  if (text.length > 20_000) throw new HttpError(413, "That's too long.");
  await env.DB.prepare(
    `INSERT INTO school_items (collection, id, data, updated_at) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT (collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
  )
    .bind(c, id, text, nowIso())
    .run();
  // A note's "read" is each parent's own: once changed, everyone sees it as new again.
  if (c === "notes" && existing && old.text !== clean.text)
    await env.DB.prepare("DELETE FROM school_items WHERE collection = 'acks' AND id LIKE ?1").bind(`%:seen:notes:${id}`).run();
  if ((c === "exams" || c === "subjects") && clean.fresh === true)
    await env.DB.prepare("DELETE FROM school_items WHERE collection = 'acks' AND id LIKE ?1").bind(`%:seen:${c}:${id}`).run();
}

// A student named in a change: by id when the page has it, else by name (and class) as the
// portal's pages write them.
async function findStudent(env: Env, scope: Scope, data: Json): Promise<{ id: string; class_id: string | null }> {
  let row: { id: string; class_id: string | null } | null = null;
  if (typeof data.studentId === "string")
    row = await env.DB.prepare("SELECT id, class_id FROM users WHERE id = ?1 AND role = 'student'").bind(data.studentId).first();
  if (!row && typeof data.student === "string") {
    const name = str(data.student, 80);
    const grade = typeof data.cls === "string" ? data.cls : null;
    row = await env.DB.prepare(
      `SELECT u.id, u.class_id FROM users u LEFT JOIN classes c ON c.id = u.class_id
       WHERE u.role = 'student' AND u.name = ?1 COLLATE NOCASE ORDER BY (c.grade = ?2) DESC LIMIT 1`,
    )
      .bind(name, grade)
      .first();
  }
  if (!row) throw new HttpError(404, "Student not found.");
  if (!scope.staff && !scope.kids.has(row.id)) throw new HttpError(403, "That isn't your child.");
  return row;
}

async function saveLeave(env: Env, user: User, scope: Scope, id: string, data: Json, deleted: boolean) {
  const existing = await env.DB.prepare("SELECT student_id, status FROM leave_requests WHERE id = ?1")
    .bind(id)
    .first<{ student_id: string; status: string }>();
  if (existing && !scope.staff && !scope.kids.has(existing.student_id)) throw new HttpError(403, "That isn't your child's request.");

  if (deleted) {
    if (!existing) return;
    if (!scope.staff && existing.status !== "pending") throw new HttpError(409, "The teacher has already answered this request.");
    await env.DB.prepare("DELETE FROM leave_requests WHERE id = ?1").bind(id).run();
    return;
  }

  if (!existing) {
    // A new request: from a parent (for their own child), or a teacher noting one down.
    const kid = await findStudent(env, scope, data);
    if (!kid.class_id) throw new HttpError(422, "The child isn't in a class yet, so there's no teacher to ask.");
    const from = String(data.from ?? "");
    const to = String(data.to ?? "") || from;
    if (!DAY_RE.test(from) || !DAY_RE.test(to) || to < from) throw new HttpError(422, "Pick the days of the leave.");
    const reason = str(data.reason, 200);
    if (!reason) throw new HttpError(422, "Write a reason for the leave.");
    await env.DB.prepare(
      `INSERT INTO leave_requests (id, student_id, class_id, from_day, to_day, reason, details, parent_name, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`,
    )
      .bind(id, kid.id, kid.class_id, from, to, reason, str(data.note, 500), str(data.parent, 80), nowIso())
      .run();
    return;
  }

  if (!scope.staff) {
    // A parent has seen the answer.
    if (data.parentSeen === true) await env.DB.prepare("UPDATE leave_requests SET parent_seen = 1 WHERE id = ?1").bind(id).run();
    return;
  }
  // The teacher's (or admin's) answer, or a change to it.
  const status = data.status === "approved" || data.status === "rejected" || data.status === "pending" ? data.status : null;
  if (!status) throw new HttpError(422, "Approve or reject the request.");
  if (status === existing.status) {
    await env.DB.prepare("UPDATE leave_requests SET note = ?1 WHERE id = ?2").bind(str(data.remark, 300) || null, id).run();
    return;
  }
  await env.DB.prepare(
    "UPDATE leave_requests SET status = ?1, note = ?2, decided_by = ?3, decided_at = ?4, parent_seen = 0 WHERE id = ?5",
  )
    .bind(status, str(data.remark, 300) || null, str(data.decidedBy, 80) || user.name, status === "pending" ? null : nowIso(), id)
    .run();
}

async function saveAbsence(env: Env, user: User, scope: Scope, id: string, data: Json, deleted: boolean) {
  // id is "<student id>:<day>" for absences the server sent; the page makes others ("ab…").
  const [sid, sday] = id.includes(":") ? id.split(":") : ["", ""];
  if (!scope.staff) {
    if (!deleted && data.seen === true && sid && scope.kids.has(sid))
      await env.DB.prepare("UPDATE attendance SET parent_seen = 1 WHERE user_id = ?1 AND day = ?2").bind(sid, sday).run();
    return;
  }
  if (deleted) {
    // Taking an absence back marks the child present that day.
    if (!sid || !DAY_RE.test(sday)) return;
    await env.DB.prepare("UPDATE attendance SET status = 'present', marked_at = ?1, marked_by = ?2 WHERE user_id = ?3 AND day = ?4")
      .bind(nowIso(), user.name, sid, sday)
      .run();
    return;
  }
  const kid = await findStudent(env, scope, sid ? { ...data, studentId: sid } : data);
  if (!kid.class_id) throw new HttpError(422, "The child isn't in a class.");
  const day = String(data.date || sday || istDay(new Date()));
  if (!DAY_RE.test(day)) throw new HttpError(422, "Pick a date.");
  await env.DB.prepare(
    `INSERT INTO attendance (user_id, day, class_id, status, marked_at, marked_by, parent_seen) VALUES (?1, ?2, ?3, 'absent', ?4, ?5, 0)
     ON CONFLICT (user_id, day) DO UPDATE SET class_id = excluded.class_id, status = 'absent', marked_at = excluded.marked_at,
       marked_by = excluded.marked_by, parent_seen = CASE WHEN attendance.status = 'absent' THEN attendance.parent_seen ELSE 0 END`,
  )
    .bind(kid.id, day, kid.class_id, nowIso(), str(data.by, 80) || user.name)
    .run();
}

// ---------------------------------------------------------------------------------------------
// Students: the admin registers and edits them. Each is a real student account in its class (the
// class is made when it's the first student of that grade and section), so the child can learn in
// the app and their parents can sign in with either mobile number.

// Profile fields kept as they are; the rest are columns or worked out.
const PROFILE_SKIP = ["id", "login", "classId", "className", "classTeacher", "cls", "section"];

async function classFor(env: Env, grade: string, section: string, adminId: string): Promise<string> {
  const g = GRADES.includes(grade) ? grade : "";
  if (!g) throw new HttpError(422, "Pick the student's class.");
  const s = (section || "A").toUpperCase().slice(0, 3);
  const row = await env.DB.prepare("SELECT id FROM classes WHERE grade = ?1 AND section = ?2 ORDER BY created_at LIMIT 1").bind(g, s).first<{ id: string }>();
  if (row) return row.id;
  const id = crypto.randomUUID();
  for (let i = 0; i < 5; i++) {
    try {
      await env.DB.prepare(
        "INSERT INTO classes (id, teacher_id, name, code, teacher_name, grade, section, created_at) VALUES (?1, ?2, ?3, ?4, NULL, ?5, ?6, ?7)",
      )
        .bind(id, adminId, `${GRADE_NAME[g]} ${s}`, randomCode(6), g, s, nowIso())
        .run();
      return id;
    } catch (e) {
      if (!String(e).includes("UNIQUE")) throw e;
    }
  }
  throw new HttpError(500, "Couldn't make the class. Please try again.");
}

async function newLogin(env: Env, first: string): Promise<string> {
  const base = (first.toLowerCase().replace(/[^a-z0-9]/g, "") || "student").slice(0, 12).padEnd(3, "x");
  for (let i = 0; i < 40; i++) {
    const n = i < 30 ? String(10 + Math.floor(Math.random() * 90)) : String(100 + Math.floor(Math.random() * 900));
    const login = `${base}${n}`;
    if (!(await env.DB.prepare("SELECT 1 FROM users WHERE login = ?1").bind(login).first())) return login;
  }
  throw new HttpError(500, "Couldn't make a username. Please try again.");
}

async function saveStudent(env: Env, scope: Scope, id: string, data: Json, deleted: boolean) {
  if (!scope.admin) throw new HttpError(403, "Only the school admin changes student records.");
  const existing = await env.DB.prepare("SELECT id FROM users WHERE id = ?1 AND role = 'student'").bind(id).first<{ id: string }>();
  if (deleted) {
    if (existing) await env.DB.prepare("DELETE FROM users WHERE id = ?1").bind(id).run();
    return;
  }
  const first = str(data.first, 40);
  const last = str(data.last, 40);
  if (!first) throw new HttpError(422, "Type the student's first name.");
  const name = `${first} ${last}`.trim();
  const mother = (data.mother ?? {}) as Json;
  const father = (data.father ?? {}) as Json;
  const phones = [parentMobile(mother.phone), parentMobile(father.phone)].filter(Boolean);
  const [phone1 = "", phone2 = ""] = [...new Set(phones)];
  const adminRow = await env.DB.prepare("SELECT id FROM users WHERE role = 'teacher' AND is_admin = 1 ORDER BY created_at LIMIT 1").first<{ id: string }>();
  if (!adminRow) throw new HttpError(500, "There's no admin account.");
  const classId = await classFor(env, String(data.cls ?? ""), String(data.section ?? ""), adminRow.id);

  const profile: Json = {};
  for (const [k, v] of Object.entries(data)) if (!PROFILE_SKIP.includes(k)) profile[k] = v;
  const text = JSON.stringify(profile);
  if (text.length > 30_000) throw new HttpError(413, "That record is too long.");

  if (existing) {
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET name = ?1, class_id = ?2, parent_phone = ?3, parent_phone2 = ?4 WHERE id = ?5").bind(name, classId, phone1, phone2, id),
      env.DB.prepare(
        "INSERT INTO student_profiles (user_id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
      ).bind(id, text, nowIso()),
    ]);
    return;
  }
  // A new student account. The password is for the child's own sign-in, which the teacher sets
  // from the student's page when needed; parents sign in with the username and their mobile.
  const login = await newLogin(env, first);
  const password = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO users (id, role, name, login, avatar, password_hash, class_id, parent_phone, parent_phone2, created_at)
       VALUES (?1, 'student', ?2, ?3, '', ?4, ?5, ?6, ?7, ?8)`,
    ).bind(id, name, login, await hashPassword(password), classId, phone1, phone2, nowIso()),
    env.DB.prepare("INSERT INTO student_profiles (user_id, data, updated_at) VALUES (?1, ?2, ?3)").bind(id, text, nowIso()),
  ]);
}
