import { GAME_CONFIG } from '../config/game';
import { noiseHit, TIME_CONSTANTS_TO_SILENCE, toneHit, vary, whiteNoise } from './synth';

/**
 * The quiet sound of looking closer at an ordinary object (design decision 42), generated with
 * the Web Audio API: it is picked up and put back, a short, soft rustle and then a small dull tap.
 * Every value is in GAME_CONFIG.lookSound.
 */
export class LookSound {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;

  /** Play through `context` (the room hum's). */
  attach(context: AudioContext) {
    if (this.context) return;
    this.context = context;
    this.noise = whiteNoise(context, GAME_CONFIG.lookSound.noiseSeconds);
  }

  /** Play it once, now. */
  play() {
    const ctx = this.context;
    if (!ctx || !this.noise) return;
    const s = GAME_CONFIG.lookSound;
    const now = ctx.currentTime;
    const pitch = vary(s.pitchVariation);
    const out = ctx.createGain();
    out.gain.value = s.volume;
    out.connect(ctx.destination);

    // The rustle swells in quickly, then dies away.
    const { rustle } = s;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = rustle.bandHz * pitch;
    band.Q.value = rustle.bandQ;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(rustle.gain, now + rustle.attackSeconds);
    envelope.gain.setTargetAtTime(
      0,
      now + rustle.attackSeconds,
      rustle.decaySeconds / TIME_CONSTANTS_TO_SILENCE,
    );
    source.connect(band).connect(envelope).connect(out);
    source.start(now, Math.random() * this.noise.duration);
    source.stop(now + rustle.attackSeconds + rustle.decaySeconds);

    // The tap as it is put down.
    const { tap } = s;
    const at = now + tap.delaySeconds;
    noiseHit(
      ctx,
      this.noise,
      { type: 'lowpass', hz: tap.cutoffHz * pitch, q: tap.q },
      tap.gain,
      tap.decaySeconds,
      at,
      out,
    );
    toneHit(
      ctx,
      tap.bodyStartHz * pitch,
      tap.bodyEndHz * pitch,
      tap.bodyGain,
      tap.bodyDecaySeconds,
      at,
      out,
    );
  }
}
