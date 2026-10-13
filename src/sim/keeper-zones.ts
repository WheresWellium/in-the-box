import { assertNever, type DiveZone } from '@/core';
import type { TuningConfig } from '@/data';

/** Centre of one of the six dive zones. Columns are equal thirds of the mouth. */
export function zoneCentre(zone: DiveZone, tuning: TuningConfig): { x: number; y: number } {
  const column = tuning.pitch.goalWidthM / 3;
  const low = tuning.pitch.goalHeightM * 0.25;
  const high = tuning.pitch.goalHeightM * 0.75;
  switch (zone) {
    case 'low-left':
      return { x: -column, y: low };
    case 'high-left':
      return { x: -column, y: high };
    case 'low-centre':
      return { x: 0, y: low };
    case 'high-centre':
      return { x: 0, y: high };
    case 'low-right':
      return { x: column, y: low };
    case 'high-right':
      return { x: column, y: high };
    default:
      return assertNever(zone);
  }
}
