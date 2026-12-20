import { CREATURE_CONFIG } from '../config/creature';
import { makeDistortionCurve, TIME_CONSTANTS_TO_SILENCE, whiteNoise } from './synth';

/**
 * The sound of being caught by the creature (design decision 42), generated with the Web Audio
 * API, the one loud sound in the game: a short, harsh crash (a dissonant low drone, a burst of
 * noise and a scrape rising in pitch, all distorted), dying away into silence. The room hum is cut
 * at the same moment (by its owner: see CREATURE_CONFIG.sound.caught.humCutSeconds). Every value
 * is in CREATURE_CONFIG.sound.caught.
 */
export class CaughtSound {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;

  /** Play through `context` (the room hum's). */
  attach(context: AudioContext) {
    if (this.context) return;
    this.context = context;
    this.noise = whiteNoise(context, CREATURE_CONFIG.sound.caught.noiseSeconds);
  }

  /** How long it plays, seconds: the audio has to keep running until it has finished. */
  get lengthSeconds(): number {
    return CREATURE_CONFIG.sound.caught.durationSeconds;
  }

  /** Play it once, now. */
  play() {
    const ctx = this.context;
    if (!ctx || !this.noise) return;
    const s = CREATURE_CONFIG.sound.caught;
    const now = ctx.currentTime;
    const end = now + s.durationSeconds;

    // Hit full loudness at once, then die away over its length.
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(s.volume, now + s.attackSeconds);
    out.gain.setTargetAtTime(
      0,
      now + s.attackSeconds,
      (s.durationSeconds - s.attackSeconds) / TIME_CONSTANTS_TO_SILENCE,
    );
    out.connect(ctx.destination);

    // Drone, crash and scrape -> distortion -> tone filter -> out.
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = s.toneCutoffHz;
    tone.connect(out);
    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(s.distortion);
    shaper.oversample = '4x';
    shaper.connect(tone);

    const drone = ctx.createGain();
    drone.gain.value = s.drone.gain / Math.max(1, s.drone.voiceDetuneCents.length);
    drone.connect(shaper);
    for (const cents of s.drone.voiceDetuneCents) {
      const voice = ctx.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.value = s.drone.hz;
      voice.detune.value = cents;
      voice.connect(drone);
      voice.start(now);
      voice.stop(end);
    }

    this.noiseThrough(
      ctx,
      'lowpass',
      s.crash.cutoffHz,
      s.crash.cutoffHz,
      s.crash.q,
      s.crash.gain,
      shaper,
    );
    this.noiseThrough(
      ctx,
      'bandpass',
      s.scrape.startHz,
      s.scrape.endHz,
      s.scrape.q,
      s.scrape.gain,
      shaper,
    );
  }

  /**
   * Noise for the whole length through a filter whose frequency glides from `fromHz` to `toHz`.
   */
  private noiseThrough(
    ctx: AudioContext,
    type: BiquadFilterType,
    fromHz: number,
    toHz: number,
    q: number,
    gain: number,
    destination: AudioNode,
  ) {
    if (!this.noise) return;
    const now = ctx.currentTime;
    const end = now + CREATURE_CONFIG.sound.caught.durationSeconds;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(fromHz, now);
    filter.frequency.linearRampToValueAtTime(toHz, end);
    const level = ctx.createGain();
    level.gain.value = gain;
    source.connect(filter).connect(level).connect(destination);
    source.start(now);
    source.stop(end);
  }
}
