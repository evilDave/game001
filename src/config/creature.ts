import type { PropPart } from './theme';

/** Colour of the creature's body: almost black. */
const BODY = '#0b0a08';
/** Colour of its eyes and smile: a dim, pale off-white. */
const FACE = '#d9d4bc';

/**
 * The creature: a very tall, stick-thin, almost black figure with small pale eyes and a
 * too-wide pale smile. It roams the maze, and while it can see the player it follows them.
 * Touching the player loses the round.
 */
export const CREATURE_CONFIG = {
  /** Walking speed, as a share of the player's walking speed, 0 to 1. Roaming and following. */
  speedShareOfPlayer: 0.2,
  /** Furthest away it can see the player, metres. Only walls block its view; it sees all round. */
  sightRangeMetres: 20,
  /** Step between the points checked along its line of sight, metres. */
  sightStepMetres: 0.1,
  /** How close it has to get to catch the player, metres (centre to centre). */
  catchDistanceMetres: 0.6,
  /** Closest it may start a round to the player, metres in a straight line. */
  minStartDistanceMetres: 30,
  /** Tries to find a starting cell that far away; after that, the farthest one tried is used. */
  maxStartTries: 200,
  /** Fastest it turns to face where it walks, degrees per second. */
  turnSpeedDegrees: 270,
  /** Sides used to draw its round parts. */
  cylinderSegments: 10,
  /**
   * Its shape, from simple parts, about 2.4 m tall. Positions are of each part's centre, relative
   * to the point on the floor under the middle of it; it faces +z.
   */
  parts: [
    // Legs
    {
      shape: 'cylinder',
      diameterTopMetres: 0.07,
      diameterBottomMetres: 0.05,
      heightMetres: 1.15,
      positionMetres: [-0.08, 0.575, 0],
      color: BODY,
    },
    {
      shape: 'cylinder',
      diameterTopMetres: 0.07,
      diameterBottomMetres: 0.05,
      heightMetres: 1.15,
      positionMetres: [0.08, 0.575, 0],
      color: BODY,
    },
    // Body, narrowing to the hips
    {
      shape: 'cylinder',
      diameterTopMetres: 0.24,
      diameterBottomMetres: 0.12,
      heightMetres: 0.8,
      positionMetres: [0, 1.55, 0],
      color: BODY,
    },
    // Arms, hanging down to the knees
    {
      shape: 'cylinder',
      diameterTopMetres: 0.05,
      diameterBottomMetres: 0.035,
      heightMetres: 1.35,
      positionMetres: [-0.16, 1.25, 0],
      color: BODY,
    },
    {
      shape: 'cylinder',
      diameterTopMetres: 0.05,
      diameterBottomMetres: 0.035,
      heightMetres: 1.35,
      positionMetres: [0.16, 1.25, 0],
      color: BODY,
    },
    // Neck and small head
    {
      shape: 'cylinder',
      diameterTopMetres: 0.05,
      diameterBottomMetres: 0.06,
      heightMetres: 0.16,
      positionMetres: [0, 2.03, 0],
      color: BODY,
    },
    { shape: 'box', sizeMetres: [0.17, 0.26, 0.16], positionMetres: [0, 2.24, 0], color: BODY },
    // Eyes, on the flat front of the head
    {
      shape: 'box',
      sizeMetres: [0.03, 0.02, 0.01],
      positionMetres: [-0.04, 2.29, 0.083],
      color: FACE,
    },
    {
      shape: 'box',
      sizeMetres: [0.03, 0.02, 0.01],
      positionMetres: [0.04, 2.29, 0.083],
      color: FACE,
    },
    // Smile: a thin line nearly as wide as the head, turned up at both ends
    {
      shape: 'box',
      sizeMetres: [0.13, 0.012, 0.01],
      positionMetres: [0, 2.17, 0.083],
      color: FACE,
    },
    {
      shape: 'box',
      sizeMetres: [0.018, 0.03, 0.01],
      positionMetres: [-0.074, 2.182, 0.083],
      color: FACE,
    },
    {
      shape: 'box',
      sizeMetres: [0.018, 0.03, 0.01],
      positionMetres: [0.074, 2.182, 0.083],
      color: FACE,
    },
  ] satisfies PropPart[] as PropPart[],
  /** Its marker on the mini map, shown only where the player has walked. */
  map: {
    color: '#d0302a',
    /** Diameter of the marker, CSS pixels. */
    diameterPx: 7,
  },
};
