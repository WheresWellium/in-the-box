/**
 * Deterministic maths for the simulation (TDD A.8).
 * Sine, cosine and square root are polynomial approximations. The simulation
 * does not call the engine's Math.sin, Math.cos or Math.sqrt.
 */

export const PI = 3.141592653589793;
export const HALF_PI = 1.5707963267948966;
export const TWO_PI = 6.283185307179586;

const MM = 1000;
const MICRO = 1_000_000;
const TRIG = 1_000_000_000;

export const SIM_HZ = 60;
export const SIM_DT_SECONDS = 1 / SIM_HZ;
export const MAX_TICKS_PER_FRAME = 5;

export function quantizeMetres(metres: number): number {
  return Math.round(metres * MM) / MM;
}

export function toMillimetres(metres: number): number {
  return Math.round(metres * MM);
}

export function quantizeMicro(value: number): number {
  return Math.round(value * MICRO) / MICRO;
}

export function toMicro(value: number): number {
  return Math.round(value * MICRO);
}

function quantizeTrig(value: number): number {
  return Math.round(value * TRIG) / TRIG;
}

interface ReducedAngle {
  x: number;
  negate: boolean;
}

function reduceSin(radians: number): ReducedAngle {
  let wrapped = radians % TWO_PI;
  if (wrapped < 0) {
    wrapped += TWO_PI;
  }
  let negate = false;
  if (wrapped > PI) {
    wrapped -= PI;
    negate = true;
  }
  if (wrapped > HALF_PI) {
    wrapped = PI - wrapped;
  }
  return { x: wrapped, negate };
}

/** Horner form of the Taylor series on [0, pi/2]. Term count is fixed. */
function sinQuarter(x: number): number {
  const x2 = x * x;
  return (
    x *
    (1 +
      x2 *
        (-1 / 6 +
          x2 *
            (1 / 120 +
              x2 *
                (-1 / 5040 +
                  x2 *
                    (1 / 362880 +
                      x2 * (-1 / 39916800 + x2 * (1 / 6227020800 + x2 * (-1 / 1307674368000))))))))
  );
}

export function detSin(radians: number): number {
  if (!Number.isFinite(radians)) {
    throw new Error('detSin requires a finite angle');
  }
  const reduced = reduceSin(radians);
  const value = sinQuarter(reduced.x);
  return quantizeTrig(reduced.negate ? -value : value);
}

export function detCos(radians: number): number {
  return detSin(radians + HALF_PI);
}

/**
 * Square root by scaling into [1, 4] and a fixed Newton iteration count.
 * The iteration count does not depend on the value, aside from the scale loops.
 */
export function detSqrt(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error('detSqrt requires a finite, non-negative value');
  }
  if (value === 0) {
    return 0;
  }
  let scale = 1;
  let reduced = value;
  let guard = 0;
  while (reduced > 4 && guard < 128) {
    reduced *= 0.25;
    scale *= 2;
    guard += 1;
  }
  while (reduced < 1 && guard < 128) {
    reduced *= 4;
    scale *= 0.5;
    guard += 1;
  }
  if (guard >= 128) {
    throw new Error('detSqrt could not scale the value');
  }
  let guess = 0.5 * (1 + reduced);
  for (let iteration = 0; iteration < 10; iteration += 1) {
    guess = 0.5 * (guess + reduced / guess);
  }
  return quantizeTrig(guess * scale);
}

/** Converts a millisecond duration into a whole tick count at the simulation rate. */
export function ticksForMilliseconds(milliseconds: number): number {
  return Math.max(1, Math.round(milliseconds / (1000 / SIM_HZ)));
}
