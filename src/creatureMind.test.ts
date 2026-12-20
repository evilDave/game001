import { describe, expect, it } from 'vitest';
import { CREATURE_CONFIG } from './config/creature';
import { cellCenter, parseLevel, type GridPosition } from './level/level';
import { CreatureMind, type FloorPoint } from './creatureMind';
import { createRandom } from './random';

/**
 * Two corridors, 2 m cells, joined at both ends. The top one is 28 m long, longer than the
 * creature's sight; walls hide one corridor from the other except at the ends.
 */
const level = parseLevel({
  name: 'test',
  cellSize: 2,
  ceilingHeight: 2.7,
  spawnFacing: 'north',
  grid: [
    '################', //
    '#S.............#',
    '#.############.#',
    '#..............#',
    '################',
  ],
});

const at = (col: number, row: number) => cellCenter(level, { col, row } as GridPosition);
/** A short step, seconds: the creature barely moves. */
const TICK = 0.01;

/** A creature standing at `spot`, roaming. */
function creatureAt(spot: FloorPoint): CreatureMind {
  const mind = new CreatureMind(level, createRandom(1), []);
  mind.moveTo({ ...spot, yaw: 0, walked: 0 });
  return mind;
}

describe('CreatureMind', () => {
  it('roams while it sees nobody', () => {
    const mind = creatureAt(at(1, 1));
    const hidden = new Map([[1, at(7, 3)]]);
    expect(mind.update(TICK, hidden)).toBeUndefined();
    expect(mind.isHunting).toBe(false);
    for (let i = 0; i < 100; i++) mind.update(TICK, hidden);
    expect(mind.metresWalked).toBeGreaterThan(0);
  });

  it('does not see a player beyond its sight range', () => {
    const mind = creatureAt(at(1, 1));
    const far = at(1 + Math.ceil(CREATURE_CONFIG.sightRangeMetres / 2) + 1, 1);
    expect(mind.update(TICK, new Map([[1, far]]))).toBeUndefined();
    expect(mind.isHunting).toBe(false);
  });

  it('chases the nearer of two players in sight', () => {
    const mind = creatureAt(at(1, 1));
    const players = new Map([
      [1, at(8, 1)],
      [2, at(4, 1)],
    ]);
    expect(mind.update(TICK, players)).toBe(2);
    expect(mind.hunted).toBe(2);
    // Still the same one: not spotted again.
    expect(mind.update(TICK, players)).toBeUndefined();
  });

  it('turns to another player who comes nearer, spotting them', () => {
    const mind = creatureAt(at(1, 1));
    mind.update(TICK, new Map([[1, at(5, 1)]]));
    expect(mind.hunted).toBe(1);
    const spotted = mind.update(
      TICK,
      new Map([
        [1, at(5, 1)],
        [2, at(3, 1)],
      ]),
    );
    expect(spotted).toBe(2);
    expect(mind.hunted).toBe(2);
  });

  it('follows the last player it chased once it sees nobody, then gives up', () => {
    const mind = creatureAt(at(1, 1));
    mind.update(
      TICK,
      new Map([
        [1, at(5, 1)],
        [2, at(9, 1)],
      ]),
    );
    expect(mind.hunted).toBe(1);
    // Both go down to the lower corridor, out of sight.
    const hidden = new Map([
      [1, at(7, 3)],
      [2, at(8, 3)],
    ]);
    expect(mind.update(TICK, hidden)).toBeUndefined();
    expect(mind.isHunting).toBe(true);
    expect(mind.hunted).toBe(1);

    // Nobody to see from here on: it follows the trail as far as it was walked, for a while.
    const nobody = new Map<number, FloorPoint>();
    mind.update(CREATURE_CONFIG.trackSeconds / 2, nobody);
    expect(mind.isHunting).toBe(true);
    mind.update(CREATURE_CONFIG.trackSeconds / 2 + TICK, nobody);
    expect(mind.isHunting).toBe(false);
    expect(mind.hunted).toBeUndefined();
  });

  it('starts as far as it can from every player', () => {
    const players = [at(1, 1), at(14, 1)];
    const mind = new CreatureMind(level, createRandom(7), players);
    const start = mind.location;
    const nearest = Math.min(...players.map((p) => Math.hypot(p.x - start.x, p.z - start.z)));
    // On this small map nowhere is 30 m from both; the middle of the lower corridor is best.
    expect(nearest).toBeGreaterThanOrEqual(12);
  });
});
