// Maths and typing games: sums for each grade, from counting pictures in LKG to big sums and
// division in Class 4, and the words for Word Rain. Every topic makes a fresh question each time,
// with the words Tara says and a few answers to choose from. The grade comes from the child's
// class and is never shown; the games are just "AI games" with Tara.
import { LISTEN_GAMES, LISTEN_TOPIC } from "./listening";
import { PHONICS_GAMES, PHONICS_TOPIC } from "./phonics";

export const GRADES = ["LKG", "UKG", "1", "2", "3", "4"] as const;
export type Grade = (typeof GRADES)[number];
// The child's grade, from their class; Class 1 if the class name doesn't say.
export const myGrade = (className: string | null | undefined): Grade => gradeFromClass(className) ?? "1";
// The little ones tap a picture or a number; from Class 1 they type answers with the number pad.
export const usesPad = (g: Grade) => g !== "LKG" && g !== "UKG";

// What a question shows above the sum: things to count, two groups to add, or some to take away.
export type Picture = { kind: "count"; emoji: string; n: number } | { kind: "add"; emoji: string; a: number; b: number } | { kind: "take"; emoji: string; a: number; b: number };
export type Question = { text: string; say: string; answer: number; picture?: Picture; choices: number[] };
type Made = Omit<Question, "choices">;
export type Topic = { id: string; name: string; emoji: string; about: string; make: () => Made };

export type MathsGame = "balloon" | "clock" | "race";
export const MATHS_GAMES: { id: MathsGame; name: string; emoji: string; about: string }[] = [
  { id: "balloon", name: "Balloon Pop", emoji: "🎈", about: "10 sums. Pop the balloon with the right answer!" },
  { id: "clock", name: "Beat the Clock", emoji: "⏱️", about: "How many sums can you do in 60 seconds?" },
  { id: "race", name: "Maths Race", emoji: "🏎️", about: "Each right answer moves your car. Beat Tara's car to the finish!" },
];
// The typing game, which plays like the maths games and is saved with them.
export const TYPING_GAME = { id: "rain", name: "Word Rain", emoji: "🌧️", about: "Words fall from the sky. Type each one before it lands!" } as const;
export const ALL_GAMES: { id: string; name: string; emoji: string; about: string }[] = [...MATHS_GAMES, TYPING_GAME, ...LISTEN_GAMES, ...PHONICS_GAMES];
export const ROUND = 10;
export const CLOCK_SECONDS = 60;
// How long Tara's car takes to finish the race, by grade (bigger sums take longer to work out).
export const RACE_SECONDS: Record<Grade, number> = { LKG: 100, UKG: 90, "1": 75, "2": 80, "3": 85, "4": 95 };

const rand = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const THINGS = [
  { emoji: "🍎", name: "apples" },
  { emoji: "🐟", name: "fish" },
  { emoji: "⭐", name: "stars" },
  { emoji: "🎈", name: "balloons" },
  { emoji: "🐤", name: "chicks" },
  { emoji: "🍌", name: "bananas" },
  { emoji: "🚗", name: "cars" },
  { emoji: "🌸", name: "flowers" },
  { emoji: "🍪", name: "cookies" },
  { emoji: "🦋", name: "butterflies" },
];

const count = (max: number): Made => {
  const t = pick(THINGS);
  const n = rand(1, max);
  return { text: `How many ${t.emoji}?`, say: `How many ${t.name} can you count?`, answer: n, picture: { kind: "count", emoji: t.emoji, n } };
};
const addPictures = (max: number): Made => {
  const t = pick(THINGS);
  const a = rand(1, max - 1);
  const b = rand(1, max - a);
  return { text: `${a} + ${b} = ?`, say: `${a} ${t.name} and ${b} more ${t.name}. How many in all?`, answer: a + b, picture: { kind: "add", emoji: t.emoji, a, b } };
};
const takeAway = (max: number): Made => {
  const t = pick(THINGS);
  const a = rand(2, max);
  const b = rand(1, a - 1);
  return { text: `${a} − ${b} = ?`, say: `${a} ${t.name}. Take away ${b}. How many are left?`, answer: a - b, picture: { kind: "take", emoji: t.emoji, a, b } };
};
const add = (lo: number, hi: number, maxSum: number): Made => {
  const a = rand(lo, Math.min(hi, maxSum - lo));
  const b = rand(lo, Math.min(hi, maxSum - a));
  return { text: `${a} + ${b} = ?`, say: `What is ${a} plus ${b}?`, answer: a + b };
};
const subtract = (lo: number, hi: number): Made => {
  const a = rand(lo, hi);
  const b = rand(Math.max(1, Math.floor(lo / 2)), a);
  return { text: `${a} − ${b} = ?`, say: `What is ${a} minus ${b}?`, answer: a - b };
};
const times = (tables: number[], upTo: number): Made => {
  const a = pick(tables);
  const b = rand(1, upTo);
  return { text: `${a} × ${b} = ?`, say: `What is ${a} times ${b}?`, answer: a * b };
};
const divide = (tables: number[], upTo: number): Made => {
  const a = pick(tables);
  const b = rand(1, upTo);
  return { text: `${a * b} ÷ ${a} = ?`, say: `What is ${a * b} divided by ${a}?`, answer: b };
};

