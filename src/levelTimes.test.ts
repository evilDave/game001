import { describe, expect, it } from 'vitest';
import { levelTimesText } from './levelTimes';

describe('levelTimesText', () => {
  it("lists each level's name and time, in order", () => {
    expect(
      levelTimesText([
        { level: 0, seconds: 192 },
        { level: 1, seconds: 245 },
      ]),
    ).toBe('Level 0: 3:12 · Level 1: 4:05');
  });

  it('shows a round started on a later level from there', () => {
    expect(levelTimesText([{ level: 1, seconds: 61 }])).toBe('Level 1: 1:01');
  });

  it('is empty with no levels finished', () => {
    expect(levelTimesText([])).toBe('');
  });
});
