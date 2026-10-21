import { describe, expect, it } from 'vitest';

import { createDefaultSave } from '@/data';
import { settingsSummary } from '@/shell';

describe('settings summary', () => {
  it('names replays and the colour palette', () => {
    const save = createDefaultSave();
    expect(settingsSummary(save.settings)).toBe('Replays on · off');
    save.settings.replays = false;
    save.settings.colourblind = 'deutan';
    expect(settingsSummary(save.settings)).toBe('Replays off · deutan');
  });
});
