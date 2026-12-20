import type { ClankTheme } from '../config/theme';
import { noiseHit, TIME_CONSTANTS_TO_SILENCE, toneHit, whiteNoise } from './synth';

/**
 * Now and then, far off, a heavy metal clank, like a rolling shelf stopping against another
 * (design decision 45), generated with the Web Audio API: a strike of noise, a few clashing metal
 * tones and a low thud, then a short fading rattle, muffled and echoing, from no particular
 * direction. Its settings are the level theme's ClankTheme; a volume of 0 is silent. It counts
 * time only while update() is called, so it waits while the game is paused.
 */
export class Clank {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;
  /** Seconds until the next clank. */
  private wait: number;

  constructor(private theme: ClankTheme) {
    this.wait = this.nextGap();
  }

  /** Play through `context` (the room hum's). */
  attach(context: AudioContext) {
    this.context = context;
    this.noise = whiteNoise(context, this.theme.noiseSeconds);
  }

  /** Clank with `theme` from now on (a new level's), the next one a full gap away. */
  setTheme(theme: ClankTheme) {
    this.theme = theme;
    this.wait = this.nextGap();
  }

  /** Advance by dt seconds of play, clanking when its time comes. */
  update(dt: number) {
    if (this.theme.volume <= 0) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = this.nextGap();
    this.play();
  }

  private nextGap(): number {
    const { minGapSeconds, maxGapSeconds } = this.theme;
    return minGapSeconds + Math.random() * (maxGapSeconds - minGapSeconds);
  }

  /** Clank once, now. */
  play() {
    const ctx = this.context;
    const noise = this.noise;
    const t = this.theme;
    if (!ctx || !noise || t.volume <= 0) return;
    const start = ctx.currentTime;

    const out = ctx.createGain();
    out.gain.value = t.volume;
    out.connect(ctx.destination);
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = t.lowpassHz;
    muffle.connect(out);
    // The echo: a delay fed back into itself, mixed in.
    const delay = ctx.createDelay(t.echo.delaySeconds + 1);
    delay.delayTime.value = t.echo.delaySeconds;
    const feedback = ctx.createGain();
    feedback.gain.value = t.echo.feedback;
    const echo = ctx.createGain();
    echo.gain.value = t.echo.gain;
    delay.connect(feedback).connect(delay);
    delay.connect(echo).connect(muffle);
    const dry = ctx.createGain();
    dry.connect(muffle);
    dry.connect(delay);

    const { strike, knock, thud, rattle } = t;
    noiseHit(
      ctx,
      noise,
      { type: 'bandpass', hz: strike.bandHz, q: strike.q },
      strike.gain,
      strike.decaySeconds,
      start,
      dry,
    );
    for (const { hz, gain } of knock.partials) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(gain, start);
      envelope.gain.setTargetAtTime(0, start, knock.decaySeconds / TIME_CONSTANTS_TO_SILENCE);
      osc.connect(envelope).connect(dry);
      osc.start(start);
      osc.stop(start + knock.decaySeconds);
    }
    toneHit(ctx, thud.startHz, thud.endHz, thud.gain, thud.decaySeconds, start, dry);
    let gain = rattle.gain;
    for (let i = 0; i < rattle.count; i++) {
      noiseHit(
        ctx,
        noise,
        { type: 'bandpass', hz: rattle.bandHz, q: rattle.q },
        gain,
        rattle.decaySeconds,
        start + rattle.delaySeconds + i * rattle.spacingSeconds,
        dry,
      );
      gain *= rattle.falloff;
    }

    // Let the echo die away, then let go of the nodes.
    const last = Math.max(
      knock.decaySeconds,
      rattle.delaySeconds + rattle.count * rattle.spacingSeconds,
    );
    const tail = (last + t.echo.delaySeconds * 8) * 1000;
    setTimeout(() => out.disconnect(), tail);
  }
}
