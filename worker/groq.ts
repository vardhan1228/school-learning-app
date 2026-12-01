// All of Tara's thinking, through Groq (the GROQ_API_KEY secret): her words (chat, games,
// stories, feedback), what she sees in a drawing and what she hears the child say. Her voice is
// ElevenLabs (eleven.ts). Groq can't make pictures, so the Picture Puzzle draws its own and storybook pages show their emoji.
import { type Env } from "./http";

const API = "https://api.groq.com/openai/v1";
// Thinks a little before answering ("low"), and Groq runs it fast.
const TEXT_MODEL = "openai/gpt-oss-120b";
// Looks at pictures (a child's drawing).
const VISION_MODEL = "qwen/qwen3.8-27b";
// The full model, not turbo: turbo "hears" words in silence and is sure of them, so they can't
// be told apart from a child talking.
const HEAR_MODEL = "whisper-large-v3";
// What Whisper tends to "hear" in silence or noise. Kept only when it's quite sure a child said it.
const PHANTOM = new Set(["thank you", "thanks", "thank you for watching", "thanks for watching", "you", "bye", "so", "uh", "um"]);
// Speech it turned into another language, or into letters a child here doesn't say.
const FOREIGN = /[^\p{ASCII}‘’“”–—…]/u;

// A failed call, with Groq's HTTP status: 429 is the rate or daily limit.
export class GroqError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function post(env: Env, path: string, body: BodyInit, json = true): Promise<Response> {
  const res = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, ...(json ? { "content-type": "application/json" } : {}) },
    body,
  });
  if (!res.ok) {
    const out = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new GroqError(res.status, `groq ${path} ${res.status}: ${out.error?.message ?? res.statusText}`);
  }
  return res;
}

export type Turn = { role: "user" | "assistant"; content: string };
export type Picture = { mimeType: string; data: string };

// Strict JSON mode wants every object closed and every field required.
type Schema = { type?: string; properties?: Record<string, Schema>; items?: Schema; [key: string]: unknown };
const strict = (s: Schema): Schema =>
  s.type === "object" && s.properties
    ? { ...s, additionalProperties: false, required: Object.keys(s.properties), properties: Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, strict(v)])) }
    : s.type === "array" && s.items
      ? { ...s, items: strict(s.items) }
      : s;

// Tara's reply in words. With a schema, the reply is JSON in that shape. A picture, if given, goes
// with the last message (and the vision model answers).
export async function chat(
  env: Env,
  { system, turns, temperature = 0.7, maxTokens = 200, schema, picture }: { system: string; turns: Turn[]; temperature?: number; maxTokens?: number; schema?: object; picture?: Picture },
): Promise<string> {
  const messages: unknown[] = [{ role: "system", content: system }, ...turns.map((t) => ({ role: t.role, content: t.content }))];
  if (picture) {
    const last = turns.at(-1)?.content ?? "";
    messages[messages.length - 1] = {
      role: "user",
      content: [
        { type: "text", text: last },
        { type: "image_url", image_url: { url: `data:${picture.mimeType};base64,${picture.data}` } },
      ],
    };
  }
  const body = picture
    ? { model: VISION_MODEL, messages, temperature, max_completion_tokens: maxTokens + 600, reasoning_format: "hidden", ...(schema ? { response_format: { type: "json_object" } } : {}) }
    : {
        model: TEXT_MODEL,
        messages,
        temperature,
        // Its thinking counts towards the limit, so there's room for it on top of the reply.
        max_completion_tokens: maxTokens + 600,
        reasoning_effort: "low",
        include_reasoning: false,
        ...(schema ? { response_format: { type: "json_schema", json_schema: { name: "answer", schema: strict(schema as Schema), strict: true } } } : {}),
      };
  const out = (await (await post(env, "chat/completions", JSON.stringify(body))).json()) as { choices?: { message?: { content?: string } }[] };
  return (out.choices?.[0]?.message?.content ?? "").trim();
}

// What the child said in a recording (Whisper), keeping only what it's sure it heard: not silence
// or noise it filled in with words, and not speech it turned into another language. "" if nothing.
export async function hear(env: Env, audio: Uint8Array, mimeType: string): Promise<string> {
  const form = new FormData();
  const ext = /webm/.test(mimeType) ? "webm" : /ogg/.test(mimeType) ? "ogg" : /mp4|m4a|aac/.test(mimeType) ? "m4a" : "wav";
  form.append("file", new File([audio], `speech.${ext}`, { type: mimeType }));
  form.append("model", HEAR_MODEL);
  form.append("language", "en");
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");
  type Segment = { text: string; avg_logprob: number; no_speech_prob: number };
  const out = (await (await post(env, "audio/transcriptions", form, false)).json()) as { text?: string; segments?: Segment[] };
  const segments = out.segments ?? (out.text ? [{ text: out.text, avg_logprob: 0, no_speech_prob: 0 }] : []);
  const kept = segments.filter((s) => s.no_speech_prob < 0.5 && s.avg_logprob > -1 && !FOREIGN.test(s.text));
  const text = kept.map((s) => s.text.trim()).join(" ").trim();
  const sure = kept.every((s) => s.no_speech_prob < 0.1 && s.avg_logprob > -0.5);
  // Only punctuation (noise) is nothing too.
  const plain = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return !plain || (PHANTOM.has(plain) && !sure) ? "" : text;
}
