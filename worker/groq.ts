// All of Tara's thinking, through Groq (the GROQ_API_KEY secret): her words (chat, games,
// stories, feedback), what she sees in a drawing and what she hears the child say. Her voice is
// ZONOS3-Mini (zonos.ts). Groq can't make pictures, so the Picture Puzzle draws its own and storybook pages show their emoji.
import { badWord } from "./clean";
import { type Env } from "./http";

const API = "https://api.groq.com/openai/v1";
// Thinks a little before answering ("low"), and Groq runs it fast.
const TEXT_MODEL = "openai/gpt-oss-120b";
// Groq's free plan gives each model 8,000 tokens a minute and 1,000 requests a day, and one chat
// turn is about 1,500 tokens. When the main model is used up, this smaller one, with an allowance
// of its own, answers instead.
const BACKUP_MODEL = "openai/gpt-oss-20b";
// How long Tara waits, at most, for a minute's allowance to come back before she gives up.
const MAX_WAIT_S = 6;
// Looks at pictures (a child's drawing).
const VISION_MODEL = "qwen/qwen3.8-27b";
// The full model, not turbo: turbo "hears" words in silence and is sure of them, so they can't
// be told apart from a child talking.
const HEAR_MODEL = "whisper-large-v3";
// What Whisper tends to "hear" in silence or noise. Kept only when it's quite sure a child said it.
const PHANTOM = new Set(["thank you", "thanks", "thank you for watching", "thanks for watching", "you", "bye", "so", "uh", "um"]);
// English that came out in letters a child here doesn't say.
const FOREIGN = /[^\p{ASCII}‘’“”–—…]/u;
// The languages children here speak besides English. Whisper names others (Tagalog, Norwegian,
// Welsh) for quiet or short English and for noise: "I am feeling sleepy, Tara." came back as
// Tagalog, and a fan's hum as "Thank you for watching." in Norwegian, so those count as English
// and go through the same checks for made-up words.
const HOME_LANGUAGES = new Set(["hindi", "telugu", "tamil", "kannada", "malayalam", "bengali", "marathi", "gujarati", "punjabi", "urdu", "nepali", "assamese", "sanskrit", "sindhi"]);
// The language a recogniser named, as one Tara knows: another language counts as English.
export const homeLanguage = (named: string): string => (HOME_LANGUAGES.has(named) ? named : "english");

// A failed call, with Groq's HTTP status: 429 is the rate or daily limit, and `retryAfter` says
// how many seconds until that model can be asked again.
export class GroqError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly retryAfter = Infinity,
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
    const wait = Number(res.headers.get("retry-after"));
    throw new GroqError(res.status, `groq ${path} ${res.status}: ${out.error?.message ?? res.statusText}`, Number.isFinite(wait) ? wait : Infinity);
  }
  return res;
}

const limited = (e: unknown): e is GroqError => e instanceof GroqError && e.status === 429;

