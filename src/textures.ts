import type { Scene } from '@babylonjs/core/scene';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RENDERING_CONFIG } from './config/rendering';
import type { CarpetTheme, CeilingTheme, WallpaperTheme } from './config/theme';
import { rgba } from './color';
import { createRandom, type Random } from './random';

/**
 * Textures generated in code (design decision 7), from the settings in a level's theme. Every
 * texture tiles seamlessly, and the seed makes it look the same on every load.
 */

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return [canvas, ctx];
}

function toTexture(name: string, canvas: HTMLCanvasElement, scene: Scene): DynamicTexture {
  const texture = new DynamicTexture(name, canvas, scene, true);
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = RENDERING_CONFIG.textureAnisotropy;
  texture.update();
  return texture;
}

/** Shift every pixel's brightness by a random amount up to ±amount/2. */
function addNoise(ctx: CanvasRenderingContext2D, size: number, random: Random, amount: number) {
  const image = ctx.getImageData(0, 0, size, size);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (random() - 0.5) * amount;
    data[i] += n;
    data[i + 1] += n;
    data[i + 2] += n;
  }
  ctx.putImageData(image, 0, 0);
}

/** Draw a circle so that it wraps around the edges, keeping the texture seamless. */
function wrappedCircle(
  ctx: CanvasRenderingContext2D,
  size: number,
  x: number,
  y: number,
  r: number,
) {
  for (const dx of [-size, 0, size]) {
    for (const dy of [-size, 0, size]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Mono-yellow wallpaper with faint vertical stripes and a small repeating motif. */
export function createWallpaperTexture(scene: Scene, theme: WallpaperTheme): DynamicTexture {
  const { resolution: size, stripes, motif } = theme;
  const spacing = size / stripes.perRepeat;
  const random = createRandom(theme.seed);
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = theme.baseColor;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = rgba(stripes.color, stripes.opacity);
  for (let x = 0; x < size; x += spacing) {
    ctx.fillRect(x, 0, stripes.widthPx, size);
    ctx.fillRect(x + stripes.secondLineOffsetPx, 0, stripes.secondLineWidthPx, size);
  }

  ctx.fillStyle = rgba(motif.color, motif.opacity);
  for (let x = spacing / 2; x < size; x += spacing) {
    for (let y = spacing / 2; y < size; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, y - motif.halfHeightPx);
      ctx.lineTo(x + motif.halfWidthPx, y);
      ctx.lineTo(x, y + motif.halfHeightPx);
      ctx.lineTo(x - motif.halfWidthPx, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  addNoise(ctx, size, random, theme.noiseAmount);
  return toTexture('wallpaper', canvas, scene);
}

/** Speckled, slightly mottled office carpet. */
export function createCarpetTexture(scene: Scene, theme: CarpetTheme): DynamicTexture {
  const { resolution: size, mottling, flecks } = theme;
  const random = createRandom(theme.seed);
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = theme.baseColor;
  ctx.fillRect(0, 0, size, size);

  const darkPatch = rgba(mottling.darkColor, mottling.darkOpacity);
  const lightPatch = rgba(mottling.lightColor, mottling.lightOpacity);
  for (let i = 0; i < mottling.count; i++) {
    ctx.fillStyle = random() < mottling.darkShare ? darkPatch : lightPatch;
    const radius = mottling.minRadiusPx + random() * (mottling.maxRadiusPx - mottling.minRadiusPx);
    wrappedCircle(ctx, size, random() * size, random() * size, radius);
  }

  const darkFleck = rgba(flecks.darkColor, flecks.darkOpacity);
  const lightFleck = rgba(flecks.lightColor, flecks.lightOpacity);
  for (let i = 0; i < flecks.count; i++) {
    ctx.fillStyle = random() < flecks.darkShare ? darkFleck : lightFleck;
    const x = Math.floor(random() * size);
    const y = Math.floor(random() * size);
    ctx.fillRect(x, y, flecks.sizePx, flecks.sizePx);
  }

  addNoise(ctx, size, random, theme.noiseAmount);
  return toTexture('carpet', canvas, scene);
}

/** Acoustic ceiling tiles in a metal grid. */
export function createCeilingTexture(scene: Scene, theme: CeilingTheme): DynamicTexture {
  const { resolution: size, pits, grid } = theme;
  const tile = size / theme.tilesPerRepeat;
  const random = createRandom(theme.seed);
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = theme.baseColor;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = rgba(pits.color, pits.opacity);
  for (let i = 0; i < pits.count; i++) {
    ctx.fillRect(Math.floor(random() * size), Math.floor(random() * size), 1, 1);
  }
  addNoise(ctx, size, random, theme.noiseAmount);

  // Grid bars are centred on tile edges; the ones at 0 and size overlap the edge, so they wrap.
  ctx.fillStyle = grid.color;
  for (let p = 0; p <= size; p += tile) {
    ctx.fillRect(p - grid.widthPx / 2, 0, grid.widthPx, size);
    ctx.fillRect(0, p - grid.widthPx / 2, size, grid.widthPx);
  }

  return toTexture('ceiling', canvas, scene);
}
