import { detCos, detSin, detSqrt, PI, quantizeMetres, quantizeMicro, SIM_DT_SECONDS } from '@/core';
import type { TuningConfig } from '@/data';

/**
 * Arcade ball flight (TDD B.4).
 * Forces are summed in a fixed order: gravity, then linear drag, then the
 * curve bell. The curve acceleration is scaled at launch so the sideways
 * bend at the goal plane is curve × the tuned maximum (1.2 m at full curve).
 */

export type BallPhase = 'idle' | 'in-flight' | 'dead';

export type FrameHit = 'none' | 'post' | 'bar';

export interface StrikeCommand {
  speedMps: number;
  targetX: number;
  targetY: number;
  curve: number;
}

export interface BallDynamics {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  roll: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  curve: number;
  curveAccel: number;
  state: BallPhase;
  crossed: boolean;
  crossingX: number;
  crossingY: number;
  arrivalSpeed: number;
  startZ: number;
  scored: boolean;
  frameHit: FrameHit;
  ticksAirborne: number;
}

const MAX_FLIGHT_TICKS = 360;

export function createIdleBall(tuning: TuningConfig): BallDynamics {
  const ball = emptyDynamics();
  parkOnSpot(ball, tuning);
  return ball;
}

export function planStrike(tuning: TuningConfig, command: StrikeCommand): BallDynamics {
  const curve = command.curve < -1 ? -1 : command.curve > 1 ? 1 : command.curve;
  const speed = command.speedMps;
  const spot = tuning.shot.spotDistanceM;
  const dx = command.targetX;
  const dz = -spot;
  const horizontal = detSqrt(dx * dx + dz * dz);
  const dirX = dx / horizontal;
  const dirZ = dz / horizontal;

  const pitch = solvePitch(
    command.targetY,
    (angle) => fly(tuning, speed, angle, dirX, dirZ, 0).crossingY,
  );
  const straight = fly(tuning, speed, pitch, dirX, dirZ, 0);
  const bend = curve * tuning.shot.maxCurveBendM;
  const curveAccel = solveCurveAccel(tuning, speed, pitch, dirX, dirZ, straight.crossingX, bend);
  const launched = seed(tuning, speed, pitch, dirX, dirZ, curveAccel);
  launched.curve = curve;
  launched.state = 'in-flight';
  return launched;
}

export function integrateTick(ball: BallDynamics, tuning: TuningConfig): boolean {
  if (ball.state !== 'in-flight') {
    return false;
  }
  const dt = SIM_DT_SECONDS;
  const gravity = tuning.ball.gravityMps2 * tuning.ball.gravityScale;
  const drag = tuning.ball.dragPerSecond;
  const previousX = ball.x;
  const previousY = ball.y;
  const previousZ = ball.z;

  let ax = 0;
  let ay = -gravity;
  let az = 0;
  ax -= drag * ball.vx;
  ay -= drag * ball.vy;
  az -= drag * ball.vz;

  const span = ball.startZ;
  const progress = span <= 0 ? 1 : clamp01((span - ball.z) / span);
  const weight = detSin(PI * progress);
  const side = sideDirection(ball.vx, ball.vz);
  ax += ball.curveAccel * side.x * weight;
  az += ball.curveAccel * side.z * weight;

  ball.vx += ax * dt;
  ball.vy += ay * dt;
  ball.vz += az * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  const speed = detSqrt(ball.vx * ball.vx + ball.vy * ball.vy + ball.vz * ball.vz);
  ball.yaw += ball.curve * speed * 0.85 * dt;
  ball.roll += speed * 1.15 * dt;
  writeSpin(ball);

  if (!ball.crossed && previousZ > 0 && ball.z <= 0) {
    const denom = previousZ - ball.z;
    const along = denom === 0 ? 1 : previousZ / denom;
    ball.crossingX = quantizeMetres(previousX + (ball.x - previousX) * along);
    ball.crossingY = quantizeMetres(previousY + (ball.y - previousY) * along);
    ball.arrivalSpeed = quantizeMetres(speed);
    ball.crossed = true;
  }
  ball.ticksAirborne += 1;

  quantizeDynamics(ball);
  return true;
}

function fly(
  tuning: TuningConfig,
  speed: number,
  pitch: number,
  dirX: number,
  dirZ: number,
  curveAccel: number,
): BallDynamics {
  const ball = seed(tuning, speed, pitch, dirX, dirZ, curveAccel);
  ball.state = 'in-flight';
  for (let tick = 0; tick < MAX_FLIGHT_TICKS; tick += 1) {
    if (!integrateTick(ball, tuning) || ball.crossed) {
      break;
    }
  }
  return ball;
}

