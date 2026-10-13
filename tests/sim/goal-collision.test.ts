import { describe, expect, it } from 'vitest';

import { detSqrt, SeededRng, type SimEvent } from '@/core';
import { createDefaultTuning, layoutGoal } from '@/data';
import {
  createBallFlightSystem,
  createGoalCollisionSystem,
  isWholeBallGoal,
  Simulation,
  sweepFrame,
} from '@/sim';

const tuning = createDefaultTuning();

function distanceToPost(x: number, z: number, postX: number): number {
  const dx = x - postX;
  return detSqrt(dx * dx + z * z);
}

function withFrame(seed: number): Simulation {
  const simulation = new Simulation(seed);
  simulation.stage(tuning);
  simulation.register(createBallFlightSystem(tuning));
  simulation.register(createGoalCollisionSystem(tuning));
  simulation.seal();
  return simulation;
}

describe('goal collision', () => {
  it('counts a goal only when the whole ball is inside the frame', () => {
    const radius = tuning.ball.radiusM;
    const half = tuning.pitch.goalWidthM / 2;
    expect(isWholeBallGoal(0, 1.2, -radius - 0.01, tuning)).toBe(true);
    expect(isWholeBallGoal(0, 1.2, -radius, tuning)).toBe(false);
    expect(isWholeBallGoal(half - radius, 1.2, -radius - 0.05, tuning)).toBe(false);
    expect(isWholeBallGoal(0, tuning.pitch.goalHeightM - radius, -radius - 0.05, tuning)).toBe(
      false,
    );
    expect(isWholeBallGoal(half + 0.2, 1.2, -0.4, tuning)).toBe(false);
    expect(isWholeBallGoal(0, tuning.pitch.goalHeightM + 0.3, -0.4, tuning)).toBe(false);
  });

  it('hits the same post the picture draws', () => {
    const layout = layoutGoal(tuning);
    const hit = sweepFrame(layout.leftPostX, 1.2, 0.4, layout.leftPostX, 1.2, -0.4, tuning);
    expect(hit).not.toBeNull();
    if (!hit) {
      return;
    }
    expect(hit.part).toBe('post');
    expect(distanceToPost(hit.x, hit.z, layout.leftPostX)).toBeCloseTo(
      layout.postRadiusM + tuning.ball.radiusM,
      2,
    );
  });

  it('stops a segment that would pass through a post', () => {
    const postX = tuning.pitch.goalWidthM / 2 + tuning.pitch.postRadiusM;
    const hit = sweepFrame(postX, 1.2, 0.4, postX, 1.2, -0.4, tuning);
    expect(hit?.part).toBe('post');
    if (!hit) {
      return;
    }
    const radius = tuning.pitch.postRadiusM + tuning.ball.radiusM;
    expect(distanceToPost(hit.x, hit.z, postX)).toBeGreaterThan(radius - 0.01);
    expect(hit.z).toBeGreaterThan(0);
  });

  it('never lets a 30 m/s shot tunnel through a post', () => {
    const rng = new SeededRng(2026);
    const expanded = tuning.pitch.postRadiusM + tuning.ball.radiusM;
    const spot = tuning.shot.spotDistanceM;
    for (let trial = 0; trial < 1000; trial += 1) {
      const side = rng.nextBelow(2) === 0 ? -1 : 1;
      const postX = side * (tuning.pitch.goalWidthM / 2 + tuning.pitch.postRadiusM);
      const aimY = 0.3 + rng.nextUnit() * (tuning.pitch.goalHeightM - 0.45);
      const dx = postX;
      const dy = aimY - tuning.ball.radiusM;
      const dz = -spot;
      const length = detSqrt(dx * dx + dy * dy + dz * dz);
      const speed = 30;
      const simulation = withFrame(trial + 1);
      const hits: SimEvent[] = [];
      simulation.events.on('BallHitFrame', (event) => {
        hits.push(event);
      });
      simulation
        .ballRecord()
        .queueTestVelocity((dx / length) * speed, (dy / length) * speed, (dz / length) * speed);
      let minGap = 100;
      for (let tick = 0; tick < 120 && simulation.ballView().state !== 'dead'; tick += 1) {
        simulation.step();
        const ball = simulation.ballView();
        minGap = Math.min(minGap, distanceToPost(ball.x, ball.z, postX));
      }
      expect(hits.length).toBeGreaterThan(0);
      expect(minGap).toBeGreaterThan(expanded - 0.015);
      expect(simulation.ballView().scored).toBe(false);
    }
  });

  it('puts a shot through the middle in the net', () => {
    const simulation = withFrame(3);
    simulation.ballRecord().queueLaunch({ speedMps: 24, targetX: 0, targetY: 1.2, curve: 0 }, 2);
    for (let tick = 0; tick < 240 && simulation.ballView().state !== 'dead'; tick += 1) {
      simulation.step();
    }
    const ball = simulation.ballView();
    expect(ball.scored).toBe(true);
    expect(ball.state).toBe('dead');
    expect(ball.z).toBeLessThan(-tuning.ball.radiusM);
    expect(ball.z).toBeGreaterThan(-tuning.pitch.netDepthM - 0.05);
  });

  it('calls a shot over the bar a miss', () => {
    const simulation = withFrame(4);
    simulation.ballRecord().queueLaunch({ speedMps: 30, targetX: 0, targetY: 3.4, curve: 0 }, 2);
    for (let tick = 0; tick < 400 && simulation.ballView().state !== 'dead'; tick += 1) {
      simulation.step();
    }
    expect(simulation.ballView().scored).toBe(false);
  });
});
