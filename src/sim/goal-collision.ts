import {
  detSqrt,
  quantizeMetres,
  SIM_DT_SECONDS,
  type BallDynamics,
  type KeeperRecord,
  type System,
} from '@/core';
import type { TuningConfig } from '@/data';

import { isWholeBallGoal, reflectFrame, sweepFrame, type FrameContact } from './goal-sweep';
import { sweepMovingSphere, type SphereHit } from './keeper-sweep';

/**
 * Posts, bar, goal line, net, ground, and out of play (TDD B.4).
 * The test is the whole segment the ball travelled this tick, so a 30 m/s
 * shot cannot step through a post.
 */
export function createGoalCollisionSystem(tuning: TuningConfig): System {
  return {
    name: 'goal-collision',
    order: 6,
    update(context): void {
      const ball = context.ball;
      if (ball.state !== 'in-flight') {
        return;
      }
      const segment = ball.segment();
      const frame = sweepFrame(
        segment.x0,
        segment.y0,
        segment.z0,
        segment.x1,
        segment.y1,
        segment.z1,
        tuning,
      );
      const glove = context.keeper.collides
        ? sweepKeeper(
            segment.x0,
            segment.y0,
            segment.z0,
            segment.x1,
            segment.y1,
            segment.z1,
            context.keeper,
            tuning.ball.radiusM,
          )
        : null;
      const contact = earlier(frame, glove);
      switch (contact) {
        case 'frame':
          if (frame && (frame.part === 'post' || frame.part === 'bar')) {
            const impact = detSqrt(ball.vx * ball.vx + ball.vy * ball.vy + ball.vz * ball.vz);
            reflectFrame(ball, frame, tuning, context.rng);
            context.events.publish({
              type: 'BallHitFrame',
              part: frame.part,
              impactSpeedMps: quantizeMetres(impact),
            });
          }
          break;
        case 'keeper':
          if (glove) {
            meetKeeper(ball, glove, tuning, context.keeper);
          }
          break;
        case 'none':
          break;
        default:
          return assertContact(contact);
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
      ball.rewriteLastSample();
      const pose = context.store.transform(context.store.idOf('ball'));
      pose.x = ball.x;
      pose.y = ball.y;
      pose.z = ball.z;
    },
  };
}

function sweepKeeper(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  keeper: KeeperRecord,
  ballRadius: number,
): SphereHit | null {
  const gloveRadius = keeper.gloveRadius + ballRadius;
  const bodyRadius = keeper.bodyRadius + ballRadius;
  const left = sweepMovingSphere(
    x0,
    y0,
    z0,
    x1,
    y1,
    z1,
    keeper.leftX0,
    keeper.leftY0,
    keeper.leftZ0,
    keeper.leftX1,
    keeper.leftY1,
    keeper.leftZ1,
    gloveRadius,
  );
  const right = sweepMovingSphere(
    x0,
    y0,
    z0,
    x1,
    y1,
    z1,
    keeper.rightX0,
    keeper.rightY0,
    keeper.rightZ0,
    keeper.rightX1,
    keeper.rightY1,
    keeper.rightZ1,
    gloveRadius,
  );
  const body = sweepMovingSphere(
    x0,
    y0,
    z0,
    x1,
    y1,
    z1,
    keeper.bodyX,
    keeper.bodyY,
    keeper.bodyZ,
    keeper.bodyX,
    keeper.bodyY,
    keeper.bodyZ,
    bodyRadius,
  );
  return earliestHit(left, earliestHit(right, body));
}

function earlier(frame: FrameContact | null, glove: SphereHit | null): 'frame' | 'keeper' | 'none' {
  if (frame && glove) {
    return glove.t < frame.t ? 'keeper' : 'frame';
  }
  if (frame) {
    return 'frame';
  }
  if (glove) {
    return 'keeper';
  }
  return 'none';
}

function earliestHit(left: SphereHit | null, right: SphereHit | null): SphereHit | null {
  if (left && right) {
    return left.t <= right.t ? left : right;
  }
  return left ?? right;
}

function meetKeeper(
  ball: BallDynamics,
  hit: SphereHit,
  tuning: TuningConfig,
  keeper: KeeperRecord,
): void {
  const speed = detSqrt(ball.vx * ball.vx + ball.vy * ball.vy + ball.vz * ball.vz);
  const dx = hit.x - keeper.bodyX;
  const dy = hit.y - keeper.bodyY;
  const dz = hit.z - keeper.bodyZ;
  const fromBody = detSqrt(dx * dx + dy * dy + dz * dz);
  const caught =
    speed < tuning.keeper.catchMaxSpeedMps && fromBody <= tuning.keeper.catchBodyRadiusM;
  keeper.touched = true;
  keeper.caught = caught;
  if (caught) {
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.state = 'dead';
  } else {
    const kept = speed * tuning.keeper.parrySpeedKept;
    ball.vx = hit.nx * kept;
    ball.vy = hit.ny * kept;
    ball.vz = hit.nz * kept;
  }
  ball.x = hit.x + hit.nx * 0.002;
  ball.y = hit.y + hit.ny * 0.002;
  ball.z = hit.z + hit.nz * 0.002;
  if (ball.z >= 0) {
    ball.crossed = false;
  }
}

function assertContact(contact: never): never {
  throw new Error(`Unknown contact ${String(contact)}`);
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
