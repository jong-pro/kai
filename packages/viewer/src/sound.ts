/**
 * Table sounds, as in Tenhou (reviewer.md, "Sound"): a clack for a draw and a firmer one for a discard, made here
 * with Web Audio, and a voice for calls (VOICEVOX:九州そら clips in assets/voice). They play only when stepping
 * forward one step at a time; the ⚙ menu turns them off or sets the volume.
 */
import type { Step } from "@kai/engine";
import { prefs } from "./i18n.ts";

const CLIPS = import.meta.glob("../../../assets/voice/*.m4a", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const clipUrl = (name: string) => CLIPS[`../../../assets/voice/${name}.m4a`];

export type Voice = "riichi" | "chii" | "pon" | "kan" | "kita" | "ron" | "tsumo";
const VOICE: Record<string, Voice> = { Riichi: "riichi", OpenRiichi: "riichi", Chi: "chii", Pon: "pon", Kan: "kan", Kita: "kita", Ron: "ron", Tsumo: "tsumo" };

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof AudioContext === "undefined") return null;
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  out!.gain.value = prefs.volume;
  return { ctx, out: out! };
}

// Browsers start audio only after a click, tap or key (a wheel doesn't count), so the first one anywhere on the page
// unlocks it; from then on stepping by wheel plays too, as in Tenhou's viewer.
if (typeof addEventListener !== "undefined") {
  const unlock = () => {
    if (!prefs.sound) return;
    audio();
    for (const t of ["pointerdown", "keydown", "touchend"]) removeEventListener(t, unlock, true);
  };
  for (const t of ["pointerdown", "keydown", "touchend"]) addEventListener(t, unlock, true);
}

let noise: AudioBuffer | null = null;
function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise) return noise;
  noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.2), c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

const jitter = (x: number, by = 0.05) => x * (1 + (Math.random() * 2 - 1) * by);

/**
 * One contact: a burst of noise through a filter, dying away fast. Tiles are dense resin, so a clack is all short
 * broadband bursts with no ringing tones (pure tones made them sound like glass bottles).
 */
function burst(c: AudioContext, dest: AudioNode, t: number, type: BiquadFilterType, freq: number, q: number, decay: number, gain: number) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = jitter(freq, 0.08);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(jitter(gain, 0.1), t + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + jitter(decay, 0.1));
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random() * 0.15, decay + 0.03);
}

/** Taking a tile from the wall: a light, dry tick, and a softer one as it meets the hand. */
export function drawSound(): void {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + 0.005;
  burst(a.ctx, a.out, t, "highpass", 4500, 0.7, 0.008, 0.25);
  burst(a.ctx, a.out, t, "bandpass", 2800, 1, 0.016, 0.35);
  const t2 = t + jitter(0.028, 0.25);
  burst(a.ctx, a.out, t2, "bandpass", 3400, 1.2, 0.01, 0.15);
}

/** Putting a tile in the pond: a sharp click, the tile's body and a short knock on the table, then it settles. */
export function discardSound(): void {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + 0.005;
  burst(a.ctx, a.out, t, "highpass", 3500, 0.7, 0.012, 0.45);
  burst(a.ctx, a.out, t, "bandpass", 1700, 1.2, 0.024, 0.8);
  burst(a.ctx, a.out, t, "lowpass", 380, 0.7, 0.035, 0.6);
  burst(a.ctx, a.out, t + jitter(0.016, 0.3), "bandpass", 2400, 1, 0.01, 0.2);
}

const clips = new Map<Voice, Promise<AudioBuffer | null>>();
function clip(c: AudioContext, v: Voice): Promise<AudioBuffer | null> {
  let p = clips.get(v);
  if (!p) {
    const url = clipUrl(v);
    p = url
      ? fetch(url)
          .then((r) => r.arrayBuffer())
          .then((b) => c.decodeAudioData(b))
          .catch(() => null)
      : Promise.resolve(null);
    clips.set(v, p);
  }
  return p;
}

export function say(v: Voice): void {
  const a = audio();
  if (!a) return;
  void clip(a.ctx, v).then((b) => {
    if (!b) return;
    const src = a.ctx.createBufferSource();
    src.buffer = b;
    src.connect(a.out);
    src.start();
  });
}

/** The sound for arriving at a step by stepping forward. */
export function playStep(step: Step): void {
  if (!prefs.sound) return;
  const v = step.callout ? VOICE[step.callout] : undefined;
  if (v) say(v);
  else if (step.kind === "draw") drawSound();
  else if (step.kind === "discard" || step.kind === "riichi" || step.kind === "kita") discardSound(); // a flower has no voice
}
