// Course content (units, weeks, periods, activities), the teachers' lesson plans, and each
// student's stars and attempts. All of it is read from and written to D1.
import type { User } from "./auth";
import { allow, HttpError, json, nowIso, parseJson, readJson, starsFor, str, type Env } from "./http";

type UnitRow = { id: number; level: string; unit_no: number; title: string; emoji: string; summary: string; covers: string; materials: string; total_periods: number };
type WeekRow = { id: number; unit_id: number; week_no: number; title: string; goal: string };
type PeriodRow = {
  id: number;
  week_id: number;
  period_no: number;
  sections_covered: string;
  lab: number;
  pages?: string;
  sections?: string;
  resources?: string;
  plan?: string;
  note?: string;
  homework?: string;
};
type ActivityRow = { id: number; period_id: number; position: number; kind: string; title: string; instructions: string; data: string };

const PERIOD_COLUMNS = "id, week_id, period_no, sections_covered, lab";
const PLAN_COLUMNS = ", pages, sections, resources, plan, note, homework";

// The whole course as units > weeks > periods > activities. Teachers also get each period's
// lesson plan; students only see their activities.
async function loadCourse(env: Env, withPlans: boolean) {
  const [units, weeks, periods, activities] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM lesson_units ORDER BY level, unit_no"),
    env.DB.prepare("SELECT * FROM lesson_weeks ORDER BY unit_id, week_no"),
    env.DB.prepare(`SELECT ${PERIOD_COLUMNS}${withPlans ? PLAN_COLUMNS : ""} FROM lesson_periods ORDER BY period_no`),
    env.DB.prepare("SELECT * FROM learning_activities ORDER BY period_id, position"),
  ]);

  const activitiesOf = new Map<number, unknown[]>();
  for (const a of activities.results as ActivityRow[]) {
    const list = activitiesOf.get(a.period_id) ?? [];
    list.push({ id: a.id, periodId: a.period_id, position: a.position, kind: a.kind, title: a.title, instructions: a.instructions, data: parseJson(a.data, {}) });
    activitiesOf.set(a.period_id, list);
  }
  const periodsOf = new Map<number, unknown[]>();
  for (const p of periods.results as PeriodRow[]) {
    const list = periodsOf.get(p.week_id) ?? [];
    list.push({
      id: p.id,
      periodNo: p.period_no,
      sectionsCovered: p.sections_covered,
      lab: p.lab === 1,
      activities: activitiesOf.get(p.id) ?? [],
      ...(withPlans
        ? {
            pages: p.pages ?? "",
            sections: parseJson(p.sections, []),
            resources: parseJson(p.resources, []),
            plan: parseJson(p.plan, []),
            note: p.note ?? "",
            homework: parseJson(p.homework, []),
          }
        : {}),
    });
    periodsOf.set(p.week_id, list);
  }
  const weeksOf = new Map<number, unknown[]>();
  for (const w of weeks.results as WeekRow[]) {
    const list = weeksOf.get(w.unit_id) ?? [];
    list.push({ id: w.id, weekNo: w.week_no, title: w.title, goal: w.goal, periods: periodsOf.get(w.id) ?? [] });
    weeksOf.set(w.unit_id, list);
  }
  return {
    units: (units.results as UnitRow[]).map((u) => ({
      id: u.id,
      level: u.level,
      unitNo: u.unit_no,
      title: u.title,
      emoji: u.emoji,
      summary: u.summary,
      covers: u.covers,
      materials: parseJson(u.materials, []),
      totalPeriods: u.total_periods,
      weeks: weeksOf.get(u.id) ?? [],
    })),
  };
}

export async function course(env: Env, user: User): Promise<Response> {
  return json(await loadCourse(env, user.role === "teacher"));
}

