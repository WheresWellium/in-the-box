import { describe, expect, it } from 'vitest';

import { crowdLift } from '@/presentation/stadium';

describe('crowd lift', () => {
  it('stays down until the roar and never leaves the stand', () => {
    expect(crowdLift(0, 0, 1)).toBe(0);
    expect(crowdLift(3, -1, 1)).toBe(0);
    const risen = crowdLift(2, 1, 0.4);
    expect(risen).toBeGreaterThanOrEqual(0);
    expect(risen).toBeLessThanOrEqual(0.22);
    expect(Number.isFinite(risen)).toBe(true);
  });

  it('lifts a roaring spectator and leaves a quiet stand on the seat', () => {
    expect(crowdLift(0, 0, 1)).toBe(0);
    expect(crowdLift(3, 1, 0.4)).toBeGreaterThan(0);
    expect(crowdLift(3, 1, 0.4)).toBeLessThanOrEqual(0.22);
  });
});
