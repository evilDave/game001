/**
 * The background room noise, generated with the Web Audio API (design decision 7): the electrical
 * hum and buzz of fluorescent lights over a low rumble of air handling.
 *
 * Browsers only allow audio to start after a user gesture, so call start() from a click.
 */

/** Mains frequency the lights hum at. Fluorescent ballasts buzz at twice this. */
const MAINS_HZ = 60;
const VOLUME = 0.22;

export class RoomHum {
  private context: AudioContext | null = null;

  /** Start the hum, or resume it if paused. */
  start() {
    if (this.context) {
      void this.context.resume();
      return;
    }
    this.context = new AudioContext();
    this.build(this.context);
  }

  pause() {
    void this.context?.suspend();
  }

  private build(ctx: AudioContext) {
    const master = ctx.createGain();
    master.gain.value = VOLUME;
    master.connect(ctx.destination);

    // The mains hum itself: a low sine.
    this.tone(ctx, 'sine', MAINS_HZ, 0.35, master);

    // The ballast buzz: a sawtooth at twice mains, softened by a low-pass filter.
    const buzzFilter = ctx.createBiquadFilter();
    buzzFilter.type = 'lowpass';
    buzzFilter.frequency.value = 450;
    buzzFilter.connect(master);
    this.tone(ctx, 'sawtooth', MAINS_HZ * 2, 0.12, buzzFilter);
    this.tone(ctx, 'sine', MAINS_HZ * 4, 0.03, master);

    // Air handling: looping noise, low-passed into a soft rumble.
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, 3);
    noise.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.value = 700;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.18;
    noise.connect(airFilter).connect(airGain).connect(master);
    noise.start();

    // A slow, slight wobble in the overall level so it does not sound perfectly static.
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 0.23;
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.value = VOLUME * 0.08;
    wobble.connect(wobbleDepth).connect(master.gain);
    wobble.start();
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
  }

  private noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
