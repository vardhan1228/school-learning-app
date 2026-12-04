// Phonics for the little ones (LKG and UKG; the user asked for alphabet and number phonics in AI
// Studio on 2026-12-04): every letter with its sound and a picture word, the numbers 1 to 20, and
// a 10-round sound hunt for each, saved with the maths games under the topic "phonics".
import type { Grade } from "./maths";

// The letter's sound is written the way a voice reads it out ("buh", not /b/).
export const LETTERS: { letter: string; sound: string; word: string; emoji: string }[] = [
  { letter: "A", sound: "ah", word: "apple", emoji: "🍎" },
  { letter: "B", sound: "buh", word: "ball", emoji: "⚽" },
  { letter: "C", sound: "kuh", word: "cat", emoji: "🐱" },
  { letter: "D", sound: "duh", word: "dog", emoji: "🐶" },
  { letter: "E", sound: "eh", word: "egg", emoji: "🥚" },
  { letter: "F", sound: "fff", word: "fish", emoji: "🐟" },
  { letter: "G", sound: "guh", word: "goat", emoji: "🐐" },
  { letter: "H", sound: "huh", word: "hat", emoji: "🎩" },
  { letter: "I", sound: "ih", word: "insect", emoji: "🐞" },
  { letter: "J", sound: "juh", word: "juice", emoji: "🧃" },
  { letter: "K", sound: "kuh", word: "kite", emoji: "🪁" },
  { letter: "L", sound: "luh", word: "lion", emoji: "🦁" },
  { letter: "M", sound: "mmm", word: "mango", emoji: "🥭" },
  { letter: "N", sound: "nnn", word: "nose", emoji: "👃" },
  { letter: "O", sound: "aw", word: "octopus", emoji: "🐙" },
  { letter: "P", sound: "puh", word: "parrot", emoji: "🦜" },
  { letter: "Q", sound: "kwuh", word: "queen", emoji: "👸" },
  { letter: "R", sound: "ruh", word: "rabbit", emoji: "🐰" },
  { letter: "S", sound: "sss", word: "sun", emoji: "☀️" },
  { letter: "T", sound: "tuh", word: "tiger", emoji: "🐯" },
  { letter: "U", sound: "uh", word: "umbrella", emoji: "☂️" },
  { letter: "V", sound: "vuh", word: "van", emoji: "🚐" },
  { letter: "W", sound: "wuh", word: "watch", emoji: "⌚" },
  { letter: "X", sound: "ks", word: "box", emoji: "📦" },
  { letter: "Y", sound: "yuh", word: "yo-yo", emoji: "🪀" },
  { letter: "Z", sound: "zzz", word: "zebra", emoji: "🦓" },
];
export type Letter = (typeof LETTERS)[number];

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
export const numberWord = (n: number) => WORDS[n];
export const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// What Tara says when a card is tapped. X's sound is at the end of its word.
export const letterLine = (l: Letter) =>
  l.letter === "X" ? `X. X says ks, like in box!` : `${l.letter}. ${l.letter} says ${l.sound}. ${l.sound}, ${l.sound}, ${l.word}!`;
export const numberLine = (n: number) =>
  n === 1
    ? "One. Just one!"
    : n <= 10
      ? `${cap(WORDS[n])}. Let's count: ${WORDS.slice(1, n + 1).join(", ")}!`
      : `${cap(WORDS[n])}. Ten and ${WORDS[n - 10]} make ${WORDS[n]}!`;

export const PHONICS_TOPIC = "phonics";
export const PHONICS_GAMES = [
  { id: "letters", name: "Letter Sounds", emoji: "🔤", about: "Tara says a sound. Tap the letter that makes it!" },
  { id: "numbers", name: "Number Hunt", emoji: "🔢", about: "Tara says a number. Tap it!" },
] as const;
export type PhonicsGameId = (typeof PHONICS_GAMES)[number]["id"];
export const PHONICS_ROUND = 10;
export const isLittle = (g: Grade) => g === "LKG" || g === "UKG";

export type PhonicsRound = { say: string; choices: string[]; answer: string };

const shuffle = <T,>(list: T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// 10 rounds, each a different letter or number: 3 cards to pick from in LKG, 4 in UKG. LKG's
// numbers go to 10, UKG's to 20. C and K sound the same, so they're never in one round together.
export function phonicsRounds(game: PhonicsGameId, g: Grade): PhonicsRound[] {
  const n = g === "LKG" ? 3 : 4;
  if (game === "letters") {
    return shuffle(LETTERS)
      .slice(0, PHONICS_ROUND)
      .map((l) => {
        const others = shuffle(LETTERS.filter((o) => o.sound !== l.sound)).slice(0, n - 1);
        const say = l.letter === "X" ? "Which letter says ks, like at the end of box?" : `Which letter says ${l.sound}? ${l.sound}, ${l.sound}, ${l.word}!`;
        return { say, choices: shuffle([l, ...others]).map((o) => o.letter), answer: l.letter };
      });
  }
  const top = g === "LKG" ? 10 : 20;
  const pool = NUMBERS.filter((x) => x <= top);
  return shuffle(pool)
    .slice(0, PHONICS_ROUND)
    .map((x) => {
      const others = shuffle(pool.filter((o) => o !== x)).slice(0, n - 1);
      return { say: `Tap the number ${WORDS[x]}!`, choices: shuffle([x, ...others]).map(String), answer: String(x) };
    });
}
