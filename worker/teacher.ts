// Teachers: their classes, each class's progress, and what one student has done.
import { hashPassword, parentMobile, randomCode, USERNAME_RE, type User } from "./auth";
import { allow, HttpError, json, nowIso, readJson, str, type Env } from "./http";
import { newStudentPhoto, photoAvatar, photoFromData } from "./photo";
import { attendanceByClass, dayParam, type ClassAttendance } from "./attendance";
import { gameRecord, recentGames, type GameRow } from "./games";
import { mathsRecord, recentMaths, type MathsRow } from "./maths";
import { latestExams, studentMarks, type LatestExam } from "./marks";

// The teacher's classes, each with today's attendance, the last 30 days' attendance, its latest
// exam, today's note to parents and how many students used the app today; and each class's three
// newest drawings from AI Studio. For the dashboard. `day` and `tz` are the teacher's date and time
// zone (minutes, as the browser's getTimezoneOffset gives them).
export async function listClasses(env: Env, teacher: User, url: URL): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.name, c.code, c.teacher_name, c.created_at, COUNT(u.id) AS students
     FROM classes c LEFT JOIN users u ON u.class_id = c.id AND u.role = 'student'
     WHERE c.teacher_id = ?1 GROUP BY c.id ORDER BY c.created_at`,
  )
    .bind(teacher.id)
    .all<{ id: string; name: string; code: string; teacher_name: string | null; created_at: string; students: number }>();
  const day = dayParam(url);
  const tz = Math.max(-840, Math.min(840, Math.round(Number(url.searchParams.get("tz")) || 0)));
  // The start of the teacher's day, as the UTC time the activity tables keep.
  const dayStart = new Date(Date.parse(`${day}T00:00:00Z`) + tz * 60_000).toISOString();
  const [attendance, exams, [notes, active, drawings, leave]] = await Promise.all([
    attendanceByClass(env, teacher.id, day),
    latestExams(env, teacher.id),
    env.DB.batch([
      env.DB.prepare("SELECT n.class_id, n.text FROM class_notes n JOIN classes c ON c.id = n.class_id WHERE c.teacher_id = ?1 AND n.day = ?2").bind(
        teacher.id,
        day,
      ),
      // Students who did anything in the app today: a lesson, a chat, typing, a drawing or a game.
      env.DB.prepare(
        `SELECT u.class_id, COUNT(*) AS n FROM users u JOIN classes c ON c.id = u.class_id
         WHERE c.teacher_id = ?1 AND u.role = 'student' AND (
           EXISTS (SELECT 1 FROM learning_attempts WHERE user_id = u.id AND created_at >= ?2)
           OR EXISTS (SELECT 1 FROM ai_talks WHERE user_id = u.id AND created_at >= ?2)
           OR EXISTS (SELECT 1 FROM typing_results WHERE user_id = u.id AND created_at >= ?2)
           OR EXISTS (SELECT 1 FROM drawings WHERE user_id = u.id AND created_at >= ?2)
           OR EXISTS (SELECT 1 FROM ai_games WHERE user_id = u.id AND updated_at >= ?2)
           OR EXISTS (SELECT 1 FROM maths_results WHERE user_id = u.id AND created_at >= ?2))
         GROUP BY u.class_id`,
      ).bind(teacher.id, dayStart),
      env.DB.prepare(
        `SELECT id, prompt, guess, created_at, student_id, name, class_id FROM (
           SELECT d.id, d.prompt, d.guess, d.created_at, u.id AS student_id, u.name, u.class_id,
                  ROW_NUMBER() OVER (PARTITION BY u.class_id ORDER BY d.created_at DESC) AS n
           FROM drawings d JOIN users u ON u.id = d.user_id JOIN classes c ON c.id = u.class_id
           WHERE c.teacher_id = ?1)
         WHERE n <= 3 ORDER BY created_at DESC`,
      ).bind(teacher.id),
      // Parents' leave requests still waiting, in each class (from children still in it).
      env.DB.prepare(
        `SELECT l.class_id, COUNT(*) AS n FROM leave_requests l JOIN classes c ON c.id = l.class_id JOIN users u ON u.id = l.student_id AND u.class_id = l.class_id
         WHERE c.teacher_id = ?1 AND l.status = 'pending' GROUP BY l.class_id`,
      ).bind(teacher.id),
    ]),
  ]);
  const leaveWaiting = new Map((leave.results as { class_id: string; n: number }[]).map((r) => [r.class_id, r.n]));
  const note = new Map((notes.results as { class_id: string; text: string }[]).map((r) => [r.class_id, r.text]));
  const activeToday = new Map((active.results as { class_id: string; n: number }[]).map((r) => [r.class_id, r.n]));
  return json({
    classes: results.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      teacherName: c.teacher_name,
      createdAt: c.created_at,
      students: c.students,
      stats: classStats(attendance.get(c.id), exams.get(c.id)),
      note: note.get(c.id) ?? "",
      activeToday: activeToday.get(c.id) ?? 0,
      leaveWaiting: leaveWaiting.get(c.id) ?? 0,
    })),
    drawings: (drawings.results as { id: string; prompt: string; guess: string; created_at: string; student_id: string; name: string; class_id: string }[]).map(
      (d) => ({
        id: d.id,
        // What they meant to draw, or what Tara thought it was.
        title: d.prompt || d.guess,
        createdAt: d.created_at,
        studentId: d.student_id,
        studentName: d.name,
        classId: d.class_id,
      }),
    ),
  });
}

// POST /api/classes/:id/note {day, text}: the teacher's note to parents for that day ("Today's
// update"). An empty note removes it.
export async function saveNote(request: Request, env: Env, teacher: User, classId: string): Promise<Response> {
  await ownClass(env, teacher, classId);
  const input = await readJson<{ day: string; text: string }>(request);
  const day = String(input.day ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new HttpError(422, "Pick a date.");
  const text = str(input.text, 1000);
  await (text
    ? env.DB.prepare(
        "INSERT INTO class_notes (class_id, day, text, updated_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (class_id, day) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at",
      )
        .bind(classId, day, text, nowIso())
        .run()
    : env.DB.prepare("DELETE FROM class_notes WHERE class_id = ?1 AND day = ?2").bind(classId, day).run());
  return json({ ok: true, text });
}

const classStats = (a: ClassAttendance | undefined, exam: LatestExam | undefined) => ({
  today: a?.today ?? { present: 0, marked: 0 },
  attendance30: a?.attendance30 ?? { present: 0, marked: 0 },
  latestExam: exam ?? null,
});

export async function createClass(request: Request, env: Env, teacher: User): Promise<Response> {
  const input = await readJson<{ name: string; teacherName: string }>(request);
  const name = str(input.name, 60);
  const teacherName = str(input.teacherName, 60);
  if (!name) throw new HttpError(422, "Give the class a name, like “Class 2 A”.");
  // Every class needs its class teacher's name (the user asked, 2026-12-04): parents see it.
  if (!teacherName) throw new HttpError(422, "Add the class teacher's name.");
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM classes WHERE teacher_id = ?1").bind(teacher.id).first<number>("n");
  if ((count ?? 0) >= 30) throw new HttpError(422, "You already have 30 classes.");
  // Codes are random; on the rare clash, roll another.
  for (let i = 0; i < 5; i++) {
    const id = crypto.randomUUID();
    const code = randomCode(6);
    try {
      await env.DB.prepare("INSERT INTO classes (id, teacher_id, name, code, teacher_name, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
        .bind(id, teacher.id, name, code, teacherName, nowIso())
        .run();
      return json({ class: { id, name, code, teacherName, students: 0 } }, 201);
    } catch (e) {
      if (!String(e).includes("UNIQUE")) throw e;
    }
  }
  throw new HttpError(500, "Couldn't make a class code. Please try again.");
}

export async function ownClass(env: Env, teacher: User, classId: string) {
  const row = await env.DB.prepare("SELECT id, name, code, teacher_name AS teacherName FROM classes WHERE id = ?1 AND teacher_id = ?2")
    .bind(classId, teacher.id)
    .first<{ id: string; name: string; code: string; teacherName: string | null }>();
  if (!row) throw new HttpError(404, "Class not found.");
  return row;
}

// The class's name ("2A") and its class teacher, as parents and the teacher panel show them.
export async function updateClass(request: Request, env: Env, teacher: User, classId: string): Promise<Response> {
  const cls = await ownClass(env, teacher, classId);
  const input = await readJson<{ name: string; teacherName: string }>(request);
  const name = input.name === undefined ? cls.name : str(input.name, 60);
  if (!name) throw new HttpError(422, "Give the class a name, like “Class 2 A”.");
  const teacherName = input.teacherName === undefined ? cls.teacherName : str(input.teacherName, 60);
  if (input.teacherName !== undefined && !teacherName) throw new HttpError(422, "Add the class teacher's name.");
  await env.DB.prepare("UPDATE classes SET name = ?1, teacher_name = ?2 WHERE id = ?3").bind(name, teacherName, classId).run();
  return json({ class: { id: cls.id, name, code: cls.code, teacherName } });
}

// The class roster with each student's totals, and how many activities each has finished in
// every period (for the progress grid).
// When a child last practised anything: a lesson try, a chat with Tara, typing, a drawing, an AI
// game (its latest move) or a maths, listening or phonics game. It used to be lesson tries only, so
// a child busy in AI Studio looked away for days (the user asked for it to be accurate, 2026-12-04).
// `id` is the SQL for the child's id, like "u.id" or "?1".
const ACTIVITY: [table: string, column: string][] = [
  ["learning_attempts", "created_at"],
  ["ai_talks", "created_at"],
  ["typing_results", "created_at"],
  ["drawings", "created_at"],
  ["ai_games", "updated_at"],
  ["maths_results", "created_at"],
];
const lastActiveSql = (id: string) =>
  `NULLIF(MAX(${ACTIVITY.map(([t, c]) => `COALESCE((SELECT MAX(${c}) FROM ${t} WHERE user_id = ${id}), '')`).join(", ")}), '')`;

export async function classDetail(env: Env, teacher: User, classId: string, url: URL): Promise<Response> {
  const cls = await ownClass(env, teacher, classId);
  const [attendanceStats, exams] = await Promise.all([attendanceByClass(env, teacher.id, dayParam(url), classId), latestExams(env, teacher.id, classId)]);
  const [students, grid, attendance] = await env.DB.batch([
    env.DB.prepare(
      `SELECT u.id, u.name, u.login, u.avatar, u.parent_phone, u.created_at,
              COALESCE(SUM(p.stars), 0) AS stars, COALESCE(SUM(p.best_score), 0) AS xp,
              COUNT(CASE WHEN p.stars > 0 THEN 1 END) AS done, ${lastActiveSql("u.id")} AS last_active
       FROM users u LEFT JOIN learning_progress p ON p.user_id = u.id
       WHERE u.class_id = ?1 AND u.role = 'student' GROUP BY u.id ORDER BY u.name COLLATE NOCASE`,
    ).bind(classId),
    env.DB.prepare(
      `SELECT p.user_id, a.period_id, COUNT(*) AS done, SUM(p.stars) AS stars
       FROM learning_progress p JOIN learning_activities a ON a.id = p.activity_id JOIN users u ON u.id = p.user_id
       WHERE u.class_id = ?1 AND p.stars > 0 GROUP BY p.user_id, a.period_id`,
    ).bind(classId),
    env.DB.prepare(
      `SELECT user_id, SUM(status = 'present') AS present, COUNT(*) AS marked FROM attendance
       WHERE class_id = ?1 AND day >= date('now', '-30 days') GROUP BY user_id`,
    ).bind(classId),
  ]);
  const days = new Map((attendance.results as { user_id: string; present: number; marked: number }[]).map((a) => [a.user_id, a]));
  type StudentRow = {
    id: string;
    name: string;
    login: string;
    avatar: string;
    parent_phone: string;
    created_at: string;
    stars: number;
    xp: number;
    done: number;
    last_active: string | null;
  };
  return json({
    class: cls,
    stats: classStats(attendanceStats.get(classId), exams.get(classId)),
    students: (students.results as StudentRow[]).map((s) => ({
      id: s.id,
      name: s.name,
      login: s.login,
      avatar: s.avatar,
      parentPhone: s.parent_phone,
      joinedAt: s.created_at,
      stars: s.stars,
      xp: s.xp,
      done: s.done,
      lastActive: s.last_active,
      attendance: { present: days.get(s.id)?.present ?? 0, marked: days.get(s.id)?.marked ?? 0 },
    })),
    grid: (grid.results as { user_id: string; period_id: number; done: number; stars: number }[]).map((g) => ({
      studentId: g.user_id,
      periodId: g.period_id,
      done: g.done,
      stars: g.stars,
    })),
  });
}

async function ownStudent(env: Env, teacher: User, studentId: string) {
  const row = await env.DB.prepare(
    `SELECT u.id, u.name, u.login, u.avatar, u.parent_phone, c.id AS class_id, c.name AS class_name
     FROM users u JOIN classes c ON c.id = u.class_id WHERE u.id = ?1 AND u.role = 'student' AND c.teacher_id = ?2`,
  )
    .bind(studentId, teacher.id)
    .first<{ id: string; name: string; login: string; avatar: string; parent_phone: string; class_id: string; class_name: string }>();
  if (!row) throw new HttpError(404, "Student not found in your classes.");
  return row;
}

// One student's latest tries (what they chose or said, and how it scored), and their AI Studio
// work: chats with Tara, typing and drawings.
export async function studentDetail(env: Env, teacher: User, studentId: string): Promise<Response> {
  const s = await ownStudent(env, teacher, studentId);
  const { results: attendance } = await env.DB.prepare(
    "SELECT day, status FROM attendance WHERE user_id = ?1 AND day >= date('now', '-120 days') ORDER BY day DESC",
  )
    .bind(studentId)
    .all<{ day: string; status: "present" | "absent" }>();
  const summary = await env.DB.prepare(
    "SELECT COALESCE(SUM(stars), 0) AS stars, COUNT(CASE WHEN stars > 0 THEN 1 END) AS done FROM learning_progress WHERE user_id = ?1",
  )
    .bind(studentId)
    .first<{ stars: number; done: number }>();
  const activity = await studentActivity(env, studentId);
  return json({
    ...activity,
    summary: { stars: summary?.stars ?? 0, done: summary?.done ?? 0, lastActive: activity.lastActive },
    attendance,
    marks: await studentMarks(env, studentId, s.class_id),
    student: { id: s.id, name: s.name, login: s.login, avatar: s.avatar, parentPhone: s.parent_phone, classId: s.class_id, className: s.class_name },
  });
}

// A student's tries, chats with Tara, typing, drawings, AI games and maths games, newest first: for their
// teacher and their parent.
export async function studentActivity(env: Env, studentId: string) {
  const [tries, talks, typing, drawings, games, maths, last] = await env.DB.batch([
    env.DB.prepare(
      `SELECT t.id, t.score, t.detail, t.created_at, a.id AS activity_id, a.title, a.kind, per.period_no
       FROM learning_attempts t JOIN learning_activities a ON a.id = t.activity_id JOIN lesson_periods per ON per.id = a.period_id
       WHERE t.user_id = ?1 ORDER BY t.id DESC LIMIT 150`,
    ).bind(studentId),
    env.DB.prepare("SELECT id, said, reply, created_at FROM ai_talks WHERE user_id = ?1 ORDER BY id DESC LIMIT 40").bind(studentId),
    env.DB.prepare("SELECT id, text, wpm, accuracy, created_at FROM typing_results WHERE user_id = ?1 ORDER BY id DESC LIMIT 20").bind(studentId),
    env.DB.prepare("SELECT id, prompt, guess, comment, matched, created_at FROM drawings WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 12").bind(studentId),
    recentGames(env, studentId, 15),
    recentMaths(env, studentId, 20),
    env.DB.prepare(`SELECT ${lastActiveSql("?1")} AS at`).bind(studentId),
  ]);
  const results = tries.results as {
    id: number;
    score: number;
    detail: string;
    created_at: string;
    activity_id: number;
    title: string;
    kind: string;
    period_no: number;
  }[];
  return {
    lastActive: (last.results[0] as { at: string | null } | undefined)?.at ?? null,
    games: (games.results as GameRow[]).map(gameRecord),
    maths: (maths.results as MathsRow[]).map(mathsRecord),
    talks: (talks.results as { id: number; said: string; reply: string; created_at: string }[]).map((t) => ({
      id: t.id,
      said: t.said,
      reply: t.reply,
      at: t.created_at,
    })),
    typing: (typing.results as { id: number; text: string; wpm: number; accuracy: number; created_at: string }[]).map((t) => ({
      id: t.id,
      text: t.text,
      wpm: t.wpm,
      accuracy: t.accuracy,
      at: t.created_at,
    })),
    drawings: (drawings.results as { id: string; prompt: string; guess: string; comment: string; matched: number; created_at: string }[]).map((d) => ({
      id: d.id,
      prompt: d.prompt,
      guess: d.guess,
      comment: d.comment,
      matched: d.matched === 1,
      createdAt: d.created_at,
    })),
    attempts: results.map((a) => ({
      id: a.id,
      score: a.score,
      detail: a.detail,
      at: a.created_at,
      activityId: a.activity_id,
      title: a.title,
      kind: a.kind,
      periodNo: a.period_no,
    })),
  };
}

// Children forget passwords: their teacher can set a new one.
export async function resetStudentPassword(request: Request, env: Env, teacher: User, studentId: string): Promise<Response> {
  await ownStudent(env, teacher, studentId);
  const input = await readJson<{ password: string }>(request);
  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < MIN_STUDENT_PASSWORD || password.length > 200)
    throw new HttpError(422, `The new password needs at least ${MIN_STUDENT_PASSWORD} characters.`);
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ?1 WHERE id = ?2").bind(await hashPassword(password), studentId),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1 AND kind = 'user'").bind(studentId),
  ]);
  return json({ ok: true });
}

export async function removeStudent(env: Env, teacher: User, studentId: string): Promise<Response> {
  const s = await ownStudent(env, teacher, studentId);
  await env.DB.prepare("UPDATE users SET class_id = NULL WHERE id = ?1 AND class_id = ?2").bind(studentId, s.class_id).run();
  return json({ ok: true });
}

// Deletes a student for good: the account, their sign-ins, stars, every try, chats with Tara,
// typing results and drawings. The tables cascade from users already; the explicit deletes make
// sure nothing is left even where foreign keys aren't enforced. One batch, so it's all or nothing.
const STUDENT_TABLES = [
  "sessions",
  "learning_progress",
  "learning_attempts",
  "ai_talks",
  "typing_results",
  "drawings",
  "ai_games",
  "maths_results",
  "attendance",
  "marks",
  "photos",
];
export async function deleteStudent(env: Env, teacher: User, studentId: string): Promise<Response> {
  const s = await ownStudent(env, teacher, studentId);
  await env.DB.batch([
    ...STUDENT_TABLES.map((table) => env.DB.prepare(`DELETE FROM ${table} WHERE user_id = ?1`).bind(studentId)),
    // Their daily usage counters too ("talk:<id>", "stt:<id>", "login:<username>"…), so nothing
    // about them is left behind.
    env.DB.prepare("DELETE FROM rate_limits WHERE substr(key, instr(key, ':') + 1) IN (?1, ?2)").bind(studentId, s.login),
    env.DB.prepare("DELETE FROM users WHERE id = ?1 AND role = 'student'").bind(studentId),
  ]);
  return json({ ok: true });
}

const MAX_CLASS_SIZE = 60;
const MAX_PER_REQUEST = 10;
// Students get a short password a child can type: 4 digits, like "5831". Sign-in allows 30 tries
// per username a day (auth.ts), so a 4-digit password can't simply be guessed in a day.
const MIN_STUDENT_PASSWORD = 4;
// Usernames are the first name plus 2 digits; after this many clashes, 3 digits as a last resort.
const TWO_DIGIT_TRIES = 10;

const randomInt = (max: number) => crypto.getRandomValues(new Uint32Array(1))[0] % max;
const newPassword = () => String(1000 + randomInt(9000));
// "Riya Sharma" → "riya42": the first name (up to 8 letters) and 2 digits. Names in other scripts
// get "student" plus digits.
function newLogin(name: string, attempt: number): string {
  const base = name
    .split(/\s+/)[0]
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .slice(0, 8);
  const digits = attempt < TWO_DIGIT_TRIES ? 10 + randomInt(90) : 100 + randomInt(900);
  return `${base.length >= 2 ? base : "student"}${digits}`;
}

type NewStudent = { name?: unknown; parentPhone?: unknown; login?: unknown; password?: unknown; photo?: unknown };

const BAD_MOBILE = "Give the parent's 10-digit mobile number.";

// Makes student accounts inside one of the teacher's classes. Usernames and passwords are made
// up when not given, and the passwords come back this once so the teacher can hand them out.
export async function addStudents(request: Request, env: Env, teacher: User, classId: string): Promise<Response> {
  const cls = await ownClass(env, teacher, classId);
  const input = await readJson<{ students: NewStudent[] }>(request);
  const list = Array.isArray(input.students) ? input.students.slice(0, MAX_PER_REQUEST) : [];
  if (!list.length) throw new HttpError(422, "Type at least one name.");
  const size = (await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE class_id = ?1").bind(classId).first<number>("n")) ?? 0;
  if (size + list.length > MAX_CLASS_SIZE) throw new HttpError(422, `A class can have up to ${MAX_CLASS_SIZE} students.`);
  if (!(await allow(env.DB, `addstudents:${teacher.id}`, 200))) throw new HttpError(429, "That's a lot of new accounts today. Try again tomorrow.");

  const created: { id: string; name: string; login: string; password: string; avatar: string; parentPhone: string }[] = [];
  const failed: { name: string; error: string }[] = [];
  for (const s of list) {
    const name = str(s.name, 40);
    if (!name) continue;
    const phone = parentMobile(s.parentPhone);
    if (!phone) {
      failed.push({ name, error: BAD_MOBILE });
      continue;
    }
    // Every student needs their photo (the user asked, 2026-12-04).
    const photo = photoFromData(s.photo);
    if (typeof photo === "string") {
      failed.push({ name, error: photo });
      continue;
    }
    const chosen = str(s.login, 30).toLowerCase();
    if (chosen && !USERNAME_RE.test(chosen)) {
      failed.push({ name, error: "Usernames are 3 to 30 letters or numbers (you can use . _ -)." });
      continue;
    }
    const password = typeof s.password === "string" && s.password ? s.password : newPassword();
    if (password.length < MIN_STUDENT_PASSWORD || password.length > 200) {
      failed.push({ name, error: `Passwords need at least ${MIN_STUDENT_PASSWORD} characters.` });
      continue;
    }
    const id = crypto.randomUUID();
    const avatar = photoAvatar(id);
    const hash = await hashPassword(password);
    let login = "";
    // A made-up username can clash with someone else's; roll new digits a few times.
    for (let i = 0; i < (chosen ? 1 : TWO_DIGIT_TRIES + 4) && !login; i++) {
      const tryLogin = chosen || newLogin(name, i);
      try {
        // The account and its photo together, so no student is made without one.
        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO users (id, role, name, login, avatar, password_hash, class_id, parent_phone, created_at) VALUES (?1, 'student', ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
          ).bind(id, name, tryLogin, avatar, hash, cls.id, phone, nowIso()),
          newStudentPhoto(env, id, photo),
        ]);
        login = tryLogin;
      } catch (e) {
        if (!String(e).includes("UNIQUE")) throw e;
      }
    }
    if (login) created.push({ id, name, login, password, avatar, parentPhone: phone });
    else failed.push({ name, error: chosen ? "That username is taken." : "Couldn't make a username. Try again." });
  }
  return json({ created, failed }, 201);
}

// The teacher fixes or fills in a student's parent mobile.
export async function setParentPhone(request: Request, env: Env, teacher: User, studentId: string): Promise<Response> {
  const s = await ownStudent(env, teacher, studentId);
  const phone = parentMobile((await readJson<{ phone: string }>(request)).phone);
  if (!phone) throw new HttpError(422, BAD_MOBILE);
  if (phone !== s.parent_phone)
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET parent_phone = ?1 WHERE id = ?2").bind(phone, studentId),
      // Whoever signed in with the old number is signed out.
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1 AND kind = 'parent'").bind(studentId),
    ]);
  return json({ parentPhone: phone });
}
