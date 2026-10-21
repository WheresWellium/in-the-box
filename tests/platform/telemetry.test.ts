import { describe, expect, it } from 'vitest';

import { createTelemetryLog } from '@/platform';

describe('telemetry log', () => {
  it('stores nothing until consent, then keeps the newest events', () => {
    const log = createTelemetryLog(2);
    log.record({ name: 'session-start', tick: 0 }, false);
    expect(log.entries()).toEqual([]);
    log.record({ name: 'kick', tick: 1 }, true);
    log.record({ name: 'kick', tick: 2 }, true);
    log.record({ name: 'decided', tick: 3 }, true);
    expect(log.entries().map((event) => event.tick)).toEqual([2, 3]);
  });
});
