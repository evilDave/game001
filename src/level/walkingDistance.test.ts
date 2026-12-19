import { describe, expect, it } from 'vitest';
import { cellCenter, parseLevel, type GridPosition } from './level';
import { walkingDistanceAt, walkingDistances } from './walkingDistance';

/** Cells 2 metres wide, so one step is 2 metres. The pocket on the right cannot be reached. */
const level = parseLevel({
  name: 'test',
  cellSize: 2,
  ceilingHeight: 2.7,
  spawnFacing: 'north',
  grid: [
    '#######', //
    '#S..#.#',
    '#.#.#.#',
    '#...###',
    '#######',
  ],
});

const at = (cell: GridPosition) => cellCenter(level, cell);
const from = (cell: GridPosition) => walkingDistances(level, at(cell));
const distanceTo = (distances: Float64Array, cell: GridPosition) =>
  walkingDistanceAt(level, distances, at(cell));

describe('walkingDistances', () => {
  it('counts metres along the shortest route through the floor', () => {
    const distances = from({ col: 1, row: 1 });
    expect(distanceTo(distances, { col: 1, row: 1 })).toBe(0);
    expect(distanceTo(distances, { col: 2, row: 1 })).toBe(2);
    expect(distanceTo(distances, { col: 1, row: 3 })).toBe(4);
    // Around the pillar either way is 4 steps.
    expect(distanceTo(distances, { col: 3, row: 3 })).toBe(8);
    expect(distanceTo(distances, { col: 3, row: 2 })).toBe(6);
  });

  it('is Infinity for walls and for floor that cannot be reached', () => {
    const distances = from({ col: 1, row: 1 });
    expect(distanceTo(distances, { col: 2, row: 2 })).toBe(Infinity);
    expect(distanceTo(distances, { col: 5, row: 1 })).toBe(Infinity);
    expect(distanceTo(distances, { col: 5, row: 2 })).toBe(Infinity);
  });

  it('is Infinity everywhere from a wall', () => {
    const distances = from({ col: 2, row: 2 });
    expect(distances.every((d) => d === Infinity)).toBe(true);
  });

  it('measures from the cell the start is in, wherever in the cell it is', () => {
    const centre = at({ col: 1, row: 1 });
    const offCentre = walkingDistances(level, { x: centre.x + 0.9, z: centre.z - 0.9 });
    expect(offCentre).toEqual(from({ col: 1, row: 1 }));
  });
});

describe('walkingDistanceAt', () => {
  it('reads the distance of the cell a point is in', () => {
    const distances = from({ col: 1, row: 1 });
    const centre = at({ col: 3, row: 1 });
    expect(walkingDistanceAt(level, distances, { x: centre.x - 0.9, z: centre.z + 0.9 })).toBe(4);
  });

  it('is Infinity outside the map', () => {
    const distances = from({ col: 1, row: 1 });
    expect(walkingDistanceAt(level, distances, { x: -1, z: -1 })).toBe(Infinity);
  });
});
