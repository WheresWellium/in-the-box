import type { TuningConfig } from './tuning';

export interface TuningField {
  path: string;
  min: number;
  max: number;
  step: number;
  /** Structural constants. Shown, but the debug panel does not slide them. */
  locked?: boolean;
}

/**
 * Every numeric leaf in TuningConfig has a row. A test fails when a new
 * design number is added without a slider range.
 */
export const TUNING_FIELDS: readonly TuningField[] = [
  { path: 'shot.spotDistanceM', min: 6, max: 12, step: 0.1 },
  { path: 'shot.launchSpeedMinMps', min: 8, max: 20, step: 0.1 },
  { path: 'shot.launchSpeedMaxMps', min: 20, max: 40, step: 0.1 },
  { path: 'shot.maxCurveBendM', min: 0, max: 2.5, step: 0.01 },
  { path: 'shot.perfectWindowMs', min: 40, max: 200, step: 1 },
  { path: 'shot.goodWindowMs', min: 80, max: 400, step: 1 },
  { path: 'shot.wobblePerfectM', min: 0, max: 0.4, step: 0.01 },
  { path: 'shot.wobbleGoodM', min: 0.1, max: 0.8, step: 0.01 },
  { path: 'shot.wobblePoorM', min: 0.3, max: 1.5, step: 0.01 },
  { path: 'shot.shotTimerS', min: 3, max: 10, step: 0.1 },
  { path: 'shot.runUpS', min: 0.3, max: 1.2, step: 0.01 },
  { path: 'shot.aimMarginM', min: 0, max: 1.5, step: 0.01 },
  { path: 'shot.overPowerStart', min: 0.7, max: 1, step: 0.01 },
  { path: 'shot.overPowerRiseM', min: 0, max: 1.2, step: 0.01 },
  { path: 'shot.aimSpeedMps', min: 2, max: 10, step: 0.1 },
  { path: 'shot.powerFillS', min: 0.4, max: 2, step: 0.05 },
  { path: 'shot.timingHalfSpanMs', min: 250, max: 700, step: 10 },
  { path: 'shot.timingSweepPeriodMs', min: 800, max: 2400, step: 20 },
  { path: 'shot.curveRatePerS', min: 0.5, max: 4, step: 0.1 },
  { path: 'shot.aimTouchOffsetM', min: 0, max: 0.4, step: 0.01 },
  { path: 'shot.shooterStandOffM', min: 0.6, max: 2, step: 0.05 },
  { path: 'keeper.zoneCount', min: 6, max: 6, step: 1, locked: true },
  { path: 'keeper.reachM', min: 1.5, max: 3.5, step: 0.01 },
  { path: 'keeper.diveDurationS', min: 0.2, max: 0.8, step: 0.01 },
  { path: 'keeper.earlyDiveThresholdS', min: 0.1, max: 0.6, step: 0.01 },
  { path: 'keeper.reactionRookieS', min: 0.1, max: 0.45, step: 0.01 },
  { path: 'keeper.reactionNormalS', min: 0.1, max: 0.4, step: 0.01 },
  { path: 'keeper.reactionHardS', min: 0.08, max: 0.35, step: 0.01 },
  { path: 'keeper.reactionEliteS', min: 0.08, max: 0.3, step: 0.01 },
  { path: 'keeper.catchMaxSpeedMps', min: 8, max: 28, step: 0.1 },
  { path: 'keeper.catchBodyRadiusM', min: 0.2, max: 1, step: 0.01 },
  { path: 'keeper.parrySpeedKept', min: 0.2, max: 0.8, step: 0.01 },
  { path: 'keeper.chestHeightM', min: 0.8, max: 1.6, step: 0.01 },
  { path: 'keeper.bodyRadiusM', min: 0.12, max: 0.4, step: 0.01 },
  { path: 'keeper.gloveRadiusM', min: 0.08, max: 0.22, step: 0.005 },
  { path: 'keeper.stanceZM', min: 0.05, max: 0.6, step: 0.01 },
  { path: 'keeper.handSpreadM', min: 0.1, max: 0.5, step: 0.01 },
  { path: 'tells.rookie', min: 0.5, max: 1, step: 0.01 },
  { path: 'tells.normal', min: 0.5, max: 1, step: 0.01 },
  { path: 'tells.hard', min: 0.5, max: 1, step: 0.01 },
  { path: 'tells.elite', min: 0.5, max: 1, step: 0.01 },
  { path: 'tells.leadS', min: 0.2, max: 1, step: 0.01 },
  { path: 'tells.durationS', min: 0.1, max: 0.6, step: 0.01 },
  { path: 'ball.gravityMps2', min: 9, max: 10, step: 0.00001, locked: true },
  { path: 'ball.gravityScale', min: 0.9, max: 1.4, step: 0.01 },
  { path: 'ball.dragPerSecond', min: 0, max: 0.2, step: 0.005 },
  { path: 'ball.frameRestitution', min: 0.2, max: 0.9, step: 0.01 },
  { path: 'ball.frameScatterMps', min: 0, max: 1.5, step: 0.05 },
  { path: 'ball.groundRestitution', min: 0.2, max: 0.9, step: 0.01 },
  { path: 'ball.rollingDecelMps2', min: 0.5, max: 4, step: 0.05 },
  { path: 'ball.netDecelMps2', min: 40, max: 400, step: 5 },
  { path: 'ball.resolveTimeoutS', min: 2, max: 8, step: 0.1 },
  { path: 'ball.radiusM', min: 0.09, max: 0.13, step: 0.001, locked: true },
  { path: 'juice.hitStopNormalMs', min: 30, max: 120, step: 1 },
  { path: 'juice.hitStopPerfectMs', min: 40, max: 140, step: 1 },
  { path: 'juice.slowMotionScale', min: 0.15, max: 1, step: 0.01 },
  { path: 'juice.shakeSeconds', min: 0, max: 0.4, step: 0.01 },
  { path: 'juice.replayMinS', min: 3, max: 8, step: 0.1 },
  { path: 'juice.replayMaxS', min: 4, max: 12, step: 0.1 },
  { path: 'rules.kicksPerSide', min: 5, max: 5, step: 1, locked: true },
  { path: 'rules.suddenDeathCap', min: 10, max: 40, step: 1 },
  { path: 'pitch.lengthM', min: 40, max: 40, step: 1, locked: true },
  { path: 'pitch.widthM', min: 25, max: 25, step: 1, locked: true },
  { path: 'pitch.goalWidthM', min: 7.32, max: 7.32, step: 0.01, locked: true },
  { path: 'pitch.goalHeightM', min: 2.44, max: 2.44, step: 0.01, locked: true },
  { path: 'pitch.postRadiusM', min: 0.04, max: 0.08, step: 0.001, locked: true },
  { path: 'pitch.netDepthM', min: 1, max: 3, step: 0.1 },
  { path: 'assist.perfectWindowMs', min: 120, max: 260, step: 1 },
  { path: 'assist.goodWindowMs', min: 250, max: 500, step: 1 },
];

