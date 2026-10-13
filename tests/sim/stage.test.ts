import { describe, expect, it } from 'vitest';

import { createDefaultTuning } from '@/data';
import { Simulation } from '@/sim';

describe('slice staging', () => {
  it('places the ball on the spot, the shooter behind it, and the keeper on the line', () => {
    const tuning = createDefaultTuning();
    const simulation = new Simulation(1);
    simulation.stage(tuning);
    const bodies = simulation.currentBodies();
    const ball = bodies.find((body) => body.label === 'ball');
    const shooter = bodies.find((body) => body.label === 'shooter');
    const keeper = bodies.find((body) => body.label === 'keeper');
    const goal = bodies.find((body) => body.label === 'goal');
    expect(ball).toMatchObject({ xMm: 0, yMm: 110, zMm: 8000 });
    expect(shooter).toMatchObject({ xMm: 0, yMm: 0, zMm: 9150 });
    expect(keeper).toMatchObject({ xMm: 0, yMm: 0, zMm: 0 });
    expect(goal).toMatchObject({ xMm: 0, yMm: 0, zMm: 0 });
    expect(simulation.fingerprint()).toMatch(/^v3-/);
  });
});
