import { describe, expect, it } from 'vitest';

import type { ShotResult } from '@/core';
import { createDefaultTuning } from '@/data';
import { assembleSlice, RESULT_BEAT_TICKS, SKIP_BEAT_TICKS, Simulation } from '@/sim';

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
    expect(shootout.view().settling).toBe(true);
    expect(shootout.view().live).toBe(false);
    expect(cpu.view().role).toBe('keep');
    for (let tick = 0; tick < RESULT_BEAT_TICKS - 1; tick += 1) {
      simulation.step();
    }
    expect(shootout.view().humanShoots).toBe(false);
    expect(shootout.view().settling).toBe(false);
    expect(cpu.view().role).toBe('shoot');
  });

  it('skips the rest of a result once it has been readable', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shootout, cpu, actions } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    simulation.events.publish({ type: 'KickResolved', result: goal });
    simulation.step();
    simulation.step();
    for (let tick = 0; tick < SKIP_BEAT_TICKS - 2; tick += 1) {
      simulation.step();
    }
    expect(shootout.view().settling).toBe(true);
    expect(cpu.view().role).toBe('keep');
    actions.settleSkip = true;
    simulation.step();
    expect(shootout.view().settling).toBe(false);
    expect(cpu.view().role).toBe('shoot');
    expect(actions.settleSkip).toBe(false);
  });
});
