import { describe, expect, it } from 'vitest';
import { deepMerge } from './deepMerge';

const base = {
  speed: 3,
  light: { colour: 'white', level: 0.5, flicker: { rate: 2, depth: 0.1 } },
  steps: [1, 2, 3],
};

describe('deepMerge', () => {
  it('replaces only the values given, all the way down', () => {
    expect(deepMerge(base, { light: { flicker: { rate: 5 } } })).toEqual({
      speed: 3,
      light: { colour: 'white', level: 0.5, flicker: { rate: 5, depth: 0.1 } },
      steps: [1, 2, 3],
    });
  });

  it('replaces arrays whole instead of merging them', () => {
    expect(deepMerge(base, { steps: [9] }).steps).toEqual([9]);
  });

  it('skips values given as undefined', () => {
    expect(deepMerge(base, { speed: undefined })).toEqual(base);
  });

  it('returns a copy, leaving the base untouched', () => {
    const before = structuredClone(base);
    const merged = deepMerge(base, { light: { level: 1 } });
    merged.light.flicker.depth = 9;
    merged.steps.push(4);
    expect(base).toEqual(before);
    const copy = deepMerge(base, undefined);
    expect(copy).toEqual(base);
    expect(copy).not.toBe(base);
  });
});
