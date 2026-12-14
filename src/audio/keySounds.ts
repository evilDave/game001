import { KEY_CONFIG } from '../config/key';
import { TIME_CONSTANTS_TO_SILENCE } from './creatureSounds';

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
  /** The buzz, hiss and crackles: faded out while the object glitches. */
  private normal: GainNode | undefined;
  /** The other, staticky machine hum: faded in while the object glitches. */
  private other: GainNode | undefined;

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
    this.normal = context.createGain();
    this.normal.connect(this.level);
    this.other = context.createGain();
    this.other.gain.value = 0;
    this.other.connect(this.level);

    // The buzz: a harsh sawtooth with its boomy bottom cut off, and a soft hiss.
    const buzzFilter = context.createBiquadFilter();
    buzzFilter.type = 'highpass';
    buzzFilter.frequency.value = sound.buzz.highpassHz;
    const buzzLevel = context.createGain();
    buzzLevel.gain.value = sound.buzz.gain;
    buzzFilter.connect(buzzLevel).connect(this.normal);
    const buzz = context.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.value = sound.buzz.hz;
    buzz.connect(buzzFilter);
    buzz.start();

    const hiss = this.loopedNoise(context);
    const hissLevel = context.createGain();
    hissLevel.gain.value = sound.buzz.hissGain;
    hiss.connect(hissLevel).connect(this.normal);

    // The crackles: high noise whose loudness is kicked up now and then (see update).
    const crackleFilter = context.createBiquadFilter();
    crackleFilter.type = 'highpass';
    crackleFilter.frequency.value = sound.crackle.highpassHz;
    this.crackle = context.createGain();
    this.crackle.gain.value = 0;
    this.loopedNoise(context).connect(crackleFilter).connect(this.crackle).connect(this.normal);

    this.buildOtherHum(context, this.other);
  }

  /** The machine hum and stuttering static the buzz crossfades to as the object glitches. */
  private buildOtherHum(context: AudioContext, out: GainNode) {
    const { hum, static: noise } = KEY_CONFIG.sound.glitch;
    const humFilter = context.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = hum.lowpassHz;
    const humLevel = context.createGain();
    humLevel.gain.value = hum.gain;
    humFilter.connect(humLevel).connect(out);
    for (const [ratio, level] of [
      [1, 1],
      [hum.overtoneRatio, hum.overtoneGain],
    ]) {
      const osc = context.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hum.hz * ratio;
      const oscLevel = context.createGain();
      oscLevel.gain.value = level;
      osc.connect(oscLevel).connect(humFilter);
      osc.start();
    }

    // Static, its loudness swung on and off by a fast square wave.
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = noise.bandHz;
    band.Q.value = noise.bandQ;
    const stutter = context.createGain();
    stutter.gain.value = 1 - noise.stutterDepth / 2;
    const swing = context.createOscillator();
    swing.type = 'square';
    swing.frequency.value = noise.stutterHz;
    const swingDepth = context.createGain();
    swingDepth.gain.value = noise.stutterDepth / 2;
    swing.connect(swingDepth).connect(stutter.gain);
    swing.start();
    const staticLevel = context.createGain();
    staticLevel.gain.value = noise.gain;
    this.loopedNoise(context).connect(band).connect(stutter).connect(staticLevel).connect(out);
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

  /**
   * As the object glitches: the buzz briefly crossfades to the other, staticky machine hum, then
   * back (heard by the same rule as the buzz).
   */
  glitch() {
    const ctx = this.context;
    if (!ctx || !this.normal || !this.other) return;
    const { gain, fadeSeconds, holdSeconds } = KEY_CONFIG.sound.glitch;
    const now = ctx.currentTime;
    const faded = now + fadeSeconds;
    const back = faded + holdSeconds;
    const end = back + fadeSeconds;
    for (const [param, from, to] of [
      [this.normal.gain, 1, 0],
      [this.other.gain, 0, gain],
    ] as const) {
      param.cancelScheduledValues(now);
      param.setValueAtTime(from, now);
      param.linearRampToValueAtTime(to, faded);
      param.setValueAtTime(to, back);
      param.linearRampToValueAtTime(from, end);
    }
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
