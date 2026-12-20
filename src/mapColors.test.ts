import { describe, expect, it } from 'vitest';
import { levelTheme } from './level/levels';
import { mapColor, mapColors } from './mapColors';

describe('mapColors', () => {
  it("keeps Level 0's map colours as they were chosen", () => {
    expect(mapColors(levelTheme(0))).toEqual({
      floor: 'rgba(214, 196, 130, 0.75)',
      wall: 'rgba(90, 76, 36, 0.95)',
    });
  });

  it("makes Level 1's from its lino and paint: pale grey floor, dark green walls", () => {
    expect(mapColors(levelTheme(1))).toEqual({
      floor: 'rgba(178, 179, 166, 0.75)',
      wall: 'rgba(64, 74, 52, 0.95)',
    });
  });

  it('keeps a grey covering grey, at the given lightness', () => {
    const rule = { hueShiftDegrees: 30, saturationTimes: 2, lightnessPercent: 50, alpha: 1 };
    expect(mapColor('#808080', rule)).toBe('rgba(128, 128, 128, 1)');
  });
});
