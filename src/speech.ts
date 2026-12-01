// The microphone and Tara's voice. Recordings are turned into small 16 kHz mono WAV files
// before upload (every browser records a different format; WAV works everywhere).
import { api } from "./api";

export class Recorder {
  private stream?: MediaStream;
  private recorder?: MediaRecorder;
  private chunks: Blob[] = [];
  private context?: AudioContext;
  private source?: MediaStreamAudioSourceNode;
  private analyser?: AnalyserNode;
  private samples = new Float32Array(1024);

  static supported(): boolean {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  }

  async start(): Promise<void> {
    // The sound meter uses the page's shared AudioContext, started by the first tap (see unlock).
    // One made later, outside a tap, stays paused on iPhones and iPads: the meter would read
    // silence and the mic would never notice the child has finished.
    this.context = audioContext();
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
        this.source = this.context.createMediaStreamSource(this.stream);
        this.source.connect(this.analyser);
      }
    } catch {
      // The level meter is a nice-to-have; recording works without it.
    }
  }

  // Whether the meter can really hear: without it, level() always reads silence.
  get metered(): boolean {
    return !!this.analyser && this.context?.state === "running";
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
    this.source?.disconnect();
    this.stream = undefined;
    this.context = undefined;
    this.source = undefined;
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

// ---- Sound on phones ------------------------------------------------------------------------

// Phones only let a page make sound that a tap started. So the first tap anywhere starts one
// shared AudioContext (for the mic's meter) and plays a moment of silence on Tara's one player;
// from then on she can talk, and the mic can listen, whenever the app likes, such as right after
// an AI reply arrives. A new player for each line would be blocked again.
const player = typeof Audio !== "undefined" ? new Audio() : null;
let shared: AudioContext | undefined;
let unlocked = false;
let quiet = "";

function audioContext(): AudioContext | undefined {
  try {
    if (!shared || shared.state === "closed") shared = new AudioContext();
    if (shared.state === "suspended") void shared.resume();
    return shared;
  } catch {
    return undefined;
  }
}

// A tenth of a second of silence, as a WAV file.
function silence(): string {
  if (!quiet) {
    const v = new DataView(new ArrayBuffer(44 + 800));
    const ascii = (at: number, t: string) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    ascii(0, "RIFF");
    v.setUint32(4, 36 + 800, true);
    ascii(8, "WAVEfmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true);
    v.setUint32(28, 8000, true);
    v.setUint16(32, 1, true);
    v.setUint16(34, 8, true);
    ascii(36, "data");
    v.setUint32(40, 800, true);
    new Uint8Array(v.buffer, 44).fill(128);
    quiet = URL.createObjectURL(new Blob([v], { type: "audio/wav" }));
  }
  return quiet;
}

function unlock(): void {
  audioContext();
  if (!player || unlocked) return;
  // Already talking: the player works.
  if (!player.paused) {
    unlocked = true;
    return;
  }
  player.src = silence();
  player.play().then(
    () => {
      unlocked = true;
    },
    () => {},
  );
}
if (typeof document !== "undefined") {
  for (const type of ["pointerup", "touchend", "keydown"]) document.addEventListener(type, unlock, { capture: true, passive: true });
}

// ---- Tara's voice ---------------------------------------------------------------------------

// Each speak() is a new line; a newer line, or stopSpeaking(), ends the one before.
let line = 0;
let endLine: ((finished: boolean) => void) | null = null;
let loading: AbortController | null = null;

export function stopSpeaking(): void {
  line++;
  loading?.abort();
  loading = null;
  player?.pause();
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  endLine?.(false);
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

// Says a line in Tara's voice. Resolves when she stops: true if she said it all, false if she was
// stopped. `once` is for lines that won't come up again, so the Worker doesn't keep their audio.
// onProgress gets how far through the line she is (0 to 1), for highlighting words as she reads.
// The whole clip is fetched before it plays, so every browser knows its length (Safari won't
// play a stream of unknown length, and gives no error either).
export function speak(text: string, { slow = false, once = false, onProgress }: { slow?: boolean; once?: boolean; onProgress?: (fraction: number) => void } = {}): Promise<boolean> {
  stopSpeaking();
  const me = line;
  return new Promise((resolve) => {
    let settled = false;
    let clip = "";
    const finish = (finished: boolean) => {
      if (settled) return;
      settled = true;
      if (endLine === finish) endLine = null;
      if (player) player.onended = player.onerror = player.onplaying = null;
      if (clip) URL.revokeObjectURL(clip);
      resolve(finished);
    };
    endLine = finish;
    // The browser's own voice, when Tara's can't be fetched or played.
    const fallback = () => {
      if (settled || me !== line) return finish(false);
      if (player) player.onended = player.onerror = player.onplaying = null;
      void browserSpeak(text, slow, onProgress).then(() => finish(me === line));
    };
    if (!player) return fallback();

    const abort = new AbortController();
    loading = abort;
    const timer = setTimeout(() => abort.abort(), 20000);
    fetch(api.speakUrl(text, once), { signal: abort.signal })
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(`speak ${res.status}`))))
      .then((blob) => {
        if (settled || me !== line) return finish(false);
        if (!blob.size) throw new Error("no sound");
        clip = URL.createObjectURL(blob);
        player.onended = () => {
          onProgress?.(1);
          finish(true);
        };
        player.onerror = fallback;
        let ticking = false;
        player.onplaying = () => {
          if (!onProgress || ticking) return;
          ticking = true;
          const tick = () => {
            if (settled) return;
            if (Number.isFinite(player.duration) && player.duration > 0) onProgress(Math.min(1, player.currentTime / player.duration));
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        };
        player.src = clip;
        player.defaultPlaybackRate = player.playbackRate = slow ? 0.7 : 1;
        return player.play();
      })
      .catch(fallback)
      .finally(() => {
        clearTimeout(timer);
        if (loading === abort) loading = null;
      });
  });
}
