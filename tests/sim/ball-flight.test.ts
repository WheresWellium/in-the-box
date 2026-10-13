import { describe, expect, it } from 'vitest';

import type { StrikeCommand } from '@/core';
import { createDefaultTuning } from '@/data';
import { createBallFlightSystem, Simulation } from '@/sim';

function fly(command: StrikeCommand): {
  x: number;
  y: number;
  arrivalSpeed: number;
  crossed: boolean;
  fingerprint: string;
} {
  const tuning = createDefaultTuning();
  const simulation = new Simulation(7);
  simulation.stage(tuning);
  simulation.register(createBallFlightSystem(tuning));
  simulation.seal();
  simulation.ballRecord().queueLaunch(command, 2);
  for (let tick = 0; tick < 400 && simulation.ballView().state !== 'dead'; tick += 1) {
    simulation.step();
  }
  const view = simulation.ballView();
  return {
    x: view.crossingX,
    y: view.crossingY,
    arrivalSpeed: view.arrivalSpeed,
    crossed: view.crossed,
    fingerprint: simulation.fingerprint(),
  };
}

describe('ball flight', () => {
  const tuning = createDefaultTuning();
  const speed = 22;

  it('lands a placed shot within 5 cm of the target', () => {
    const targets = [
      { targetX: 0, targetY: 1.2 },
      { targetX: 1.4, targetY: 1.7 },
      { targetX: -2.1, targetY: 0.8 },
    ];
    for (const target of targets) {
      const landed = fly({ speedMps: speed, curve: 0, ...target });
      expect(landed.crossed).toBe(true);
      const miss = Math.hypot(landed.x - target.targetX, landed.y - target.targetY);
      expect(miss).toBeLessThan(0.05);
    }
  });

  it('bends a full curve by 1.2 m, within 5 percent', () => {
    const shared = { speedMps: 24, targetX: 0, targetY: 1.4 };
    const straight = fly({ ...shared, curve: 0 });
    const right = fly({ ...shared, curve: 1 });
    const left = fly({ ...shared, curve: -1 });
    const bend = right.x - straight.x;
    expect(bend).toBeGreaterThan(tuning.shot.maxCurveBendM * 0.95);
    expect(bend).toBeLessThan(tuning.shot.maxCurveBendM * 1.05);
    expect(straight.x - left.x).toBeGreaterThan(tuning.shot.maxCurveBendM * 0.95);
    expect(straight.x - left.x).toBeLessThan(tuning.shot.maxCurveBendM * 1.05);
  });

  it('keeps a blast faster at the line than a soft shot', () => {
    const direction = { targetX: 0, targetY: 1, curve: 0 };
    const blast = fly({ ...direction, speedMps: tuning.shot.launchSpeedMaxMps });
    const soft = fly({ ...direction, speedMps: tuning.shot.launchSpeedMinMps });
    expect(blast.crossed).toBe(true);
    expect(soft.crossed).toBe(true);
    expect(blast.arrivalSpeed).toBeGreaterThan(soft.arrivalSpeed);
  });

  it('repeats the same flight from the same command', () => {
    const command = { speedMps: 26, targetX: 0.6, targetY: 1.5, curve: 0.5 };
    const first = fly(command);
    const second = fly(command);
    expect(second.fingerprint).toBe(first.fingerprint);
    expect(second.x).toBe(first.x);
    expect(second.y).toBe(first.y);
  });

  it('refuses a launch that does not come from order 2', () => {
    const simulation = new Simulation(1);
    expect(() => {
      simulation.ballRecord().queueLaunch({ speedMps: 20, targetX: 0, targetY: 1, curve: 0 }, 5);
    }).toThrow(/order 2/);
  });
});
