import type { BallRecord, ShotResult, System } from '@/core';

/** Turns one kick's physical flags into a result. The shootout subscribes to the event. */
export function classifyKick(ball: BallRecord, keeperTouched: boolean): ShotResult['outcome'] {
  if (ball.scored) {
    return 'goal';
  }
  if (keeperTouched) {
    return 'save';
  }
  if (ball.frameHit === 'post' || ball.frameHit === 'bar') {
    return 'post';
  }
  return 'miss';
}

/** A top corner, the woodwork, or a dive that left with the ball. */
export function isSpectacular(
  outcome: ShotResult['outcome'],
  crossingX: number,
  crossingY: number,
  keeperTiming: ShotResult['keeperTiming'],
): boolean {
  if (outcome === 'goal' && (Math.abs(crossingX) > 2.2 || crossingY > 1.7)) {
    return true;
  }
  if (outcome === 'post') {
    return true;
  }
  if (outcome === 'save' && keeperTiming === 'reactive') {
    return true;
  }
  return false;
}

export interface DecisiveSource {
  current(): boolean;
}

export function createKickResolver(source?: DecisiveSource): System {
  let sent = false;
  return {
    name: 'kick-resolver',
    order: 7,
    update(context): void {
      const ball = context.ball;
      if (ball.state === 'in-flight') {
        sent = false;
        return;
      }
      if (ball.state !== 'dead' || sent) {
        return;
      }
      sent = true;
      const keeper = context.keeper;
      const outcome = classifyKick(ball, keeper.touched);
      const result: ShotResult = {
        outcome,
        crossingPoint: ball.crossed ? { x: ball.crossingX, y: ball.crossingY } : null,
        keeperTouched: keeper.touched,
        frameTouched: ball.frameHit === 'none' ? 'neither' : ball.frameHit,
        keeperZone: keeper.zone,
        keeperTiming: keeper.timing,
        tellShown: keeper.tellShown,
        tellTruthful: keeper.tellTruthful,
        decisive: source?.current() ?? false,
        spectacular: isSpectacular(
          outcome,
          ball.crossed ? ball.crossingX : 0,
          ball.crossed ? ball.crossingY : 0,
          keeper.timing,
        ),
      };
      context.events.publish({ type: 'KickResolved', result });
    },
  };
}
