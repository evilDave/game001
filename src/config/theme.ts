import type { StepSettings } from '../audio/stepCounter';

/**
 * A level's look and sound. DEFAULT_THEME holds the defaults; each level can override any part
 * of it (see LevelDefinition.theme). Colours are hex strings. Pixel sizes in texture settings are
 * at that texture's resolution.
 */

export interface LightingTheme {
  panel: {
    /** Size of each ceiling light panel, metres (across x, along z). */
    widthMetres: number;
    lengthMetres: number;
    /** Gap between panel and ceiling, metres; stops the two flickering into each other. */
    ceilingGapMetres: number;
    /** The panel's glow colour. */
    color: string;
    /** The colour of a dead panel: one that gives no light (a `d` cell in the grid). */
    deadColor: string;
  };
  /** The light each panel casts. */
  point: {
    color: string;
    intensity: number;
    /** Distance at which the light fades to nothing, metres. */
    rangeMetres: number;
    /** How far below the ceiling the light source sits, metres. */
    dropBelowCeilingMetres: number;
  };
  /** Soft light everywhere, so nothing is pitch black between panels. */
  fill: {
    /** Colour on upward-facing surfaces (floor). */
    skyColor: string;
    /** Colour on downward-facing surfaces (ceiling). */
    groundColor: string;
    intensity: number;
  };
}

export interface NoiseSettings {
  /** Strength of per-pixel brightness noise, 0 to 255. */
  noiseAmount: number;
}

export interface TextureBase extends NoiseSettings {
  /** Metres of surface one repeat of the texture covers. */
  metresPerRepeat: number;
  /** Width and height of the texture, pixels. */
  resolution: number;
  /** Random seed: the same seed always generates the same texture. */
  seed: number;
  baseColor: string;
}

export interface WallpaperTheme extends TextureBase {
  stripes: {
    /** Stripes per texture repeat. */
    perRepeat: number;
    color: string;
    opacity: number;
    widthPx: number;
    /** A thinner second line beside each stripe. */
    secondLineOffsetPx: number;
    secondLineWidthPx: number;
  };
  /** A small diamond between the stripes. */
  motif: {
    color: string;
    opacity: number;
    halfWidthPx: number;
    halfHeightPx: number;
  };
}

export interface CarpetTheme extends TextureBase {
  /** Soft light and dark patches. */
  mottling: {
    count: number;
    minRadiusPx: number;
    maxRadiusPx: number;
    /** Share of patches that are dark, 0 to 1. */
    darkShare: number;
    darkColor: string;
    darkOpacity: number;
    lightColor: string;
    lightOpacity: number;
  };
  /** Individual fibre flecks. */
  flecks: {
    count: number;
    sizePx: number;
    /** Share of flecks that are dark, 0 to 1. */
    darkShare: number;
    darkColor: string;
    darkOpacity: number;
    lightColor: string;
    lightOpacity: number;
  };
}

/**
 * Painted walls: a flat colour (baseColor) above a darker band from the floor to about waist
 * height, with a thin rail along the top of the band. The texture covers the wall's whole height
 * once and repeats along it every metresPerRepeat.
 */
export interface PaintTheme extends TextureBase {
  /** The darker band along the bottom of the wall. */
  band: { color: string; heightMetres: number };
  /** The thin rail along the top of the band. */
  rail: { color: string; heightMetres: number };
  /** Faint up-and-down marks left by a paint roller. */
  rollerMarks: { count: number; widthPx: number; color: string; opacity: number };
}

/** Lino floor tiles: square tiles with thin seams, speckled, each a shade lighter or darker. */
export interface LinoTheme extends TextureBase {
  /** Tiles across one texture repeat (in each direction). */
  tilesPerRepeat: number;
  seams: { color: string; widthPx: number; opacity: number };
  /** How much each tile's brightness differs from the next, at most, 0 to 255. */
  tileShadeAmount: number;
  /** Small speckles in the lino. */
  flecks: {
    count: number;
    sizePx: number;
    /** Share of flecks that are dark, 0 to 1. */
    darkShare: number;
    darkColor: string;
    darkOpacity: number;
    lightColor: string;
    lightOpacity: number;
  };
}

