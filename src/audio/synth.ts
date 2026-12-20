/** Small building blocks shared by the generated sounds (Web Audio API, design decision 7). */

/** Time constants an exponential fade takes to fall to about 2% (e^-4): close enough to silence. */
export const TIME_CONSTANTS_TO_SILENCE = 4;

/** Points in a distortion's shaping curve. */
const DISTORTION_CURVE_POINTS = 1024;

/** Lowest pitch a gliding tone may reach, Hz: a glide to zero is impossible. */
const LOWEST_GLIDE_HZ = 1;

/** `seconds` of white noise, in the range -1 to 1. */
export function whiteNoise(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.round(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A soft-clipping curve for a WaveShaper: higher amount is harsher. */
export function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(DISTORTION_CURVE_POINTS);
  for (let i = 0; i < DISTORTION_CURVE_POINTS; i++) {
    const x = (i * 2) / (DISTORTION_CURVE_POINTS - 1) - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

/** A random multiplier around 1, up to `share` either way (0.1 gives 0.9 to 1.1). */
export function vary(share: number): number {
  return 1 + (Math.random() * 2 - 1) * share;
}

/** A filter for a noise hit: what kind, where, Hz, and how narrow (Q). */
export interface HitFilter {
  type: BiquadFilterType;
  hz: number;
  q: number;
}

/**
 * A short hit of noise at time `at`: a snippet of `noise` (from a random place in it) through
 * `filter`, starting at `gain` and dying away to silence over `decaySeconds`, into `destination`.
 */
export function noiseHit(
  ctx: BaseAudioContext,
  noise: AudioBuffer,
  filter: HitFilter,
  gain: number,
  decaySeconds: number,
  at: number,
  destination: AudioNode,
) {
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const shape = ctx.createBiquadFilter();
  shape.type = filter.type;
  shape.frequency.value = filter.hz;
  shape.Q.value = filter.q;
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(gain, at);
  envelope.gain.setTargetAtTime(0, at, decaySeconds / TIME_CONSTANTS_TO_SILENCE);
  source.connect(shape).connect(envelope).connect(destination);
  source.start(at, Math.random() * noise.duration);
  source.stop(at + decaySeconds);
}

/**
 * A short thump at time `at`: a sine starting at `startHz` and falling to `endHz` as it dies away
 * over `decaySeconds`, from `gain`, into `destination`.
 */
export function toneHit(
  ctx: BaseAudioContext,
  startHz: number,
  endHz: number,
  gain: number,
  decaySeconds: number,
  at: number,
  destination: AudioNode,
) {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(Math.max(LOWEST_GLIDE_HZ, startHz), at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(LOWEST_GLIDE_HZ, endHz), at + decaySeconds);
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(gain, at);
  envelope.gain.setTargetAtTime(0, at, decaySeconds / TIME_CONSTANTS_TO_SILENCE);
  osc.connect(envelope).connect(destination);
  osc.start(at);
  osc.stop(at + decaySeconds);
}
