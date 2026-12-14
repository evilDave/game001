import { ESCAPE_CONFIG } from '../config/escape';

/** Time constants an exponential fade takes to fall to about 2% (e^-4): close enough to silence. */
const TIME_CONSTANTS_TO_SILENCE = 4;
const SEMITONES_PER_OCTAVE = 12;

/** `hz` raised by `semitones`. */
function raise(hz: number, semitones: number): number {
  return hz * 2 ** (semitones / SEMITONES_PER_OCTAVE);
}

/**
 * The "beaming up" tune played while the player is pulled into the light (design decision 29),
 * generated with the Web Audio API: a shimmering swell gliding steadily up, a twinkling
 * arpeggio climbing over it faster and faster, and a bright chord as the screen turns white.
 * Every value is in ESCAPE_CONFIG.tune.
 */
export class EscapeTune {
  private context: AudioContext | undefined;

  /** Play through `context` (the room hum's). */
  attach(context: AudioContext) {
    this.context = context;
  }

  /** How long the tune lasts from the start, seconds (until its last chord has died away). */
  get lengthSeconds(): number {
    return ESCAPE_CONFIG.durationSeconds + ESCAPE_CONFIG.tune.chord.decaySeconds;
  }

  /** Play the whole tune, starting now. */
  play() {
    const ctx = this.context;
    if (!ctx) return;
    const { durationSeconds, tune } = ESCAPE_CONFIG;
    const { glide, arpeggio, chord } = tune;
    const start = ctx.currentTime;
    const end = start + durationSeconds;
    const out = ctx.createGain();
    out.gain.value = tune.volume;
    out.connect(ctx.destination);

    // The swell: two detuned triangles gliding up, fluttering faster as they rise.
    const swell = ctx.createGain();
    swell.gain.setValueAtTime(0, start);
    swell.gain.linearRampToValueAtTime(glide.gain, start + glide.attackSeconds);
    swell.gain.setValueAtTime(glide.gain, end);
    swell.gain.linearRampToValueAtTime(0, end + chord.decaySeconds / TIME_CONSTANTS_TO_SILENCE);
    const flutter = ctx.createGain();
    flutter.gain.value = 1 - glide.flutterDepth / 2;
    const flutterSwing = ctx.createOscillator();
    flutterSwing.frequency.setValueAtTime(glide.flutterStartHz, start);
    flutterSwing.frequency.linearRampToValueAtTime(glide.flutterEndHz, end);
    const flutterDepth = ctx.createGain();
    flutterDepth.gain.value = glide.flutterDepth / 2;
    flutterSwing.connect(flutterDepth).connect(flutter.gain);
    flutter.connect(swell).connect(out);
    const stop = end + chord.decaySeconds;
    flutterSwing.start(start);
    flutterSwing.stop(stop);
    for (const cents of [-glide.detuneCents / 2, glide.detuneCents / 2]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.detune.value = cents;
      osc.frequency.setValueAtTime(glide.startHz, start);
      osc.frequency.exponentialRampToValueAtTime(glide.endHz, end);
      osc.connect(flutter);
      osc.start(start);
      osc.stop(stop);
    }

    // The arpeggio: notes climbing over the swell's pitch at each moment, faster as it rises.
    let at = 0;
    for (let i = 0; at < durationSeconds; i++) {
      const share = at / durationSeconds;
      const swellHz = glide.startHz * (glide.endHz / glide.startHz) ** share;
      const semitones = arpeggio.semitones[i % arpeggio.semitones.length];
      this.note(out, raise(swellHz, semitones), start + at, arpeggio.gain, arpeggio.decaySeconds);
      at += 1 / (arpeggio.startRate + (arpeggio.endRate - arpeggio.startRate) * share);
    }

    // The last chord, ringing as the screen turns white.
    for (const semitones of chord.semitones) {
      this.note(out, raise(glide.endHz, semitones), end, chord.gain, chord.decaySeconds);
    }
  }

  /** One soft, bell-like note: a sine at `hz` from `at`, dying away over `decaySeconds`. */
  private note(out: AudioNode, hz: number, at: number, gain: number, decaySeconds: number) {
    const ctx = this.context;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.frequency.value = hz;
    const level = ctx.createGain();
    level.gain.setValueAtTime(gain, at);
    level.gain.setTargetAtTime(0, at, decaySeconds / TIME_CONSTANTS_TO_SILENCE);
    osc.connect(level).connect(out);
    osc.start(at);
    osc.stop(at + decaySeconds);
  }
}
