import { describe, expect, it, onTestFinished } from 'vitest';
import { LEVELS } from '../config/levels';
import { Referee } from './referee';
import type { RoundSnapshot } from './roundState';

/** Two players, 1 and 2, both holding a key on `level`, after `levelTimes`. */
function bothHoldingKeys(level: number, levelTimes: RoundSnapshot['levelTimes'] = []): Referee {
  const referee = new Referee(() => 0);
  referee.restore([1, 2], { level, levelTimes, exitWall: 0, holders: [1, 2], escaped: [] });
  return referee;
}

describe('Referee across levels', () => {
  it('moves the game on when everyone is out of Level 0', () => {
    const referee = bothHoldingKeys(0);
    expect(referee.escape(1, 100)).toEqual([{ type: 'escaped', who: 1 }]);
    expect(referee.escape(2, 192)).toEqual([
      { type: 'escaped', who: 2 },
      { type: 'level-over', seconds: 192 },
    ]);
    expect(referee.state.levelOver).toBe(true);
    expect(referee.state.levelTimes).toEqual([{ level: 0, seconds: 192 }]);
    expect(referee.state.ending).toBeUndefined();
  });

  it('starts the next level with nobody holding a key, keeping the times so far', () => {
    const referee = bothHoldingKeys(0);
    referee.escape(1, 100);
    referee.escape(2, 192);
    expect(referee.state.nextLevel()).toEqual({
      level: 1,
      levelTimes: [{ level: 0, seconds: 192 }],
      holders: [],
      escaped: [],
      caught: [],
      creature: false,
    });
  });

  it('moves the game on from Level 1, which is not the last', () => {
    const referee = bothHoldingKeys(1, [{ level: 0, seconds: 192 }]);
    referee.escape(1, 400);
    expect(referee.escape(2, 437).at(-1)).toEqual({ type: 'level-over', seconds: 437 });
  });

  it("wins when everyone is out of the last level, with each level's time", () => {
    const referee = bothHoldingKeys(2, [
      { level: 0, seconds: 192 },
      { level: 1, seconds: 245 },
    ]);
    referee.escape(1, 700);
    const events = referee.escape(2, 737);
    expect(events.at(-1)).toEqual({
      type: 'round-over',
      ending: {
        outcome: 'won',
        seconds: 737,
        levelTimes: [
          { level: 0, seconds: 192 },
          { level: 1, seconds: 245 },
          { level: 2, seconds: 300 },
        ],
        escaped: [1, 2],
        caught: [],
        abandoned: [],
      },
    });
  });

  it('wins Level 0 when someone gets out leaving the others inside without a key', () => {
    const referee = new Referee(() => 0);
    referee.restore([1, 2], { level: 0, levelTimes: [], exitWall: 0, holders: [1], escaped: [] });
    expect(referee.escape(1, 50)).toEqual([
      { type: 'escaped', who: 1 },
      { type: 'level-over', seconds: 50 },
    ]);
  });

  it('wins the round on the last level, naming those left behind', () => {
    const last = LEVELS.length - 1;
    const referee = new Referee(() => 0);
    referee.restore([1, 2], {
      level: last,
      levelTimes: [],
      exitWall: 0,
      holders: [1],
      escaped: [],
    });
    expect(referee.escape(1, 50).at(-1)).toEqual({
      type: 'round-over',
      ending: {
        outcome: 'won',
        seconds: 50,
        levelTimes: [{ level: last, seconds: 50 }],
        escaped: [1],
        caught: [],
        abandoned: [2],
      },
    });
  });

  it('waits while someone left inside still holds a key', () => {
    const referee = bothHoldingKeys(0);
    expect(referee.escape(1, 50)).toEqual([{ type: 'escaped', who: 1 }]);
    expect(referee.state.over).toBe(false);
  });

  it('moves on when the last player inside leaves the game instead', () => {
    const referee = bothHoldingKeys(0);
    referee.escape(1, 100);
    expect(referee.left(2, 120)).toEqual([{ type: 'level-over', seconds: 120 }]);
  });

  it('decides nothing more on a level once everyone is out of it', () => {
    const referee = bothHoldingKeys(0);
    referee.escape(1, 100);
    referee.escape(2, 192);
    referee.joined(3);
    expect(referee.takeKey(3, 10)).toEqual([]);
  });
});

/** Players 1, 2 and 3 on `level`, the key found, `holders` holding one, the creature on. */
function threeInside(level: number, holders: number[]): Referee {
  const referee = new Referee(() => 0);
  referee.restore([1, 2, 3], {
    level,
    levelTimes: [],
    exitWall: 0,
    holders,
    escaped: [],
    creature: true,
  });
  return referee;
}

