import { CREATURE_CONFIG } from '../config/creature';

type TapSettings = {
  gain: number;
  bandHz: number;
  bandQ: number;
  decaySeconds: number;
  pitchVariation: number;
};

/** Time constants an exponential fade takes to fall to about 2% (e^-4): close enough to silence. */
export const TIME_CONSTANTS_TO_SILENCE = 4;

/** Points in the distortion's shaping curve. */
const DISTORTION_CURVE_POINTS = 1024;

/**
 * The creature's sounds, generated with the Web Audio API (design decision 7). Tapping: a dry
 * tap with every step it takes, and now and then a burst of fingertip clicks, heard only while
 * it is hunting the player; louder the closer it is, and muffled while walls are in the way.
 * And a long, distorted, low groan the moment it spots the player.
 *
 * It plays through the audio context it is given (the room hum's), so pausing that pauses this.
 */
export class CreatureSounds {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;
  /** Loudness for distance and walls; every tap goes through it. */
  private level: GainNode | undefined;
  /** Low-pass filter that muffles the taps behind walls. */
  private muffle: BiquadFilterNode | undefined;
  /** The creature's step count at its last footstep. */
  private lastStep = 0;
  private untilClicks = this.clickGap();
  /** When the last groan started, audio-context seconds. */
  private lastGroanAt = -Infinity;
  private distortionCurve: Float32Array<ArrayBuffer> | undefined;

  /** Connect to `context` the first time it is available. */
  attach(context: AudioContext) {
    if (this.context) return;
    const { sound } = CREATURE_CONFIG;
    this.context = context;

    this.noise = context.createBuffer(
      1,
      Math.round(context.sampleRate * sound.noiseSeconds),
      context.sampleRate,
    );
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.level = context.createGain();
    this.level.gain.value = 0;
    this.muffle = context.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = sound.clearCutoffHz;
    this.level.connect(this.muffle).connect(context.destination);
  }

  /** Start counting steps afresh, for a new round. */
  reset(metresWalked: number) {
    this.lastStep = this.stepOf(metresWalked);
    this.untilClicks = this.clickGap();
    if (this.context && this.level) this.level.gain.setValueAtTime(0, this.context.currentTime);
  }

  /**
   * Advance by dt seconds. distanceMetres is the straight-line distance to the creature,
   * clearView whether nothing stands between it and the player, and metresWalked how far it has
   * walked in all (a tap plays each time that passes another step). hunting says whether it is
   * chasing the player or following their trail: it taps only then.
   */
  update(
    dt: number,
    distanceMetres: number,
    clearView: boolean,
    metresWalked: number,
    hunting: boolean,
  ) {
    const ctx = this.context;
    if (!ctx || !this.level || !this.muffle) return;
    const { sound } = CREATURE_CONFIG;
    const now = ctx.currentTime;

    const left = Math.max(0, 1 - distanceMetres / sound.hearingRangeMetres);
    const loudness =
      sound.volume * left ** sound.falloffPower * (clearView ? 1 : sound.muffledShare);
    this.level.gain.setTargetAtTime(loudness, now, sound.smoothingSeconds);
    this.muffle.frequency.setTargetAtTime(
      clearView ? sound.clearCutoffHz : sound.muffledCutoffHz,
      now,
      sound.smoothingSeconds,
    );
    // Out of hearing, or not hunting: keep counting, but play nothing.
    const audible = left > 0 && hunting;

    // A footstep as each new step starts, when the creature's legs snap into place.
    const step = this.stepOf(metresWalked);
    if (step !== this.lastStep) {
      this.lastStep = step;
      if (audible) this.tap(ctx, sound.footstep, now);
    }

    this.untilClicks -= dt;
    if (this.untilClicks <= 0) {
      this.untilClicks = this.clickGap();
      if (audible) this.clickBurst(ctx, now);
    }
  }

