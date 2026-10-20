import { z } from 'zod';

import { assertNever } from '@/core';
import type { Difficulty } from '@/core';

/**
 * Single home of design numbers (TDD B.13). Defaults mirror TDD B.3–B.8.
 * Nothing in a gameplay module may hard-code these.
 *
 * Open measurement: the uploaded framework has no pitch table, and the GDD
 * points at that table for goal size. Until it arrives, the mouth is the
 * full-size 7.32 × 2.44 m goal. Post centres sit outside that inside width.
 *
 * Over-power: TDD B.3 uses 90% and a rise of up to 0.6 m. The GDD's "~88%
 * and the top third" note is recorded in docs/ARCHITECTURE.md.
 *
 * Aim speed, power-fill time, the timing sweep, and the curve rate are not
 * in the TDD table. They live here so a playtest can move them.
 */

const unit = z.number().min(0).max(1);
const positive = z.number().positive();

export const tuningSchema = z
  .object({
    shot: z.object({
      spotDistanceM: positive,
      launchSpeedMinMps: positive,
      launchSpeedMaxMps: positive,
      maxCurveBendM: positive,
      perfectWindowMs: positive,
      goodWindowMs: positive,
      wobblePerfectM: z.number().nonnegative(),
      wobbleGoodM: z.number().nonnegative(),
      wobblePoorM: z.number().nonnegative(),
      shotTimerS: positive,
      runUpS: positive,
      aimMarginM: z.number().nonnegative(),
      overPowerStart: unit,
      overPowerRiseM: z.number().nonnegative(),
      aimSpeedMps: positive,
      powerFillS: positive,
      timingHalfSpanMs: positive,
      timingSweepPeriodMs: positive,
      curveRatePerS: positive,
      aimTouchOffsetM: z.number().nonnegative(),
      shooterStandOffM: positive,
    }),
    keeper: z.object({
      zoneCount: z.literal(6),
      reachM: positive,
      diveDurationS: positive,
      earlyDiveThresholdS: positive,
      reactionRookieS: positive,
      reactionNormalS: positive,
      reactionHardS: positive,
      reactionEliteS: positive,
      catchMaxSpeedMps: positive,
      catchBodyRadiusM: positive,
      parrySpeedKept: unit,
      chestHeightM: positive,
      bodyRadiusM: positive,
      gloveRadiusM: positive,
      stanceZM: positive,
      handSpreadM: positive,
    }),
    tells: z.object({
      rookie: unit,
      normal: unit,
      hard: unit,
      elite: unit,
      leadS: positive,
      durationS: positive,
    }),
    ball: z.object({
      gravityMps2: positive,
      gravityScale: positive,
      dragPerSecond: unit,
      frameRestitution: unit,
      frameScatterMps: z.number().nonnegative(),
      groundRestitution: unit,
      rollingDecelMps2: positive,
      netDecelMps2: positive,
      resolveTimeoutS: positive,
      radiusM: positive,
    }),
    juice: z.object({
      hitStopNormalMs: positive,
      hitStopPerfectMs: positive,
      slowMotionScale: unit,
      shakeSeconds: positive,
      replayMinS: positive,
      replayMaxS: positive,
    }),
    rules: z.object({
      kicksPerSide: z.number().int().positive(),
      suddenDeathCap: z.number().int().positive(),
    }),
    pitch: z.object({
      lengthM: positive,
      widthM: positive,
      goalWidthM: positive,
      goalHeightM: positive,
      postRadiusM: positive,
      netDepthM: positive,
    }),
    assist: z.object({
      perfectWindowMs: positive,
      goodWindowMs: positive,
    }),
  })
  .superRefine((tuning, context) => {
    if (tuning.shot.launchSpeedMinMps >= tuning.shot.launchSpeedMaxMps) {
      context.addIssue({ code: 'custom', message: 'Launch speed min must be below max' });
    }
    if (tuning.shot.perfectWindowMs >= tuning.shot.goodWindowMs) {
      context.addIssue({
        code: 'custom',
        message: 'Perfect window must be inside the good window',
      });
    }
    if (tuning.shot.timingHalfSpanMs < tuning.shot.goodWindowMs) {
      context.addIssue({
        code: 'custom',
        message: 'Timing track must be wide enough to show a poor release',
      });
    }
    if (!(
      tuning.shot.wobblePerfectM < tuning.shot.wobbleGoodM &&
      tuning.shot.wobbleGoodM < tuning.shot.wobblePoorM
    )) {
      context.addIssue({ code: 'custom', message: 'Wobble must grow from perfect to poor' });
    }
    if (!(
      tuning.tells.rookie >= tuning.tells.normal &&
      tuning.tells.normal >= tuning.tells.hard &&
      tuning.tells.hard >= tuning.tells.elite &&
      tuning.tells.elite > 0.5
    )) {
      context.addIssue({
        code: 'custom',
        message: 'Tells must stay more often right than wrong, and ease off with difficulty',
      });
    }
    if (tuning.juice.replayMinS > tuning.juice.replayMaxS) {
      context.addIssue({ code: 'custom', message: 'Replay window is inverted' });
    }
    if (tuning.assist.perfectWindowMs <= tuning.shot.perfectWindowMs) {
      context.addIssue({ code: 'custom', message: 'Timing assist must widen the perfect window' });
    }
  });

