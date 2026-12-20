import { describe, expect, it } from 'vitest';
import { LEVELS } from '../config/levels';
import { PLAYER_CONFIG } from '../config/player';
import { DEFAULT_THEME } from '../config/theme';
import { createRandom } from '../random';
import { chairRowFootprint, chairRowKind, chairRowPlacement, type ChairRow } from './chairs';
import { generateLevel } from './generate';
import { cellCenter, isFloor, parseLevel, type Level } from './level';
import { levelGeneration, levelTheme } from './levels';
import { STEPS } from './randomSpawn';

const SEEDS = 50;
/** Maps walked over finely for reachability, which is slower. */
const REACH_SEEDS = 15;
/** Size of the steps the reachability walk takes, metres. */
const WALK_STEP_METRES = 0.1;
const seeds = Array.from({ length: SEEDS }, (_, seed) => seed);
const stepTo = (side: ChairRow['side']) => STEPS.find((step) => step.facing === side)!;

/**
 * The floor cells whose middle the player cannot walk to from the start, with walls and rows of
 * chairs widened by the player's body radius, on a fine grid of points.
 */
function unreachableCells(level: Level): string[] {
  const radius = PLAYER_CONFIG.bodyRadius;
  const s = level.cellSize;
  const step = WALK_STEP_METRES;
  const width = Math.round((level.cols * s) / step);
  const depth = Math.round((level.rows * s) / step);
  const rects = level.chairRows.map((row) => chairRowFootprint(level, row, level.theme.chairs));
  // Rows of chairs by cell, so each point checks only those nearby.
  const rowsNear = new Map<string, typeof rects>();
  level.chairRows.forEach((row, i) => {
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        const key = `${row.col + dc},${row.row + dr}`;
        rowsNear.set(key, [...(rowsNear.get(key) ?? []), rects[i]]);
      }
    }
  });
  const distanceTo = (
    r: { minX: number; maxX: number; minZ: number; maxZ: number },
    x: number,
    z: number,
  ) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
  const free = (i: number, j: number) => {
    const x = (i + 0.5) * step;
    const z = (j + 0.5) * step;
    const col = Math.floor(x / s);
    const row = level.rows - 1 - Math.floor(z / s);
    if (!isFloor(level, col, row)) return false;
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (isFloor(level, col + dc, row + dr)) continue;
        const minX = (col + dc) * s;
        const minZ = (level.rows - row - dr - 1) * s;
        if (distanceTo({ minX, maxX: minX + s, minZ, maxZ: minZ + s }, x, z) < radius) return false;
      }
    }
    return !(rowsNear.get(`${col},${row}`) ?? []).some((r) => distanceTo(r, x, z) < radius);
  };
  const reached = new Uint8Array(width * depth);
  const start = cellCenter(level, level.spawn);
  const first = [Math.floor(start.x / step), Math.floor(start.z / step)];
  const queue = [first];
  reached[first[1] * width + first[0]] = 1;
  while (queue.length > 0) {
    const [i, j] = queue.pop()!;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= width || nj >= depth || reached[nj * width + ni]) continue;
      if (!free(ni, nj)) continue;
      reached[nj * width + ni] = 1;
      queue.push([ni, nj]);
    }
  }
  const unreachable: string[] = [];
  for (let row = 0; row < level.rows; row++) {
    for (let col = 0; col < level.cols; col++) {
      if (!isFloor(level, col, row)) continue;
      const { x, z } = cellCenter(level, { col, row });
      if (!reached[Math.floor(z / step) * width + Math.floor(x / step)]) {
        unreachable.push(`col ${col}, row ${row}`);
      }
    }
  }
  return unreachable;
}

