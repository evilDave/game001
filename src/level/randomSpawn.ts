import type { Random } from '../random';
import type { Facing, LevelDefinition } from './level';

/** The four ways to step from a cell to its neighbour, and which way each faces. */
export const STEPS: { facing: Facing; dCol: number; dRow: number }[] = [
  { facing: 'north', dCol: 0, dRow: -1 },
  { facing: 'east', dCol: 1, dRow: 0 },
  { facing: 'south', dCol: 0, dRow: 1 },
  { facing: 'west', dCol: -1, dRow: 0 },
];

/**
 * `def` with the player starting on a random open cell without a light (any start it already
 * had is cleared), facing down the longest open stretch from there. Used for generated and
 * hand-made maps alike, so each round starts somewhere new.
 */
export function withRandomSpawn(def: LevelDefinition, random: Random): LevelDefinition {
  const grid = def.grid.map((line) => line.replaceAll('S', '.'));
  const isOpen = (col: number, row: number) => {
    const char = grid[row]?.[col];
    return char !== undefined && char !== '#';
  };
  const candidates: { col: number; row: number }[] = [];
  grid.forEach((line, row) => {
    for (let col = 0; col < line.length; col++)
      if (line[col] === '.') candidates.push({ col, row });
  });
  const spawn = candidates[Math.floor(random() * candidates.length)];
  const run = (dCol: number, dRow: number) => {
    let n = 0;
    while (isOpen(spawn.col + dCol * (n + 1), spawn.row + dRow * (n + 1))) n++;
    return n;
  };
  const facing = STEPS.reduce((best, s) =>
    run(s.dCol, s.dRow) > run(best.dCol, best.dRow) ? s : best,
  ).facing;
  grid[spawn.row] =
    grid[spawn.row].slice(0, spawn.col) + 'S' + grid[spawn.row].slice(spawn.col + 1);
  return { ...def, spawnFacing: facing, grid };
}
