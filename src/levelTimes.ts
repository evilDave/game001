import { GAME_CONFIG } from './config/game';
import { levelConfig } from './level/levels';
import { formatTime } from './formatTime';

/** How long one level of a round took. */
export interface LevelTime {
  /** The level's number in LEVELS. */
  level: number;
  seconds: number;
}

/**
 * Each level's time, in order, as the win screen shows it under the total (design decision 43),
 * such as "Level 0: 3:12 · Level 1: 4:05".
 */
export function levelTimesText(times: LevelTime[]): string {
  const { levelTime, levelTimesSeparator } = GAME_CONFIG.text;
  return times
    .map(({ level, seconds }) =>
      levelTime.replace('{level}', levelConfig(level).name).replace('{time}', formatTime(seconds)),
    )
    .join(levelTimesSeparator);
}