export interface CeilingTheme extends TextureBase {
  /** Ceiling tiles across one texture repeat (in each direction). */
  tilesPerRepeat: number;
  /** Tiny pits in the tile surface. */
  pits: {
    count: number;
    color: string;
    opacity: number;
  };
  /** The metal grid between tiles. */
  grid: {
    color: string;
    widthPx: number;
  };
}

/**
 * One kind of wall wear. Wear darkens and tints the lit wall by multiplying it: at full effect the
 * wall is blended `strength` of the way towards `color` (white would change nothing).
 */
export interface WearEffect {
  color: string;
  /** How far towards `color` the wall goes where this wear is strongest, 0 to 1. */
  strength: number;
}

/**
 * Age and wear on the walls, laid over the wallpaper: a few generated variants for each kind of
 * wall face, chosen at random. Distances are metres on the wall. Ragged edges ease out at each
 * end of a face, so neighbouring faces join without a seam.
 */
export interface WallWearTheme {
  /** Detail of the wear texture, pixels per metre of wall. */
  pixelsPerMetre: number;
  /** Border around each face in the wear texture, pixels; stops faces bleeding into each other. */
  paddingPx: number;
  seed: number;
  /** Different drawings of wear for each pair of corner kinds a face can have at its ends. */
  variantsPerCornerPair: number;
  /** How much the reach of each band wanders along its length, share of that reach, 0 to 1. */
  raggedness: {
    share: number;
    /** Size of the wander, metres. */
    scaleMetres: number;
    /** Distance from each end of a face over which the wander eases out, metres. */
    endEaseMetres: number;
  };
  /** Blotchy unevenness in every effect's strength, share, 0 to 1. */
  blotchiness: { share: number; /** Size of the blotches, metres. */ scaleMetres: number };
  /** Dirt and scuffs along the bottom of the wall. */
  floorGrime: WearEffect & { heightMetres: number };
  /** Dust and staining where the wall meets the ceiling. */
  ceilingDust: WearEffect & { depthMetres: number };
  /** Dust built up in corners that face inwards. */
  insideCorners: WearEffect & { widthMetres: number };
  /** Rubbed, scuffed edges on corners that stick out, where people brush past. */
  outerCorners: WearEffect & {
    widthMetres: number;
    /** Height band where the scuffing is, metres above the floor. */
    lowestMetres: number;
    highestMetres: number;
    /** Share of the effect made of horizontal scuff streaks, the rest is even rubbing, 0 to 1. */
    streakShare: number;
    /** Size of the streaks, metres. */
    streakLengthMetres: number;
    streakHeightMetres: number;
  };
}

/**
 * Now and then, far off, a soft chime of a number being called in a queue: a few bell-like
 * notes, one after another, muffled and with a long tail, from no particular direction. Silent
 * with a volume of 0 (Level 0).
 */
export interface ChimeTheme {
  /** Loudness, 0 to 1; 0 is no chime. */
  volume: number;
  /** Time between one chime and the next, at random between these, seconds. */
  minGapSeconds: number;
  maxGapSeconds: number;
  /** The notes, in order, Hz. */
  notesHz: number[];
  /** Time from one note to the next, seconds. */
  noteGapSeconds: number;
  /** Time each note rings for, seconds (it fades to near silence over this). */
  ringSeconds: number;
  /** Overtones above each note: multiples of its pitch, and their loudness against it, 0 to 1. */
  overtones: { ratio: number; gain: number }[];
  /** Muffles it, as if through walls: a low-pass filter, Hz. */
  lowpassHz: number;
  /** A faint echo, as in a large empty room. */
  echo: { delaySeconds: number; feedback: number; gain: number };
}

export interface HumTheme {
  /** Overall volume, 0 to 1. */
  volume: number;
  /** Mains frequency the lights hum at, Hz (60 in the Americas, 50 in most other places). */
  mainsHz: number;
  /** Gain of the low mains-frequency hum. */
  mainsGain: number;
  /** The light fittings' buzz: a harmonic of mains, softened by a low-pass filter. */
  buzz: { harmonic: number; gain: number; lowpassHz: number };
  /** A quieter, higher harmonic. */
  overtone: { harmonic: number; gain: number };
  /** Air handling: filtered noise. */
  air: { gain: number; lowpassHz: number; loopSeconds: number };
  /** A slow rise and fall in volume. */
  wobble: { rateHz: number; /** Share of the volume it varies by, 0 to 1. */ depth: number };
}

