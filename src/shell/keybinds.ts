export type KeybindMode = 'shoot' | 'keep';

export interface KeybindRow {
  readonly keys: string;
  readonly action: string;
}

const SHOOT_BINDS: readonly KeybindRow[] = [
  { keys: 'Mouse / WASD / Arrows', action: 'Aim on goal' },
  { keys: 'Hold Space / Click', action: 'Load power' },
  { keys: 'A / D (while holding)', action: 'Bend curve' },
  { keys: 'Release Space / Click', action: 'Lock timing & strike' },
  { keys: 'Q', action: 'Stutter run-up' },
  { keys: 'Esc', action: 'Pause' },
];

const KEEP_BINDS: readonly KeybindRow[] = [
  { keys: 'WASD / Arrows', action: 'Dive left, centre, right' },
  { keys: 'W / Up + Left or Right', action: 'Dive high corner' },
  { keys: 'Click a goal square', action: 'Instant dive' },
  { keys: 'Esc', action: 'Pause' },
];

/** Web keybinds for the active role. */
export function keybindRows(mode: KeybindMode): readonly KeybindRow[] {
  return mode === 'shoot' ? SHOOT_BINDS : KEEP_BINDS;
}

export function keybindTitle(mode: KeybindMode): string {
  return mode === 'shoot' ? 'Kick Controls' : 'Keeper Controls';
}

export interface KeybindsHud {
  render(mode: KeybindMode, visible: boolean): void;
}

/** Always-readable web keybinds card in the upper-right corner. */
export function bindKeybinds(host: HTMLElement): KeybindsHud {
  host.replaceChildren();
  host.classList.add('keybinds-card');
  const title = document.createElement('p');
  title.className = 'keybinds-title';
  const list = document.createElement('dl');
  list.className = 'keybinds-list';
  host.append(title, list);

  let currentMode: KeybindMode | null = null;

  return {
    render(mode: KeybindMode, visible: boolean): void {
      host.hidden = !visible;
      if (!visible || currentMode === mode) {
        return;
      }
      currentMode = mode;
      title.textContent = keybindTitle(mode);
      list.replaceChildren();
      for (const row of keybindRows(mode)) {
        const dt = document.createElement('dt');
        dt.className = 'keybind-key';
        dt.textContent = row.keys;
        const dd = document.createElement('dd');
        dd.className = 'keybind-action';
        dd.textContent = row.action;
        list.append(dt, dd);
      }
    },
  };
}
