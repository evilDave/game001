import { DEV_CONFIG } from '../config/dev';
import { ADMIN_CONFIG } from '../config/admin';
import { MAPS } from '../level/maps';
import { LEVELS } from '../config/levels';
import {
  isGroup,
  tunablesIn,
  type ConfigGroup,
  type Tunable,
  type TunableValue,
} from './configTree';
import {
  CONFIG_TREE,
  dev,
  devAllowed,
  isChanged,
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
  /** Whether the menu can open over the running game now: the player is in a round. */
  canOpenLive: () => boolean;
  /** The menu opened over the running game: free the mouse and carry on playing. */
  openedLive: () => void;
  /** The menu over the running game closed: back into the game if `resume`, otherwise pause. */
  closedLive: (resume: boolean) => void;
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

/** Digits a number is shown to, enough for any value in the config. */
const SIGNIFICANT_DIGITS = 10;

/** How each kind of delay is shown after a value's label. */
const APPLIES_TEXT = { live: '', nextRound: 'next round', reload: 'reload' } as const;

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

/** Shows a number without the float noise of sums like 0.1 + 0.2. */
function format(value: number): string {
  return String(Number(value.toPrecision(SIGNIFICANT_DIGITS)));
}

/** A tunable's value as text, for the standard value's tooltip. */
function show(value: unknown): string {
  return typeof value === 'number' ? format(value) : String(value);
}

/**
 * The development menu (design decision 28), only for a tab signed in to the admin page. There a
 * Dev button on the start screen opens a panel for switching maps, tuning values and testing aids,
 * and a Reset that puts everything back to standard. While playing, a key
 * (DEV_CONFIG.livePanelKey) opens the same panel over the running game, as does a touch button.
 */
export class DevMenu {
  private readonly button = element<HTMLButtonElement>('dev-button');
  private readonly panel = element<HTMLElement>('dev-menu');
  /** Opens the menu over the game while playing by touch. */
  private readonly touchButton = element<HTMLButtonElement>('dev-touch-button');
  private built = false;
  /** Whether the panel is open over the running game (rather than over the pause screen). */
  private live = false;
  /** Bring each value's controls up to date with it (a value can show in two places). */
  private readonly rowRefreshers = new Map<Tunable, (() => void)[]>();
  /** Bring each group's count of changed values up to date. */
  private readonly groupRefreshers: (() => void)[] = [];

  constructor(private readonly actions: DevActions) {
    this.button.addEventListener('click', (e) => {
      // Not a click on the start screen: that would start the game.
      e.stopPropagation();
      this.open();
    });
    this.layOut();
    this.touchButton.textContent = DEV_CONFIG.touchButtonText;
    this.touchButton.addEventListener('click', () => this.toggleLive());
    window.addEventListener('keydown', (e) => {
      if (e.code === DEV_CONFIG.livePanelKey && devAllowed) {
        if (this.toggleLive()) e.preventDefault();
        return;
      }
      if (e.key === 'Escape' && this.live) this.close(false);
    });
    this.button.hidden = this.touchButton.hidden = !devAllowed;
    const admin = element<HTMLAnchorElement>('admin-button');
    admin.textContent = DEV_CONFIG.adminButtonText;
    admin.href = ADMIN_CONFIG.adminAddress;
    admin.hidden = !devAllowed;
  }

  /**
   * Size the panel from the config, and make it a sheet across the top while the screen is a
   * narrow one held upright, so the lower part of the game stays in sight and in reach.
   */
  private layOut() {
    const { sidePanelWidthPx, uprightSheetMaxWidthPx, uprightSheetHeightShare } = DEV_CONFIG.layout;
    this.panel.style.setProperty('--dev-side-panel-width', `${sidePanelWidthPx}px`);
    this.panel.style.setProperty('--dev-sheet-height-share', String(uprightSheetHeightShare));
    const upright = window.matchMedia(
      `(orientation: portrait) and (max-width: ${uprightSheetMaxWidthPx}px)`,
    );
    const update = () => this.panel.classList.toggle('dev-sheet', upright.matches);
    upright.addEventListener('change', update);
    update();
  }

  /**
   * Open the panel over the running game, or close it and go back in. Returns whether it did
   * either (it opens only while playing).
   */
  private toggleLive(): boolean {
    if (this.live) this.close(true);
    else if (this.panel.hidden && this.actions.canOpenLive()) this.openLive();
    else return false;
    return true;
  }

  /** Whether the panel is open over the running game. */
  get isLive(): boolean {
    return this.live;
  }

  private open() {
    if (!this.built) {
      this.panel.replaceChildren(...this.build());
      this.built = true;
    }
    this.refresh();
    this.panel.hidden = false;
  }

  private openLive() {
    this.live = true;
    this.panel.classList.add('dev-live');
    this.open();
    this.actions.openedLive();
  }

  /**
   * Close the panel. Open over the running game, it goes back into the game if `resume`, and
   * otherwise to the pause screen.
   */
  close(resume = false) {
    if (this.panel.hidden) return;
    this.panel.hidden = true;
    if (
      document.activeElement instanceof HTMLElement &&
      this.panel.contains(document.activeElement)
    ) {
      document.activeElement.blur();
    }
    if (!this.live) return;
    this.live = false;
    this.panel.classList.remove('dev-live');
    this.actions.closedLive(resume);
  }

  /** A new round starts on the start screen, so close a panel open over the game first. */
  private newRound() {
    if (this.live) this.close(false);
    this.actions.newRound();
  }

  /** Bring the controls up to date: those for `tunable` only, if given, and the groups. */
  private refresh(tunable?: Tunable) {
    const rows = tunable ? [this.rowRefreshers.get(tunable) ?? []] : this.rowRefreshers.values();
    for (const refreshers of rows) for (const refresh of refreshers) refresh();
    for (const refresh of this.groupRefreshers) refresh();
  }

  private build(): HTMLElement[] {
    const header = make(
      'div',
      { className: 'dev-header' },
      make('h2', { textContent: 'Dev menu' }),
      this.makeButton('Close', () => this.close(true)),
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
      this.newRound();
    });
    const levelSelect = make('select');
    LEVELS.forEach((level, number) => {
      levelSelect.append(make('option', { value: String(number), textContent: level.name }));
    });
    levelSelect.value = String(dev.startLevel);
    levelSelect.addEventListener('change', () => {
      dev.startLevel = Number(levelSelect.value);
      saveDev();
      this.newRound();
    });
    const maps = this.section(
      'Map',
      this.row('Play on', select),
      this.row('Start on', levelSelect),
      this.row(
        '',
        this.makeButton('New round', () => this.newRound()),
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

    // The short list, by section.
    const sections = [...new Set(TUNABLES.map((t) => t.section))].map((name) =>
      this.section(name, ...TUNABLES.filter((t) => t.section === name).map((t) => this.control(t))),
    );

    const footer = make(
      'div',
      { className: 'dev-footer' },
      this.makeButton('Reset everything to standard', () => resetDev()),
      make('p', {
        className: 'dev-note',
        textContent: `Changed values are highlighted, and ↺ puts one back. The menu and these settings count only in a tab signed in to the admin page.`,
      }),
    );

    return [header, maps, aids, ...sections, this.allSettings(), footer];
  }

  /** Every config value, in groups like the config objects', with a filter. */
  private allSettings(): HTMLElement {
    const filter = make('input', {
      type: 'search',
      className: 'dev-filter',
      placeholder: 'Filter, such as "speed" or "key hz"',
    });
    const tree = make('div', { className: 'dev-tree' }, ...CONFIG_TREE.map((g) => this.group(g)));
    filter.addEventListener('input', () => {
      const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
      for (const row of tree.querySelectorAll<HTMLElement>('.dev-row')) {
        const text = row.dataset.search ?? '';
        row.hidden = !words.every((word) => text.includes(word));
      }
      // Deepest first, so a group with only hidden groups in it hides too.
      const groups = [...tree.querySelectorAll('details')].reverse();
      for (const group of groups) {
        group.hidden = !group.querySelector(
          ':scope > .dev-row:not([hidden]), details:not([hidden])',
        );
        if (words.length > 0) group.open = !group.hidden;
      }
    });
    return this.section(
      'All settings',
      make('p', {
        className: 'dev-note',
        textContent: `Marked "next round": shows from the next round. Marked "reload": shows after reloading. ${DEV_CONFIG.livePanelKeyName} opens this menu while playing.`,
      }),
      this.row(
        '',
        make(
          'div',
          { className: 'dev-buttons' },
          this.makeButton('New round', () => this.newRound()),
          this.makeButton('Reload', () => location.reload()),
        ),
      ),
      filter,
      tree,
    );
  }

  private group(group: ConfigGroup, path: string[] = []): HTMLElement {
    const inside = [...path, group.label];
    const count = make('span', { className: 'dev-count' });
    const tunables = tunablesIn([group]);
    this.groupRefreshers.push(() => {
      const changed = tunables.filter(isChanged).length;
      count.textContent = changed > 0 ? `${changed} changed` : '';
    });
    return make(
      'details',
      {},
      make('summary', {}, group.label, count),
      ...group.children.map((node) =>
        isGroup(node) ? this.group(node, inside) : this.control(node, inside),
      ),
    );
  }

  /** A row for changing one value, within the groups `path`. */
  private control(tunable: Tunable, path: string[] = []): HTMLElement {
    const set = (value: TunableValue) => {
      setTuned(tunable, value);
      this.refresh(tunable);
    };
    const label = make('span', { className: 'dev-label' }, tunable.label);
    if (tunable.units) label.append(make('span', { className: 'dev-units' }, ` ${tunable.units}`));
    const applies = APPLIES_TEXT[tunable.applies];
    if (applies) label.append(make('span', { className: 'dev-applies' }, ` ${applies}`));
    label.title = `${tunable.codePath}\nStandard: ${show(standardValue(tunable))}`;

    const reset = this.makeButton('↺', () => set(standardValue(tunable)));
    reset.className = 'dev-reset';
    reset.title = 'Back to standard';

    const row = make('div', { className: 'dev-row' }, label);
    row.dataset.search = [...path, tunable.label, tunable.units, tunable.codePath]
      .join(' ')
      .toLowerCase();
    let update: () => void;

    switch (tunable.kind) {
      case 'number': {
        const slider = make('input', {
          type: 'range',
          min: String(tunable.min),
          max: String(tunable.max),
          step: String(tunable.step),
        });
        const box = make('input', { type: 'number', className: 'dev-value', step: 'any' });
        slider.addEventListener('input', () => set(Number(slider.value)));
        // Let go: the movement keys go back to the game, not the slider.
        slider.addEventListener('change', () => slider.blur());
        box.addEventListener('change', () => {
          const value = Number(box.value);
          if (box.value !== '' && Number.isFinite(value)) set(value);
          else update();
        });
        row.append(slider, box);
        update = () => {
          const value = tunedValue(tunable) as number;
          // A value typed outside the slider's range stretches it.
          slider.min = String(Math.min(tunable.min, value));
          slider.max = String(Math.max(tunable.max, value));
          slider.value = String(value);
          if (document.activeElement !== box) box.value = format(value);
        };
        break;
      }
      case 'colour': {
        const picker = make('input', { type: 'color' });
        const text = make('span', { className: 'dev-value' });
        picker.addEventListener('input', () => set(picker.value));
        row.append(picker, text);
        update = () => {
          const value = String(tunedValue(tunable)).toLowerCase();
          picker.value = value;
          text.textContent = value;
        };
        break;
      }
      case 'cssColour': {
        const box = make('input', { type: 'text', className: 'dev-css', spellcheck: false });
        box.addEventListener('change', () => {
          if (CSS.supports('color', box.value)) set(box.value.trim());
          else update();
        });
        row.append(box);
        update = () => {
          if (document.activeElement !== box) box.value = String(tunedValue(tunable));
        };
        break;
      }
      case 'toggle': {
        const box = make('input', { type: 'checkbox' });
        box.addEventListener('change', () => {
          set(box.checked);
          box.blur();
        });
        row.append(make('span', {}, box));
        update = () => {
          box.checked = tunedValue(tunable) as boolean;
        };
        break;
      }
    }
    row.append(reset);
    const refreshers = this.rowRefreshers.get(tunable) ?? [];
    this.rowRefreshers.set(tunable, refreshers);
    refreshers.push(() => {
      update();
      const changed = isChanged(tunable);
      row.classList.toggle('dev-changed', changed);
      reset.hidden = !changed;
    });
    return row;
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
