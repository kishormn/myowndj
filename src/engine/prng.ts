/**
 * Mulberry32 deterministic PRNG for reproducible musical variations
 * and isolated per-track regeneration.
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  /** Returns a float in [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [min, max] inclusive */
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /** Returns true with probability p (0..1) */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Picks one item uniformly from a non-empty array */
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  /** Returns a float in [min, max] */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
}

export function createRandomSeed(): number {
  return Math.floor(Math.random() * 2_000_000_000) + 1;
}
