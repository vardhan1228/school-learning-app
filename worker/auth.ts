// Accounts and sessions, all in D1. Students sign in with a username, teachers with their
// email, and parents with their child's username and their own mobile number (a session
// on the child's account, so the child can learn from the parent's sign-in too). Passwords are PBKDF2-SHA256 hashed; the session is an httpOnly cookie whose SHA-256
// is the sessions row id.
import { allow, base64, HttpError, json, nowIso, readCookie, readJson, sha256Hex, str, type Env } from "./http";

const SESSION_COOKIE = "sl_session";
const SESSION_DAYS = 30;
// The most PBKDF2 iterations Workers allows.
const PBKDF2_ITERATIONS = 100_000;

// Teachers' animal emoji (src/components/Avatar.tsx). Students have a photo instead (photo.ts).
export const AVATARS = ["🦁", "🐼", "🐯", "🦊", "🐨", "🐸", "🐵", "🦄", "🐰", "🐧", "🐙", "🦖"];
export const USERNAME_RE = /^[a-z0-9][a-z0-9_.-]{2,29}$/i;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type Role = "student" | "teacher" | "parent";

export type User = {
  id: string;
  role: Role;
  name: string;
  login: string;
  avatar: string;
  classId: string | null;
  className: string | null;
  // A teacher account that also runs the school portal's admin pages (users.is_admin).
  isAdmin: boolean;
};

type UserRow = {
  id: string;
  role: Role;
  name: string;
  login: string;
  avatar: string;
  class_id: string | null;
  class_name: string | null;
  is_admin: number | null;
};

const toUser = (r: UserRow): User => ({
  id: r.id,
  role: r.role,
  name: r.name,
  login: r.login,
  avatar: r.avatar,
  classId: r.class_id,
  className: r.class_name,
  isAdmin: r.role === "teacher" && !!r.is_admin,
});

