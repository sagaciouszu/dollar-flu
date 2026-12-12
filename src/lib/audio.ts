/**
 * SHD audio cues, synthesized with the Web Audio API: short, low, mechanical
 * tones with no sampled assets. Browsers allow audio only after a gesture,
 * so the first cue after a click is the earliest that can sound. Every cue is
 * under 200ms and nothing loops - this is an instrument, not a soundtrack.
 */
export type Cue = "step" | "transmission" | "warning" | "danger" | "issue" | "hold" | "verdict";

interface Tone {
  freq: number;
  start: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  /** Linear glide to this frequency over the tone. */
  slideTo?: number;
}

const CUES: Record<Cue, Tone[]> = {
  step: [{ freq: 880, start: 0, duration: 0.05, gain: 0.015, type: "square" }],
  transmission: [
    { freq: 1320, start: 0, duration: 0.05, gain: 0.014 },
    { freq: 1760, start: 0.07, duration: 0.06, gain: 0.011 },
  ],
  warning: [{ freq: 660, start: 0, duration: 0.14, gain: 0.02, type: "triangle" }],
  danger: [{ freq: 440, start: 0, duration: 0.22, gain: 0.024, type: "sawtooth", slideTo: 220 }],
  issue: [
    { freq: 990, start: 0, duration: 0.05, gain: 0.016 },
    { freq: 1480, start: 0.06, duration: 0.08, gain: 0.013 },
  ],
  hold: [{ freq: 220, start: 0, duration: 0.12, gain: 0.024, type: "triangle" }],
  verdict: [
    { freq: 330, start: 0, duration: 0.12, gain: 0.016 },
    { freq: 440, start: 0.13, duration: 0.12, gain: 0.016 },
    { freq: 660, start: 0.26, duration: 0.2, gain: 0.016 },
  ],
};

let context: AudioContext | null = null;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

export function isMuted(): boolean {
  return muted;
}

/** Every cue the interface can play, for the settings readout and tests. */
export function cueNames(): Cue[] {
  return Object.keys(CUES) as Cue[];
}

/** Play one cue; silent, and never throwing, without Web Audio or while muted. */
export function playCue(cue: Cue): void {
  if (muted || typeof window === "undefined") return;
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  context ??= new Ctor();
  const ctx = context;
  if (ctx.state === "suspended") void ctx.resume();
  const now = ctx.currentTime;
  for (const tone of CUES[cue]) {
    const at = now + tone.start;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = tone.type ?? "sine";
    osc.frequency.setValueAtTime(tone.freq, at);
    if (tone.slideTo !== undefined) {
      osc.frequency.linearRampToValueAtTime(tone.slideTo, at + tone.duration);
    }
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(tone.gain, at + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + tone.duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + tone.duration + 0.02);
  }
}
