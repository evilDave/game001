import type { GENERATION_CONFIG } from '../config/generation';
import type { Random } from '../random';
import type { Facing, LevelDefinition } from './level';

type GenerationConfig = typeof GENERATION_CONFIG;

interface Rect {
  col: number;
  row: number;
  width: number;
  depth: number;
}

const STEPS: { facing: Facing; dCol: number; dRow: number }[] = [
  { facing: 'north', dCol: 0, dRow: -1 },
  { facing: 'east', dCol: 1, dRow: 0 },
  { facing: 'south', dCol: 0, dRow: 1 },
  { facing: 'west', dCol: -1, dRow: 0 },
];

/**
 * Generate a random Level 0 map as grid data (decision 9), so it goes through the same parsing
 * and building as a hand-written level.
 */
export function generateLevel(
  name: string,
  config: GenerationConfig,
  random: Random,
): LevelDefinition {
  const { widthCells: cols, depthCells: rows } = config;
  const open: boolean[][] = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
  /** Inside the outer ring of wall. */
  const inBounds = (col: number, row: number) =>
    col >= 1 && row >= 1 && col <= cols - 2 && row <= rows - 2;
  const carve = (col: number, row: number) => {
    if (inBounds(col, row)) open[row][col] = true;
  };

  // Rooms and open areas, kept apart so they don't merge into one another.
  const regions: Rect[] = [];
  const overlaps = (r: Rect) =>
    regions.some(
      (o) =>
        r.col < o.col + o.width + config.roomGapCells &&
        o.col < r.col + r.width + config.roomGapCells &&
        r.row < o.row + o.depth + config.roomGapCells &&
        o.row < r.row + r.depth + config.roomGapCells,
    );
  const place = (count: number, minSize: number, maxSize: number): Rect[] => {
    const placed: Rect[] = [];
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < config.maxPlacementTries; attempt++) {
        const width = between(minSize, maxSize);
        const depth = between(minSize, maxSize);
        const rect = {
          col: between(1, cols - 1 - width),
          row: between(1, rows - 1 - depth),
          width,
          depth,
        };
        if (overlaps(rect)) continue;
        regions.push(rect);
        placed.push(rect);
        for (let r = rect.row; r < rect.row + depth; r++) {
          for (let c = rect.col; c < rect.col + width; c++) carve(c, r);
        }
        break;
      }
    }
    return placed;
  };

  const { openAreas, rooms, corridors, lights } = config;
  const areas = place(openAreas.count, openAreas.minSizeCells, openAreas.maxSizeCells);
  place(rooms.count, rooms.minSizeCells, rooms.maxSizeCells);

  // Pillars and short walls break up the open areas, kept off their edges.
  for (const area of areas) {
    for (let r = area.row + 1; r < area.row + area.depth - 1; r++) {
      for (let c = area.col + 1; c < area.col + area.width - 1; c++) {
        if (random() < openAreas.pillarShare) open[r][c] = false;
      }
    }
    for (let i = 0; i < openAreas.wallSegmentsPerArea; i++) {
      const length = between(openAreas.wallSegmentMinCells, openAreas.wallSegmentMaxCells);
      const across = random() < 0.5;
      const spanCols = across ? length : 1;
      const spanRows = across ? 1 : length;
      if (area.width - 2 < spanCols || area.depth - 2 < spanRows) continue;
      const c0 = between(area.col + 1, area.col + area.width - 1 - spanCols);
      const r0 = between(area.row + 1, area.row + area.depth - 1 - spanRows);
      for (let r = r0; r < r0 + spanRows; r++) {
        for (let c = c0; c < c0 + spanCols; c++) open[r][c] = false;
      }
    }
  }

  // Corridors: L-shaped, from the middle of one region to the middle of another.
  const middle = (r: Rect) => ({
    col: r.col + Math.floor(r.width / 2),
    row: r.row + Math.floor(r.depth / 2),
  });
  const corridor = (a: Rect, b: Rect) => {
    const from = middle(a);
    const to = middle(b);
    const elbow = random() < 0.5 ? { col: to.col, row: from.row } : { col: from.col, row: to.row };
    for (const [p, q] of [
      [from, elbow],
      [elbow, to],
    ]) {
      for (let c = Math.min(p.col, q.col); c <= Math.max(p.col, q.col); c++) {
        for (let r = Math.min(p.row, q.row); r <= Math.max(p.row, q.row); r++) carve(c, r);
      }
    }
  };
  const distance = (a: Rect, b: Rect) => {
    const p = middle(a);
    const q = middle(b);
    return Math.abs(p.col - q.col) + Math.abs(p.row - q.row);
  };

  // Join every region into one network (a minimum spanning tree), then add some loops.
  const joined = new Set<Rect>([regions[0]]);
  while (joined.size < regions.length) {
    let best: [Rect, Rect] | undefined;
    for (const a of joined) {
      for (const b of regions) {
        if (joined.has(b)) continue;
        if (!best || distance(a, b) < distance(best[0], best[1])) best = [a, b];
      }
    }
    if (!best) break;
    corridor(best[0], best[1]);
    joined.add(best[1]);
  }
  for (const region of regions) {
    if (random() >= corridors.loopShare) continue;
    const nearest = regions
      .filter((r) => r !== region)
      .sort((a, b) => distance(region, a) - distance(region, b))
      .slice(0, corridors.loopNearest);
    if (nearest.length > 0) corridor(region, pick(nearest));
  }

  // Dead ends: corridors leading off into nothing.
  const openCells = () => {
    const cells: { col: number; row: number }[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) if (open[row][col]) cells.push({ col, row });
    }
    return cells;
  };
  const before = openCells();
  for (let i = 0; i < corridors.deadEnds; i++) {
    let { col, row } = pick(before);
    const step = pick(STEPS);
    const length = between(corridors.deadEndMinCells, corridors.deadEndMaxCells);
    for (let n = 0; n < length && inBounds(col + step.dCol, row + step.dRow); n++) {
      col += step.dCol;
      row += step.dRow;
      carve(col, row);
    }
  }

  // Pillars and walls can cut off pockets: keep only what can be reached from the first region.
  const start = middle(regions[0]);
  open[start.row][start.col] = true;
  const reached = new Set<number>([start.row * cols + start.col]);
  const queue = [start];
  while (queue.length > 0) {
    const cell = queue.pop()!;
    for (const step of STEPS) {
      const col = cell.col + step.dCol;
      const row = cell.row + step.dRow;
      const key = row * cols + col;
      if (open[row]?.[col] && !reached.has(key)) {
        reached.add(key);
        queue.push({ col, row });
      }
    }
  }
  const floor = openCells().filter(({ col, row }) => reached.has(row * cols + col));
  for (const { col, row } of openCells()) {
    if (!reached.has(row * cols + col)) open[row][col] = false;
  }

  // Ceiling lights, spread evenly: visit the floor in random order and place a light wherever
  // none is too close. Then thin them out in a few dark patches.
  const shuffled = [...floor];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  let lit: { col: number; row: number }[] = [];
  for (const cell of shuffled) {
    const tooClose = lit.some(
      (l) =>
        Math.max(Math.abs(l.col - cell.col), Math.abs(l.row - cell.row)) < lights.minSpacingCells,
    );
    if (!tooClose) lit.push(cell);
  }
  for (let i = 0; i < lights.darkPatches; i++) {
    const centre = pick(floor);
    lit = lit.filter(
      (l) =>
        Math.hypot(l.col - centre.col, l.row - centre.row) > lights.darkPatchRadiusCells ||
        random() < lights.darkPatchKeepShare,
    );
  }

  // Start on a random open cell without a light, facing down the longest open stretch.
  const litKeys = new Set(lit.map((l) => l.row * cols + l.col));
  const spawn = pick(floor.filter((c) => !litKeys.has(c.row * cols + c.col)));
  const run = (dCol: number, dRow: number) => {
    let n = 0;
    while (open[spawn.row + dRow * (n + 1)]?.[spawn.col + dCol * (n + 1)]) n++;
    return n;
  };
  const facing = STEPS.reduce((best, s) =>
    run(s.dCol, s.dRow) > run(best.dCol, best.dRow) ? s : best,
  ).facing;

  const grid = open.map((line, row) =>
    line
      .map((isOpen, col) => {
        if (!isOpen) return '#';
        if (row === spawn.row && col === spawn.col) return 'S';
        return litKeys.has(row * cols + col) ? 'L' : '.';
      })
      .join(''),
  );

  return {
    name,
    cellSize: config.cellSizeMetres,
    ceilingHeight: config.ceilingHeightMetres,
    spawnFacing: facing,
    grid,
  };
}