/** One foot's step, as multiples of the standard step's loudness and pitch. */
export interface FootTheme {
  gain: number;
  pitch: number;
}

/**
 * The player's own footsteps on this level's floor (design decision 42): a dull thump with a
 * faint brush, one with each step actually walked.
 */
export interface FootstepsTheme {
  /** Overall loudness, 0 to 1. */
  volume: number;
  /** How the steps fall as the player walks. */
  steps: StepSettings;
  /** The two feet sound slightly different, as real feet do. */
  feet: { left: FootTheme; right: FootTheme };
  /** Random change in loudness and in pitch from step to step, each as a share, 0 to 1. */
  gainVariation: number;
  pitchVariation: number;
  /** The dull thump of the foot landing: noise through a low-pass filter (cutoff Hz, Q). */
  thump: { cutoffHz: number; q: number; gain: number; decaySeconds: number };
  /** Its weight: a low tone falling in pitch as it dies away, Hz from and to. */
  body: { startHz: number; endHz: number; gain: number; decaySeconds: number };
  /**
   * The faint brush of the carpet's pile: noise through a band-pass filter (centre Hz, Q),
   * starting a moment after the thump, seconds.
   */
  brush: {
    delaySeconds: number;
    bandHz: number;
    bandQ: number;
    gain: number;
    decaySeconds: number;
  };
  /** Length of the stored noise the steps are cut from, seconds. */
  noiseSeconds: number;
}

/** A point or size in metres: [x, y, z]. y is up. */
export type Vec3Metres = [number, number, number];

/** One simple shape that is part of an office object. Positions are of the shape's centre,
 * relative to the point on the floor under the object's middle. */
export type PropPart =
  | { shape: 'box'; sizeMetres: Vec3Metres; positionMetres: Vec3Metres; color: string }
  | {
      shape: 'cylinder';
      diameterTopMetres: number;
      diameterBottomMetres: number;
      heightMetres: number;
      positionMetres: Vec3Metres;
      color: string;
    };

/** A kind of office object left lying on the floor. */
export interface PropKind {
  /** What the player is told when they look closer at one that is not the key. */
  message: string;
  parts: PropPart[];
}

/**
 * Light wear on ordinary office objects: scratches and rubbed scuffs drawn on generated textures,
 * and slightly dusty, dull colours. The object hiding the key has none: it is a fake, too clean.
 */
export interface PropWearTheme {
  /** Different wear textures made; each ordinary object gets one at random. */
  variants: number;
  /** Size of each wear texture, pixels (square; it is stretched over each face of an object). */
  textureSizePx: number;
  /** Thin straight scratches. */
  scratches: {
    minCount: number;
    maxCount: number;
    minLengthPx: number;
    maxLengthPx: number;
    widthPx: number;
    color: string;
    /** How strongly they show, 0 to 1. */
    alpha: number;
  };
  /** Soft, rubbed patches. */
  scuffs: {
    minCount: number;
    maxCount: number;
    minRadiusPx: number;
    maxRadiusPx: number;
    color: string;
    /** How strongly they show at their middle, 0 to 1 (they fade out to their edge). */
    alpha: number;
  };
  /** Dusty, dull colour. */
  dust: {
    /** How far each colour is greyed towards its own brightness, 0 to 1. */
    greyShare: number;
    /** Each colour is multiplied by this, 0 to 1 (1 leaves it as bright). */
    brightness: number;
  };
}

export interface PropsTheme {
  /** The kinds of object that can appear; each object is one of these, chosen at random. */
  kinds: Record<string, PropKind>;
  /** Sides used to draw round shapes. */
  cylinderSegments: number;
  wear: PropWearTheme;
}

/**
 * The way out: a narrow, door-height crack of light that appears once the player has the key.
 * While walls hide it, a dimmer copy shows through them where it is, so it can be found from afar.
 */
export interface ExitDoorTheme {
  widthMetres: number;
  heightMetres: number;
  /** How far it stands out from the wall, metres; stops it flickering into the wallpaper. */
  wallGapMetres: number;
  color: string;
  /** Narrowest it is drawn on screen however far away it is, pixels. */
  minWidthPixels: number;
  /** The dimmer copy of the crack seen through walls while they hide it. */
  throughWalls: {
    /** Brightness compared with the crack itself, 0 to 1. */
    opacity: number;
    /** Time to fade in or out as walls start or stop hiding the crack, seconds. */
    fadeSeconds: number;
  };
}

