import { describe, expect, it } from 'vitest';
import {
  GENERATION_CONFIG,
  MULTIPLAYER_GENERATION_CONFIG,
  type GenerationConfig,
} from '../config/generation';
import { LEVELS } from '../config/levels';
import { createRandom } from '../random';
import { generateLevel, shelvingCells } from './generate';
import { levelGeneration } from './levels';
import { cellCenter, isFloor, isShelving, parseLevel } from './level';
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

  it.each(seeds)('puts shelving only inside rooms, never against a wall (seed %i)', (seed) => {
    const { grid } = generate(config, seed);
    const touching: string[] = [];
    grid.forEach((line, row) => {
      for (let col = 0; col < line.length; col++) {
        if (line[col] !== 'H') continue;
        // Every cell round it, corners too, is in the same room: floor or shelving.
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (grid[row + dr][col + dc] === '#') touching.push(`col ${col}, row ${row}`);
          }
        }
      }
    });
    expect(touching).toEqual([]);
    const shelves = grid.join('').split('H').length - 1;
    if (config.shelving.roomShare === 0) expect(shelves).toBe(0);
  });

  it.each(seeds)('puts doors only on plain walls, one to a cell at most (seed %i)', (seed) => {
    const { grid, doors = [], chairRows = [] } = generate(config, seed);
    expect(doors.length).toBeLessThanOrEqual(config.doors.count);
    if (config.doors.count > 0) expect(doors.length).toBeGreaterThan(0);
    const cells = new Set<string>();
    const chairCells = new Set(chairRows.map((c) => `${c.col},${c.row}`));
    for (const door of doors) {
      const step = STEPS.find((s) => s.facing === door.side)!;
      expect(grid[door.row][door.col]).toMatch(/[.LdS]/);
      expect(grid[door.row + step.dRow][door.col + step.dCol]).toBe('#');
      const cell = `${door.col},${door.row}`;
      expect(cells.has(cell) || chairCells.has(cell)).toBe(false);
      cells.add(cell);
    }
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

  it('reads shelving as solid, and not as wall', () => {
    const level = parseLevel({
      name: 'shelving',
      cellSize: 2,
      ceilingHeight: 2.7,
      spawnFacing: 'east',
      grid: ['#####', '#SH.#', '#####'],
    });
    expect(isFloor(level, 2, 1)).toBe(false);
    expect(isShelving(level, 2, 1)).toBe(true);
    expect(isShelving(level, 0, 1)).toBe(false);
  });
});

describe('Level 2', () => {
  it('has shelving and doors on its maps, alone and multiplayer', () => {
    for (const multiplayer of [false, true]) {
      const { grid, doors } = generate(levelGeneration(2, multiplayer), 1);
      expect(grid.join('')).toContain('H');
      expect(doors?.length).toBeGreaterThan(0);
    }
  });
});

describe('rooms that repeat', () => {
  // One room shape, every room a stack room, unbroken rows: every row of shelving matches.
  const oneShape: GenerationConfig = {
    ...GENERATION_CONFIG,
    rooms: {
      ...GENERATION_CONFIG.rooms,
      count: 20,
      minSizeCells: 5,
      maxSizeCells: 9,
      templates: 1,
    },
    openAreas: { ...GENERATION_CONFIG.openAreas, count: 0 },
    shelving: { roomShare: 1, minInnerCells: 1, crossAisleEveryCells: 0 },
  };

  /** Each straight run of shelving: its length, and whether it runs along a row. */
  function shelvingRuns(grid: string[]): string[] {
    const seen = new Set<string>();
    const runs: string[] = [];
    grid.forEach((line, row) => {
      for (let col = 0; col < line.length; col++) {
        if (line[col] !== 'H' || seen.has(`${col},${row}`)) continue;
        const across = line[col + 1] === 'H';
        let length = 0;
        while (grid[row + (across ? 0 : length)]?.[col + (across ? length : 0)] === 'H') {
          seen.add(`${col + (across ? length : 0)},${row + (across ? 0 : length)}`);
          length++;
        }
        runs.push(`${length} ${across ? 'across' : 'down'}`);
      }
    });
    return runs;
  }

  it.each([0, 1, 2, 3, 4])(
    'stamps every room from one shape with the same shelving (seed %i)',
    (seed) => {
      const runs = shelvingRuns(generate(oneShape, seed).grid);
      expect(runs.length).toBeGreaterThan(1);
      expect(new Set(runs).size).toBe(1);
    },
  );
});

describe('shelvingCells', () => {
  const settings = { roomShare: 1, minInnerCells: 3, crossAisleEveryCells: 5 };
  const room = { col: 10, row: 20, width: 7, depth: 5 };

  it('puts rows inside the edge cells, with an aisle between them', () => {
    const cells = shelvingCells(room, { alongCols: true }, settings);
    const rows = [...new Set(cells.map((c) => c.row))].sort((a, b) => a - b);
    expect(rows).toEqual([21, 23]);
    for (const { col, row } of cells) {
      expect(col).toBeGreaterThan(room.col);
      expect(col).toBeLessThan(room.col + room.width - 1);
      expect(row).toBeGreaterThan(room.row);
      expect(row).toBeLessThan(room.row + room.depth - 1);
    }
    expect(cells.filter((c) => c.row === 21).map((c) => c.col)).toEqual([11, 12, 13, 14, 15]);
  });

  it('runs rows along the rows instead when asked', () => {
    const cells = shelvingCells(room, { alongCols: false }, settings);
    expect([...new Set(cells.map((c) => c.col))].sort((a, b) => a - b)).toEqual([11, 13, 15]);
  });

  it('breaks long rows with a cross-aisle', () => {
    const long = { col: 0, row: 0, width: 14, depth: 5 };
    const cols = shelvingCells(long, { alongCols: true }, settings)
      .filter((c) => c.row === 1)
      .map((c) => c.col);
    expect(cols).toEqual([1, 2, 3, 4, 5, 7, 8, 9, 10, 11]);
  });

  it('leaves a room too small for shelving empty', () => {
    expect(
      shelvingCells({ col: 0, row: 0, width: 4, depth: 9 }, { alongCols: true }, settings),
    ).toEqual([]);
  });
});
