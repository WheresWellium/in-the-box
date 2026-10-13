import type { BodySnapshot } from './entities';

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK64 = 0xffffffffffffffffn;

export interface FingerprintInput {
  tick: number;
  rngState: number;
  bodies: readonly BodySnapshot[];
  extras?: readonly number[];
}

/**
 * FNV-1a 64-bit over a fixed field order. The prefix marks the snapshot schema
 * so a later field change cannot be mistaken for a simulation change.
 */
export function fingerprintOf(input: FingerprintInput): string {
  let hash = FNV_OFFSET;
  hash = mix(hash, BigInt(input.tick));
  hash = mix(hash, BigInt(input.rngState));
  hash = mix(hash, BigInt(input.bodies.length));
  for (const body of input.bodies) {
    hash = mix(hash, BigInt(body.id));
    hash = mix(hash, BigInt(labelCode(body.label)));
    hash = mix(hash, BigInt(body.xMm));
    hash = mix(hash, BigInt(body.yMm));
    hash = mix(hash, BigInt(body.zMm));
    hash = mix(hash, BigInt(body.qxMicro));
    hash = mix(hash, BigInt(body.qyMicro));
    hash = mix(hash, BigInt(body.qzMicro));
    hash = mix(hash, BigInt(body.qwMicro));
  }
  const extras = input.extras ?? [];
  hash = mix(hash, BigInt(extras.length));
  for (const value of extras) {
    hash = mix(hash, BigInt(value));
  }
  return `v3-${hash.toString(16).padStart(16, '0')}`;
}

export function chainFingerprints(previousChain: bigint, fingerprint: string): bigint {
  const hex = fingerprint.slice(3);
  return mix(previousChain, BigInt(`0x${hex}`));
}

export const FINGERPRINT_CHAIN_SEED = FNV_OFFSET;

function mix(hash: bigint, value: bigint): bigint {
  let mixed = hash;
  let bits = value & MASK64;
  for (let byte = 0; byte < 8; byte += 1) {
    mixed ^= bits & 0xffn;
    mixed = (mixed * FNV_PRIME) & MASK64;
    bits >>= 8n;
  }
  return mixed;
}

function labelCode(label: BodySnapshot['label']): number {
  switch (label) {
    case 'ball':
      return 1;
    case 'shooter':
      return 2;
    case 'keeper':
      return 3;
    case 'goal':
      return 4;
    default: {
      const never: never = label;
      return never;
    }
  }
}
