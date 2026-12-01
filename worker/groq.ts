// All of Tara's AI, through Groq (the GROQ_API_KEY secret): her words (chat, games, stories,
// feedback), what she sees in a drawing, what she hears the child say, and her voice. Groq can't
// make pictures, so the Picture Puzzle draws its own and storybook pages show their emoji.
import { type Env } from "./http";

const API = "https://api.groq.com/openai/v1";
// Thinks a little before answering ("low"), and Groq runs it fast.
const TEXT_MODEL = "openai/gpt-oss-120b";
// Looks at pictures (a child's drawing).
const VISION_MODEL = "qwen/qwen3.8-27b";
const HEAR_MODEL = "whisper-large-v3-turbo";
export const TTS_MODEL = "canopylabs/orpheus-v1-english";
// Hannah: a warm, gentle female voice.
export const TTS_VOICE = "hannah";
// The voice model only takes short pieces of text, so longer lines are said in parts.
const TTS_PIECE = 190;

// A failed call, with Groq's HTTP status: 429 is the rate or daily limit; 400 from the voice means
// its terms haven't been accepted in the Groq console yet.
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

// What the child said in a recording (Whisper).
export async function hear(env: Env, audio: Uint8Array, mimeType: string): Promise<string> {
  const form = new FormData();
  const ext = /webm/.test(mimeType) ? "webm" : /ogg/.test(mimeType) ? "ogg" : /mp4|m4a|aac/.test(mimeType) ? "m4a" : "wav";
  form.append("file", new File([audio], `speech.${ext}`, { type: mimeType }));
  form.append("model", HEAR_MODEL);
  form.append("language", "en");
  form.append("response_format", "json");
  form.append("temperature", "0");
  const out = (await (await post(env, "audio/transcriptions", form, false)).json()) as { text?: string };
  return (out.text ?? "").trim();
}

// Splits a line into pieces the voice model takes, at sentence ends where it can, then commas,
// then spaces.
function pieces(text: string): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > TTS_PIECE) {
    const head = rest.slice(0, TTS_PIECE);
    const cut = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
    const at = cut > 40 ? cut + 1 : head.lastIndexOf(", ") > 40 ? head.lastIndexOf(", ") + 1 : head.lastIndexOf(" ") > 0 ? head.lastIndexOf(" ") : TTS_PIECE;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) out.push(rest);
  return out;
}

type Sound = { rate: number; channels: number; bits: number; pcm: Uint8Array };

// The sound inside a WAV file: its format and the samples.
function readWav(bytes: Uint8Array): Sound {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const id = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  const sound: Sound = { rate: 24000, channels: 1, bits: 16, pcm: new Uint8Array() };
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = v.getUint32(at + 4, true);
    if (id(at) === "fmt ") {
      sound.channels = v.getUint16(at + 10, true);
      sound.rate = v.getUint32(at + 12, true);
      sound.bits = v.getUint16(at + 22, true);
    } else if (id(at) === "data") {
      sound.pcm = bytes.subarray(at + 8, Math.min(bytes.length, at + 8 + size));
      break;
    }
    at += 8 + size + (size % 2);
  }
  return sound;
}

async function say(env: Env, text: string): Promise<Sound> {
  const res = await post(env, "audio/speech", JSON.stringify({ model: TTS_MODEL, voice: TTS_VOICE, input: text, response_format: "wav" }));
  return readWav(new Uint8Array(await res.arrayBuffer()));
}

// Tara saying the text as a WAV stream: every piece is asked for at once, and each is sent as soon
// as it (and the ones before it) are ready, so she starts talking once the first piece is made.
// The whole length isn't known yet, so the header claims the longest possible clip and the
// browser plays until the stream ends.
export async function voiceStream(env: Env, text: string): Promise<ReadableStream<Uint8Array>> {
  const clips = pieces(text).map((p) => say(env, p));
  clips.forEach((c) => c.catch(() => undefined));
  // If even the first piece fails, the caller hears about it (and the browser speaks instead).
  const first = await clips[0];
  let next = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (next >= clips.length) return controller.close();
      try {
        const clip = await clips[next];
        if (next === 0) controller.enqueue(wavHeader(first, 0xffffffff - 44));
        controller.enqueue(clip.pcm);
        next++;
      } catch (e) {
        console.error("voice piece", e);
        controller.close();
      }
    },
  });
}

// A streamed clip, once it has all arrived, with its real length written into the header.
export function finishWav(bytes: Uint8Array): Uint8Array {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  v.setUint32(4, bytes.length - 8, true);
  v.setUint32(40, bytes.length - 44, true);
  return bytes;
}

// The 44-byte header of a PCM WAV file.
function wavHeader({ rate, channels, bits }: Sound, size: number): Uint8Array {
  const out = new Uint8Array(44);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, Math.min(0xffffffff, 36 + size), true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, channels, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, (rate * channels * bits) / 8, true);
  v.setUint16(32, (channels * bits) / 8, true);
  v.setUint16(34, bits, true);
  text(36, "data");
  v.setUint32(40, size, true);
  return out;
}
