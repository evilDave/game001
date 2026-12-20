import { describe, expect, it } from 'vitest';
import { endingText, levelWonText, roundResult } from './ending';
import type { Ending } from './roundState';

const names: Record<number, string> = { 1: 'Ana', 2: 'Sam', 3: 'John', 4: 'Kim' };
const nameOf = (id: number) => names[id];

describe('endingText', () => {
  it('says everyone got out when nobody was caught or left behind', () => {
    const ending: Ending = {
      outcome: 'won',
      seconds: 252,
      levelTimes: [{ level: 0, seconds: 252 }],
      escaped: [1, 2],
      caught: [],
      abandoned: [],
    };
    expect(endingText(ending, 1, nameOf)).toEqual({
      title: 'You won.',
      lines: ['Everyone got out in 4:12.', 'Level 0: 4:12'],
    });
  });

  it('reads a won ending saved before the creature was in multiplayer', () => {
    const ending: Ending = { outcome: 'won', seconds: 60, levelTimes: [{ level: 0, seconds: 60 }] };
    expect(endingText(ending, 1, nameOf).lines[0]).toBe('Everyone got out in 1:00.');
  });

  it('tells each player how the last level went, as a win', () => {
    const ending: Ending = {
      outcome: 'won',
      seconds: 90,
      levelTimes: [{ level: 0, seconds: 90 }],
      escaped: [1, 4],
      caught: [2],
      abandoned: [3],
    };
    expect(endingText(ending, 1, nameOf)).toEqual({
      title: 'You won.',
      lines: [
        'You got out in 1:30.',
        'It caught Sam.',
        'You left John behind.',
        'Score: 2 of 4',
        'Level 0: 1:30',
      ],
    });
    expect(endingText(ending, 2, nameOf).lines).toEqual([
      'It caught you, but the others got out in 1:30.',
      'Score: 2 of 4',
      'Level 0: 1:30',
    ]);
    expect(endingText(ending, 3, nameOf).lines[0]).toBe(
      'The others left without you, but they got out in 1:30.',
    );
  });

  it('says the round is lost when it caught everyone, with the time', () => {
    expect(endingText({ outcome: 'caught', seconds: 61 }, 1, nameOf)).toEqual({
      title: 'You lost.',
      lines: ['It caught everyone.', 'Time: 1:01'],
    });
  });
});

describe('levelWonText', () => {
  it("tells each player how the level went, with the level's time", () => {
    const outcomes = { escaped: [1], caught: [], abandoned: [2, 3] };
    expect(levelWonText(outcomes, 75, 1, nameOf)).toEqual({
      title: 'You won.',
      lines: ['You got out in 1:15.', 'You left Sam and John behind.', 'Score: 1 of 3'],
    });
    expect(levelWonText({ escaped: [1, 2], caught: [], abandoned: [] }, 75, 2, nameOf)).toEqual({
      title: 'You won.',
      lines: ['Everyone got out in 1:15.'],
    });
  });
});

describe('roundResult', () => {
  it('names the caught for the history', () => {
    expect(
      roundResult(
        { outcome: 'won', seconds: 50, levelTimes: [], escaped: [1], caught: [2], abandoned: [] },
        nameOf,
      ),
    ).toEqual({ outcome: 'won', seconds: 50, caught: ['Sam'] });
    expect(roundResult({ outcome: 'caught', seconds: 61 }, nameOf)).toEqual({
      outcome: 'caught',
      seconds: 61,
    });
  });

  it('reports a round won leaving some behind with who was left', () => {
    expect(
      roundResult(
        { outcome: 'won', seconds: 9, levelTimes: [], escaped: [1], caught: [2], abandoned: [3] },
        nameOf,
      ),
    ).toEqual({
      outcome: 'abandoned',
      seconds: 9,
      escaped: 1,
      of: 3,
      abandoned: ['John'],
      caught: ['Sam'],
    });
  });
});
