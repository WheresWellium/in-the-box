# Finish the penalty slice

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close TDD B.14 steps S8–S12 so the penalty shootout is a finished vertical slice, and leave the B.15 gate measurable, without starting open play.

**Architecture:** The 60 Hz simulation remains the only authority for the ball, the save, and the score. Clips are scrubbed to sim markers. The shell owns screens and writes `ShotActions`. New screens do not import `sim` or `logic`. A hot-seat hand-off holds the run-up inside the shot model; the stepper keeps ticking.

**Tech Stack:** TypeScript, Vite, Three.js, Vitest, the existing Web Audio stingers. No new animation library. No new mocap. One Mixamo fox, sliced at kick frame 13.

## Global Constraints

- Contact stays tick 42 (`CLIP_MARKERS.strikeContact` 0.7 s). `runUpS` stays 0.7. Do not change ball integration, spin, or the 51,000-kick conversion sweep (about 78.8%, band 65–80%).
- No `Math.random`, `Math.sin`, `Math.cos`, `Math.sqrt`, `Date.now`, or `performance.now` in `src/core`, `src/sim`, or `src/logic`. Presentation may use `Math`.
- Layer bans in `eslint.config.js`: `core` imports nothing else; `sim` cannot import presentation, shell, tools, or platform; `logic` cannot import presentation, shell, tools, or platform; `presentation` cannot import sim, logic, shell, tools, or platform; `shell` cannot import sim, logic, or tools. `src/main.ts` is the composition root.
- Mixamo bone axis is local +Y. Hip `position` is centimetres under the 0.01 scale. Adding metres to `bone.position` launches the body.
- Dive clips are solved at yaw 0. Do not let `mixer.update(dt)` advance a scrubbed clip. `markMixerDirty` writes NaN only into the previous PropertyMixer slot and seeds the incoming slot from orig.
- Replay stays on the shoulder camera. Do not add the TDD's three broadcast cameras.
- The shot clock stays 10 seconds. The ring still appears only in the last 3 seconds (`TIMER_REVEAL_S`).
- Practice, and a second daily attempt on the same UTC date, do not change the score.
- Part C (open play) stays shut until B.15 passes. This plan does not start it.
- Do not edit `docs/design/*`. Those are the spec.

## Audit

`docs/SLICE_STATUS.md` is stale. S8's forty scripted scorelines are in `tests/logic/shootout-rules.test.ts`. S9's hit-stop, slow motion, shake, and a shoulder replay exist. S10 has a lesson, coach, meters, scoreboard, and result card. S11 has the four modes and a versioned save. S12 has high/low quality. The rows below are what still fails a finished slice.

| Sev | Bug                                                        | Where                                                                          | What is wrong                                                                                                                                    |
| --- | ---------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| P0  | Strike free-runs after contact                             | `players.ts` `followThrough`, `greybox.ts` `setShot`                           | The foot leaves the ball on a hitch and during replay. Hit-stop freezes `present(0)`, then the mixer catches up on its own clock.                |
| P0  | Replay is not the live kick                                | `replay-buffer.ts`, `main.ts` capture                                          | Samples store run-up and gloves, not seconds since contact. Playback calls `followThrough()` and the strike starts over.                         |
| P0  | Hot-seat still shows the mark while aiming                 | `main.ts` `showAim`, `modes.ts` copy                                           | TDD B.11 is commit, a hand-off card, then the keeper, then the reveal. The reticle is hidden only after release.                                 |
| P0  | Practice and a repeat daily have no keeper                 | `main.ts` around the `pinIdle(true)` call                                      | `pinIdle` is correct for hot-seat. It is wrong for practice. B.12 is endless kicks against a chosen personality. The score must still stay at 0. |
| P1  | Quick match is always seed 1 and The Rookie                | `main.ts` `new Simulation(...)`                                                | Every quick shootout is the same CPU. Daily correctly uses `dailySeed`.                                                                          |
| P1  | `ShotResult.decisive` is always false                      | `kick-resolver.ts`                                                             | The shootout already knows the kick can end the match. The result flag does not.                                                                 |
| P1  | Spectacular ignores the woodwork and a diving save         | `kick-resolver.ts`                                                             | B.8 replays a top corner, a post, or a reactive save. Only the corner goal is flagged.                                                           |
| P1  | Save settings are stored and never read                    | `data/save.ts`                                                                 | Volumes, colourblind, replays on/off, assist arrows, timing assist, text scale, left-handed, and kit colours do not change the match.            |
| P1  | Stats, records, and the daily share line are never written | `save.ts`, `daily-seed.ts`, `result-screen.ts`                                 | B.12 and B.13.                                                                                                                                   |
| P2  | Tell is only a chest twist                                 | `players.ts` `applyLayers`                                                     | The camera is behind the shooter. A hip shift in centimetres is what reads.                                                                      |
| P2  | Shirt colour argument is ignored                           | `greybox.ts` hardcodes `#d23a2e` / `#f2c14e`; `dressFox` tints only the keeper | Profile kit colours do nothing.                                                                                                                  |
| P2  | Crowd allocates an `Object3D` every roar frame             | `stadium.ts` `cheer`                                                           | 144 matrix updates already; the allocation is the hitch.                                                                                         |
| P2  | No settings screen, no pause actions, no local telemetry   | `index.html` `#pause` is two sentences                                         | B.11 and B.15.                                                                                                                                   |

## Already solid — do not rebuild

- Fixed step, event bus, seeded RNG, fingerprint, debug panel.
- Ball flight, posts, bar, net, goal line. Placed shots land within 5 cm.
- Shot grades at 120 ms and 250 ms. Contact is 42 ticks after confirm.
- Keeper zones, reach, early versus reactive. Tell rates within 3 points of 95/80/70/60.
- Forty scripted shootout scorelines. Early finish and sudden death.
- Place beat, 2.5 s result, skip after 1 s, camera rail, dive volume, glove nudge, hit-stop freeze, deciding-kick slow motion only.
- Replay hold: `actions.replayHold` blocks the shot model until skip or `juice.replayMinS`.
- Title mode dialog, lesson, coach, full-time card, stadium module.

