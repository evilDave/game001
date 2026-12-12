import { Color3 } from '@babylonjs/core/Maths/math.color';

/** A Babylon colour from a hex string such as "#c6b86c". */
export function color3(hex: string): Color3 {
  return Color3.FromHexString(hex);
}

/** A CSS rgba() string from a hex colour and an opacity (0 to 1), for canvas drawing. */
export function rgba(hex: string, opacity: number): string {
  const c = Color3.FromHexString(hex);
  const to255 = (v: number) => Math.round(v * 255);
  return `rgba(${to255(c.r)}, ${to255(c.g)}, ${to255(c.b)}, ${opacity})`;
}
