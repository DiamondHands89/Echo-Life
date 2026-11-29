// Seedable pseudo-random number generator (mulberry32).
// The game uses Math.random-like calls everywhere through this module so that
// tests can seed it and reproduce whole lives deterministically.

let state = (Date.now() ^ 0x9e3779b9) >>> 0;

export function seed(n: number): void {
  state = n >>> 0;
}

export function random(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [min, max] inclusive. */
export function int(min: number, max: number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

/** True with the given probability (0..1). */
export function chance(p: number): boolean {
  return random() < p;
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(random() * arr.length)];
}

export function pickWeighted<T>(items: readonly T[], weight: (t: T) => number): T | undefined {
  const total = items.reduce((s, it) => s + Math.max(0, weight(it)), 0);
  if (total <= 0) return undefined;
  let r = random() * total;
  for (const it of items) {
    r -= Math.max(0, weight(it));
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Roughly normal value around `mean` with spread `sd`, clamped to [lo, hi]. */
export function normal(mean: number, sd: number, lo = -Infinity, hi = Infinity): number {
  const u = 1 - random();
  const v = random();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return Math.min(hi, Math.max(lo, mean + z * sd));
}

let idCounter = 0;
export function uid(prefix = 'p'): string {
  idCounter = (idCounter + 1) % 1_000_000;
  return `${prefix}${Date.now().toString(36)}${idCounter.toString(36)}${Math.floor(random() * 1e6).toString(36)}`;
}
