import type { ShotActions } from '@/core';

export interface PointerAim {
  x: number;
  y: number;
}

export type AimAt = (
  localX: number,
  localY: number,
  viewWidth: number,
  viewHeight: number,
  touch: boolean,
) => PointerAim | null;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);

/**
 * Mouse aims on the goal. Holding loads power. Arrows steer until the hold,
 * then left and right bend the shot. Release is the timing.
 */
export function bindShotControls(
  canvas: HTMLCanvasElement,
  actions: ShotActions,
  aimAt: AimAt,
  enabled: () => boolean = () => true,
): { poll(): void } {
  const keys = new Set<string>();
  let keyHold = false;
  let pointerHold = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let lastTouch = false;
  let hasPointer = false;
  let wasEnabled = false;

  const applyPointer = (): void => {
    if (!enabled() || !hasPointer) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const hit = aimAt(
      lastPointerX - rect.left,
      lastPointerY - rect.top,
      rect.width,
      rect.height,
      lastTouch,
    );
    if (!hit) {
      return;
    }
    actions.aimX = hit.x;
    actions.aimY = hit.y;
  };

  const place = (event: PointerEvent): void => {
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    lastTouch = event.pointerType === 'touch';
    hasPointer = true;
    applyPointer();
  };

  const syncHold = (): void => {
    if (!enabled()) {
      keyHold = false;
      pointerHold = false;
      keys.clear();
      return;
    }
    const held = keyHold || pointerHold;
    if (actions.powerHeld && !held) {
      actions.release = true;
    }
    actions.powerHeld = held;
    syncKeys();
  };

  const syncKeys = (): void => {
    const x = (down(keys, RIGHT) ? 1 : 0) - (down(keys, LEFT) ? 1 : 0);
    const y = (down(keys, UP) ? 1 : 0) - (down(keys, DOWN) ? 1 : 0);
    if (actions.powerHeld) {
      actions.nudgeX = 0;
      actions.nudgeY = 0;
      actions.curveAxis = x;
      return;
    }
    actions.curveAxis = 0;
    actions.nudgeX = x;
    actions.nudgeY = y;
    if (x !== 0 || y !== 0) {
      actions.aimX = null;
      actions.aimY = null;
    }
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) {
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    pointerHold = true;
    syncHold();
    place(event);
  });
  canvas.addEventListener('pointermove', place);
  const endPointer = (event: PointerEvent): void => {
    if (!pointerHold) {
      return;
    }
    pointerHold = false;
    syncHold();
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  window.addEventListener('keydown', (event) => {
    if (!enabled() || event.repeat) {
      return;
    }
    if (event.code === 'KeyQ') {
      actions.stutter = !actions.stutter;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      keyHold = true;
      syncHold();
      event.preventDefault();
      return;
    }
    if (
      LEFT.has(event.code) ||
      RIGHT.has(event.code) ||
      UP.has(event.code) ||
      DOWN.has(event.code)
    ) {
      keys.add(event.code);
      syncKeys();
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      keyHold = false;
      syncHold();
      event.preventDefault();
      return;
    }
    if (keys.delete(event.code)) {
      syncKeys();
      event.preventDefault();
    }
  });

  window.addEventListener('blur', () => {
    keyHold = false;
    pointerHold = false;
    keys.clear();
  });

  return {
    poll(): void {
      const now = enabled();
      if (now && !wasEnabled) {
        applyPointer();
      }
      if (!now && wasEnabled) {
        keyHold = false;
        pointerHold = false;
        keys.clear();
      }
      wasEnabled = now;
    },
  };
}

function down(keys: ReadonlySet<string>, codes: ReadonlySet<string>): boolean {
  for (const code of codes) {
    if (keys.has(code)) {
      return true;
    }
  }
  return false;
}
