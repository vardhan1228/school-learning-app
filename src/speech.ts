// The microphone and Tara's voice. Recordings are turned into small 16 kHz mono WAV files
// before upload (every browser records a different format; WAV works everywhere).
import { api } from "./api";

export class Recorder {
  private stream?: MediaStream;
  private recorder?: MediaRecorder;
  private chunks: Blob[] = [];
  private context?: AudioContext;
  private analyser?: AnalyserNode;
  private samples = new Float32Array(1024);

  static supported(): boolean {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  }

  async start(): Promise<void> {
    // The sound meter's AudioContext is made before the first await, while the tap still counts
    // as a user gesture. Made later, iPhones and iPads leave it paused, the meter reads silence,
    // and the mic never notices the child has finished.
    try {
      this.context = new AudioContext();
      void this.context.resume();
    } catch {
      this.context = undefined;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      this.release();
      throw e;
    }
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = (e) => {
      if (e.data.size) this.chunks.push(e.data);
    };
    this.recorder.start();
    try {
      if (this.context) {
        this.analyser = this.context.createAnalyser();
        this.analyser.fftSize = 1024;
        this.context.createMediaStreamSource(this.stream).connect(this.analyser);
      }
    } catch {
      // The level meter is a nice-to-have; recording works without it.
    }
  }

  // How loud the child is right now, 0 to 1.
  level(): number {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const s of this.samples) sum += s * s;
    return Math.min(1, Math.sqrt(sum / this.samples.length) * 6);
  }

  async stop(): Promise<Blob> {
    const recorder = this.recorder;
    if (!recorder) throw new Error("not recording");
    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      recorder.stop();
    });
    const type = recorder.mimeType || "audio/webm";
    this.release();
    const blob = new Blob(this.chunks, { type });
    return toWav(blob).catch(() => blob);
  }

  cancel(): void {
    try {
      this.recorder?.stop();
    } catch {
      // already stopped
    }
    this.release();
  }

  private release(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.context?.close().catch(() => {});
    this.stream = undefined;
    this.context = undefined;
    this.analyser = undefined;
  }
}

const RATE = 16000;

async function toWav(blob: Blob): Promise<Blob> {
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await blob.arrayBuffer());
  } finally {
    context.close().catch(() => {});
  }
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * RATE)), RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const pcm = (await offline.startRendering()).getChannelData(0);

  const view = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  ascii(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([view], { type: "audio/wav" });
}

// ---- Tara's voice ---------------------------------------------------------------------------

let playing: HTMLAudioElement | null = null;

export function stopSpeaking(): void {
  playing?.pause();
  playing = null;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

// Tara is a woman with a smooth, warm voice. The browser's voices, best first: the natural-sounding
// female ones on Edge and Windows (Indian English first), Apple's, Google's; never a male voice.
const FEMALE_VOICES = [
  "neerja",
  "tara",
  "aria",
  "jenny",
  "ava",
  "emma",
  "sonia",
  "libby",
  "natasha",
  "heera",
  "veena",
  "isha",
  "samantha",
  "allison",
  "susan",
  "karen",
  "moira",
  "tessa",
  "serena",
  "fiona",
  "kate",
  "victoria",
  "zoe",
  "zira",
  "flo",
  "shelley",
  "sandy",
  "google uk english female",
  "google us english",
  "female",
];
// Male voices, and Apple's joke voices (bells, bubbles…), are never Tara.
const NOT_TARA = /\b(bad news|good news|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|kathy)\b/i;
const MALE_VOICES = /\b(male|aman|rishi|prabhat|ravi|hemant|daniel|alex|fred|tom|aaron|arthur|gordon|oliver|david|mark|guy|ryan|george|james|thomas|eddy|reed|rocko|grandpa|ralph|junior|albert|bruce)\b/i;

function score(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase();
  if (NOT_TARA.test(name) || (MALE_VOICES.test(name) && !/female/.test(name))) return -1;
  const rank = FEMALE_VOICES.findIndex((f) => name.includes(f));
  return (rank >= 0 ? 200 - rank * 5 : 0) + (/natural|online|neural|enhanced|premium/.test(name) ? 60 : 0) + (v.lang === "en-IN" ? 15 : 0) + (v.localService ? 0 : 5);
}

let chosen: SpeechSynthesisVoice | null = null;
function taraVoice(): SpeechSynthesisVoice | null {
  if (chosen) return chosen;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en") && score(v) >= 0);
  chosen = voices.sort((a, b) => score(b) - score(a))[0] ?? null;
  return chosen;
}
// Voices arrive a moment after the page loads in some browsers.
if (typeof speechSynthesis !== "undefined") {
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.("voiceschanged", () => {
    chosen = null;
  });
}

// The browser's own voice, for when the Worker can't speak (offline, or the day's AI is used up).
function browserSpeak(text: string, slow: boolean, onProgress?: (fraction: number) => void): Promise<void> {
  if (typeof speechSynthesis === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = taraVoice();
    u.lang = u.voice?.lang ?? "en-IN";
    // A touch higher and unhurried, so even a plain voice sounds gentle.
    u.pitch = 1.1;
    u.rate = slow ? 0.65 : 0.92;
    u.onboundary = (e) => onProgress?.(e.charIndex / text.length);
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

// Says a line in Tara's voice; resolves when she has finished. `once` is for lines that won't
// come up again, so the Worker streams their audio and doesn't keep it. onProgress gets how far
// through the line she is (0 to 1), for highlighting words as she reads.
export function speak(text: string, { slow = false, once = false, onProgress }: { slow?: boolean; once?: boolean; onProgress?: (fraction: number) => void } = {}): Promise<void> {
  stopSpeaking();
  return new Promise((resolve) => {
    const audio = new Audio(api.speakUrl(text, once));
    playing = audio;
    audio.playbackRate = slow ? 0.7 : 1;
    let fellBack = false;
    const fallback = () => {
      if (fellBack || playing !== audio) return resolve();
      fellBack = true;
      browserSpeak(text, slow, onProgress).then(resolve);
    };
    if (onProgress) {
      // A streamed line's real length isn't known (it reads as endless or hours long), so guess
      // from the words.
      const guess = text.split(/\s+/).length * 0.42;
      const tick = () => {
        if (playing !== audio || audio.ended) return;
        onProgress(Math.min(1, audio.currentTime / (Number.isFinite(audio.duration) && audio.duration < 600 ? audio.duration : guess)));
        requestAnimationFrame(tick);
      };
      audio.onplaying = () => requestAnimationFrame(tick);
    }
    audio.onended = () => {
      onProgress?.(1);
      resolve();
    };
    audio.onerror = fallback;
    audio.onpause = () => {
      if (playing !== audio) resolve();
    };
    audio.play().catch(fallback);
  });
}
