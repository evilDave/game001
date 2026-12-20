import type { Scene } from '@babylonjs/core/scene';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RENDERING_CONFIG } from './config/rendering';
import type {
  CarpetTheme,
  CeilingTheme,
  LinoTheme,
  PaintTheme,
  WallWearTheme,
  WallpaperTheme,
} from './config/theme';
import { color3, rgba } from './color';
import { smoothstep, valueNoise2D } from './noise';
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

  drawFlecks(ctx, size, random, flecks);
  addNoise(ctx, size, random, theme.noiseAmount);
  return toTexture('carpet', canvas, scene);
}

/** Scatter small light and dark flecks over the whole texture. */
function drawFlecks(
  ctx: CanvasRenderingContext2D,
  size: number,
  random: Random,
  flecks: CarpetTheme['flecks'],
) {
  const darkFleck = rgba(flecks.darkColor, flecks.darkOpacity);
  const lightFleck = rgba(flecks.lightColor, flecks.lightOpacity);
  for (let i = 0; i < flecks.count; i++) {
    ctx.fillStyle = random() < flecks.darkShare ? darkFleck : lightFleck;
    const x = Math.floor(random() * size);
    const y = Math.floor(random() * size);
    ctx.fillRect(x, y, flecks.sizePx, flecks.sizePx);
  }
}

/** Speckled lino tiles, each a shade lighter or darker than the next, with thin seams. */
export function createLinoTexture(scene: Scene, theme: LinoTheme): DynamicTexture {
  const { resolution: size, seams } = theme;
  const tile = size / theme.tilesPerRepeat;
  const random = createRandom(theme.seed);
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = theme.baseColor;
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < theme.tilesPerRepeat; row++) {
    for (let col = 0; col < theme.tilesPerRepeat; col++) {
      const shade = (random() - 0.5) * 2 * theme.tileShadeAmount;
      ctx.fillStyle =
        shade < 0 ? `rgba(0,0,0,${-shade / 255})` : `rgba(255,255,255,${shade / 255})`;
      ctx.fillRect(col * tile, row * tile, tile, tile);
    }
  }
  drawFlecks(ctx, size, random, theme.flecks);

  // Seams along each tile's top and left edges, so the texture tiles seamlessly.
  ctx.fillStyle = rgba(seams.color, seams.opacity);
  for (let i = 0; i < theme.tilesPerRepeat; i++) {
    ctx.fillRect(i * tile, 0, seams.widthPx, size);
    ctx.fillRect(0, i * tile, size, seams.widthPx);
  }

  addNoise(ctx, size, random, theme.noiseAmount);
  return toTexture('lino', canvas, scene);
}

/**
 * Painted walls: the texture covers the wall's whole height (`heightMetres`) once, with the
 * darker band from the floor and the rail on top of it, and repeats along the wall.
 */
