export interface Rng { next: () => number; int: (a: number, b: number) => number; pick: <T>(a: readonly T[]) => T; shuffle: <T>(a: readonly T[]) => T[] }
export function makeRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (a: number, b: number) => a + Math.floor(next() * (b - a + 1));
  return { next, int, pick: (a) => a[int(0, a.length - 1)], shuffle: (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = int(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; } };
}
export const newSeed = () => Math.floor(Math.random() * 1e9);
