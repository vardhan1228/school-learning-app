// Hearing the child with Gemini (the GEMINI_API_KEY secret; the user asked for the Google Gemini
// API on 2026-12-04, after Whisper turned room noise into answers like "Thank you." and missed
// children's words). It first decides whether anyone is speaking at all, so noise never becomes
// an answer, and is told what Tara just said only as context. Tested 2026-12-04 on speech, room
// noise, loud hiss and silence, each with a hint: 3.5 Flash-Lite got all of them right in 1 to
// 1.5 s; 3.1 Flash-Lite wrote the hint for pure silence, and 2.5 Flash-Lite made up "yes it can
// fly" from room noise. voice.ts falls back to Whisper (groq.ts) if Gemini can't answer.
import { homeLanguage, type Heard } from "./groq";
import { base64, parseJson, str, type Env } from "./http";

const API = "https://generativelanguage.googleapis.com/v1beta/models";
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];

// What the child said in a recording, and in which language ("" if nobody spoke). `context` is
// what Tara just said, or the answer the screen is waiting for.
export async function geminiHear(env: Env, audio: Uint8Array, mimeType: string, context: string): Promise<Heard> {
  const prompt = `You are the ears of Vins Spark, an English learning app for young children in India (3 to 10 years old). Listen to the recording.
Step 1: Is a person clearly speaking words in it? Silence, hiss, static, noise, breathing, tapping, a fan, music, or a TV or people far away are NOT speech. If you are not sure, it is not speech. Never guess words you can't actually hear.
Step 2: Only if a person is speaking, write down the words they said, keeping their grammar and word order. Children here have an Indian accent and are still learning to say words.${
    context
      ? `
For context only (never write these words unless you really hear them): the app had just said "${context}"`
      : ""
  }
"language" is the language they spoke, in lowercase English ("english", "hindi", "telugu", ...).
Answer with JSON only: {"speech": false, "text": "", "language": ""} or {"speech": true, "text": "...", "language": "english"}`;
  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType, data: base64(audio) } }] }],
    generationConfig: { temperature: 0, responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "minimal" } },
  });
  let failed = "";
  for (const model of MODELS) {
    const res = await fetch(`${API}/${model}:generateContent`, { method: "POST", headers: { "x-goog-api-key": env.GEMINI_API_KEY ?? "", "Content-Type": "application/json" }, body });
    if (!res.ok) {
      failed = `${model} ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`;
      continue;
    }
    const out = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const raw = out.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const heard = parseJson<{ speech?: unknown; text?: unknown; language?: unknown }>(raw.match(/\{[\s\S]*\}/)?.[0], {});
    if (typeof heard.speech !== "boolean") {
      failed = `${model} answered ${raw.slice(0, 100)}`;
      continue;
    }
    const text = heard.speech ? str(heard.text, 400) : "";
    return { text: /[\p{L}\p{N}]/u.test(text) ? text : "", language: homeLanguage(str(heard.language, 30).toLowerCase()) };
  }
  throw new Error(failed || "Gemini didn't answer");
}
