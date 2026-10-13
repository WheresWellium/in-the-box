import { describe, expect, it } from 'vitest';

import { createShotActions } from '@/core';
import { createDefaultTuning } from '@/data';
import { createSweepWatch, stepSweepWatch, watchLine } from '@/sim';

describe('sweep watch', () => {
  it('aims the first sample and then releases once power is up', () => {
    const tuning = createDefaultTuning();
    const watch = createSweepWatch();
    const actions = createShotActions();
    let personality = '';
    stepSweepWatch(watch, tuning, {
      phase: 'aiming',
      ball: 'idle',
      power: 0,
      curve: 0,
      actions,
      assign: (id) => {
        personality = id;
      },
    });
    expect(personality).toBe('cannon');
    expect(actions.aimX).toBeLessThan(0);
    expect(actions.powerHeld).toBe(true);
    expect(watch.caption).toContain('Low left');
    stepSweepWatch(watch, tuning, {
      phase: 'aiming',
      ball: 'idle',
      power: 0.55,
      curve: -1,
      actions,
      assign: () => {},
    });
    expect(actions.release).toBe(true);
    expect(watch.mode).toBe('live');
    expect(watchLine(watch)).toContain('Low left');
  });
});
