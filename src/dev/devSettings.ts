import { DEV_CONFIG } from '../config/dev';
import { KEY_CONFIG } from '../config/key';
import { CREATURE_CONFIG } from '../config/creature';
import { PLAYER_CONFIG } from '../config/player';
import { MAPS } from '../level/maps';
import { signedInAsAdmin } from './devAccess';
import {
  buildConfigTree,
  tunablesIn,
  type NumberTunable,
  type Tunable,
  type TunableValue,
} from './configTree';

/**
 * Settings changed in the dev menu (design decision 28), kept in the browser so they survive a
 * reload. They count only in a tab signed in to the admin page: tuned values are written straight
 * into the config objects the game reads, as soon as this module loads (before the game starts)
 * and whenever they change. A tab not signed in plays the standard game, and leaves the kept
 * settings alone for the next time it signs in.
 */
export interface DevState {
  /** Which map rounds are played on (an id from MAPS). */
  mapId: string;
  /** Which level rounds start on (its number in LEVELS). */
  startLevel: number;
  /** Whether the creature is in the game. */
  creature: boolean;
  /** Mark the key's object on the map. */
  showKey: boolean;
  /** Show the whole map from the start. */
  revealMap: boolean;
  /** Walk through walls. */
  walkThroughWalls: boolean;
  /** Show lights along the bottom of the screen for the key's sounds and glitch. */
  keyLights: boolean;
  /** Tuned values, by Tunable id; anything missing has its standard value. */
  tuning: Record<string, TunableValue>;
}

/** A number in the short list at the top of the dev menu, with a hand-set label and range. */
type Curated = Omit<NumberTunable, 'kind' | 'applies' | 'codePath'> & { section: string };

/** The short list at the top of the dev menu: the values most often tuned. */
const CURATED: Curated[] = [
  {
    id: 'key.minGap',
    section: 'Key',
    label: 'Shortest gap between glitches',
    units: 's',
    min: 0.5,
    max: 30,
    step: 0.5,
    target: KEY_CONFIG.glitch,
    key: 'minGapSeconds',
  },
  {
    id: 'key.maxGap',
    section: 'Key',
    label: 'Longest gap between glitches',
    units: 's',
    min: 0.5,
    max: 30,
    step: 0.5,
    target: KEY_CONFIG.glitch,
    key: 'maxGapSeconds',
  },
  {
    id: 'key.duration',
    section: 'Key',
    label: 'Glitch length',
    units: 's',
    min: 0.05,
    max: 2,
    step: 0.01,
    target: KEY_CONFIG.glitch,
    key: 'durationSeconds',
  },
  {
    id: 'key.brightness',
    section: 'Key',
    label: 'Glitch brightening',
    units: '',
    min: 0,
    max: 1,
    step: 0.01,
    target: KEY_CONFIG.glitch,
    key: 'brightness',
  },
  {
    id: 'key.fringeAlpha',
    section: 'Key',
    label: 'Colour fringe strength',
    units: '',
    min: 0,
    max: 1,
    step: 0.05,
    target: KEY_CONFIG.glitch.fringe,
    key: 'alpha',
  },
  {
    id: 'key.fringeWidth',
    section: 'Key',
    label: 'Colour fringe width',
    units: 'm',
    min: 0,
    max: 0.03,
    step: 0.001,
    target: KEY_CONFIG.glitch.fringe,
    key: 'widthMetres',
  },
  {
    id: 'key.band',
    section: 'Key',
    label: 'Band height (share of object)',
    units: '',
    min: 0.05,
    max: 1,
    step: 0.05,
    target: KEY_CONFIG.glitch.band,
    key: 'heightShare',
  },
  {
    id: 'key.offChance',
    section: 'Key',
    label: 'Flicker-off chance',
    units: '',
    min: 0,
    max: 1,
    step: 0.05,
    target: KEY_CONFIG.glitch,
    key: 'offChance',
  },
  {
    id: 'key.lookBoost',
    section: 'Key',
    label: 'Stronger when looked at',
    units: '×',
    min: 1,
    max: 5,
    step: 0.1,
    target: KEY_CONFIG.glitch.lookingAt,
    key: 'boost',
  },
  {
    id: 'key.buzzRange',
    section: 'Key',
    label: 'Buzz heard within (walking)',
    units: 'm',
    min: 1,
    max: 120,
    step: 1,
    target: KEY_CONFIG.sound.buzz,
    key: 'rangeMetres',
  },
  {
    id: 'key.hissRange',
    section: 'Key',
    label: 'Hiss heard within (walking)',
    units: 'm',
    min: 1,
    max: 60,
    step: 1,
    target: KEY_CONFIG.sound.hiss,
    key: 'rangeMetres',
  },
  {
    id: 'key.glitchRange',
    section: 'Key',
    label: 'Glitch sound heard within (in sight)',
    units: 'm',
    min: 1,
    max: 60,
    step: 1,
    target: KEY_CONFIG.sound.glitch,
    key: 'rangeMetres',
  },
  {
    id: 'key.volume',
    section: 'Key',
    label: 'Overall key sound volume',
    units: '',
    min: 0,
    max: 1,
    step: 0.05,
    target: KEY_CONFIG.sound,
    key: 'volume',
  },
  {
    id: 'key.buzz',
    section: 'Key',
    label: 'Buzz loudness (share of overall)',
    units: '',
    min: 0,
    max: 0.3,
    step: 0.005,
    target: KEY_CONFIG.sound.buzz,
    key: 'gain',
  },
  {
    id: 'key.hiss',
    section: 'Key',
    label: 'Hiss loudness (share of overall)',
    units: '',
    min: 0,
    max: 1,
    step: 0.005,
    target: KEY_CONFIG.sound.hiss,
    key: 'gain',
  },
  {
    id: 'key.glitchVolume',
    section: 'Key',
    label: 'Glitch hum loudness (share of overall)',
    units: '',
    min: 0,
    max: 3,
    step: 0.1,
    target: KEY_CONFIG.sound.glitch,
    key: 'gain',
  },
  {
    id: 'creature.speed',
    section: 'Creature',
    label: 'Speed (share of player speed)',
    units: '×',
    min: 0,
    max: 2,
    step: 0.05,
    target: CREATURE_CONFIG,
    key: 'speedShareOfPlayer',
  },
  {
    id: 'creature.hunt',
    section: 'Creature',
    label: 'Speed-up while hunting',
    units: '×',
    min: 1,
    max: 5,
    step: 0.1,
    target: CREATURE_CONFIG,
    key: 'huntSpeedMultiplier',
  },
  {
    id: 'creature.sight',
    section: 'Creature',
    label: 'Sees you within',
    units: 'm',
    min: 0,
    max: 60,
    step: 1,
    target: CREATURE_CONFIG,
    key: 'sightRangeMetres',
  },
  {
    id: 'creature.track',
    section: 'Creature',
    label: 'Follows your trail for',
    units: 's',
    min: 0,
    max: 60,
    step: 1,
    target: CREATURE_CONFIG,
    key: 'trackSeconds',
  },
  {
    id: 'creature.hearing',
    section: 'Creature',
    label: 'Tapping heard within',
    units: 'm',
    min: 0,
    max: 100,
    step: 1,
    target: CREATURE_CONFIG.sound,
    key: 'hearingRangeMetres',
  },
  {
    id: 'player.speed',
    section: 'Player',
    label: 'Walking speed',
    units: 'm/s',
    min: 1,
    max: 20,
    step: 0.1,
    target: PLAYER_CONFIG,
    key: 'walkSpeed',
  },
];

