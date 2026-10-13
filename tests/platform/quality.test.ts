import { describe, expect, it } from 'vitest';

import {
  pixelRatioFor,
  qualityOverrideFromSearch,
  resolveQualityTier,
  tierFromRendererString,
} from '@/platform';

describe('quality tier', () => {
  it('lets the URL win over the save and the GPU', () => {
    expect(qualityOverrideFromSearch('?quality=low')).toBe('low');
    expect(
      resolveQualityTier({
        url: 'low',
        saved: 'high',
        unmaskedRenderer: 'ANGLE (NVIDIA)',
      }),
    ).toBe('low');
  });

  it('uses a saved choice before automatic detection', () => {
    expect(
      resolveQualityTier({
        url: null,
        saved: 'low',
        unmaskedRenderer: 'ANGLE (NVIDIA)',
      }),
    ).toBe('low');
  });

  it('drops software renderers to the low tier', () => {
    expect(tierFromRendererString('Google SwiftShader')).toBe('low');
    expect(tierFromRendererString('ANGLE (Apple, ANGLE Metal)')).toBe('high');
    expect(
      resolveQualityTier({
        url: null,
        saved: 'auto',
        unmaskedRenderer: 'llvmpipe',
      }),
    ).toBe('low');
  });

  it('caps the high tier at device pixel ratio 2 and halves the low tier', () => {
    expect(pixelRatioFor('high', 3)).toBe(2);
    expect(pixelRatioFor('low', 3)).toBe(0.5);
  });
});
