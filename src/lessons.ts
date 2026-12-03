// A lesson set: the next 8 activities a child hasn't finished, played one after another from the
// Lessons tile (the user asked for this on 2026-12-04). After the last one a pop-up asks for more
// or to stop. Finished activities never come back in a set. The set is kept for the tab
// (sessionStorage), so a reload carries on.
import { allActivities, type Located } from "./stats";
import type { Course, ProgressRow } from "./types";

export const SET_SIZE = 8;
const KEY = "vinspark-lessons";
// The set in memory too, for browsers that block storage.
let current: number[] | null = null;

export const isDone = (progress: Map<number, ProgressRow>, id: number) => (progress.get(id)?.stars ?? 0) > 0;

// Activities not finished yet, in course order.
export const unfinished = (course: Course, progress: Map<number, ProgressRow>): Located[] => allActivities(course).filter((l) => !isDone(progress, l.activity.id));

export function readSet(): number[] {
  if (current) return current;
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id): id is number => Number.isInteger(id)) : [];
  } catch {
    return [];
  }
}

// Starts a new set from the next unfinished activities; returns its ids (empty when all are done).
export function startSet(course: Course, progress: Map<number, ProgressRow>): number[] {
  const ids = unfinished(course, progress)
    .slice(0, SET_SIZE)
    .map((l) => l.activity.id);
  current = ids;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Private mode: the set still runs, it just won't survive a reload.
  }
  return ids;
}

export function endSet(): void {
  current = [];
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing kept
  }
}
