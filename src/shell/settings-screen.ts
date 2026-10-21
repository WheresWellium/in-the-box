import type { SaveData } from '@/data';

export function settingsSummary(settings: SaveData['settings']): string {
  return `${settings.replays ? 'Replays on' : 'Replays off'} · ${settings.colourblind}`;
}

export function bindSettings(
  dialog: HTMLDialogElement,
  record: SaveData,
  onSave: (next: SaveData) => void,
): { open(): void } {
  const form = dialog.querySelector('form');
  if (!(form instanceof HTMLFormElement)) {
    throw new Error('The settings form is missing');
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onSave(readSettings(form, record));
    dialog.close();
  });
  return {
    open(): void {
      writeSettings(form, record);
      if (!dialog.open) {
        dialog.showModal();
      }
    },
  };
}

function writeSettings(form: HTMLFormElement, record: SaveData): void {
  setValue(form, 'vol-master', String(record.settings.volumes.master));
  setValue(form, 'vol-music', String(record.settings.volumes.music));
  setValue(form, 'vol-sfx', String(record.settings.volumes.sfx));
  setValue(form, 'vol-crowd', String(record.settings.volumes.crowd));
  setValue(form, 'vol-ui', String(record.settings.volumes.ui));
  setValue(form, 'vol-commentary', String(record.settings.volumes.commentary));
  setValue(form, 'quality', record.settings.quality);
  setValue(form, 'colourblind', record.settings.colourblind);
  setValue(form, 'text-scale', String(record.settings.textScale));
  setValue(form, 'kit-primary', record.profile.kitPrimary);
  setValue(form, 'kit-secondary', record.profile.kitSecondary);
  setChecked(form, 'reduced-motion', record.settings.reducedMotion);
  setChecked(form, 'replays', record.settings.replays);
  setChecked(form, 'assist-arrows', record.settings.assistArrows);
  setChecked(form, 'timing-assist', record.settings.timingAssist);
  setChecked(form, 'left-handed', record.settings.leftHanded);
}

function readSettings(form: HTMLFormElement, record: SaveData): SaveData {
  const quality = namedValue(form, 'quality');
  const colourblind = namedValue(form, 'colourblind');
  const textScale = readNumber(form, 'text-scale', record.settings.textScale);
  return {
    ...record,
    profile: {
      ...record.profile,
      kitPrimary: shirtOr(namedValue(form, 'kit-primary'), record.profile.kitPrimary),
      kitSecondary: shirtOr(namedValue(form, 'kit-secondary'), record.profile.kitSecondary),
    },
    settings: {
      ...record.settings,
      volumes: {
        master: readNumber(form, 'vol-master', record.settings.volumes.master),
        music: readNumber(form, 'vol-music', record.settings.volumes.music),
        sfx: readNumber(form, 'vol-sfx', record.settings.volumes.sfx),
        crowd: readNumber(form, 'vol-crowd', record.settings.volumes.crowd),
        ui: readNumber(form, 'vol-ui', record.settings.volumes.ui),
        commentary: readNumber(form, 'vol-commentary', record.settings.volumes.commentary),
      },
      quality:
        quality === 'high' || quality === 'low' || quality === 'auto'
          ? quality
          : record.settings.quality,
      reducedMotion: readChecked(form, 'reduced-motion'),
      colourblind:
        colourblind === 'off' ||
        colourblind === 'protan' ||
        colourblind === 'deutan' ||
        colourblind === 'tritan'
          ? colourblind
          : record.settings.colourblind,
      replays: readChecked(form, 'replays'),
      assistArrows: readChecked(form, 'assist-arrows'),
      timingAssist: readChecked(form, 'timing-assist'),
      textScale: textScale < 1 ? 1 : textScale > 1.5 ? 1.5 : textScale,
      leftHanded: readChecked(form, 'left-handed'),
    },
  };
}

function shirtOr(value: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function namedValue(form: HTMLFormElement, name: string): string {
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) {
    return field.value;
  }
  return '';
}

function readNumber(form: HTMLFormElement, name: string, fallback: number): number {
  const value = Number(namedValue(form, name));
  if (!Number.isFinite(value)) {
    return fallback;
  }
  if (value < 0) {
    return 0;
  }
  if (value > 1 && name !== 'text-scale') {
    return 1;
  }
  return value;
}

function readChecked(form: HTMLFormElement, name: string): boolean {
  const field = form.elements.namedItem(name);
  return field instanceof HTMLInputElement && field.checked;
}

function setValue(form: HTMLFormElement, name: string, value: string): void {
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) {
    field.value = value;
  }
}

function setChecked(form: HTMLFormElement, name: string, checked: boolean): void {
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLInputElement) {
    field.checked = checked;
  }
}
