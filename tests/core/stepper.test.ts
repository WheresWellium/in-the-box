import { describe, expect, it } from 'vitest';

import { FixedStepper, SIM_DT_SECONDS } from '@/core';

describe('fixed stepper', () => {
  it('runs one tick for one simulation step of real time', () => {
    const stepper = new FixedStepper();
    let ticks = 0;
    const advance = stepper.advance(SIM_DT_SECONDS, () => {
      ticks += 1;
    });
    expect(ticks).toBe(1);
    expect(advance.simTicks).toBe(1);
    expect(advance.alpha).toBe(0);
    expect(advance.frozen).toBe(false);
  });

  it('discards ticks beyond the spiral-of-death cap', () => {
    const stepper = new FixedStepper();
    let ticks = 0;
    const advance = stepper.advance(SIM_DT_SECONDS * 30, () => {
      ticks += 1;
    });
    expect(ticks).toBe(5);
    expect(advance.simTicks).toBe(5);
    const follow = stepper.advance(0, () => {
      ticks += 1;
    });
    expect(follow.simTicks).toBe(0);
    expect(ticks).toBe(5);
  });

  it('does not accumulate time while paused', () => {
    const stepper = new FixedStepper();
    stepper.setPaused(true);
    let ticks = 0;
    stepper.advance(1, () => {
      ticks += 1;
    });
    stepper.setPaused(false);
    stepper.advance(SIM_DT_SECONDS, () => {
      ticks += 1;
    });
    expect(ticks).toBe(1);
  });

  it('holds the simulation for a fixed hit-stop', () => {
    const stepper = new FixedStepper();
    stepper.holdTicks(4);
    let ticks = 0;
    const held = stepper.advance(SIM_DT_SECONDS * 4, () => {
      ticks += 1;
    });
    expect(ticks).toBe(0);
    expect(held.frozen).toBe(true);
    expect(held.alpha).toBe(1);
    expect(stepper.hitStopRemaining).toBe(0);
    stepper.advance(SIM_DT_SECONDS, () => {
      ticks += 1;
    });
    expect(ticks).toBe(1);
  });

  it('steps once while paused without clearing pause', () => {
    const stepper = new FixedStepper();
    stepper.setPaused(true);
    let ticks = 0;
    stepper.stepOnce(() => {
      ticks += 1;
    });
    expect(ticks).toBe(1);
    expect(stepper.isPaused).toBe(true);
  });

  it('lets debug slow-motion stretch ticks and ignores presentation scale', () => {
    const stepper = new FixedStepper();
    stepper.presentationScale = 0.35;
    let ticks = 0;
    stepper.advance(SIM_DT_SECONDS, () => {
      ticks += 1;
    });
    expect(ticks).toBe(1);

    stepper.setDebugTimeScale(0.25);
    stepper.advance(SIM_DT_SECONDS, () => {
      ticks += 1;
    });
    expect(ticks).toBe(1);
    stepper.advance(SIM_DT_SECONDS * 3, () => {
      ticks += 1;
    });
    expect(ticks).toBe(2);
  });

  it('reports a half-tick alpha', () => {
    const stepper = new FixedStepper();
    const advance = stepper.advance(SIM_DT_SECONDS / 2, () => {});
    expect(advance.simTicks).toBe(0);
    expect(advance.alpha).toBeCloseTo(0.5, 5);
  });
});