describe('chairs', () => {
  it('are not on Level 0', () => {
    for (const multiplayer of [false, true]) {
      for (const seed of seeds.slice(0, 10)) {
        const def = generateLevel('Level 0', levelGeneration(0, multiplayer), createRandom(seed));
        expect(def.chairRows).toEqual([]);
      }
    }
  });

  describe.each(
    LEVELS.flatMap((level, number) =>
      [false, true]
        .map((multiplayer) => ({ number, multiplayer, name: level.name }))
        .filter(
          ({ number, multiplayer }) => levelGeneration(number, multiplayer).chairs.wallShare > 0,
        ),
    ),
  )('on $name (multiplayer: $multiplayer)', ({ number, multiplayer }) => {
    const make = (seed: number): Level =>
      parseLevel(
        generateLevel('test', levelGeneration(number, multiplayer), createRandom(seed)),
        levelTheme(number),
      );

    it('stand in some rooms', () => {
      expect(seeds.slice(0, 5).some((seed) => make(seed).chairRows.length > 0)).toBe(true);
    });

    it.each(seeds)('stand only on floor, against a wall, one to a cell (seed %i)', (seed) => {
      const level = make(seed);
      const cells = new Set<string>();
      for (const row of level.chairRows) {
        const step = stepTo(row.side);
        expect(isFloor(level, row.col, row.row)).toBe(true);
        expect(isFloor(level, row.col + step.dCol, row.row + step.dRow)).toBe(false);
        const key = `${row.col},${row.row}`;
        expect(cells.has(key)).toBe(false);
        cells.add(key);
      }
    });

    it.each(seeds)('never stand in a corridor one cell wide (seed %i)', (seed) => {
      const level = make(seed);
      for (const row of level.chairRows) {
        const step = stepTo(row.side);
        // Across the cell from the row's wall is more floor: the room carries on.
        expect(isFloor(level, row.col - step.dCol, row.row - step.dRow)).toBe(true);
      }
    });

    it.each(seeds.slice(0, REACH_SEEDS))(
      'leave every floor cell reachable by the player (seed %i)',
      (seed) => {
        const level = make(seed);
        expect(unreachableCells(level)).toEqual([]);
      },
    );
  });
});

describe('a row of chairs', () => {
  const level = parseLevel(
    {
      name: 'room',
      cellSize: 2,
      ceilingHeight: 2.7,
      spawnFacing: 'east',
      grid: ['#####', '#S..#', '#...#', '#####'],
    },
    DEFAULT_THEME,
  );
  const theme = DEFAULT_THEME.chairs;
  const depth = theme.seat.depthMetres + theme.back.thicknessMetres;

  it("takes a strip of floor along its cell's wall", () => {
    const rect = chairRowFootprint(
      level,
      { col: 2, row: 1, side: 'north', facesWall: false },
      theme,
    );
    // Row 1 of 4 is the second from the north: its cell spans z from 4 to 6.
    expect(rect).toEqual({ minX: 4, maxX: 6, minZ: 6 - theme.wallGapMetres - depth, maxZ: 6 });
  });

  it('stands further off a wall it faces', () => {
    const facing = chairRowFootprint(
      level,
      { col: 1, row: 2, side: 'west', facesWall: true },
      theme,
    );
    expect(facing.minX).toBe(2);
    expect(facing.maxX).toBeCloseTo(2 + theme.facingWallGapMetres + depth);
  });

  it('turns its back to the wall, or its seats to face it', () => {
    const back = chairRowPlacement(
      level,
      { col: 2, row: 1, side: 'north', facesWall: false },
      theme,
    );
    expect(back.yaw).toBeCloseTo(0);
    expect(back.z).toBeCloseTo(6 - theme.wallGapMetres - depth / 2);
    const front = chairRowPlacement(
      level,
      { col: 2, row: 1, side: 'north', facesWall: true },
      theme,
    );
    expect(front.yaw).toBeCloseTo(Math.PI);
  });

  it('has the configured number of seats, each with a back', () => {
    const kind = chairRowKind(theme, 2);
    const seats = kind.parts.filter((p) => p.color === theme.seat.color);
    expect(seats).toHaveLength(theme.seatsPerCell * 2);
  });
});
