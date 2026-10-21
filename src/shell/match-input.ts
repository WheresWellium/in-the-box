import type { DiveZone, ShotActions } from '@/core';

export interface MatchGate {
  humanShoots: boolean;
  live: boolean;
  replaying: boolean;
}

/**
 * Gamepad and the human keeper. Pointer aiming stays in the shot controls.
 * Both write the same shot actions or the same keeper commit.
 */
export function bindMatchInput(
  actions: ShotActions,
  gate: MatchGate,
  commit: (zone: DiveZone) => void,
  skipReplay: () => void,
): { poll(): void } {
  const keys = new Set<string>();
  let committed = false;
  let padHeld = false;
  window.addEventListener('keydown', (event) => {
    if (gate.replaying) {
      skipReplay();
      return;
    }
    if (!gate.live) {
      actions.settleSkip = true;
    }
    keys.add(event.code);
    offerKeeper();
  });
  window.addEventListener('pointerdown', () => {
    if (gate.replaying) {
      skipReplay();
      return;
    }
    if (!gate.live) {
      actions.settleSkip = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });
  return {
    poll(): void {
      if (gate.replaying) {
        const pads = navigator.getGamepads();
        const pad = pads[0] ?? null;
        if (pad?.buttons.some((button) => button.pressed)) {
          skipReplay();
        }
        return;
      }
      if (gate.humanShoots || !gate.live) {
        committed = false;
      } else {
        offerKeeper();
      }
      const pads = navigator.getGamepads();
      const pad = pads[0] ?? null;
      if (!pad) {
        return;
      }
      const stickX = pad.axes[0] ?? 0;
      const stickY = pad.axes[1] ?? 0;
      const held = Boolean(pad.buttons[0]?.pressed || pad.buttons[7]?.pressed);
      if (gate.humanShoots && gate.live) {
        if (Math.abs(stickX) > 0.25 || Math.abs(stickY) > 0.25) {
          actions.aimX = null;
          actions.aimY = null;
          actions.nudgeX = Math.abs(stickX) > 0.25 ? Math.sign(stickX) : 0;
          actions.nudgeY = Math.abs(stickY) > 0.25 ? -Math.sign(stickY) : 0;
          if (held) {
            actions.curveAxis = actions.nudgeX;
            actions.nudgeX = 0;
            actions.nudgeY = 0;
          }
        }
        if (padHeld && !held) {
          actions.release = true;
        }
        if (held) {
          actions.powerHeld = true;
        }
        padHeld = held;
      } else {
        padHeld = false;
        offerKeeper(stickX, stickY, pad);
      }
    },
  };

  function offerKeeper(stickX = 0, stickY = 0, pad: Gamepad | null = null): void {
    if (gate.humanShoots || !gate.live || committed) {
      return;
    }
    const zone = zoneFrom(keys, stickX, stickY, pad);
    if (!zone) {
      return;
    }
    committed = true;
    commit(zone);
  }
}

function zoneFrom(
  keys: ReadonlySet<string>,
  stickX: number,
  stickY: number,
  pad: Gamepad | null,
): DiveZone | null {
  const left = keys.has('ArrowLeft') || keys.has('KeyA') || stickX < -0.45 || pressed(pad, 14);
  const right = keys.has('ArrowRight') || keys.has('KeyD') || stickX > 0.45 || pressed(pad, 15);
  const up = keys.has('ArrowUp') || keys.has('KeyW') || stickY < -0.45 || pressed(pad, 12);
  const down = keys.has('ArrowDown') || keys.has('KeyS') || stickY > 0.45 || pressed(pad, 13);
  if (!left && !right && !up && !down) {
    return null;
  }
  if (left && up) {
    return 'high-left';
  }
  if (left) {
    return 'low-left';
  }
  if (right && up) {
    return 'high-right';
  }
  if (right) {
    return 'low-right';
  }
  if (up) {
    return 'high-centre';
  }
  return 'low-centre';
}

function pressed(pad: Gamepad | null, index: number): boolean {
  return Boolean(pad?.buttons[index]?.pressed);
}