function solvePitch(targetY: number, yAt: (pitch: number) => number): number {
  let previousPitch = 0.02;
  let previousY = yAt(previousPitch);
  let closestPitch = previousPitch;
  let closestGap = Math.abs(previousY - targetY);
  for (let step = 1; step <= 14; step += 1) {
    const pitch = 0.02 + (1.2 - 0.02) * (step / 14);
    const y = yAt(pitch);
    const gap = Math.abs(y - targetY);
    if (gap < closestGap) {
      closestGap = gap;
      closestPitch = pitch;
    }
    if (previousY <= targetY && y >= targetY) {
      return refinePitch(previousPitch, pitch, targetY, yAt);
    }
    previousPitch = pitch;
    previousY = y;
  }
  return closestPitch;
}

function refinePitch(
  low: number,
  high: number,
  targetY: number,
  yAt: (pitch: number) => number,
): number {
  let lo = low;
  let hi = high;
  for (let step = 0; step < 16; step += 1) {
    const mid = (lo + hi) / 2;
    if (yAt(mid) < targetY) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

function solveCurveAccel(
  tuning: TuningConfig,
  speed: number,
  pitch: number,
  dirX: number,
  dirZ: number,
  straightX: number,
  bend: number,
): number {
  if (Math.abs(bend) < 0.000001) {
    return 0;
  }
  const sign = bend > 0 ? 1 : -1;
  const magnitude = Math.abs(bend);
  let high = 8;
  const bendOf = (accel: number): number =>
    fly(tuning, speed, pitch, dirX, dirZ, accel).crossingX - straightX;
  for (let step = 0; step < 6; step += 1) {
    if (Math.abs(bendOf(sign * high)) >= magnitude) {
      break;
    }
    high *= 2;
  }
  let low = 0;
  for (let step = 0; step < 14; step += 1) {
    const mid = (low + high) / 2;
    if (Math.abs(bendOf(sign * mid)) < magnitude) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return sign * ((low + high) / 2);
}

function seed(
  tuning: TuningConfig,
  speed: number,
  pitch: number,
  dirX: number,
  dirZ: number,
  curveAccel: number,
): BallDynamics {
  const ball = createIdleBall(tuning);
  const cosine = detCos(pitch);
  const sine = detSin(pitch);
  ball.vx = dirX * cosine * speed;
  ball.vy = sine * speed;
  ball.vz = dirZ * cosine * speed;
  ball.curveAccel = curveAccel;
  ball.startZ = ball.z;
  quantizeDynamics(ball);
  return ball;
}

function parkOnSpot(ball: BallDynamics, tuning: TuningConfig): void {
  ball.x = 0;
  ball.y = tuning.ball.radiusM;
  ball.z = tuning.shot.spotDistanceM;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.yaw = 0;
  ball.roll = 0;
  ball.qx = 0;
  ball.qy = 0;
  ball.qz = 0;
  ball.qw = 1;
  ball.curve = 0;
  ball.curveAccel = 0;
  ball.state = 'idle';
  ball.crossed = false;
  ball.crossingX = 0;
  ball.crossingY = 0;
  ball.arrivalSpeed = 0;
  ball.scored = false;
  ball.frameHit = 'none';
  ball.ticksAirborne = 0;
  ball.startZ = ball.z;
  quantizeDynamics(ball);
}

function writeSpin(ball: BallDynamics): void {
  const yawHalf = ball.yaw * 0.5;
  const rollHalf = ball.roll * 0.5;
  const cy = detCos(yawHalf);
  const sy = detSin(yawHalf);
  const cr = detCos(rollHalf);
  const sr = detSin(rollHalf);
  ball.qw = cy * cr;
  ball.qx = cy * sr;
  ball.qy = sy * cr;
  ball.qz = -sy * sr;
}

function quantizeDynamics(ball: BallDynamics): void {
  ball.x = quantizeMetres(ball.x);
  ball.y = quantizeMetres(ball.y);
  ball.z = quantizeMetres(ball.z);
  ball.vx = quantizeMetres(ball.vx);
  ball.vy = quantizeMetres(ball.vy);
  ball.vz = quantizeMetres(ball.vz);
  ball.qx = quantizeMicro(ball.qx);
  ball.qy = quantizeMicro(ball.qy);
  ball.qz = quantizeMicro(ball.qz);
  ball.qw = quantizeMicro(ball.qw);
  ball.crossingX = quantizeMetres(ball.crossingX);
  ball.crossingY = quantizeMetres(ball.crossingY);
  ball.arrivalSpeed = quantizeMetres(ball.arrivalSpeed);
}

function sideDirection(vx: number, vz: number): { x: number; z: number } {
  const horizontal = detSqrt(vx * vx + vz * vz);
  if (horizontal < 0.001) {
    return { x: 1, z: 0 };
  }
  return { x: -vz / horizontal, z: vx / horizontal };
}

function clamp01(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

function emptyDynamics(): BallDynamics {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    roll: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    curve: 0,
    curveAccel: 0,
    state: 'idle',
    crossed: false,
    crossingX: 0,
    crossingY: 0,
    arrivalSpeed: 0,
    startZ: 0,
    scored: false,
    frameHit: 'none',
    ticksAirborne: 0,
  };
}