// A student's best result on every activity they've tried, and the days they practised
// (in their own time zone, for the streak).
export async function progress(env: Env, user: User, url: URL): Promise<Response> {
  const offset = Math.max(-840, Math.min(840, Math.round(Number(url.searchParams.get("tz")) || 0)));
  const shift = `${-offset >= 0 ? "+" : ""}${-offset} minutes`;
  const since = new Date(Date.now() - 120 * 86_400_000).toISOString();
  const [rows, days, studio] = await env.DB.batch([
    env.DB.prepare("SELECT activity_id, best_score, stars, attempts, updated_at FROM learning_progress WHERE user_id = ?1").bind(user.id),
    // Any practice counts for the streak: lessons, chats with Tara, typing, drawing and games.
    // D1 allows only 5 parts in one UNION, so the two kinds of game are joined first.
    env.DB.prepare(
      `SELECT day FROM (
         SELECT date(created_at, ?2) AS day FROM learning_attempts WHERE user_id = ?1 AND created_at > ?3
         UNION SELECT date(created_at, ?2) FROM ai_talks WHERE user_id = ?1 AND created_at > ?3
         UNION SELECT date(created_at, ?2) FROM typing_results WHERE user_id = ?1 AND created_at > ?3
         UNION SELECT date(created_at, ?2) FROM drawings WHERE user_id = ?1 AND created_at > ?3
         UNION SELECT day FROM (
           SELECT date(updated_at, ?2) AS day FROM ai_games WHERE user_id = ?1 AND updated_at > ?3
           UNION SELECT date(created_at, ?2) FROM maths_results WHERE user_id = ?1 AND created_at > ?3
         )
       ) ORDER BY day DESC`,
    ).bind(user.id, shift, since),
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM ai_talks WHERE user_id = ?1) AS talks,
              (SELECT COUNT(*) FROM typing_results WHERE user_id = ?1 AND accuracy >= 90) AS typed,
              (SELECT COUNT(*) FROM drawings WHERE user_id = ?1) AS drawings,
              (SELECT COUNT(*) FROM ai_games WHERE user_id = ?1 AND won = 1) AS games,
              (SELECT COUNT(*) FROM maths_results WHERE user_id = ?1) AS maths`,
    ).bind(user.id),
  ]);
  return json({
    progress: (rows.results as { activity_id: number; best_score: number; stars: number; attempts: number; updated_at: string }[]).map((r) => ({
      activityId: r.activity_id,
      bestScore: r.best_score,
      stars: r.stars,
      attempts: r.attempts,
      updatedAt: r.updated_at,
    })),
    days: (days.results as { day: string }[]).map((d) => d.day),
    studio: studio.results[0] as { talks: number; typed: number; drawings: number; games: number; maths: number },
  });
}

// Saves one try at an activity and keeps the best score and stars.
export async function saveAttempt(request: Request, env: Env, user: User): Promise<Response> {
  const input = await readJson<{ activityId: number; score: number; detail: string }>(request);
  const activityId = Math.trunc(Number(input.activityId));
  const score = Math.max(0, Math.min(100, Math.round(Number(input.score) || 0)));
  const detail = str(input.detail, 2000);
  const found = await env.DB.prepare("SELECT id FROM learning_activities WHERE id = ?1").bind(activityId).first();
  if (!found) throw new HttpError(404, "That activity doesn't exist.");
  if (!(await allow(env.DB, `attempt:${user.id}`, 2000))) throw new HttpError(429, "That's a lot of practice today! Come back tomorrow.");

  const stars = starsFor(score);
  const at = nowIso();
  const [best] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO learning_progress (user_id, activity_id, best_score, stars, attempts, first_done_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, 1, ?5, ?6)
       ON CONFLICT (user_id, activity_id) DO UPDATE SET
         best_score = max(best_score, excluded.best_score),
         stars = max(stars, excluded.stars),
         attempts = attempts + 1,
         first_done_at = coalesce(first_done_at, excluded.first_done_at),
         updated_at = excluded.updated_at
       RETURNING best_score, stars, attempts`,
    ).bind(user.id, activityId, score, stars, stars > 0 ? at : null, at),
    env.DB.prepare("INSERT INTO learning_attempts (user_id, activity_id, score, detail, created_at) VALUES (?1, ?2, ?3, ?4, ?5)").bind(
      user.id,
      activityId,
      score,
      detail,
      at,
    ),
  ]);
  const row = best.results[0] as { best_score: number; stars: number; attempts: number };
  return json({ score, stars, best: { activityId, bestScore: row.best_score, stars: row.stars, attempts: row.attempts, updatedAt: at } });
}