/** The short list, by section. Where each is in the code, and when it applies, come from the tree. */
export const TUNABLES: (NumberTunable & { section: string })[] = CURATED.map((t) => ({
  ...t,
  kind: 'number',
  applies: 'live',
  codePath: '',
}));

/** Every config value the dev menu can change, grouped like the config objects. */
export const CONFIG_TREE = buildConfigTree(TUNABLES);

/** Every tunable, the short list's included. */
export const ALL_TUNABLES: Tunable[] = tunablesIn(CONFIG_TREE);
const byId = new Map(ALL_TUNABLES.map((t) => [t.id, t]));

/** Each tunable's standard value, read before any tuning is applied. */
const STANDARD = new Map(ALL_TUNABLES.map((t) => [t.id, t.target[t.key] as TunableValue]));

const DEFAULT_STATE: DevState = {
  mapId: MAPS[0].id,
  startLevel: 0,
  creature: true,
  showKey: false,
  revealMap: false,
  walkThroughWalls: false,
  keyLights: true,
  tuning: {},
};

function load(): DevState {
  try {
    const saved = localStorage.getItem(DEV_CONFIG.storageKey);
    if (saved) return { ...DEFAULT_STATE, ...(JSON.parse(saved) as Partial<DevState>) };
  } catch {
    // Storage blocked or the saved settings unreadable: start from the standard ones.
  }
  return { ...DEFAULT_STATE, tuning: {} };
}

/**
 * Whether this tab may use the dev menu and its settings: this copy has a dev menu and the browser
 * is signed in to the admin page (design decision 28, src/dev/devAccess.ts). Everything that reads
 * the dev settings waits for this answer, so tuned values are in place before the game reads its
 * config, as if they had been kept in the code.
 */
export const devAllowed = await signedInAsAdmin();

/**
 * The current dev settings: the standard ones in a tab not signed in. Change them through the
 * functions below, so they are kept.
 */
export const dev: DevState = devAllowed ? load() : { ...DEFAULT_STATE, tuning: {} };
for (const [id, value] of Object.entries(dev.tuning)) {
  const tunable = byId.get(id);
  // A value of the wrong kind (the config changed since it was kept) is left out.
  if (tunable && typeof value === typeof STANDARD.get(id)) tunable.target[tunable.key] = value;
  else delete dev.tuning[id];
}

/** Keep the dev settings in the browser. */
export function saveDev() {
  // Not signed in: nothing can change them, and the kept ones wait for the next sign-in.
  if (!devAllowed) return;
  try {
    localStorage.setItem(DEV_CONFIG.storageKey, JSON.stringify(dev));
  } catch {
    // Storage blocked: the settings last until the page is closed.
  }
}

export function tunedValue(tunable: Tunable): TunableValue {
  return tunable.target[tunable.key] as TunableValue;
}

export function standardValue(tunable: Tunable): TunableValue {
  return STANDARD.get(tunable.id) ?? tunedValue(tunable);
}

/** Whether a tunable's value is not its standard one (colours in any letter case). */
export function isChanged(tunable: Tunable): boolean {
  const now = tunedValue(tunable);
  const standard = standardValue(tunable);
  return typeof now === 'string' && typeof standard === 'string'
    ? now.toLowerCase() !== standard.toLowerCase()
    : now !== standard;
}

/** Change a tuned value, in the game and in the kept settings. */
export function setTuned(tunable: Tunable, value: TunableValue) {
  tunable.target[tunable.key] = value;
  if (isChanged(tunable)) dev.tuning[tunable.id] = value;
  else delete dev.tuning[tunable.id];
  saveDev();
}

/** Forget every dev setting and reload the page, so the game starts standard. */
export function resetDev() {
  try {
    localStorage.removeItem(DEV_CONFIG.storageKey);
  } catch {
    // Storage blocked: nothing was kept.
  }
  location.reload();
}
