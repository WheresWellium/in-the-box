import type { EntityStore } from '@/core';
import type { TuningConfig } from '@/data';

/**
 * Places the slice actors for a kick.
 * Positions are sim origins: the ball's centre, and feet for the players.
 * The goal origin is the centre of the goal line on the ground.
 * Positive Z faces the shooter. The goal mouth looks toward +Z.
 */
export function stageSlice(store: EntityStore, tuning: TuningConfig): void {
  const spot = tuning.shot.spotDistanceM;
  const ball = store.spawn('ball');
  const ballTransform = store.transform(ball);
  ballTransform.y = tuning.ball.radiusM;
  ballTransform.z = spot;

  const shooter = store.spawn('shooter');
  const shooterTransform = store.transform(shooter);
  shooterTransform.z = spot + tuning.shot.shooterStandOffM;

  const keeper = store.spawn('keeper');
  store.transform(keeper).z = 0;

  store.spawn('goal');
  store.quantize();
}
