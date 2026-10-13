import type { TuningConfig } from './tuning';

/** Goal geometry derived from tuning. Inside width and height follow the pitch numbers. */
export interface GoalLayout {
  widthM: number;
  heightM: number;
  postRadiusM: number;
  /** Centre of the left post. The inside edge is one radius closer to the origin. */
  leftPostX: number;
  rightPostX: number;
  /** Centre of the crossbar. The underside sits on the inside height. */
  barCentreY: number;
  spotZ: number;
  netDepthM: number;
}

export function layoutGoal(tuning: TuningConfig): GoalLayout {
  const halfInside = tuning.pitch.goalWidthM / 2;
  return {
    widthM: tuning.pitch.goalWidthM,
    heightM: tuning.pitch.goalHeightM,
    postRadiusM: tuning.pitch.postRadiusM,
    leftPostX: -(halfInside + tuning.pitch.postRadiusM),
    rightPostX: halfInside + tuning.pitch.postRadiusM,
    barCentreY: tuning.pitch.goalHeightM + tuning.pitch.postRadiusM,
    spotZ: tuning.shot.spotDistanceM,
    netDepthM: tuning.pitch.netDepthM,
  };
}
