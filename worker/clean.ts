// Bad words Tara must never say or show (the user asked for this on 2026-12-04): swearing, rude
// names and slurs in English and in the languages children here speak, in English letters and in
// their own scripts. groq.ts checks every AI answer with badWord(), and voice.ts won't say a line
// that has one. Short words only count as whole words, so "class", "hello", "Sussex" and "the
// cock crows" (a rooster, in Indian schoolbooks) are fine.

// Whole words (with their usual endings): letters can be doubled ("fuuuck"), and a vowel can be
// hidden with * or a look-alike ("f*ck", "sh1t", "b!tch").
const WORDS = [
  // English
  "fuck", "fucks", "fucked", "fucker", "fuckers", "fucking", "fuckin", "motherfucker", "fck", "fk", "wtf", "stfu", "shit", "shits", "shitty", "bullshit",
  "bitch", "bitches", "bastard", "bastards", "ass", "asshole", "assholes", "arse", "arsehole", "dick", "dickhead", "cunt", "whore", "slut", "crap",
  "damn", "dammit", "goddamn", "hell", "bloody", "piss", "pissed", "boobs", "tits", "penis", "vagina", "sex", "sexy", "porn", "nude", "nudes", "horny", "screw you",
  "stupid", "idiot", "idiots", "dumb", "moron", "loser", "shut up", "hate you", "kill yourself", "kys",
  "nigger", "nigga", "niggas", "retard", "retarded", "fag", "faggot", "paki",
  // Hindi and Urdu
  "chutiya", "chutiye", "chutia", "chootiya", "madarchod", "maderchod", "madarchodd", "behenchod", "bhenchod", "benchod", "bhencho", "bhosdi", "bhosdike",
  "bhosadi", "bhosadike", "bsdk", "gandu", "gaandu", "gaand", "lund", "lauda", "lavda", "lawda", "lodu", "randi", "harami", "haraami", "kamina", "kamine",
  "kutiya", "saala", "jhatu", "jhaatu", "bakchod", "bakchodi",
  // Telugu, Tamil, Kannada, Malayalam, Bengali
  "lanja", "lanjakoduku", "dengu", "dengey", "pooku", "puku", "modda", "pundai", "punda", "thevidiya", "thevdiya", "ommala", "koothi", "bolimaga",
  "soolemaga", "sulemaga", "myre", "myru", "poorimone", "thayoli", "thaayoli", "bokachoda", "khanki",
];
// In their own scripts (no word edges there, so any match counts).
const SCRIPT = ["चूतिया", "चुतिया", "मादरचोद", "भेनचोद", "बहनचोद", "भोसड़ी", "भोसडी", "गांडू", "गाँडू", "रंडी", "हरामी", "कमीना", "लौड़ा", "लंड", "లంజ", "దెంగు", "పూకు", "మొడ్డ", "தேவிடியா", "புண்டை"];

const LOOK_ALIKE: Record<string, string> = { a: "a@4*", e: "e3*", i: "i1!*", o: "o0*", u: "u*", s: "s$5" };
const loose = (word: string) =>
  [...word].map((c) => (c === " " ? "\\s+" : `[${LOOK_ALIKE[c] ?? c}]+`)).join("[._-]?");
const PATTERN = new RegExp(`(?<![\\p{L}\\p{N}])(?:${WORDS.map(loose).join("|")})(?![\\p{L}\\p{N}])`, "iu");

// The first bad word in the text, or null when it's clean.
export function badWord(text: string): string | null {
  const s = text.normalize("NFKC");
  const hit = PATTERN.exec(s);
  if (hit) return hit[0];
  return SCRIPT.find((w) => s.includes(w)) ?? null;
}
