/** Domain records from TDD B.13. Plain data. No behaviour. */

export type Side = 'A' | 'B';

export type TimingGrade = 'perfect' | 'good' | 'poor';

export type KickOutcome = 'goal' | 'save' | 'post' | 'miss';

export type DiveZone =
  'low-left' | 'high-left' | 'low-centre' | 'high-centre' | 'low-right' | 'high-right';

export const DIVE_ZONES: readonly DiveZone[] = [
  'low-left',
  'high-left',
  'low-centre',
  'high-centre',
  'low-right',
  'high-right',
];

export type KeeperTiming = 'early' | 'reactive';

export type Difficulty = 'rookie' | 'normal' | 'hard' | 'elite';

export type ShootoutMode = 'quick-cpu' | 'hot-seat' | 'daily' | 'practice';

export type FramePart = 'post' | 'bar' | 'neither';

export type ActorLabel = 'ball' | 'shooter' | 'keeper' | 'goal';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ShotInput {
  shooter: Side;
  aimTarget: Vec2;
  power: number;
  curve: number;
  timingOffsetMs: number;
  timingGrade: TimingGrade;
  wobbleApplied: Vec2;
  finalTarget: Vec2;
  launchSpeedMps: number;
  autoShot: boolean;
  contactTick: number;
}

export interface ShotResult {
  outcome: KickOutcome;
  crossingPoint: Vec2 | null;
  keeperTouched: boolean;
  frameTouched: FramePart;
  keeperZone: DiveZone | null;
  keeperTiming: KeeperTiming | null;
  tellShown: boolean;
  tellTruthful: boolean;
  decisive: boolean;
  spectacular: boolean;
}
