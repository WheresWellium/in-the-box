import { describe, expect, it } from 'vitest';

import { SIM_HZ, type SimEvent } from '@/core';
import { createDefaultTuning } from '@/data';
import {
  assembleSlice,
  createBallFlightSystem,
  createGoalCollisionSystem,
  gradeForOffset,
  markerOffsetMs,
  Simulation,
} from '@/sim';

const tuning = createDefaultTuning();

describe('slice assembly', () => {
  it('still scores a placed strike and rests the ball in the net', () => {
    const simulation = new Simulation(11);
    simulation.stage(tuning);
    const { shot, actions } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    const results: SimEvent[] = [];
    simulation.events.on('KickResolved', (event) => {
      results.push(event);
    });
    actions.aimX = 1.7;
    actions.aimY = 0.7;
    actions.powerHeld = true;
    let released = false;
    for (let guard = 0; guard < 90 && !released; guard += 1) {
      const offset = markerOffsetMs(
        ((guard + 1) * 1000) / SIM_HZ,
        tuning.shot.timingHalfSpanMs,
        tuning.shot.timingSweepPeriodMs,
      );
      const grade = gradeForOffset(offset, tuning.shot.perfectWindowMs, tuning.shot.goodWindowMs);
      if (shot.view().power >= 0.45 && shot.view().power < 0.9 && grade === 'perfect') {
        actions.powerHeld = false;
        actions.release = true;
        released = true;
      }
      simulation.step();
    }
    expect(released).toBe(true);
    for (let tick = 0; tick < 400 && simulation.ballView().state !== 'dead'; tick += 1) {
      simulation.step();
    }
    const ball = simulation.ballView();
    expect(results[0]).toMatchObject({ type: 'KickResolved', result: { outcome: 'goal' } });
    expect(ball.scored).toBe(true);
    expect(ball.z).toBeLessThan(-tuning.ball.radiusM);
    expect(ball.z).toBeGreaterThan(-tuning.pitch.netDepthM - 0.05);
  });

  it('refuses to seal a player match that omits collision', () => {
    const simulation = new Simulation(12);
    simulation.stage(tuning);
    simulation.register(createBallFlightSystem(tuning));
    expect(() => {
      simulation.sealMatch();
    }).toThrow(/order 6/);
  });

  it('refuses a second collision system', () => {
    const simulation = new Simulation(13);
    simulation.stage(tuning);
    assembleSlice(simulation, tuning);
    simulation.register(createGoalCollisionSystem(tuning));
    expect(() => {
      simulation.sealMatch();
    }).toThrow(/order 6/);
  });
});
