import { GENERATION_CONFIG } from '../config/generation';
import type { Random } from '../random';
import { generateLevel } from './generate';
import type { LevelDefinition } from './level';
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
  { id: 'test', name: 'Small test map', make: () => TEST_LEVEL },
];

/** The map with `id`, or the standard one if there is none. */
export function mapById(id: string): MapChoice {
  return MAPS.find((map) => map.id === id) ?? MAPS[0];
}