/**
 * Rows of joined plastic chairs standing along room walls (design decision 43), one row to a
 * cell's edge; rows in neighbouring cells meet as one long row. Placed by the map generator
 * (GenerationConfig.chairs); built of boxes and lit like the office objects.
 */
export interface ChairsTheme {
  /** Seats in one cell's length of a row. */
  seatsPerCell: number;
  seat: {
    widthMetres: number;
    depthMetres: number;
    thicknessMetres: number;
    /** Height of the top of the seat above the floor, metres. */
    heightMetres: number;
    color: string;
  };
  back: {
    /** Height of the back above the seat, metres. */
    heightMetres: number;
    thicknessMetres: number;
    color: string;
  };
  /** The metal beam the seats sit on, and the legs at each end of a cell's length of row. */
  frame: {
    color: string;
    beamSizeMetres: number;
    legWidthMetres: number;
    /** How far in from each end of a cell's length of row the legs stand, metres. */
    legInsetMetres: number;
  };
  /** Gap between the wall and the back of a row facing into the room, metres. */
  wallGapMetres: number;
  /** Gap between the wall and the front of a row turned to face it, metres. */
  facingWallGapMetres: number;
  /** Space kept clear of office objects around a row, metres. */
  objectMarginMetres: number;
}

export interface LevelTheme {
  lighting: LightingTheme;
  chairs: ChairsTheme;
  props: PropsTheme;
  exitDoor: ExitDoorTheme;
  textures: {
    /** What covers the walls: wallpaper, or paint. */
    wallKind: 'wallpaper' | 'paint';
    wallpaper: WallpaperTheme;
    paint: PaintTheme;
    wallWear: WallWearTheme;
    /** What covers the floor: carpet, or lino tiles. */
    floorKind: 'carpet' | 'lino';
    carpet: CarpetTheme;
    lino: LinoTheme;
    ceiling: CeilingTheme;
  };
  audio: {
    hum: HumTheme;
    footsteps: FootstepsTheme;
    chime: ChimeTheme;
  };
}

