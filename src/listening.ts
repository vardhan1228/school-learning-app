// Listening games (the user asked for listening games on 2026-12-04): Tara says something and the
// child taps the picture. Hear & Tap (a word), Rhyme Time (the picture that rhymes with her word)
// and Follow Tara (a thing on a coloured card). Rounds are saved with the maths games.
import type { Grade } from "./maths";

export const LISTEN_GAMES = [
  { id: "hear", name: "Hear & Tap", emoji: "👂", about: "Tara says a word. Tap the right picture!" },
  { id: "rhyme", name: "Rhyme Time", emoji: "🎵", about: "Tara says a word. Tap the picture that rhymes with it!" },
  { id: "follow", name: "Follow Tara", emoji: "🎨", about: "Listen for the thing and the colour, then tap it!" },
] as const;
export type ListenGameId = (typeof LISTEN_GAMES)[number]["id"];
export const LISTEN_ROUND = 10;
// The topic its rounds are saved under.
export const LISTEN_TOPIC = "listen";

export type Choice = { id: string; emoji: string; word: string; colour?: string };
export type ListenRound = {
  say: string;
  // The picture of the word Tara said (Rhyme Time), shown above the choices.
  shown?: Choice;
  choices: Choice[];
  answer: string;
};

const PICTURES: [string, string][] = [
  ["apple", "🍎"], ["banana", "🍌"], ["mango", "🥭"], ["grapes", "🍇"], ["carrot", "🥕"], ["cat", "🐱"], ["dog", "🐶"], ["cow", "🐄"],
  ["elephant", "🐘"], ["lion", "🦁"], ["monkey", "🐒"], ["fish", "🐟"], ["bird", "🐦"], ["duck", "🦆"], ["frog", "🐸"], ["rabbit", "🐰"],
  ["horse", "🐴"], ["ball", "⚽"], ["book", "📖"], ["pencil", "✏️"], ["bag", "🎒"], ["bus", "🚌"], ["car", "🚗"], ["train", "🚆"],
  ["kite", "🪁"], ["umbrella", "☂️"], ["clock", "🕰️"], ["chair", "🪑"], ["house", "🏠"], ["tree", "🌳"], ["flower", "🌸"], ["sun", "☀️"],
  ["moon", "🌙"], ["star", "⭐"], ["shoe", "👟"], ["hat", "🎩"], ["bed", "🛏️"], ["key", "🔑"], ["drum", "🥁"], ["boat", "⛵"],
  ["egg", "🥚"], ["milk", "🥛"], ["cake", "🎂"], ["bread", "🍞"], ["butterfly", "🦋"], ["tortoise", "🐢"], ["giraffe", "🦒"], ["rainbow", "🌈"],
];

// Words that rhyme, each with a picture.
const RHYMES: [string, string][][] = [
  [["cat", "🐱"], ["hat", "🎩"], ["bat", "🦇"]],
  [["dog", "🐶"], ["frog", "🐸"], ["log", "🪵"]],
  [["bee", "🐝"], ["tree", "🌳"], ["key", "🔑"]],
  [["cake", "🎂"], ["snake", "🐍"], ["lake", "🏞️"]],
  [["star", "⭐"], ["car", "🚗"], ["jar", "🫙"]],
  [["moon", "🌙"], ["spoon", "🥄"]],
  [["bear", "🐻"], ["chair", "🪑"], ["pear", "🍐"]],
  [["fish", "🐟"], ["dish", "🍽️"]],
  [["house", "🏠"], ["mouse", "🐭"]],
  [["boat", "⛵"], ["goat", "🐐"], ["coat", "🧥"]],
  [["bell", "🔔"], ["shell", "🐚"]],
  [["rice", "🍚"], ["dice", "🎲"], ["mice", "🐁"]],
  [["sock", "🧦"], ["clock", "🕰️"], ["rock", "🪨"]],
  [["hen", "🐔"], ["pen", "🖊️"], ["ten", "🔟"]],
  [["fan", "🪭"], ["pan", "🍳"], ["van", "🚐"]],
  [["king", "🤴"], ["ring", "💍"]],
  [["nose", "👃"], ["rose", "🌹"]],
  [["train", "🚆"], ["rain", "🌧️"]],
  [["ball", "⚽"], ["wall", "🧱"]],
  [["kite", "🪁"], ["light", "💡"]],
  [["tie", "👔"], ["pie", "🥧"]],
];

