// The app's 3D pictures (public/pics/), made with Gemini 3 Pro Image in one glossy style on 2026-12-04
// (the user asked for pictures instead of emojis on the lesson path and the Learn page): about
// 10 KB each, 256 px, background cut out.
import type { Kind } from "./types";

export const PICS = {
  quiz: "/pics/quiz.webp",
  listen: "/pics/listen.webp",
  words: "/pics/words.webp",
  repeat: "/pics/repeat.webp",
  roleplay: "/pics/roleplay.webp",
  speak: "/pics/speak.webp",
  present: "/pics/present.webp",
  checklist: "/pics/checklist.webp",
  trophy: "/pics/trophy.webp",
  graduate: "/pics/graduate.webp",
  book: "/pics/book.webp",
  maths: "/pics/maths.webp",
  draw: "/pics/draw.webp",
  stories: "/pics/stories.webp",
  typing: "/pics/typing.webp",
  dice: "/pics/dice.webp",
  star: "/pics/star.webp",
  flame: "/pics/flame.webp",
  rocket: "/pics/rocket.webp",
  magnifier: "/pics/magnifier.webp",
  hatch: "/pics/hatch.webp",
  chick: "/pics/chick.webp",
  eagle: "/pics/eagle.webp",
  family: "/pics/unit-2.webp",
  clock: "/pics/clock.webp",
} satisfies Record<Kind | string, string>;
export type Pic = keyof typeof PICS;

const UNIT_PICS: Record<number, string> = { 1: "/pics/unit-1.webp", 2: "/pics/unit-2.webp" };
export const unitPicture = (unitNo: number): string | undefined => UNIT_PICS[unitNo];
