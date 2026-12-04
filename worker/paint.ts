// Storybook pictures: Gemini paints each page of a story (the GEMINI_API_KEY secret; the user asked
// for real pictures instead of emojis, made with Gemini, on 2026-12-04). Every page gets the same
// picture-book style and the story's cast, and pages after the first get page 1's painting to copy
// the characters from, so they look the same all through the book.
import { type Env } from "./http";

const API = "https://generativelanguage.googleapis.com/v1beta/models";
// Tested 2026-12-04: Nano Banana 2 Lite paints a page in 3 to 4 s (the others take 8 to 9 s), as a
// JPEG of about 1 MB, and keeps the characters the same when shown page 1. The others are backups.
const MODELS = ["gemini-3.1-flash-lite-image", "gemini-3.1-flash-image", "gemini-2.5-flash-image"];
const STYLE =
  "A page from a children's picture book: a soft, warm watercolour and gouache illustration with bright friendly colours, simple rounded shapes and kind faces, for children aged 4 to 10. Nothing scary. No words, letters or numbers anywhere in the picture.";

export type Painting = { bytes: Uint8Array; mime: string };

const base64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
export const imageType = (bytes: Uint8Array) => (bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : "image/jpeg");

// One page's painting: what the page shows, who the characters are, and page 1's picture to copy
// them from (none for page 1 itself). Each model is tried in turn until one paints it.
export async function paintPage(env: Env, { cast, scene, model }: { cast: string; scene: string; model?: Uint8Array | null }): Promise<Painting> {
  const prompt = [
    STYLE,
    cast && `The characters: ${cast}`,
    `This page: ${scene}`,
    model && "The picture given is page 1 of this book: draw the same characters, looking exactly the same, in the same painting style, but in this page's new scene.",
  ]
    .filter(Boolean)
    .join("\n");
  const parts: unknown[] = [{ text: prompt }];
  if (model) parts.push({ inlineData: { mimeType: imageType(model), data: base64(model) } });
  const body = JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "4:3" } } });
  let failed = "";
  for (const name of MODELS) {
    const res = await fetch(`${API}/${name}:generateContent`, { method: "POST", headers: { "x-goog-api-key": env.GEMINI_API_KEY ?? "", "Content-Type": "application/json" }, body });
    if (!res.ok) {
      failed = `${name} ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`;
      continue;
    }
    type Part = { inlineData?: { mimeType?: string; data?: string } };
    const out = (await res.json()) as { candidates?: { finishReason?: string; content?: { parts?: Part[] } }[] };
    const image = out.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
    if (!image?.data) {
      failed = `${name} sent no picture (${out.candidates?.[0]?.finishReason ?? "no answer"})`;
      continue;
    }
    const bytes = Uint8Array.from(atob(image.data), (c) => c.charCodeAt(0));
    return { bytes, mime: imageType(bytes) };
  }
  throw new Error(failed || "no picture");
}