// An Indian mobile number as +91 and 10 digits, or "" if it isn't one. Takes spaces, dashes,
// +91, 91 or a leading 0.
export function parentMobile(raw: unknown): string {
  const digits = String(raw ?? "").replace(/[\s\-().]/g, "").replace(/^(\+?91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : "";
}

const unbase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${base64(salt)}$${base64(hash)}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split("$");
  if (scheme !== "pbkdf2-sha256" || !salt || !hash) return false;
  const got = await derive(password, unbase64(salt), Number(iterations));
  const want = unbase64(hash);
  return got.length === want.length && crypto.subtle.timingSafeEqual(got, want);
}

// A stored hash to check against when the login doesn't exist, so a wrong username takes as
// long to answer as a wrong password.
let decoyHash: Promise<string> | undefined;

export function randomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

async function startSession(env: Env, userId: string, kind: "user" | "parent" = "user"): Promise<string> {
  const token = base64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString();
  await env.DB.prepare("INSERT INTO sessions (id, user_id, created_at, expires_at, kind) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(await sha256Hex(token), userId, nowIso(), expires, kind)
    .run();
  return `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86_400}`;
}

const CLEAR_SESSION = `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;

const USER_SELECT =
  "SELECT u.id, u.role, u.name, u.login, u.avatar, u.class_id, u.is_admin, c.name AS class_name FROM users u LEFT JOIN classes c ON c.id = u.class_id";

export async function userById(env: Env, id: string): Promise<User> {
  const row = await env.DB.prepare(`${USER_SELECT} WHERE u.id = ?1`).bind(id).first<UserRow>();
  if (!row) throw new HttpError(404, "Account not found.");
  return toUser(row);
}

export async function currentUser(request: Request, env: Env): Promise<User | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const row = await env.DB.prepare(`${USER_SELECT.replace("SELECT", "SELECT s.kind,")} JOIN sessions s ON s.user_id = u.id WHERE s.id = ?1 AND s.expires_at > ?2`)
    .bind(await sha256Hex(token), nowIso())
    .first<UserRow & { kind: string }>();
  if (!row) return null;
  // A parent's session is on their child's account; it shows as the parent role.
  return row.kind === "parent" && row.role === "student" ? { ...toUser(row), role: "parent" } : toUser(row);
}

// Students must be in a class to use the app; `classless` is only for joining one. A parent's
// session is on their child's account, so it gets everywhere the child does: the child learns from
// the parent's sign-in, and it all counts as the child's.
export async function requireUser(request: Request, env: Env, role?: Role, { classless = false } = {}): Promise<User> {
  const user = await currentUser(request, env);
  if (!user) throw new HttpError(401, "Please sign in again.");
  if (role && user.role !== role) throw new HttpError(403, role === "teacher" ? "This part is for teachers." : "This part is for parents.");
  if (user.role === "student" && !user.classId && !classless)
    throw new HttpError(403, "Join your class first. Ask your teacher for the class code.", "no_class");
  return user;
}

async function classByCode(env: Env, raw: string): Promise<string> {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const row = await env.DB.prepare("SELECT id FROM classes WHERE code = ?1").bind(code).first<{ id: string }>();
  if (!row) throw new HttpError(422, "That class code doesn't exist. Check it with your teacher.");
  return row.id;
}

type SignupInput = { role: string; name: string; login: string; password: string; avatar: string; teacherCode: string };

export async function signup(request: Request, env: Env): Promise<Response> {
  const input = await readJson<SignupInput>(request);
  const role: Role = input.role === "teacher" ? "teacher" : "student";
  const name = str(input.name, 40);
  const login = str(input.login, 120).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";
  // Teachers start as the lion; the cartoon kids are for students.
  const avatar = AVATARS.includes(String(input.avatar)) ? String(input.avatar) : "🦁";

  // Only teachers sign up. Their students' accounts are made by them, inside a class.
  if (role === "student") throw new HttpError(403, "Your teacher makes your account. Ask them for your username and password.");
  if (!name) throw new HttpError(422, "Please type your name.");
  if (!EMAIL_RE.test(login)) throw new HttpError(422, "Please type a valid email.");
  if (password.length < 8 || password.length > 200) throw new HttpError(422, "Your password needs at least 8 characters.");
  if (!env.TEACHER_CODE) throw new HttpError(503, "Teacher sign-up isn't open yet.");
  if (str(input.teacherCode, 100) !== env.TEACHER_CODE) throw new HttpError(403, "That teacher code isn't right.");

  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (!(await allow(env.DB, `signup:${ip}`, 40))) throw new HttpError(429, "Too many new accounts today. Try again tomorrow.");

  const id = crypto.randomUUID();
  try {
    await env.DB.prepare(
      "INSERT INTO users (id, role, name, login, avatar, password_hash, class_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
    )
      .bind(id, role, name, login, avatar, await hashPassword(password), null, nowIso())
      .run();
  } catch (e) {
    if (String(e).includes("UNIQUE")) throw new HttpError(409, "That email already has an account.");
    throw e;
  }
  const cookie = await startSession(env, id);
  return json({ user: await userById(env, id) }, 201, { "Set-Cookie": cookie });
}

export async function login(request: Request, env: Env): Promise<Response> {
  const input = await readJson<{ login: string; password: string }>(request);
  const login = str(input.login, 120).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";
  if (!login || !password) throw new HttpError(422, "Type your username and password.");

  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (!(await allow(env.DB, `login:${login}`, 30)) || !(await allow(env.DB, `loginip:${ip}`, 300)))
    throw new HttpError(429, "Too many tries today. Ask your teacher for help.");

  const row = await env.DB.prepare("SELECT id, password_hash FROM users WHERE login = ?1").bind(login).first<{ id: string; password_hash: string }>();
  decoyHash ??= hashPassword(crypto.randomUUID());
  const ok = await verifyPassword(password, row?.password_hash ?? (await decoyHash));
  if (!row || !ok) throw new HttpError(401, "That username or password isn't right.");

  await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1 AND expires_at <= ?2").bind(row.id, nowIso()).run();
  const cookie = await startSession(env, row.id);
  return json({ user: await userById(env, row.id) }, 200, { "Set-Cookie": cookie });
}

// A parent signs in with their child's username and the mobile number they gave the teacher.
export async function parentLogin(request: Request, env: Env): Promise<Response> {
  const input = await readJson<{ login: string; phone: string }>(request);
  const login = str(input.login, 120).toLowerCase();
  const phone = parentMobile(input.phone);
  if (!login) throw new HttpError(422, "Type your child's username.");
  if (!phone) throw new HttpError(422, "Type your 10-digit mobile number.");

  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (!(await allow(env.DB, `parent:${login}`, 20)) || !(await allow(env.DB, `loginip:${ip}`, 300)))
    throw new HttpError(429, "Too many tries today. Ask your child's teacher for help.");

  const row = await env.DB.prepare("SELECT id, parent_phone, parent_phone2 FROM users WHERE login = ?1 AND role = 'student'")
    .bind(login)
    .first<{ id: string; parent_phone: string; parent_phone2: string }>();
  // Either parent's number (the school portal keeps the mother's and the father's).
  const got = new TextEncoder().encode(phone);
  const same = (stored: string | undefined) => {
    const want = new TextEncoder().encode(stored || "none");
    return want.length === got.length && crypto.subtle.timingSafeEqual(want, got);
  };
  const first = same(row?.parent_phone);
  const second = same(row?.parent_phone2);
  if (!row || !(first || second))
    throw new HttpError(401, "That username or mobile number isn't right. Use the number you gave your child's teacher.");

  await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1 AND expires_at <= ?2").bind(row.id, nowIso()).run();
  const cookie = await startSession(env, row.id, "parent");
  return json({ user: { ...(await userById(env, row.id)), role: "parent" } }, 200, { "Set-Cookie": cookie });
}

export async function logout(request: Request, env: Env): Promise<Response> {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE id = ?1").bind(await sha256Hex(token)).run();
  return json({ ok: true }, 200, { "Set-Cookie": CLEAR_SESSION });
}

// A student joins (or switches to) a class with its code.
export async function joinClass(request: Request, env: Env, user: User): Promise<Response> {
  const input = await readJson<{ code: string }>(request);
  const classId = await classByCode(env, str(input.code, 20));
  await env.DB.prepare("UPDATE users SET class_id = ?1 WHERE id = ?2").bind(classId, user.id).run();
  return json({ user: await userById(env, user.id) });
}

// A teacher's picture. Students have a photo instead (photo.ts; no cartoon pictures since 2026-12-04).
export async function updateAvatar(request: Request, env: Env, user: User): Promise<Response> {
  if (user.role !== "teacher") throw new HttpError(422, "Children have a photo now. Add a photo instead.");
  const input = await readJson<{ avatar: string }>(request);
  if (!AVATARS.includes(String(input.avatar))) throw new HttpError(422, "Pick one of the pictures.");
  await env.DB.prepare("UPDATE users SET avatar = ?1 WHERE id = ?2").bind(String(input.avatar), user.id).run();
  return json({ user: await userById(env, user.id) });
}
