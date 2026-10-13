/**
 * Mulberry32. Every gameplay random draw comes from one of these, seeded
 * per shootout (TDD A.8). Cosmetic effects must use a different generator.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  getState(): number {
    return this.state;
  }

  nextU32(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  /** Unit interval [0, 1) in steps of 1/2^32. */
  nextUnit(): number {
    return this.nextU32() / 4294967296;
  }

  /**
   * Integer in [0, count). Rejection sampling avoids modulo bias.
   * `count` must be in 1..2^24 so the rejection bound fits in 32 bits cleanly.
   */
  nextBelow(count: number): number {
    if (!Number.isInteger(count) || count <= 0 || count > 0x0100_0000) {
      throw new Error(`nextBelow count out of range: ${String(count)}`);
    }
    const limit = Math.floor(0x1_0000_0000 / count) * count;
    let draw = this.nextU32();
    while (draw >= limit) {
      draw = this.nextU32();
    }
    return draw % count;
  }
}
