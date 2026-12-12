import type { Scene } from '@babylonjs/core/scene';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { createRandom, type Random } from './random';

/**
 * Textures generated in code (design decision 7). Every texture tiles seamlessly, and each is
 * seeded so it looks the same on every load.
 */

/** How many metres of surface one repeat of each texture covers. */
export const TEXTURE_METRES = {
  wallpaper: 1,
  carpet: 2,
  ceiling: 1.2,
} as const;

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
  texture.anisotropicFilteringLevel = 8;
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
export function createWallpaperTexture(scene: Scene): DynamicTexture {
  const size = 512;
  const stripe = size / 8;
  const random = createRandom(1);
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = 'rgb(198, 184, 108)';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(120, 100, 40, 0.16)';
  for (let x = 0; x < size; x += stripe) {
    ctx.fillRect(x, 0, 2, size);
    ctx.fillRect(x + 5, 0, 1, size);
  }

  ctx.fillStyle = 'rgba(140, 120, 50, 0.12)';
  for (let x = stripe / 2; x < size; x += stripe) {
    for (let y = stripe / 2; y < size; y += stripe) {
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 7);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  addNoise(ctx, size, random, 10);
  return toTexture('wallpaper', canvas, scene);
}

/** Speckled, slightly mottled beige-brown office carpet. */
export function createCarpetTexture(scene: Scene): DynamicTexture {
  const size = 1024;
  const random = createRandom(2);
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = 'rgb(152, 134, 92)';
  ctx.fillRect(0, 0, size, size);

  // Low-frequency mottling: soft light and dark patches.
  for (let i = 0; i < 160; i++) {
    const dark = random() < 0.5;
    ctx.fillStyle = dark ? 'rgba(90, 75, 45, 0.05)' : 'rgba(200, 185, 140, 0.04)';
    wrappedCircle(ctx, size, random() * size, random() * size, 20 + random() * 90);
  }

  // Fibre flecks.
  for (let i = 0; i < 12000; i++) {
    const v = random();
    ctx.fillStyle = v < 0.5 ? 'rgba(80, 65, 40, 0.35)' : 'rgba(205, 190, 150, 0.3)';
    ctx.fillRect(Math.floor(random() * size), Math.floor(random() * size), 2, 2);
  }

  addNoise(ctx, size, random, 36);
  return toTexture('carpet', canvas, scene);
}

/** Off-white acoustic ceiling tiles (2 x 2 per repeat) in a metal grid. */
export function createCeilingTexture(scene: Scene): DynamicTexture {
  const size = 512;
  const tile = size / 2;
  const bar = 6;
  const random = createRandom(3);
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = 'rgb(222, 218, 200)';
  ctx.fillRect(0, 0, size, size);

  // Pits in the tile surface.
  ctx.fillStyle = 'rgba(80, 75, 60, 0.18)';
  for (let i = 0; i < 5000; i++) {
    ctx.fillRect(Math.floor(random() * size), Math.floor(random() * size), 1, 1);
  }
  addNoise(ctx, size, random, 12);

  // The grid bars, centred on tile edges; drawn at -bar/2 and size-bar/2 so they wrap.
  ctx.fillStyle = 'rgb(196, 192, 176)';
  for (let p = 0; p <= size; p += tile) {
    ctx.fillRect(p - bar / 2, 0, bar, size);
    ctx.fillRect(0, p - bar / 2, size, bar);
  }

  return toTexture('ceiling', canvas, scene);
}
