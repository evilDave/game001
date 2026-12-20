import { describe, expect, it } from 'vitest';
import {
  GENERATION_CONFIG,
  MULTIPLAYER_GENERATION_CONFIG,
  type GenerationConfig,
} from '../config/generation';
import { LEVELS } from '../config/levels';
import { createRandom } from '../random';
import { generateLevel } from './generate';
import { levelGeneration } from './levels';
import { cellCenter, isFloor, parseLevel } from './level';
import { STEPS } from './randomSpawn';
import { walkingDistances } from './walkingDistance';

/** How many maps to generate with each config, from seeds 0, 1, 2 and so on. */
const SEEDS = 50;

const generate = (config: GenerationConfig, seed: number) =>
  generateLevel('test', config, createRandom(seed));

describe.each([
  ['standard', GENERATION_CONFIG],
  ['multiplayer', MULTIPLAYER_GENERATION_CONFIG],
  ...LEVELS.slice(1).flatMap((level, i): [string, GenerationConfig][] => [
    [level.name, levelGeneration(i + 1, false)],
    [`${level.name} multiplayer`, levelGeneration(i + 1, true)],
  ]),
])('generateLevel with the %s config', (_, config) => {
  const seeds = Array.from({ length: SEEDS }, (_, seed) => seed);

  it.each(seeds)('makes a map that is the configured size, walled all round (seed %i)', (seed) => {
    const { grid } = generate(config, seed);
    expect(grid).toHaveLength(config.depthCells);
    for (const line of grid) expect(line).toHaveLength(config.widthCells);
    expect(grid[0]).toMatch(/^#+$/);
    expect(grid[grid.length - 1]).toMatch(/^#+$/);
    for (const line of grid) expect(line[0] + line[line.length - 1]).toBe('##');
  });

  it.each(seeds)('makes a map that parses as a level, sized as configured (seed %i)', (seed) => {
    const level = parseLevel(generate(config, seed));
    expect(level.cellSize).toBe(config.cellSizeMetres);
    expect(level.ceilingHeight).toBe(config.ceilingHeightMetres);
  });

  it.each(seeds)('makes every open cell reachable from the start (seed %i)', (seed) => {
    const level = parseLevel(generate(config, seed));
    const distances = walkingDistances(level, cellCenter(level, level.spawn));
    const unreachable: string[] = [];
    for (let row = 0; row < level.rows; row++) {
      for (let col = 0; col < level.cols; col++) {
        if (isFloor(level, col, row) && distances[row * level.cols + col] === Infinity)
          unreachable.push(`col ${col}, row ${row}`);
      }
    }
    expect(unreachable).toEqual([]);
  });

  it.each(seeds)('never puts two lights side by side (seed %i)', (seed) => {
    const { lights } = parseLevel(generate(config, seed));
    expect(lights.length).toBeGreaterThan(0);
    const tooClose: string[] = [];
    lights.forEach((a, i) => {
      for (const b of lights.slice(i + 1)) {
        const apart = Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
        if (apart < config.lights.minSpacingCells)
          tooClose.push(`col ${a.col}, row ${a.row} and col ${b.col}, row ${b.row}`);
      }
    });
    expect(tooClose).toEqual([]);
  });

  it.each(seeds)('makes as many dead panels as configured, none lit (seed %i)', (seed) => {
    const { lights, deadLights } = parseLevel(generate(config, seed));
    if (config.lights.deadShare === 0) expect(deadLights).toEqual([]);
    else expect(deadLights.length).toBeGreaterThan(0);
    const lit = new Set(lights.map((l) => `${l.col},${l.row}`));
    expect(deadLights.filter((d) => lit.has(`${d.col},${d.row}`))).toEqual([]);
  });

  it.each(seeds)('starts the player facing open floor (seed %i)', (seed) => {
    const level = parseLevel(generate(config, seed));
    const { spawn } = level;
    const ahead = STEPS.find((step) => step.facing === spawn.facing)!;
    expect(isFloor(level, spawn.col + ahead.dCol, spawn.row + ahead.dRow)).toBe(true);
  });

  it('makes the same map from the same seed, and a different one from another', () => {
    expect(generate(config, 1)).toEqual(generate(config, 1));
    expect(generate(config, 1).grid).not.toEqual(generate(config, 2).grid);
  });
});

describe('parseLevel', () => {
  it('reads a dead panel as floor with no light', () => {
    const level = parseLevel({
      name: 'dead',
      cellSize: 2,
      ceilingHeight: 2.7,
      spawnFacing: 'east',
      grid: ['#####', '#SdL#', '#####'],
    });
    expect(isFloor(level, 2, 1)).toBe(true);
    expect(level.deadLights).toEqual([{ col: 2, row: 1 }]);
    expect(level.lights).toEqual([{ col: 3, row: 1 }]);
  });
});
