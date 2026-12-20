import { MINIMAP_CONFIG } from './config/minimap';
import type { LevelTheme } from './config/theme';

/** How a map colour is made from a covering's colour (MINIMAP_CONFIG.colors.floor and .wall). */
export interface MapColorRule {
  hueShiftDegrees: number;
  saturationTimes: number;
  lightnessPercent: number;
  alpha: number;
}

/** A level's map colours for floor and walls, as CSS colours. */
export interface MapColors {
  floor: string;
  wall: string;
}

/**
 * The map's floor and wall colours for a level with `theme`: made from the colours of its floor
 * and wall coverings, so each level's map matches the level (design decision 24).
 */
export function mapColors(theme: LevelTheme): MapColors {
  const { textures } = theme;
  const floor = textures.floorKind === 'lino' ? textures.lino : textures.carpet;
  const wall = textures.wallKind === 'paint' ? textures.paint : textures.wallpaper;
  const { colors } = MINIMAP_CONFIG;
  return {
    floor: mapColor(floor.baseColor, colors.floor),
    wall: mapColor(wall.baseColor, colors.wall),
  };
}

/** `hex` (#rrggbb) changed by `rule`, as a CSS rgba() colour. */
export function mapColor(hex: string, rule: MapColorRule): string {
  const [h, s] = toHsl(hex);
  const hue = (((h + rule.hueShiftDegrees) % 360) + 360) % 360;
  const saturation = Math.min(1, s * rule.saturationTimes);
  const [r, g, b] = fromHsl(hue, saturation, rule.lightnessPercent / 100);
  return `rgba(${r}, ${g}, ${b}, ${rule.alpha})`;
}

/** Hue (degrees), saturation and lightness (0 to 1) of `hex` (#rrggbb). */
function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  if (chroma === 0) return [0, 0, lightness];
  const saturation = chroma / (1 - Math.abs(2 * lightness - 1));
  let hue: number;
  if (max === r) hue = ((g - b) / chroma) % 6;
  else if (max === g) hue = (b - r) / chroma + 2;
  else hue = (r - g) / chroma + 4;
  return [(hue * 60 + 360) % 360, saturation, lightness];
}

/** Red, green and blue (0 to 255) of a hue (degrees), saturation and lightness (0 to 1). */
function fromHsl(hue: number, saturation: number, lightness: number): [number, number, number] {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - chroma / 2;
  const sector = Math.floor(hue / 60) % 6;
  const [r, g, b] = [
    [chroma, x, 0],
    [x, chroma, 0],
    [0, chroma, x],
    [0, x, chroma],
    [x, 0, chroma],
    [chroma, 0, x],
  ][sector];
  return [r, g, b].map((v) => Math.round((v + m) * 255)) as [number, number, number];
}
