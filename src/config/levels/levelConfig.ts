import type { DeepPartial } from '../../deepMerge';
import type { GenerationConfig } from '../generation';
import type { LevelTheme, PropKind, PropsTheme } from '../theme';

/**
 * Changes to the default look and sound (DEFAULT_THEME) for one level. Anything left out is as
 * in the default. The object kinds, if given, are the level's whole set: they replace the
 * default's, not add to them.
 */
export type LevelThemeChanges = DeepPartial<Omit<LevelTheme, 'props'>> & {
  props?: DeepPartial<Omit<PropsTheme, 'kinds'>> & { kinds?: Record<string, PropKind> };
};

/**
 * One level of the game (design decision 43). A round goes through LEVELS in order, from Level 0;
 * escaping the last one wins. Each level is described only by how it differs from the defaults,
 * so tuning a default reaches every level that does not change it.
 */
export interface LevelConfig {
  /** Shown in the white on the way into the level, and beside its time on the win screen. */
  name: string;
  /** Changes to DEFAULT_THEME: the level's look and sound. */
  theme: LevelThemeChanges;
  /** Changes to GENERATION_CONFIG: the level's map when playing alone. */
  generation: DeepPartial<GenerationConfig>;
  /** Changes to MULTIPLAYER_GENERATION_CONFIG: the level's map in a multiplayer game. */
  multiplayerGeneration: DeepPartial<GenerationConfig>;
  /** Whether the creature is on this level (the player can still choose to play without it). */
  creature: boolean;
}
