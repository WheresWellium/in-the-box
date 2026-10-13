/** Player-facing copy. Layouts must survive strings about 30% longer (TDD D.5). */

export const strings = {
  unsupportedTitle: 'This browser cannot show the match',
  unsupportedBody:
    'Striker Rush needs WebGL 2. Update Chrome, Edge, Firefox, or Safari, then reload.',
  restoringGraphics: 'Restoring graphics',
  restoringBody: 'The picture will return in a moment. The kick stays paused.',
  reloadPrompt: 'Graphics could not be restored. Reload the page to continue.',
} as const;