const LITTLE_TOPICS: Record<"LKG" | "UKG", Topic[]> = {
  LKG: [
    { id: "count", name: "Count", emoji: "🍎", about: "Count the pictures, up to 10", make: () => count(10) },
    { id: "add-5", name: "Add pictures", emoji: "➕", about: "Put two groups together, up to 5", make: () => addPictures(5) },
    {
      id: "one-more",
      name: "One more",
      emoji: "☝️",
      about: "What is one more?",
      make: () => {
        const n = rand(1, 9);
        return { text: `${n} + 1 = ?`, say: `What is one more than ${n}?`, answer: n + 1 };
      },
    },
  ],
  UKG: [
    { id: "count-20", name: "Count", emoji: "🍎", about: "Count the pictures, up to 20", make: () => count(20) },
    { id: "add-10", name: "Add pictures", emoji: "➕", about: "Add two groups, up to 10", make: () => addPictures(10) },
    { id: "take-10", name: "Take away", emoji: "➖", about: "Take some away, up to 10", make: () => takeAway(10) },
    {
      id: "before-after",
      name: "Before & after",
      emoji: "🔢",
      about: "The number just before or after, up to 20",
      make: () => {
        const n = rand(2, 19);
        return Math.random() < 0.5
          ? { text: `${n} + 1 = ?`, say: `What number comes after ${n}?`, answer: n + 1 }
          : { text: `${n} − 1 = ?`, say: `What number comes before ${n}?`, answer: n - 1 };
      },
    },
  ],
};

