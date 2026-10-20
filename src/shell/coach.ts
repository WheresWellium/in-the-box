export interface CoachFrame {
  placing: boolean;
  phase: 'aiming' | 'run-up' | 'struck';
  power: number;
  keeper: boolean;
  live: boolean;
  winner: boolean;
  /** Hot-seat. The aim is hidden until the other player commits a dive. */
  cover?: boolean;
}

/** One sentence for the moment. The big call owns the result. */
export function coachCopy(frame: CoachFrame): string {
  if (frame.winner || !frame.live) {
    return '';
  }
  if (frame.cover) {
    return 'Look away. Commit a dive to start the strike.';
  }
  if (frame.placing) {
    return frame.keeper
      ? 'Get set. He has not struck yet.'
      : 'Get set. The whistle starts your kick.';
  }
  if (frame.keeper) {
    return 'Pick a square before he strikes.';
  }
  switch (frame.phase) {
    case 'aiming':
      return frame.power > 0.02
        ? 'Release when the mark crosses the gold bar.'
        : 'Move the gold mark. Hold to load power.';
    case 'run-up':
      return 'Locked in. Watch the strike.';
    case 'struck':
      return '';
    default: {
      const never: never = frame.phase;
      return never;
    }
  }
}

export interface CoachHud {
  render(line: string): void;
}

export function bindCoach(host: HTMLElement): CoachHud {
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  return {
    render(line: string): void {
      host.hidden = line.length === 0;
      host.textContent = line;
    },
  };
}
