import type { DiveZone, KeeperTiming } from './models';

/**
 * The keeper's gloves and the touch flags for this kick.
 * The controller writes the pose. Goal collision sweeps it. The resolver reads the flags.
 */
export class KeeperRecord {
  /** Standing pose is in the goal. Flight-only trials leave this false and the gloves do nothing. */
  collides = false;
  touched = false;
  caught = false;
  tellShown = false;
  tellTruthful = false;
  zone: DiveZone | null = null;
  timing: KeeperTiming | null = null;
  progress = 0;
  bodyX = 0;
  bodyY = 0;
  bodyZ = 0;
  bodyRadius = 0;
  gloveRadius = 0;
  leftX0 = 0;
  leftY0 = 0;
  leftZ0 = 0;
  leftX1 = 0;
  leftY1 = 0;
  leftZ1 = 0;
  rightX0 = 0;
  rightY0 = 0;
  rightZ0 = 0;
  rightX1 = 0;
  rightY1 = 0;
  rightZ1 = 0;

  /** Drop the dive and the touch. The body stays where the controller parks it. */
  clearDive(): void {
    this.touched = false;
    this.caught = false;
    this.tellShown = false;
    this.tellTruthful = false;
    this.zone = null;
    this.timing = null;
    this.progress = 0;
  }
}
