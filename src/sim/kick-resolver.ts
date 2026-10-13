import type { ShotResult, System } from '@/core';

import type { BallDynamics } from './ball-integrate';
import type { BallFlightSystem } from './ball-flight';

/** Turns one kick's physical flags into a result. The shootout uses this in S8. */
export function classifyKick(ball: BallDynamics): ShotResult['outcome'] {
  if (ball.scored) {
    return 'goal';
  }
  if (ball.frameHit === 'post' || ball.frameHit === 'bar') {
    return 'post';
  }
  return 'miss';
}

export function createKickResolver(flight: BallFlightSystem): System {
  let sent = false;
  return {
    name: 'kick-resolver',
    order: 7,
    update(context): void {
      const ball = flight.dynamics();
      if (ball.state === 'in-flight') {
        sent = false;
        return;
      }
      if (ball.state !== 'dead' || sent) {
        return;
      }
      sent = true;
      const outcome = classifyKick(ball);
      const result: ShotResult = {
        outcome,
        crossingPoint: ball.crossed ? { x: ball.crossingX, y: ball.crossingY } : null,
        keeperTouched: false,
        frameTouched: ball.frameHit === 'none' ? 'neither' : ball.frameHit,
        keeperZone: null,
        keeperTiming: null,
        tellShown: false,
        tellTruthful: false,
        decisive: false,
        spectacular: outcome === 'goal' && (Math.abs(ball.crossingX) > 2.2 || ball.crossingY > 1.7),
      };
      context.events.publish({ type: 'KickResolved', result });
    },
  };
}
