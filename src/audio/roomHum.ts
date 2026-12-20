import type { HumTheme } from '../config/theme';

/**
 * The background room noise, generated with the Web Audio API (design decision 7): the electrical
 * hum and buzz of fluorescent lights over a low rumble of air handling. All settings come from
 * the level theme's HumTheme.
 *
 * Browsers only allow audio to start after a user gesture, so call start() from a click.
 */
export class RoomHum {
  private context: AudioContext | null = null;
  /** Fades everything out (see fadeOut) and back in. */
  private fade: GainNode | null = null;
  /** The hum's own sound, into `fade`: replaced when the settings change. */
  private master: GainNode | null = null;
  /** The hum's sources, stopped when it is replaced. */
  private sources: AudioScheduledSourceNode[] = [];

  constructor(private theme: HumTheme) {}

  /**
   * Hum with `theme` from now on (a new level's). It changes at once if the hum is playing, so
   * change it while it is faded out.
   */
  setTheme(theme: HumTheme) {
    if (JSON.stringify(theme) === JSON.stringify(this.theme)) return;
    this.theme = theme;
    const ctx = this.context;
    if (!ctx || !this.fade) return;
    for (const source of this.sources) source.stop();
    this.sources = [];
    this.master?.disconnect();
    this.build(ctx, this.fade);
  }

  /** The audio context, once start() has made it; other sounds can play through it. */
  get audioContext(): AudioContext | null {
    return this.context;
  }

  /** Start the hum, or resume it if paused (at full volume again, if it was faded out). */
  start() {
    if (this.context) {
      void this.context.resume();
      this.fade?.gain.cancelScheduledValues(this.context.currentTime);
      this.fade?.gain.setValueAtTime(1, this.context.currentTime);
      return;
    }
    this.context = new AudioContext();
    this.fade = this.context.createGain();
    this.fade.connect(this.context.destination);
    this.build(this.context, this.fade);
  }

  pause() {
    void this.context?.suspend();
  }

  /** Fade the hum back in over `seconds`, from where it is (after fadeOut). */
  fadeIn(seconds: number) {
    const ctx = this.context;
    if (!ctx || !this.fade) return;
    void ctx.resume();
    this.fade.gain.cancelScheduledValues(ctx.currentTime);
    this.fade.gain.setValueAtTime(this.fade.gain.value, ctx.currentTime);
    this.fade.gain.linearRampToValueAtTime(1, ctx.currentTime + seconds);
  }

  /** Fade the hum out over `seconds` (until the next start). */
  fadeOut(seconds: number) {
    const ctx = this.context;
    if (!ctx || !this.fade) return;
    this.fade.gain.cancelScheduledValues(ctx.currentTime);
    this.fade.gain.setValueAtTime(this.fade.gain.value, ctx.currentTime);
    this.fade.gain.linearRampToValueAtTime(0, ctx.currentTime + seconds);
  }

  private build(ctx: AudioContext, destination: AudioNode) {
    const { theme } = this;
    const master = ctx.createGain();
    master.gain.value = theme.volume;
    master.connect(destination);
    this.master = master;

    // The mains hum itself: a low sine.
    this.tone(ctx, 'sine', theme.mainsHz, theme.mainsGain, master);

    // The fittings' buzz: a sawtooth at a harmonic of mains, softened by a low-pass filter.
    const buzzFilter = ctx.createBiquadFilter();
    buzzFilter.type = 'lowpass';
    buzzFilter.frequency.value = theme.buzz.lowpassHz;
    buzzFilter.connect(master);
    this.tone(ctx, 'sawtooth', theme.mainsHz * theme.buzz.harmonic, theme.buzz.gain, buzzFilter);
    this.tone(ctx, 'sine', theme.mainsHz * theme.overtone.harmonic, theme.overtone.gain, master);

    // Air handling: looping noise, low-passed into a soft rumble.
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, theme.air.loopSeconds);
    noise.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.value = theme.air.lowpassHz;
    const airGain = ctx.createGain();
    airGain.gain.value = theme.air.gain;
    noise.connect(airFilter).connect(airGain).connect(master);
    noise.start();
    this.sources.push(noise);

    // A slow, slight rise and fall in the overall level so it does not sound perfectly static.
    const wobble = ctx.createOscillator();
    wobble.frequency.value = theme.wobble.rateHz;
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.value = theme.volume * theme.wobble.depth;
    wobble.connect(wobbleDepth).connect(master.gain);
    wobble.start();
    this.sources.push(wobble);
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    frequency: number,
    gain: number,
    destination: AudioNode,
  ) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const level = ctx.createGain();
    level.gain.value = gain;
    osc.connect(level).connect(destination);
    osc.start();
    this.sources.push(osc);
  }

  /** White noise, in the range -1 to 1. */
  private noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
