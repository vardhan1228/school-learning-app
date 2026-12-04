// Tara's backup voice: Google's Gemini text-to-speech (the GEMINI_API_KEY secret). It only speaks
// when her main voice (ElevenLabs, or ZONOS3-Mini once its key is set) can't make a line: out of
// credits, busy or down (the user asked for this on 2026-12-03). Gemini sends raw 24 kHz PCM,
// which is wrapped here as a WAV file (or, from newer models, a WAV file already).
import { type Env } from "./http";
import type { Pace, Speaker } from "./zonos";

const API = "https://generativelanguage.googleapis.com/v1beta/models";
// Tested 2026-12-03: gemini-3.8-flash-tts and -lite read the "Say this as ..." direction aloud
// and refuse a system instruction, so they can't be told how to sound; this one acts it out.
const MODEL = "gemini-2.5-flash-preview-tts";
// Gemini's own voices, and how each one should sound: Gemini follows the direction in the prompt.
const SPEAKERS: Record<Speaker, { voice: string; style: string }> = {
  tara: { voice: "Leda", style: "a cheerful young Indian woman, a kind English teacher talking to a small child, with a soft Indian English accent" },
  mother: { voice: "Sulafat", style: "a warm, loving Indian mother, with an Indian English accent" },
  father: { voice: "Iapetus", style: "a kind, calm Indian father, with an Indian English accent" },
  grandmother: { voice: "Vindemiatrix", style: "a gentle old Indian grandmother, with an Indian English accent" },
  grandfather: { voice: "Algenib", style: "a warm old Indian grandfather, with an Indian English accent" },
};

// What makes a clip sound the way it does, for the D1 voice cache's key.
export const geminiKey = (pace: Pace, who: Speaker = "tara"): string => `${MODEL}|${SPEAKERS[who].voice}|${SPEAKERS[who].style}|${pace}`;

// 16-bit mono PCM as a WAV file.
function wav(pcm: Uint8Array, rate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.length);
  const view = new DataView(out.buffer);
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, "RIFF");
  view.setUint32(4, 36 + pcm.length, true);
  ascii(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

// The speaker (Tara unless said) saying the text, as a WAV file. Gemini now and then sends no audio
// (finish reason OTHER) for some mixes of words and direction ("Beta, please wash your hands" as
// "a warm, loving Indian mother"), so it's asked once more with a plain direction.
export async function geminiSpeak(env: Env, text: string, speed: Pace = "", who: Speaker = "tara"): Promise<Uint8Array> {
  const { voice, style } = SPEAKERS[who];
  const pace = speed === "slow" ? ", slowly and clearly" : speed === "story" ? ", a little slowly, like reading a picture book to a small child" : "";
  let failed = "";
  for (const say of [`Say this as ${style}${pace}: ${text}`, `Say warmly${pace}: ${text}`]) {
    const res = await fetch(`${API}/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": env.GEMINI_API_KEY ?? "", "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: say }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      }),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    type Part = { inlineData?: { mimeType?: string; data?: string } };
    const out = (await res.json()) as { candidates?: { finishReason?: string; content?: { parts?: Part[] } }[] };
    const audio = out.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
    if (!audio?.data) {
      failed = `Gemini sent no audio (${out.candidates?.[0]?.finishReason ?? "no answer"})`;
      continue;
    }
    const sound = Uint8Array.from(atob(audio.data), (c) => c.charCodeAt(0));
    if (String.fromCharCode(...sound.subarray(0, 4)) === "RIFF") return sound;
    return wav(sound, Number(/rate=(\d+)/.exec(audio.mimeType ?? "")?.[1]) || 24000);
  }
  throw new Error(failed);
}
