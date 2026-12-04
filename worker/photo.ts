// Students' photos (the user asked for a real photo of every child, with no cartoon pictures, on
// 2026-12-04; only the class teacher adds or changes it). The browser sends a small square JPEG
// (src/components/Photo.tsx); it's kept in D1 and shown only to the child's own sign-in (the child
// or their parent) and their teacher.
// users.avatar becomes "photo:<id>:<version>", so everything that shows an avatar shows the photo.
import type { User } from "./auth";
import { allow, HttpError, json, nowIso, type Env } from "./http";

// The browser sends about 20–40 KB; this leaves plenty of room.
const MAX_BYTES = 400_000;

async function readPhoto(request: Request): Promise<Uint8Array> {
  if (!/^image\/jpeg\b/.test(request.headers.get("Content-Type") ?? "")) throw new HttpError(415, "Send the photo as a JPEG.");
  const problem = photoProblem(new Uint8Array(await request.arrayBuffer()));
  if (typeof problem === "string") throw new HttpError(problem.includes("big") ? 413 : 415, problem);
  return problem;
}

// The JPEG, or what's wrong with it.
function photoProblem(bytes: Uint8Array): Uint8Array | string {
  if (bytes.length > MAX_BYTES) return "That photo is too big. Try another one.";
  if (bytes.length < 500 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return "That isn't a photo. Try another one.";
  return bytes;
}

// A photo sent in JSON with a new student ("data:image/jpeg;base64,…"), or what's wrong with it.
export function photoFromData(data: unknown): Uint8Array | string {
  const m = typeof data === "string" ? /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(data) : null;
  if (!m) return "Add the student's photo.";
  try {
    return photoProblem(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)));
  } catch {
    return "That isn't a photo. Try another one.";
  }
}

// A new student's photo, saved with their account.
export const newStudentPhoto = (env: Env, studentId: string, bytes: Uint8Array) =>
  env.DB.prepare("INSERT INTO photos (user_id, image, updated_at) VALUES (?1, ?2, ?3)").bind(studentId, bytes, nowIso());
export const photoAvatar = (studentId: string) => `photo:${studentId}:${Date.now().toString(36)}`;

async function keep(env: Env, studentId: string, bytes: Uint8Array): Promise<string> {
  if (!(await allow(env.DB, `photo:${studentId}`, 30))) throw new HttpError(429, "That's a lot of new photos today. Try again tomorrow.");
  const avatar = photoAvatar(studentId);
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO photos (user_id, image, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (user_id) DO UPDATE SET image = excluded.image, updated_at = excluded.updated_at",
    ).bind(studentId, bytes, nowIso()),
    env.DB.prepare("UPDATE users SET avatar = ?1 WHERE id = ?2").bind(avatar, studentId),
  ]);
  return avatar;
}

// A teacher adds or changes the photo of a student in one of their classes.
export async function studentPhoto(request: Request, env: Env, teacher: User, studentId: string): Promise<Response> {
  const mine = await env.DB.prepare("SELECT u.id FROM users u JOIN classes c ON c.id = u.class_id WHERE u.id = ?1 AND u.role = 'student' AND c.teacher_id = ?2")
    .bind(studentId, teacher.id)
    .first();
  if (!mine) throw new HttpError(404, "Student not found.");
  return json({ avatar: await keep(env, studentId, await readPhoto(request)) });
}

// The photo itself, for the child's own sign-in or their teacher. The URL has the version in it,
// so it can be kept for good.
export async function photoImage(env: Env, user: User, id: string): Promise<Response> {
  const row = await env.DB.prepare(
    "SELECT p.image, c.teacher_id FROM photos p JOIN users u ON u.id = p.user_id LEFT JOIN classes c ON c.id = u.class_id WHERE p.user_id = ?1",
  )
    .bind(id)
    .first<{ image: ArrayBuffer; teacher_id: string | null }>();
  if (!row || (id !== user.id && row.teacher_id !== user.id)) throw new HttpError(404, "Photo not found.");
  return new Response(new Uint8Array(row.image), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
