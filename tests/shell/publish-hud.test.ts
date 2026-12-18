import { describe, expect, it } from 'vitest';

import { DIVE_ZONES } from '@/core';
import {
  bannerCopy,
  coachCopy,
  modeDetail,
  modeGoal,
  modeLabel,
  parseMode,
  resultCopy,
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

  it('coaches one sentence for the whistle, the kick, and the save', () => {
    const quiet = {
      placing: false,
      phase: 'aiming' as const,
      power: 0,
      keeper: false,
      live: true,
      winner: false,
    };
    expect(coachCopy({ ...quiet, placing: true }).startsWith('Get set')).toBe(true);
    expect(coachCopy({ ...quiet, placing: true, keeper: true })).toBe(
      'Get set. He has not struck yet.',
    );
    expect(coachCopy(quiet)).toBe('Move the gold mark. Hold to load power.');
    expect(coachCopy({ ...quiet, power: 0.4 })).toBe('Release when the mark crosses the gold bar.');
    expect(coachCopy({ ...quiet, phase: 'run-up' })).toBe('Locked in. Watch the strike.');
    expect(coachCopy({ ...quiet, keeper: true })).toBe('Pick a square before he strikes.');
    expect(coachCopy({ ...quiet, cover: true })).toBe('Dive now. A late dive is a reaction.');
    expect(coachCopy({ ...quiet, privateAim: true })).toBe('Keeper, look away. Aim, then release.');
    expect(coachCopy({ ...quiet, live: false })).toBe('');
    expect(coachCopy({ ...quiet, winner: true })).toBe('');
    expect(coachCopy({ ...quiet, replaying: true, live: false })).toBe(
      'Replay. Press anything to skip.',
    );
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
    expect(modeLabel('daily')).toBe('Daily penalty');
    expect(modeGoal()).toBe('Beat the keeper. Best of five wins the shootout.');
    expect(modeDetail('quick-cpu')).toBe('First to three against The Rookie.');
    expect(modeDetail('practice')).toBe('Endless kicks. The scoreboard stays quiet.');
    expect(parseMode('hot-seat')).toBe('hot-seat');
    expect(parseMode('nope')).toBe('quick-cpu');
    expect(resultCopy('A').title).toBe('You win');
    expect(resultCopy('B').show).toBe(true);
    expect(resultCopy(null).show).toBe(false);
  });
});
