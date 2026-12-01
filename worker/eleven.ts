// Tara's voice through ElevenLabs (the ELEVENLABS_API_KEY secret), her only voice: a warm, bright
// voice for young children, streamed as MP3. Her words, listening and feedback come from Groq
// (groq.ts).
import { type Env } from "./http";

const API = "https://api.elevenlabs.io/v1";
// Laura: young, bright and full of fun (the user picked her from seven voices). Set the
// ELEVENLABS_VOICE_ID var to use another voice.
const DEFAULT_VOICE = "FGY2WhTYpPnrIDTdsKH5";
// Flash is the fastest model (she starts talking in a moment) and uses half the credits.
export const ELEVEN_MODEL = "eleven_flash_v2_5";

export const elevenVoice = (env: Env): string => env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE;

// Tara saying the text, as an MP3 stream. `slow` reads it at the slowest speed, for a child
// listening closely to a word.
export async function elevenStream(env: Env, text: string, slow = false): Promise<ReadableStream<Uint8Array>> {
  const res = await fetch(`${API}/text-to-speech/${encodeURIComponent(elevenVoice(env))}/stream?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": env.ELEVENLABS_API_KEY ?? "", "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text,
      model_id: ELEVEN_MODEL,
      language_code: "en",
      // Steady and clear, a little slower than normal for children learning English.
      voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true, speed: slow ? 0.7 : 0.92 },
    }),
  });
  if (!res.ok || !res.body) throw new Error(`ElevenLabs ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  return res.body;
}
