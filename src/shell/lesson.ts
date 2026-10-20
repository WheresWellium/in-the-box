import { keybindRows, keybindTitle, type KeybindMode } from './keybinds';

const MODES: readonly KeybindMode[] = ['shoot', 'keep'];

export interface LessonDialog {
  readonly open: boolean;
  show(): void;
}

/**
 * The opening lesson. A native dialog, closed by its own form.
 * Both control lists live here so the pitch stays clear.
 */
export function bindLesson(
  dialog: HTMLDialogElement,
  help: HTMLButtonElement,
  onShow: () => void,
): LessonDialog {
  const form = dialog.querySelector('form');
  if (!(form instanceof HTMLFormElement)) {
    throw new Error('The lesson dialog is missing its form');
  }
  for (const mode of MODES) {
    const host = dialog.querySelector(`[data-binds="${mode}"]`);
    if (!(host instanceof HTMLElement)) {
      throw new Error(`The lesson dialog is missing the ${mode} binds`);
    }
    const heading = document.createElement('h3');
    heading.textContent = keybindTitle(mode);
    const list = document.createElement('dl');
    list.className = 'keybinds-list';
    for (const row of keybindRows(mode)) {
      const term = document.createElement('dt');
      term.className = 'keybind-key';
      term.textContent = row.keys;
      const detail = document.createElement('dd');
      detail.className = 'keybind-action';
      detail.textContent = row.action;
      list.append(term, detail);
    }
    host.replaceChildren(heading, list);
  }
  help.addEventListener('click', () => {
    if (!dialog.open) {
      onShow();
      dialog.showModal();
    }
  });
  return {
    get open(): boolean {
      return dialog.open;
    },
    show(): void {
      if (!dialog.open) {
        onShow();
        dialog.showModal();
      }
    },
  };
}
