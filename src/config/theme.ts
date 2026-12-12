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

export interface LevelTheme {
  lighting: LightingTheme;
  textures: {
    wallpaper: WallpaperTheme;
    carpet: CarpetTheme;
    ceiling: CeilingTheme;
  };
  audio: {
    hum: HumTheme;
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
      intensity: 0.35,
    },
  },
  textures: {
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
    ceiling: {
      metresPerRepeat: 1.2,
      resolution: 512,
      seed: 3,
      baseColor: '#dedac8',
      tilesPerRepeat: 2,
      pits: {
        count: 5000,
        color: '#504b3c',
        opacity: 0.18,
      },
      grid: {
        color: '#c4c0b0',
        widthPx: 6,
      },
      noiseAmount: 12,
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
  },
};
