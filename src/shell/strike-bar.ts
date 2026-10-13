import { describeStrike } from './strike-copy';

export interface StrikeChoice {
  power: number;
  curve: number;
}

export interface StrikeBar {
  choice(): StrikeChoice;
  focus(): void;
}

const POWER_STEP = 0.08;
const CURVE_STEP = 0.25;

/**
 * The only control on the pitch: arrows change the shot, Strike sends it.
 */
export function bindStrikeBar(
  host: HTMLElement,
  onStrike: (choice: StrikeChoice) => void,
): StrikeBar {
  host.replaceChildren();
  const line = document.createElement('p');
  line.id = 'strike-line';
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'strike-button';
  button.textContent = 'Strike';
  host.append(line, button);

  let power = 0.48;
  let curve = 1;

  const render = (): void => {
    line.textContent = describeStrike(power, curve);
  };
  render();

  const choice = (): StrikeChoice => ({ power, curve });

  const strike = (): void => {
    onStrike(choice());
  };

  button.addEventListener('click', strike);
  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      return;
    }
    if (event.key === 'ArrowLeft') {
      curve = clamp(curve - CURVE_STEP, -1, 1);
      render();
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      curve = clamp(curve + CURVE_STEP, -1, 1);
      render();
      event.preventDefault();
    } else if (event.key === 'ArrowDown') {
      power = clamp(power - POWER_STEP, 0, 1);
      render();
      event.preventDefault();
    } else if (event.key === 'ArrowUp') {
      power = clamp(power + POWER_STEP, 0, 1);
      render();
      event.preventDefault();
    } else if (event.key === ' ' || event.key === 'Enter') {
      strike();
      event.preventDefault();
    }
  });

  return {
    choice,
    focus(): void {
      button.focus();
    },
  };
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}
