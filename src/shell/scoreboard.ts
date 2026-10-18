export interface ScoreMark {
  marksA: readonly ('goal' | 'miss')[];
  marksB: readonly ('goal' | 'miss')[];
  suddenDeath: boolean;
  winner: 'A' | 'B' | 'draw' | null;
  call: 'goal' | 'save' | 'post' | 'miss' | null;
  humanShoots: boolean;
  live: boolean;
  settling: boolean;
}

const REGULATION = 5;

/** Kick dots, the call, and rematch. The shell does not touch the simulation. */
export function bindScoreboard(
  host: HTMLElement,
  onRematch: () => void,
): { render(view: ScoreMark): void } {
  const turn = host.querySelector('#turn');
  const call = host.querySelector('#call');
  const dotsA = host.querySelector('#dots-a');
  const dotsB = host.querySelector('#dots-b');
  const rematch = host.querySelector('#rematch');
  if (
    !(turn instanceof HTMLElement) ||
    !(call instanceof HTMLElement) ||
    !(dotsA instanceof HTMLElement) ||
    !(dotsB instanceof HTMLElement) ||
    !(rematch instanceof HTMLButtonElement)
  ) {
    throw new Error('The scoreboard markup is missing');
  }
  rematch.addEventListener('click', onRematch);
  return {
    render(view: ScoreMark): void {
      turn.textContent = turnCopy(view);
      paint(dotsA, view.marksA);
      paint(dotsB, view.marksB);
      if (view.winner) {
        call.hidden = false;
        call.dataset['call'] = 'winner';
        call.textContent = winnerCopy(view.winner);
      } else if (view.call && !view.live) {
        call.hidden = false;
        call.dataset['call'] = view.call;
        call.textContent = callCopy(view.call);
      } else {
        call.hidden = true;
        delete call.dataset['call'];
      }
      rematch.hidden = view.winner === null;
    },
  };
}

function turnCopy(view: ScoreMark): string {
  if (view.winner === 'A') {
    return 'You win';
  }
  if (view.winner === 'B') {
    return 'They win';
  }
  if (view.winner === 'draw') {
    return 'Level after extra time';
  }
  if (view.settling) {
    return '';
  }
  if (view.suddenDeath) {
    return view.humanShoots ? 'Sudden death · your kick' : 'Sudden death · keep';
  }
  return view.humanShoots ? 'Your kick' : 'Keep';
}

function winnerCopy(winner: 'A' | 'B' | 'draw'): string {
  if (winner === 'A') {
    return 'YOU WIN';
  }
  if (winner === 'B') {
    return 'THEY WIN';
  }
  return 'DRAW';
}

function callCopy(call: 'goal' | 'save' | 'post' | 'miss'): string {
  switch (call) {
    case 'goal':
      return 'GOAL';
    case 'save':
      return 'SAVED';
    case 'post':
      return 'POST';
    case 'miss':
      return 'WIDE';
    default: {
      const never: never = call;
      return never;
    }
  }
}

function paint(host: HTMLElement, marks: readonly ('goal' | 'miss')[]): void {
  const count = Math.max(REGULATION, marks.length);
  while (host.childElementCount < count) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    host.appendChild(dot);
  }
  while (host.childElementCount > count) {
    host.lastElementChild?.remove();
  }
  for (let index = 0; index < count; index += 1) {
    const dot = host.children.item(index);
    if (!(dot instanceof HTMLElement)) {
      continue;
    }
    const mark = marks[index] ?? 'pending';
    dot.dataset['mark'] = mark;
  }
}
