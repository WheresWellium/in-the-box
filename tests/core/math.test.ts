import { describe, expect, it } from 'vitest';

import {
  detCos,
  detSin,
  detSqrt,
  quantizeMetres,
  ticksForMilliseconds,
  toMillimetres,
} from '@/core';

describe('deterministic maths', () => {
  it('stays close to the engine trig functions without calling them from the sim', () => {
    for (let step = 0; step <= 720; step += 1) {
      const angle = (step * Math.PI) / 180;
      expect(Math.abs(detSin(angle) - Math.sin(angle))).toBeLessThan(1e-6);
      expect(Math.abs(detCos(angle) - Math.cos(angle))).toBeLessThan(1e-6);
    }
  });

  it('returns the same sine for the same angle every time', () => {
    expect(detSin(1.25)).toBe(detSin(1.25));
    expect(detCos(-0.4)).toBe(detCos(-0.4));
  });

  it('rejects non-finite angles', () => {
    expect(() => detSin(Number.POSITIVE_INFINITY)).toThrow(/finite/);
  });

  it('matches square root across the ranges the ball will use', () => {
    const samples = [0, 0.0001, 0.25, 1, 2, 9, 16, 30 * 30, 1e6];
    for (const sample of samples) {
      expect(Math.abs(detSqrt(sample) - Math.sqrt(sample))).toBeLessThan(1e-6);
    }
  });

  it('rejects a negative square root', () => {
    expect(() => detSqrt(-1)).toThrow(/non-negative/);
  });

  it('quantises positions to millimetres', () => {
    expect(toMillimetres(quantizeMetres(1.0004))).toBe(1000);
    expect(toMillimetres(quantizeMetres(-0.0006))).toBe(-1);
  });

  it('turns hit-stop milliseconds into whole ticks', () => {
    expect(ticksForMilliseconds(60)).toBe(4);
    expect(ticksForMilliseconds(90)).toBe(5);
  });
});
