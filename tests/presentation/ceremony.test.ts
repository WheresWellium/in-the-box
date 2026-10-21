import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';

import { ceremonyBeat, keeperHop, keeperLineOffset, placeCamera } from '@/presentation';
import { crowdLevel } from '@/presentation/stingers';

describe('penalty ceremony', () => {
  const rest = new Vector3(1.7, 2.02, 14.4);
  const look = new Vector3(-0.08, 1.08, 1.3);
  const position = new Vector3();
  const target = new Vector3();

  it('opens wide, settles on the charge, and pushes in on the run-up', () => {
    expect(ceremonyBeat({ state: 'idle', phase: 'aiming', power: 0 })).toBe('place');
    expect(ceremonyBeat({ state: 'idle', phase: 'aiming', power: 0.4 })).toBe('charge');
    expect(ceremonyBeat({ state: 'idle', phase: 'run-up', power: 0.4 })).toBe('approach');
    expect(ceremonyBeat({ state: 'in-flight', phase: 'struck', power: 0.4 })).toBe('flight');
    expect(ceremonyBeat({ state: 'dead', phase: 'struck', power: 0.4 })).toBe('result');

    place('place', 0);
    const wide = position.z;
    place('charge', 0);
    const shoulder = position.z;
    place('approach', 1);
    const pushed = position.z;
    expect(wide).toBeGreaterThan(shoulder);
    expect(pushed).toBeLessThan(shoulder);

    place('result', 0);
    expect(position.z).toBeLessThan(8);
    expect(target.z).toBeLessThan(2);

    placeCamera(
      'flight',
      { ballX: 1.4, ballY: 1.6, ballZ: 3.2, runUp: 1, reducedMotion: false },
      rest,
      look,
      position,
      target,
      8,
      1.7,
    );
    expect(target.x).toBeGreaterThan(look.x);
    expect(target.x).toBeLessThan(1.4);
    expect(target.y).toBeGreaterThan(0.9);
    expect(target.y).toBeLessThanOrEqual(1.6);
    expect(position.z).toBeGreaterThan(8);

    placeCamera(
      'flight',
      { ballX: 1.4, ballY: 1.5, ballZ: 0.2, runUp: 1, reducedMotion: false },
      rest,
      look,
      position,
      target,
      8,
      1.7,
    );
    expect(target.x).toBeCloseTo(1.4, 5);
    expect(target.y).toBeCloseTo(1.5, 5);
    expect(target.z).toBeCloseTo(0.2, 5);

    place('result', 0);
    expect(target.x).toBeCloseTo(0.4 * 0.9, 5);
    expect(target.y).toBeCloseTo(1.1, 5);
    expect(target.z).toBeCloseTo(0.3, 5);
  });

  it('keeps a reduced-motion wait on the shoulder', () => {
    placeCamera(
      'place',
      { ballX: 0, ballY: 0.2, ballZ: 8, runUp: 0, reducedMotion: true },
      rest,
      look,
      position,
      target,
      8,
      1.7,
    );
    expect(position.z).toBeCloseTo(rest.z, 5);
  });

  it('steps the keeper along the line until the dive', () => {
    expect(keeperLineOffset(0, false, false)).toBeCloseTo(0, 5);
    expect(Math.abs(keeperLineOffset(1.2, false, false))).toBeGreaterThan(0.1);
    expect(keeperLineOffset(1.2, true, false)).toBe(0);
    expect(keeperLineOffset(1.2, false, true)).toBe(0);
    expect(keeperHop(0.4, false, false)).toBeGreaterThan(0);
    expect(keeperHop(0.4, true, false)).toBe(0);
  });

  it('pulls the camera in when the kick can decide the match', () => {
    placeCamera(
      'charge',
      { ballX: 0, ballY: 1, ballZ: 8, runUp: 0, reducedMotion: false, pressure: 0 },
      rest,
      look,
      position,
      target,
      8,
      1.7,
    );
    const calm = position.z;
    placeCamera(
      'charge',
      { ballX: 0, ballY: 1, ballZ: 8, runUp: 0, reducedMotion: false, pressure: 3 },
      rest,
      look,
      position,
      target,
      8,
      1.7,
    );
    expect(position.z).toBeLessThan(calm);
  });

  it('hushes the stand on the run-up and lifts it on a goal', () => {
    expect(crowdLevel(2, 'hush')).toBeLessThan(crowdLevel(2, 'wait'));
    expect(crowdLevel(2, 'roar')).toBeGreaterThan(crowdLevel(2, 'flight'));
  });

  function place(beat: 'place' | 'charge' | 'approach' | 'result', runUp: number): void {
    placeCamera(
      beat,
      { ballX: 0.4, ballY: 1.1, ballZ: 0.3, runUp, reducedMotion: false },
      rest,
      look,
      position,
      target,
      8,
      1.7,
    );
  }
});
