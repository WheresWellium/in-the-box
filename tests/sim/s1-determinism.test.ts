import { describe, expect, it } from 'vitest';

import { HARNESS_ORDER } from '@/core';
import { runHeadless, Simulation } from '@/sim';

import { installDeterminismDrill } from '../support/drill';

describe('S1 determinism acceptance', () => {
  it('repeats a 10,000 tick fingerprint three times from the same seed', () => {
    const runs = [1, 2, 3].map(() =>
      runHeadless({ seed: 0xc0ffee, ticks: 10_000, install: installDeterminismDrill }),
    );
    const first = runs[0];
    const second = runs[1];
    const third = runs[2];
    if (!first || !second || !third) {
      throw new Error('Expected three runs');
    }
    expect(first.tick).toBe(10_000);
    expect(first.finalFingerprint).toMatch(/^v3-/);
    expect(second.finalFingerprint).toBe(first.finalFingerprint);
    expect(third.finalFingerprint).toBe(first.finalFingerprint);
    expect(second.chainFingerprint).toBe(first.chainFingerprint);
    expect(third.chainFingerprint).toBe(first.chainFingerprint);
  });

  it('repeats an empty simulation three times, and a different seed diverges', () => {
    const seed = 11;
    const runs = [1, 2, 3].map(() => runHeadless({ seed, ticks: 10_000 }));
    expect(runs[1]?.finalFingerprint).toBe(runs[0]?.finalFingerprint);
    expect(runs[2]?.chainFingerprint).toBe(runs[0]?.chainFingerprint);
    const other = runHeadless({ seed: seed + 1, ticks: 10_000 });
    expect(other.finalFingerprint).not.toBe(runs[0]?.finalFingerprint);
  });

  it('refuses to ship a harness system or to replace event flush', () => {
    const simulation = new Simulation(1);
    expect(() => {
      simulation.register({ name: 'event-flush', order: 10, update() {} });
    }).toThrow(/Event flush/);
    installDeterminismDrill(simulation);
    expect(() => {
      simulation.seal();
    }).toThrow(/Harness/);
    expect(HARNESS_ORDER).toBeGreaterThanOrEqual(1000);
  });

  it('refuses a system whose name does not match its order', () => {
    const simulation = new Simulation(1);
    expect(() => {
      simulation.register({ name: 'shot-model', order: 5, update() {} });
    }).toThrow(/does not match/);
  });

  it('refuses to spawn actors after the first tick', () => {
    const simulation = new Simulation(1);
    simulation.step();
    expect(() => simulation.spawn('ball')).toThrow(/before the first tick/);
  });
});