// Follow Tara: things on coloured cards.
const THINGS: [string, string][] = [["ball", "⚽"], ["book", "📖"], ["cat", "🐱"], ["car", "🚗"], ["flower", "🌸"], ["star", "⭐"], ["fish", "🐟"], ["balloon", "🎈"]];
export const COLOURS: Record<string, string> = { red: "var(--red)", blue: "var(--blue)", green: "var(--green)", yellow: "var(--yellow)", orange: "var(--orange)", purple: "var(--purple)", pink: "var(--pink)" };

const shuffle = <T,>(list: T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const little = (g: Grade) => g === "LKG" || g === "UKG";
// How many pictures to pick from: fewer for the little ones.
const choicesFor = (g: Grade) => (little(g) ? 3 : g === "1" || g === "2" ? 4 : 6);

function hearRound(g: Grade, used: Set<string>): ListenRound {
  const pool = shuffle(PICTURES.filter(([w]) => !little(g) || w.length <= 6));
  const [word, emoji] = pool.find(([w]) => !used.has(w)) ?? pool[0];
  used.add(word);
  const others = pool.filter(([w]) => w !== word).slice(0, choicesFor(g) - 1);
  const choices = shuffle([[word, emoji], ...others]).map(([w, e]) => ({ id: w, word: w, emoji: e }));
  return { say: little(g) ? `Tap the ${word}!` : `Can you find the ${word}? Tap the ${word}!`, choices, answer: word };
}

function rhymeRound(g: Grade, used: Set<string>): ListenRound {
  const groups = shuffle(RHYMES);
  const group = groups.find((r) => !used.has(r[0][0])) ?? groups[0];
  used.add(group[0][0]);
  const [said, match] = shuffle(group);
  const others = groups
    .filter((r) => r !== group)
    .slice(0, Math.min(choicesFor(g), 4) - 1)
    .map((r) => r[Math.floor(Math.random() * r.length)]);
  const choices = shuffle([match, ...others]).map(([w, e]) => ({ id: w, word: w, emoji: e }));
  return { say: `${said[0]}! Which one rhymes with ${said[0]}?`, shown: { id: said[0], word: said[0], emoji: said[1] }, choices, answer: match[0] };
}

type Card = [word: string, emoji: string, colour: string];
function followRound(g: Grade, used: Set<string>): ListenRound {
  const n = choicesFor(g) === 3 ? 4 : 6;
  const colours = shuffle(Object.keys(COLOURS));
  const things = shuffle(THINGS);
  const all = things.flatMap(([w, e]) => colours.map((c): Card => [w, e, c]));
  const target = all.find(([w, , c]) => !used.has(`${w}-${c}`)) ?? all[0];
  used.add(`${target[0]}-${target[2]}`);
  // Cards that share its thing or its colour, so the child has to hear both, then any others.
  const thing = things.find(([w]) => w !== target[0])!;
  const cards: Card[] = [target, [target[0], target[1], colours.find((c) => c !== target[2])!], [thing[0], thing[1], target[2]]];
  for (const card of shuffle(all)) {
    if (cards.length >= n) break;
    if (!cards.some((d) => d[0] === card[0] && d[2] === card[2])) cards.push(card);
  }
  const choices = shuffle(cards).map(([w, e, c]) => ({ id: `${w}-${c}`, word: w, emoji: e, colour: c }));
  return { say: `Tap the ${target[0]} on the ${target[2]} card!`, choices, answer: `${target[0]}-${target[2]}` };
}

// A round of 10 for a game, fitting the child's class.
export function listenRounds(game: ListenGameId, g: Grade): ListenRound[] {
  const used = new Set<string>();
  const make = game === "hear" ? hearRound : game === "rhyme" ? rhymeRound : followRound;
  return Array.from({ length: LISTEN_ROUND }, () => make(g, used));
}
