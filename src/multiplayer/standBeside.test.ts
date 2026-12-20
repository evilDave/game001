import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME } from '../config/theme';
import { parseLevel } from '../level/level';
import { standBeside } from './standBeside';

const room = (chairRows = false) =>
  parseLevel(
    {
      name: 'room',
      cellSize: 2,
      ceilingHeight: 2.7,
      spawnFacing: 'east',
      grid: ['#####', '#S..#', '#...#', '#...#', '#####'],
      chairRows: chairRows
        ? [
            { col: 1, row: 1, side: 'west', facesWall: false },
            { col: 1, row: 2, side: 'west', facesWall: false },
            { col: 1, row: 3, side: 'west', facesWall: false },
          ]
        : [],
    },
    DEFAULT_THEME,
  );

describe('standBeside', () => {
  // The host stands in the middle column, facing north. The first spot tried is to their right;
  // with that taken, the next is to their left: open floor, but where chairs stand along the
  // west wall when there are some.
  const host = { x: 4, z: 4, yaw: 0 };

  it('puts the next player to the left, without chairs there', () => {
    const level = room();
    const second = standBeside(level, host, [standBeside(level, host)]);
    expect(second.x).toBeCloseTo(2.5);
  });

  it('never puts a player inside a row of chairs', () => {
    const level = room(true);
    const second = standBeside(level, host, [standBeside(level, host)]);
    expect(second.x).not.toBeCloseTo(2.5);
  });
});
