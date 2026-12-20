import { describe, expect, it } from 'vitest';
import { GENERATION_CONFIG, MULTIPLAYER_GENERATION_CONFIG } from '../config/generation';
import { LEVELS } from '../config/levels';
import { DEFAULT_THEME, type PropKind } from '../config/theme';
import { isLastLevel, levelConfig, levelGeneration, levelTheme, mergeTheme } from './levels';

const cup: PropKind = {
  message: 'A paper cup.',
  parts: [
    {
      shape: 'cylinder',
      diameterTopMetres: 0.07,
      diameterBottomMetres: 0.05,
      heightMetres: 0.09,
      positionMetres: [0, 0.045, 0],
      color: '#f0f0f0',
    },
  ],
};

describe('levels', () => {
  it('starts with Level 0, then Level 1, then Level 2', () => {
    expect(LEVELS.map((l) => l.name)).toEqual(['Level 0', 'Level 1', 'Level 2']);
  });

  it('gives Level 0 exactly the default theme and map settings', () => {
    expect(levelTheme(0)).toEqual(DEFAULT_THEME);
    expect(levelGeneration(0, false)).toEqual(GENERATION_CONFIG);
    expect(levelGeneration(0, true)).toEqual(MULTIPLAYER_GENERATION_CONFIG);
  });

  it('leaves the defaults alone when working out a level', () => {
    const before = structuredClone(DEFAULT_THEME);
    for (let level = 0; level < LEVELS.length; level++) levelTheme(level).lighting.fill.intensity++;
    expect(DEFAULT_THEME).toEqual(before);
  });

  it('builds each level from its changes over the right defaults', () => {
    for (let level = 0; level < LEVELS.length; level++) {
      const { generation, multiplayerGeneration } = LEVELS[level];
      expect(levelGeneration(level, false)).toMatchObject(generation);
      expect(levelGeneration(level, true)).toMatchObject(multiplayerGeneration);
      // The multiplayer map starts from the multiplayer defaults, not the level's own.
      if (multiplayerGeneration.widthCells === undefined) {
        expect(levelGeneration(level, true).widthCells).toBe(
          MULTIPLAYER_GENERATION_CONFIG.widthCells,
        );
      }
    }
  });

  it('has the creature on Levels 0 and 2, not on Level 1', () => {
    expect(LEVELS.map((l) => l.creature)).toEqual([true, false, true]);
  });

  it('wins on the last level and moves on before it', () => {
    expect(isLastLevel(0)).toBe(false);
    expect(isLastLevel(LEVELS.length - 1)).toBe(true);
    expect(levelConfig(LEVELS.length + 3)).toBe(LEVELS[LEVELS.length - 1]);
  });
});

describe('mergeTheme', () => {
  it("replaces the default's object kinds with a level's own", () => {
    const theme = mergeTheme(DEFAULT_THEME, { props: { kinds: { cup } } });
    expect(Object.keys(theme.props.kinds)).toEqual(['cup']);
    // The rest of the objects' settings are still the default's.
    expect(theme.props.wear).toEqual(DEFAULT_THEME.props.wear);
  });

  it("keeps the default's object kinds when a level gives none", () => {
    const theme = mergeTheme(DEFAULT_THEME, { props: { cylinderSegments: 8 } });
    expect(theme.props.kinds).toEqual(DEFAULT_THEME.props.kinds);
    expect(theme.props.cylinderSegments).toBe(8);
  });

  it('merges other nested changes', () => {
    const theme = mergeTheme(DEFAULT_THEME, { lighting: { fill: { intensity: 0.1 } } });
    expect(theme.lighting.fill.intensity).toBe(0.1);
    expect(theme.lighting.fill.skyColor).toBe(DEFAULT_THEME.lighting.fill.skyColor);
  });
});
