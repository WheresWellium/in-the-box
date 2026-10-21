export interface ResultLine {
  show: boolean;
  title: string;
  note: string;
}

/** The screen after the shootout. Hidden while the match is still live. */
export function resultCopy(winner: 'A' | 'B' | 'draw' | null): ResultLine {
  switch (winner) {
    case 'A':
      return {
        show: true,
        title: 'You win',
        note: 'The shootout is yours. Rematch keeps the same rules.',
      };
    case 'B':
      return {
        show: true,
        title: 'They win',
        note: 'The keeper had the night. Rematch when you are ready.',
      };
    case 'draw':
      return {
        show: true,
        title: 'Level',
        note: 'The cap ended it level. Rematch starts a new shootout.',
      };
    case null:
      return { show: false, title: '', note: '' };
    default: {
      const never: never = winner;
      return never;
    }
  }
}

export function bindResult(
  host: HTMLElement,
  onRematch: () => void,
  onShare: (() => void) | null = null,
): { render(winner: 'A' | 'B' | 'draw' | null): void } {
  const title = host.querySelector('#result-title');
  const note = host.querySelector('#result-note');
  const rematch = host.querySelector('#rematch');
  const share = host.querySelector('#share-daily');
  if (
    !(title instanceof HTMLElement) ||
    !(note instanceof HTMLElement) ||
    !(rematch instanceof HTMLButtonElement)
  ) {
    throw new Error('The result screen markup is missing');
  }
  if (onShare && !(share instanceof HTMLButtonElement)) {
    throw new Error('The daily share button is missing');
  }
  rematch.addEventListener('click', onRematch);
  if (share instanceof HTMLButtonElement && onShare) {
    share.addEventListener('click', onShare);
  }
  return {
    render(winner): void {
      const line = resultCopy(winner);
      host.hidden = !line.show;
      title.textContent = line.title;
      note.textContent = line.note;
      rematch.hidden = !line.show;
      if (share instanceof HTMLButtonElement) {
        share.hidden = !line.show || onShare === null;
      }
    },
  };
}
