import type { PersonalityId } from '@/data';
import { PERSONALITY_IDS, personalityName } from '@/data';

export function opponentChoices(): readonly { id: PersonalityId; name: string }[] {
  return PERSONALITY_IDS.map((id) => ({ id, name: personalityName(id) }));
}

/** The player picks a keeper. Esc and an unknown value fall back to the rookie. */
export function chooseOpponent(dialog: HTMLDialogElement): Promise<PersonalityId> {
  if (dialog.open) {
    return Promise.resolve('rookie');
  }
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener(
      'close',
      () => {
        const picked = opponentChoices().find((choice) => choice.id === dialog.returnValue);
        resolve(picked ? picked.id : 'rookie');
      },
      { once: true },
    );
  });
}
