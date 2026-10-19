import type { DiveZone } from '@/core';

/**
 * The goal as the player sees it. Top row is high.
 * The left column is the same side as ArrowLeft: world −X, the left of the screen.
 */
export const DIVE_PAD: readonly DiveZone[] = [
  'high-left',
  'high-centre',
  'high-right',
  'low-left',
  'low-centre',
  'low-right',
];

interface DiveWords {
  height: 'High' | 'Low';
  side: 'Left' | 'Centre' | 'Right';
}

/** High over low, three cells each, covering every zone once. */
export function divePadRows(): readonly [readonly DiveZone[], readonly DiveZone[]] {
  return [DIVE_PAD.slice(0, 3), DIVE_PAD.slice(3)];
}

export function diveRowCaption(zone: DiveZone): DiveWords['height'] {
  return diveWords(zone).height;
}

export function diveCellCopy(zone: DiveZone): DiveWords['side'] {
  return diveWords(zone).side;
}

/** Spoken name of one cell. The visible word is only the side; the row says the height. */
export function divePadLabel(zone: DiveZone): string {
  const words = diveWords(zone);
  return `${words.height} ${words.side.toLowerCase()}`;
}

export interface DivePad {
  render(chosen: DiveZone | null): void;
}

/**
 * Six cells, one per dive zone. A press commits immediately, the same moment as an arrow key.
 * The picture paints the chosen cell once the keeper has actually taken that zone.
 */
export function bindDivePad(host: HTMLElement, commit: (zone: DiveZone) => void): DivePad {
  host.replaceChildren();
  host.classList.add('dive-pad');
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Dive');
  const buttons = new Map<DiveZone, HTMLButtonElement>();
  for (const row of divePadRows()) {
    const lead = row[0];
    if (!lead) {
      continue;
    }
    const caption = document.createElement('p');
    caption.className = 'dive-row-label';
    caption.textContent = diveRowCaption(lead);
    caption.setAttribute('aria-hidden', 'true');
    const grid = document.createElement('div');
    grid.className = 'dive-row';
    for (const zone of row) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dive-cell';
      button.dataset['zone'] = zone;
      button.textContent = diveCellCopy(zone);
      button.setAttribute('aria-label', `Dive ${divePadLabel(zone)}`);
      button.setAttribute('aria-pressed', 'false');
      const press = (): void => {
        commit(zone);
      };
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) {
          return;
        }
        event.preventDefault();
        press();
      });
      button.addEventListener('click', (event) => {
        event.preventDefault();
        press();
      });
      buttons.set(zone, button);
      grid.append(button);
    }
    host.append(caption, grid);
  }
  return {
    render(chosen: DiveZone | null): void {
      for (const [zone, button] of buttons) {
        const on = chosen === zone;
        button.dataset['chosen'] = on ? 'true' : 'false';
        button.disabled = chosen !== null && !on;
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    },
  };
}

function diveWords(zone: DiveZone): DiveWords {
  switch (zone) {
    case 'high-left':
      return { height: 'High', side: 'Left' };
    case 'high-centre':
      return { height: 'High', side: 'Centre' };
    case 'high-right':
      return { height: 'High', side: 'Right' };
    case 'low-left':
      return { height: 'Low', side: 'Left' };
    case 'low-centre':
      return { height: 'Low', side: 'Centre' };
    case 'low-right':
      return { height: 'Low', side: 'Right' };
    default: {
      const never: never = zone;
      return never;
    }
  }
}
