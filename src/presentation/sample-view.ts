import { copyBody, type BodySnapshot } from '@/core';

/**
 * Blends the previous and current tick for one display frame (TDD A.7).
 * Writes into `into` so the frame loop does not allocate.
 */
export function fillInterpolatedBodies(
  previous: readonly BodySnapshot[],
  current: readonly BodySnapshot[],
  alpha: number,
  into: BodySnapshot[],
): void {
  const blend = alpha <= 0 ? 0 : alpha >= 1 ? 1 : alpha;
  for (let index = 0; index < current.length; index += 1) {
    const next = current[index];
    const output = into[index];
    if (!next || !output) {
      continue;
    }
    const prior = previous[index] ?? next;
    copyBody(next, output);
    const jumpMm = Math.max(
      Math.abs(next.xMm - prior.xMm),
      Math.abs(next.yMm - prior.yMm),
      Math.abs(next.zMm - prior.zMm),
    );
    if (jumpMm > 2000) {
      continue;
    }
    output.xMm = prior.xMm + (next.xMm - prior.xMm) * blend;
    output.yMm = prior.yMm + (next.yMm - prior.yMm) * blend;
    output.zMm = prior.zMm + (next.zMm - prior.zMm) * blend;
    output.qxMicro = prior.qxMicro + (next.qxMicro - prior.qxMicro) * blend;
    output.qyMicro = prior.qyMicro + (next.qyMicro - prior.qyMicro) * blend;
    output.qzMicro = prior.qzMicro + (next.qzMicro - prior.qzMicro) * blend;
    output.qwMicro = prior.qwMicro + (next.qwMicro - prior.qwMicro) * blend;
  }
}
