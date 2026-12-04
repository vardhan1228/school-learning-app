// Totals, streaks, "up next" and badges, worked out from the course and the student's progress.
import type { Activity, Course, Kind, Period, ProgressRow, StudioCounts, Unit, Week } from "./types";

export type Located = { activity: Activity; period: Period; week: Week; unit: Unit };

export const KINDS: Record<Kind, { emoji: string; label: string }> = {
  quiz: { emoji: "🧩", label: "Quiz" },
  listen: { emoji: "👂", label: "Listening" },
  words: { emoji: "🔤", label: "New words" },
  repeat: { emoji: "🔁", label: "Listen & repeat" },
  roleplay: { emoji: "🗣️", label: "Talk together" },
  speak: { emoji: "💬", label: "Speak" },
  present: { emoji: "🎤", label: "Present" },
  checklist: { emoji: "✅", label: "Skills check" },
};
// Each activity type's toy colour (a .tone-* class), on the lesson path and the Learn page.
export const KIND_TONE: Record<Kind, string> = {
  quiz: "orange",
  listen: "blue",
  words: "purple",
  repeat: "teal",
  roleplay: "pink",
  speak: "green",
  present: "red",
  checklist: "yellow",
};

export function allActivities(course: Course): Located[] {
  const out: Located[] = [];
  for (const unit of course.units)
    for (const week of unit.weeks)
      for (const period of week.periods) for (const activity of period.activities) out.push({ activity, period, week, unit });
  return out;
}

export const findActivity = (course: Course, id: number) => allActivities(course).find((l) => l.activity.id === id);

const done = (progress: Map<number, ProgressRow>, a: Activity) => (progress.get(a.id)?.stars ?? 0) > 0;

export const localDay = (d: Date) => d.toLocaleDateString("en-CA");

// Days in a row up to today (or yesterday, so the streak survives until bedtime).
export function currentStreak(days: string[]): number {
  const set = new Set(days);
  const d = new Date();
  if (!set.has(localDay(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(localDay(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const day of sorted) {
    const d = new Date(`${day}T12:00:00`);
    d.setDate(d.getDate() - 1);
    run = prev === localDay(d) ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

export type Badge = { id: string; emoji: string; name: string; how: string; earned: boolean };

export const XP_PER_LEVEL = 400;

export function studentStats(course: Course, progress: Map<number, ProgressRow>, days: string[], studio: StudioCounts) {
  const list = allActivities(course);
  let stars = 0;
  let xp = 0;
  for (const row of progress.values()) {
    stars += row.stars;
    xp += row.bestScore;
  }
  const finished = list.filter((l) => done(progress, l.activity));
  const next =
    list.find((l) => !done(progress, l.activity)) ?? list.find((l) => (progress.get(l.activity.id)?.stars ?? 0) < 3) ?? list[0];
  const streak = currentStreak(days);
  const longest = longestStreak(days);
  const of = (kinds: Kind[]) => list.filter((l) => kinds.includes(l.activity.kind));
  const allDone = (items: Located[]) => items.length > 0 && items.every((l) => done(progress, l.activity));

  const badges: Badge[] = [
    { id: "first", emoji: "🌱", name: "First Step", how: "Finish your first activity", earned: finished.length >= 1 },
    { id: "words", emoji: "🔤", name: "Word Wizard", how: "Finish every New Words activity", earned: allDone(of(["words"])) },
    {
      id: "speaker",
      emoji: "🎤",
      name: "Super Speaker",
      how: "Get 2 stars or more on 5 speaking activities",
      earned: of(["present", "speak", "repeat", "roleplay"]).filter((l) => (progress.get(l.activity.id)?.stars ?? 0) >= 2).length >= 5,
    },
    { id: "listener", emoji: "👂", name: "Super Listener", how: "Finish every listening game", earned: allDone(of(["listen"])) },
    { id: "streak3", emoji: "🔥", name: "On Fire", how: "Practise 3 days in a row", earned: longest >= 3 },
    { id: "streak7", emoji: "🌟", name: "Week Star", how: "Practise 7 days in a row", earned: longest >= 7 },
    { id: "stars50", emoji: "⭐", name: "Star Collector", how: "Collect 50 stars", earned: stars >= 50 },
    { id: "chat", emoji: "💬", name: "Chatterbox", how: "Talk with Tara 10 times", earned: studio.talks >= 10 },
    { id: "typing", emoji: "⌨️", name: "Fast Fingers", how: "Type 10 sentences with 90% right", earned: studio.typed >= 10 },
    { id: "artist", emoji: "🎨", name: "Little Artist", how: "Draw 3 pictures for Tara", earned: studio.drawings >= 3 },
    { id: "games", emoji: "🎲", name: "Game Champ", how: "Win 5 AI games with Tara", earned: studio.games >= 5 },
    ...course.units.flatMap((unit) => [
      ...unit.weeks.map((week) => ({
        id: `u${unit.id}w${week.id}`,
        emoji: "🏆",
        name: `Week ${week.weekNo} Champ`,
        how: `Finish everything in “${week.title}”`,
        earned: allDone(list.filter((l) => l.week.id === week.id)),
      })),
      {
        id: `u${unit.id}`,
        emoji: "🎓",
        name: `${unit.title} Graduate`,
        how: `Finish all of Unit ${unit.unitNo}`,
        earned: allDone(list.filter((l) => l.unit.id === unit.id)),
      },
    ]),
  ];

  return {
    stars,
    maxStars: list.length * 3,
    xp,
    level: Math.floor(xp / XP_PER_LEVEL) + 1,
    levelProgress: (xp % XP_PER_LEVEL) / XP_PER_LEVEL,
    done: finished.length,
    total: list.length,
    next,
    streak,
    badges,
  };
}

export function unitProgress(unit: Unit, progress: Map<number, ProgressRow>) {
  const activities = unit.weeks.flatMap((w) => w.periods.flatMap((p) => p.activities));
  const finished = activities.filter((a) => done(progress, a)).length;
  return { finished, total: activities.length, fraction: activities.length ? finished / activities.length : 0 };
}