describe('Referee: the creature catching players', () => {
  it('puts a caught player out of the level, and the creature hunts them no more', () => {
    const referee = threeInside(0, []);
    expect(referee.caught(2, 30)).toEqual([{ type: 'caught', who: 2 }]);
    expect(referee.state.caught.has(2)).toBe(true);
    expect(referee.huntable()).toEqual([1, 3]);
    // Caught once is enough.
    expect(referee.caught(2, 31)).toEqual([]);
  });

  it('counts no catch in a round without the creature, or on a level without it', () => {
    const without = new Referee(() => 0);
    without.restore([1, 2], { level: 0, levelTimes: [], holders: [], escaped: [] });
    expect(without.caught(1, 5)).toEqual([]);
    const levelWithout = new Referee(() => 0);
    levelWithout.restore([1, 2], {
      level: LEVELS.findIndex((level) => !level.creature),
      levelTimes: [],
      holders: [],
      escaped: [],
      creature: true,
    });
    expect(levelWithout.caught(1, 5)).toEqual([]);
  });

  it('hunts nobody who is away', () => {
    const referee = threeInside(0, []);
    referee.setAway(3, true);
    expect(referee.huntable()).toEqual([1, 2]);
  });

  it('passes the last key inside on when its holder is caught', () => {
    const referee = threeInside(0, [1]);
    expect(referee.caught(1, 30)).toEqual([
      { type: 'caught', who: 1 },
      { type: 'key-passed', from: 1, to: 2, why: 'caught' },
    ]);
  });

  it('ends the level, won, when the last key holder inside is caught after someone got out', () => {
    const referee = threeInside(0, [1, 2]);
    referee.escape(1, 20);
    expect(referee.caught(2, 30)).toEqual([
      { type: 'caught', who: 2 },
      { type: 'level-over', seconds: 30 },
    ]);
  });

  it('ends the level, won, when the last key holder inside leaves after someone got out', () => {
    const referee = threeInside(0, [1, 2]);
    referee.escape(1, 20);
    expect(referee.left(2, 30)).toEqual([{ type: 'level-over', seconds: 30 }]);
  });

  it('passes no key on while another holder is inside', () => {
    const referee = threeInside(0, [1, 3]);
    expect(referee.caught(1, 30)).toEqual([{ type: 'caught', who: 1 }]);
  });

  it('does not let a caught player escape or be given a key', () => {
    const referee = threeInside(0, [1]);
    referee.caught(2, 30);
    expect(referee.escape(2, 31)).toEqual([]);
    const near = new Map([
      [1, { x: 0, z: 0 }],
      [2, { x: 0.1, z: 0 }],
    ]);
    expect(referee.touches(near, () => true)).toEqual([]);
  });

  it('moves on from Level 0 once the rest are out, the caught coming too', () => {
    const referee = threeInside(0, [1, 3]);
    referee.caught(2, 30);
    referee.escape(1, 40);
    expect(referee.escape(3, 50).at(-1)).toEqual({ type: 'level-over', seconds: 50 });
    expect(referee.state.nextLevel()).toMatchObject({ caught: [], creature: true });
  });

  it('moves on from Level 0 when the last one inside is caught, as someone got out', () => {
    const referee = threeInside(0, [1, 2, 3]);
    referee.escape(1, 40);
    referee.caught(2, 45);
    expect(referee.caught(3, 50)).toEqual([
      { type: 'caught', who: 3 },
      { type: 'level-over', seconds: 50 },
    ]);
  });

  it('wins on the last level with those caught there named', () => {
    withCreatureOnLastLevel();
    const referee = threeInside(LEVELS.length - 1, [1, 3]);
    referee.caught(2, 30);
    referee.escape(1, 40);
    expect(referee.escape(3, 50).at(-1)).toEqual({
      type: 'round-over',
      ending: {
        outcome: 'won',
        seconds: 50,
        levelTimes: [{ level: LEVELS.length - 1, seconds: 50 }],
        escaped: [1, 3],
        caught: [2],
        abandoned: [],
      },
    });
  });

  it('loses the round when it catches everyone and nobody got out', () => {
    const referee = threeInside(0, []);
    referee.caught(1, 10);
    referee.caught(2, 20);
    expect(referee.caught(3, 30)).toEqual([
      { type: 'caught', who: 3 },
      { type: 'round-over', ending: { outcome: 'caught', seconds: 30 } },
    ]);
  });

  it('loses the round when the last one inside leaves and the rest were caught', () => {
    const referee = threeInside(0, []);
    referee.caught(1, 10);
    referee.caught(2, 20);
    expect(referee.left(3, 30)).toEqual([
      { type: 'round-over', ending: { outcome: 'caught', seconds: 30 } },
    ]);
  });

  it('names the caught in a won ending, but not as left behind', () => {
    withCreatureOnLastLevel();
    const last = LEVELS.length - 1;
    const referee = new Referee(() => 0);
    referee.restore([1, 2, 3, 4], {
      level: last,
      levelTimes: [],
      exitWall: 0,
      holders: [1],
      escaped: [],
      creature: true,
    });
    referee.caught(2, 10);
    expect(referee.escape(1, 20).at(-1)).toEqual({
      type: 'round-over',
      ending: {
        outcome: 'won',
        seconds: 20,
        levelTimes: [{ level: last, seconds: 20 }],
        escaped: [1],
        caught: [2],
        abandoned: [3, 4],
      },
    });
  });
});

/** No last level has the creature yet: give it one for this test, as the dev menu can. */
function withCreatureOnLastLevel() {
  const last = LEVELS.at(-1)!;
  const had = last.creature;
  last.creature = true;
  onTestFinished(() => {
    last.creature = had;
  });
}
