import { describe, expect, it } from 'vitest';
import { SHARED_RULES } from '../shared/protocol';
import { newCode } from './codes';
import { WORDS } from './words';

/** How many codes to make when checking a property holds for every one. */
const CODES = 1_000;

describe('newCode', () => {
  it('is the agreed number of words from the word list, joined by the separator', () => {
    const words = new Set(WORDS);
    for (let i = 0; i < CODES; i++) {
      const parts = newCode().split(SHARED_RULES.codeSeparator);
      expect(parts).toHaveLength(SHARED_RULES.codeWords);
      for (const part of parts) expect(words.has(part)).toBe(true);
    }
  });

  it('never repeats itself in practice', () => {
    const codes = new Set(Array.from({ length: CODES }, newCode));
    expect(codes.size).toBe(CODES);
  });
});

describe('the word list', () => {
  it('has no word containing the separator, so a code splits back into its words', () => {
    for (const word of WORDS) expect(word).not.toContain(SHARED_RULES.codeSeparator);
  });
});
