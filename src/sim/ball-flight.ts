import {
  quantizeMetres,
  toMicro,
  toMillimetres,
  type System,
  type TickContext,
  type Transform,
} from '@/core';
import type { TuningConfig } from '@/data';

import {
  createIdleBall,
  integrateTick,
  planStrike,
  type BallDynamics,
  type BallPhase,
  type StrikeCommand,
} from './ball-integrate';

export interface BallFlightView {
  state: BallPhase;
  curve: number;
  scored: boolean;
}

export interface BallSegment {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

/**
 * Ball-flight system (order 5). A strike is applied on the next tick so the
 * launch is part of the simulation, not the render frame.
 */
export interface BallFlightSystem extends System {
  arm(command: StrikeCommand): void;
  view(): BallFlightView;
  crossing(): { x: number; y: number; arrivalSpeed: number; crossed: boolean };
  fingerprintNumbers(): readonly number[];
  pathCount(): number;
  pathX(index: number): number;
  pathY(index: number): number;
  pathZ(index: number): number;
  dynamics(): BallDynamics;
  segment(): BallSegment;
  rewriteLastSample(): void;
  armDirect(vx: number, vy: number, vz: number): void;
}

const PATH_LIMIT = 360;

export function createBallFlightSystem(tuning: TuningConfig): BallFlightSystem {
  const ball = createIdleBall(tuning);
  const pathX = new Float64Array(PATH_LIMIT);
  const pathY = new Float64Array(PATH_LIMIT);
  const pathZ = new Float64Array(PATH_LIMIT);
  let pathCount = 0;
  let pending: StrikeCommand | null = null;
  let pendingDirect: { vx: number; vy: number; vz: number } | null = null;
  let x0 = 0;
  let y0 = 0;
  let z0 = 0;

  const remember = (): void => {
    if (pathCount >= PATH_LIMIT) {
      return;
    }
    pathX[pathCount] = ball.x;
    pathY[pathCount] = ball.y;
    pathZ[pathCount] = ball.z;
    pathCount += 1;
  };

  const system: BallFlightSystem = {
    name: 'ball-flight',
    order: 5,
    arm(command: StrikeCommand): void {
      pending = command;
    },
    view(): BallFlightView {
      return { state: ball.state, curve: ball.curve, scored: ball.scored };
    },
    armDirect(vx: number, vy: number, vz: number): void {
      pending = null;
      pendingDirect = { vx, vy, vz };
    },
    dynamics(): BallDynamics {
      return ball;
    },
    segment(): BallSegment {
      return { x0, y0, z0, x1: ball.x, y1: ball.y, z1: ball.z };
    },
    rewriteLastSample(): void {
      if (pathCount <= 0) {
        return;
      }
      const index = pathCount - 1;
      pathX[index] = ball.x;
      pathY[index] = ball.y;
      pathZ[index] = ball.z;
    },
    crossing(): { x: number; y: number; arrivalSpeed: number; crossed: boolean } {
      return {
        x: ball.crossingX,
        y: ball.crossingY,
        arrivalSpeed: ball.arrivalSpeed,
        crossed: ball.crossed,
      };
    },
    fingerprintNumbers(): readonly number[] {
      return fingerprintOfBall(ball);
    },
    pathCount(): number {
      return pathCount;
    },
    pathX(index: number): number {
      return pathX[index] ?? 0;
    },
    pathY(index: number): number {
      return pathY[index] ?? 0;
    },
    pathZ(index: number): number {
      return pathZ[index] ?? 0;
    },
    update(context: TickContext): void {
      const command = pending;
      const direct = pendingDirect;
      pending = null;
      pendingDirect = null;
      if (direct) {
        const launched = createIdleBall(tuning);
        launched.vx = quantizeMetres(direct.vx);
        launched.vy = quantizeMetres(direct.vy);
        launched.vz = quantizeMetres(direct.vz);
        launched.state = 'in-flight';
        launched.startZ = launched.z;
        copyDynamics(launched, ball);
        pathCount = 0;
        remember();
      } else if (command) {
        const launched = planStrike(tuning, command);
        copyDynamics(launched, ball);
        pathCount = 0;
        remember();
      }
      x0 = ball.x;
      y0 = ball.y;
      z0 = ball.z;
      const flying = ball.state === 'in-flight';
      integrateTick(ball, tuning);
      if (flying) {
        remember();
      }
      writeTransform(context.store.transform(context.store.idOf('ball')), ball);
    },
  };

  return system;
}

function writeTransform(transform: Transform, ball: BallDynamics): void {
  transform.x = ball.x;
  transform.y = ball.y;
  transform.z = ball.z;
  transform.qx = ball.qx;
  transform.qy = ball.qy;
  transform.qz = ball.qz;
  transform.qw = ball.qw;
}

function copyDynamics(from: BallDynamics, into: BallDynamics): void {
  into.x = from.x;
  into.y = from.y;
  into.z = from.z;
  into.vx = from.vx;
  into.vy = from.vy;
  into.vz = from.vz;
  into.yaw = from.yaw;
  into.roll = from.roll;
  into.qx = from.qx;
  into.qy = from.qy;
  into.qz = from.qz;
  into.qw = from.qw;
  into.curve = from.curve;
  into.curveAccel = from.curveAccel;
  into.state = from.state;
  into.crossed = from.crossed;
  into.crossingX = from.crossingX;
  into.crossingY = from.crossingY;
  into.arrivalSpeed = from.arrivalSpeed;
  into.startZ = from.startZ;
  into.scored = from.scored;
  into.frameHit = from.frameHit;
  into.ticksAirborne = from.ticksAirborne;
}

function fingerprintOfBall(ball: BallDynamics): number[] {
  const state = ball.state === 'idle' ? 0 : ball.state === 'in-flight' ? 1 : 2;
  return [
    toMillimetres(ball.vx),
    toMillimetres(ball.vy),
    toMillimetres(ball.vz),
    toMicro(ball.qx),
    toMicro(ball.qy),
    toMicro(ball.qz),
    toMicro(ball.qw),
    state,
    Math.round(ball.curve * 1000),
    ball.crossed ? 1 : 0,
    toMillimetres(ball.crossingX),
    toMillimetres(ball.crossingY),
    toMillimetres(ball.arrivalSpeed),
  ];
}