export function numericLeaves(value: unknown, prefix = ''): string[] {
  if (typeof value === 'number') {
    return [prefix];
  }
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  const leaves: string[] = [];
  for (const [key, child] of Object.entries(value)) {
    const path = prefix.length === 0 ? key : `${prefix}.${key}`;
    leaves.push(...numericLeaves(child, path));
  }
  return leaves;
}

export function readTuningNumber(tuning: TuningConfig, path: string): number {
  const value = walk(tuning, path);
  if (typeof value !== 'number') {
    throw new Error(`Tuning path ${path} is not a number`);
  }
  return value;
}

export function writeTuningNumber(tuning: TuningConfig, path: string, value: number): void {
  const parts = path.split('.');
  const leaf = parts.pop();
  if (!leaf) {
    throw new Error(`Empty tuning path`);
  }
  let cursor: Record<string, unknown> = tuning;
  for (const part of parts) {
    const next = cursor[part];
    if (typeof next !== 'object' || next === null) {
      throw new Error(`Tuning path ${path} is missing`);
    }
    cursor = next as Record<string, unknown>;
  }
  cursor[leaf] = value;
}

function walk(tuning: TuningConfig, path: string): unknown {
  let cursor: unknown = tuning;
  for (const part of path.split('.')) {
    if (typeof cursor !== 'object' || cursor === null || !(part in cursor)) {
      throw new Error(`Tuning path ${path} is missing`);
    }
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}
