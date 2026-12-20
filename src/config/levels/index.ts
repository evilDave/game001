import { LEVEL_0 } from './level0';
import { LEVEL_1 } from './level1';
import type { LevelConfig } from './levelConfig';

export type { LevelConfig, LevelThemeChanges } from './levelConfig';

/** Every level, in the order a round goes through them. A level's number is its place here. */
export const LEVELS: LevelConfig[] = [LEVEL_0, LEVEL_1];
