import type { ChimeTheme } from '../config/theme';

/** Time constants an exponential fade takes to fall to about 2% (e^-4): close enough to silence. */
const TIME_CONSTANTS_TO_SILENCE = 4;

/**
 * A soft, far-off chime of a number being called, now and then (design decision 43), generated
 * with the Web Audio API: a few bell-like notes in turn, muffled, with a faint echo, from no
 * particular direction. Its settings are the level theme's ChimeTheme; a volume of 0 is silent.
 * It counts time only while update() is called, so it waits while the game is paused.
 */
export class Chime {
  private context: AudioContext | undefined;
  /** Seconds until the next chime. */
  private wait: number;

  constructor(private theme: ChimeTheme) {
    this.wait = this.nextGap();
  }

  /** Play through `context` (the room hum's). */
  attach(context: AudioContext) {
    this.context = context;
  }

  /** Chime with `theme` from now on (a new level's), the next one a full gap away. */
  setTheme(theme: ChimeTheme) {
    this.theme = theme;
    this.wait = this.nextGap();
  }

  /** Advance by dt seconds of play, chiming when its time comes. */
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

  /** Chime once, now. */
  play() {
    const ctx = this.context;
    const t = this.theme;
    if (!ctx || t.volume <= 0) return;
    const start = ctx.currentTime;

    const out = ctx.createGain();
    out.gain.value = t.volume;
    out.connect(ctx.destination);
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = t.lowpassHz;
    muffle.connect(out);
    // The echo: a delay fed back into itself, mixed in quietly.
    const delay = ctx.createDelay(t.echo.delaySeconds + 1);
    delay.delayTime.value = t.echo.delaySeconds;
    const feedback = ctx.createGain();
    feedback.gain.value = t.echo.feedback;
    const echo = ctx.createGain();
    echo.gain.value = t.echo.gain;
    delay.connect(feedback).connect(delay);
    delay.connect(echo).connect(muffle);

    const last = start + (t.notesHz.length - 1) * t.noteGapSeconds + t.ringSeconds;
    t.notesHz.forEach((hz, i) => {
      const at = start + i * t.noteGapSeconds;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(1, at + 0.005);
      envelope.gain.setTargetAtTime(0, at + 0.005, t.ringSeconds / TIME_CONSTANTS_TO_SILENCE);
      envelope.connect(muffle);
      envelope.connect(delay);
      for (const { ratio, gain } of [{ ratio: 1, gain: 1 }, ...t.overtones]) {
        const osc = ctx.createOscillator();
        osc.frequency.value = hz * ratio;
        const level = ctx.createGain();
        level.gain.value = gain;
        osc.connect(level).connect(envelope);
        osc.start(at);
        osc.stop(at + t.ringSeconds);
      }
    });
    // Let the echo die away, then let go of the nodes.
    const tail = (last - start + t.echo.delaySeconds * 8) * 1000;
    setTimeout(() => out.disconnect(), tail);
  }
}
