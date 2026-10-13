import { detSqrt } from '@/core';

export interface SphereHit {
  t: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

/**
 * Earliest contact between a moving ball centre and a moving glove centre.
 * The relative segment is what stops a 30 m/s ball stepping through the hand.
 */
export function sweepMovingSphere(
  bx0: number,
  by0: number,
  bz0: number,
  bx1: number,
  by1: number,
  bz1: number,
  sx0: number,
  sy0: number,
  sz0: number,
  sx1: number,
  sy1: number,
  sz1: number,
  radius: number,
): SphereHit | null {
  const dx = bx1 - bx0 - (sx1 - sx0);
  const dy = by1 - by0 - (sy1 - sy0);
  const dz = bz1 - bz0 - (sz1 - sz0);
  const fx = bx0 - sx0;
  const fy = by0 - sy0;
  const fz = bz0 - sz0;
  const start = detSqrt(fx * fx + fy * fy + fz * fz);
  if (start < radius) {
    return hitAt(0.0005, bx0, by0, bz0, bx1, by1, bz1, sx0, sy0, sz0, sx1, sy1, sz1);
  }
  const pair = roots(
    dx * dx + dy * dy + dz * dz,
    2 * (fx * dx + fy * dy + fz * dz),
    fx * fx + fy * fy + fz * fz - radius * radius,
  );
  const t = pair.near ?? pair.far;
  if (t === null) {
    return null;
  }
  return hitAt(t, bx0, by0, bz0, bx1, by1, bz1, sx0, sy0, sz0, sx1, sy1, sz1);
}

function hitAt(
  t: number,
  bx0: number,
  by0: number,
  bz0: number,
  bx1: number,
  by1: number,
  bz1: number,
  sx0: number,
  sy0: number,
  sz0: number,
  sx1: number,
  sy1: number,
  sz1: number,
): SphereHit | null {
  const x = bx0 + (bx1 - bx0) * t;
  const y = by0 + (by1 - by0) * t;
  const z = bz0 + (bz1 - bz0) * t;
  const sx = sx0 + (sx1 - sx0) * t;
  const sy = sy0 + (sy1 - sy0) * t;
  const sz = sz0 + (sz1 - sz0) * t;
  const nx = x - sx;
  const ny = y - sy;
  const nz = z - sz;
  const length = detSqrt(nx * nx + ny * ny + nz * nz);
  if (length < 0.000001) {
    return null;
  }
  return { t, x, y, z, nx: nx / length, ny: ny / length, nz: nz / length };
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
