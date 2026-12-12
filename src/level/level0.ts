import type { LevelDefinition } from './level';

/**
 * A very small, hand-written Level 0: a central room (south-west) with one hallway north to a
 * second room and one hallway east to a third. See src/level/level.ts for the legend.
 */
export const LEVEL_0: LevelDefinition = {
  name: 'Level 0',
  cellSize: 2,
  ceilingHeight: 2.7,
  spawnFacing: 'north',
  grid: [
    '############',
    '##...#######',
    '##.L.#######',
    '##...#######',
    '###.########',
    '###L########',
    '###.########',
    '#....#######',
    '#.LL.###...#',
    '#.LL..L..L.#',
    '#.S..###...#',
    '############',
  ],
};
