import { ESCAPE_CONFIG } from '../config/escape';
import { noiseHit, toneHit, whiteNoise } from './synth';

/**
 * The sound of the crack of light appearing (design decision 42), generated with the Web Audio
 * API: one deep, distant whump, under a faint high shimmer that swells in and fades away, from no
 * direction. Every value is in ESCAPE_CONFIG.crackSound.
 */
export class CrackSound {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;

  /** Play through `context` (the room hum's). */
  attach(context: AudioContext) {
    if (this.context) return;
    this.context = context;
    this.noise = whiteNoise(context, ESCAPE_CONFIG.crackSound.noiseSeconds);
  }

  /** The crack has just appeared: play it, after its delay. */
  play() {
    const ctx = this.context;
    if (!ctx || !this.noise) return;
    const s = ESCAPE_CONFIG.crackSound;
    const start = ctx.currentTime + s.delaySeconds;
    const out = ctx.createGain();
    out.gain.value = s.volume;
    out.connect(ctx.destination);

    const { whump, shimmer } = s;
    toneHit(ctx, whump.startHz, whump.endHz, whump.toneGain, whump.decaySeconds, start, out);
    noiseHit(
      ctx,
      this.noise,
      { type: 'lowpass', hz: whump.rumbleCutoffHz, q: whump.rumbleQ },
      whump.rumbleGain,
      whump.decaySeconds,
      start,
      out,
    );

    // The shimmer: swells in, then fades away, fluttering all the while.
    const end = start + shimmer.attackSeconds + shimmer.releaseSeconds;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(shimmer.gain, start + shimmer.attackSeconds);
    envelope.gain.linearRampToValueAtTime(0, end);
    envelope.connect(out);
    // The flutter swings the level between 1 - depth and 1.
    const flutterLevel = ctx.createGain();
    flutterLevel.gain.value = 1 - shimmer.flutterDepth / 2;
    flutterLevel.connect(envelope);
    const flutter = ctx.createOscillator();
    flutter.frequency.value = shimmer.flutterHz;
    const flutterDepth = ctx.createGain();
    flutterDepth.gain.value = shimmer.flutterDepth / 2;
    flutter.connect(flutterDepth).connect(flutterLevel.gain);
    flutter.start(start);
    flutter.stop(end);
    for (const cents of [-shimmer.detuneCents / 2, shimmer.detuneCents / 2]) {
      const tone = ctx.createOscillator();
      tone.frequency.value = shimmer.hz;
      tone.detune.value = cents;
      tone.connect(flutterLevel);
      tone.start(start);
      tone.stop(end);
    }
  }
}
