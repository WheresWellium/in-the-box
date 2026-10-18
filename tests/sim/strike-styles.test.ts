import { describe, expect, it } from 'vitest';

import { SIM_HZ } from '@/core';
import { createDefaultTuning } from '@/data';
import { STUTTER_DELAY_S, stutterHoldTime, stutterProgress, ticksForSeconds } from '@/sim';

describe('stutter run-up', () => {
  const tuning = createDefaultTuning();

  it('holds halfway, then reaches contact only after the delay', () => {
    const runUp = ticksForSeconds(tuning.shot.runUpS);
    const delay = ticksForSeconds(STUTTER_DELAY_S);
    const pauseAt = Math.floor(runUp * 0.45);
    expect(stutterProgress(pauseAt, runUp, delay)).toBeCloseTo(pauseAt / runUp, 5);
    expect(stutterProgress(pauseAt + delay, runUp, delay)).toBeCloseTo(pauseAt / runUp, 5);
    expect(stutterProgress(runUp + delay, runUp, delay)).toBe(1);
    expect(stutterProgress(runUp, runUp, 0)).toBe(1);
    expect(delay).toBe(Math.round(STUTTER_DELAY_S * SIM_HZ));
    expect(stutterHoldTime(runUp, tuning.shot.runUpS)).toBeCloseTo(
      (pauseAt / runUp) * tuning.shot.runUpS,
      5,
    );
  });
});
