# Architecture

Striker Rush is a browser penalty shootout. The simulation never reads the renderer, and the renderer never writes the simulation. That split is what makes replays, the Daily Penalty, and headless tests possible.

## Layers

| Folder             | Layer                                                   | May import                                 | Must not                               |
| ------------------ | ------------------------------------------------------- | ------------------------------------------ | -------------------------------------- |
| `src/core`         | Kernel                                                  | nothing in the game                        | wall clock, `Math.random`, engine trig |
| `src/data`         | Tuning and save records                                 | `core`                                     | simulation, presentation               |
| `src/platform`     | Input devices, storage, GPU detection, the display loop | `core`, `data`                             | rules, meshes                          |
| `src/sim`          | Ball, keeper, shot, CPU                                 | `core`, `data`                             | renderer, DOM, wall clock              |
| `src/logic`        | Shootout rules                                          | `core`, `data`, `sim`                      | pixels, audio                          |
| `src/presentation` | Renderer, camera, interpolation, audio, HUD             | `core`, `data`                             | mutating the store                     |
| `src/shell`        | Screens                                                 | `core`, `data`, `presentation`, `platform` | the entity store                       |
| `src/tools`        | Debug panel                                             | the layers it inspects                     | player builds                          |
| `src/main.ts`      | Composition root                                        | every layer                                | gameplay rules of its own              |

ESLint enforces the bans. `src/main.ts` is the only place that wires a layer to the one above it.

## Seams

The live ball is one record on the tick. Flight, collision, and the kick resolver read and write that record. They do not hold each other's systems. A launch is queued only by order 2 and consumed by order 5. The shot model is that order-2 system: it reads `ShotActions` and, one run-up after confirmation, queues the strike. The keeper is order 4. It reads the shot's contact tick and writes glove poses onto a keeper record. Order 6 sweeps those gloves. It does not hold the flight system. The picture reads `ballView()`, the shot `view()`, and the keeper `view()`, which have no setters. `KickResolved` is the result the shootout will subscribe to. The player build seals only when orders 5, 6, and 7 are each present once.

## Tick

The match simulates at 60 ticks per second. `FixedStepper` turns a frame delta into at most five ticks and drops the rest, so a stalled tab cannot fast-forward the shootout. A hidden tab pauses the loop and throws away the gap.

Hit-stop holds a fixed number of ticks. Slow motion in the juice director will scale presentation time only. The debug panel's slow-motion slider is the one control that stretches the accumulator, and it exists only in development.

At the end of every tick the store quantises positions to millimetres and rotations to micro-units. Sine, cosine, and square root come from fixed polynomials in `src/core/math.ts`. All gameplay randomness comes from `SeededRng`.

`Simulation.step` flushes the event bus after the snapshot is captured. That flush is system 10 from TDD A.6. Registered systems cannot replace it.

## What is deliberately not in the simulation

The camera and the crowd are presentation. Writing them into the fingerprint would let a cosmetic shake change a result. TDD A.6 lists them as entities; they stay on the presentation side until a system actually needs them to affect the ball.

## Open decisions

- **Goal size.** The GDD points at a framework pitch table that is not in the uploaded documents. The mouth is the full-size 7.32 × 2.44 m goal until that table arrives. Post centres sit one post-radius outside the inside edges.
- **Over-power.** TDD B.3 starts the extra rise at 90% and caps it near 0.6 m. The GDD also mentions ~88% and the top third of the goal. The tuning file follows the TDD. Playtests can move the number; the code reads it from tuning.
- **Early dive versus re-aim.** The GDD says an early keeper dive lets the CPU shooter change its aim. TDD B.3 locks aim, power, curve, and timing at confirmation, then plays a 0.7 s run-up. The lock wins. Tells are readable before the shot is confirmed.
- **Menu sandbox document.** It describes a different product. It is not the module map.

## Build status

S1 through S7.5 are in this tree. S8 is the shootout rules. Part C does not start until TDD B.15 passes.

Ball flight sums gravity, then linear drag, then a sideways bell force. The bell's strength is chosen at launch so the bend at the goal plane is the tuned curve distance. Spin is stored on the ball so the mesh can show it, and it does not change where the ball goes.
