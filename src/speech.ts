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

  // The recording from `from` seconds in (the mic can wait a long time before the child talks;
  // that silence isn't sent).
  async stop(from = 0): Promise<Blob> {
    const recorder = this.recorder;
    if (!recorder) throw new Error("not recording");
    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      recorder.stop();
    });
    const type = recorder.mimeType || "audio/webm";
    this.release();
    const blob = new Blob(this.chunks, { type });
    return toWav(blob, from).catch(() => blob);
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

async function toWav(blob: Blob, from = 0): Promise<Blob> {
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
  const pcm = (await offline.startRendering()).getChannelData(0).subarray(Math.max(0, Math.floor(from * RATE)));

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

// Tara speaks only with her ZONOS3-Mini voice. Each clip is fetched whole, then played through the
// page's Web Audio engine. Phones and Safari only let a page make sound that a tap started, so
// the first tap anywhere starts that engine; from then on Tara can talk whenever the app likes,
// such as right after an AI reply arrives. If Web Audio can't play a clip, one shared <audio>
// player (also unlocked by the first tap) plays it instead.
const player = typeof Audio !== "undefined" ? new Audio() : null;
let shared: AudioContext | undefined;
let unlocked = false;
let quiet = "";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function audioContext(): AudioContext | undefined {
  try {
    if (!shared || shared.state === "closed") shared = new AudioContext();
    if (shared.state !== "running") void shared.resume().catch(() => {});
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

// Every tap starts the Web Audio engine if it isn't running (browsers can pause it again), and
// the first plays a moment of silence on the player to unlock it too.
function unlock(): void {
  audioContext();
  if (!player || unlocked || !player.paused) return;
  player.src = silence();
  player.play().then(
    () => {
      unlocked = true;
    },
    // Cut short by Tara starting to talk: the tap still unlocked it.
    (e: unknown) => {
      if (e instanceof DOMException && e.name === "AbortError") unlocked = true;
    },
  );
}
if (typeof document !== "undefined") {
  for (const type of ["touchstart", "touchend", "mousedown", "pointerup", "click", "keydown"]) document.addEventListener(type, unlock, { capture: true, passive: true });
}

// iPhones mute Web Audio while the ring switch is on silent, unless an <audio> player is playing
// too; so the player loops silence while Tara talks.
function ringSwitch(on: boolean): void {
  if (!player || !unlocked) return;
  if (!on) {
    player.loop = false;
    player.pause();
    return;
  }
  player.src = silence();
  player.loop = true;
  player.play().catch(() => {});
}

// Each speak() is a new line; a newer line, or stopSpeaking(), ends the one before.
// Each new line (or run of lines) takes a new number; anything older that's still loading or
// playing sees the number moved on and stops.
let line = 0;
const loads = new Set<AbortController>();
let source: AudioBufferSourceNode | null = null;

export function stopSpeaking(): void {
  line++;
  for (const load of loads) load.abort();
  loads.clear();
  const node = source;
  source = null;
  try {
    node?.stop();
  } catch {
    // never started
  }
  player?.pause();
}

// Tells the Worker's logs why a line couldn't be played, so it can be fixed.
function report(why: unknown): void {
  try {
    navigator.sendBeacon?.("/api/voice-log", String(why instanceof Error ? `${why.name}: ${why.message}` : why).slice(0, 300));
  } catch {
    // only a report
  }
}

type Progress = ((fraction: number) => void) | undefined;

type Start = (() => void) | undefined;

// Plays a clip through Web Audio: true when it ends, false if it was stopped.
async function playWeb(clip: Blob, me: number, onProgress: Progress, onStart: Start): Promise<boolean> {
  const context = audioContext();
  if (!context) throw new Error("no Web Audio");
  if (context.state !== "running") await Promise.race([context.resume().catch(() => {}), wait(300)]);
  if (context.state !== "running") throw new Error(`Web Audio is ${context.state}`);
  const buffer = await context.decodeAudioData(await clip.arrayBuffer());
  if (me !== line) return false;
  return new Promise((done) => {
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(context.destination);
    source = node;
    ringSwitch(true);
    const began = context.currentTime;
    node.onended = () => {
      if (source === node) {
        source = null;
        ringSwitch(false);
      }
      const finished = me === line;
      if (finished) onProgress?.(1);
      done(finished);
    };
    node.start();
    onStart?.();
    if (onProgress) {
      const tick = () => {
        if (source !== node) return;
        onProgress(Math.min(1, (context.currentTime - began) / buffer.duration));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  });
}

// Plays a clip on the <audio> player: true when it ends, false if it was stopped.
function playPlayer(clip: Blob, me: number, onProgress: Progress, onStart: Start): Promise<boolean> {
  const audio = player;
  if (!audio) return Promise.reject(new Error("no audio player"));
  return new Promise((done, fail) => {
    const url = URL.createObjectURL(clip);
    const clear = () => {
      audio.onended = audio.onerror = audio.onpause = null;
      URL.revokeObjectURL(url);
    };
    audio.onended = () => {
      clear();
      onProgress?.(1);
      done(true);
    };
    audio.onerror = () => {
      clear();
      fail(new Error(`audio error ${audio.error?.code ?? ""}`));
    };
    audio.onpause = () => {
      if (me === line) return;
      clear();
      done(false);
    };
    audio.loop = false;
    audio.src = url;
    audio.play().then(
      () => {
        onStart?.();
        const tick = () => {
          if (me !== line || audio.paused) return;
          if (Number.isFinite(audio.duration) && audio.duration > 0) onProgress?.(Math.min(1, audio.currentTime / audio.duration));
          requestAnimationFrame(tick);
        };
        if (onProgress) requestAnimationFrame(tick);
      },
      (e) => {
        clear();
        fail(e);
      },
    );
  });
}

// Who's talking: Tara, or the family member in Talking with Parents (each has their own voice).
export type Speaker = "tara" | "mother" | "father" | "grandmother" | "grandfather";
// onStart: she has just started saying it (to show her words as she speaks, not before).
export type Line = { text: string; who?: Speaker; slow?: boolean; story?: boolean; once?: boolean; onProgress?: Progress; onStart?: () => void };
type Played = "done" | "stopped" | "failed";

// Lines fetched ahead of time with preload(), so Tara says them with no wait (the user found the
// maths sums sometimes came late, 2026-12-04). The newest few are kept.
const ready = new Map<string, Promise<Blob>>();
const READY_MAX = 40;

const fetchClip = (url: string, signal?: AbortSignal) => fetch(url, { signal }).then((res) => (res.ok ? res.blob() : Promise.reject(new Error(`speak answered ${res.status}`))));

// Starts loading a line Tara will say soon (the next sum, the next word), so it plays at once.
export function preload(text: string, { who, slow, story, once }: Omit<Line, "text" | "onProgress" | "onStart"> = {}): void {
  const url = api.speakUrl(text, { once, slow, story, who });
  if (ready.has(url)) return;
  const clip = fetchClip(url);
  clip.catch(() => ready.delete(url));
  ready.set(url, clip);
  if (ready.size > READY_MAX) ready.delete(ready.keys().next().value!);
}

// Fetches a line's clip whole (Safari won't play a stream of unknown length), giving up after 20s.
function load({ text, who, slow, story, once }: Line): Promise<Blob> {
  const url = api.speakUrl(text, { once, slow, story, who });
  const early = ready.get(url);
  if (early) return early.catch(() => fetchClip(url));
  const abort = new AbortController();
  loads.add(abort);
  const timer = setTimeout(() => abort.abort(), 20000);
  return fetchClip(url, abort.signal).finally(() => {
    clearTimeout(timer);
    loads.delete(abort);
  });
}

// Plays a loading clip: through Web Audio, or the <audio> player if that fails.
async function play(clip: Promise<Blob>, me: number, onProgress: Progress, onStart?: Start): Promise<Played> {
  const ended = (finished: boolean): Played => (finished ? "done" : me === line ? "failed" : "stopped");
  try {
    const blob = await clip;
    if (me !== line) return "stopped";
    try {
      return ended(await playWeb(blob, me, onProgress, onStart));
    } catch (e) {
      if (me !== line) return "stopped";
      report(`Web Audio failed, trying the player. ${e instanceof Error ? `${e.name}: ${e.message}` : e}`);
      return ended(await playPlayer(blob, me, onProgress, onStart));
    }
  } catch (e) {
    if (me !== line) return "stopped";
    report(e);
    return "failed";
  }
}

// Says a line in Tara's voice. Resolves when she stops: true if she said it all, false if she was
// stopped (or couldn't speak). `slow` reads it slowly, for practising words, and `story` a little
// slower than talking, for storybooks; `once` is for lines
// that won't come up again, so the Worker doesn't keep them. onProgress gets how far through the
// line she is (0 to 1), for highlighting words as she reads.
export function speak(text: string, { slow = false, story = false, once = false, onProgress, onStart }: Omit<Line, "text" | "who"> = {}): Promise<boolean> {
  stopSpeaking();
  return play(load({ text, slow, story, once }), line, onProgress, onStart).then((played) => played === "done");
}

// Says lines one after another, each in its speaker's voice, loading them all at once so there's
// no wait between them. Resolves true when it's the child's turn: every line was said, or one
// couldn't be (so a game never sits waiting for a voice that won't come); false if stopped.
export async function speakAll(lines: Line[]): Promise<boolean> {
  stopSpeaking();
  const me = line;
  const clips = lines.map(load);
  // A clip that's never played (they were stopped first) fails quietly.
  for (const clip of clips) clip.catch(() => {});
  for (const [i, { onProgress, onStart }] of lines.entries()) if ((await play(clips[i], me, onProgress, onStart)) === "stopped") return false;
  return true;
}
