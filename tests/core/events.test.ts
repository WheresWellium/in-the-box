import { describe, expect, it } from 'vitest';

import { EventBus, type SimEvent } from '@/core';

describe('event bus', () => {
  it('delivers events at flush, and events published by listeners wait', () => {
    const seen: string[] = [];
    const bus = new EventBus();
    bus.on('ShotStarted', (event) => {
      seen.push(event.timingGrade);
      bus.publish({ type: 'ReplayFinished' });
    });
    bus.on('ReplayFinished', () => {
      seen.push('replay');
    });
    const shot: SimEvent = { type: 'ShotStarted', shooter: 'A', timingGrade: 'perfect' };
    bus.publish(shot);
    expect(bus.pending).toBe(1);
    expect(seen).toEqual([]);
    bus.flush();
    expect(seen).toEqual(['perfect']);
    expect(bus.pending).toBe(1);
    bus.flush();
    expect(seen).toEqual(['perfect', 'replay']);
  });

  it('keeps delivering after a listener throws', () => {
    const seen: string[] = [];
    const errors: unknown[] = [];
    const bus = new EventBus((error) => {
      errors.push(error);
    });
    bus.on('ReplayFinished', () => {
      throw new Error('hud failed');
    });
    bus.on('ReplayFinished', () => {
      seen.push('second');
    });
    bus.publish({ type: 'ReplayFinished' });
    bus.flush();
    expect(seen).toEqual(['second']);
    expect(errors).toHaveLength(1);
    expect(bus.listenerErrors).toBe(1);
  });
});