  /** The groan, as it spots the player distanceMetres away (unless it groaned very recently). */
  groan(distanceMetres: number) {
    const ctx = this.context;
    if (!ctx || !this.noise) return;
    const { sound } = CREATURE_CONFIG;
    const groan = sound.groan;
    const now = ctx.currentTime;
    if (now - this.lastGroanAt < groan.cooldownSeconds) return;
    const left = Math.max(0, 1 - distanceMetres / sound.hearingRangeMetres);
    if (left <= 0) return;
    this.lastGroanAt = now;
    const end = now + groan.durationSeconds;

    // Swell up, hold, fade away.
    const loudness = groan.volume * left ** sound.falloffPower;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(loudness, now + groan.attackSeconds);
    out.gain.setValueAtTime(loudness, end - groan.releaseSeconds);
    out.gain.linearRampToValueAtTime(0, end);
    out.connect(ctx.destination);

    // Voices and breath -> vowel filters -> distortion -> tone filter -> out.
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = groan.toneCutoffHz;
    tone.connect(out);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.distortionCurve ??= makeDistortionCurve(groan.distortion);
    shaper.oversample = '4x';
    shaper.connect(tone);
    const voices = ctx.createGain();
    voices.gain.value = 1 / groan.voiceDetuneCents.length;
    for (const formant of groan.formants) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = formant.hz;
      band.Q.value = formant.q;
      const level = ctx.createGain();
      level.gain.value = formant.gain;
      voices.connect(band).connect(level).connect(shaper);
    }

    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = groan.vibrato.rateHz;
    const vibratoDepth = ctx.createGain();
    vibratoDepth.gain.value = groan.vibrato.depthHz;
    vibrato.connect(vibratoDepth);
    vibrato.start(now);
    vibrato.stop(end);
    for (const cents of groan.voiceDetuneCents) {
      const voice = ctx.createOscillator();
      voice.type = 'sawtooth';
      voice.detune.value = cents;
      voice.frequency.setValueAtTime(groan.startHz, now);
      voice.frequency.exponentialRampToValueAtTime(groan.endHz, end);
      vibratoDepth.connect(voice.frequency);
      voice.connect(voices);
      voice.start(now);
      voice.stop(end);
    }

    const breath = ctx.createBufferSource();
    breath.buffer = this.noise;
    breath.loop = true;
    const breathLevel = ctx.createGain();
    breathLevel.gain.value = groan.breathGain;
    breath.connect(breathLevel).connect(voices);
    breath.start(now);
    breath.stop(end);
  }

  private clickBurst(ctx: AudioContext, now: number) {
    const { fingers } = CREATURE_CONFIG.sound;
    const clicks =
      fingers.minClicks + Math.floor(Math.random() * (fingers.maxClicks - fingers.minClicks + 1));
    let at = now;
    for (let i = 0; i < clicks; i++) {
      this.tap(ctx, fingers, at);
      at += fingers.clickSpacingSeconds * (1 + (Math.random() * 2 - 1) * fingers.spacingVariation);
    }
  }

  /** One tap at time `at`: a snippet of noise through a band-pass filter, dying away fast. */
  private tap(ctx: AudioContext, settings: TapSettings, at: number) {
    if (!this.noise || !this.level) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value =
      settings.bandHz * (1 + (Math.random() * 2 - 1) * settings.pitchVariation);
    band.Q.value = settings.bandQ;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(settings.gain, at);
    // Exponential decay to (near) silence within decaySeconds.
    envelope.gain.setTargetAtTime(0, at, settings.decaySeconds / TIME_CONSTANTS_TO_SILENCE);
    source.connect(band).connect(envelope).connect(this.level);
    const offset = Math.random() * Math.max(0, this.noise.duration - settings.decaySeconds);
    source.start(at, offset, settings.decaySeconds);
  }

  private stepOf(metresWalked: number): number {
    return Math.floor(metresWalked / CREATURE_CONFIG.walk.stepLengthMetres);
  }

  /** Quiet time before the next burst of clicks, seconds. */
  private clickGap(): number {
    const { minGapSeconds, maxGapSeconds } = CREATURE_CONFIG.sound.fingers;
    return minGapSeconds + Math.random() * (maxGapSeconds - minGapSeconds);
  }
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
