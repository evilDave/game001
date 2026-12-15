import { DEV_CONFIG } from '../config/dev';
import { MAPS } from '../level/maps';
import {
  dev,
  resetDev,
  saveDev,
  setTuned,
  standardValue,
  TUNABLES,
  tunedValue,
  type DevState,
} from './devSettings';

/** What the dev menu can ask the game to do. */
export interface DevActions {
  /** Start a new round (on the chosen map). */
  newRound: () => void;
  /** Make the key's object glitch now. */
  glitchKey: () => void;
}

type Flag = keyof Pick<
  DevState,
  'creature' | 'showKey' | 'revealMap' | 'walkThroughWalls' | 'keyLights'
>;

const FLAGS: { flag: Flag; label: string }[] = [
  { flag: 'creature', label: 'Creature in the game' },
  { flag: 'showKey', label: 'Show the key on the map' },
  { flag: 'revealMap', label: 'Reveal the whole map' },
  { flag: 'walkThroughWalls', label: 'Walk through walls' },
  { flag: 'keyLights', label: 'Lights for the key sounds and glitch' },
];

function element<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

/** Shows a number as tidily as its step allows. */
function format(value: number, step: number): string {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  return value.toFixed(decimals);
}

/**
 * The hidden development menu (design decision 28). Typing the unlock letters (or tapping the
 * start screen's title quickly by touch) shows or hides a Dev button on the start screen, which
 * opens a panel for switching maps, tuning values and testing aids, and a Reset that puts
 * everything back to standard and hides the button again.
 */
export class DevMenu {
  private readonly button = element<HTMLButtonElement>('dev-button');
  private readonly panel = element<HTMLElement>('dev-menu');
  private typed = '';

  constructor(private readonly actions: DevActions) {
    this.button.addEventListener('click', (e) => {
      // Not a click on the start screen: that would start the game.
      e.stopPropagation();
      this.open();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key.length !== 1) return;
      // Typing a name or an invite code is not typing the dev sequence.
      if (e.target instanceof HTMLInputElement) return;
      const sequence = DEV_CONFIG.unlockSequence;
      this.typed = (this.typed + e.key.toLowerCase()).slice(-sequence.length);
      if (this.typed === sequence) {
        this.typed = '';
        this.toggleUnlocked();
      }
    });
    this.showButton();
  }

  /** Show or hide the dev button. */
  toggleUnlocked() {
    dev.unlocked = !dev.unlocked;
    saveDev();
    this.showButton();
    if (!dev.unlocked) this.close();
  }

  private showButton() {
    this.button.hidden = !dev.unlocked;
  }

  private open() {
    this.panel.replaceChildren(...this.build());
    this.panel.hidden = false;
  }

  close() {
    this.panel.hidden = true;
  }

  private build(): HTMLElement[] {
    const header = make(
      'div',
      { className: 'dev-header' },
      make('h2', { textContent: 'Dev menu' }),
      this.makeButton('Close', () => this.close()),
    );

    // Maps.
    const select = make('select');
    for (const map of MAPS) {
      select.append(make('option', { value: map.id, textContent: map.name }));
    }
    select.value = dev.mapId;
    select.addEventListener('change', () => {
      dev.mapId = select.value;
      saveDev();
      this.actions.newRound();
    });
    const maps = this.section(
      'Map',
      this.row('Play on', select),
      this.row(
        '',
        this.makeButton('New round', () => this.actions.newRound()),
      ),
    );

    // Testing aids.
    const aids = this.section(
      'Testing',
      ...FLAGS.map(({ flag, label }) => {
        const box = make('input', { type: 'checkbox', checked: dev[flag] });
        box.addEventListener('change', () => {
          dev[flag] = box.checked;
          saveDev();
        });
        return make('label', { className: 'dev-row dev-check' }, box, label);
      }),
      this.row(
        '',
        this.makeButton('Glitch the key now', () => this.actions.glitchKey()),
      ),
    );

    // Tuning, by section.
    const sections = [...new Set(TUNABLES.map((t) => t.section))].map((name) =>
      this.section(
        name,
        ...TUNABLES.filter((t) => t.section === name).map((tunable) => {
          const value = make('span', { className: 'dev-value' });
          const slider = make('input', {
            type: 'range',
            min: String(tunable.min),
            max: String(tunable.max),
            step: String(tunable.step),
            value: String(tunedValue(tunable)),
          });
          const show = () => {
            const current = tunedValue(tunable);
            const changed = current !== standardValue(tunable);
            value.textContent = `${format(current, tunable.step)}${tunable.units ? ' ' + tunable.units : ''}`;
            value.classList.toggle('dev-changed', changed);
            value.title = `Standard: ${format(standardValue(tunable), tunable.step)}`;
          };
          slider.addEventListener('input', () => {
            setTuned(tunable, Number(slider.value));
            show();
          });
          show();
          const label = tunable.nextRound ? `${tunable.label} (next round)` : tunable.label;
          return this.row(label, slider, value);
        }),
      ),
    );

    const reset = make(
      'div',
      { className: 'dev-footer' },
      this.makeButton('Reset everything to standard', () => resetDev()),
      make('p', {
        className: 'dev-note',
        textContent: `Changed values are highlighted. Reset also hides the Dev button; "${DEV_CONFIG.unlockSequence}" shows or hides it.`,
      }),
    );

    return [header, maps, aids, ...sections, reset];
  }

  private section(title: string, ...rows: HTMLElement[]): HTMLElement {
    return make('section', {}, make('h3', { textContent: title }), ...rows);
  }

  private row(label: string, ...controls: HTMLElement[]): HTMLElement {
    return make('div', { className: 'dev-row' }, make('span', { textContent: label }), ...controls);
  }

  private makeButton(text: string, onClick: () => void): HTMLButtonElement {
    const button = make('button', { type: 'button', textContent: text });
    button.addEventListener('click', onClick);
    return button;
  }
}
