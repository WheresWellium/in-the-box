import { describe, expect, it } from 'vitest';

import { emptyBody, type BodySnapshot } from '@/core';
import { fillInterpolatedBodies } from '@/presentation/sample-view';

describe('interpolation', () => {
  it('blends millimetres halfway between two ticks', () => {
    const previous = emptyBody();
    previous.xMm = 0;
    const current = emptyBody();
    current.xMm = 1000;
    const into: BodySnapshot[] = [emptyBody()];
    fillInterpolatedBodies([previous], [current], 0.5, into);
    expect(into[0]?.xMm).toBe(500);
    fillInterpolatedBodies([previous], [current], 1, into);
    expect(into[0]?.xMm).toBe(1000);
  });

  it('snaps instead of lerping across a turn reset when the ball parks back on the spot', () => {
    const previous = emptyBody();
    previous.zMm = -1500;
    const current = emptyBody();
    current.zMm = 8000;
    const into: BodySnapshot[] = [emptyBody()];
    fillInterpolatedBodies([previous], [current], 0.35, into);
    expect(into[0]?.zMm).toBe(8000);
  });
});