export const TOPICS: Record<Grade, Topic[]> = {
  ...LITTLE_TOPICS,
  "1": [
    { id: "add-20", name: "Add", emoji: "➕", about: "Add numbers up to 20", make: () => add(1, 10, 20) },
    { id: "sub-20", name: "Subtract", emoji: "➖", about: "Take away, up to 20", make: () => subtract(2, 20) },
    {
      id: "missing",
      name: "Missing number",
      emoji: "❓",
      about: "Find the number that's missing",
      make: () => {
        const a = rand(1, 10);
        const b = rand(1, 10);
        return { text: `${a} + ? = ${a + b}`, say: `${a} plus what makes ${a + b}?`, answer: b };
      },
    },
  ],
  "2": [
    { id: "add-100", name: "Add 2-digit", emoji: "➕", about: "Add numbers up to 100", make: () => add(10, 60, 99) },
    { id: "sub-100", name: "Subtract 2-digit", emoji: "➖", about: "Take away, up to 100", make: () => subtract(20, 99) },
    { id: "tables-easy", name: "Tables", emoji: "✖️", about: "Tables of 2, 3, 4, 5 and 10", make: () => times([2, 3, 4, 5, 10], 10) },
  ],
  "3": [
    {
      id: "add-sub-1000",
      name: "Add & subtract",
      emoji: "➕",
      about: "3-digit sums, up to 999",
      make: () => (Math.random() < 0.5 ? add(100, 500, 999) : subtract(200, 999)),
    },
    { id: "tables", name: "Tables", emoji: "✖️", about: "Tables of 2 to 10", make: () => times([2, 3, 4, 5, 6, 7, 8, 9, 10], 10) },
    { id: "divide", name: "Divide", emoji: "➗", about: "Share equally, up to 100", make: () => divide([2, 3, 4, 5, 6, 7, 8, 9, 10], 10) },
  ],
  "4": [
    {
      id: "big-sums",
      name: "Big sums",
      emoji: "➕",
      about: "4-digit adding and taking away",
      make: () => (Math.random() < 0.5 ? add(1000, 5000, 9999) : subtract(2000, 9999)),
    },
    {
      id: "multiply",
      name: "Multiply",
      emoji: "✖️",
      about: "2-digit times 1-digit",
      make: () => {
        const a = rand(11, 99);
        const b = rand(2, 9);
        return { text: `${a} × ${b} = ?`, say: `What is ${a} times ${b}?`, answer: a * b };
      },
    },
    { id: "divide-4", name: "Divide", emoji: "➗", about: "Divide by 2 to 12", make: () => divide([2, 3, 4, 5, 6, 7, 8, 9, 11, 12], 12) },
    { id: "tables-12", name: "Tables to 12", emoji: "🔟", about: "Tables of 2 to 12", make: () => times([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 12) },
  ],
};

// Every grade can also mix all its topics.
export const MIXED = { id: "mixed", name: "Mixed", emoji: "🎲", about: "A bit of everything" };
export const topicFor = (grade: Grade, id: string) => (id === MIXED.id ? { ...MIXED, make: () => pick(TOPICS[grade]).make() } : TOPICS[grade].find((t) => t.id === id));
export const topicName = (grade: string, id: string) =>
  id === MIXED.id ? MIXED.name : id === "words" ? "Typing" : id === LISTEN_TOPIC ? "Listening" : id === PHONICS_TOPIC ? "Phonics" : (TOPICS[grade as Grade]?.find((t) => t.id === id)?.name ?? id);

// A question with answers to choose from: the right one and near misses (one or two off, or ten
// off for big numbers), never below zero.
export function question(topic: Topic, choices = 4, last?: Question): Question {
  let made = topic.make();
  // Not the same sum twice in a row.
  for (let i = 0; i < 5 && last && made.text === last.text && made.say === last.say; i++) made = topic.make();
  const a = made.answer;
  const near = a >= 20 ? [1, -1, 10, -10, 2, -2, 11, -9] : [1, -1, 2, -2, 3, -3];
  const options = new Set([a]);
  for (const d of near.sort(() => Math.random() - 0.5)) {
    if (options.size >= choices) break;
    if (a + d >= 0) options.add(a + d);
  }
  for (let d = 4; options.size < choices; d++) options.add(a + d);
  return { ...made, choices: [...options].sort(() => Math.random() - 0.5) };
}

// The grade in a class's name: "LKG A" → LKG, "Class 2 B" → 2, "Std IV" → 4.
export function gradeFromClass(name: string | null | undefined): Grade | null {
  const s = (name ?? "").toLowerCase();
  if (/\b(lkg|nursery|pre-?kg|pp-?1)\b/.test(s)) return "LKG";
  if (/\b(ukg|pp-?2)\b/.test(s)) return "UKG";
  const words: Record<string, Grade> = { one: "1", two: "2", three: "3", four: "4", i: "1", ii: "2", iii: "3", iv: "4" };
  const m = /\b(?:class|std|standard|grade)\.?\s*-?\s*(\d|iv|iii|ii|i|one|two|three|four)\b/.exec(s);
  const raw = m?.[1] ?? /\b([1-4])\b/.exec(s)?.[1];
  const g = raw ? (words[raw] ?? raw) : null;
  return g && (GRADES as readonly string[]).includes(g) ? (g as Grade) : null;
}

// Stars for a round of 10: all right is 3, 7 or more is 2, 4 or more is 1.
export const starsFor = (right: number, total = ROUND) => (right >= total ? 3 : right >= total * 0.7 ? 2 : right >= total * 0.4 ? 1 : 0);

// Word Rain: LKG types letters, UKG short words, and the words grow longer class by class.
export const RAIN_ROUND = 20;
export const RAIN_LIVES = 3;
export const RAIN_WORDS: Record<Grade, string[]> = {
  LKG: "ABCDEFGHIJKLMNOPRSTUW".split(""),
  UKG: ["cat", "dog", "sun", "hat", "pen", "bus", "cup", "bat", "fan", "egg", "red", "box", "pig", "hen", "map", "bag", "jam", "net", "owl", "ant"],
  "1": ["ball", "fish", "tree", "book", "milk", "frog", "duck", "cake", "star", "ship", "rain", "kite", "shoe", "door", "bird", "moon", "hand", "nest", "ring", "goat"],
  "2": ["apple", "chair", "train", "house", "water", "mango", "tiger", "plant", "clock", "bread", "happy", "sleep", "green", "smile", "river", "horse", "table", "cloud", "juice", "lemon"],
  "3": ["school", "garden", "rabbit", "yellow", "window", "friend", "monkey", "orange", "rocket", "butter", "family", "flower", "basket", "doctor", "summer", "jacket", "parrot", "purple", "ladder", "bottle"],
  "4": ["elephant", "birthday", "umbrella", "mountain", "kangaroo", "sandwich", "computer", "notebook", "princess", "dinosaur", "football", "sunshine", "treasure", "airplane", "butterfly", "hospital", "chocolate", "festival", "triangle", "together"],
};
// Seconds for a word to fall at the start; it gets a little faster as the round goes on (slowed
// down when the user found the words falling too fast, 2026-12-04).
export const RAIN_FALL: Record<Grade, number> = { LKG: 17, UKG: 17, "1": 16, "2": 15, "3": 14.5, "4": 14 };
// How much faster the last words fall than the first (0.8: a fifth faster), and how many
// milliseconds between new words at the start.
export const RAIN_FASTEST = 0.8;
export const RAIN_GAP: Record<Grade, number> = { LKG: 4800, UKG: 4800, "1": 4400, "2": 4200, "3": 4000, "4": 4000 };
