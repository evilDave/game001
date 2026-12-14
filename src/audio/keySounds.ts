import { KEY_CONFIG } from '../config/key';
import { makeDistortionCurve, TIME_CONSTANTS_TO_SILENCE } from './creatureSounds';

/**
 * The sounds of the object hiding the key, generated with the Web Audio API (design decision 27):
 * a constant electrical buzz with crackling static, and a burst of broken noise each time it
 * glitches. Both are heard only while nothing stands between it and the player (whichever way
 * they face), and louder the closer they are.
 *
 * It plays through the audio context it is given (the room hum's), so pausing that pauses this.
 */
export class KeySounds {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;
  /** Loudness for distance and sight; everything goes through it. */
  private level: GainNode | undefined;
  /** Envelope of the crackles: kicked up and left to die away. */
  private crackle: GainNode | undefined;
  private distortionCurve: Float32Array<ArrayBuffer> | undefined;

  /** Connect to `context` the first time it is available, and start the (silent) buzz. */
  attach(context: AudioContext) {
    if (this.context) return;
    const { sound } = KEY_CONFIG;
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
    this.level.connect(context.destination);

    // The buzz: a harsh sawtooth with its boomy bottom cut off, and a soft hiss.
    const buzzFilter = context.createBiquadFilter();
    buzzFilter.type = 'highpass';
    buzzFilter.frequency.value = sound.buzz.highpassHz;
    const buzzLevel = context.createGain();
    buzzLevel.gain.value = sound.buzz.gain;
    buzzFilter.connect(buzzLevel).connect(this.level);
    const buzz = context.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.value = sound.buzz.hz;
    buzz.connect(buzzFilter);
    buzz.start();

    const hiss = this.loopedNoise(context);
    const hissLevel = context.createGain();
    hissLevel.gain.value = sound.buzz.hissGain;
    hiss.connect(hissLevel).connect(this.level);

    // The crackles: high noise whose loudness is kicked up now and then (see update).
    const crackleFilter = context.createBiquadFilter();
    crackleFilter.type = 'highpass';
    crackleFilter.frequency.value = sound.crackle.highpassHz;
    this.crackle = context.createGain();
    this.crackle.gain.value = 0;
    this.loopedNoise(context).connect(crackleFilter).connect(this.crackle).connect(this.level);
  }

  /**
   * Advance by dt seconds. present says whether the key's object is still there, distanceMetres
   * is the straight-line distance to it and clearView whether nothing stands in between.
   */
  update(dt: number, present: boolean, distanceMetres: number, clearView: boolean) {
    const ctx = this.context;
    if (!ctx || !this.level || !this.crackle) return;
    const { sound } = KEY_CONFIG;
    const now = ctx.currentTime;
    const left = Math.max(0, 1 - distanceMetres / sound.hearingRangeMetres);
    const loudness = present && clearView ? sound.volume * left ** sound.falloffPower : 0;
    this.level.gain.setTargetAtTime(loudness, now, sound.smoothingSeconds);

    if (Math.random() < sound.crackle.perSecond * dt) {
      this.crackle.gain.setValueAtTime(Math.random() * sound.crackle.gain, now);
      this.crackle.gain.setTargetAtTime(
        0,
        now,
        sound.crackle.decaySeconds / TIME_CONSTANTS_TO_SILENCE,
      );
    }
  }

  /** The burst of broken noise as the object glitches (heard by the same rule as the buzz). */
  glitch() {
    const ctx = this.context;
    if (!ctx || !this.level || !this.noise) return;
    const settings = KEY_CONFIG.sound.glitch;
    const now = ctx.currentTime;
    const end = now + KEY_CONFIG.glitch.durationSeconds;
    const between = (low: number, high: number) => low * (high / low) ** Math.random();

    // Noise and tone -> gate -> distortion -> out, jumping to a new random sound every step.
    const out = ctx.createGain();
    out.gain.value = settings.gain;
    out.connect(this.level);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.distortionCurve ??= makeDistortionCurve(settings.distortion);
    shaper.connect(out);
    const gate = ctx.createGain();
    gate.connect(shaper);

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = settings.bandQ;
    band.connect(gate);
    const noise = this.loopedNoise(ctx, now, end);
    noise.connect(band);

    const toneLevel = ctx.createGain();
    toneLevel.gain.value = settings.toneGain;
    toneLevel.connect(gate);
    const tone = ctx.createOscillator();
    tone.type = 'square';
    tone.connect(toneLevel);
    tone.start(now);
    tone.stop(end);

    for (let at = now; at < end; at += settings.stepSeconds) {
      band.frequency.setValueAtTime(between(settings.minBandHz, settings.maxBandHz), at);
      tone.frequency.setValueAtTime(between(settings.minToneHz, settings.maxToneHz), at);
      gate.gain.setValueAtTime(Math.random() < settings.dropoutChance ? 0 : 1, at);
    }
    gate.gain.setValueAtTime(0, end);
  }

  /** Looping noise, from a random point in it, playing from `start` (now) until `stop` if given. */
  private loopedNoise(ctx: AudioContext, start?: number, stop?: number): AudioBufferSourceNode {
    const source = ctx.createBufferSource();
    source.buffer = this.noise ?? null;
    source.loop = true;
    source.start(start ?? ctx.currentTime, Math.random() * (this.noise?.duration ?? 0));
    if (stop !== undefined) source.stop(stop);
    return source;
  }
}
