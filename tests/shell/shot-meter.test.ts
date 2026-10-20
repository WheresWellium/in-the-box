import { describe, expect, it } from 'vitest';

import { meterCopy, markerTravel, type ShotMeterFrame } from '@/shell';

function frame(patch: Partial<ShotMeterFrame>): ShotMeterFrame {
  return {
    phase: 'aiming',
    power: 0,
    curve: 0,
    markerOffsetMs: -400,
    halfSpanMs: 400,
    perfectWindowMs: 120,
    goodWindowMs: 250,
    overPowerStart: 0.9,
    grade: null,
    timerRemainingS: 6,
    stutter: false,
    ...patch,
  };
}

describe('shot meter copy', () => {
  it('hides the clock until the last three seconds', () => {
    expect(meterCopy(frame({ timerRemainingS: 3.01 })).timer).toBe('');
    expect(meterCopy(frame({ timerRemainingS: 3 })).timer).toBe('3');
    expect(meterCopy(frame({ timerRemainingS: 2.01 })).timer).toBe('3');
    expect(meterCopy(frame({ timerRemainingS: 2 })).timer).toBe('2');
    expect(meterCopy(frame({ timerRemainingS: 0.2 })).timer).toBe('1');
    expect(meterCopy(frame({ power: 0 })).showHelp).toBe(false);
    expect(meterCopy(frame({ power: 0.5 })).showHelp).toBe(false);
    expect(meterCopy(frame({ placing: true, power: 0.5 })).visible).toBe(false);
  });

  it('names the run-up and the grade, and leaves the flight picture clear', () => {
    const runUp = meterCopy(frame({ phase: 'run-up', grade: 'perfect', power: 0.62, curve: 1 }));
    expect(runUp.timer).toBe('Run-up');
    expect(runUp.status).toBe('Perfect');
    expect(runUp.hint).toBe('A driven shot, bending right');
    expect(runUp.showHelp).toBe(false);
    expect(meterCopy(frame({ phase: 'struck' })).visible).toBe(false);
    expect(meterCopy(frame({ keeper: true, power: 0.8 })).visible).toBe(false);
  });

  it('puts the centre of the sweep in the middle of the track', () => {
    expect(markerTravel(0, 400)).toBe(0);
    expect(markerTravel(-400, 400)).toBe(-1);
    expect(markerTravel(400, 400)).toBe(1);
  });
});
