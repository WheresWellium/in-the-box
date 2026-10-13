import { quantizeMetres, type System, type Transform } from '@/core';
import type { TuningConfig } from '@/data';

import { createIdleBall, integrateTick, planStrike } from './ball-integrate';

/**
 * Ball flight (order 5). It consumes a launch queued by order 2 and integrates
 * the record. It does not own the ball.
 */
export function createBallFlightSystem(tuning: TuningConfig): System {
  return {
    name: 'ball-flight',
    order: 5,
    update(context): void {
      const ball = context.ball;
      const direct = ball.takeTestVelocity();
      const command = ball.takeLaunch();
      if (direct) {
        const launched = createIdleBall(tuning);
        launched.vx = quantizeMetres(direct.vx);
        launched.vy = quantizeMetres(direct.vy);
        launched.vz = quantizeMetres(direct.vz);
        launched.state = 'in-flight';
        launched.startZ = launched.z;
        ball.load(launched);
        ball.clearPath();
        ball.remember();
      } else if (command) {
        ball.load(planStrike(tuning, command));
        ball.clearPath();
        ball.remember();
      }
      ball.beginSegment();
      const flying = ball.state === 'in-flight';
      integrateTick(ball, tuning);
      if (flying) {
        ball.remember();
      }
      writeTransform(context.store.transform(context.store.idOf('ball')), ball);
    },
  };
}

function writeTransform(
  transform: Transform,
  ball: { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number },
): void {
  transform.x = ball.x;
  transform.y = ball.y;
  transform.z = ball.z;
  transform.qx = ball.qx;
  transform.qy = ball.qy;
  transform.qz = ball.qz;
  transform.qw = ball.qw;
}
