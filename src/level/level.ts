/**
 * Levels are described as grid data: rows of characters, one character per cell.
 * The same format can be produced by a generator or written by hand.
 *
 * Legend:
 *   #  wall (solid)
 *   .  floor
 *   L  floor with a ceiling light above it
 *   d  floor with a dead ceiling light above it: the panel is there, but gives no light
 *   H  shelving, floor to ceiling: solid like a wall, but drawn as shelves full of boxes
 *   S  floor where the player starts (exactly one per level)
 *
 * Row 0 is the north edge of the map. Cells outside the grid count as walls.
 */

import { DEFAULT_THEME, type LevelTheme } from '../config/theme';
import { deepMerge, type DeepPartial } from '../deepMerge';
import type { ChairRow } from './chairs';
import type { WallDoor } from './doors';

export type Facing = 'north' | 'east' | 'south' | 'west';

export interface LevelDefinition {
  name: string;
  /** Width and depth of one grid cell, in metres. */
  cellSize: number;
  /** Floor-to-ceiling height, in metres. */
  ceilingHeight: number;
  /** The direction the player faces at the start. */
  spawnFacing: Facing;
  /** Changes to the level's look and sound (by default DEFAULT_THEME) for this map. */
  theme?: DeepPartial<LevelTheme>;
  grid: string[];
  /**
   * Rows of chairs, each along one edge of a floor cell with a wall beyond it. Listed beside the
   * grid rather than in it, as a row sits on a cell's edge and faces one way.
   */
  chairRows?: ChairRow[];
  /** Doors to nowhere, each flat against the wall along one edge of a floor cell. */
  doors?: WallDoor[];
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
  /** Ceiling light panels that give no light. */
  deadLights: GridPosition[];
  chairRows: ChairRow[];
  /** shelving[row][col] is true where the cell is shelving (solid, as a wall is). */
  shelving: boolean[][];
  doors: WallDoor[];
  spawn: GridPosition & { facing: Facing };
  /** The full theme: the level's theme (DEFAULT_THEME by default) with this map's changes. */
  theme: LevelTheme;
}

const FLOOR_CHARS = new Set(['.', 'L', 'd', 'S']);
const SHELVING_CHAR = 'H';
const KNOWN_CHARS = new Set(['#', SHELVING_CHAR, ...FLOOR_CHARS]);

/** Whether a grid character is a cell the player can stand in. */
export function isFloorChar(char: string | undefined): boolean {
  return char !== undefined && FLOOR_CHARS.has(char);
}

/** Parse `def` into a level, looking and sounding as `theme` (the level's) with def's changes. */
export function parseLevel(def: LevelDefinition, theme: LevelTheme = DEFAULT_THEME): Level {
  const rows = def.grid.length;
  const cols = def.grid[0]?.length ?? 0;
  if (rows === 0 || cols === 0) throw new Error(`Level "${def.name}": the grid is empty`);

  const floor: boolean[][] = [];
  const shelving: boolean[][] = [];
  const lights: GridPosition[] = [];
  const deadLights: GridPosition[] = [];
  let spawn: GridPosition | undefined;

  def.grid.forEach((line, row) => {
    if (line.length !== cols) {
      throw new Error(`Level "${def.name}": row ${row} has ${line.length} cells, expected ${cols}`);
    }
    shelving.push([...line].map((char) => char === SHELVING_CHAR));
    floor.push(
      [...line].map((char, col) => {
        if (!KNOWN_CHARS.has(char)) {
          throw new Error(`Level "${def.name}": unknown cell "${char}" at row ${row}, col ${col}`);
        }
        if (char === 'L') lights.push({ col, row });
        if (char === 'd') deadLights.push({ col, row });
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
    deadLights,
    chairRows: def.chairRows ?? [],
    shelving,
    doors: def.doors ?? [],
    spawn: { ...spawn, facing: def.spawnFacing },
    theme: deepMerge(theme, def.theme),
  };
}

export function isFloor(level: Level, col: number, row: number): boolean {
  return level.floor[row]?.[col] ?? false;
}

/** Whether the cell is shelving: solid, but drawn as shelves rather than wall. */
export function isShelving(level: Level, col: number, row: number): boolean {
  return level.shelving[row]?.[col] ?? false;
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
