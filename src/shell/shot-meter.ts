import type { TimingGrade } from '@/core';

import { describeStrike } from './strike-copy';

/** Last three seconds of the shot clock. The clock itself lives in tuning. */
const TIMER_REVEAL_S = 3;

export interface ShotMeterFrame {
  phase: 'aiming' | 'run-up' | 'struck';
  power: number;
  curve: number;
  markerOffsetMs: number;
  halfSpanMs: number;
  perfectWindowMs: number;
  goodWindowMs: number;
  overPowerStart: number;
  grade: TimingGrade | null;
  timerRemainingS: number;
  stutter: boolean;
  /** The human is in goal, so the shot meters stay off the screen. */
  keeper?: boolean;
}

export interface MeterCopy {
  visible: boolean;
  timer: string;
  timerKind: 'clock' | 'run-up' | 'none';
  status: string;
  grade: TimingGrade | null;
  hint: string;
  showHelp: boolean;
}

export function meterCopy(frame: ShotMeterFrame): MeterCopy {
  if (frame.keeper) {
    return {
      visible: false,
      timer: '',
      timerKind: 'none',
      status: '',
      grade: null,
      hint: '',
      showHelp: false,
    };
  }
  switch (frame.phase) {
    case 'struck':
      return {
        visible: false,
        timer: '',
        timerKind: 'none',
        status: '',
        grade: null,
        hint: '',
        showHelp: false,
      };
    case 'run-up':
      return {
        visible: true,
        timer: 'Run-up',
        timerKind: 'run-up',
        status: gradeLabel(frame.grade),
        grade: frame.grade,
        hint: frame.stutter
          ? 'Stutter. The run-up pauses, and contact comes late.'
          : describeStrike(frame.power, frame.curve),
        showHelp: false,
      };
    case 'aiming': {
      const timer = clockText(frame.timerRemainingS);
      return {
        visible: true,
        timer,
        timerKind: timer === '' ? 'none' : 'clock',
        status: '',
        grade: null,
        hint: frame.stutter
          ? 'Stutter armed. The run-up will pause.'
          : frame.power > 0.02
            ? describeStrike(frame.power, frame.curve)
            : 'Q pauses the run-up. Hold to load. Release on the mark.',
        showHelp: frame.power > 0.02,
      };
    }
    default:
      return assertFrame(frame.phase);
  }
}

/** -1 is the left edge of the timing track, 1 is the right edge. */
export function markerTravel(offsetMs: number, halfSpanMs: number): number {
  if (halfSpanMs <= 0) {
    return 0;
  }
  return clamp(offsetMs / halfSpanMs, -1, 1);
}

export interface ShotMeter {
  render(frame: ShotMeterFrame): void;
}

export function bindShotMeter(host: HTMLElement): ShotMeter {
  host.replaceChildren();
  host.classList.add('meters');

  const timer = paragraph('meters-timer');
  const status = paragraph('meters-status');
  const row = document.createElement('div');
  row.className = 'meters-row';

  const powerWell = document.createElement('div');
  powerWell.className = 'power-well';
  const powerFill = document.createElement('div');
  powerFill.className = 'power-fill';
  const powerDanger = document.createElement('span');
  powerDanger.className = 'power-danger';
  powerWell.append(powerFill, powerDanger);
  const powerLabel = document.createElement('span');
  powerLabel.className = 'meters-label';
  powerLabel.textContent = 'Power';
  const powerCol = document.createElement('div');
  powerCol.append(powerWell, powerLabel);

  const track = document.createElement('div');
  track.className = 'timing-track';
  const goodBand = document.createElement('span');
  goodBand.className = 'timing-good';
  const perfectBand = document.createElement('span');
  perfectBand.className = 'timing-perfect';
  const centre = document.createElement('span');
  centre.className = 'timing-centre';
  const marker = document.createElement('span');
  marker.className = 'timing-marker';
  track.append(goodBand, perfectBand, centre, marker);
  const timingLabel = document.createElement('span');
  timingLabel.className = 'meters-label';
  timingLabel.textContent = 'Timing';
  const timingCol = document.createElement('div');
  timingCol.append(track, timingLabel);

  const curveTrack = document.createElement('div');
  curveTrack.className = 'curve-track';
  const curveDot = document.createElement('span');
  curveDot.className = 'curve-dot';
  curveTrack.append(curveDot);
  const curveLabel = document.createElement('span');
  curveLabel.className = 'meters-label';
  curveLabel.textContent = 'Curve';
  const curveCol = document.createElement('div');
  curveCol.append(curveTrack, curveLabel);

  row.append(powerCol, timingCol, curveCol);
  const hint = paragraph('meters-hint');
  const help = paragraph('meters-help');
  help.textContent =
    'Q pauses the run-up. Mouse or arrows aim. Hold to load. A and D bend. Release on the mark.';
  host.append(timer, status, row, hint, help);

  timer.setAttribute('role', 'status');
  timer.setAttribute('aria-live', 'polite');

  return {
    render(frame: ShotMeterFrame): void {
      const copy = meterCopy(frame);
      host.hidden = !copy.visible;
      timer.hidden = copy.timer.length === 0;
      timer.textContent = copy.timer;
      timer.dataset['kind'] = copy.timerKind;
      status.hidden = copy.status.length === 0;
      status.textContent = copy.status;
      if (copy.grade) {
        status.dataset['grade'] = copy.grade;
      } else {
        delete status.dataset['grade'];
      }
      hint.textContent = copy.hint;
      help.hidden = !copy.showHelp;
      powerFill.style.transform = `scaleY(${String(clamp(frame.power, 0, 1))})`;
      powerDanger.style.top = `${String((1 - clamp(frame.overPowerStart, 0, 1)) * 100)}%`;
      placeBand(goodBand, frame.goodWindowMs, frame.halfSpanMs);
      placeBand(perfectBand, frame.perfectWindowMs, frame.halfSpanMs);
      const travel = markerTravel(frame.markerOffsetMs, frame.halfSpanMs);
      marker.style.left = `${String(((travel + 1) / 2) * 100)}%`;
      curveDot.style.left = `${String(((clamp(frame.curve, -1, 1) + 1) / 2) * 100)}%`;
    },
  };
}

function placeBand(band: HTMLElement, windowMs: number, halfSpanMs: number): void {
  const fraction = halfSpanMs <= 0 ? 0 : clamp(windowMs / halfSpanMs, 0, 1);
  const width = fraction * 100;
  band.style.width = `${String(width)}%`;
  band.style.left = `${String((100 - width) / 2)}%`;
}

function clockText(remainingS: number): string {
  if (remainingS <= 0 || remainingS > TIMER_REVEAL_S) {
    return '';
  }
  return String(Math.ceil(remainingS));
}

function gradeLabel(grade: TimingGrade | null): string {
  switch (grade) {
    case 'perfect':
      return 'Perfect';
    case 'good':
      return 'Good';
    case 'poor':
      return 'Poor';
    case null:
      return '';
    default:
      return assertGrade(grade);
  }
}

function paragraph(className: string): HTMLParagraphElement {
  const node = document.createElement('p');
  node.className = className;
  return node;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

function assertFrame(phase: never): never {
  throw new Error(`Unknown meter phase ${String(phase)}`);
}

function assertGrade(grade: never): never {
  throw new Error(`Unknown timing grade ${String(grade)}`);
}
