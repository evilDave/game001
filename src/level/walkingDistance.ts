import { isFloor, type Level } from './level';

/**
 * How far it is to walk from `from` (x, z metres) to every floor cell, cell centre to cell
 * centre, metres, by the shortest route through the floor (4-neighbour steps). Indexed
 * row * cols + col; Infinity where it cannot be reached (and for walls).
 */
export function walkingDistances(
  level: Level,
  from: { x: number; z: number },
): Float64Array<ArrayBuffer> {
  const { cols, rows, cellSize } = level;
  const distances = new Float64Array(cols * rows).fill(Infinity);
  const startCol = Math.floor(from.x / cellSize);
  const startRow = rows - 1 - Math.floor(from.z / cellSize);
  if (!isFloor(level, startCol, startRow)) return distances;
  const start = startRow * cols + startCol;
  distances[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const col = index % cols;
    const row = Math.floor(index / cols);
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const c = col + dc;
      const r = row + dr;
      const next = r * cols + c;
      if (!isFloor(level, c, r) || distances[next] !== Infinity) continue;
      distances[next] = distances[index] + cellSize;
      queue.push(next);
    }
  }
  return distances;
}

/** The walking distance at x, z metres, from distances made by walkingDistances. */
export function walkingDistanceAt(
  level: Level,
  distances: Float64Array,
  at: { x: number; z: number },
): number {
  const col = Math.floor(at.x / level.cellSize);
  const row = level.rows - 1 - Math.floor(at.z / level.cellSize);
  if (!isFloor(level, col, row)) return Infinity;
  return distances[row * level.cols + col];
}
