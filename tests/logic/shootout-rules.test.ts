import { describe, expect, it } from 'vitest';

import { applyKick, openingLine, playMarks, type ShootoutLine } from '@/logic/shootout-rules';

const KICKS = 5;
const CAP = 30;

/**
 * Forty scripted scorelines. Each one is the whole match: the last mark is
 * the kick that ends it. G is a goal for whoever was due to kick.
 */
const LINES: readonly {
  marks: string;
  winner: 'A' | 'B' | 'draw';
  scoreA: number;
  scoreB: number;
  suddenDeath: boolean;
}[] = [
  { marks: 'GMGMGM', winner: 'A', scoreA: 3, scoreB: 0, suddenDeath: false },
  { marks: 'MGMGMG', winner: 'B', scoreA: 0, scoreB: 3, suddenDeath: false },
  { marks: 'GMGMGGG', winner: 'A', scoreA: 4, scoreB: 1, suddenDeath: false },
  { marks: 'MGMGMMM', winner: 'B', scoreA: 0, scoreB: 2, suddenDeath: false },
  { marks: 'GGGGGGGGGM', winner: 'A', scoreA: 5, scoreB: 4, suddenDeath: false },
  { marks: 'GGGGGGGGMG', winner: 'B', scoreA: 4, scoreB: 5, suddenDeath: false },
  { marks: 'GMMMMMMMMM', winner: 'A', scoreA: 1, scoreB: 0, suddenDeath: false },
  { marks: 'MGMMMMMMM', winner: 'B', scoreA: 0, scoreB: 1, suddenDeath: false },
  { marks: 'GGGGGGGGGGGM', winner: 'A', scoreA: 6, scoreB: 5, suddenDeath: true },
  { marks: 'GGGGGGGGGGMG', winner: 'B', scoreA: 5, scoreB: 6, suddenDeath: true },
  { marks: 'M'.repeat(70), winner: 'draw', scoreA: 0, scoreB: 0, suddenDeath: true },
  {
    marks: `${'G'.repeat(10)}${'M'.repeat(58)}GM`,
    winner: 'A',
    scoreA: 6,
    scoreB: 5,
    suddenDeath: true,
  },
  {
    marks: `${'G'.repeat(10)}${'M'.repeat(58)}MG`,
    winner: 'B',
    scoreA: 5,
    scoreB: 6,
    suddenDeath: true,
  },
  { marks: 'G'.repeat(70), winner: 'draw', scoreA: 35, scoreB: 35, suddenDeath: true },
  { marks: 'GGGGGMGM', winner: 'A', scoreA: 4, scoreB: 2, suddenDeath: false },
  { marks: 'GMGGGGGM', winner: 'A', scoreA: 4, scoreB: 2, suddenDeath: false },
  { marks: 'GGGMGMMGG', winner: 'A', scoreA: 4, scoreB: 2, suddenDeath: false },
  { marks: 'MGMMGMMGM', winner: 'B', scoreA: 1, scoreB: 2, suddenDeath: false },
  { marks: 'GGGGGMMGGGGM', winner: 'A', scoreA: 5, scoreB: 4, suddenDeath: true },
  { marks: 'GGMGGMGGMG', winner: 'B', scoreA: 3, scoreB: 4, suddenDeath: false },
  { marks: 'GGGGGGGGGGGGGM', winner: 'A', scoreA: 7, scoreB: 6, suddenDeath: true },
  { marks: 'GMGGMGGMG', winner: 'A', scoreA: 4, scoreB: 2, suddenDeath: false },
  { marks: 'GGGMGGGM', winner: 'A', scoreA: 4, scoreB: 2, suddenDeath: false },
  { marks: 'GGGGMGGGGG', winner: 'B', scoreA: 4, scoreB: 5, suddenDeath: false },
  { marks: 'GGGGGGGGGGGGGGGM', winner: 'A', scoreA: 8, scoreB: 7, suddenDeath: true },
  { marks: 'GMMGGGMMGGMG', winner: 'B', scoreA: 3, scoreB: 4, suddenDeath: true },
  { marks: 'MGGMGGMGGMGGMG', winner: 'B', scoreA: 4, scoreB: 5, suddenDeath: true },
  { marks: 'GGGGGMMGMG', winner: 'B', scoreA: 3, scoreB: 4, suddenDeath: false },
  { marks: 'GGMMGGMMGM', winner: 'A', scoreA: 3, scoreB: 2, suddenDeath: false },
  { marks: 'GMMGGGGMG', winner: 'A', scoreA: 4, scoreB: 2, suddenDeath: false },
  { marks: 'GGGGGMMGGM', winner: 'A', scoreA: 4, scoreB: 3, suddenDeath: false },
  { marks: 'GGGMGGMGMG', winner: 'B', scoreA: 3, scoreB: 4, suddenDeath: false },
  { marks: 'GGGGMMGMMGMG', winner: 'B', scoreA: 3, scoreB: 4, suddenDeath: true },
  { marks: 'GMMMGGGM', winner: 'A', scoreA: 3, scoreB: 1, suddenDeath: false },
  { marks: 'GGMGGMGMG', winner: 'A', scoreA: 4, scoreB: 2, suddenDeath: false },
  { marks: 'GGGMGGGGG', winner: 'A', scoreA: 5, scoreB: 3, suddenDeath: false },
  { marks: 'GMGGMMGM', winner: 'A', scoreA: 3, scoreB: 1, suddenDeath: false },
  { marks: 'GGGGGGGGGGGGGGGGGGGM', winner: 'A', scoreA: 10, scoreB: 9, suddenDeath: true },
  { marks: 'MGGMGMMGGGMG', winner: 'B', scoreA: 3, scoreB: 4, suddenDeath: true },
  { marks: 'GGMGGGGGGG', winner: 'B', scoreA: 4, scoreB: 5, suddenDeath: false },
];

