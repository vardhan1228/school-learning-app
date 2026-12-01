// Tara's voice through ElevenLabs (the ELEVENLABS_API_KEY secret), her only voice: a cheerful
// young female voice with an Indian accent, as MP3. In Talking with Parents the family member the
// child picked speaks in a voice of their own. Her words, listening and feedback come from Groq
// (groq.ts).
import { type Env } from "./http";

const API = "https://api.elevenlabs.io/v1";
// v3 takes directions in square brackets that it acts out without saying them. The free plan
// can't use the library's Indian voices, so the premade voices speak with an Indian accent instead
// (the user chose this). It takes a few seconds a line and costs a credit a character.
const MODEL = "eleven_v3";
const SLOW = "[speaking slowly and clearly]";
// Who can speak, and how. Only these can be asked for, so a request can't spend credits on any
// other voice. Tara is Laura: young, bright and full of fun (the user picked her by ear); the
// ELEVENLABS_VOICE_ID var swaps her for another voice.
const SPEAKERS = {
  tara: { voice: "FGY2WhTYpPnrIDTdsKH5", style: "[Indian accent][cheerful]" },
  mother: { voice: "EXAVITQu4vr4xnSDxMaL", style: "[Indian accent][warm, loving mother]" }, // Sarah
  father: { voice: "nPczCjzI2devNBz1zQrb", style: "[Indian accent][kind, calm father]" }, // Brian
  grandmother: { voice: "XrExE9yKIg1WjnnlVkGX", style: "[Indian accent][gentle old grandmother]" }, // Matilda
  grandfather: { voice: "pqHfZKP75CvOlQylNhV4", style: "[Indian accent][warm old grandfather]" }, // Bill
};
export type Speaker = keyof typeof SPEAKERS;
export const isSpeaker = (who: unknown): who is Speaker => typeof who === "string" && Object.hasOwn(SPEAKERS, who);

const voiceOf = (env: Env, who: Speaker): string => (who === "tara" && env.ELEVENLABS_VOICE_ID) || SPEAKERS[who].voice;
const styleOf = (who: Speaker, slow: boolean): string => `${SPEAKERS[who].style}${slow ? SLOW : ""}`;

// What makes a clip sound the way it does, for the D1 voice cache's key: a change here makes
// new clips instead of replaying old ones.
export const voiceKey = (env: Env, slow: boolean, who: Speaker = "tara"): string => `${MODEL}|${voiceOf(env, who)}|${styleOf(who, slow)}`;

// The speaker (Tara unless said) saying the text, as an MP3 stream. `slow` reads it slowly, for a
// child listening closely to a word.
export async function elevenStream(env: Env, text: string, slow = false, who: Speaker = "tara"): Promise<ReadableStream<Uint8Array>> {
  // The free plan makes two lines at a time (a line the app stopped waiting for still counts until
  // it's made), so when it's busy, wait a moment and ask again.
  for (let tries = 1; ; tries++) {
    const res = await fetch(`${API}/text-to-speech/${encodeURIComponent(voiceOf(env, who))}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": env.ELEVENLABS_API_KEY ?? "", "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text: `${styleOf(who, slow)} ${text}`,
        model_id: MODEL,
        // v3 takes 0 (most expressive), 0.5 (natural) or 1 (steadiest).
        voice_settings: { stability: 0.5 },
      }),
    });
    if (res.status === 429 && tries < 5) {
      await res.body?.cancel();
      await new Promise((r) => setTimeout(r, 700 * tries));
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`ElevenLabs ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    return res.body;
  }
}
