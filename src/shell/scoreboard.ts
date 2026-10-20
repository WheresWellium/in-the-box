export interface ScoreMark {
  scoreA: number;
  scoreB: number;
  marksA: readonly ('goal' | 'miss')[];
  marksB: readonly ('goal' | 'miss')[];
  suddenDeath: boolean;
  winner: 'A' | 'B' | 'draw' | null;
  call: 'goal' | 'save' | 'post' | 'miss' | null;
  humanShoots: boolean;
  live: boolean;
  settling: boolean;
  /** Replaces the turn line while a mode is speaking. */
  prompt?: string;
}

const REGULATION = 5;

export type DotRole = 'goal' | 'miss' | 'pending' | 'next';

/** The kick about to be taken pulses. The ones already taken stay filled. */
export function dotRoles(marks: readonly ('goal' | 'miss')[], taking: boolean): DotRole[] {
  const count = Math.max(REGULATION, marks.length);
  const roles: DotRole[] = [];
  let armed = taking;
  for (let index = 0; index < count; index += 1) {
    const mark = marks[index];
    if (mark === 'goal' || mark === 'miss') {
      roles.push(mark);
      continue;
    }
    if (armed) {
      roles.push('next');
      armed = false;
      continue;
    }
    roles.push('pending');
  }
  return roles;
}

/** The line a deciding kick should read before the ball is dead. */
export function bannerCopy(view: {
  live: boolean;
  winner: ScoreMark['winner'];
  suddenDeath: boolean;
  decisive: boolean;
  humanShoots: boolean;
}): string {
  if (!view.live || view.winner !== null) {
    return '';
  }
  if (view.suddenDeath && view.decisive) {
    return view.humanShoots ? 'Sudden death · must score' : 'Sudden death · must save';
  }
  if (view.suddenDeath) {
    return 'Sudden death';
  }
  if (view.decisive) {
    return view.humanShoots ? 'Must score' : 'Must save';
  }
  return '';
}

/** Kick dots, the call, and rematch. The shell does not touch the simulation. */
export function bindScoreboard(
  host: HTMLElement,
  onRematch: () => void,
): { render(view: ScoreMark): void } {
  const turn = host.querySelector('#turn');
  const call = host.querySelector('#call');
  const scoreA = host.querySelector('#score-a');
  const scoreB = host.querySelector('#score-b');
  const dotsA = host.querySelector('#dots-a');
  const dotsB = host.querySelector('#dots-b');
  const rematch = host.querySelector('#rematch');
  if (
    !(turn instanceof HTMLElement) ||
    !(call instanceof HTMLElement) ||
    !(scoreA instanceof HTMLElement) ||
    !(scoreB instanceof HTMLElement) ||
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
      scoreA.textContent = String(view.scoreA);
      scoreB.textContent = String(view.scoreB);
      paint(dotsA, dotRoles(view.marksA, view.humanShoots && view.live));
      paint(dotsB, dotRoles(view.marksB, !view.humanShoots && view.live));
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
  if (view.prompt) {
    return view.prompt;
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

function paint(host: HTMLElement, roles: readonly DotRole[]): void {
  while (host.childElementCount < roles.length) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    host.appendChild(dot);
  }
  while (host.childElementCount > roles.length) {
    host.lastElementChild?.remove();
  }
  for (let index = 0; index < roles.length; index += 1) {
    const dot = host.children.item(index);
    if (!(dot instanceof HTMLElement)) {
      continue;
    }
    dot.dataset['mark'] = roles[index] ?? 'pending';
  }
}
