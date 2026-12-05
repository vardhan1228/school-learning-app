// Tara's voice through Groq (the GROQ_API_KEY secret, the same key as all her AI): Canopy Labs'
// Orpheus text-to-speech, canopylabs/orpheus-v1-english, at POST /openai/v1/audio/speech. The user
// asked for Groq only, without ElevenLabs (2026-12-05); it speaks whenever neither ZYPHRA_API_KEY
// nor ELEVENLABS_API_KEYS is set.
//
// Orpheus takes at most 200 characters a request and answers with a WAV file, so a longer line is
// cut at sentence (then word) breaks, every piece is asked for at once, and the pieces' sound is
// joined into one WAV. It takes vocal directions in square brackets ("[cheerful]"), which set the
// tone for Tara, the family voices in Talking with Parents, and a calmer storytelling pace.
import type { Env } from "./http";
import type { Pace, Speaker } from "./zonos";

const API = "https://api.groq.com/openai/v1/audio/speech";
const MODEL = "canopylabs/orpheus-v1-english";
const MAX_CHARS = 200;

// Orpheus's English voices: autumn, diana, hannah (female); austin, daniel, troy (male).
const VOICES: Record<Speaker, string> = {
  tara: "hannah",
  mother: "diana",
  father: "daniel",
  grandmother: "autumn",
  grandfather: "troy",
};

const direction = (pace: Pace, who: Speaker): string =>
  pace === "story" ? "[gentle]" : pace === "slow" ? "[slow]" : who === "tara" ? "[cheerful]" : "[warm]";

// What makes a clip sound the way it does, for the D1 voice cache's key.
export const groqVoiceKey = (pace: Pace, who: Speaker = "tara"): string => `${MODEL}|${VOICES[who]}|${direction(pace, who)}`;

// The text in pieces of at most `max` characters (leaving room for the direction), cut after a
// sentence where possible, else between words.
export function pieces(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text.replace(/\s+/g, " ").trim();
  while (rest.length > max) {
    const head = rest.slice(0, max + 1);
    let cut = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
    if (cut > max * 0.4) cut += 1;
    else {
      cut = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "));
      if (cut > max * 0.4) cut += 1;
      else cut = head.lastIndexOf(" ") > 0 ? head.lastIndexOf(" ") : max;
    }
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

class GroqVoiceError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function onePiece(env: Env, text: string, voice: string): Promise<Uint8Array> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, voice, input: text, response_format: "wav" }),
    });
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
    // Busy for a moment: wait as long as Groq says (or a little) and ask again, twice at most.
    if (res.status === 429 && attempt < 2) {
      const wait = Math.min(6, Number(res.headers.get("retry-after")) || 1.5);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    throw new GroqVoiceError(res.status, `groq speech ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}

// A WAV file's format chunk and its sound, so several can be joined into one file.
function readWav(wav: Uint8Array): { fmt: Uint8Array; data: Uint8Array } {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const tag = (at: number) => String.fromCharCode(...wav.subarray(at, at + 4));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("Groq speech: not a WAV file");
  let fmt: Uint8Array | null = null;
  let data: Uint8Array | null = null;
  for (let at = 12; at + 8 <= wav.length; ) {
    const id = tag(at);
    let size = view.getUint32(at + 4, true);
    // Streamed WAVs can say 0 or 0xFFFFFFFF for the data size: it's everything to the end.
    if (id === "data" && (size === 0 || size === 0xffffffff || at + 8 + size > wav.length)) size = wav.length - at - 8;
    const body = wav.subarray(at + 8, at + 8 + size);
    if (id === "fmt ") fmt = body;
    if (id === "data") data = body;
    at += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("Groq speech: WAV without sound");
  return { fmt, data };
}

function joinWavs(wavs: Uint8Array[]): Uint8Array {
  if (wavs.length === 1) return wavs[0];
  const parts = wavs.map(readWav);
  const fmt = parts[0].fmt;
  const size = parts.reduce((n, p) => n + p.data.length, 0);
  const out = new Uint8Array(12 + 8 + fmt.length + 8 + size);
  const view = new DataView(out.buffer);
  const put = (at: number, s: string) => out.set(new TextEncoder().encode(s), at);
  put(0, "RIFF");
  view.setUint32(4, out.length - 8, true);
  put(8, "WAVE");
  put(12, "fmt ");
  view.setUint32(16, fmt.length, true);
  out.set(fmt, 20);
  let at = 20 + fmt.length;
  put(at, "data");
  view.setUint32(at + 4, size, true);
  at += 8;
  for (const p of parts) {
    out.set(p.data, at);
    at += p.data.length;
  }
  return out;
}

// The speaker (Tara unless said) saying the text, as one WAV file.
export async function groqSpeak(env: Env, text: string, pace: Pace, who: Speaker = "tara"): Promise<Uint8Array> {
  if (!env.GROQ_API_KEY) throw new GroqVoiceError(503, "GROQ_API_KEY isn't set");
  const tone = direction(pace, who);
  const wavs = await Promise.all(pieces(text, MAX_CHARS - tone.length - 1).map((p) => onePiece(env, `${tone} ${p}`, VOICES[who])));
  return joinWavs(wavs);
}