export function createPaintTexture(
  scene: Scene,
  theme: PaintTheme,
  heightMetres: number,
): DynamicTexture {
  const { resolution: size, band, rail, rollerMarks } = theme;
  const random = createRandom(theme.seed);
  const [canvas, ctx] = createCanvas(size);
  const pxPerMetre = size / heightMetres;

  ctx.fillStyle = theme.baseColor;
  ctx.fillRect(0, 0, size, size);
  // The top of the canvas is the ceiling, the bottom the floor.
  const bandTop = size - band.heightMetres * pxPerMetre;
  ctx.fillStyle = band.color;
  ctx.fillRect(0, bandTop, size, size - bandTop);

  ctx.fillStyle = rgba(rollerMarks.color, rollerMarks.opacity);
  for (let i = 0; i < rollerMarks.count; i++) {
    const x = random() * size;
    for (const dx of [-size, 0, size]) ctx.fillRect(x + dx, 0, rollerMarks.widthPx, size);
  }

  const railHeight = Math.max(1, rail.heightMetres * pxPerMetre);
  ctx.fillStyle = rail.color;
  ctx.fillRect(0, bandTop - railHeight, size, railHeight);

  addNoise(ctx, size, random, theme.noiseAmount);
  return toTexture('paint', canvas, scene);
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

/** What a wall face meets at one of its ends. */
export type CornerKind = 'none' | 'inside' | 'outer';

const CORNER_KINDS: CornerKind[] = ['none', 'inside', 'outer'];

/** One drawing of wear for a wall face. */
interface WearFace {
  lengthMetres: number;
  heightMetres: number;
  /** What the face meets at its start and at its end. */
  corners: [CornerKind, CornerKind];
  /** Shifts the noise so each variant looks different. */
  noiseOffset: number;
}

/** A face's area in the wear texture, as texture coordinates: start-bottom and end-top corners. */
export interface WearRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export interface WallWear {
  texture: DynamicTexture;
  /** Where in the texture a variant of wear for a face with these corners is. */
  rect(start: CornerKind, end: CornerKind, variant: number): WearRect;
}

/**
 * Not tunables: offsets that keep the different noise patterns and walls from matching each
 * other.
 */
const NOISE_CHANNEL = { ragged: 1, blotch: 2, streak: 3 } as const;
const NOISE_DECORRELATE = { variant: 517.3, cornerEnd: 37.1 } as const;

/**
 * Age and wear for wall faces, packed into one texture: grime along the floor, dust under the
 * ceiling, dust in inside corners, and scuffing on outer corners. There are a few variants for
 * every pair of corner kinds a face can have at its ends; each face uses one at random. The
 * ragged edges ease back to their usual reach at both ends of a face, so any two variants meet
 * without a seam. It is used as a multiply layer over the lit wallpaper, so white means no wear.
 */
export function createWallWearTexture(
  scene: Scene,
  theme: WallWearTheme,
  lengthMetres: number,
  heightMetres: number,
): WallWear {
  const faces: WearFace[] = [];
  for (const start of CORNER_KINDS) {
    for (const end of CORNER_KINDS) {
      for (let v = 0; v < theme.variantsPerCornerPair; v++) {
        faces.push({
          lengthMetres,
          heightMetres,
          corners: [start, end],
          noiseOffset: faces.length * NOISE_DECORRELATE.variant,
        });
      }
    }
  }
  const ppm = theme.pixelsPerMetre;
  const pad = theme.paddingPx;
  const slotW = Math.ceil(Math.max(...faces.map((f) => f.lengthMetres)) * ppm) + 2 * pad;
  const slotH = Math.ceil(Math.max(...faces.map((f) => f.heightMetres)) * ppm) + 2 * pad;
  const slotCols = Math.ceil(Math.sqrt(faces.length));
  const slotRows = Math.ceil(faces.length / slotCols);
  const width = slotCols * slotW;
  const height = slotRows * slotH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  const image = ctx.createImageData(width, height);
  image.data.fill(255);

  const tint = (hex: string) => {
    const c = color3(hex);
    return [c.r, c.g, c.b];
  };
  const effects = {
    floor: tint(theme.floorGrime.color),
    ceiling: tint(theme.ceilingDust.color),
    inside: tint(theme.insideCorners.color),
    outer: tint(theme.outerCorners.color),
  };
  const noise = (x: number, y: number, channel: number) =>
    valueNoise2D(x, y, theme.seed * 16 + channel);
  /** A factor around 1 that varies by up to ±share. */
  const vary = (n: number, share: number) => 1 + share * (n * 2 - 1);

  const rects: WearRect[] = [];

  faces.forEach((face, index) => {
    const { lengthMetres: len, heightMetres: h } = face;
    const slotX = (index % slotCols) * slotW;
    const slotY = Math.floor(index / slotCols) * slotH;
    const lineKey = face.noiseOffset;
    const { raggedness: rag, blotchiness: blotch } = theme;

    const cornerEnds = face.corners.map((kind, end) => ({
      kind,
      along: end * NOISE_DECORRELATE.cornerEnd,
    }));

    const faceW = len * ppm;
    const faceH = h * ppm;
    for (let py = slotY; py < slotY + slotH; py++) {
      // Padding repeats the face's edge pixels, by clamping to the face.
      const y = Math.min(h, Math.max(0, h - (py - slotY - pad + 0.5) / ppm));
      for (let px = slotX; px < slotX + slotW; px++) {
        const t = Math.min(len, Math.max(0, (px - slotX - pad + 0.5) / ppm));
        const along = t;
        // Raggedness and blotchiness ease out towards the face's ends, so faces join smoothly.
        const ease =
          smoothstep(0, rag.endEaseMetres, t) * smoothstep(0, rag.endEaseMetres, len - t);
        const raggedAlong = vary(
          noise(along / rag.scaleMetres, lineKey, NOISE_CHANNEL.ragged),
          rag.share * ease,
        );
        const blotchy = vary(
          noise(along / blotch.scaleMetres, y / blotch.scaleMetres + lineKey, NOISE_CHANNEL.blotch),
          blotch.share * ease,
        );

        let r = 1;
        let g = 1;
        let b = 1;
        const apply = (color: number[], strength: number, shape: number) => {
          const a = Math.min(1, Math.max(0, strength * shape * blotchy));
          r *= 1 - a * (1 - color[0]);
          g *= 1 - a * (1 - color[1]);
          b *= 1 - a * (1 - color[2]);
        };

        const fg = theme.floorGrime;
        apply(effects.floor, fg.strength, 1 - smoothstep(0, fg.heightMetres * raggedAlong, y));
        const cd = theme.ceilingDust;
        apply(effects.ceiling, cd.strength, 1 - smoothstep(0, cd.depthMetres * raggedAlong, h - y));

        cornerEnds.forEach((corner, end) => {
          if (corner.kind === 'none') return;
          const distance = end === 0 ? t : len - t;
          const raggedUp = vary(
            noise(y / rag.scaleMetres, corner.along + lineKey, NOISE_CHANNEL.ragged),
            rag.share,
          );
          if (corner.kind === 'inside') {
            const ic = theme.insideCorners;
            apply(
              effects.inside,
              ic.strength,
              1 - smoothstep(0, ic.widthMetres * raggedUp, distance),
            );
          } else {
            const oc = theme.outerCorners;
            const near = 1 - smoothstep(0, oc.widthMetres * raggedUp, distance);
            // The scuffed band fades in and out over the corner's width.
            const band =
              smoothstep(oc.lowestMetres - oc.widthMetres, oc.lowestMetres, y) *
              (1 - smoothstep(oc.highestMetres, oc.highestMetres + oc.widthMetres, y));
            const streak = noise(
              along / oc.streakLengthMetres,
              y / oc.streakHeightMetres + lineKey,
              NOISE_CHANNEL.streak,
            );
            const scuff = 1 - oc.streakShare + oc.streakShare * streak * streak;
            apply(effects.outer, oc.strength, near * band * scuff);
          }
        });

        const i = (py * width + px) * 4;
        image.data[i] = r * 255;
        image.data[i + 1] = g * 255;
        image.data[i + 2] = b * 255;
      }
    }

    // Canvas rows run downwards and the texture's v runs upwards.
    rects.push({
      u0: (slotX + pad) / width,
      u1: (slotX + pad + faceW) / width,
      v0: 1 - (slotY + pad + faceH) / height,
      v1: 1 - (slotY + pad) / height,
    });
  });

  ctx.putImageData(image, 0, 0);
  const texture = toTexture('wall-wear', canvas, scene);
  texture.wrapU = Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  texture.coordinatesIndex = 1;
  return {
    texture,
    rect: (start, end, variant) =>
      rects[
        (CORNER_KINDS.indexOf(start) * CORNER_KINDS.length + CORNER_KINDS.indexOf(end)) *
          theme.variantsPerCornerPair +
          (variant % theme.variantsPerCornerPair)
      ],
  };
}
