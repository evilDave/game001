import { KEY_CONFIG } from '../config/key';

/** Time constants an exponential fade takes to fall to about 2% (e^-4): close enough to silence. */
const TIME_CONSTANTS_TO_SILENCE = 4;

/** Where the player is, compared with the key's object, for its sounds. */
export interface KeyHearing {
  /** Whether the key's object is still there. */
  present: boolean;
  /** How far it is to walk to it, metres (Infinity if it cannot be reached). */
  walkingMetres: number;
  /** How far it is in a straight line, metres. */
  straightMetres: number;
  /** Whether nothing stands between it and the player. */
  clearView: boolean;
}

/** How loud each part of the key's sound is now, 0 to 1 of its loudest (for testing). */
export interface KeySoundLevels {
  buzz: number;
  hiss: number;
  /** How loud the glitch's sound would be, if the object glitched now. */
  glitch: number;
  /** Whether the glitch's sound is playing now. */
  glitchPlaying: boolean;
}

/** Loudness, 0 to 1, of a part of the sound `distance` away that carries `range`. */
function falloff(distance: number, range: number, power = KEY_CONFIG.sound.falloffPower): number {
  const left = Math.max(0, 1 - distance / range);
  return left ** power;
}

/**
 * The sounds of the object hiding the key, generated with the Web Audio API (design decision 27),
 * in three parts that carry different distances: a faint, low electrical buzz heard through
 * walls a couple of rooms away (muffled while walls are in the way), a soft hiss heard in the
 * corridors next door, and, as it glitches, a brief crossfade from those to a different,
 * staticky machine hum, heard only while it is in sight. Each is louder the closer the player is.
 *
 * It plays through the audio context it is given (the room hum's), so pausing that pauses this.
 */
export class KeySounds {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;
  /** Overall loudness (volume); everything goes through it. */
  private master: GainNode | undefined;
  /** Loudness of the buzz and of the hiss as shares of volume. */
  private buzzShare: GainNode | undefined;
  private hissShare: GainNode | undefined;
  /** Loudness of the buzz for distance. */
  private buzzLevel: GainNode | undefined;
  /** Muffles the buzz behind walls. */
  private muffle: BiquadFilterNode | undefined;
  /** Loudness of the hiss for distance. */
  private hissLevel: GainNode | undefined;
  /** Loudness of the glitch's hum for distance and sight. */
  private glitchLevel: GainNode | undefined;
  /** The buzz and hiss: faded out while the object glitches (when the glitch can be heard). */
  private normal: GainNode | undefined;
  /** The other, staticky machine hum: faded in while the object glitches. */
  private other: GainNode | undefined;
  /** How loud each part is now, for testing (see levels). */
  private current = { buzz: 0, hiss: 0, glitch: 0 };
  /** When the glitch's sound under way ends, audio-context seconds. */
  private glitchEndsAt = -Infinity;

  /** Connect to `context` the first time it is available, and start the (silent) sounds. */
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

    const master = context.createGain();
    master.gain.value = sound.volume;
    master.connect(context.destination);
    this.master = master;
    this.normal = context.createGain();
    this.normal.connect(master);
    const silent = () => {
      const gain = context.createGain();
      gain.gain.value = 0;
      return gain;
    };

    // The buzz: a harsh sawtooth with its boomy bottom cut off, muffled behind walls.
    const buzzFilter = context.createBiquadFilter();
    buzzFilter.type = 'highpass';
    buzzFilter.frequency.value = sound.buzz.highpassHz;
    const buzzShare = context.createGain();
    buzzShare.gain.value = sound.buzz.gain;
    this.buzzShare = buzzShare;
    this.muffle = context.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = sound.buzz.muffledCutoffHz;
    this.buzzLevel = silent();
    buzzFilter.connect(buzzShare).connect(this.muffle).connect(this.buzzLevel).connect(this.normal);
    const buzz = context.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.value = sound.buzz.hz;
    buzz.connect(buzzFilter);
    buzz.start();

    // The hiss.
    const hissShare = context.createGain();
    hissShare.gain.value = sound.hiss.gain;
    this.hissShare = hissShare;
    this.hissLevel = silent();
    const hissBand = context.createBiquadFilter();
    hissBand.type = 'bandpass';
    hissBand.frequency.value = sound.hiss.bandHz;
    hissBand.Q.value = sound.hiss.bandQ;
    this.loopedNoise(context)
      .connect(hissBand)
      .connect(hissShare)
      .connect(this.hissLevel)
      .connect(this.normal);

    // The glitch's hum, silent until a glitch.
    this.other = silent();
    this.glitchLevel = silent();
    this.other.connect(this.glitchLevel).connect(master);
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

  /** Follow where the player is, compared with the key's object. */
  update(hearing: KeyHearing) {
    const { sound } = KEY_CONFIG;
    const { present, walkingMetres, straightMetres, clearView } = hearing;
    const buzz = present ? falloff(walkingMetres, sound.buzz.rangeMetres) : 0;
    const hiss = present
      ? falloff(walkingMetres, sound.hiss.rangeMetres, sound.hiss.falloffPower)
      : 0;
    const glitch = present && clearView ? falloff(straightMetres, sound.glitch.rangeMetres) : 0;
    // Worked out even before the audio starts, so the dev menu's lights show it.
    this.current = { buzz, hiss, glitch };
    const ctx = this.context;
    if (!ctx || !this.buzzLevel || !this.hissLevel || !this.glitchLevel || !this.muffle) return;
    const now = ctx.currentTime;
    // Read every time, so tuning in the dev menu is heard at once.
    this.master?.gain.setTargetAtTime(sound.volume, now, sound.smoothingSeconds);
    this.buzzShare?.gain.setTargetAtTime(sound.buzz.gain, now, sound.smoothingSeconds);
    this.hissShare?.gain.setTargetAtTime(sound.hiss.gain, now, sound.smoothingSeconds);
    this.buzzLevel.gain.setTargetAtTime(buzz, now, sound.smoothingSeconds);
    this.hissLevel.gain.setTargetAtTime(hiss, now, sound.smoothingSeconds);
    this.glitchLevel.gain.setTargetAtTime(glitch, now, sound.smoothingSeconds);
    this.muffle.frequency.setTargetAtTime(
      clearView ? sound.buzz.clearCutoffHz : sound.buzz.muffledCutoffHz,
      now,
      sound.smoothingSeconds,
    );
  }

