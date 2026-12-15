import { SHARED_RULES } from '../shared/protocol';
import { WORDS } from './words';

/** The largest multiple of the word count that fits in 16 bits: random values at or above it are redrawn, so every word is equally likely. */
const FAIR_LIMIT = Math.floor(2 ** 16 / WORDS.length) * WORDS.length;

/** A new invite code: words drawn at random (cryptographically) from the word list. */
export function newCode(): string {
  const words: string[] = [];
  const value = new Uint16Array(1);
  while (words.length < SHARED_RULES.codeWords) {
    crypto.getRandomValues(value);
    if (value[0] < FAIR_LIMIT) words.push(WORDS[value[0] % WORDS.length]);
  }
  return words.join(SHARED_RULES.codeSeparator);
}
