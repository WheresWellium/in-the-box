import { describe, expect, it } from 'vitest';

import {
  createDefaultTuning,
  keeperReactionSeconds,
  numericLeaves,
  tellReliability,
  tuningSchema,
  TUNING_FIELDS,
} from '@/data';

describe('tuning configuration', () => {
  it('parses the TDD defaults', () => {
    const tuning = createDefaultTuning();
    expect(tuning.shot.launchSpeedMinMps).toBe(14);
    expect(tuning.shot.launchSpeedMaxMps).toBe(30);
    expect(tuning.shot.maxCurveBendM).toBe(1.2);
    expect(tuning.shot.perfectWindowMs).toBe(120);
    expect(tuning.shot.goodWindowMs).toBe(250);
    expect(tuning.shot.runUpS).toBe(0.7);
    expect(tuning.shot.shotTimerS).toBe(10);
    expect(tuning.keeper.reachM).toBe(2.6);
    expect(tuning.keeper.zoneCount).toBe(6);
    expect(tuning.rules.kicksPerSide).toBe(5);
    expect(tuning.rules.suddenDeathCap).toBe(30);
    expect(tuning.pitch.lengthM).toBe(40);
    expect(tuning.pitch.widthM).toBe(25);
  });

  it('gives every numeric leaf a debug range', () => {
    const leaves = numericLeaves(createDefaultTuning());
    const fields = TUNING_FIELDS.map((field) => field.path);
    expect(fields.slice().sort()).toEqual(leaves.slice().sort());
  });

  it('looks up keeper reaction and tell reliability by difficulty', () => {
    const tuning = createDefaultTuning();
    expect(keeperReactionSeconds(tuning, 'rookie')).toBe(0.28);
    expect(keeperReactionSeconds(tuning, 'normal')).toBe(0.24);
    expect(keeperReactionSeconds(tuning, 'hard')).toBe(0.2);
    expect(keeperReactionSeconds(tuning, 'elite')).toBe(0.18);
    expect(tellReliability(tuning, 'elite')).toBeGreaterThan(0.5);
    expect(tellReliability(tuning, 'rookie')).toBeGreaterThan(tellReliability(tuning, 'elite'));
  });

  it('rejects an inverted launch-speed range', () => {
    const tuning = createDefaultTuning();
    tuning.shot.launchSpeedMinMps = 40;
    expect(tuningSchema.safeParse(tuning).success).toBe(false);
  });
});
