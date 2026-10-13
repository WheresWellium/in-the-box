import { describe, expect, it } from 'vitest';

import { SYSTEM_ORDER } from '@/core';

describe('system order', () => {
  it('matches the tick order in TDD A.6', () => {
    expect(SYSTEM_ORDER.map((system) => system.name)).toEqual([
      'input-sampling',
      'shot-model',
      'cpu-brain',
      'keeper-controller',
      'ball-flight',
      'goal-collision',
      'kick-resolver',
      'shootout-state-machine',
      'replay-recorder',
      'event-flush',
    ]);
  });
});
