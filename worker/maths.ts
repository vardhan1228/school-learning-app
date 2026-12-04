// Maths games and the Word Rain typing game: the browser makes the sums and words (src/maths.ts)
// and sends each finished round here, so the child sees their best scores and their teacher and
// parent see what they played.
import type { User } from "./auth";
import { allow, HttpError, json, nowIso, readJson, type Env } from "./http";

const GRADES = ["LKG", "UKG", "1", "2", "3", "4"];
const GAMES = ["balloon", "clock", "race", "rain", "hear", "rhyme", "follow", "letters", "numbers"];

export type MathsRow = { grade: string; topic: string; game: string; correct: number; total: number; seconds: number; won: number; created_at: string };
export const mathsRecord = (r: MathsRow) => ({ grade: r.grade, topic: r.topic, game: r.game, correct: r.correct, total: r.total, seconds: r.seconds, won: !!r.won, at: r.created_at });

export const recentMaths = (env: Env, userId: string, limit: number) =>
  env.DB.prepare("SELECT grade, topic, game, correct, total, seconds, won, created_at FROM maths_results WHERE user_id = ?1 ORDER BY id DESC LIMIT ?2").bind(userId, limit);

// POST /api/maths: one finished round.
export async function saveMaths(request: Request, env: Env, user: User): Promise<Response> {
  const input = await readJson<{ grade: string; topic: string; game: string; correct: number; total: number; seconds: number; won: boolean }>(request);
  const grade = String(input.grade);
  const game = String(input.game);
  const topic = String(input.topic ?? "");
  if (!GRADES.includes(grade) || !GAMES.includes(game) || !/^[a-z0-9-]{1,30}$/.test(topic)) throw new HttpError(422, "That isn't one of the games.");
  const whole = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const total = whole(input.total, 500);
  const correct = Math.min(whole(input.correct, 500), total);
  const seconds = Math.max(0, Math.min(3600, Number(input.seconds) || 0));
  if (!(await allow(env.DB, `maths:${user.id}`, 600))) throw new HttpError(429, "That's a lot of games today! Come back tomorrow.");
  await env.DB.prepare("INSERT INTO maths_results (user_id, grade, topic, game, correct, total, seconds, won, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)")
    .bind(user.id, grade, topic, game, correct, total, Math.round(seconds * 10) / 10, input.won ? 1 : 0, nowIso())
    .run();
  return json({ ok: true }, 201);
}

// GET /api/maths: the child's best for each grade, topic and game, and their last few rounds.
export async function listMaths(env: Env, user: User): Promise<Response> {
  const [best, recent] = await env.DB.batch([
    env.DB.prepare(
      `SELECT grade, topic, game, COUNT(*) AS plays, MAX(correct) AS best_correct, MIN(CASE WHEN won = 1 THEN seconds END) AS best_seconds
       FROM maths_results WHERE user_id = ?1 GROUP BY grade, topic, game`,
    ).bind(user.id),
    recentMaths(env, user.id, 10),
  ]);
  return json({
    best: (best.results as { grade: string; topic: string; game: string; plays: number; best_correct: number; best_seconds: number | null }[]).map((b) => ({
      grade: b.grade,
      topic: b.topic,
      game: b.game,
      plays: b.plays,
      bestCorrect: b.best_correct,
      bestSeconds: b.best_seconds,
    })),
    recent: (recent.results as MathsRow[]).map(mathsRecord),
  });
}
