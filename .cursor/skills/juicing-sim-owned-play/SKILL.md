---
name: juicing-sim-owned-play
description: Use when hit-stop, slow motion, shake, replay, or a new shot or keeper controller is added to a sim-owned Three.js game and the picture starts deciding the result.
---

# Juicing sim-owned play

## Overview

Juice is timing and camera. The tick still decides the ball, the save, and the score. A second launcher is a second game.

## When to use

- A strike feels late, weightless, or cut off
- Hit-stop, slow motion, shake, or replay is being added
- A controller snippet launches its own ball and keeper collision
- Gamepad and keyboard disagree, or reduced motion still shakes

Skip this when the task is a mesh, a texture, or a clip pose. Those are dressing-gltf-heroes and smoothing-skinned-motion.

## Recipe

1. **One launch.** Charge is `power`. Horizontal aim is `curve`. Vertical aim is the point on the goal. Finesse is curve. A chip does not get a new integrator. `initiateStrike` may only call the shot actions the sim already reads.
2. **Hold time without shrinking the step.** Hit-stop is `holdTicks` (60 ms → 4 ticks, 90 ms perfect → 5). `presentationScale` never changes how many ticks run. Slow motion is `setPlaybackScale` (0.35, or 0.7 past 0.85 progress when reduced motion is on).
3. **Keep the keeper on the sim.** A dive zone and the glove result already exist. The picture plays `dive-${zone}` to `fullStretch` (0.45 s). It does not parry with a fresh velocity.
4. **Same verbs for every device.** Keyboard, pointer, and gamepad call the same aim, hold, release, and dive commit. The human keeper commit is that dive action with timing 0.
5. **Replay the picture, not a new angle.** Store bodies plus the shot and keeper view. Re-apply them before `present()`. Stay on the shoulder camera. Any key or pointer skips. Minimum hold is `juice.replayMinS`.
6. **Shake is presentation.** 0.15 s, skipped when reduced motion is on. It never enters the fingerprint.

## Quick reference

| Want              | Use                                        | Don't                                  |
| ----------------- | ------------------------------------------ | -------------------------------------- |
| Freeze on contact | `holdTicks`                                | Smaller `dt`                           |
| Slow the flight   | `setPlaybackScale`                         | `presentationScale`                    |
| Curl              | Existing curve                             | A spin vector into a private ball      |
| Save              | Keeper view + clip                         | `ball.deflect` outside the sim         |
| Feel              | Anticipation, contact pose, follow-through | A second `requestAnimationFrame` clock |

## Common mistakes

- Pasting a `SoccerBallPhysics` or `PenaltyShootoutController` that owns velocity. The fixed step already integrates the ball.
- Reading `performance.now` or `Math.random` inside `src/sim` or `src/logic`. Presentation may use `Math`.
- Importing `sim` from `presentation`. The picture reads views passed in from `main.ts`.
- Slowing the tick so the keeper "has time to react." That changes outcomes and the 78.8% sweep.

## Red flags

- Two places that call a ball launch
- `presentationScale` used as slow motion
- A keeper hitbox that writes a result the kick resolver did not
- Juice that still runs at full strength under `prefers-reduced-motion`