## Do not reopen

- Do not move contact, `runUpS`, or the ball integrator to "make the replay longer."
- Do not pause `FixedStepper` for the hot-seat card. That made every dive early. Hold the run-up with `coverHold`.
- Do not play the removed `get-up` standing hold. Recovery is the 0.32 s inertia blend (`DIVE_RECOVER_S`).
- Do not add anime.js or a second animation clock.
- Do not multiply crowd scale by the cheer lift.
- A missed daily day still does not wipe the streak (`nextDailyStreak`). That is the ethical charter. Do not "fix" it into a reset.

## File map

| File                                | Responsibility after this plan                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/presentation/players.ts`       | Scrubbed strike. Tell shifts the hips. Recovery blend stays.                             |
| `src/presentation/greybox.ts`       | Passes `strikeS` and kit colours into the foxes.                                         |
| `src/presentation/replay-buffer.ts` | Each sample stores `strikeS`.                                                            |
| `src/presentation/stadium.ts`       | One reused crowd dummy.                                                                  |
| `src/logic/kick-resolver.ts`        | `isSpectacular`. `decisive` comes from the shootout, not a constant inside the resolver. |
| `src/logic/shootout.ts`             | Latches `line.decisive` on `ShotStarted` and exposes `decisiveKick()`.                   |
| `src/logic/daily-seed.ts`           | `dailyShare` emoji line.                                                                 |
| `src/sim/shot-model.ts`             | `coverHold` freezes aim and refuses release.                                             |
| `src/core/shot-actions.ts`          | `coverHold`.                                                                             |
| `src/shell/handoff.ts`              | Hot-seat card copy and the two keeper choices.                                           |
| `src/shell/opponents.ts`            | Personality picker.                                                                      |
| `src/shell/settings-screen.ts`      | Reads and writes `SaveData.settings` and profile kit.                                    |
| `src/shell/feedback-card.ts`        | Practice line after each kick.                                                           |
| `src/platform/telemetry.ts`         | In-memory ring, written only when consent is on.                                         |
| `src/main.ts`                       | Wires the above. Seeds quick matches. Honours `settings.replays`.                        |
| `docs/SLICE_STATUS.md`              | Honest S8–S12 proof, after the tasks land.                                               |

---

### Task 1: Stop allocating a crowd dummy every roar

**Files:**

- Modify: `src/presentation/stadium.ts` (`cheer`)
- Test: `tests/presentation/crowd-lift.test.ts`

**Interfaces:**

- Consumes: `crowdLift(index, amount, time)`
- Produces: `cheer` still writes instance matrices. No new export.

- [ ] **Step 1: Write the failing test**

Add to `tests/presentation/crowd-lift.test.ts`:

```typescript
it('lifts a roaring spectator and leaves a quiet stand on the seat', () => {
  expect(crowdLift(0, 0, 1)).toBe(0);
  expect(crowdLift(3, 1, 0.4)).toBeGreaterThan(0);
  expect(crowdLift(3, 1, 0.4)).toBeLessThanOrEqual(0.22);
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/presentation/crowd-lift.test.ts`
Expected: PASS if the current function already rises. If the quiet case fails, `crowdLift` regressed. Fix that before Step 3.

- [ ] **Step 3: Hoist the dummy**

In `buildStadium`, next to `let cheering = false`, add `const dummy = new Object3D()`. Delete the `const dummy = new Object3D()` inside `cheer`. The loop keeps using `dummy.position`, `dummy.scale`, `dummy.updateMatrix()`, and `setMatrixAt`.

- [ ] **Step 4: Re-run the test**

Run: `npx vitest run tests/presentation/crowd-lift.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/presentation/stadium.ts tests/presentation/crowd-lift.test.ts
git commit -m "Reuse one crowd dummy for the roar."
```

---

### Task 2: Scrub the strike from the sim clock

**Files:**

- Modify: `src/presentation/players.ts` (`followThrough`)
- Modify: `src/presentation/greybox.ts` (`ShotPicture`, `setShot`)
- Modify: `src/main.ts` (both `setShot` calls)
- Test: `tests/presentation/arcade-rig.test.ts`

**Interfaces:**

- Consumes: `shot.view().contactTick`, `simulation.tick`, `SIM_HZ` (60)
- Produces: `ShotPicture.strikeS: number`. `followThrough(seconds: number): void` scrubs the strike clip and does not free-run it.

- [ ] **Step 1: Write the failing test**

Replace the body of `holds the contact pose while the clock is stopped, then follows through` with:

```typescript
it('holds the contact pose until the strike clock moves', () => {
  const player = figure('goal');
  player.stride(1);
  player.update(0);
  player.followThrough(0);
  player.update(0);
  const foot = new Vector3();
  player.footWorld(foot);
  const held = foot.clone();
  player.followThrough(0);
  player.update(1 / 60);
  player.footWorld(foot);
  expect(foot.distanceTo(held)).toBeLessThan(0.001);
  player.followThrough(0.05);
  player.update(0);
  player.footWorld(foot);
  expect(foot.distanceTo(held)).toBeGreaterThan(0.002);
});
```

Update the mistimed-strike test in the same file so both players call `followThrough(0.2)` and then `update(0)` twelve times is no longer how time moves. Set the time directly:

```typescript
placed.followThrough(0.2);
poor.followThrough(0.2);
placed.update(0);
poor.update(0);
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/presentation/arcade-rig.test.ts`
Expected: FAIL because `followThrough` takes no argument, or because `update(1/60)` still moves the foot.

- [ ] **Step 3: Scrub the strike**

In `players.ts`, change the interface and the method:

```typescript
followThrough(seconds: number): void {
  const clipDuration = (21 / 24) - (13 / 24);
  const time = seconds < 0 ? 0 : seconds > clipDuration ? clipDuration : seconds;
  scrubTo('strike', time);
}
```

`scrubTo` already sets `scrub`, and `update` calls `mixer.update(0)` while scrubbing. Do not also call `play('strike')`.

Add `strikeS: number` to `ShotPicture` in `greybox.ts`. In `setShot`:

```typescript
if (picture.visible) {
  shooter.stride(picture.runUp);
} else if (picture.runUp > 0) {
  shooter.followThrough(picture.strikeS);
} else {
  shooter.stride(0);
}
```

In `main.ts`, both `setShot` objects pass `strikeS`. Live:

```typescript
strikeS:
  aim.contactTick === null
    ? 0
    : Math.max(0, (simulation.tick - aim.contactTick) / 60),
```

Replay sample path passes `played.strikeS` once Task 3 exists. Until that task, pass `0` on the replay `setShot` so this task compiles.

- [ ] **Step 4: Run the rig tests**

Run: `npx vitest run tests/presentation/arcade-rig.test.ts`
Expected: PASS, including `strikeContactGap()` still under 0.02.

- [ ] **Step 5: Commit**

```bash
git add src/presentation/players.ts src/presentation/greybox.ts src/main.ts tests/presentation/arcade-rig.test.ts
git commit -m "Scrub the strike from the contact clock."
```

---

### Task 3: Replay the same strike the live kick used

**Files:**

- Modify: `src/presentation/replay-buffer.ts`
- Modify: `src/main.ts` (capture, replay `setShot`, `ReplayRequested`)
- Test: `tests/presentation/replay-buffer.test.ts` (create)

**Interfaces:**

- Consumes: `ShotPicture.strikeS` from Task 2. `SaveData.settings.replays`.
- Produces: `ReplayShot.strikeS` and `ReplaySample.strikeS`. `createReplayBuffer` copies the number. No second camera.

- [ ] **Step 1: Write the failing test**

Create `tests/presentation/replay-buffer.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';

import { emptyBody, type BallView } from '@/core';
import {
  createReplayBuffer,
  type ReplayKeeper,
  type ReplayShot,
} from '@/presentation/replay-buffer';

const shot: ReplayShot = {
  aimX: 1,
  aimY: 1,
  previewX: 1,
  previewY: 1,
  visible: false,
  committed: false,
  runUp: 1,
  power: 0.6,
  curve: 0,
  strikeS: 0.25,
};

const keeper: ReplayKeeper = {
  leftX: 0,
  leftY: 1,
  leftZ: 0,
  rightX: 0,
  rightY: 1,
  rightZ: 0,
  zone: 'low-left',
  progress: 1,
  caught: false,
  tell: null,
  timing: 'reactive',
};

const ball: BallView = {
  state: 'in-flight',
  curve: 0,
  scored: false,
  crossed: false,
  crossingX: 0,
  crossingY: 0,
  arrivalSpeed: 0,
  x: 0,
  y: 0.2,
  z: 4,
  pathCount: 0,
  pathX: () => 0,
  pathY: () => 0,
  pathZ: () => 0,
};

describe('replay buffer', () => {
  it('plays back the strike time it captured', () => {
    const replay = createReplayBuffer(4);
    replay.capture([emptyBody()], ball, shot, keeper);
    replay.start();
    const frame = replay.frame(0);
    expect(frame?.strikeS).toBe(0.25);
    expect(frame?.zone).toBe('low-left');
  });
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/presentation/replay-buffer.test.ts`
Expected: FAIL because `strikeS` is not on `ReplayShot`.

- [ ] **Step 3: Store and honour the strike time**

Add `strikeS: number` to `ReplayShot` and `ReplaySample`. Set it in `blankSample` to `0` and in `writeSample` from `shot.strikeS`.

In `main.ts` capture, set `strikeS` with the same expression as the live `setShot`. On the replay `setShot`, pass `strikeS: played.strikeS`.

Gate the replay on the save:

```typescript
simulation.events.on('ReplayRequested', () => {
  if (!record.settings.replays) {
    shootout.finishReplay();
    return;
  }
  replay.start();
  replayLeft = tuning.juice.replayMinS;
});
```

`finishReplay` on the same tick as the request lets the next sim step end the hold. Headless tests do not load this listener, so they still drain on the tick budget.

- [ ] **Step 4: Run the test and the shootout suite**

Run: `npx vitest run tests/presentation/replay-buffer.test.ts tests/sim/shootout.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/presentation/replay-buffer.ts src/main.ts tests/presentation/replay-buffer.test.ts
git commit -m "Play the replay on the captured strike time."
```

---

### Task 4: Mark spectacular kicks and deciding kicks honestly

**Files:**

- Modify: `src/logic/kick-resolver.ts`
- Modify: `src/logic/shootout.ts` (`decisiveKick`, latched on `ShotStarted`)
- Test: `tests/logic/kick-resolver.test.ts` (create)

**Interfaces:**

- Consumes: `classifyKick` stays the outcome authority. `line.decisive` on the shootout is the kick about to be taken.
- Produces:

```typescript
export function isSpectacular(
  outcome: ShotResult['outcome'],
  crossingX: number,
  crossingY: number,
  keeperTiming: ShotResult['keeperTiming'],
): boolean

export interface DecisiveSource {
  current(): boolean;
}

decisiveKick(): boolean // on Shootout
```

A goal with `|crossingX| > 2.2` or `crossingY > 1.7` is spectacular. A `post` is spectacular. A `save` with `keeperTiming === 'reactive'` is spectacular. Anything else is not.

`createKickResolver(source?: DecisiveSource)` reads `source.current()` when it builds the result. A missing source returns false, so existing resolver tests stay stable. `assembleSlice` creates the shootout before it registers the resolver and passes `{ current: () => shootout.decisiveKick() }`. The shootout latches `line.decisive` when it hears `ShotStarted`, because that is the kick in flight. The resolver is order 7 and runs before the shootout's order-8 update, so the latch must already be set. Do not read `view().decisive` at resolve time: by then it can describe the next kick.

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from 'vitest';
import { isSpectacular } from '@/logic/kick-resolver';

describe('spectacular kicks', () => {
  it('marks a top corner, a post, and a reactive save', () => {
    expect(isSpectacular('goal', 2.4, 0.4, null)).toBe(true);
    expect(isSpectacular('goal', 0.2, 1.8, null)).toBe(true);
    expect(isSpectacular('goal', 0.2, 1.2, null)).toBe(false);
    expect(isSpectacular('post', 0, 0, null)).toBe(true);
    expect(isSpectacular('save', 0, 0, 'reactive')).toBe(true);
    expect(isSpectacular('save', 0, 0, 'early')).toBe(false);
    expect(isSpectacular('miss', 3, 2, null)).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/logic/kick-resolver.test.ts`
Expected: FAIL, `isSpectacular` is not exported.

- [ ] **Step 3: Implement the flag and the latch**

```typescript
export function isSpectacular(
  outcome: ShotResult['outcome'],
  crossingX: number,
  crossingY: number,
  keeperTiming: ShotResult['keeperTiming'],
): boolean {
  if (outcome === 'goal' && (Math.abs(crossingX) > 2.2 || crossingY > 1.7)) {
    return true;
  }
  if (outcome === 'post') {
    return true;
  }
  if (outcome === 'save' && keeperTiming === 'reactive') {
    return true;
  }
  return false;
}
```

Use it in the resolver where `spectacular` is set. `Math.abs` is allowed in `logic` (the restricted properties are random, sin, cos, sqrt, atan2).

Add `decisiveKick(): boolean` on `Shootout`. Latch `kickWasDecisive = line.decisive` in the `ShotStarted` listener registered beside the existing `KickResolved` listener. The resolver reads that latch through `DecisiveSource`. Register the resolver after `createShootout` in `assembleSlice`.

- [ ] **Step 4: Run resolver and shootout tests**

Run: `npx vitest run tests/logic/kick-resolver.test.ts tests/sim/shootout.test.ts tests/logic/shootout-rules.test.ts`
Expected: PASS. The five-turn test may take longer because more kicks replay. It already drains `settling`.

- [ ] **Step 5: Commit**

```bash
git add src/logic/kick-resolver.ts src/logic/shootout.ts src/sim/assemble.ts tests/logic/kick-resolver.test.ts
git commit -m "Flag the kicks that deserve a replay."
```

---

### Task 5: Let the tell and the kit read from the camera

**Files:**

- Modify: `src/presentation/players.ts` (`tell`, idle branch of `update`)
- Modify: `src/presentation/greybox.ts` (pass shirt strings through)
- Test: `tests/presentation/arcade-rig.test.ts`

**Interfaces:**

- Consumes: `createMatchPlayer` options `shirt` (already on the options object, currently ignored for the shooter).
- Produces: while the keeper clip is `idle` and `tellSide` is `'left'` or `'right'`, `mixamorigHips.position.x` differs from the untold pose by at least 1.5 bone units (centimetres under the file scale) and at most 4. The dive path does not apply this shift.

- [ ] **Step 1: Write the failing test**

```typescript
it('shifts the keeper hips toward a tell and keeps them in the centimetre range', () => {
  const keeper = figure('field');
  keeper.update(0);
  const hips = keeper.group.getObjectByName('mixamorigHips');
  if (!hips) {
    throw new Error('Fox captain is missing its hips');
  }
  const home = hips.position.x;
  keeper.tell('left');
  keeper.update(0);
  expect(hips.position.x).toBeGreaterThan(home + 1.5);
  expect(Math.abs(hips.position.x - home)).toBeLessThan(4);
  keeper.dive('low-left', 1, false);
  keeper.update(0);
  const diving = hips.position.x;
  keeper.tell('right');
  keeper.update(0);
  expect(hips.position.x).toBeCloseTo(diving, 3);
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/presentation/arcade-rig.test.ts -t "shifts the keeper"`
Expected: FAIL. The hips do not move.

- [ ] **Step 3: Shift the hips only while idle**

Inside the keeper idle branch of `update`, after the arm wave:

```typescript
if (options.role === 'keeper' && clip === 'idle' && tellSide && tellSide !== 'centre') {
  const hips = model.getObjectByName('mixamorigHips');
  if (hips) {
    hips.position.x += tellSide === 'left' ? 2.4 : -2.4;
  }
}
```

The mixer writes the hip position first, so this does not accumulate. Do not add this on a dive or a strike.

`createMatchScene` already passes `shirt`. Thread `record.profile.kitPrimary` and `kitSecondary` from `main` by adding an argument:

```typescript
createMatchScene(tuning, shadows, {
  shooter: record.profile.kitPrimary,
  keeper: record.profile.kitSecondary,
});
```

Pass the shooter shirt into `createMatchPlayer` instead of the literal `'#d23a2e'`, and the keeper shirt instead of `'#f2c14e'`. `dressFox` takes the shirt string. For the shooter, when the material is a `MeshPhysicalMaterial` and the string matches `/^#[0-9a-fA-F]{6}$/`, set `material.color` to that hex. Keep the keeper's green-shift map from `tintKeeper`. A string that fails the pattern leaves the material colour alone.

- [ ] **Step 4: Run the rig tests**

Run: `npx vitest run tests/presentation/arcade-rig.test.ts`
Expected: PASS. Head and hip bounds tests still pass.

- [ ] **Step 5: Commit**

```bash
git add src/presentation/players.ts src/presentation/greybox.ts src/main.ts tests/presentation/arcade-rig.test.ts
git commit -m "Shift the keeper's weight on a tell and wear the saved kit."
```

---

### Task 6: Hot-seat commit, hand-off, then the keeper

**Files:**

- Modify: `src/core/shot-actions.ts`
- Modify: `src/sim/shot-model.ts`
- Create: `src/shell/handoff.ts`
- Modify: `src/shell/index.ts`
- Modify: `index.html`
- Modify: `src/shell/shell.css`
- Modify: `src/main.ts`
- Test: `tests/sim/shot-model.test.ts`
- Test: `tests/shell/handoff.test.ts` (create)

**Interfaces:**

- Consumes: `ShotActions.release`, `ShotActions.powerHeld`, `shot.view().phase`
- Produces:

```typescript
coverHold: boolean; // on ShotActions, default false
```

While `coverHold` is true, `shot-model` `aim()` returns immediately after clearing `actions.release`. Aim, power, and curve stay at the values from the tick before. The run-up does not start.

```typescript
export type HandoffChoice = 'early' | 'react';

export function handoffCopy(step: 'hide' | 'keeper'): string;
```

`hide` returns `Keeper, look away. The kick is locked.`
`keeper` returns `Dive now, or wait for the run-up.`

- [ ] **Step 1: Write the failing tests**

In `tests/sim/shot-model.test.ts`, add:

```typescript
it('holds a locked kick still until the hand-off ends', () => {
  const { simulation, shot, actions } = kick(3);
  actions.aimX = 1.4;
  actions.aimY = 1.1;
  actions.powerHeld = true;
  for (let tick = 0; tick < 20; tick += 1) {
    simulation.step();
  }
  actions.powerHeld = false;
  actions.coverHold = true;
  actions.release = true;
  simulation.step();
  expect(shot.view().phase).toBe('aiming');
  expect(shot.view().aimX).toBeCloseTo(1.4, 3);
  actions.aimX = -2;
  actions.release = true;
  simulation.step();
  expect(shot.view().aimX).toBeCloseTo(1.4, 3);
  expect(shot.view().phase).toBe('aiming');
  actions.coverHold = false;
  actions.release = true;
  simulation.step();
  expect(shot.view().phase).toBe('run-up');
  expect(shot.view().aimX).toBeCloseTo(1.4, 3);
});
```

Create `tests/shell/handoff.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';
import { handoffCopy } from '@/shell';

describe('hot-seat hand-off', () => {
  it('hides the kick, then offers an early dive or a wait', () => {
    expect(handoffCopy('hide')).toBe('Keeper, look away. The kick is locked.');
    expect(handoffCopy('keeper')).toBe('Dive now, or wait for the run-up.');
  });
});
```

- [ ] **Step 2: Run the tests**

Run: `npx vitest run tests/sim/shot-model.test.ts tests/shell/handoff.test.ts`
Expected: FAIL. `coverHold` is missing. `handoffCopy` is missing.

- [ ] **Step 3: Hold the kick, then show the card**

Add `coverHold: boolean` to `ShotActions` and `createShotActions` (`false`). Also set it `false` in `assemble.ts` `prepare`, next to `replayHold`.

At the top of `shot-model` `aim()`:

```typescript
if (actions.coverHold) {
  return;
}
```

`update` already clears `actions.release` after reading it. Read it first, then if `coverHold`, return before the switch so the release is consumed and the phase does not change. Put the check in `update` before the switch, after `actions.release = false`, and pass the saved release only when `coverHold` is false:

```typescript
const release = actions.release;
actions.release = false;
if (actions.coverHold) {
  return;
}
```

Create `src/shell/handoff.ts` with `handoffCopy` and export it from `src/shell/index.ts`.

Add to `index.html` inside `#shell`, after `#keeper-card`:

```html
<section id="handoff" hidden>
  <h2 id="handoff-title"></h2>
  <p id="handoff-copy"></p>
  <button id="handoff-ready" type="button">Keeper is ready</button>
  <button id="handoff-early" type="button">Dive now</button>
  <button id="handoff-wait" type="button">Wait for the run-up</button>
</section>
```

In `main.ts`, only when `hotSeat`:

- Before `simulation.step()`, if `actions.release` is about to be consumed and `shot.view().phase === 'aiming'` and the match is live, set `actions.coverHold = true` and `actions.release = false`, and show `#handoff` on the `hide` step (`handoff-ready` visible, the two dive buttons hidden, meters and reticle already hidden because `showAim` becomes false while `coverHold` is true).
- `showAim` for hot-seat becomes `board.live && aim.phase === 'aiming' && !actions.coverHold && !replay.playing()`.
- `handoff-ready` moves the card to the `keeper` step: hide that button, show the other two.
- `handoff-early` shows the existing dive pad. The first `keeper.commit` also sets `actions.coverHold = false` and `actions.release = true`, then hides `#handoff`. That commit happens before `confirmTick`, so the dive is early. That is the point of the button.
- `handoff-wait` sets `coverHold` false and `release` true without a commit. The run-up starts. The dive pad is live during the run-up, which is the existing reactive window (`earlyDiveThresholdS` 0.3).
- Do not set `stepper.setPaused` anywhere in this path.

Coach: while `coverHold` and the card is on `hide`, the coach line is `handoffCopy('hide')`. On `keeper`, it is `handoffCopy('keeper')`.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/sim/shot-model.test.ts tests/shell/handoff.test.ts tests/sim/shootout.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/core/shot-actions.ts src/sim/shot-model.ts src/sim/assemble.ts src/shell/handoff.ts src/shell/index.ts index.html src/shell/shell.css src/main.ts tests/sim/shot-model.test.ts tests/shell/handoff.test.ts
git commit -m "Lock the hot-seat kick before the keeper looks."
```

---

### Task 7: Pick an opponent, and let practice face that keeper

**Files:**

- Create: `src/shell/opponents.ts`
- Modify: `src/shell/index.ts`
- Modify: `index.html` (dialog `#opponents`)
- Modify: `src/main.ts`
- Test: `tests/shell/opponents.test.ts` (create)

**Interfaces:**

- Consumes: `PERSONALITY_IDS` and each profile's `name` from `src/data/personalities.ts`
- Produces:

```typescript
export function opponentChoices(): readonly { id: PersonalityId; name: string }[];

export function chooseOpponent(dialog: HTMLDialogElement): Promise<PersonalityId>;
```

`chooseOpponent` resolves `dialog.returnValue` when it is a personality id, otherwise `'rookie'`.

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from 'vitest';
import { opponentChoices } from '@/shell';

describe('opponent picker', () => {
  it('lists the five personalities by their display names', () => {
    const names = opponentChoices().map((choice) => choice.name);
    expect(names).toEqual(['The Cannon', 'The Artist', 'Ice Cold', 'The Gambler', 'The Rookie']);
  });
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/shell/opponents.test.ts`
Expected: FAIL

- [ ] **Step 3: Wire the picker and the keeper**

`opponentChoices` maps `PERSONALITY_IDS` through the profile table. `chooseOpponent` mirrors `chooseMode`: `showModal`, resolve on `close`.

Add `<dialog id="opponents">` with one submit button per id. `main` shows it after the mode dialog when the mode is `quick-cpu` or `practice`. Daily and hot-seat skip it.

Seed:

```typescript
const quickSeed = new Uint32Array(1);
crypto.getRandomValues(quickSeed);
const seed = playMode === 'daily' ? dailySeed(today) : quickSeed[0] || 1;
const simulation = new Simulation(seed);
```

`crypto.getRandomValues` stays in `main.ts`. Do not put it in `sim`.

Keeper assignment:

```typescript
if (hotSeat || watching) {
  if (hotSeat) {
    cpu.pinIdle(true);
  }
} else {
  cpu.assign({
    role: 'keep',
    personality: playMode === 'daily' ? dailyPersonality(today) : chosen,
    difficulty: 'normal',
  });
}
if (practice) {
  shootout.setPractice(true);
}
```

Remove `pinIdle` from the practice branch. A repeat daily still calls `setPractice(true)` and still assigns `dailyPersonality(today)`. The score stays 0 because `setPractice` skips `applyKick`. The keeper dives.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/shell/opponents.test.ts tests/sim/cpu-brain.test.ts tests/sim/shootout.test.ts`
Expected: PASS. `pinIdle` unit test still passes. The practice shootout test still expects score 0.

- [ ] **Step 5: Commit**

```bash
git add src/shell/opponents.ts src/shell/index.ts index.html src/main.ts tests/shell/opponents.test.ts
git commit -m "Let quick and practice face a chosen keeper."
```

---

### Task 8: Record the match and share the daily

**Files:**

- Modify: `src/logic/daily-seed.ts`
- Modify: `src/shell/result-screen.ts`
- Modify: `src/main.ts`
- Test: `tests/logic/daily-seed.test.ts`
- Test: `tests/shell/publish-hud.test.ts`

**Interfaces:**

- Consumes: `KickMark[]` (`'goal' | 'miss' | ...` — use the union `playMarks` already uses)
- Produces:

```typescript
export function dailyShare(marks: readonly KickMark[]): string;
```

`KickMark` is `'goal' | 'miss'` from `shootout-rules.ts`. A goal is `⚽`. A miss is `❌`. Empty marks return `''`. Posts and saves are already stored as misses by `applyKick`.

`bindResult` gains an optional third argument `share: (() => void) | null`. When non-null, the result card shows a button labelled `Copy today's kicks`.

- [ ] **Step 1: Write the failing test**

In `tests/logic/daily-seed.test.ts`:

```typescript
it('draws a daily line the player can paste', () => {
  expect(dailyShare(['goal', 'miss', 'goal', 'miss', 'miss'])).toBe('⚽❌⚽❌❌');
  expect(dailyShare([])).toBe('');
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/logic/daily-seed.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the line, the stats, and the button**

Implement `dailyShare` with a switch on the mark and a `never` default.

On `KickResolved` in `main`, when the shootout is engaged and not practice and not watching:

```typescript
record.stats.kicks += 1;
if (event.result.outcome === 'goal' && shootout.view().humanShoots) {
  record.stats.goals += 1;
}
if (event.result.outcome === 'save' && !shootout.view().humanShoots) {
  record.stats.saves += 1;
}
if (shot.view().timingGrade === 'perfect' && shootout.view().humanShoots) {
  record.stats.perfectStrikes += 1;
}
```

The listener runs at flush, before the shootout applies the kick on the next tick, so `humanShoots` is still the side that just kicked.

On `ShootoutDecided`:

```typescript
const key = `${personality}:${difficulty}`;
const prior = record.records[key] ?? { bestGoals: 0, wins: 0 };
record.records[key] = {
  bestGoals: Math.max(prior.bestGoals, event.scoreA),
  wins: prior.wins + (event.winner === 'A' ? 1 : 0),
};
saveStore.save(record);
```

`personality` is `dailyPersonality(today)` or the chosen id. `difficulty` is `'normal'`.

Result card: when `playMode === 'daily'` and the match is not a repeat, pass a share callback that writes `dailyShare(shootout.view().marksA)` with `navigator.clipboard.writeText`. If clipboard rejects, set the button text to the share string so it can be selected.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/logic/daily-seed.test.ts tests/shell/publish-hud.test.ts tests/platform/save-store.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/logic/daily-seed.ts src/shell/result-screen.ts src/main.ts tests/logic/daily-seed.test.ts
git commit -m "Save the result and share the daily kicks."
```

---

### Task 9: Settings, pause, and the accessibility flags that already exist

**Files:**

- Create: `src/shell/settings-screen.ts`
- Modify: `src/shell/index.ts`
- Modify: `index.html`
- Modify: `src/shell/shell.css`
- Modify: `src/presentation/stingers.ts`
- Modify: `src/main.ts`
- Test: `tests/shell/settings-screen.test.ts` (create)

**Interfaces:**

- Consumes: `SaveData` from `src/data/save.ts`
- Produces:

```typescript
export function settingsSummary(settings: SaveData['settings']): string;

export function bindSettings(
  dialog: HTMLDialogElement,
  record: SaveData,
  onSave: (next: SaveData) => void,
): { open(): void };
```

`settingsSummary` returns `Replays on` or `Replays off`, then a middle dot, then the colourblind value (`off`, `protan`, `deutan`, or `tritan`).

`Stingers` gains `setVolumes(master: number, sfx: number, crowd: number): void`. Gains are `master * bus`, clamped 0 to 1.

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from 'vitest';
import { createDefaultSave } from '@/data';
import { settingsSummary } from '@/shell';

describe('settings summary', () => {
  it('names replays and the colour palette', () => {
    const save = createDefaultSave();
    expect(settingsSummary(save.settings)).toBe('Replays on · off');
    save.settings.replays = false;
    save.settings.colourblind = 'deutan';
    expect(settingsSummary(save.settings)).toBe('Replays off · deutan');
  });
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/shell/settings-screen.test.ts`
Expected: FAIL

- [ ] **Step 3: Build the dialog and apply the flags**

`bindSettings` reads the dialog's form fields: range inputs for the six volumes, select for quality and colourblind, checkboxes for reduced motion, replays, assist arrows, timing assist, and left-handed, a range for text scale 1 to 1.5. Submit writes a new `SaveData` through `onSave` and closes the dialog. Esc cancels without writing.

`index.html`: `<dialog id="settings">` with that form, and on `#pause` add buttons `Resume`, `Settings`, `Rematch`. Resume clears the pause flag. Settings calls `bindSettings.open`. Rematch calls the existing `again`.

`main` applies the save:

- `setVolumes(record.settings.volumes.master, record.settings.volumes.sfx, record.settings.volumes.crowd)` after every save and at boot after `unlock`.
- `document.documentElement.dataset.palette = record.settings.colourblind` when not `off`; remove the attribute when `off`.
- CSS in `shell.css`:

```css
:root[data-palette='protan'] {
  --mark: #0072b2;
  --gold: #e69f00;
}
:root[data-palette='deutan'] {
  --mark: #0072b2;
  --gold: #f0e442;
}
:root[data-palette='tritan'] {
  --mark: #d55e00;
  --gold: #009e73;
}
```

`:root` already paints gold as `#f2c14e` and a miss as `#d23a2e`. Set `--gold: #f2c14e` and `--mark: #d23a2e` on `:root`. Point `.power-fill`, `.timing-perfect`, `.curve-dot`, and `.dot[data-mark='goal']` at `var(--gold)`. Point `.dot[data-mark='miss']` border at `var(--mark)`. The palette overrides replace only those two variables. Do not invent a third palette.

- `document.documentElement.style.fontSize` is not set. Set `--text-scale` to `String(record.settings.textScale)` and in CSS `body { font-size: calc(16px * var(--text-scale, 1)); }`.
- Timing assist: when `record.settings.timingAssist` is true, the meter highlight uses `tuning.assist.perfectWindowMs` and `tuning.assist.goodWindowMs` for the band widths only. The sim grade still uses `tuning.shot.perfectWindowMs`. The assist makes the band easier to see; it does not change the kick. Pass the band widths into `meter.render` from `main`.
- Assist arrows: when `record.settings.assistArrows` and the keeper tell is non-null, the coach line gains a suffix ` Tell: left.` (or centre or right). When the setting is off, the coach line is unchanged.
- Left-handed: add class `pad-left` on `#dive-pad` when the flag is set. CSS mirrors the pad with `scaleX(-1)` on the grid and unmirrors the labels with `scaleX(-1)` on the buttons. The zone each button commits does not change.
- Reduced motion: `const reducedMotion = record.settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches`.

`setVolumes` stores the three numbers and multiplies the crowd gain and each one-shot gain. One-shots already pick a gain argument; multiply by `master * sfx` at the point they connect. Crowd uses `master * crowd`.

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/shell/settings-screen.test.ts tests/shell/publish-hud.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/shell/settings-screen.ts src/shell/index.ts src/shell/shell.css index.html src/presentation/stingers.ts src/main.ts tests/shell/settings-screen.test.ts
git commit -m "Apply the saved volumes, palette, and pause actions."
```

---

### Task 10: Show the practice kick back to the player

**Files:**

- Create: `src/shell/feedback-card.ts`
- Modify: `src/shell/index.ts`
- Modify: `index.html`
- Modify: `src/main.ts`
- Test: `tests/shell/feedback-card.test.ts` (create)

**Interfaces:**

- Consumes: timing grade, power, curve, outcome. All already on the shot view and `KickResolved`.
- Produces:

```typescript
export function feedbackCopy(input: {
  grade: 'perfect' | 'good' | 'poor' | null;
  power: number;
  curve: number;
  outcome: 'goal' | 'save' | 'post' | 'miss';
}): string;
```

Format: `Good · power 62 · curve left · goal`. Power is `Math.round(power * 100)`. Curve words: `left` if curve < -0.15, `right` if curve > 0.15, otherwise `straight`. A null grade reads `No grade`.

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from 'vitest';
import { feedbackCopy } from '@/shell';

describe('practice feedback', () => {
  it('names the grade, the power, the bend, and the result', () => {
    expect(
      feedbackCopy({
        grade: 'good',
        power: 0.62,
        curve: -0.4,
        outcome: 'goal',
      }),
    ).toBe('Good · power 62 · curve left · goal');
    expect(
      feedbackCopy({
        grade: null,
        power: 0,
        curve: 0,
        outcome: 'miss',
      }),
    ).toBe('No grade · power 0 · curve straight · miss');
  });
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/shell/feedback-card.test.ts`
Expected: FAIL

- [ ] **Step 3: Show the card only in practice**

Implement `feedbackCopy` with switches and `never` defaults. Add `<p id="feedback" hidden></p>` under the coach. On `KickResolved`, when `practice` is true, set the text and unhide it. Hide it when `shot.view().phase` returns to `aiming` after the replay or the result beat. Do not show it in quick, daily, or hot-seat.

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/shell/feedback-card.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/shell/feedback-card.ts src/shell/index.ts index.html src/main.ts tests/shell/feedback-card.test.ts
git commit -m "Tell practice what the kick did."
```

---

### Task 11: Log the gate events locally, and correct the slice status

**Files:**

- Create: `src/platform/telemetry.ts`
- Modify: `src/platform/index.ts`
- Modify: `src/main.ts`
- Modify: `docs/SLICE_STATUS.md`
- Test: `tests/platform/telemetry.test.ts` (create)

**Interfaces:**

- Consumes: `SaveData.consent.telemetry`
- Produces:

```typescript
export interface TelemetryEvent {
  name: 'session-start' | 'kick' | 'rematch' | 'decided';
  tick: number;
}

export function createTelemetryLog(limit: number): {
  record(event: TelemetryEvent, enabled: boolean): void;
  entries(): readonly TelemetryEvent[];
};
```

`record` drops the event when `enabled` is false. The ring keeps at most `limit` events. `entries()` is oldest first.

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from 'vitest';
import { createTelemetryLog } from '@/platform';

describe('telemetry log', () => {
  it('stores nothing until consent, then keeps the newest events', () => {
    const log = createTelemetryLog(2);
    log.record({ name: 'session-start', tick: 0 }, false);
    expect(log.entries()).toEqual([]);
    log.record({ name: 'kick', tick: 1 }, true);
    log.record({ name: 'kick', tick: 2 }, true);
    log.record({ name: 'decided', tick: 3 }, true);
    expect(log.entries().map((event) => event.tick)).toEqual([2, 3]);
  });
});
```

- [ ] **Step 2: Run the test**

Run: `npx vitest run tests/platform/telemetry.test.ts`
Expected: FAIL

- [ ] **Step 3: Record consent-gated events and rewrite the status table**

Implement the ring with a fixed array. No network call. `main` records `session-start` at boot, `kick` on `KickResolved`, `rematch` inside `again`, and `decided` on `ShootoutDecided`, each with `enabled: record.consent.telemetry`.

Replace the S8–S12 rows in `docs/SLICE_STATUS.md` only after the tests in this plan exist. Each row names the proof file:

| Step | State                                                                            | Proof                                                     |
| ---- | -------------------------------------------------------------------------------- | --------------------------------------------------------- |
| S8   | In the tree                                                                      | `tests/logic/shootout-rules.test.ts` forty scorelines     |
| S9   | In the tree                                                                      | hit-stop, replay buffer test, shootout replay tests       |
| S10  | In the tree                                                                      | settings summary, feedback copy, HUD tests                |
| S11  | In the tree                                                                      | daily seed, daily share, opponent choices, save migration |
| S12  | Code in the tree; device-matrix fps and the 30-session playtest are still manual | quality tier tests, telemetry log, colourblind attribute  |

Leave B.15's playtest rows as not measured. Do not mark the gate open.

- [ ] **Step 4: Run the full suite**

Run: `npx vitest run && npx tsc --noEmit && npx eslint src tests`
Expected: PASS. Fix new lint before the commit. Do not weaken a layer ban to get there.

- [ ] **Step 5: Commit**

```bash
git add src/platform/telemetry.ts src/platform/index.ts src/main.ts tests/platform/telemetry.test.ts docs/SLICE_STATUS.md
git commit -m "Log consented gate events and correct the slice status."
```

---

## Spec coverage

| Spec                                                         | Task                                                                              |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| B.7 replay state, decisive or spectacular                    | Tasks 3 and 4. The hold itself already exists.                                    |
| B.8 juice timeline                                           | Already in the tree. Task 2 keeps the contact frame on that timeline.             |
| B.9 replay identical to live, shoulder camera                | Task 3. Broadcast cameras are explicitly out.                                     |
| B.10 audio buses and saved volumes                           | Task 9. Sounds stay synthesised.                                                  |
| B.11 HUD, settings, pause, hot-seat privacy                  | Tasks 6 and 9. Meters, scoreboard, and the 3-second clock already exist.          |
| B.12 daily share, practice against a personality, local save | Tasks 7, 8, and 10.                                                               |
| B.13 save fields that were unused                            | Tasks 5, 8, and 9.                                                                |
| B.14 S8–S12                                                  | Tasks 1–11. S1–S7.5 stay as they are.                                             |
| B.15 playtest numbers                                        | Not code. Task 11 records the events a later playtest needs. The gate stays shut. |
| Part C                                                       | Not in this plan.                                                                 |

## Self-review

- Contact tick, ball flight, and the conversion sweep are not edited.
- `coverHold` does not pause the stepper.
- `decisiveKick` is latched on `ShotStarted`, so the resolver (order 7) and the shootout (order 8) agree about the kick in flight.
- Practice still does not score. The keeper dives because `pinIdle` is limited to hot-seat.
- `get-up` is not reintroduced.
- No step says "add appropriate handling" or "similar to Task N".
