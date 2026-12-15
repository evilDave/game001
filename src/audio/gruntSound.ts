import { MULTIPLAYER_CONFIG } from '../config/multiplayer';

/** Time constants an exponential fade takes to fall to about 2% (e^-4): close enough to silence. */
const TIME_CONSTANTS_TO_SILENCE = 4;

/**
 * The short, low grunt when two players bump into each other, generated with the Web Audio API:
 * a buzzing voice falling in pitch, shaped into an "uh" by two vowel resonances, with a little
 * breath. Every value is in MULTIPLAYER_CONFIG.bump.grunt.
 */
export class GruntSound {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;

  /** Play through `context` (the room hum's). */
  attach(context: AudioContext) {
    if (this.context === context) return;
    this.context = context;
    const { durationSeconds } = MULTIPLAYER_CONFIG.bump.grunt;
    const length = Math.ceil(durationSeconds * context.sampleRate);
    this.noise = context.createBuffer(1, length, context.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  /** Grunt once, now. */
  play() {
    const ctx = this.context;
    if (!ctx || !this.noise) return;
    const g = MULTIPLAYER_CONFIG.bump.grunt;
    const start = ctx.currentTime;
    const end = start + g.durationSeconds;
    const pitch = 1 + (Math.random() * 2 - 1) * g.pitchVariation;

    // Swells in quickly, then dies away over the rest of its length.
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(g.gain, start + g.attackSeconds);
    envelope.gain.setTargetAtTime(
      0,
      start + g.attackSeconds,
      (g.durationSeconds - g.attackSeconds) / TIME_CONSTANTS_TO_SILENCE,
    );
    envelope.connect(ctx.destination);

    // The voice: a sawtooth (rich in overtones, like vocal cords) through the vowel's resonances.
    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(g.startHz * pitch, start);
    voice.frequency.exponentialRampToValueAtTime(g.endHz * pitch, end);
    for (const formant of g.formants) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = formant.hz;
      band.Q.value = formant.q;
      const level = ctx.createGain();
      level.gain.value = formant.gain;
      voice.connect(band).connect(level).connect(envelope);
    }
    voice.start(start);
    voice.stop(end);

    // The breath: noise in a broad band.
    const breath = ctx.createBufferSource();
    breath.buffer = this.noise;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = g.breath.hz;
    band.Q.value = g.breath.q;
    const level = ctx.createGain();
    level.gain.value = g.breath.gain;
    breath.connect(band).connect(level).connect(envelope);
    breath.start(start);
    breath.stop(end);
  }
}
