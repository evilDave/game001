/** Every property optional, all the way down. Arrays are replaced whole, not merged. */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A copy of base with any values in overrides replacing it, merging nested objects. */
export function deepMerge<T>(base: T, overrides: DeepPartial<T> | undefined): T {
  if (!overrides) return structuredClone(base);
  const result = structuredClone(base) as Record<string, unknown>;
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue;
    result[key] =
      isPlainObject(value) && isPlainObject(result[key])
        ? deepMerge(result[key], value as DeepPartial<unknown>)
        : value;
  }
  return result as T;
}
