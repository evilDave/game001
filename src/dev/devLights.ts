import { DEV_CONFIG } from '../config/dev';
import type { KeySoundLevels } from '../audio/keySounds';
import { dev, devAllowed } from './devSettings';

type Readout = KeySoundLevels & { glitching: boolean };

/** One light: its label, and how lit it is (0 to 1) and whether it is on, from a readout. */
const LIGHTS: { label: string; level: (r: Readout) => number }[] = [
  { label: 'Buzz (far)', level: (r) => r.buzz },
  { label: 'Hiss (near)', level: (r) => r.hiss },
  { label: 'Glitch sound in range', level: (r) => r.glitch },
  { label: 'Glitch sound playing', level: (r) => (r.glitchPlaying ? 1 : 0) },
  { label: 'Glitching', level: (r) => (r.glitching ? 1 : 0) },
];

/**
 * Lights along the bottom of the screen showing what the key is doing (a dev menu aid, design
 * decision 28): whether each part of its sound is in range, and how loud (the light's brightness
 * and the percentage, of that part's loudest), whether the glitch's sound is playing, and whether
 * it is glitching. Shown in a tab signed in to the admin page, if the option is on.
 */
export class DevLights {
  private readonly bar = document.createElement('div');
  private readonly lights: { dot: HTMLElement; value: HTMLElement }[];

  constructor() {
    this.bar.id = 'dev-lights';
    this.lights = LIGHTS.map(({ label }) => {
      const dot = document.createElement('span');
      dot.className = 'dev-light';
      const value = document.createElement('span');
      value.className = 'dev-light-value';
      const item = document.createElement('div');
      item.append(dot, label, value);
      this.bar.append(item);
      return { dot, value };
    });
    document.getElementById('hud')?.append(this.bar);
  }

  update(readout: Readout) {
    this.bar.hidden = !(devAllowed && dev.keyLights);
    if (this.bar.hidden) return;
    const { offColor, onColor, minBrightness } = DEV_CONFIG.lights;
    LIGHTS.forEach(({ level }, i) => {
      const amount = level(readout);
      const { dot, value } = this.lights[i];
      dot.style.background = amount > 0 ? onColor : offColor;
      dot.style.opacity = String(amount > 0 ? minBrightness + (1 - minBrightness) * amount : 1);
      dot.style.boxShadow = amount > 0 ? `0 0 ${6 * amount}px ${onColor}` : 'none';
      value.textContent = amount > 0 ? `${Math.round(amount * 100)}%` : '';
    });
  }
}
