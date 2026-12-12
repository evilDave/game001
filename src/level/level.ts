/**
 * Levels are described as grid data: rows of characters, one character per cell.
 * The same format can be produced by a generator or written by hand.
 *
 * Legend:
 *   #  wall (solid)
 *   .  floor
 *   L  floor with a ceiling light above it
 *   S  floor where the player starts (exactly one per level)
 *
 * Row 0 is the north edge of the map. Cells outside the grid count as walls.
 */

import { DEFAULT_THEME, type LevelTheme } from '../config/theme';
import { deepMerge, type DeepPartial } from '../deepMerge';

export type Facing = 'north' | 'east' | 'south' | 'west';

export interface LevelDefinition {
  name: string;
  /** Width and depth of one grid cell, in metres. */
  cellSize: number;
  /** Floor-to-ceiling height, in metres. */
  ceilingHeight: number;
  /** The direction the player faces at the start. */
  spawnFacing: Facing;
  /** Changes to the default look and sound (DEFAULT_THEME) for this level. */
  theme?: DeepPartial<LevelTheme>;
  grid: string[];
}

export interface GridPosition {
  col: number;
  row: number;
}

export interface Level {
  name: string;
  cellSize: number;
  ceilingHeight: number;
  cols: number;
  rows: number;
  /** floor[row][col] is true where the cell is walkable. */
  floor: boolean[][];
  lights: GridPosition[];
  spawn: GridPosition & { facing: Facing };
  /** The full theme: DEFAULT_THEME with this level's changes applied. */
  theme: LevelTheme;
}

const FLOOR_CHARS = new Set(['.', 'L', 'S']);
const KNOWN_CHARS = new Set(['#', ...FLOOR_CHARS]);

export function parseLevel(def: LevelDefinition): Level {
  const rows = def.grid.length;
  const cols = def.grid[0]?.length ?? 0;
  if (rows === 0 || cols === 0) throw new Error(`Level "${def.name}": the grid is empty`);

  const floor: boolean[][] = [];
  const lights: GridPosition[] = [];
  let spawn: GridPosition | undefined;

  def.grid.forEach((line, row) => {
    if (line.length !== cols) {
      throw new Error(`Level "${def.name}": row ${row} has ${line.length} cells, expected ${cols}`);
    }
    floor.push(
      [...line].map((char, col) => {
        if (!KNOWN_CHARS.has(char)) {
          throw new Error(`Level "${def.name}": unknown cell "${char}" at row ${row}, col ${col}`);
        }
        if (char === 'L') lights.push({ col, row });
        if (char === 'S') {
          if (spawn) throw new Error(`Level "${def.name}": more than one spawn point`);
          spawn = { col, row };
        }
        return FLOOR_CHARS.has(char);
      }),
    );
  });

  if (!spawn) throw new Error(`Level "${def.name}": no spawn point (S)`);

  return {
    name: def.name,
    cellSize: def.cellSize,
    ceilingHeight: def.ceilingHeight,
    cols,
    rows,
    floor,
    lights,
    spawn: { ...spawn, facing: def.spawnFacing },
    theme: deepMerge(DEFAULT_THEME, def.theme),
  };
}

export function isFloor(level: Level, col: number, row: number): boolean {
  return level.floor[row]?.[col] ?? false;
}

/** World-space x/z of a cell's centre. North (row 0) is +z; east (higher col) is +x. */
export function cellCenter(level: Level, { col, row }: GridPosition): { x: number; z: number } {
  return {
    x: (col + 0.5) * level.cellSize,
    z: (level.rows - row - 0.5) * level.cellSize,
  };
}

/** Yaw in radians for a facing. Yaw 0 looks along +z (north); positive turns toward +x (east). */
export function facingToYaw(facing: Facing): number {
  return { north: 0, east: Math.PI / 2, south: Math.PI, west: -Math.PI / 2 }[facing];
}
