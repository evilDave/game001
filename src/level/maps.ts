import { GENERATION_CONFIG, type GenerationConfig } from '../config/generation';
import type { Random } from '../random';
import { generateLevel } from './generate';
import type { LevelDefinition } from './level';
import { MEDIUM_TEST_LEVEL } from './mediumTestLevel';
import { withRandomSpawn } from './randomSpawn';
import { TEST_LEVEL } from './testLevel';

/** A map a round can be played on: picked in the dev menu; the first is the standard one. */
export interface MapChoice {
  id: string;
  /** Shown in the dev menu. */
  name: string;
  /** The map's definition, made fresh for each round. */
  make: (random: Random) => LevelDefinition;
}

/**
 * A generated map, fixed by a seed and the settings it is generated from: the same pair always
 * gives the same map. A multiplayer host sends it to every guest so they all play the same one.
 */
export interface SeededMap {
  /** Seeds the round's random numbers: the map, then the objects and which one is the key. */
  seed: number;
  settings: GenerationConfig;
}

/** Make a generated Level 0 map from `settings`. */
export const generatedMap =
  (settings: GenerationConfig) =>
  (random: Random): LevelDefinition =>
    generateLevel('Level 0', settings, random);

export const MAPS: MapChoice[] = [
  {
    id: 'standard',
    name: 'Standard (random each round)',
    make: generatedMap(GENERATION_CONFIG),
  },
  { id: 'test', name: 'Small test map', make: (random) => withRandomSpawn(TEST_LEVEL, random) },
  {
    id: 'medium',
    name: 'Medium test map',
    make: (random) => withRandomSpawn(MEDIUM_TEST_LEVEL, random),
  },
];

/** The map with `id`, or the standard one if there is none. */
export function mapById(id: string): MapChoice {
  return MAPS.find((map) => map.id === id) ?? MAPS[0];
}
