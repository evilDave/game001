import {
  GENERATION_CONFIG,
  MULTIPLAYER_GENERATION_CONFIG,
  type GenerationConfig,
} from '../config/generation';
import { LEVELS, type LevelConfig, type LevelThemeChanges } from '../config/levels';
import { DEFAULT_THEME, type LevelTheme } from '../config/theme';
import { deepMerge, type DeepPartial } from '../deepMerge';

/**
 * The levels a round goes through (design decision 43), worked out from their config as they are
 * needed, so values tuned in the dev menu are used.
 */

/** Level `level`'s config; a number past the last is the last. */
export function levelConfig(level: number): LevelConfig {
  return LEVELS[Math.min(Math.max(0, level), LEVELS.length - 1)];
}

/** Whether escaping level `level` wins the round, rather than moving on. */
export function isLastLevel(level: number): boolean {
  return level >= LEVELS.length - 1;
}

/**
 * `base` with a level's `changes`. Nested values merge, but a level's object kinds, if it gives
 * any, replace the default's whole: a level has its own set of objects.
 */
export function mergeTheme(base: LevelTheme, changes: LevelThemeChanges): LevelTheme {
  const theme = deepMerge(base, changes as DeepPartial<LevelTheme>);
  const kinds = changes.props?.kinds;
  if (kinds) theme.props.kinds = structuredClone(kinds);
  return theme;
}

/** Level `level`'s full look and sound: the default theme with its changes. */
export function levelTheme(level: number): LevelTheme {
  return mergeTheme(DEFAULT_THEME, levelConfig(level).theme);
}

/** The settings level `level`'s maps are generated from, alone or in a multiplayer game. */
export function levelGeneration(level: number, multiplayer: boolean): GenerationConfig {
  const config = levelConfig(level);
  return multiplayer
    ? deepMerge(MULTIPLAYER_GENERATION_CONFIG, config.multiplayerGeneration)
    : deepMerge(GENERATION_CONFIG, config.generation);
}
