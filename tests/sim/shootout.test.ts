import { describe, expect, it } from 'vitest';

import type { ShotResult } from '@/core';
import { createDefaultTuning } from '@/data';
import { assembleSlice, Simulation } from '@/sim';

const tuning = createDefaultTuning();

const goal: ShotResult = {
  outcome: 'goal',
  crossingPoint: { x: 1.2, y: 0.8 },
  keeperTouched: false,
  frameTouched: 'neither',
  keeperZone: null,
  keeperTiming: null,
  tellShown: false,
  tellTruthful: false,
  decisive: false,
  spectacular: false,
};

describe('shootout match', () => {
  it('gives the next kick to the CPU after the human scores', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shootout, cpu } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    simulation.events.publish({ type: 'KickResolved', result: goal });
    simulation.step();
    simulation.step();
    expect(shootout.view().scoreA).toBe(1);
    expect(shootout.view().marksA).toEqual(['goal']);
    expect(shootout.view().humanShoots).toBe(false);
    expect(cpu.view().role).toBe('shoot');
  });
});
