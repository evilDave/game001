/**
 * How Level 0's map is generated, fresh every round, and the defaults for every later level's
 * (each level's changes are in src/config/levels/). Sizes are in grid cells; one cell is
 * cellSizeMetres square. The map mixes small rooms joined by corridors with larger open office
 * areas broken up by pillars and short walls. Every open cell can be reached from every other.
 */
export const GENERATION_CONFIG = {
  /** Width and depth of the whole map, cells. The outermost ring is always wall. */
  widthCells: 56,
  depthCells: 56,
  /** Width and depth of one cell, metres. */
  cellSizeMetres: 2,
  /** Floor-to-ceiling height, metres. */
  ceilingHeightMetres: 2.7,
  /** Tries to fit a room or area before giving up on it. */
  maxPlacementTries: 60,
  /** Gap kept between rooms and areas, cells (corridors run through it). */
  roomGapCells: 1,
  rooms: {
    count: 45,
    minSizeCells: 2,
    maxSizeCells: 5,
    /**
     * Room shapes the rooms are stamped from, so rooms repeat (design decision 45): each has a
     * size and, if it is a stack room, its shelving. 0: every room is its own size.
     */
    templates: 0,
  },
  openAreas: {
    count: 5,
    minSizeCells: 6,
    maxSizeCells: 10,
    /** Share of an area's inner cells that become 1-cell pillars, 0 to 1. */
    pillarShare: 0.06,
    /** Short straight walls inside each area. */
    wallSegmentsPerArea: 3,
    wallSegmentMinCells: 2,
    wallSegmentMaxCells: 4,
  },
  corridors: {
    /** Share of rooms that get an extra corridor to a nearby room, making loops, 0 to 1. */
    loopShare: 0.35,
    /** Each extra corridor goes to one of this many nearest rooms. */
    loopNearest: 3,
    /** Corridors that lead nowhere. */
    deadEnds: 15,
    deadEndMinCells: 2,
    deadEndMaxCells: 6,
  },
  /** Rows of chairs along room walls (their look is the theme's `chairs`). */
  chairs: {
    /** Chance that each side of a room gets a row along it, 0 to 1 (0: no chairs). */
    wallShare: 0,
    /** Share of rows turned to face the wall instead of the room, 0 to 1. */
    facingWallShare: 0.3,
  },
  /**
   * Stack rooms: rows of shelving across a room's inner cells, one cell thick with a one-cell
   * aisle between them, leaving the cells along the room's edge clear (design decision 45).
   */
  shelving: {
    /** Share of rooms (or of room templates) that are stack rooms, 0 to 1 (0: no shelving). */
    roomShare: 0,
    /** Narrowest a room's inner part (inside its edge cells) may be for shelving, cells. */
    minInnerCells: 3,
    /** A row of shelving is broken by a one-cell cross-aisle after this many cells. */
    crossAisleEveryCells: 5,
  },
  /** Doors to nowhere on plain walls (design decision 45; their look is the theme's `doors`). */
  doors: {
    /** Doors on the map (0: none). */
    count: 0,
  },
  lights: {
    /** Closest two ceiling lights may be, cells (counting diagonals). 2 means never side by side. */
    minSpacingCells: 2,
    /** Darker stretches: patches where most lights are left out. */
    darkPatches: 6,
    darkPatchRadiusCells: 6,
    /** Share of lights kept inside a dark patch, 0 to 1. */
    darkPatchKeepShare: 0.15,
    /** Share of the lights left that are dead: the panel is there, but gives no light, 0 to 1. */
    deadShare: 0,
  },
};

/** The settings a map is generated from. A multiplayer host sends these to every guest. */
export type GenerationConfig = typeof GENERATION_CONFIG;

/**
 * The multiplayer map: about half the open floor of the standard one (40 by 40 cells against 56
 * by 56), with at most 20 rooms, so a few friends find each other. Anything not set here is as in
 * GENERATION_CONFIG; to be tuned in play-testing.
 */
export const MULTIPLAYER_GENERATION_CONFIG: GenerationConfig = {
  ...GENERATION_CONFIG,
  widthCells: 40,
  depthCells: 40,
  rooms: { ...GENERATION_CONFIG.rooms, count: 20 },
  openAreas: { ...GENERATION_CONFIG.openAreas, count: 2 },
  corridors: { ...GENERATION_CONFIG.corridors, deadEnds: 7 },
  lights: { ...GENERATION_CONFIG.lights, darkPatches: 3 },
};
