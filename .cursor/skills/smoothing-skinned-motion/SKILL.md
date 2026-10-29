---
name: smoothing-skinned-motion
description: Use when a Three.js skinned character steps, pops, holds a T-pose, slides off its mark, or a kick or dive pose misses the gameplay marker.
---

# Smoothing skinned motion

## Overview

Fluid motion is one clock. The simulation names contact and full stretch. The mixer shows that moment. The body stays planted.

## When to use

- Limbs hitch, a T-pose flashes, or a run walks off the ball
- The foot or glove misses contact
- A dive aimed on the shooter faces the wrong way on the keeper

Skip this for ball flight, scoring, or the conversion rate.

## Recipe

1. **Scrub, don't free-run, while the sim owns the phase.** Map progress to clip time. Hard-cut a scrubbed clip. Crossfade 0.1–0.16 s only when the phase changes (idle, strike, cheer).
2. **Put the gameplay pose on the marker.** Strike contact is `CLIP_MARKERS.strikeContact` (0.7 s, tick 42). Full dive stretch is 0.45 s. The last key of a retimed run-up is that contact pose. The follow-through starts on the same source frame.
3. **Keep the clip in place.** Lock hip X and Z to the standing local position. Keep Y as standing Y plus the clip's own bounce. Leave translation off every other bone unless that bone actually moves in the file.
4. **Aim along the bone axis the file uses.** Mixamo children sit on local +Y. `setFromUnitVectors((0, 1, 0), directionInParent)` is the aim. A −Y aim twists this rig.
5. **Move the hips in metres, then convert.** `getWorldPosition`, add the metre offset, `parent.worldToLocal`. Bone `position` on this fox is centimetres under a 0.01 scale. Adding metres to that vector launches the body.
6. **Sample aim without the shooter's yaw.** A dive solved under `rotation.y = π` aims the wrong way for the keeper. Same scale as the player, yaw 0, then play the clip under either facing.
7. **Show the standing pose before the first `mixer.update`.** The file's bind pose is a T. Idle is kick frame 0. Apply it, then update.
8. **Write the clip pose before adding a lean.** `mixer.update(0)` does not rewrite a bone whose keys did not change. Multiplying the chest again each frame turns that lean into a full spin. Dirty the mixer bindings, then apply the lean once.

## Quick reference

| Symptom             | Fix                                                          |
| ------------------- | ------------------------------------------------------------ |
| Pop at contact      | Follow-through starts on the run-up's last source frame      |
| Slide off the spot  | Hip XZ locked; only Y bounces                                |
| Hands miss the zone | World-space hip slide, then two-bone +Y aim                  |
| Hitch               | Slice the source keys; don't replace them with a 2-key swing |
| T-pose frame        | Idle pose applied before the first mixer update              |

## Common mistakes

- Playing `Running` or `Jump_Run` with root translation. The sim already placed the feet.
- Letting `mixer.update(dt)` advance a clip the sim is scrubbing.
- Building one dive clip on the shooter and reusing it on the keeper.
- Replacing source keys with a 2-key swing. Slice the file, or sample at least every 0.08 s.

## Red flags

- A second animation clock beside the tick
- `bone.position.x += worldDelta`
- Aim vector `(0, -1, 0)` on `mixamorig*`
- Dive keys recorded while the visual yaw is π
- A chest or hip multiply that runs every frame on a scrubbed clip
