// Little sounds for right and wrong answers and finishing, made with Web Audio (no files).
let context: AudioContext | null = null;

function tone(frequency: number, start: number, duration: number, type: OscillatorType = "sine", volume = 0.12) {
  context ??= new AudioContext();
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  const t = context.currentTime + start;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(context.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

// A party popper's bang: a short burst of noise that dies away.
function burst(start: number, duration = 0.25, volume = 0.3) {
  context ??= new AudioContext();
  const length = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const source = context.createBufferSource();
  const gain = context.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain).connect(context.destination);
  source.start(context.currentTime + start);
}

const safely = (play: () => void) => () => {
  try {
    play();
  } catch {
    // Sound is decoration; never let it break a lesson.
  }
};

export const sounds = {
  right: safely(() => {
    tone(660, 0, 0.18);
    tone(990, 0.09, 0.25);
  }),
  wrong: safely(() => tone(220, 0, 0.3, "triangle", 0.1)),
  finish: safely(() => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35))),
  // Two party poppers, then the finishing tune.
  party: safely(() => {
    burst(0);
    burst(0.16);
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.32 + i * 0.1, 0.4));
  }),
};
