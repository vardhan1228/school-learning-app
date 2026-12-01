// Tara's voice through ElevenLabs (the ELEVENLABS_API_KEY secret), her only voice: a cheerful
// young female voice with an Indian accent, as MP3. Her words, listening and feedback come from
// Groq (groq.ts).
import { type Env } from "./http";

const API = "https://api.elevenlabs.io/v1";
// Laura: young, bright and full of fun (the user picked her by ear). Set the ELEVENLABS_VOICE_ID
// var to use another voice.
const DEFAULT_VOICE = "FGY2WhTYpPnrIDTdsKH5";
// v3 takes directions in square brackets that it acts out without saying them. The free plan
// can't use the library's Indian voices, so Laura speaks with an Indian accent instead (the user
// chose this). It takes a few seconds a line and costs a credit a character.
const MODEL = "eleven_v3";
const STYLE = "[Indian accent][cheerful]";
const SLOW = "[speaking slowly and clearly]";

const elevenVoice = (env: Env): string => env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE;

// What makes a clip sound the way it does, for the D1 voice cache's key: a change here makes
// new clips instead of replaying old ones.
export const voiceKey = (env: Env, slow: boolean): string => `${MODEL}|${elevenVoice(env)}|${STYLE}${slow ? SLOW : ""}`;

// Tara saying the text, as an MP3 stream. `slow` reads it slowly, for a child listening closely
// to a word.
export async function elevenStream(env: Env, text: string, slow = false): Promise<ReadableStream<Uint8Array>> {
  const res = await fetch(`${API}/text-to-speech/${encodeURIComponent(elevenVoice(env))}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": env.ELEVENLABS_API_KEY ?? "", "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text: `${STYLE}${slow ? SLOW : ""} ${text}`,
      model_id: MODEL,
      // v3 takes 0 (most expressive), 0.5 (natural) or 1 (steadiest).
      voice_settings: { stability: 0.5 },
    }),
  });
  if (!res.ok || !res.body) throw new Error(`ElevenLabs ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  return res.body;
}
