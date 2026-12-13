import { isFloor, type Level } from './level';

/** A point on the floor, metres in world space. */
interface FloorPoint {
  x: number;
  z: number;
}

/**
 * True if the straight line between two points on the floor crosses only open cells. It steps
 * from cell to cell along the line, so it never skips one. Where the line passes exactly through
 * the corner between cells, both cells beside the corner must be open: two walls that only touch
 * at a corner cannot be seen through.
 */
export function hasLineOfSight(level: Level, from: FloorPoint, to: FloorPoint): boolean {
  // Grid coordinates: x in columns, y in rows (rows count southwards from the north edge).
  const x0 = from.x / level.cellSize;
  const y0 = level.rows - from.z / level.cellSize;
  const x1 = to.x / level.cellSize;
  const y1 = level.rows - to.z / level.cellSize;
  let col = Math.floor(x0);
  let row = Math.floor(y0);
  const endCol = Math.floor(x1);
  const endRow = Math.floor(y1);
  if (!isFloor(level, col, row)) return false;

  const dx = x1 - x0;
  const dy = y1 - y0;
  const stepCol = Math.sign(dx);
  const stepRow = Math.sign(dy);
  // How far along the line (0 to 1) each step across a column or row boundary takes.
  const deltaCol = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const deltaRow = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  // Where along the line the next column and row boundaries are crossed.
  let nextCol = dx > 0 ? (col + 1 - x0) / dx : dx < 0 ? (x0 - col) / -dx : Infinity;
  let nextRow = dy > 0 ? (row + 1 - y0) / dy : dy < 0 ? (y0 - row) / -dy : Infinity;

  const maxSteps = Math.abs(endCol - col) + Math.abs(endRow - row);
  for (let i = 0; i < maxSteps && (col !== endCol || row !== endRow); i++) {
    if (nextCol === nextRow) {
      // Exactly through a corner: both cells beside it must be open.
      if (!isFloor(level, col + stepCol, row) || !isFloor(level, col, row + stepRow)) return false;
      col += stepCol;
      row += stepRow;
      nextCol += deltaCol;
      nextRow += deltaRow;
    } else if (nextCol < nextRow) {
      col += stepCol;
      nextCol += deltaCol;
    } else {
      row += stepRow;
      nextRow += deltaRow;
    }
    if (!isFloor(level, col, row)) return false;
  }
  return true;
}
