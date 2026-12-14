import { GENERATION_CONFIG } from '../config/generation';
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

export const MAPS: MapChoice[] = [
  {
    id: 'standard',
    name: 'Standard (random each round)',
    make: (random) => generateLevel('Level 0', GENERATION_CONFIG, random),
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
