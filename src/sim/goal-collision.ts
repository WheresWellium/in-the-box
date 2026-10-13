import { detSqrt, quantizeMetres, SIM_DT_SECONDS, type System } from '@/core';
import type { TuningConfig } from '@/data';

import type { BallDynamics } from './ball-integrate';
import type { BallFlightSystem } from './ball-flight';
import { isWholeBallGoal, reflectFrame, sweepFrame } from './goal-sweep';

/**
 * Posts, bar, goal line, net, ground, and out of play (TDD B.4).
 * The test is the whole segment the ball travelled this tick, so a 30 m/s
 * shot cannot step through a post.
 */
export function createGoalCollisionSystem(tuning: TuningConfig, flight: BallFlightSystem): System {
  return {
    name: 'goal-collision',
    order: 6,
    update(context): void {
      const ball = flight.dynamics();
      if (ball.state !== 'in-flight') {
        return;
      }
      const segment = flight.segment();
      const hit = sweepFrame(
        segment.x0,
        segment.y0,
        segment.z0,
        segment.x1,
        segment.y1,
        segment.z1,
        tuning,
      );
      if (hit && (hit.part === 'post' || hit.part === 'bar')) {
        const impact = detSqrt(ball.vx * ball.vx + ball.vy * ball.vy + ball.vz * ball.vz);
        reflectFrame(ball, hit, tuning, context.rng);
        context.events.publish({
          type: 'BallHitFrame',
          part: hit.part,
          impactSpeedMps: quantizeMetres(impact),
        });
      }

      if (isWholeBallGoal(ball.x, ball.y, ball.z, tuning)) {
        ball.scored = true;
        brakeInNet(ball, tuning);
      }
      bounceGround(ball, tuning);
      settle(ball, tuning);
      ball.x = quantizeMetres(ball.x);
      ball.y = quantizeMetres(ball.y);
      ball.z = quantizeMetres(ball.z);
      ball.vx = quantizeMetres(ball.vx);
      ball.vy = quantizeMetres(ball.vy);
      ball.vz = quantizeMetres(ball.vz);
      flight.rewriteLastSample();
      const pose = context.store.transform(context.store.idOf('ball'));
      pose.x = ball.x;
      pose.y = ball.y;
      pose.z = ball.z;
    },
  };
}

function brakeInNet(ball: BallDynamics, tuning: TuningConfig): void {
  const speed = detSqrt(ball.vx * ball.vx + ball.vy * ball.vy + ball.vz * ball.vz);
  const slowed = speed - tuning.ball.netDecelMps2 * SIM_DT_SECONDS;
  const next = slowed > 0 ? slowed : 0;
  if (speed > 0.000001) {
    const scale = next / speed;
    ball.vx *= scale;
    ball.vy *= scale;
    ball.vz *= scale;
  }
  const back = -tuning.pitch.netDepthM + tuning.ball.radiusM;
  if (ball.z < back) {
    ball.z = back;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.state = 'dead';
    return;
  }
  if (next < 0.45) {
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.state = 'dead';
  }
}

function bounceGround(ball: BallDynamics, tuning: TuningConfig): void {
  if (ball.state !== 'in-flight' || ball.y >= tuning.ball.radiusM || ball.vy > 0) {
    return;
  }
  ball.y = tuning.ball.radiusM;
  ball.vy = -ball.vy * tuning.ball.groundRestitution;
  if (ball.vy < 0.45) {
    ball.vy = 0;
  }
  if (ball.vy !== 0 || ball.scored) {
    return;
  }
  const horizontal = detSqrt(ball.vx * ball.vx + ball.vz * ball.vz);
  const slowed = horizontal - tuning.ball.rollingDecelMps2 * SIM_DT_SECONDS;
  const next = slowed > 0 ? slowed : 0;
  if (horizontal > 0.000001) {
    const scale = next / horizontal;
    ball.vx *= scale;
    ball.vz *= scale;
  }
  if (next < 0.2) {
    ball.vx = 0;
    ball.vz = 0;
    ball.state = 'dead';
  }
}

function settle(ball: BallDynamics, tuning: TuningConfig): void {
  if (ball.state !== 'in-flight') {
    return;
  }
  const half = tuning.pitch.widthM / 2 + 1;
  const behind = tuning.shot.spotDistanceM + 6;
  const back = -(tuning.pitch.netDepthM + 1.5);
  const leftPlay = Math.abs(ball.x) > half || ball.z > behind || ball.z < back || ball.y > 10;
  const timedOut = ball.ticksAirborne * SIM_DT_SECONDS > tuning.ball.resolveTimeoutS;
  if ((!ball.scored && leftPlay) || timedOut) {
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.state = 'dead';
  }
}