  /**
   * As the object glitches: the buzz and hiss briefly crossfade to the other, staticky machine
   * hum, then back; only while it is in sight (otherwise nothing changes).
   */
  glitch() {
    const ctx = this.context;
    if (!ctx || !this.normal || !this.other || this.current.glitch <= 0) return;
    const { gain, fadeSeconds, holdSeconds } = KEY_CONFIG.sound.glitch;
    const now = ctx.currentTime;
    const faded = now + fadeSeconds;
    const back = faded + holdSeconds;
    const end = back + fadeSeconds;
    this.glitchEndsAt = end;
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

  /** How loud each part of the sound is now (for the dev menu's lights). */
  get levels(): KeySoundLevels {
    const now = this.context?.currentTime ?? 0;
    return { ...this.current, glitchPlaying: now < this.glitchEndsAt };
  }

  /** The sound of picking up the key: a jingle, then it drops into a pocket. */
  pickup() {
    const ctx = this.context;
    if (!ctx) return;
    const { pickup } = KEY_CONFIG.sound;
    const { jingle, pocket } = pickup;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = pickup.volume;
    out.connect(ctx.destination);

    let at = now;
    for (let i = 0; i < jingle.clinks; i++) {
      this.clink(ctx, out, at);
      at += jingle.spacingSeconds * (1 + (Math.random() * 2 - 1) * jingle.spacingVariation);
    }

    const drop = now + pocket.delaySeconds;
    // The thud: a low sine whose pitch falls as it dies away.
    const { thud, rustle } = pocket;
    const thudOsc = ctx.createOscillator();
    thudOsc.frequency.setValueAtTime(thud.startHz, drop);
    thudOsc.frequency.exponentialRampToValueAtTime(thud.endHz, drop + thud.decaySeconds);
    const thudLevel = ctx.createGain();
    thudLevel.gain.setValueAtTime(thud.gain, drop);
    thudLevel.gain.setTargetAtTime(0, drop, thud.decaySeconds / TIME_CONSTANTS_TO_SILENCE);
    thudOsc.connect(thudLevel).connect(out);
    thudOsc.start(drop);
    thudOsc.stop(drop + thud.decaySeconds);

    // The rustle: soft noise, quickly in, roughly dying away.
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = rustle.bandHz;
    band.Q.value = rustle.bandQ;
    const rustleLevel = ctx.createGain();
    const end = drop + rustle.durationSeconds;
    rustleLevel.gain.setValueAtTime(0, drop);
    rustleLevel.gain.linearRampToValueAtTime(rustle.gain, drop + rustle.attackSeconds);
    for (let t = drop + rustle.attackSeconds; t < end; t += rustle.roughSeconds) {
      const left = 1 - (t - drop) / rustle.durationSeconds;
      const rough = 1 - Math.random() * rustle.roughness;
      rustleLevel.gain.linearRampToValueAtTime(rustle.gain * left * rough, t);
    }
    rustleLevel.gain.linearRampToValueAtTime(0, end);
    const noise = this.loopedNoise(ctx);
    noise.stop(end);
    noise.connect(band).connect(rustleLevel).connect(out);

    // A last clink, muffled inside the pocket.
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = pocket.muffledCutoffHz;
    muffle.connect(out);
    this.clink(ctx, muffle, drop + pocket.lastClinkSeconds);
  }

  /** One metallic clink at time `at`: a sharp, noisy clack and a very short, uneven ring. */
  private clink(ctx: AudioContext, out: AudioNode, at: number) {
    const { jingle } = KEY_CONFIG.sound.pickup;
    for (const partial of jingle.partials) {
      const osc = ctx.createOscillator();
      osc.frequency.value = partial.hz * (1 + (Math.random() * 2 - 1) * jingle.pitchVariation);
      const level = ctx.createGain();
      level.gain.setValueAtTime(jingle.gain * partial.gain, at);
      level.gain.setTargetAtTime(0, at, jingle.decaySeconds / TIME_CONSTANTS_TO_SILENCE);
      osc.connect(level).connect(out);
      osc.start(at);
      osc.stop(at + jingle.decaySeconds);
    }
    const tick = ctx.createBufferSource();
    tick.buffer = this.noise ?? null;
    const high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = jingle.tickHighpassHz;
    const tickLevel = ctx.createGain();
    tickLevel.gain.setValueAtTime(jingle.tickGain, at);
    tickLevel.gain.setTargetAtTime(0, at, jingle.tickSeconds / TIME_CONSTANTS_TO_SILENCE);
    tick.connect(high).connect(tickLevel).connect(out);
    tick.start(
      at,
      Math.random() * Math.max(0, (this.noise?.duration ?? 0) - jingle.tickSeconds * 4),
      jingle.tickSeconds * 4,
    );
  }

  /** Looping noise, playing from now, from a random point in it. */
  private loopedNoise(ctx: AudioContext): AudioBufferSourceNode {
    const source = ctx.createBufferSource();
    source.buffer = this.noise ?? null;
    source.loop = true;
    source.start(ctx.currentTime, Math.random() * (this.noise?.duration ?? 0));
    return source;
  }
}
