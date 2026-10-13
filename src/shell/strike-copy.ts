/** One sentence for the strike bar. The shot's pace and bend, nothing else. */
export function describeStrike(power: number, curve: number): string {
  const pace = power >= 0.85 ? 'A blast' : power >= 0.45 ? 'A driven shot' : 'A soft one';
  if (Math.abs(curve) < 0.05) {
    return `${pace}, sent straight`;
  }
  return `${pace}, bending ${curve > 0 ? 'right' : 'left'}`;
}
