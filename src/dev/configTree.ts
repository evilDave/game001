import { CAMERA_CONFIG } from '../config/camera';
import { CONTROLS_CONFIG } from '../config/controls';
import { CREATURE_CONFIG } from '../config/creature';
import { DEV_CONFIG } from '../config/dev';
import { ESCAPE_CONFIG } from '../config/escape';
import { GAME_CONFIG } from '../config/game';
import { GENERATION_CONFIG } from '../config/generation';
import { KEY_CONFIG } from '../config/key';
import { LEVELS } from '../config/levels';
import { MINIMAP_CONFIG } from '../config/minimap';
import { PLAYER_CONFIG } from '../config/player';
import { RENDERING_CONFIG } from '../config/rendering';
import { DEFAULT_THEME } from '../config/theme';
import { TOUCH_CONFIG } from '../config/touch';

/**
 * When a change to a value shows: at once, from the next round (it is used as a round is built),
 * or only after reloading the page (it is used once, as the game starts; tuned values are put in
 * the config before that).
 */
export type Applies = 'live' | 'nextRound' | 'reload';

/** A config object, or an array in one, whose values the dev menu can change. */
type Holder = Record<string | number, unknown>;

interface TunableBase {
  /** Kept in the browser under this. */
  id: string;
  label: string;
  /** Units, shown after the value. */
  units: string;
  applies: Applies;
  /** Where the value is in the code, such as KEY_CONFIG.sound.volume (a tooltip). */
  codePath: string;
  /** The config object, or array, and the property in it that holds the value. */
  target: Holder;
  key: string | number;
}

export interface NumberTunable extends TunableBase {
  kind: 'number';
  min: number;
  max: number;
  step: number;
}

/** A colour as #rrggbb, chosen with a colour picker. */
export interface ColourTunable extends TunableBase {
  kind: 'colour';
}

/** Any other CSS colour, such as rgba(…), typed in. */
export interface CssColourTunable extends TunableBase {
  kind: 'cssColour';
}

export interface ToggleTunable extends TunableBase {
  kind: 'toggle';
}

/** A value that can be changed in the dev menu. */
export type Tunable = NumberTunable | ColourTunable | CssColourTunable | ToggleTunable;

export type TunableValue = number | string | boolean;

/** A config object, or part of one, shown as a group that opens and closes. */
export interface ConfigGroup {
  label: string;
  children: (ConfigGroup | Tunable)[];
}

export function isGroup(node: ConfigGroup | Tunable): node is ConfigGroup {
  return 'children' in node;
}

/**
 * The config objects shown in the dev menu. Left out: the admin page's, multiplayer's (all players
 * in a game have to agree on them), and the dev menu's own.
 */
const ROOTS: { id: string; label: string; codeName: string; config: object }[] = [
  { id: 'player', label: 'Player', codeName: 'PLAYER_CONFIG', config: PLAYER_CONFIG },
  { id: 'creature', label: 'Creature', codeName: 'CREATURE_CONFIG', config: CREATURE_CONFIG },
  { id: 'key', label: 'Key', codeName: 'KEY_CONFIG', config: KEY_CONFIG },
  { id: 'game', label: 'Round', codeName: 'GAME_CONFIG', config: GAME_CONFIG },
  { id: 'escape', label: 'Escape', codeName: 'ESCAPE_CONFIG', config: ESCAPE_CONFIG },
  { id: 'minimap', label: 'Map', codeName: 'MINIMAP_CONFIG', config: MINIMAP_CONFIG },
  { id: 'theme', label: 'Look and sound', codeName: 'DEFAULT_THEME', config: DEFAULT_THEME },
  // Each level's changes to the look and sound and to the map settings above.
  ...LEVELS.map((level, number) => ({
    id: `level${number}`,
    label: level.name,
    codeName: `LEVELS[${number}]`,
    config: level,
  })),
  {
    id: 'generation',
    label: 'Map generation',
    codeName: 'GENERATION_CONFIG',
    config: GENERATION_CONFIG,
  },
  { id: 'camera', label: 'Camera', codeName: 'CAMERA_CONFIG', config: CAMERA_CONFIG },
  { id: 'controls', label: 'Controls', codeName: 'CONTROLS_CONFIG', config: CONTROLS_CONFIG },
  { id: 'touch', label: 'Touch', codeName: 'TOUCH_CONFIG', config: TOUCH_CONFIG },
  { id: 'rendering', label: 'Rendering', codeName: 'RENDERING_CONFIG', config: RENDERING_CONFIG },
];

