import { describe, expect, it } from 'vitest';
import { createRandom, randomSeed } from './random';

/** How many numbers to draw when checking a property holds for every one. */
const DRAWS = 10_000;

const draw = (seed: number, count: number) => {
  const random = createRandom(seed);
  return Array.from({ length: count }, () => random());
};

describe('createRandom', () => {
  it('gives the same numbers for the same seed', () => {
    expect(draw(42, 100)).toEqual(draw(42, 100));
  });

  it('gives different numbers for different seeds', () => {
    expect(draw(1, 100)).not.toEqual(draw(2, 100));
  });

  it('only gives numbers from 0 up to, but not including, 1', () => {
    for (const n of draw(7, DRAWS)) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });

  it('spreads its numbers evenly', () => {
    const numbers = draw(123, DRAWS);
    const mean = numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
    expect(mean).toBeCloseTo(0.5, 1);
  });
});

describe('randomSeed', () => {
  it('gives a whole number from 0 to 2^32 - 1', () => {
    for (let i = 0; i < 100; i++) {
      const seed = randomSeed();
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(2 ** 32);
    }
  });
});
