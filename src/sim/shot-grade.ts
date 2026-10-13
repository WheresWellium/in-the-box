import {
  assertNever,
  detCos,
  detSin,
  quantizeMetres,
  SIM_HZ,
  TWO_PI,
  type SeededRng,
  type TimingGrade,
  type Vec2,
} from '@/core';
import type { TuningConfig } from '@/data';

/**
 * Shot grades and the timing sweep (TDD B.3).
 * The marker starts at the left edge. The player waits for it to cross centre.
 * Perfect and Good are inclusive: 120 ms is perfect, 250 ms is good.
 */

export function ticksForSeconds(seconds: number): number {
  return Math.round(seconds * SIM_HZ);
}

export function gradeForOffset(
  offsetMs: number,
  perfectWindowMs: number,
  goodWindowMs: number,
): TimingGrade {
  const distance = Math.abs(offsetMs);
  if (distance <= perfectWindowMs) {
    return 'perfect';
  }
  if (distance <= goodWindowMs) {
    return 'good';
  }
  return 'poor';
}

/** Triangle wave. Elapsed 0 sits on −halfSpan. One period returns to that edge. */
export function markerOffsetMs(elapsedMs: number, halfSpanMs: number, periodMs: number): number {
  if (periodMs <= 0 || halfSpanMs <= 0) {
    return 0;
  }
  let cycle = elapsedMs % periodMs;
  if (cycle < 0) {
    cycle += periodMs;
  }
  const half = periodMs / 2;
  if (cycle <= half) {
    return -halfSpanMs + (cycle / half) * (halfSpanMs * 2);
  }
  return halfSpanMs - ((cycle - half) / half) * (halfSpanMs * 2);
}

/** Extra aim rise above the over-power threshold. Zero at the threshold, full at 100%. */
export function overPowerRiseM(power: number, start: number, riseM: number): number {
  if (power <= start) {
    return 0;
  }
  const span = 1 - start;
  if (span <= 0) {
    return riseM;
  }
  const ratio = (power - start) / span;
  const clamped = ratio < 0 ? 0 : ratio > 1 ? 1 : ratio;
  return clamped * riseM;
}

export function wobbleRadiusM(tuning: TuningConfig, grade: TimingGrade): number {
  switch (grade) {
    case 'perfect':
      return tuning.shot.wobblePerfectM;
    case 'good':
      return tuning.shot.wobbleGoodM;
    case 'poor':
      return tuning.shot.wobblePoorM;
    default:
      return assertNever(grade);
  }
}

/** One seeded draw. The angle is uniform; the distance is the grade's radius. */
export function wobbleOffset(rng: SeededRng, radiusM: number): Vec2 {
  const angle = rng.nextUnit() * TWO_PI;
  return {
    x: quantizeMetres(detCos(angle) * radiusM),
    y: quantizeMetres(detSin(angle) * radiusM),
  };
}
