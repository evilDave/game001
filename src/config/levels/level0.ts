import type { LevelConfig } from './levelConfig';

/**
 * Level 0: an ordinary, slightly worn office. It changes nothing: DEFAULT_THEME and
 * GENERATION_CONFIG are Level 0's look and map.
 */
export const LEVEL_0: LevelConfig = {
  name: 'Level 0',
  theme: {},
  generation: {},
  multiplayerGeneration: {},
  creature: true,
};