// Asks each model in turn until one isn't at its limit. If they all are, waits for the one that
// comes back first (when that's soon) and asks it once more.
async function firstFree(models: string[], ask: (model: string) => Promise<Response>): Promise<Response> {
  let soonest: { model: string; error: GroqError } | undefined;
  for (const model of models) {
    try {
      return await ask(model);
    } catch (e) {
      if (!limited(e)) throw e;
      console.warn("groq limit", model, e.retryAfter);
      if (!soonest || e.retryAfter < soonest.error.retryAfter) soonest = { model, error: e };
    }
  }
  if (!soonest || soonest.error.retryAfter > MAX_WAIT_S) throw soonest?.error;
  await new Promise((r) => setTimeout(r, soonest.error.retryAfter * 1000 + 250));
  return ask(soonest.model);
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
// with the last message (and the vision model answers). `think` gives the text model more thought,
// for a harder question.
// Every answer reaches a child, so every one is told this, and checked for bad words (clean.ts).
const KIND_WORDS = `
Never use a bad, rude or swear word in any language, not even when the child says one or asks for one, and never repeat, spell, translate or explain one.`;
const REDO = `
Your last answer had a word that is not okay for young children. Answer again using only kind, clean words.`;

// When an answer still has a bad word after being asked again: it's never shown or said.
export class UnsafeAnswer extends Error {
  constructor() {
    super("The AI's answer had a bad word, twice.");
  }
}

export async function chat(env: Env, input: { system: string; turns: Turn[]; temperature?: number; maxTokens?: number; schema?: object; picture?: Picture; think?: boolean }): Promise<string> {
  const text = await ask(env, { ...input, system: input.system + KIND_WORDS });
  const bad = badWord(text);
  if (!bad) return text;
  console.warn("bad word in an AI answer, asking again:", bad);
  const again = await ask(env, { ...input, system: input.system + KIND_WORDS + REDO });
  if (!badWord(again)) return again;
  throw new UnsafeAnswer();
}

async function ask(
  env: Env,
  { system, turns, temperature = 0.7, maxTokens = 200, schema, picture, think = false }: { system: string; turns: Turn[]; temperature?: number; maxTokens?: number; schema?: object; picture?: Picture; think?: boolean },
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
    ? { messages, temperature, max_completion_tokens: maxTokens + 600, reasoning_format: "hidden", ...(schema ? { response_format: { type: "json_object" } } : {}) }
    : {
        messages,
        temperature,
        // Its thinking counts towards the limit, so there's room for it on top of the reply.
        max_completion_tokens: maxTokens + (think ? 2000 : 600),
        reasoning_effort: think ? "medium" : "low",
        include_reasoning: false,
        ...(schema ? { response_format: { type: "json_schema", json_schema: { name: "answer", schema: strict(schema as Schema), strict: true } } } : {}),
      };
  const models = picture ? [VISION_MODEL] : [TEXT_MODEL, BACKUP_MODEL];
  const res = await firstFree(models, (model) => post(env, "chat/completions", JSON.stringify({ model, ...body })));
  const out = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return (out.choices?.[0]?.message?.content ?? "").trim();
}

export type Heard = { text: string; language: string };
// What the child said in a recording (Whisper), and in which language: it listens for any
// language, so Tara can tell a child who isn't speaking English to speak English. Keeps only what
// it's sure it heard, not silence or noise it filled in with words; "" if nothing. `auto`: the mic
// opened by itself, where a lone "Thank you." is far more likely noise than a child.
export async function hear(env: Env, audio: Uint8Array, mimeType: string, auto = false): Promise<Heard> {
  const ext = /webm/.test(mimeType) ? "webm" : /ogg/.test(mimeType) ? "ogg" : /mp4|m4a|aac/.test(mimeType) ? "m4a" : "wav";
  // A form is used up once sent, so each try makes its own.
  const form = (model: string) => {
    const f = new FormData();
    f.append("file", new File([audio], `speech.${ext}`, { type: mimeType }));
    f.append("model", model);
    f.append("response_format", "verbose_json");
    f.append("temperature", "0");
    return f;
  };
  type Segment = { text: string; avg_logprob: number; no_speech_prob: number };
  const res = await firstFree([HEAR_MODEL], (model) => post(env, "audio/transcriptions", form(model), false));
  const out = (await res.json()) as { text?: string; language?: string; segments?: Segment[] };
  const named = (out.language ?? "english").toLowerCase();
  const language = homeLanguage(named);
  const english = language === "english";
  const segments = out.segments ?? (out.text ? [{ text: out.text, avg_logprob: 0, no_speech_prob: 0 }] : []);
  const kept = segments.filter((s) => s.no_speech_prob < 0.5 && s.avg_logprob > -1 && !(english && FOREIGN.test(s.text)));
  const text = kept.map((s) => s.text.trim()).join(" ").trim();
  const sure = kept.every((s) => s.no_speech_prob < 0.1 && s.avg_logprob > -0.5);
  // Only punctuation (noise) is nothing too.
  const plain = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return { text: !plain || (english && PHANTOM.has(plain) && (auto || !sure)) ? "" : text, language };
}
