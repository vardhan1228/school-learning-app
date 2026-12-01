// Results worked out from marks: each student's total, percentage, grade, pass or fail and rank,
// and each subject's class average and top mark. Grades use the CBSE eight-band scale, and a
// student passes with 33% or more in every subject.
import type { ExamSubject } from "./types";

export const PASS_PERCENT = 33;
const GRADES: [number, string][] = [
  [91, "A1"],
  [81, "A2"],
  [71, "B1"],
  [61, "B2"],
  [51, "C1"],
  [41, "C2"],
  [33, "D"],
  [0, "E"],
];
export const GRADE_SCALE = "A1 91–100 · A2 81–90 · B1 71–80 · B2 61–70 · C1 51–60 · C2 41–50 · D 33–40 · E below 33";
export const gradeFor = (pct: number) => GRADES.find(([min]) => Math.round(pct) >= min)![1];

// One student's mark in one subject: a number, AB (absent), or nothing yet.
export type Cell = { marks: number | null; absent: boolean };
export type Result = {
  total: number;
  max: number;
  filled: number;
  complete: boolean;
  pct: number | null;
  grade: string | null;
  pass: boolean | null;
};

// 72 → "72", 72.5 → "72.5".
export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// Totals count the subjects entered so far (AB counts as 0); pass or fail waits for all of them.
export function resultFor(subjects: ExamSubject[], cell: (subjectId: number) => Cell | undefined): Result {
  let total = 0;
  let max = 0;
  let filled = 0;
  let pass = true;
  for (const s of subjects) {
    const c = cell(s.id);
    if (!c || (c.marks === null && !c.absent)) continue;
    const got = c.absent ? 0 : c.marks ?? 0;
    filled++;
    max += s.maxMarks;
    total += got;
    if ((got / s.maxMarks) * 100 < PASS_PERCENT) pass = false;
  }
  const pct = max ? (total / max) * 100 : null;
  const complete = subjects.length > 0 && filled === subjects.length;
  return { total, max, filled, complete, pct, grade: pct === null ? null : gradeFor(pct), pass: complete ? pass : null };
}

// Rank by total among students with every subject entered; equal totals share a rank (1, 2, 2, 4).
export function ranks(results: Map<string, Result>): Map<string, number> {
  const done = [...results].filter(([, r]) => r.complete).sort((a, b) => b[1].total - a[1].total);
  const out = new Map<string, number>();
  done.forEach(([id, r], i) => out.set(id, i > 0 && done[i - 1][1].total === r.total ? out.get(done[i - 1][0])! : i + 1));
  return out;
}

// What a typed cell means: "" is nothing yet, "AB" (or "A") is absent, otherwise marks out of max.
export function parseCell(raw: string, max: number): { cell: Cell } | { error: string } {
  const t = raw.trim().toLowerCase();
  if (!t) return { cell: { marks: null, absent: false } };
  if (t === "ab" || t === "a" || t === "abs") return { cell: { marks: null, absent: true } };
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > max) return { error: `Type 0 to ${max}, or AB if absent` };
  return { cell: { marks: Math.round(n * 2) / 2, absent: false } };
}

export const SUGGESTED_EXAMS = ["Unit Test 1", "Unit Test 2", "Half-yearly Exam", "Unit Test 3", "Unit Test 4", "Annual Exam"];
export const DEFAULT_SUBJECTS = ["English", "Hindi", "Mathematics", "EVS", "Computer"];