/**
 * When changes show, by where the value is (its id, which starts with the config's id above). The
 * longest matching start wins; anything not listed shows at once. Worked out from where the game
 * reads each value: keep it in step when that changes.
 */
const APPLIES: [idStart: string, applies: Applies][] = [
  // The body's collision shape is made once.
  ['player.bodyRadius', 'reload'],
  ['player.bodyClearance', 'reload'],
  // The creature's body is made once; where it starts, each round.
  ['creature.cylinderSegments', 'reload'],
  ['creature.bodyColor', 'reload'],
  ['creature.body', 'reload'],
  ['creature.frown', 'reload'],
  ['creature.minStartDistanceMetres', 'nextRound'],
  ['creature.maxStartTries', 'nextRound'],
  // Sounds whose parts are set up once, as the audio starts.
  ['creature.sound.noiseSeconds', 'reload'],
  ['key.sound.noiseSeconds', 'reload'],
  ['key.sound.buzz.hz', 'reload'],
  ['key.sound.buzz.highpassHz', 'reload'],
  ['key.sound.buzz.throbHz', 'reload'],
  ['key.sound.buzz.throbDepth', 'reload'],
  ['key.sound.hiss.bandHz', 'reload'],
  ['key.sound.hiss.bandQ', 'reload'],
  ['key.sound.glitch.hum', 'reload'],
  ['key.sound.glitch.static', 'reload'],
  ['creature.sound.caught.noiseSeconds', 'reload'],
  ['game.lookSound.noiseSeconds', 'reload'],
  ['escape.crackSound.noiseSeconds', 'reload'],
  // The glitch's coloured copies of the key's object are made as each round starts.
  ['key.glitch.fringe.copies', 'nextRound'],
  ['game.objects', 'nextRound'],
  ['minimap.corner.marginPx', 'reload'],
  ['minimap.imagePixelsPerCell', 'nextRound'],
  // The map's floor and wall colours are made from the level's coverings when a round starts.
  ['minimap.colors.floor', 'nextRound'],
  ['minimap.colors.wall', 'nextRound'],
  // Each round's map and level are built from the theme and generation settings.
  ['theme', 'nextRound'],
  // Made once for each level, the first time it is built: its materials, textures and objects'
  // wear. The room's hum takes a level's settings as the level starts.
  ['theme.lighting.panel.color', 'reload'],
  ['theme.textures', 'reload'],
  ['theme.props.wear', 'reload'],
  // The footsteps read their settings with every step, but for their stored noise.
  ['theme.audio.footsteps', 'live'],
  ['theme.audio.footsteps.noiseSeconds', 'reload'],
  ['theme.props.cylinderSegments', 'reload'],
  // A level's own changes, as the theme's and the map settings'.
  ...LEVELS.flatMap((_, number): [string, Applies][] => [
    [`level${number}`, 'nextRound'],
    [`level${number}.theme.lighting.panel.color`, 'reload'],
    [`level${number}.theme.textures`, 'reload'],
    [`level${number}.theme.props.wear`, 'reload'],
    [`level${number}.theme.props.cylinderSegments`, 'reload'],
    [`level${number}.generation.cellSizeMetres`, 'reload'],
    [`level${number}.generation.ceilingHeightMetres`, 'reload'],
  ]),
  ['generation', 'nextRound'],
  // Also used for the textures (made once) and the test maps (fixed as the page loads).
  ['generation.cellSizeMetres', 'reload'],
  ['generation.ceilingHeightMetres', 'reload'],
  ['camera', 'reload'],
  ['touch.joystick.diameterPx', 'reload'],
  ['touch.joystick.knobDiameterPx', 'reload'],
  ['touch.joystick.marginPx', 'reload'],
  ['touch.opacity', 'reload'],
  ['rendering', 'reload'],
  ['rendering.maxFrameTimeSeconds', 'live'],
  ['rendering.chunkSizeCells', 'nextRound'],
  ['rendering.bakedLighting', 'nextRound'],
];

function appliesTo(id: string): Applies {
  let best: [string, Applies] | undefined;
  for (const rule of APPLIES) {
    const [start] = rule;
    if ((id === start || id.startsWith(start + '.')) && start.length > (best?.[0].length ?? -1)) {
      best = rule;
    }
  }
  return best?.[1] ?? 'live';
}

