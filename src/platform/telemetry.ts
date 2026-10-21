export interface TelemetryEvent {
  name: 'session-start' | 'kick' | 'rematch' | 'decided';
  tick: number;
}

export function createTelemetryLog(limit: number): {
  record(event: TelemetryEvent, enabled: boolean): void;
  entries(): readonly TelemetryEvent[];
} {
  const slots: TelemetryEvent[] = [];
  let start = 0;
  return {
    record(event, enabled): void {
      if (!enabled || limit <= 0) {
        return;
      }
      if (slots.length < limit) {
        slots.push(event);
        return;
      }
      const index = start % limit;
      const current = slots[index];
      if (current) {
        slots[index] = event;
      }
      start += 1;
    },
    entries(): readonly TelemetryEvent[] {
      if (slots.length < limit) {
        return slots.slice();
      }
      const older = slots.slice(start % limit);
      const newer = slots.slice(0, start % limit);
      return older.concat(newer);
    },
  };
}
