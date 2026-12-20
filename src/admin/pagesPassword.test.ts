import { describe, expect, it } from 'vitest';
import { hashPagesPassword, pagesPasswordMatches } from './pagesPassword';

/** Few rounds, so the tests run fast; the build uses ADMIN_CONFIG.pagesHashIterations. */
const ROUNDS = 1000;

describe('the Pages password hash', () => {
  it('matches only the password it was made from', async () => {
    const kept = await hashPagesPassword('open sesame', ROUNDS);
    expect(await pagesPasswordMatches('open sesame', kept)).toBe(true);
    expect(await pagesPasswordMatches('open sesame!', kept)).toBe(false);
    expect(await pagesPasswordMatches('', kept)).toBe(false);
  });

  it('keeps no trace of the password itself', async () => {
    const kept = await hashPagesPassword('open sesame', ROUNDS);
    expect(JSON.stringify(kept)).not.toContain('open sesame');
    expect(kept.iterations).toBe(ROUNDS);
  });

  it('is salted afresh each time, so the same password gives a different hash', async () => {
    const a = await hashPagesPassword('open sesame', ROUNDS);
    const b = await hashPagesPassword('open sesame', ROUNDS);
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });
});
