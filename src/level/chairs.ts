import type { ChairsTheme, PropKind, PropPart } from '../config/theme';
import { facingToYaw, type Facing, type Level } from './level';

/**
 * One cell's length of a row of joined chairs, standing along one edge of the cell with a wall
 * behind that edge (design decision 43). Rows in neighbouring cells meet as one long row.
 */
export interface ChairRow {
  /** The cell the row stands in. */
  col: number;
  row: number;
  /** The cell edge the row stands along: there is a wall beyond it. */
  side: Facing;
  /** Whether the seats are turned to face the wall, instead of the room. */
  facesWall: boolean;
}

/** A rectangle on the floor, metres. */
export interface FloorRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** How deep a row is, from its front to its back, metres. */
function rowDepth(theme: ChairsTheme): number {
  return theme.seat.depthMetres + theme.back.thicknessMetres;
}

/** How far a row stands out from its wall, metres (the floor it takes up). */
function rowReach(theme: ChairsTheme, facesWall: boolean): number {
  return (facesWall ? theme.facingWallGapMetres : theme.wallGapMetres) + rowDepth(theme);
}

/** Where a row stands: the middle of its floor, and its yaw (its seats face along -z turned by it). */
export function chairRowPlacement(
  level: Level,
  chairs: ChairRow,
  theme: ChairsTheme,
): { x: number; z: number; yaw: number } {
  const s = level.cellSize;
  const centreX = (chairs.col + 0.5) * s;
  const centreZ = (level.rows - chairs.row - 0.5) * s;
  const gap = chairs.facesWall ? theme.facingWallGapMetres : theme.wallGapMetres;
  // From the cell's middle out to the middle of the row, towards the wall.
  const out = s / 2 - gap - rowDepth(theme) / 2;
  const toWall = facingToYaw(chairs.side);
  return {
    x: centreX + Math.sin(toWall) * out,
    z: centreZ + Math.cos(toWall) * out,
    // Its back (+z) to the wall, or turned round to face it.
    yaw: chairs.facesWall ? toWall + Math.PI : toWall,
  };
}

/** The floor a row takes up, from its wall out to its front or back, along its cell's edge. */
export function chairRowFootprint(level: Level, chairs: ChairRow, theme: ChairsTheme): FloorRect {
  const s = level.cellSize;
  const minX = chairs.col * s;
  const minZ = (level.rows - chairs.row - 1) * s;
  const rect = { minX, maxX: minX + s, minZ, maxZ: minZ + s };
  const reach = rowReach(theme, chairs.facesWall);
  // North is +z, east is +x.
  if (chairs.side === 'north') rect.minZ = rect.maxZ - reach;
  if (chairs.side === 'south') rect.maxZ = rect.minZ + reach;
  if (chairs.side === 'east') rect.minX = rect.maxX - reach;
  if (chairs.side === 'west') rect.maxX = rect.minX + reach;
  return rect;
}

/** Whether (x, z) is within `margin` metres of `rect`. */
export function isNear(rect: FloorRect, x: number, z: number, margin: number): boolean {
  return (
    x > rect.minX - margin &&
    x < rect.maxX + margin &&
    z > rect.minZ - margin &&
    z < rect.maxZ + margin
  );
}

/**
 * One cell's length of row, `lengthMetres` long, as the simple shapes office objects are made of:
 * its middle on the floor at the origin, the seats facing -z and their backs at +z.
 */
export function chairRowKind(theme: ChairsTheme, lengthMetres: number): PropKind {
  const { seat, back, frame, seatsPerCell } = theme;
  const depth = rowDepth(theme);
  const pitch = lengthMetres / seatsPerCell;
  const parts: PropPart[] = [];
  for (let i = 0; i < seatsPerCell; i++) {
    const x = -lengthMetres / 2 + pitch * (i + 0.5);
    parts.push(
      {
        shape: 'box',
        sizeMetres: [seat.widthMetres, seat.thicknessMetres, seat.depthMetres],
        positionMetres: [
          x,
          seat.heightMetres - seat.thicknessMetres / 2,
          -depth / 2 + seat.depthMetres / 2,
        ],
        color: seat.color,
      },
      {
        shape: 'box',
        sizeMetres: [seat.widthMetres, back.heightMetres, back.thicknessMetres],
        positionMetres: [
          x,
          seat.heightMetres + back.heightMetres / 2,
          depth / 2 - back.thicknessMetres / 2,
        ],
        color: back.color,
      },
    );
  }
  const beamTop = seat.heightMetres - seat.thicknessMetres;
  parts.push({
    shape: 'box',
    sizeMetres: [lengthMetres, frame.beamSizeMetres, frame.beamSizeMetres],
    positionMetres: [0, beamTop - frame.beamSizeMetres / 2, 0],
    color: frame.color,
  });
  const legHeight = beamTop - frame.beamSizeMetres;
  for (const end of [-1, 1]) {
    parts.push({
      shape: 'box',
      sizeMetres: [frame.legWidthMetres, legHeight, seat.depthMetres],
      positionMetres: [end * (lengthMetres / 2 - frame.legInsetMetres), legHeight / 2, 0],
      color: frame.color,
    });
  }
  return { message: '', parts };
}

/** A row's size as a box, for colliding with it: [along, up, deep], metres. */
export function chairRowSize(theme: ChairsTheme, lengthMetres: number): [number, number, number] {
  return [lengthMetres, theme.seat.heightMetres + theme.back.heightMetres, rowDepth(theme)];
}
