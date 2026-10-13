import { describe, expect, it } from 'vitest';

import { detSqrt, SeededRng, type SimEvent } from '@/core';
import { createDefaultTuning } from '@/data';
import {
  createBallFlightSystem,
  createGoalCollisionSystem,
  createKickResolver,
  isWholeBallGoal,
  Simulation,
  sweepFrame,
} from '@/sim';

const tuning = createDefaultTuning();

function distanceToPost(x: number, z: number, postX: number): number {
  const dx = x - postX;
  return detSqrt(dx * dx + z * z);
}

describe('goal collision', () => {
  it('counts a goal only when the whole ball is inside the frame', () => {
    const radius = tuning.ball.radiusM;
    const half = tuning.pitch.goalWidthM / 2;
    const inside = { x: 0, y: 1.2, z: -radius - 0.01 };
    expect(isWholeBallGoal(inside.x, inside.y, inside.z, tuning)).toBe(true);
    expect(isWholeBallGoal(0, 1.2, -radius, tuning)).toBe(false);
    expect(isWholeBallGoal(half - radius, 1.2, -radius - 0.05, tuning)).toBe(false);
    expect(isWholeBallGoal(0, tuning.pitch.goalHeightM - radius, -radius - 0.05, tuning)).toBe(
      false,
    );
    expect(isWholeBallGoal(half + 0.2, 1.2, -0.4, tuning)).toBe(false);
    expect(isWholeBallGoal(0, tuning.pitch.goalHeightM + 0.3, -0.4, tuning)).toBe(false);
  });

  it('stops a segment that would pass through a post', () => {
    const postX = tuning.pitch.goalWidthM / 2 + tuning.pitch.postRadiusM;
    const hit = sweepFrame(postX, 1.2, 0.4, postX, 1.2, -0.4, tuning);
    expect(hit).not.toBeNull();
    expect(hit?.part).toBe('post');
    if (!hit) {
      return;
    }
    const radius = tuning.pitch.postRadiusM + tuning.ball.radiusM;
    const gap = distanceToPost(hit.x, hit.z, postX);
    expect(gap).toBeGreaterThan(radius - 0.01);
    expect(hit.z).toBeGreaterThan(0);
  });

  it('never lets a 30 m/s shot tunnel through a post', () => {
    const rng = new SeededRng(2026);
    const postRadius = tuning.pitch.postRadiusM;
    const expanded = postRadius + tuning.ball.radiusM;
    const spot = tuning.shot.spotDistanceM;
    for (let trial = 0; trial < 1000; trial += 1) {
      const side = rng.nextBelow(2) === 0 ? -1 : 1;
      const postX = side * (tuning.pitch.goalWidthM / 2 + postRadius);
      const aimY = 0.3 + rng.nextUnit() * (tuning.pitch.goalHeightM - 0.45);
      const dx = postX;
      const dy = aimY - tuning.ball.radiusM;
      const dz = -spot;
      const length = detSqrt(dx * dx + dy * dy + dz * dz);
      const speed = 30;
      const simulation = new Simulation(trial + 1);
      const flight = createBallFlightSystem(tuning);
      const hits: SimEvent[] = [];
      simulation.stage(tuning);
      simulation.register(flight);
      simulation.register(createGoalCollisionSystem(tuning, flight));
      simulation.seal();
      simulation.events.on('BallHitFrame', (event) => {
        hits.push(event);
      });
      flight.armDirect((dx / length) * speed, (dy / length) * speed, (dz / length) * speed);
      let minGap = 100;
      for (let tick = 0; tick < 120 && flight.view().state !== 'dead'; tick += 1) {
        simulation.step();
        const ball = flight.dynamics();
        minGap = Math.min(minGap, distanceToPost(ball.x, ball.z, postX));
      }
      expect(hits.length).toBeGreaterThan(0);
      expect(minGap).toBeGreaterThan(expanded - 0.015);
      expect(flight.dynamics().scored).toBe(false);
    }
  });

  it('puts a shot through the middle in the net and calls it a goal', () => {
    const simulation = new Simulation(3);
    const flight = createBallFlightSystem(tuning);
    const results: SimEvent[] = [];
    simulation.stage(tuning);
    simulation.register(flight);
    simulation.register(createGoalCollisionSystem(tuning, flight));
    simulation.register(createKickResolver(flight));
    simulation.seal();
    simulation.events.on('KickResolved', (event) => {
      results.push(event);
    });
    flight.arm({ speedMps: 24, targetX: 0, targetY: 1.2, curve: 0 });
    for (let tick = 0; tick < 240 && flight.view().state !== 'dead'; tick += 1) {
      simulation.step();
    }
    const ball = flight.dynamics();
    expect(ball.scored).toBe(true);
    expect(ball.state).toBe('dead');
    expect(ball.z).toBeLessThan(-tuning.ball.radiusM);
    expect(ball.z).toBeGreaterThan(-tuning.pitch.netDepthM - 0.05);
    expect(results[0]).toMatchObject({ type: 'KickResolved', result: { outcome: 'goal' } });
  });

  it('calls a shot over the bar a miss', () => {
    const simulation = new Simulation(4);
    const flight = createBallFlightSystem(tuning);
    const results: SimEvent[] = [];
    simulation.stage(tuning);
    simulation.register(flight);
    simulation.register(createGoalCollisionSystem(tuning, flight));
    simulation.register(createKickResolver(flight));
    simulation.seal();
    simulation.events.on('KickResolved', (event) => {
      results.push(event);
    });
    flight.arm({ speedMps: 30, targetX: 0, targetY: 3.4, curve: 0 });
    for (let tick = 0; tick < 400 && flight.view().state !== 'dead'; tick += 1) {
      simulation.step();
    }
    expect(flight.dynamics().scored).toBe(false);
    expect(results[0]).toMatchObject({
      type: 'KickResolved',
      result: { outcome: 'miss', frameTouched: 'neither' },
    });
  });
});