/** Units at the end of a config name, as the name ends and as shown. */
const UNIT_SUFFIXES: [suffix: string, units: string][] = [
  ['Metres', 'm'],
  ['Seconds', 's'],
  ['Degrees', '°'],
  ['Pixels', 'px'],
  ['Px', 'px'],
  ['Hz', 'Hz'],
  ['Cells', 'cells'],
  ['Cents', 'cents'],
];

/** "sightRangeMetres" → "Sight range", "m". */
function describe(key: string): { label: string; units: string } {
  let name = key;
  let units = '';
  for (const [suffix, shown] of UNIT_SUFFIXES) {
    if (name.endsWith(suffix) && name.length > suffix.length) {
      name = name.slice(0, -suffix.length);
      units = shown;
      break;
    }
  }
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return { label: words.charAt(0).toUpperCase() + words.slice(1), units };
}

/** Names of values that are shares, 0 to 1. */
const SHARE_NAME = /(Share|Chance)$|^(opacity|alpha)$/;

/** A slider range for a number with no hand-set one, from its standard value. */
function guessRange(key: string, value: number): { min: number; max: number; step: number } {
  const { timesStandard, topForZero, extraStepDigits } = DEV_CONFIG.guessedRange;
  const size = Math.abs(value);
  let step = size === 0 ? topForZero / 100 : 10 ** (Math.floor(Math.log10(size)) - extraStepDigits);
  if (Number.isInteger(value) && value !== 0) step = Math.max(step, 1);
  if (SHARE_NAME.test(key) && value >= 0 && value <= 1) return { min: 0, max: 1, step: 0.01 };
  if (size === 0) return { min: 0, max: topForZero, step };
  return value < 0
    ? { min: value * timesStandard, max: size * timesStandard, step }
    : { min: 0, max: value * timesStandard, step };
}

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
const CSS_COLOUR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\(.*\))$/i;

/**
 * Every value in the config objects above that the dev menu can change, as groups like the
 * objects', for the menu's "All settings". A value that `known` already lists (with a hand-set
 * label and range) is that same tunable, given its place in the code and when it applies. Text
 * other than colours, and lists of key names, are left out.
 */
export function buildConfigTree(known: Tunable[]): ConfigGroup[] {
  const byTarget = new Map<unknown, Map<string | number, Tunable>>();
  for (const tunable of known) {
    const keys = byTarget.get(tunable.target) ?? new Map<string | number, Tunable>();
    keys.set(tunable.key, tunable);
    byTarget.set(tunable.target, keys);
  }

  function walk(holder: Holder, id: string, codePath: string, label: string): ConfigGroup {
    const group: ConfigGroup = { label, children: [] };
    for (const [rawKey, value] of Object.entries(holder)) {
      const key = Array.isArray(holder) ? Number(rawKey) : rawKey;
      const childId = `${id}.${rawKey}`;
      const childPath = Array.isArray(holder) ? `${codePath}[${rawKey}]` : `${codePath}.${rawKey}`;
      const { label: childLabel, units } =
        typeof key === 'number' ? { label: `${key + 1}`, units: '' } : describe(key);
      const knownTunable = byTarget.get(holder)?.get(key);
      if (knownTunable) {
        knownTunable.codePath = childPath;
        knownTunable.applies = appliesTo(childId);
        group.children.push(knownTunable);
        continue;
      }
      const base = {
        id: childId,
        label: childLabel,
        units,
        applies: appliesTo(childId),
        codePath: childPath,
        target: holder,
        key,
      };
      if (typeof value === 'number') {
        group.children.push({ ...base, kind: 'number', ...guessRange(rawKey, value) });
      } else if (typeof value === 'boolean') {
        group.children.push({ ...base, kind: 'toggle' });
      } else if (typeof value === 'string' && HEX_COLOUR.test(value)) {
        group.children.push({ ...base, kind: 'colour' });
      } else if (typeof value === 'string' && CSS_COLOUR.test(value)) {
        group.children.push({ ...base, kind: 'cssColour' });
      } else if (value !== null && typeof value === 'object') {
        const child = walk(value as Holder, childId, childPath, childLabel);
        if (child.children.length > 0) group.children.push(child);
      }
    }
    return group;
  }

  return ROOTS.map((root) => walk(root.config as Holder, root.id, root.codeName, root.label));
}

/** Every tunable in `groups`, in order. */
export function tunablesIn(groups: ConfigGroup[]): Tunable[] {
  return groups.flatMap((group) =>
    group.children.flatMap((node) => (isGroup(node) ? tunablesIn([node]) : [node])),
  );
}
