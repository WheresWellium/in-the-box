import type { PressureLevel, Side } from '@/core';

/** One taken kick on the scoreboard. A save, a post, and a miss are all a miss. */
export type KickMark = 'goal' | 'miss';

/**
 * The scoreboard for one shootout. Pure data: the same marks always end
 * on the same winner (TDD B.7).
 */
export interface ShootoutLine {
  scoreA: number;
  scoreB: number;
  takenA: number;
  takenB: number;
  marksA: readonly KickMark[];
  marksB: readonly KickMark[];
  suddenDeath: boolean;
  suddenRounds: number;
  /** Side about to kick. Null once the shootout is over. */
  next: Side | null;
  winner: Side | 'draw' | null;
  pressure: PressureLevel;
  /** The kick about to be taken can end the shootout. */
  decisive: boolean;
}

export function openingLine(kicksPerSide: number): ShootoutLine {
  return seal(
    {
      scoreA: 0,
      scoreB: 0,
      takenA: 0,
      takenB: 0,
      marksA: [],
      marksB: [],
      suddenDeath: false,
      suddenRounds: 0,
      next: 'A',
      winner: null,
    },
    kicksPerSide,
    30,
  );
}

/** Record the kick `line.next` is about to take. A finished line stays finished. */
export function applyKick(
  line: ShootoutLine,
  scored: boolean,
  kicksPerSide: number,
  suddenDeathCap: number,
): ShootoutLine {
  if (line.next === null || line.winner !== null) {
    return line;
  }
  const mark: KickMark = scored ? 'goal' : 'miss';
  const side = line.next;
  const scoreA = line.scoreA + (side === 'A' && scored ? 1 : 0);
  const scoreB = line.scoreB + (side === 'B' && scored ? 1 : 0);
  const takenA = line.takenA + (side === 'A' ? 1 : 0);
  const takenB = line.takenB + (side === 'B' ? 1 : 0);
  const marksA = side === 'A' ? [...line.marksA, mark] : line.marksA;
  const marksB = side === 'B' ? [...line.marksB, mark] : line.marksB;
  const regulationDone = takenA >= kicksPerSide && takenB >= kicksPerSide;
  const suddenDeath = line.suddenDeath || (regulationDone && scoreA === scoreB);
  const suddenRounds = suddenDeath ? Math.min(takenA, takenB) - kicksPerSide : 0;
  const winner = decide(
    scoreA,
    scoreB,
    takenA,
    takenB,
    kicksPerSide,
    suddenDeath,
    suddenRounds,
    suddenDeathCap,
  );
  const next = winner === null ? followingSide(takenA, takenB, kicksPerSide, suddenDeath) : null;
  return seal(
    {
      scoreA,
      scoreB,
      takenA,
      takenB,
      marksA,
      marksB,
      suddenDeath,
      suddenRounds,
      next,
      winner,
    },
    kicksPerSide,
    suddenDeathCap,
  );
}

/** Play a whole scripted line. Each boolean is a goal for whoever was due to kick. */
export function playMarks(
  marks: readonly boolean[],
  kicksPerSide: number,
  suddenDeathCap: number,
): ShootoutLine {
  let line = openingLine(kicksPerSide);
  for (const scored of marks) {
    line = applyKick(line, scored, kicksPerSide, suddenDeathCap);
  }
  return line;
}

function decide(
  scoreA: number,
  scoreB: number,
  takenA: number,
  takenB: number,
  kicksPerSide: number,
  suddenDeath: boolean,
  suddenRounds: number,
  suddenDeathCap: number,
): Side | 'draw' | null {
  if (!suddenDeath) {
    const remainingA = Math.max(0, kicksPerSide - takenA);
    const remainingB = Math.max(0, kicksPerSide - takenB);
    if (scoreA > scoreB + remainingB) {
      return 'A';
    }
    if (scoreB > scoreA + remainingA) {
      return 'B';
    }
    if (remainingA === 0 && remainingB === 0 && scoreA !== scoreB) {
      return scoreA > scoreB ? 'A' : 'B';
    }
    return null;
  }
  const roundClosed = takenA === takenB && takenA > kicksPerSide;
  if (!roundClosed) {
    return null;
  }
  if (scoreA !== scoreB) {
    return scoreA > scoreB ? 'A' : 'B';
  }
  if (suddenRounds >= suddenDeathCap) {
    return 'draw';
  }
  return null;
}

function followingSide(
  takenA: number,
  takenB: number,
  kicksPerSide: number,
  suddenDeath: boolean,
): Side {
  if (!suddenDeath) {
    if (takenA >= kicksPerSide && takenB < kicksPerSide) {
      return 'B';
    }
    if (takenB >= kicksPerSide && takenA < kicksPerSide) {
      return 'A';
    }
  }
  return takenA <= takenB ? 'A' : 'B';
}

function seal(
  line: Omit<ShootoutLine, 'pressure' | 'decisive'>,
  kicksPerSide: number,
  suddenDeathCap: number,
): ShootoutLine {
  const pressure = pressureFor(line, kicksPerSide, suddenDeathCap);
  return {
    ...line,
    pressure,
    decisive: isDecisive(line, kicksPerSide, suddenDeathCap),
  };
}

function pressureFor(
  line: Omit<ShootoutLine, 'pressure' | 'decisive'>,
  kicksPerSide: number,
  suddenDeathCap: number,
): PressureLevel {
  if (line.winner !== null) {
    return line.suddenDeath ? 3 : 2;
  }
  if (line.suddenDeath) {
    return 3;
  }
  if (isDecisive(line, kicksPerSide, suddenDeathCap)) {
    return 2;
  }
  const kickNumber = line.takenA + line.takenB + 1;
  if (kickNumber >= 4) {
    return 1;
  }
  return 0;
}

function isDecisive(
  line: Omit<ShootoutLine, 'pressure' | 'decisive'>,
  kicksPerSide: number,
  suddenDeathCap: number,
): boolean {
  if (line.next === null || line.winner !== null) {
    return false;
  }
  if (line.suddenDeath) {
    return line.takenA !== line.takenB;
  }
  const ifGoal = peek(line, true, kicksPerSide, suddenDeathCap);
  const ifMiss = peek(line, false, kicksPerSide, suddenDeathCap);
  return ifGoal !== null || ifMiss !== null;
}

function peek(
  line: Omit<ShootoutLine, 'pressure' | 'decisive'>,
  scored: boolean,
  kicksPerSide: number,
  suddenDeathCap: number,
): Side | 'draw' | null {
  const side = line.next;
  if (side === null) {
    return null;
  }
  const scoreA = line.scoreA + (side === 'A' && scored ? 1 : 0);
  const scoreB = line.scoreB + (side === 'B' && scored ? 1 : 0);
  const takenA = line.takenA + (side === 'A' ? 1 : 0);
  const takenB = line.takenB + (side === 'B' ? 1 : 0);
  const suddenDeath =
    line.suddenDeath || (takenA >= kicksPerSide && takenB >= kicksPerSide && scoreA === scoreB);
  const suddenRounds = suddenDeath ? Math.min(takenA, takenB) - kicksPerSide : 0;
  return decide(
    scoreA,
    scoreB,
    takenA,
    takenB,
    kicksPerSide,
    suddenDeath,
    suddenRounds,
    suddenDeathCap,
  );
}
