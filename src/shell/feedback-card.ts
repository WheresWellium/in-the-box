import type { KickOutcome, TimingGrade } from '@/core';

export function feedbackCopy(input: {
  grade: TimingGrade | null;
  power: number;
  curve: number;
  outcome: KickOutcome;
}): string {
  return `${gradeWord(input.grade)} · power ${String(Math.round(input.power * 100))} · curve ${curveWord(input.curve)} · ${outcomeWord(input.outcome)}`;
}

function gradeWord(grade: TimingGrade | null): string {
  switch (grade) {
    case 'perfect':
      return 'Perfect';
    case 'good':
      return 'Good';
    case 'poor':
      return 'Poor';
    case null:
      return 'No grade';
    default: {
      const never: never = grade;
      return never;
    }
  }
}

function curveWord(curve: number): string {
  if (curve < -0.15) {
    return 'left';
  }
  if (curve > 0.15) {
    return 'right';
  }
  return 'straight';
}

function outcomeWord(outcome: KickOutcome): string {
  switch (outcome) {
    case 'goal':
      return 'goal';
    case 'save':
      return 'save';
    case 'post':
      return 'post';
    case 'miss':
      return 'miss';
    default: {
      const never: never = outcome;
      return never;
    }
  }
}
