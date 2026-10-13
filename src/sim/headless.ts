import { chainFingerprints, FINGERPRINT_CHAIN_SEED } from '@/core';

import { Simulation } from './simulation';

export interface HeadlessResult {
  finalFingerprint: string;
  chainFingerprint: string;
  tick: number;
}

/** Runs a fixed number of ticks with no renderer and no wall clock. */
export function runHeadless(options: {
  seed: number;
  ticks: number;
  install?: (simulation: Simulation) => void;
}): HeadlessResult {
  const simulation = new Simulation(options.seed);
  options.install?.(simulation);
  let chain = FINGERPRINT_CHAIN_SEED;
  for (let index = 0; index < options.ticks; index += 1) {
    simulation.step();
    chain = chainFingerprints(chain, simulation.fingerprint());
  }
  return {
    finalFingerprint: simulation.fingerprint(),
    chainFingerprint: chain.toString(16).padStart(16, '0'),
    tick: simulation.tick,
  };
}