export type TuningConfig = z.infer<typeof tuningSchema>;

export function createDefaultTuning(): TuningConfig {
  return tuningSchema.parse({
    shot: {
      spotDistanceM: 8,
      launchSpeedMinMps: 14,
      launchSpeedMaxMps: 30,
      maxCurveBendM: 1.2,
      perfectWindowMs: 120,
      goodWindowMs: 250,
      wobblePerfectM: 0.1,
      wobbleGoodM: 0.35,
      wobblePoorM: 0.8,
      shotTimerS: 10,
      runUpS: 0.7,
      aimMarginM: 0.5,
      overPowerStart: 0.9,
      overPowerRiseM: 0.6,
      aimSpeedMps: 5,
      powerFillS: 1,
      timingHalfSpanMs: 400,
      timingSweepPeriodMs: 1600,
      curveRatePerS: 2,
      aimTouchOffsetM: 0.18,
      shooterStandOffM: 1.15,
    },
    keeper: {
      zoneCount: 6,
      reachM: 2.6,
      diveDurationS: 0.45,
      earlyDiveThresholdS: 0.3,
      reactionRookieS: 0.28,
      reactionNormalS: 0.24,
      reactionHardS: 0.2,
      reactionEliteS: 0.18,
      catchMaxSpeedMps: 18,
      catchBodyRadiusM: 0.5,
      parrySpeedKept: 0.45,
      chestHeightM: 1.15,
      bodyRadiusM: 0.22,
      gloveRadiusM: 0.13,
      stanceZM: 0.08,
      handSpreadM: 0.22,
    },
    tells: {
      rookie: 0.95,
      normal: 0.8,
      hard: 0.7,
      elite: 0.6,
      leadS: 0.6,
      durationS: 0.3,
    },
    ball: {
      gravityMps2: 9.80665,
      gravityScale: 1.1,
      dragPerSecond: 0.06,
      frameRestitution: 0.6,
      frameScatterMps: 0.35,
      groundRestitution: 0.5,
      rollingDecelMps2: 1.8,
      netDecelMps2: 280,
      resolveTimeoutS: 4,
      radiusM: 0.11,
    },
    juice: {
      hitStopNormalMs: 60,
      hitStopPerfectMs: 90,
      slowMotionScale: 0.35,
      shakeSeconds: 0.15,
      replayMinS: 6,
      replayMaxS: 8,
    },
    rules: {
      kicksPerSide: 5,
      suddenDeathCap: 30,
    },
    pitch: {
      lengthM: 40,
      widthM: 25,
      goalWidthM: 7.32,
      goalHeightM: 2.44,
      postRadiusM: 0.06,
      netDepthM: 2,
    },
    assist: {
      perfectWindowMs: 180,
      goodWindowMs: 350,
    },
  });
}

export function keeperReactionSeconds(tuning: TuningConfig, difficulty: Difficulty): number {
  switch (difficulty) {
    case 'rookie':
      return tuning.keeper.reactionRookieS;
    case 'normal':
      return tuning.keeper.reactionNormalS;
    case 'hard':
      return tuning.keeper.reactionHardS;
    case 'elite':
      return tuning.keeper.reactionEliteS;
    default:
      return assertNever(difficulty);
  }
}

/** Maps the strike bar's 0–1 power onto the tuned launch-speed range. */
export function launchSpeedForPower(tuning: TuningConfig, power: number): number {
  const clamped = power < 0 ? 0 : power > 1 ? 1 : power;
  return (
    tuning.shot.launchSpeedMinMps +
    clamped * (tuning.shot.launchSpeedMaxMps - tuning.shot.launchSpeedMinMps)
  );
}

export function tellReliability(tuning: TuningConfig, difficulty: Difficulty): number {
  switch (difficulty) {
    case 'rookie':
      return tuning.tells.rookie;
    case 'normal':
      return tuning.tells.normal;
    case 'hard':
      return tuning.tells.hard;
    case 'elite':
      return tuning.tells.elite;
    default:
      return assertNever(difficulty);
  }
}
