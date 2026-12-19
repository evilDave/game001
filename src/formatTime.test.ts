import { describe, expect, it } from 'vitest';
import { formatTime } from './formatTime';

describe('formatTime', () => {
  it('shows minutes and two-digit seconds', () => {
    expect(formatTime(187)).toBe('3:07');
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(600)).toBe('10:00');
  });

  it('rounds down to the whole second', () => {
    expect(formatTime(59.9)).toBe('0:59');
  });
});