/** The standard Level 0 look: an ordinary, slightly worn office. */
export const DEFAULT_THEME: LevelTheme = {
  lighting: {
    panel: {
      widthMetres: 0.6,
      lengthMetres: 1.2,
      ceilingGapMetres: 0.01,
      color: '#fffae6',
      deadColor: '#77735f',
    },
    point: {
      color: '#fff5d6',
      intensity: 0.55,
      rangeMetres: 7,
      dropBelowCeilingMetres: 0.4,
    },
    fill: {
      skyColor: '#fff2cc',
      groundColor: '#8c856b',
      intensity: 0.245,
    },
  },
  // Only on levels whose map settings place chairs (Level 0 has none).
  chairs: {
    seatsPerCell: 4,
    seat: {
      widthMetres: 0.44,
      depthMetres: 0.42,
      thicknessMetres: 0.04,
      heightMetres: 0.45,
      color: '#4f6478',
    },
    back: { heightMetres: 0.4, thicknessMetres: 0.04, color: '#4f6478' },
    frame: {
      color: '#7e8286',
      beamSizeMetres: 0.05,
      legWidthMetres: 0.04,
      legInsetMetres: 0.15,
    },
    wallGapMetres: 0.05,
    facingWallGapMetres: 0.12,
    objectMarginMetres: 0.15,
  },
  textures: {
    wallKind: 'wallpaper',
    floorKind: 'carpet',
    wallpaper: {
      metresPerRepeat: 1,
      resolution: 512,
      seed: 1,
      baseColor: '#c6b86c',
      stripes: {
        perRepeat: 8,
        color: '#786428',
        opacity: 0.16,
        widthPx: 2,
        secondLineOffsetPx: 5,
        secondLineWidthPx: 1,
      },
      motif: {
        color: '#8c7832',
        opacity: 0.12,
        halfWidthPx: 5,
        halfHeightPx: 7,
      },
      noiseAmount: 10,
    },
    // Used by levels with painted walls (wallKind 'paint'); Level 0 has wallpaper.
    paint: {
      metresPerRepeat: 1,
      resolution: 512,
      seed: 5,
      baseColor: '#b9c7ae',
      band: { color: '#7f9579', heightMetres: 1 },
      rail: { color: '#d8dccd', heightMetres: 0.05 },
      rollerMarks: { count: 14, widthPx: 30, color: '#ffffff', opacity: 0.035 },
      noiseAmount: 8,
    },
    // Every kind of wear has the same strength, so none stands out over the others.
    wallWear: {
      pixelsPerMetre: 64,
      paddingPx: 4,
      seed: 4,
      variantsPerCornerPair: 4,
      raggedness: { share: 0.35, scaleMetres: 0.5, endEaseMetres: 0.5 },
      blotchiness: { share: 0.4, scaleMetres: 0.3 },
      floorGrime: { color: '#4f3f26', strength: 0.4, heightMetres: 0.35 },
      ceilingDust: { color: '#5c5238', strength: 0.4, depthMetres: 0.3 },
      insideCorners: { color: '#55472e', strength: 0.4, widthMetres: 0.3 },
      outerCorners: {
        color: '#4a3e2a',
        strength: 0.4,
        widthMetres: 0.25,
        lowestMetres: 0.2,
        highestMetres: 1.5,
        streakShare: 0.6,
        streakLengthMetres: 0.25,
        streakHeightMetres: 0.03,
      },
    },
    carpet: {
      metresPerRepeat: 2,
      resolution: 1024,
      seed: 2,
      baseColor: '#98865c',
      mottling: {
        count: 160,
        minRadiusPx: 20,
        maxRadiusPx: 110,
        darkShare: 0.5,
        darkColor: '#5a4b2d',
        darkOpacity: 0.05,
        lightColor: '#c8b98c',
        lightOpacity: 0.04,
      },
      flecks: {
        count: 12000,
        sizePx: 2,
        darkShare: 0.5,
        darkColor: '#504128',
        darkOpacity: 0.35,
        lightColor: '#cdbe96',
        lightOpacity: 0.3,
      },
      noiseAmount: 36,
    },
    // Used by levels with lino floors (floorKind 'lino'); Level 0 has carpet.
    lino: {
      metresPerRepeat: 1.2,
      resolution: 512,
      seed: 6,
      baseColor: '#9a9a92',
      tilesPerRepeat: 4,
      seams: { color: '#4a4a44', widthPx: 2, opacity: 0.5 },
      tileShadeAmount: 10,
      flecks: {
        count: 9000,
        sizePx: 2,
        darkShare: 0.6,
        darkColor: '#3c3c38',
        darkOpacity: 0.45,
        lightColor: '#e4e4dc',
        lightOpacity: 0.4,
      },
      noiseAmount: 10,
    },
    ceiling: {
      metresPerRepeat: 1.2,
      resolution: 512,
      seed: 3,
      baseColor: '#a8903c',
      tilesPerRepeat: 2,
      pits: {
        count: 5000,
        color: '#504b3c',
        opacity: 0.18,
      },
      grid: {
        color: '#8a7430',
        widthPx: 6,
      },
      noiseAmount: 12,
    },
  },
  props: {
    cylinderSegments: 16,
    wear: {
      variants: 4,
      textureSizePx: 256,
      scratches: {
        minCount: 4,
        maxCount: 9,
        minLengthPx: 20,
        maxLengthPx: 70,
        widthPx: 1.5,
        color: '#3a342a',
        alpha: 0.35,
      },
      scuffs: {
        minCount: 2,
        maxCount: 5,
        minRadiusPx: 12,
        maxRadiusPx: 34,
        color: '#5a5040',
        alpha: 0.18,
      },
      dust: { greyShare: 0.2, brightness: 0.92 },
    },
    kinds: {
      mug: {
        message: 'Just an old mug.',
        parts: [
          {
            shape: 'cylinder',
            diameterTopMetres: 0.085,
            diameterBottomMetres: 0.08,
            heightMetres: 0.095,
            positionMetres: [0, 0.0475, 0],
            color: '#e4e0d4',
          },
          {
            shape: 'box',
            sizeMetres: [0.03, 0.055, 0.012],
            positionMetres: [0.05, 0.05, 0],
            color: '#e4e0d4',
          },
        ],
      },
      paperStack: {
        message: 'A stack of paper. Every page is blank.',
        parts: [
          {
            shape: 'box',
            sizeMetres: [0.21, 0.04, 0.297],
            positionMetres: [0, 0.02, 0],
            color: '#eeebe0',
          },
        ],
      },
      cardboardBox: {
        message: 'An empty cardboard box.',
        parts: [
          {
            shape: 'box',
            sizeMetres: [0.45, 0.3, 0.35],
            positionMetres: [0, 0.15, 0],
            color: '#9c7646',
          },
          {
            shape: 'box',
            sizeMetres: [0.06, 0.004, 0.352],
            positionMetres: [0, 0.3, 0],
            color: '#c4ab78',
          },
        ],
      },
      stapler: {
        message: 'A stapler. It is empty.',
        parts: [
          {
            shape: 'box',
            sizeMetres: [0.045, 0.015, 0.16],
            positionMetres: [0, 0.0075, 0],
            color: '#2a2a2a',
          },
          {
            shape: 'box',
            sizeMetres: [0.038, 0.025, 0.15],
            positionMetres: [0, 0.0275, -0.005],
            color: '#3c4048',
          },
        ],
      },
      deskPhone: {
        message: 'An office phone. No dial tone.',
        parts: [
          {
            shape: 'box',
            sizeMetres: [0.2, 0.06, 0.18],
            positionMetres: [0, 0.03, 0],
            color: '#d6d2c6',
          },
          {
            shape: 'box',
            sizeMetres: [0.05, 0.04, 0.2],
            positionMetres: [-0.055, 0.08, 0],
            color: '#cbc7ba',
          },
        ],
      },
      binder: {
        message: 'A binder of forms that make no sense.',
        parts: [
          {
            shape: 'box',
            sizeMetres: [0.3, 0.06, 0.32],
            positionMetres: [0, 0.03, 0],
            color: '#2f4c74',
          },
        ],
      },
      wasteBin: {
        message: 'A wastepaper bin. Empty.',
        parts: [
          {
            shape: 'cylinder',
            diameterTopMetres: 0.3,
            diameterBottomMetres: 0.24,
            heightMetres: 0.35,
            positionMetres: [0, 0.175, 0],
            color: '#4a4a48',
          },
        ],
      },
    },
  },
  exitDoor: {
    widthMetres: 0.01,
    heightMetres: 2.0,
    wallGapMetres: 0.005,
    color: '#ffffff',
    minWidthPixels: 2,
    // Three quarters dimmer than the crack itself.
    throughWalls: {
      opacity: 0.25,
      fadeSeconds: 0.3,
    },
  },
  audio: {
    hum: {
      volume: 0.22,
      mainsHz: 60,
      mainsGain: 0.35,
      buzz: { harmonic: 2, gain: 0.12, lowpassHz: 450 },
      overtone: { harmonic: 4, gain: 0.03 },
      air: { gain: 0.18, lowpassHz: 700, loopSeconds: 3 },
      wobble: { rateHz: 0.23, depth: 0.08 },
    },
    footsteps: {
      volume: 0.3,
      steps: {
        // At the player's 6.9 m/s, about 3.7 steps a second.
        stepLengthMetres: 1.85,
        firstStepMetres: 0.2,
        minSpeed: 0.5,
        stopSeconds: 0.15,
      },
      feet: { left: { gain: 1, pitch: 1 }, right: { gain: 0.85, pitch: 0.94 } },
      gainVariation: 0.15,
      pitchVariation: 0.08,
      thump: { cutoffHz: 220, q: 0.7, gain: 1, decaySeconds: 0.09 },
      body: { startHz: 70, endHz: 40, gain: 0.35, decaySeconds: 0.07 },
      brush: { delaySeconds: 0.015, bandHz: 700, bandQ: 0.9, gain: 0.08, decaySeconds: 0.07 },
      noiseSeconds: 0.5,
    },
    // Silent on Level 0; the settings are the defaults for levels that turn it up.
    chime: {
      volume: 0,
      minGapSeconds: 25,
      maxGapSeconds: 70,
      notesHz: [659.3, 523.3],
      noteGapSeconds: 0.55,
      ringSeconds: 2.2,
      overtones: [
        { ratio: 2, gain: 0.25 },
        { ratio: 3.01, gain: 0.08 },
      ],
      lowpassHz: 1400,
      echo: { delaySeconds: 0.32, feedback: 0.35, gain: 0.4 },
    },
  },
};
