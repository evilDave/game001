import type { GenerationConfig } from '../config/generation';
import type { Random } from '../random';
import type { ChairRow } from './chairs';
import type { WallDoor } from './doors';
import type { LevelDefinition } from './level';
import { STEPS, withRandomSpawn } from './randomSpawn';

interface Rect {
  col: number;
  row: number;
  width: number;
  depth: number;
  /** The room template it was stamped from, if rooms repeat. */
  template?: RoomTemplate;
}

/**
 * A room shape that rooms are stamped from, so they repeat (design decision 45): its size and,
 * if it is a stack room, which way its rows of shelving run.
 */
interface RoomTemplate {
  width: number;
  depth: number;
  shelving?: Shelving;
}

/** A stack room's shelving: whether its rows run along the columns (east to west) or the rows. */
interface Shelving {
  alongCols: boolean;
}

/**
 * Generate a random map of a level as grid data (decision 9), so it goes through the same parsing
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
  const place = (
    count: number,
    minSize: number,
    maxSize: number,
    templates: RoomTemplate[] = [],
  ): Rect[] => {
    const placed: Rect[] = [];
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < config.maxPlacementTries; attempt++) {
        const template = templates.length > 0 ? pick(templates) : undefined;
        const width = template?.width ?? between(minSize, maxSize);
        const depth = template?.depth ?? between(minSize, maxSize);
        const rect: Rect = {
          col: between(1, cols - 1 - width),
          row: between(1, rows - 1 - depth),
          width,
          depth,
          template,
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

  const { openAreas, rooms, corridors, lights, chairs, shelving, doors } = config;
  // A stack room's shelving, or none: by chance, its rows along the room's longer side (either
  // way if it is square). No random numbers are drawn when there is no shelving.
  const drawShelving = (width: number, depth: number): Shelving | undefined => {
    if (shelving.roomShare <= 0 || random() >= shelving.roomShare) return undefined;
    return { alongCols: width === depth ? random() < 0.5 : width > depth };
  };
  // Room templates, drawn before any room, so their copies match. None unless rooms repeat.
  const templates: RoomTemplate[] = [];
  for (let i = 0; i < rooms.templates; i++) {
    const width = between(rooms.minSizeCells, rooms.maxSizeCells);
    const depth = between(rooms.minSizeCells, rooms.maxSizeCells);
    templates.push({ width, depth, shelving: drawShelving(width, depth) });
  }
  const areas = place(openAreas.count, openAreas.minSizeCells, openAreas.maxSizeCells);
  const roomRects = place(rooms.count, rooms.minSizeCells, rooms.maxSizeCells, templates);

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
  for (const { col, row } of openCells()) {
    if (!reached.has(row * cols + col)) open[row][col] = false;
  }

  // Shelving in stack rooms. It stands only inside a room's edge cells, which stay clear, so
  // every way in meets the clear edge and every aisle opens onto it: nothing is cut off.
  const shelves = new Set<number>();
  for (const room of roomRects) {
    const layout = room.template ? room.template.shelving : drawShelving(room.width, room.depth);
    if (!layout) continue;
    for (const { col, row } of shelvingCells(room, layout, shelving)) {
      open[row][col] = false;
      shelves.add(row * cols + col);
    }
  }
  const floor = openCells();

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

  // Some panels are dead: there, but giving no light. No random numbers are drawn for this
  // when there are none, so a level without dead panels makes the same maps as before them.
  const dead = new Set<number>();
  if (lights.deadShare > 0) {
    lit = lit.filter((l) => {
      if (random() >= lights.deadShare) return true;
      dead.add(l.row * cols + l.col);
      return false;
    });
  }

  const litKeys = new Set(lit.map((l) => l.row * cols + l.col));
  const grid = open.map((line, row) =>
    line
      .map((isOpen, col) => {
        if (!isOpen) return shelves.has(row * cols + col) ? 'H' : '#';
        const key = row * cols + col;
        return litKeys.has(key) ? 'L' : dead.has(key) ? 'd' : '.';
      })
      .join(''),
  );

  // Rows of chairs along room walls. No random numbers are drawn for them when there are none,
  // so a level without chairs makes the same maps as before them.
  const chairRows = chairs.wallShare > 0 ? placeChairs(roomRects, open, chairs, random) : [];

  // Doors to nowhere, on plain walls. None drawn when there are none, as for the chairs.
  const isPlainWall = (col: number, row: number) =>
    !open[row][col] && !shelves.has(row * cols + col);
  const wallDoors =
    doors.count > 0
      ? placeDoors(floor, isPlainWall, chairRows, doors.count, config.maxPlacementTries, random)
      : [];

  // Start somewhere random, facing down the longest open stretch.
  return withRandomSpawn(
    {
      name,
      cellSize: config.cellSizeMetres,
      ceilingHeight: config.ceilingHeightMetres,
      spawnFacing: 'north', // Replaced by withRandomSpawn.
      grid,
      chairRows,
      doors: wallDoors,
    },
    random,
  );
}

/**
 * The cells of a stack room's shelving (design decision 45): rows one cell thick across the
 * room's inner cells (inside its edge cells), along its columns or its rows, with a one-cell
 * aisle between rows, each row broken by a one-cell cross-aisle every `crossAisleEveryCells`. A
 * room whose inner part is narrower than `minInnerCells` gets none.
 */