describe('shootout rules', () => {
  it('opens with side A and no pressure', () => {
    const line = openingLine(KICKS);
    expect(line.next).toBe('A');
    expect(line.pressure).toBe(0);
    expect(line.decisive).toBe(false);
    expect(line.winner).toBeNull();
  });

  it('raises pressure from the fourth kick', () => {
    const line = playMarks([true, false, true], KICKS, CAP);
    expect(line.takenA + line.takenB).toBe(3);
    expect(line.pressure).toBe(1);
    expect(line.winner).toBeNull();
  });

  it('ends all forty scripted scorelines on the rule', () => {
    expect(LINES).toHaveLength(40);
    const seen = new Set<string>();
    for (const script of LINES) {
      expect(seen.has(script.marks), script.marks).toBe(false);
      seen.add(script.marks);
      const marks: boolean[] = [];
      for (const mark of script.marks) {
        marks.push(mark === 'G');
      }
      const line = playMarks(marks, KICKS, CAP);
      const earlier = playMarks(marks.slice(0, -1), KICKS, CAP);
      expect(line.winner, script.marks).toBe(script.winner);
      expect(line.scoreA, script.marks).toBe(script.scoreA);
      expect(line.scoreB, script.marks).toBe(script.scoreB);
      expect(line.suddenDeath, script.marks).toBe(script.suddenDeath);
      expect(line.next, script.marks).toBeNull();
      expect(line.takenA + line.takenB, script.marks).toBe(script.marks.length);
      expect(earlier.winner, script.marks).toBeNull();
      expect(ruleAgrees(line, script.marks), script.marks).toBe(true);
    }
  });

  it('ignores kicks after the winner', () => {
    const line = playMarks([true, false, true, false, true, false], KICKS, CAP);
    const extra = applyKick(line, true, KICKS, CAP);
    expect(extra.scoreA).toBe(line.scoreA);
    expect(extra.winner).toBe('A');
  });
});

/** The ending condition from TDD B.7, written out beside the rules. */
function ruleAgrees(line: ShootoutLine, marks: string): boolean {
  if (!line.suddenDeath) {
    const remainingA = KICKS - line.takenA;
    const remainingB = KICKS - line.takenB;
    if (line.winner === 'A') {
      return line.scoreA > line.scoreB + remainingB;
    }
    if (line.winner === 'B') {
      return line.scoreB > line.scoreA + remainingA;
    }
    return false;
  }
  if (line.winner === 'draw') {
    return line.scoreA === line.scoreB && line.suddenRounds === CAP;
  }
  if (line.takenA !== line.takenB || line.scoreA === line.scoreB) {
    return false;
  }
  const closing = marks.slice(-2);
  return closing === 'GM' || closing === 'MG';
}
