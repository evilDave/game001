import { GENERATION_CONFIG } from '../config/generation';
import type { LevelDefinition } from './level';

/**
 * A small hand-made map for testing (design decision 28): three rooms joined by corridors, with
 * a loop, about a twentieth the size of a generated map. Chosen from the dev menu; the start (S) is replaced by a random one each round.
 */
export const TEST_LEVEL: LevelDefinition = {
  name: 'Test map',
  cellSize: GENERATION_CONFIG.cellSizeMetres,
  ceilingHeight: GENERATION_CONFIG.ceilingHeightMetres,
  spawnFacing: 'east',
  grid: [
    '######################',
    '#.....######.........#',
    '#..L..######....L....#',
    '#.....######.........#',
    '#....S...............#',
    '#.....######.........#',
    '###.########.........#',
    '###.###########.######',
    '###.###########.######',
    '###.......L.....######',
    '######.....#....######',
    '######..L..#....######',
    '######.....#....######',
    '######################',
  ],
};
