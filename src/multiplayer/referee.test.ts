import { describe, expect, it } from 'vitest';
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
    });
  });

  it("wins when everyone is out of the last level, with each level's time", () => {
    const referee = bothHoldingKeys(1, [{ level: 0, seconds: 192 }]);
    referee.escape(1, 400);
    const events = referee.escape(2, 437);
    expect(events.at(-1)).toEqual({
      type: 'round-over',
      ending: {
        outcome: 'won',
        seconds: 437,
        levelTimes: [
          { level: 0, seconds: 192 },
          { level: 1, seconds: 245 },
        ],
      },
    });
  });

  it.each([0, 1])('ends the round when someone is abandoned on level %i', (level) => {
    const referee = new Referee(() => 0);
    referee.restore([1, 2], { level, levelTimes: [], exitWall: 0, holders: [1], escaped: [] });
    const events = referee.escape(1, 50);
    expect(events.at(-1)).toMatchObject({
      type: 'round-over',
      ending: { outcome: 'abandoned', escaped: [1], abandoned: [2] },
    });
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
