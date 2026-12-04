// Tara's voice through ElevenLabs (the ELEVENLABS_API_KEYS secret) until the ZYPHRA_API_KEY secret
// is set, then ZONOS3-Mini takes over (zonos.ts) and this file can go. A cheerful
// young female voice with an Indian accent, as MP3. In Talking with Parents the family member the
// child picked speaks in a voice of their own. Her words, listening and feedback come from Groq
// (groq.ts).
import { type Env } from "./http";
import type { Pace } from "./zonos";

const API = "https://api.elevenlabs.io/v1";
// v3 takes directions in square brackets that it acts out without saying them. The free plan
// can't use the library's Indian voices, so the premade voices speak with an Indian accent instead
// (the user chose this). It takes a few seconds a line and costs a credit a character.
const MODEL = "eleven_v3";
const SLOW = "[speaking slowly and clearly]";
const STORY = "[storytelling, reading a picture book to a small child, a little slowly]";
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
const styleOf = (who: Speaker, pace: Pace): string => `${SPEAKERS[who].style}${pace === "slow" ? SLOW : pace === "story" ? STORY : ""}`;

// What makes a clip sound the way it does, for the D1 voice cache's key: a change here makes
// new clips instead of replaying old ones.
export const voiceKey = (env: Env, pace: Pace, who: Speaker = "tara"): string => `${MODEL}|${voiceOf(env, who)}|${styleOf(who, pace)}`;

// Every key in the ELEVENLABS_API_KEYS secret (one per line or comma-separated). Each has its own
// monthly characters and its own two-at-a-time limit.
const keysOf = (env: Env): string[] => [...new Set((env.ELEVENLABS_API_KEYS ?? "").split(/[\s,]+/).filter(Boolean))];
// A key that's out of characters (or refused) is left alone for an hour by this copy of the Worker.
const REST_MS = 60 * 60 * 1000;
const resting = new Map<string, number>();

// The speaker (Tara unless said) saying the text, as an MP3 stream. `slow` reads it slowly, for a
// child listening closely to a word.
export async function elevenStream(env: Env, text: string, pace: Pace = "", who: Speaker = "tara"): Promise<ReadableStream<Uint8Array>> {
  const keys = keysOf(env);
  // The line goes to the first key that isn't used up. A busy key (the free plan makes two lines at
  // a time, and a line the app stopped waiting for still counts until it's made) hands it to the
  // next; when they're all busy, wait a moment and ask again.
  for (let round = 1; ; round++) {
    const now = Date.now();
    const ready = keys.filter((k) => (resting.get(k) ?? 0) <= now);
    if (!ready.length) throw new Error(keys.length ? "every ElevenLabs key is used up for now" : "no ElevenLabs key");
    let busy = false;
    let failed = "";
    for (const key of ready) {
      const res = await fetch(`${API}/text-to-speech/${encodeURIComponent(voiceOf(env, who))}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({
          text: `${styleOf(who, pace)} ${text}`,
          model_id: MODEL,
          // v3 takes 0 (most expressive), 0.5 (natural) or 1 (steadiest).
          voice_settings: { stability: 0.5 },
        }),
      });
      if (res.ok && res.body) return res.body;
      const why = await res.text().catch(() => "");
      failed = `ElevenLabs ${res.status} (key ${keys.indexOf(key) + 1} of ${keys.length}): ${why.slice(0, 200)}`;
      if (/quota_exceeded/.test(why) || [401, 402, 403].includes(res.status)) {
        console.warn("voice key resting", failed);
        resting.set(key, now + REST_MS);
      } else if (res.status === 429) busy = true;
      else throw new Error(failed);
    }
    if (!busy || round >= 5) throw new Error(failed);
    await new Promise((r) => setTimeout(r, 700 * round));
  }
}
