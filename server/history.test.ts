import { describe, expect, it } from 'vitest';
import { cleanRoundResult } from './history';

describe('cleanRoundResult', () => {
  it('keeps a won round, with who was caught', () => {
    expect(cleanRoundResult({ outcome: 'won', seconds: 250, caught: ['Sam'] })).toEqual({
      outcome: 'won',
      seconds: 250,
      caught: ['Sam'],
    });
  });

  it('reads a round from a page that sends no caught players as nobody caught', () => {
    expect(cleanRoundResult({ outcome: 'won', seconds: 250 })).toEqual({
      outcome: 'won',
      seconds: 250,
      caught: [],
    });
    expect(
      cleanRoundResult({ outcome: 'abandoned', seconds: 9, escaped: 1, of: 2, abandoned: ['Jo'] }),
    ).toEqual({
      outcome: 'abandoned',
      seconds: 9,
      escaped: 1,
      of: 2,
      abandoned: ['Jo'],
      caught: [],
    });
  });

  it('keeps an abandoned round, with who was caught', () => {
    const result = {
      outcome: 'abandoned',
      seconds: 90,
      escaped: 2,
      of: 4,
      abandoned: ['John'],
      caught: ['Sam'],
    };
    expect(cleanRoundResult(result)).toEqual(result);
  });

  it('keeps a round lost to the creature', () => {
    expect(cleanRoundResult({ outcome: 'caught', seconds: 61 })).toEqual({
      outcome: 'caught',
      seconds: 61,
    });
  });

  it('refuses caught players that are not names', () => {
    expect(cleanRoundResult({ outcome: 'won', seconds: 5, caught: [42] })).toBeUndefined();
    expect(cleanRoundResult({ outcome: 'won', seconds: 5, caught: 'Sam' })).toBeUndefined();
    expect(
      cleanRoundResult({ outcome: 'won', seconds: 5, caught: ['a name far too long to keep'] }),
    ).toBeUndefined();
  });

  it('refuses anything else', () => {
    expect(cleanRoundResult({ outcome: 'lost', seconds: 5 })).toBeUndefined();
    expect(cleanRoundResult({ outcome: 'caught', seconds: -1 })).toBeUndefined();
    expect(cleanRoundResult(null)).toBeUndefined();
  });
});
