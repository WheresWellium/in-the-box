import { detSqrt, type SeededRng } from '@/core';
import type { TuningConfig } from '@/data';

import type { BallDynamics, FrameHit } from './ball-integrate';

export interface FrameContact {
  part: FrameHit;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

/**
 * The whole ball is past the goal line, between the posts, and under the bar.
 * Touching the line or the frame is not a goal.
 */
export function isWholeBallGoal(x: number, y: number, z: number, tuning: TuningConfig): boolean {
  const radius = tuning.ball.radiusM;
  const half = tuning.pitch.goalWidthM / 2;
  const height = tuning.pitch.goalHeightM;
  return z < -radius && Math.abs(x) + radius < half && y - radius > -0.001 && y + radius < height;
}

/** Earliest contact of the ball centre's segment with a post or the bar. */
export function sweepFrame(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  tuning: TuningConfig,
): FrameContact | null {
  const radius = tuning.pitch.postRadiusM + tuning.ball.radiusM;
  const half = tuning.pitch.goalWidthM / 2;
  const postX = half + tuning.pitch.postRadiusM;
  const barY = tuning.pitch.goalHeightM + tuning.pitch.postRadiusM;
  let best: TimedContact | null = null;

  const left = sweepVertical(x0, y0, z0, x1, y1, z1, -postX, 0, radius, 0, barY, 'post');
  const right = sweepVertical(x0, y0, z0, x1, y1, z1, postX, 0, radius, 0, barY, 'post');
  const bar = sweepAlongX(x0, y0, z0, x1, y1, z1, barY, 0, radius, -postX, postX, 'bar');
  for (const hit of [left, right, bar]) {
    if (!hit) {
      continue;
    }
    if (!best || hit.t < best.t) {
      best = hit;
    }
  }
  if (!best) {
    return null;
  }
  return best;
}

export function reflectFrame(
  ball: BallDynamics,
  hit: FrameContact,
  tuning: TuningConfig,
  rng: SeededRng,
): void {
  const into = ball.vx * hit.nx + ball.vy * hit.ny + ball.vz * hit.nz;
  if (into < 0) {
    const bounce = 1 + tuning.ball.frameRestitution;
    ball.vx -= bounce * into * hit.nx;
    ball.vy -= bounce * into * hit.ny;
    ball.vz -= bounce * into * hit.nz;
  }
  const scatter = tuning.ball.frameScatterMps;
  let sx = rng.nextUnit() * 2 - 1;
  let sy = rng.nextUnit() * 2 - 1;
  let sz = rng.nextUnit() * 2 - 1;
  const along = sx * hit.nx + sy * hit.ny + sz * hit.nz;
  sx -= along * hit.nx;
  sy -= along * hit.ny;
  sz -= along * hit.nz;
  ball.vx += scatter * sx;
  ball.vy += scatter * sy;
  ball.vz += scatter * sz;
  ball.x = hit.x + hit.nx * 0.002;
  ball.y = hit.y + hit.ny * 0.002;
  ball.z = hit.z + hit.nz * 0.002;
  if (ball.frameHit === 'none' && (hit.part === 'post' || hit.part === 'bar')) {
    ball.frameHit = hit.part;
  }
}

interface TimedContact extends FrameContact {
  t: number;
}

function sweepVertical(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  cx: number,
  cz: number,
  radius: number,
  yMin: number,
  yMax: number,
  part: FrameHit,
): TimedContact | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const fx = x0 - cx;
  const fz = z0 - cz;
  const pair = roots(
    dx * dx + dz * dz,
    2 * (fx * dx + fz * dz),
    fx * fx + fz * fz - radius * radius,
  );
  const t = firstInRange(pair, (time) => {
    const y = y0 + dy * time;
    return y >= yMin && y <= yMax;
  });
  if (t === null) {
    return null;
  }
  const y = y0 + dy * t;
  const x = x0 + dx * t;
  const z = z0 + dz * t;
  const nx = x - cx;
  const nz = z - cz;
  const length = detSqrt(nx * nx + nz * nz);
  if (length < 0.000001) {
    return null;
  }
  return { t, part, x, y, z, nx: nx / length, ny: 0, nz: nz / length };
}

function sweepAlongX(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  cy: number,
  cz: number,
  radius: number,
  xMin: number,
  xMax: number,
  part: FrameHit,
): TimedContact | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const fy = y0 - cy;
  const fz = z0 - cz;
  const pair = roots(
    dy * dy + dz * dz,
    2 * (fy * dy + fz * dz),
    fy * fy + fz * fz - radius * radius,
  );
  const t = firstInRange(pair, (time) => {
    const x = x0 + dx * time;
    return x >= xMin && x <= xMax;
  });
  if (t === null) {
    return null;
  }
  const x = x0 + dx * t;
  const y = y0 + dy * t;
  const z = z0 + dz * t;
  const ny = y - cy;
  const nz = z - cz;
  const length = detSqrt(ny * ny + nz * nz);
  if (length < 0.000001) {
    return null;
  }
  return { t, part, x, y, z, nx: 0, ny: ny / length, nz: nz / length };
}

function roots(a: number, b: number, c: number): { near: number | null; far: number | null } {
  if (a < 0.00000001) {
    return { near: null, far: null };
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) {
    return { near: null, far: null };
  }
  const root = detSqrt(disc);
  const denom = 2 * a;
  return { near: inSegment((-b - root) / denom), far: inSegment((-b + root) / denom) };
}

function inSegment(t: number): number | null {
  if (t >= 0.0005 && t <= 1) {
    return t;
  }
  return null;
}

function firstInRange(
  pair: { near: number | null; far: number | null },
  accepts: (t: number) => boolean,
): number | null {
  if (pair.near !== null && accepts(pair.near)) {
    return pair.near;
  }
  if (pair.far !== null && accepts(pair.far)) {
    return pair.far;
  }
  return null;
}
