import type { FootstepsTheme } from '../config/theme';
import { StepCounter, type Foot } from './stepCounter';
import { noiseHit, toneHit, vary, whiteNoise } from './synth';

/**
 * The player's own footsteps on the floor (design decision 42), generated with the Web Audio
 * API: with each step actually walked, a dull thump (low-passed noise over a low, falling tone)
 * and a faint brush of the floor. Standing still, or pushing into a wall, is silent. Each level
 * can tune them to its floor (Level 2's concrete, decision 45).
 *
 * It reads its theme on every step (but for noiseSeconds and how the steps fall). It plays
 * through the audio context it is given (the room hum's), so pausing that pauses this.
 */
export class Footsteps {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;
  private readonly counter: StepCounter;

  constructor(private theme: FootstepsTheme) {
    this.counter = new StepCounter(theme.steps);
  }

  /** Play through `context` (the room hum's). */
  attach(context: AudioContext) {
    if (this.context) return;
    this.context = context;
    this.noise = whiteNoise(context, this.theme.noiseSeconds);
  }

  /** Step as `theme` says from now on (a new level's). */
  setTheme(theme: FootstepsTheme) {
    this.theme = theme;
  }

  /** Standing still again, the next step a first step (for a new round, or a jump to a new spot). */
  reset() {
    this.counter.reset();
  }

  /** Advance by `dt` seconds, in which the player walked `metres`: a step sounds as each lands. */
  update(dt: number, metres: number) {
    for (const foot of this.counter.advance(dt, metres)) this.step(foot);
  }

  private step(foot: Foot) {
    const ctx = this.context;
    if (!ctx || !this.noise) return;
    const t = this.theme;
    const now = ctx.currentTime;
    const side = foot === 0 ? t.feet.left : t.feet.right;
    const pitch = side.pitch * vary(t.pitchVariation);

    const out = ctx.createGain();
    out.gain.value = t.volume * side.gain * vary(t.gainVariation);
    out.connect(ctx.destination);

    const { thump, body, brush } = t;
    noiseHit(
      ctx,
      this.noise,
      { type: 'lowpass', hz: thump.cutoffHz * pitch, q: thump.q },
      thump.gain,
      thump.decaySeconds,
      now,
      out,
    );
    toneHit(ctx, body.startHz * pitch, body.endHz * pitch, body.gain, body.decaySeconds, now, out);
    noiseHit(
      ctx,
      this.noise,
      { type: 'bandpass', hz: brush.bandHz * pitch, q: brush.bandQ },
      brush.gain,
      brush.decaySeconds,
      now + brush.delaySeconds,
      out,
    );
  }
}
