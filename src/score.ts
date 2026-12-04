// Scoring what a child said against what they were asked to say. Forgiving on purpose:
// "listens" counts for "listen", and word order only matters for repeating a line.

export const words = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

// The same word, allowing a short ending: listen / listens / listening, look / looked.
export function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 3 && long.startsWith(short) && long.length - short.length <= 3;
}

// How much of the target line was said, in order: 0 to 1.
export function similarity(target: string, said: string): number {
  const t = words(target);
  const s = words(said);
  if (!t.length || !s.length) return 0;
  const row = new Array<number>(s.length + 1).fill(0);
  for (let i = 1; i <= t.length; i++) {
    let diagonal = 0;
    for (let j = 1; j <= s.length; j++) {
      const above = row[j];
      row[j] = sameWord(t[i - 1], s[j - 1]) ? diagonal + 1 : Math.max(row[j], row[j - 1]);
      diagonal = above;
    }
  }
  return row[s.length] / t.length;
}

// Each word of the target, marked by whether the child said it.
export function wordMarks(target: string, said: string): { word: string; heard: boolean }[] {
  const s = words(said);
  return target.split(/\s+/).map((word) => {
    const plain = words(word)[0];
    return { word, heard: !plain || s.some((w) => sameWord(w, plain)) };
  });
}

// A word spelt by its sounds, so spellings of the same sound match: "jiraf" and "giraffe" both
// become "jiraf", "tigar" and "tiger" "tigr".
const sounded = (w: string) =>
  w
    .replace(/ph/g, "f")
    .replace(/ck|q|c(?=[aou])|c$/g, "k")
    .replace(/g(?=[ei])/g, "j")
    .replace(/(ee|ea|ie|y)/g, "i")
    .replace(/(.)\1+/g, "$1")
    .replace(/([^aeiou])[aeiou]r$/, "$1r")
    .replace(/(?<=..)e$/, "");

// Letters to change to turn one word into the other.
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

// True when the child said the word, or something speech recognition could make of a child
// saying it (the user found the Picture Puzzle turning down right answers, 2026-12-04): the same
// sounds spelt differently, one letter off in a word of 5 letters or more, and two words run
// together ("pea cock" for peacock).
export function saidWord(said: string, word: string): boolean {
  const target = words(word).join("");
  if (!target) return false;
  const s = words(said);
  const tries = [...s, ...s.slice(1).map((w, i) => s[i] + w)];
  const want = sounded(target);
  return tries.some((w) => sameWord(w, target) || sounded(w) === want || (target.length >= 5 && distance(sounded(w), want) <= 1));
}

// True when every word of the phrase was said ("raise my hand", "stand up").
export function saidPhrase(said: string, phrase: string): boolean {
  const s = words(said);
  return words(phrase).every((p) => s.some((w) => sameWord(w, p)));
}

// Sentences (or "and" clauses) of two or more words.
export const sentenceCount = (said: string): number =>
  said
    .split(/[.!?]+|,|\band\b/i)
    .map((part) => words(part))
    .filter((w) => w.length >= 2).length;

// A presentation: did they use enough of the target words, in enough sentences?
export function presentScore(said: string, targets: string[], min: number) {
  const s = words(said);
  const used = targets.filter((t) => s.some((w) => sameWord(w, t)));
  const sentences = sentenceCount(said);
  const score = Math.round(70 * Math.min(1, used.length / min) + 30 * Math.min(1, sentences / min));
  return { score, used, sentences };
}

export const starsFor = (score: number) => (score >= 90 ? 3 : score >= 70 ? 2 : score >= 40 ? 1 : 0);

export const average = (scores: number[]) => (scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0);
