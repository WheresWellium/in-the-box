export type QualityTier = 'high' | 'low';

export type QualityPreference = QualityTier | 'auto';

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i;

/** URL `?quality=low|high` wins over the save, which wins over detection (TDD D.2). */
export function qualityOverrideFromSearch(search: string): QualityTier | null {
  const value = new URLSearchParams(search).get('quality');
  if (value === 'low' || value === 'high') {
    return value;
  }
  return null;
}

export function tierFromRendererString(unmaskedRenderer: string | null): QualityTier {
  if (unmaskedRenderer !== null && SOFTWARE_RENDERER.test(unmaskedRenderer)) {
    return 'low';
  }
  return 'high';
}

export function resolveQualityTier(options: {
  url: QualityTier | null;
  saved: QualityPreference | null;
  unmaskedRenderer: string | null;
}): QualityTier {
  if (options.url) {
    return options.url;
  }
  if (options.saved === 'high' || options.saved === 'low') {
    return options.saved;
  }
  return tierFromRendererString(options.unmaskedRenderer);
}

export function pixelRatioFor(tier: QualityTier, devicePixelRatio: number): number {
  if (tier === 'low') {
    return 0.5;
  }
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(ratio, 2);
}
