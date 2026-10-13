import { describe, expect, it } from 'vitest';

import { SeededRng } from '@/core';

describe('seeded random source', () => {
  it('repeats the same sequence from the same seed', () => {
    const left = new SeededRng(0xc0ffee);
    const right = new SeededRng(0xc0ffee);
    const sequence = Array.from({ length: 1000 }, () => left.nextUnit());
    expect(sequence).toEqual(Array.from({ length: 1000 }, () => right.nextUnit()));
  });

  it('diverges when the seed changes', () => {
    const left = new SeededRng(1);
    const right = new SeededRng(2);
    expect(left.nextU32()).not.toBe(right.nextU32());
  });

  it('draws integers inside the requested range', () => {
    const rng = new SeededRng(99);
    for (let draw = 0; draw < 200; draw += 1) {
      const value = rng.nextBelow(6);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(6);
    }
  });
});
