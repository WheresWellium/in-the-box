import { describe, expect, it } from 'vitest';

import { DIVE_ZONES } from '@/core';
import {
  bannerCopy,
  DIVE_PAD,
  diveCellCopy,
  divePadLabel,
  divePadRows,
  diveRowCaption,
  dotRoles,
  keybindRows,
  keybindTitle,
} from '@/shell';

describe('shootout board', () => {
  it('names a deciding kick and leaves an ordinary one quiet', () => {
    expect(
      bannerCopy({
        live: true,
        winner: null,
        suddenDeath: false,
        decisive: true,
        humanShoots: true,
      }),
    ).toBe('Must score');
    expect(
      bannerCopy({
        live: true,
        winner: null,
        suddenDeath: true,
        decisive: true,
        humanShoots: false,
      }),
    ).toBe('Sudden death · must save');
    expect(
      bannerCopy({
        live: false,
        winner: null,
        suddenDeath: true,
        decisive: true,
        humanShoots: true,
      }),
    ).toBe('');
  });

  it('lays the six dive zones out as the goal on screen', () => {
    const [high, low] = divePadRows();
    expect(high).toEqual(['high-left', 'high-centre', 'high-right']);
    expect(low).toEqual(['low-left', 'low-centre', 'low-right']);
    expect(DIVE_PAD).toEqual([...high, ...low]);
    expect([...DIVE_PAD].sort()).toEqual([...DIVE_ZONES].sort());
    for (const zone of DIVE_ZONES) {
      expect(DIVE_PAD.filter((item) => item === zone)).toHaveLength(1);
      expect(divePadLabel(zone).length).toBeGreaterThan(0);
      expect(diveCellCopy(zone).length).toBeGreaterThan(0);
    }
    expect(new Set(DIVE_ZONES.map((zone) => divePadLabel(zone))).size).toBe(DIVE_ZONES.length);
    expect(diveRowCaption('high-right')).toBe('High');
    expect(diveRowCaption('low-left')).toBe('Low');
    expect(divePadLabel('low-centre')).toBe('Low centre');
  });

  it('pulses only the kick about to be taken', () => {
    expect(dotRoles(['goal'], true)).toEqual(['goal', 'next', 'pending', 'pending', 'pending']);
    expect(dotRoles(['goal', 'miss'], false)).toEqual([
      'goal',
      'miss',
      'pending',
      'pending',
      'pending',
    ]);
  });

  it('lists web keybinds for both shooting and keeping', () => {
    expect(keybindTitle('shoot')).toBe('Kick Controls');
    expect(keybindTitle('keep')).toBe('Keeper Controls');
    const shootKeys = keybindRows('shoot').map((row) => row.keys);
    expect(shootKeys).toContain('Mouse / WASD / Arrows');
    expect(shootKeys).toContain('Hold Space / Click');
    expect(shootKeys).toContain('Q');
    const keepKeys = keybindRows('keep').map((row) => row.keys);
    expect(keepKeys).toContain('WASD / Arrows');
    expect(keepKeys).toContain('Click a goal square');
  });
});
