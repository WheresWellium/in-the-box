import { describe, expect, it } from 'vitest';

import { DIVE_ZONES } from '@/core';
import { createDefaultTuning, PERSONALITY_IDS } from '@/data';
import {
  runConversionSweep,
  sampleAt,
  SWEEP_CURVES,
  SWEEP_GRADES,
  SWEEP_KICKS,
  SWEEP_POWERS,
} from '@/sim';

describe('conversion sweep', () => {
  it('covers every zone, personality, power, curve, and grade in one pass', () => {
    const zones = new Set<string>();
    const personalities = new Set<string>();
    const powers = new Set<number>();
    const curves = new Set<number>();
    const grades = new Set<string>();
    const period = SWEEP_KICKS / 17;
    for (let index = 0; index < period; index += 1) {
      const sample = sampleAt(index);
      zones.add(sample.zone);
      personalities.add(sample.personality);
      powers.add(sample.power);
      curves.add(sample.curve);
      grades.add(sample.grade);
    }
    expect([...zones].sort()).toEqual([...DIVE_ZONES].sort());
    expect([...personalities].sort()).toEqual([...PERSONALITY_IDS].sort());
    expect([...powers].sort()).toEqual([...SWEEP_POWERS].sort());
    expect([...curves].sort()).toEqual([...SWEEP_CURVES].sort());
    expect([...grades].sort()).toEqual([...new Set(SWEEP_GRADES)].sort());
    expect(SWEEP_KICKS).toBe(51_000);
  });

  it('scores between 65 and 80 percent across 51,000 normal-difficulty kicks', () => {
    const report = runConversionSweep(createDefaultTuning());
    expect(report.kicks).toBe(SWEEP_KICKS);
    for (const zone of DIVE_ZONES) {
      expect(report.byZone[zone].kicks).toBeGreaterThan(0);
    }
    const table = DIVE_ZONES.map((zone) => {
      const row = report.byZone[zone];
      return `${zone} ${String(row.goals)}/${String(row.kicks)} ${(row.conversion * 100).toFixed(1)}%`;
    }).join('; ');
      expect(report.conversion, table).toBeGreaterThanOrEqual(0.65);
    expect(report.conversion, table).toBeLessThanOrEqual(0.8);
  }, 180_000);
});
