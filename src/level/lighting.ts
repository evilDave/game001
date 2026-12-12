import type { Color3 } from '@babylonjs/core/Maths/math.color';
import { cellCenter, type Level } from './level';
import { color3 } from '../color';

/** An RGB light level, each 0 to 1. */
export type Rgb = [number, number, number];

/**
 * The level's lighting, worked out ahead of time instead of by live lights, so that hundreds of
 * ceiling lights cost nothing per frame. It uses the same sums as Babylon's live lights: each
 * ceiling light fades in a straight line to nothing at its range and lights a surface by how
 * squarely it faces the light; the fill light blends from its ground colour (facing down) to its
 * sky colour (facing up). Like live lights without shadows, walls do not block light.
 */
export class BakedLighting {
  private readonly pointColor: Color3;
  private readonly sky: Color3;
  private readonly ground: Color3;
  /** Light positions bucketed by grid cell, for finding the lights near a point quickly. */
  private readonly buckets = new Map<number, { x: number; y: number; z: number }[]>();
  private readonly reachCells: number;

  constructor(private readonly level: Level) {
    const { lighting } = level.theme;
    this.pointColor = color3(lighting.point.color).scale(lighting.point.intensity);
    this.sky = color3(lighting.fill.skyColor).scale(lighting.fill.intensity);
    this.ground = color3(lighting.fill.groundColor).scale(lighting.fill.intensity);
    this.reachCells = Math.ceil(lighting.point.rangeMetres / level.cellSize);
    const y = level.ceilingHeight - lighting.point.dropBelowCeilingMetres;
    for (const position of level.lights) {
      const { x, z } = cellCenter(level, position);
      const key = this.key(position.col, position.row);
      const bucket = this.buckets.get(key) ?? [];
      bucket.push({ x, y, z });
      this.buckets.set(key, bucket);
    }
  }

  /** The light falling on a surface at (x, y, z) facing along the unit normal (nx, ny, nz). */
  at(x: number, y: number, z: number, nx: number, ny: number, nz: number): Rgb {
    const range = this.level.theme.lighting.point.rangeMetres;
    // Fill light.
    const up = ny * 0.5 + 0.5;
    let r = this.ground.r + (this.sky.r - this.ground.r) * up;
    let g = this.ground.g + (this.sky.g - this.ground.g) * up;
    let b = this.ground.b + (this.sky.b - this.ground.b) * up;

    // Ceiling lights within range.
    const col = Math.floor(x / this.level.cellSize);
    const row = this.level.rows - 1 - Math.floor(z / this.level.cellSize);
    let sum = 0;
    for (let dr = -this.reachCells; dr <= this.reachCells; dr++) {
      for (let dc = -this.reachCells; dc <= this.reachCells; dc++) {
        const c = col + dc;
        const rw = row + dr;
        if (c < 0 || rw < 0 || c >= this.level.cols || rw >= this.level.rows) continue;
        const bucket = this.buckets.get(this.key(c, rw));
        if (!bucket) continue;
        for (const light of bucket) {
          const lx = light.x - x;
          const ly = light.y - y;
          const lz = light.z - z;
          const distance = Math.hypot(lx, ly, lz);
          if (distance >= range || distance === 0) continue;
          const facing = (lx * nx + ly * ny + lz * nz) / distance;
          if (facing > 0) sum += facing * (1 - distance / range);
        }
      }
    }
    r += this.pointColor.r * sum;
    g += this.pointColor.g * sum;
    b += this.pointColor.b * sum;
    return [Math.min(1, r), Math.min(1, g), Math.min(1, b)];
  }

  private key(col: number, row: number): number {
    return row * (this.level.cols + 1) + col;
  }
}
