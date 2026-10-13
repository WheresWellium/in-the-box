import { describe, expect, it } from 'vitest';

import { createDefaultTuning } from '@/data';
import { layoutGoal } from '@/presentation/goal-layout';

describe('goal layout', () => {
  it('matches the tuning data, with post centres outside the inside width', () => {
    const tuning = createDefaultTuning();
    const layout = layoutGoal(tuning);
    expect(layout.widthM).toBe(7.32);
    expect(layout.heightM).toBe(2.44);
    expect(layout.rightPostX - layout.postRadiusM).toBeCloseTo(3.66, 5);
    expect(layout.leftPostX + layout.postRadiusM).toBeCloseTo(-3.66, 5);
    expect(layout.barCentreY - layout.postRadiusM).toBeCloseTo(2.44, 5);
    expect(layout.spotZ).toBe(8);
    expect(layout.netDepthM).toBe(2);
  });
});