export function shelvingCells(
  room: { col: number; row: number; width: number; depth: number },
  layout: { alongCols: boolean },
  settings: GenerationConfig['shelving'],
): { col: number; row: number }[] {
  const innerWidth = room.width - 2;
  const innerDepth = room.depth - 2;
  if (Math.min(innerWidth, innerDepth) < settings.minInnerCells) return [];
  // `length` runs along each row of shelving, `across` from one row to the next.
  const length = layout.alongCols ? innerWidth : innerDepth;
  const across = layout.alongCols ? innerDepth : innerWidth;
  const every = settings.crossAisleEveryCells;
  const cells: { col: number; row: number }[] = [];
  for (let a = 0; a < across; a += 2) {
    for (let l = 0; l < length; l++) {
      if (every > 0 && (l + 1) % (every + 1) === 0) continue;
      cells.push(
        layout.alongCols
          ? { col: room.col + 1 + l, row: room.row + 1 + a }
          : { col: room.col + 1 + a, row: room.row + 1 + l },
      );
    }
  }
  return cells;
}

/**
 * Doors to nowhere (design decision 45): each on an edge of a random floor cell with a plain wall
 * beyond it, at most one to a cell and none in a cell with a row of chairs.
 */
function placeDoors(
  floor: { col: number; row: number }[],
  isPlainWall: (col: number, row: number) => boolean,
  chairRows: ChairRow[],
  count: number,
  maxTries: number,
  random: Random,
): WallDoor[] {
  const taken = new Set(chairRows.map((c) => `${c.col},${c.row}`));
  const doors: WallDoor[] = [];
  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < maxTries; attempt++) {
      const { col, row } = floor[Math.floor(random() * floor.length)];
      const step = STEPS[Math.floor(random() * STEPS.length)];
      const key = `${col},${row}`;
      if (taken.has(key) || !isPlainWall(col + step.dCol, row + step.dRow)) continue;
      taken.add(key);
      doors.push({ col, row, side: step.facing });
      break;
    }
  }
  return doors;
}

/**
 * Rows of chairs along the walls of `rooms` (design decision 43): each side of a room, by chance,
 * gets a row along the cells there whose edge on that side is a wall. A cell that touches a way
 * out of the room (a neighbouring open cell outside it) gets none, so no opening is narrowed, and
 * a cell has at most one row, so rows never meet in a corner. Rows only take a strip along a
 * wall, so every cell stays reachable.
 */
function placeChairs(
  rooms: Rect[],
  open: boolean[][],
  chairs: GenerationConfig['chairs'],
  random: Random,
): ChairRow[] {
  const rows: ChairRow[] = [];
  const taken = new Set<string>();
  const isOpen = (col: number, row: number) => open[row]?.[col] === true;
  for (const room of rooms) {
    const inRoom = (col: number, row: number) =>
      col >= room.col &&
      col < room.col + room.width &&
      row >= room.row &&
      row < room.row + room.depth;
    const touchesWayOut = (col: number, row: number) =>
      STEPS.some(
        ({ dCol, dRow }) => isOpen(col + dCol, row + dRow) && !inRoom(col + dCol, row + dRow),
      );
    for (const step of STEPS) {
      if (random() >= chairs.wallShare) continue;
      const facesWall = random() < chairs.facingWallShare;
      // The cells along this side of the room.
      const cells: { col: number; row: number }[] = [];
      if (step.dRow !== 0) {
        const row = step.dRow < 0 ? room.row : room.row + room.depth - 1;
        for (let col = room.col; col < room.col + room.width; col++) cells.push({ col, row });
      } else {
        const col = step.dCol < 0 ? room.col : room.col + room.width - 1;
        for (let row = room.row; row < room.row + room.depth; row++) cells.push({ col, row });
      }
      for (const { col, row } of cells) {
        const key = `${col},${row}`;
        if (!isOpen(col, row) || isOpen(col + step.dCol, row + step.dRow)) continue;
        if (taken.has(key) || touchesWayOut(col, row)) continue;
        taken.add(key);
        rows.push({ col, row, side: step.facing, facesWall });
      }
    }
  }
  return rows;
}
