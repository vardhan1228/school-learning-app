// Tara's voice through Zyphra Cloud's ZONOS3-Mini (the ZYPHRA_API_KEY secret; until it's set,
// ElevenLabs speaks instead: eleven.ts): a
// young Indian woman speaking English, as MP3. In Talking with Parents the family member the child
// picked speaks in a voice of their own. Her words, listening and feedback come from Groq
// (groq.ts). ZONOS3-Mini is open (github.com/Zyphra/ZONOS3-Mini); Zyphra runs it for $10 a
// million characters.
import { type Env } from "./http";

const API = "https://api.zyphracloud.com/api/v1/audio/speech";
const MODEL = "zyphra/ZONOS3-Mini";
// ZONOS3 speaking-rate buckets, in sounds a second: 0 is 0-8, 1 is 8-11, 2 is 11-14, 3 is 14-17.
// "Slow" is for a child listening closely to a word.
const SLOW_RATE = 1;
// Reading a storybook: 11-14 sounds a second, a little slower than talking (unverified until
// there's a Zyphra key).
const STORY_RATE = 2;
// Who can speak, and in which of Zyphra's voices. Only these can be asked for, so a request can't
// spend credits on any other voice. The Indian voices come with ZONOS3-Mini: they clone a Hindi or
// Telugu speaker, so their English has an Indian accent. The ZONOS_VOICE var swaps Tara for
// another voice (a voice id from cloud.zyphra.com, such as one cloned there).
const SPEAKERS = {
  tara: "ananya", // Hindi, female
  mother: "sravya", // Telugu, female
  father: "arjun", // Hindi, male
  grandmother: "sravya",
  grandfather: "chaitanya", // Telugu, male
};
export type Speaker = keyof typeof SPEAKERS;
export const isSpeaker = (who: unknown): who is Speaker => typeof who === "string" && Object.hasOwn(SPEAKERS, who);
// How fast a line is read: normal, slow (for practising words), or storytelling, a little slower
// than talking (the user asked for slower story reading on 2026-12-04).
export type Pace = "" | "slow" | "story";
const rateOf = (pace: Pace) => (pace === "slow" ? SLOW_RATE : pace === "story" ? STORY_RATE : undefined);

const voiceOf = (env: Env, who: Speaker): string => (who === "tara" && env.ZONOS_VOICE) || SPEAKERS[who];

// What makes a clip sound the way it does, for the D1 voice cache's key: a change here makes
// new clips instead of replaying old ones.
export const voiceKey = (env: Env, pace: Pace, who: Speaker = "tara"): string => `${MODEL}|${voiceOf(env, who)}|${rateOf(pace) ?? ""}`;

// The speaker (Tara unless said) saying the text, as an MP3 stream.
export async function zonosStream(env: Env, text: string, pace: Pace = "", who: Speaker = "tara"): Promise<ReadableStream<Uint8Array>> {
  // When Zyphra is busy (the free tier makes 5 lines a minute), wait as long as it says (or a
  // moment) and ask again.
  for (let tries = 1; ; tries++) {
    const res = await fetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.ZYPHRA_API_KEY ?? ""}`, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        model: MODEL,
        input: text,
        voice: voiceOf(env, who),
        response_format: "mp3",
        // "codes" copies the voice's own clip closely (its accent too); "embedding" is looser.
        clone_mode: "codes",
        ...(rateOf(pace) ? { speaking_rate_bucket: rateOf(pace) } : {}),
      }),
    });
    if (res.status === 429 && tries < 5) {
      await res.body?.cancel();
      const wait = Number(res.headers.get("retry-after"));
      await new Promise((r) => setTimeout(r, Number.isFinite(wait) && wait <= 8 ? wait * 1000 + 200 : 700 * tries));
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`Zyphra ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    return res.body;
  }
}
