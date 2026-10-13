# STRIKER RUSH — Technical Design Document (TDD)
### Arcade soccer for the browser, built with Three.js
### Version 1.1 · Companion to the Master GDD v1.2 and the Arcade Soccer Three.js Framework

> **This document contains no code.** It explains how the game is engineered using prose, tables, state descriptions and checklists. An engineer can implement from it, and a producer, designer or QA lead can read every page.

> ### ⚽ FIRST VERTICAL SLICE: THE PK SHOOTOUT
> We build the penalty shootout first, in full and at final quality, before any open-play system. Part B of this TDD is the PK slice's technical specification, and it comes before the full-game modules in Part C. No full-game module gets work until the slice passes its gate (section B.15).

---

## Table of Contents

**Part A — Foundations**
A.1 Purpose, Audience and Document Hierarchy
A.2 Technical Pillars
A.3 Technology Stack and Rationale
A.4 Target Platforms and Browser Support
A.5 Architecture Overview (the Layer Cake)
A.6 Entity Model (ECS-Lite)
A.7 The Game Loop, Fixed Step and Interpolation
A.8 Determinism and the Seeded Random Source
A.9 The Event Bus
A.10 Project Structure (Described in Words)

**Part B — The PK Shootout Slice (Build First)**
B.1 Slice Scope (Technical View)
B.2 Module Map
B.3 Shot Model (Aim, Power, Curve, Timing)
B.4 Ball Flight and Goal Collision
B.5 Keeper Controller
B.6 CPU Personalities and the Tell System
B.7 Shootout State Machine
B.8 Juice Director (Time, Camera, Feedback)
B.9 Replay Buffer
B.10 Audio for the Slice
B.11 HUD and Screens for the Slice
B.12 Daily Penalty Seed, Local Save and Practice Range
B.13 Slice Data Models
B.14 Slice Build Order S1–S12 with Acceptance Tests
B.15 Slice Gate (Go / No-Go)

**Part C — Full-Game Modules (After the Gate)**
C.1 Input System
C.2 Player Movement
C.3 Open-Play Ball Physics
C.4 Passing, Shooting and Tackling
C.5 Team AI and Keeper in Open Play
C.6 Match Rules and Flow
C.7 Super-Shot, Comeback and Power-Ups
C.8 Camera
C.9 Online Multiplayer (Later Phase)

**Part D — Cross-Cutting Systems**
D.1 Rendering and Art Pipeline
D.2 Quality Tiers
D.3 Performance Budgets
D.4 Audio Architecture
D.5 UI Architecture
D.6 Save Data, Versioning and Migration
D.7 Telemetry and Privacy
D.8 Accessibility (Technical)
D.9 Debug and Tuning Tooling

**Part E — Delivery**
E.1 Testing Strategy
E.2 Build, Continuous Integration and Deployment
E.3 Risk Register
E.4 Milestone Plan
E.5 Traceability Matrix (GDD → TDD → Framework)
E.6 Technical Glossary
E.7 Change Log

---

# PART A — FOUNDATIONS

## A.1 Purpose, Audience and Document Hierarchy

The TDD turns the design in the Master GDD into an engineering plan. It answers what modules exist, what each owns, what data flows between them, in what order they run, how fast they must be, and how we prove they work.

| Document | It owns | Precedence when documents disagree |
|---|---|---|
| **Master GDD** (Arcade_Soccer_GDD.md) | What the game is, how it feels, why players return, every design number | Wins on design intent and tuning targets |
| **TDD** (this document, Arcade_Soccer_TDD.md) | How it is built: architecture, modules, data, budgets, tests | Wins on technical decisions |
| **Framework** (Arcade_Soccer_ThreeJS_Framework.md) | The broad systems bible and how-to guides | Reference. The GDD and TDD override it |

**Rule of change.** When a design number changes, it changes in the GDD first. The TDD's tuning configuration (B.13) mirrors it. Nobody hard-wires a design number inside a module; every one lives in the tuning configuration.

## A.2 Technical Pillars

| Pillar | What it means in practice |
|---|---|
| **Feel first** | The input-to-response delay, the ball flight and the impact feedback get the most engineering attention. If a choice trades feel for convenience, feel wins. |
| **Deterministic simulation** | Given the same seed and the same inputs, the simulation produces the same result on every machine. This one property buys us replays, the Daily Penalty, automated tests and later online play. |
| **Data over code** | Every tunable value lives in data and can be changed live in the debug panel. |
| **Simulation separate from presentation** | The simulation never reads the renderer. The renderer only reads the simulation. Time effects such as slow motion change the presentation clock, never the rules. |
| **Small and fast** | The slice loads in under 3 seconds on a typical broadband connection and runs at 60 fps on a mid-range laptop. |
| **Build the slice to ship quality** | Part B is not a prototype. Its systems are the ones the full game reuses. |

## A.3 Technology Stack and Rationale

| Layer | Choice | Why | Rejected alternatives and why |
|---|---|---|---|
| Rendering | **Three.js** (pinned to one release for the whole slice) | Mature, small, enormous ecosystem, glTF support, PBR, post-processing | Babylon.js is heavier and more than we need. A raw graphics API costs too much time |
| Language | **TypeScript**, strict mode | Types catch whole classes of bugs in data models and events | Plain JavaScript gives no safety on large data models |
| Build tool | **Vite** | Instant dev server, hot reload for tuning, small production bundles | Webpack configuration takes too long |
| Ball physics | **Custom arcade ball model** | We need exaggerated curve, controllable bounce and perfect determinism. A general physics engine fights all three | A full physics engine for the ball. Rejected for feel and determinism |
| Body collision (full game only) | **Optional Rapier** for player-to-player bodies, behind an interface | Robust, and deterministic **only in its enhanced-determinism build and only for identical binaries on the same architecture** (see A.8); it sits behind an interface and can be swapped out | Not needed in the slice, which has no player bodies colliding |
| Audio | **Web Audio API** with a thin mixer layer | Low latency, buses, filters for crowd swells | HTML audio elements lag and cannot mix |
| Debug UI | **lil-gui** in development builds only | Live sliders for every tuning value | Custom tooling costs too much early on |
| UI screens | **DOM overlay** (HTML and CSS above the canvas) | Crisp text, accessibility, easy layout, screen readers | Drawing UI in the 3D canvas is blurry and inaccessible |
| Storage | **Browser local storage**, upgradable to IndexedDB | Enough for profiles, settings, streaks and replays metadata | A server is not needed for the slice |
| Hosting | **Static hosting behind a content delivery network** | The slice has no server logic | — |

## A.4 Target Platforms and Browser Support

| Tier | Platforms | Target frame rate | Quality tier |
|---|---|---|---|
| Primary | Desktop Chrome, Edge, Firefox, Safari (latest two versions) | 60 fps | High |
| Secondary | Recent iPhone and Android phones in landscape | 30 fps minimum, 60 where possible | Low or High, picked automatically |
| Unsupported | Browsers without WebGL 2 | — | A friendly message screen |

**Input devices.** Keyboard and mouse, gamepad through the browser Gamepad API, and touch. All three are supported in the slice, because the PK shootout needs only aim, power and a confirm action.

## A.5 Architecture Overview (the Layer Cake)

The game is built as five layers. Each layer may only talk to the layer directly below it, or publish events.

| Layer | Owns | Examples | May read | May never |
|---|---|---|---|---|
| 5. Shell | Screens, menus, settings, flow between modes | Title, mode select, results, settings | Layers 4 and below through events | Touch simulation state directly |
| 4. Presentation | Rendering, animation, camera, VFX, audio playback, HUD | Renderer, camera rig, crowd mixer, HUD | A read-only view of the simulation | Change simulation state |
| 3. Game Logic | Rules and state machines | Shootout state machine, scoring, mode rules | Simulation results | Know about pixels or sounds |
| 2. Simulation | Ball, keeper, shooter physics and AI decisions | Shot model, ball flight, keeper controller, CPU brain | Inputs and tuning configuration | Read the wall clock or the renderer |
| 1. Platform | Input devices, time source, storage, seeded random source | Input mapper, local save, seed generator | The browser | Contain game rules |

**Why this matters.** Because layers 2 and 3 never touch the renderer, we can run the entire shootout headless (no screen) in automated tests, run it at a hundred times speed to soak-test it, and replay it exactly.

## A.6 Entity Model (ECS-Lite)

We use a lightweight entity–component–system model. An **entity** is just an identifier. **Components** are plain data attached to entities. **Systems** are the code that, each tick, processes every entity with a given set of components. We call it "lite" because the slice has fewer than twenty entities, so we favour readability over raw throughput.

### Entities in the slice

| Entity | Components |
|---|---|
| Ball | Transform, Velocity, Spin, BallState (idle, in flight, rebounding, dead), Trail |
| Shooter | Transform, ShooterState, AnimationState, TeamTag |
| Keeper | Transform, KeeperState, DiveIntent, Reach, AnimationState, PersonalityRef |
| Goal frame | Transform, GoalGeometry (posts, bar, net volume) |
| Camera rig | Transform, CameraMode, ShakeState |
| Crowd | CrowdIntensity, TeamSplit |

### System update order (every simulation tick)

| Order | System | What it does |
|---|---|---|
| 1 | Input sampling | Turns raw device input into abstract actions for this tick |
| 2 | Shot model | Advances the aim, power and timing meters and produces a shot when confirmed |
| 3 | CPU brain | Chooses the CPU's shot or the keeper's dive intent for this kick |
| 4 | Keeper controller | Commits and advances the dive |
| 5 | Ball flight | Integrates the ball's motion, including curve and gravity |
| 6 | Goal collision | Resolves posts, bar, keeper hands, net and goal-line crossing |
| 7 | Kick resolver | Decides goal, save, post, miss and publishes the result |
| 8 | Shootout state machine | Advances the round, the score, early finish and sudden death |
| 9 | Replay recorder | Writes this tick's snapshot into the ring buffer |
| 10 | Event flush | Delivers queued events to presentation and shell |

Presentation then renders once per display frame, independently of how many ticks ran.

## A.7 The Game Loop, Fixed Step and Interpolation

| Item | Specification |
|---|---|
| Simulation rate | Fixed **60 ticks per second** (about 16.7 ms per tick) |
| Accumulator | Real elapsed time is collected each frame. Whole ticks are run until the accumulator is below one tick |
| Spiral-of-death guard | A frame may run at most 5 ticks. Any remaining time is discarded, so a stalled tab never fast-forwards wildly |
| Rendering | Once per display frame, at the display's refresh rate |
| Interpolation | The renderer blends between the previous and current tick snapshots using the leftover fraction of a tick. Motion stays smooth on 120 Hz screens and on stuttering frames |
| Tab hidden | The loop pauses entirely. The shootout's 6-second shot timer pauses with it |
| Time scaling | Hit-stop and slow motion scale **presentation time** and, during a replay, playback speed. Live simulation ticks are never dropped or stretched in a way that changes results |

**Hit-stop detail.** During the 60–90 ms hit-stop at ball contact, the simulation tick is held (no ticks advance) and the presentation freezes on the contact pose. Because every machine holds for the same number of ticks, determinism is preserved.

## A.8 Determinism and the Seeded Random Source

| Rule | Reason |
|---|---|
| All randomness comes from one seeded random source owned by the simulation | Same seed plus same inputs gives the same game |
| The simulation never reads the wall clock | Time is the tick counter |
| Every random draw happens in a fixed order each tick | Draw order changes would change results |
| Fixed numeric precision rules: calculations are done in the same order and rounded the same way | Different machines must not drift apart |
| Presentation may use its own separate, unseeded random source for cosmetic effects (confetti, crowd variation) | Cosmetic randomness must never touch outcomes |

**How cross-browser determinism is actually achieved.** JavaScript's `Math.sin`, `Math.cos` and square root are not bit-identical across browser engines, and floating-point rounding can differ in the last bit. If left unmanaged these tiny differences compound over a flight and two machines reach different outcomes from the same seed. The simulation closes that gap with four concrete rules, all living behind the physics interface (A.3) so they are enforced in one place:

| Technique | What it means in practice |
|---|---|
| Quantise state every tick | At the end of each simulation tick, every persisted simulation value (ball position and velocity, keeper pose, timers) is rounded to a fixed decimal resolution — for example millimetres for position and millimetres-per-second for velocity. Rounding to the same grid on every machine erases sub-bit drift before it can accumulate |
| Fixed trig approximations | Trajectory maths uses our own lookup tables (or fixed polynomial approximations) for sine, cosine and square root rather than the engine's built-ins, so every browser reads the same value for the same angle |
| Deterministic evaluation order | Forces acting on the ball (gravity, drag, Magnus/curve) are summed in a fixed documented order each tick, never in a data-dependent order, because floating-point addition is not associative |
| Optional fixed-point ball integration | If quantisation alone proves insufficient in testing, the ball's core integration can move to fixed-point integer maths (positions stored as integer millimetres), which is exactly reproducible on every machine. This is held in reserve behind the same interface and does not change any gameplay number |

The determinism check below is how we know these rules are working: if a fingerprint ever diverges, one of these four is the first place to look.

**What determinism buys us.**

| Feature | How determinism enables it |
|---|---|
| Daily Penalty | Everyone in the world receives the same seed that day, so everyone faces the same keeper behaviour |
| Replays | We can store only the seed and the inputs, then re-simulate. The ring buffer (B.9) is a faster shortcut for the instant replay |
| Automated tests | A recorded input file always produces the same score, so any change in outcome is a real regression |
| Later online play | Rollback netcode requires deterministic re-simulation |

**Determinism check.** Every simulation tick can produce a short fingerprint (a checksum of all simulation state). Tests compare fingerprints between runs. The first tick where they differ points straight at the bug.

## A.9 The Event Bus

Systems communicate through named events rather than calling each other. Simulation events are queued during the tick and delivered at the end of it (system 10), so listeners always see a consistent world.

| Event | Published by | Typical listeners | Key data carried |
|---|---|---|---|
| ShotStarted | Shot model | Juice director, audio, HUD | Shooter, timing quality |
| BallContact | Shot model | Juice director (hit-stop), audio, camera | Contact quality: perfect, good, poor |
| KeeperCommitted | Keeper controller | Animation, audio, telemetry | Dive zone, early or reactive |
| BallHitFrame | Goal collision | Audio (post ring), camera shake, VFX | Post or bar, impact speed |
| KickResolved | Kick resolver | State machine, juice director, replay, telemetry | Result: goal, save, post, miss, and the shot data |
| RoundAdvanced | State machine | HUD, crowd audio | Round number, score, kicks remaining |
| PressureChanged | State machine | Crowd audio, camera, HUD | Pressure level 0 to 3 |
| ShootoutDecided | State machine | Shell, juice director, save, telemetry | Winner, final score, sudden death or not |
| ReplayRequested and ReplayFinished | Juice director, replay player | Shell, HUD | Clip window |

## A.10 Project Structure (Described in Words)

| Folder | Contents |
|---|---|
| core | The loop, the clock, the event bus, the seeded random source, the entity store |
| platform | Input mapper for keyboard, gamepad and touch; storage; device and quality detection |
| sim | Shot model, ball flight, goal collision, keeper controller, CPU brain |
| logic | Shootout state machine, mode rules, kick resolver, Daily seed rules |
| presentation | Renderer setup, camera rig, animation, VFX, juice director, replay player, audio mixer, HUD |
| shell | Screens and flow between them |
| data | Tuning configuration, personality profiles, localisation strings, audio and asset manifests |
| assets | Models, textures, audio files, fonts |
| tests | Headless rule tests, recorded input files, determinism fingerprints, performance scenes |
| tools | Debug panel, tuning presets, replay viewer, telemetry inspector |

---

# PART B — THE PK SHOOTOUT SLICE (BUILD FIRST)

## B.1 Slice Scope (Technical View)

| In scope | Out of scope (until the gate passes) |
|---|---|
| One stadium, one goal, one shooter rig, one keeper rig, the crowd | Open play, teammates, passing, tackling |
| Shot model with aim, power, curve and timing | Player locomotion beyond the run-up |
| Keeper with 6 dive zones, reach and tells | Fouls, referee, offside |
| Five CPU personalities | Online multiplayer |
| Best-of-5, early finish, sudden death, alternating order ABAB | Cosmetic shop and economy |
| Full juice timeline, instant replay | Seasons, live ops back end |
| Modes: Quick vs CPU, Hot-Seat, Daily Penalty, Practice Range | Accounts and cloud save |
| Keyboard and mouse, gamepad and touch | Power-ups |
| Local save, settings, accessibility basics | |
| Telemetry events (local log in development; anonymous upload only if consented) | |

## B.2 Module Map

| Module | Layer | Responsibility | Inputs | Outputs |
|---|---|---|---|---|
| ShotModel | Simulation | Runs aim, power, curve and timing for a human shooter and produces a final shot | Abstract input actions, tuning | ShotInput record, ShotStarted and BallContact events |
| BallFlight | Simulation | Moves the ball through the air with gravity, drag and curve | ShotResult launch values | Ball transform each tick |
| GoalCollision | Simulation | Detects post, bar, keeper, net and goal-line crossing | Ball path, keeper hand volumes, goal geometry | Contact events, crossing flag |
| KeeperController | Simulation | Turns a dive intent into a committed dive with timing and reach | Dive intent, tuning | Keeper pose and hand volumes per tick |
| CpuBrain | Simulation | Picks CPU shots and keeper dives from a personality profile; produces tells | PersonalityProfile, shootout context, seeded random source | ShotInput for the CPU shooter, dive intent for the CPU keeper, tell cues |
| KickResolver | Game logic | Turns the physical outcome into a result | Contact and crossing data | KickResolved event |
| ShootoutStateMachine | Game logic | Rounds, score, early finish, sudden death, order | KickResolved | RoundAdvanced, PressureChanged, ShootoutDecided |
| JuiceDirector | Presentation | Choreographs hit-stop, slow motion, camera moves, shake and replays | Events | Time-scale and camera commands |
| ReplayBuffer and ReplayPlayer | Presentation | Records recent snapshots; plays them back with cinematic cameras | Per-tick snapshots | Replay playback |
| CrowdAudio | Presentation | Layered crowd that follows pressure and outcomes | Events, pressure level | Mixed audio |
| HUD | Presentation | Scoreboard, kick dots, meters, timer, tells overlay in assist mode | Events and read-only state | DOM overlay |
| DailySeed | Game logic | Derives today's seed and rules | Calendar date in universal time | Seed and the day's keeper personality |
| LocalSave | Platform | Profiles, settings, streaks, bests | Shell requests | Stored SaveData |
| Telemetry | Platform | Records gameplay events for tuning | Events | Local log; optional anonymous upload |

## B.3 Shot Model (Aim, Power, Curve, Timing)

### What the player does (from GDD 3.3)
The player aims at a point in the goal, holds to build power, optionally adds curve, and releases. A timing meter rewards a well-timed release. A 6-second shot timer prevents stalling.

### Technical behaviour

| Stage | Behaviour | Tuning values (from the GDD) |
|---|---|---|
| Aim | A reticle moves within the goal mouth plus a margin outside it (so the player *can* miss). Mouse moves it directly; stick and keys move it at a set speed; touch drags it | Aim margin outside the frame: about 0.5 m |
| Power | Holding the shoot action fills power from 0 to 100%. Power maps to launch speed | Launch speed from **14 m/s** (soft) to **30 m/s** (full) |
| Curve | A side input during the hold sets curve from full left to full right | Maximum sideways bend of **1.2 m** over the full flight |
| Timing | A marker sweeps the timing meter. The release is graded by how far it is from the centre | **Perfect** within **120 ms** of centre, **Good** within **250 ms**, otherwise **Poor** |
| Accuracy wobble | The final target point is displaced in a random direction by a distance set by the timing grade, drawn from the seeded random source | Wobble radius **0.1 m** perfect, **0.35 m** good, **0.8 m** poor |
| Over-power penalty | Above 90% power, the aim rises by an extra amount proportional to excess power, so blasting risks going over the bar | Extra rise up to about 0.6 m at 100% |
| Shot timer | If the timer runs out, the shot is taken automatically at current values with a Poor grade | **6 seconds** |
| Penalty spot | Distance from the goal line | **About 8 m** in our arcade scale (shorter than real football's 11 m, for speed and readability) |
| Run-up | Fixed wind-up that plays after the shot is confirmed (on release or timeout) and before the ball is struck. All shot values are locked at confirmation; the ball leaves the foot when the run-up ends. Its fixed length is what gives the keeper's tells and early dives a known contact time to anchor to | **0.7 s** |

**Output.** When the shot is confirmed, the shot model produces a ShotInput record (B.13): intended target, power, curve, timing grade, wobble applied, final target and launch values. It publishes BallContact with the contact quality, which triggers hit-stop.

**Solving the launch.** The shot model converts "target point plus power" into a launch direction. Given launch speed and the target, it chooses the lower of the two possible arcs, then adds the curve offset as a sideways force over the flight (see B.4). The aim is that a perfect-grade shot with no curve lands within a few centimetres of where the player aimed.

**Touch controls (phones and tablets).** The same four inputs map to one continuous touch gesture so a shot can be taken with a single thumb:

| Input | Touch gesture |
|---|---|
| Aim | Drag the reticle: touch-and-move positions it within the goal mouth, directly under the finger (with a small offset so the finger never hides the target) |
| Power | Hold to fill the power meter; the longer the hold, the more power, shown on the same meter as the other platforms |
| Curve | A horizontal flick during the hold, or a second finger sliding left/right, sets curve. The chosen direction and amount are previewed on the aim arc |
| Timing | Release ends the hold and is graded against the timing meter exactly as a button release is |

A left-handed layout mirrors the controls, and the aim offset flips with it. The keeper's touch dive is a swipe in the dive direction, matching the stick and key behaviour described in B.5.

## B.4 Ball Flight and Goal Collision

### Ball flight

| Force | Treatment |
|---|---|
| Gravity | Standard downward pull, scaled slightly up (about 1.1 times) for a snappier arcade arc |
| Air drag | Gentle slowing proportional to speed. It keeps fast shots from feeling floaty. **Coefficient: about 6% of current speed shed per second** (a linear drag), tuned so a 30 m/s blast is still clearly faster at the line than a 14 m/s roll |
| Curve | A sideways force, perpendicular to the direction of travel, that grows and then fades over the flight, producing a visible banana bend. **Force profile: a bell curve that peaks near mid-flight and falls to near zero at both ends**, with its magnitude scaled so the integral over the flight produces the intended total sideways bend (curve value × 1.2 m, up to 1.2 m at full curve) |
| Spin visual | The ball mesh rotates in proportion to curve and speed. This is purely visual |

**Integration.** The ball is advanced each simulation tick with a stable step method. For fast shots we use **swept collision**: we test the whole segment the ball travels during the tick, not just its end position, so a 30 m/s ball (half a metre per tick) can never tunnel through a post or the keeper's glove.

### Goal geometry and collision

| Part | Shape used for collision | Response |
|---|---|---|
| Posts and bar | Cylinders | The ball reflects with a restitution of about 0.6, plus a small random scatter. Publishes BallHitFrame for the post "ting" |
| Goal line | A vertical plane | A goal counts when the **whole ball** has crossed between the posts and under the bar, as in the real rules |
| Net | A soft volume behind the line | The ball decelerates sharply and the net mesh ripples (presentation only). Once in the net the ball is dead |
| Keeper hands and body | Several spheres and capsules that follow the keeper's animation pose | **Catch vs parry threshold:** the ball is *caught* (stops dead, keeper holds it) only when its speed at the hands is **below 18 m/s** *and* the contact is **within 0.5 m of the keeper's body centre**; otherwise it is a *parry* — the ball deflects away having lost about **55% of its speed**, staying live for a possible rebound |
| Ground | A flat plane | Bounce with restitution about 0.5 and **rolling friction of about 1.8 m/s² of deceleration** once the ball is rolling, which brings a typical struck ball to rest in roughly 18 m — far enough to clear the goal area but short enough that dead balls settle quickly |
| Out of play | A box beyond the goal and the sidelines | The ball becomes dead and the kick is resolved as a miss |

### Kick resolution

| Outcome | Condition |
|---|---|
| Goal | Ball fully crosses the goal line inside the frame, at any point before it becomes dead (including after hitting a post or touching the keeper) |
| Save | The keeper touched the ball and it did not then cross the line |
| Post or bar | The frame was hit and the ball did not then cross the line (shown with its own celebration of agony) |
| Miss | The ball left play or stopped without crossing |
| Timeout guard | If the ball has not resolved within 4 seconds of contact, it resolves as a miss |

## B.5 Keeper Controller

### Dive zones (from GDD 3.4)
The goal mouth is split into **6 zones**: low-left, high-left, low-centre, high-centre, low-right, high-right.

| Property | Value |
|---|---|
| Reach from the standing position | **2.6 m** at full stretch |
| Dive duration (start to full stretch) | **0.45 s** |
| Early dive | A dive committed **more than 0.3 s** before ball contact, measured against the **known contact time** fixed by the shooter's run-up (B.3). Early divers cover the corners well but cannot recover if wrong |
| Reactive dive | A dive committed at or after contact. It is limited by reaction time (see CPU reaction time below) and covers less of the corners |
| Hand volumes | Follow the dive animation exactly, so what the player sees is what collides |
| Recovery | None during a kick. A committed dive cannot change direction |

### Human keeper (Hot-Seat, and CPU shooting at a human)
When a human keeps goal, they choose a dive direction with stick, keys or a swipe. They may commit early (gambling, which risks the early-dive weakness) or wait and react. A small reaction window is given: the dive registers on the first input after contact and **the engine adds 0 ms of its own latency** — the only delay a human faces is their own reaction, so the contest is fair and learnable.

### CPU keeper reaction time
A CPU keeper on a reactive dive does not start moving the instant the ball is struck; it waits a difficulty-scaled reaction time, after which its dive progresses at the normal dive duration (0.45 s). This is the single lever that makes higher difficulties save more reactive shots.

| Difficulty | CPU reaction time (from contact to dive start) |
|---|---|
| Rookie / Easy | **0.28 s** |
| Normal | **0.24 s** |
| Hard | **0.20 s** |
| Elite | **0.18 s** |

These values are deliberately slower than a committed early dive, so an Elite keeper still cannot reach a perfectly placed top-corner shot by reacting — it must gamble and read the shooter, which is what the tell system (B.6) is for.

### Reactive save chance
For a reactive dive, the keeper's hands can only reach as far as the dive has progressed by the time the ball arrives, starting from the reaction time above. Fast, well-placed shots into the top corners therefore beat reactive dives most of the time. Slow or central shots get saved. This is physics, not a dice roll, so players can learn it.

## B.6 CPU Personalities and the Tell System

### Personality profiles (from GDD 3.5)
Each CPU opponent is a data profile, not separate code. The same CpuBrain reads the profile.

| Personality | As shooter | As keeper | Signature |
|---|---|---|---|
| **The Cannon** | Prefers high power, central-to-high targets, rarely curves | Dives early often | Loud, brave, beatable by placement |
| **The Artist** | Low-to-mid power, heavy curve to the corners | Reacts late, guards corners | Beautiful but sometimes too cute |
| **Ice Cold** | Balanced, very accurate, mixes zones evenly | Patient, mostly reactive | The hardest to read |
| **The Gambler** | Picks extreme targets, high risk of missing | Commits very early to a guessed side | Swingy and dramatic |
| **The Rookie** | Mid power, poor timing grades, predictable | Dives early, with readable tells | The onboarding opponent |

### Profile fields (see B.13 for the full record)
Each profile holds zone preference weights for shooting and diving, power and curve tendencies, timing skill (the chance of each timing grade), early-dive tendency, tell reliability, pressure response and a memory of the player's recent choices.

### Decision method (utility with memory)
For each kick, CpuBrain scores every option (each of the 6 zones, and early versus reactive for the keeper). A score combines the profile's base preference, a counter-adaptation term (if the player has shot left three times, the keeper leans left), a pressure term (some personalities get bolder or more nervous in sudden death) and a small seeded random variation so it is never fully predictable. It then picks an option by weighted chance, with higher scores more likely. All chances come from the seeded random source, so a given seed always produces the same CPU behaviour against the same inputs.

### The tell system (from GDD 3.4)
Before an early dive, the CPU keeper shows a **tell**: a lean, a weight shift or a glance towards the side it will dive.

| Difficulty | Tell reliability (how often the tell points the true way) |
|---|---|
| Rookie / Easy | **95%** |
| Normal | **80%** |
| Hard | **70%** |
| Elite | **60%** |

Tell timing: the tell starts about 0.6 s before contact and lasts about 0.3 s. A tell that lies is drawn from the seeded random source too. In accessibility assist mode the HUD can also show a small arrow at the same moment.

**Design guarantee.** A tell is always at least *more often right than wrong* at every difficulty, so reading the keeper is a real skill and never a trap.

## B.7 Shootout State Machine

### States

| State | Entered when | What happens | Leaves to |
|---|---|---|---|
| Intro | A shootout starts | Walk-out, crowd swell, coin-toss result decides who kicks first | Setup Kick |
| Setup Kick | A new kick begins | Places shooter and keeper, sets pressure level, CPU picks its plan, starts the 6 s timer | Aiming |
| Aiming | Setup done | Shot model runs meters; keeper may show a tell | Run-Up (on release or timeout) |
| Run-Up | Shot confirmed (release or 6 s timeout) | A fixed-length wind-up plays: the shooter steps in while aim, power, curve and timing grade are already locked. Contact happens at a **known** moment, which is what the keeper's tells and early dives anchor to | Contact |
| Contact | Run-up completes | Hit-stop, ball launched | Ball In Flight |
| Ball In Flight | After hit-stop | Ball flight, collisions, possibly slow motion on decisive kicks | Resolve Kick |
| Resolve Kick | Kick resolved | Score updated, reaction animations, celebration or agony | Replay or Check End |
| Replay | Kick is decisive or spectacular (and replays are enabled) | 6–8 s instant replay; any button skips | Check End |
| Check End | After every kick | Applies the end rules below | Setup Kick, Sudden Death Setup or Decided |
| Sudden Death Setup | Scores level after 5 kicks each | Banner, music sting, pressure set to the maximum | Setup Kick |
| Decided | A winner is certain | Final whistle, winner celebration | Results |
| Results | After the celebration | Score, stats, rematch button front and centre | Intro (rematch) or the shell |
| Paused | Pause pressed or tab hidden, from any live state | Everything frozen, timer included | The state it came from |

### End rules (from GDD 3.6)

| Rule | Technical check after each kick |
|---|---|
| Best of 5 | Each side takes up to 5 kicks, in alternating order A, B, A, B |
| Early finish | If one side's goals exceed the other side's goals plus that other side's remaining kicks, the shootout is decided at once |
| Sudden death | If level after 5 each, rounds of one kick each continue. A round is decided when one side scores and the other misses in the same round |
| Order | Same A-B order is kept in sudden death (ABAB) |
| Safety cap | After 30 sudden-death rounds (practically impossible), the result is a draw. This exists only to prevent an endless loop |

### Pressure level (from GDD 3.8)

| Level | When | Effects (all presentation and CPU-pressure term; never the player's controls) |
|---|---|---|
| 0 | Early kicks | Normal crowd and camera |
| 1 | Kick 4 onward | Crowd tighter, slight camera push-in |
| 2 | A kick that can decide the shootout (match point) | Heartbeat audio layer, vignette, slow push-in |
| 3 | Sudden death | Maximum crowd tension, the decisive-kick slow motion guaranteed |

## B.8 Juice Director (Time, Camera, Feedback)

The juice director listens to events and issues time-scale, camera and effects commands to make the beat-by-beat timeline in GDD 3.7 happen.

| Beat | Trigger | Effect | Values (from the GDD) |
|---|---|---|---|
| Wind-up | Aiming state | Camera eases behind the shooter; crowd hushes | Ease 0.4 s |
| Contact | BallContact | **Hit-stop** freezes the frame; strike sound and impact flash | **60 ms** normal, up to **90 ms** for a perfect strike |
| Flight | Ball In Flight on a decisive kick | **Slow motion** of the presentation | Speed **×0.35** for the last part of the flight |
| Impact | Goal, save or frame hit | **Camera shake**; net ripple or glove burst | Shake **0.15 s**, amplitude by impact speed |
| Reaction | KickResolved | Crowd roar or groan layer, player reactions, confetti on a goal | Crowd swell 1.5 s |
| Replay | Decisive kick, or spectacular moment (top corner, post-in, diving save) | Instant replay with broadcast cameras and a REPLAY tag | **6–8 s**, skippable |

**Reduced-motion setting.** When the player turns on reduced motion, camera shake is removed, slow motion is shortened and flashes are softened, while sounds and timing still communicate the moment.

## B.9 Replay Buffer

| Item | Specification |
|---|---|
| What is recorded every tick | Ball position, rotation and state; shooter and keeper position, rotation and animation clip with its time; camera-relevant events |
| Buffer length | The last **10 seconds** (600 ticks), as a ring that overwrites the oldest entries |
| Memory | A few hundred kilobytes at most |
| Playback | The replay player feeds recorded snapshots to the same renderer, so the replay looks identical to live play |
| Cameras | Three broadcast angles: behind the goal, the side, and a low keeper's-eye view; each replay uses one or two of them |
| Slow motion in replay | The decisive moment (contact through to resolution) plays at about ×0.35 |
| Skip | Any button skips to the next state |
| Saving a clip | (Later) a "best moment" can be stored as seed plus inputs for re-simulation, which takes only a few kilobytes |

## B.10 Audio for the Slice

| Bus | Contents | Behaviour |
|---|---|---|
| Crowd | Three looping layers (murmur, tense, roar) plus one-shots (gasp, groan, chant) | Layer volumes follow the pressure level; one-shots fire on outcomes |
| Ball | Strike (graded by contact quality), post ring, net swish, glove parry | Pitch and volume vary slightly by speed |
| Voice and referee | Whistle, short announcer stings | Never over the crowd's swell peak |
| Music | Menu loop, tension sting for sudden death, victory sting | Ducks under gameplay sounds |
| UI | Clicks, meter ticks, confirm | Low volume, crisp |

The audio context starts on the first click on the title screen (browsers require a user gesture). All sounds are decoded once at load. Volume settings per bus are saved.

## B.11 HUD and Screens for the Slice

| Element | Contents |
|---|---|
| Scoreboard | Team names, goals, five kick dots per side (empty, scored, missed), sudden-death indicator |
| Shot meters | Power bar, curve indicator and timing meter beside the shooter; large and high-contrast |
| Shot timer | 6-second ring that only appears in the last 3 seconds |
| Keeper prompt | When the human keeps goal: dive direction hint and the "commit early" option |
| Banners | "Match point", "Sudden death", "Saved!", "Goal!", "Post!" |
| Screens | Title, mode select, opponent select (personality cards), shootout, results with a big rematch button, settings, pause |

HUD text is legible at 1280 by 720: labels at least 12 px, body text at least 14 px, key numbers at least 28 px and bold, always with a dark backing or text shadow.

### Hot-Seat hidden information (one screen, two players)
In the local two-player Hot-Seat mode both players share one screen, so the shooter's aim, power and curve must not be readable by the player about to keep goal. The slice uses a **commit-then-reveal** flow so neither player can see the other's choice until both are locked:

| Step | What is shown on the shared screen |
|---|---|
| 1 — Shooter commits | Only the shooter's controls and meters are live. The aim reticle, power bar and curve indicator are drawn **for the shooter's eyes**, and a "pass the controller" prompt tells the keeper to look away. The shooter locks aim, power and curve, then confirms |
| 2 — Hand-off | The screen clears all shot indicators to a neutral "Keeper, get ready" card. The shooter's locked values are held privately and are **not** displayed |
| 3 — Keeper commits | Only the keeper's dive prompt is live. The keeper picks a side and whether to commit early or react, then confirms — without ever having seen the shooter's locked choices |
| 4 — Reveal | Both commitments are now fixed. The run-up, strike and outcome play out in full for both players to watch together |

Because both choices are locked before anything decisive is drawn, the shared screen never leaks hidden information. (Design intent for this mode is recorded in GDD 3.9.)

## B.12 Daily Penalty Seed, Local Save and Practice Range

### Daily Penalty

| Item | Specification |
|---|---|
| Seed | Derived from the calendar date in universal time, so everyone everywhere gets the same seed on the same day |
| What the seed decides | The day's keeper personality, its tell reliability, a fixed sequence of its random draws, and a daily twist (for example a wind direction or a smaller goal) |
| Attempts | One scored attempt per day; free practice of the same keeper afterwards does not count |
| Score | Goals out of five, then speed and shot quality as tiebreakers |
| Streak | Days in a row with a completed attempt. A missed day pauses the streak; the GDD's ethical charter forbids punishing streak loss with anything stronger than a gentle reset |
| Sharing | A text result (emoji grid of goals and misses) the player can copy. No account needed |
| Integrity | The local client could be tampered with; that only matters once there are leaderboards, which are a later server feature |

### Practice Range
Endless kicks against a chosen keeper personality, with the tuning overlay off but a shot-feedback card on (power, curve, timing grade, where the shot went). It uses the same modules as the shootout, without the state machine's end rules.

### Local save
See D.6 for the data and versioning. The slice stores profile, settings, best results per personality, Daily streak and history, and accessibility choices.

## B.13 Slice Data Models

### ShotInput (one per kick)

| Field | Meaning | Range or type |
|---|---|---|
| shooter | Which side kicked | Side A or B |
| aimTarget | Where the player aimed, in goal-mouth coordinates | Horizontal and vertical metres from the goal centre |
| power | Power at release | 0 to 1 |
| curve | Curve input | −1 (full left) to +1 (full right) |
| timingOffset | Distance of the release from the meter centre | Milliseconds |
| timingGrade | Perfect, Good or Poor | Enumeration |
| wobbleApplied | Displacement applied to the target | Metres and direction |
| finalTarget | Aim after wobble and over-power rise | Metres |
| launchSpeed | Resulting speed | 14 to 30 m/s |
| autoShot | Whether the timer ran out | Yes or no |
| tick | Simulation tick of contact | Integer |

### ShotResult

| Field | Meaning |
|---|---|
| outcome | Goal, Save, Post, Miss |
| crossingPoint | Where the ball crossed the goal plane, if it did |
| keeperTouched | Whether the keeper touched it |
| frameTouched | Post, bar or neither |
| keeperZone and keeperTiming | The dive zone and whether it was early or reactive |
| tellShown and tellTruthful | Whether a tell was shown and whether it pointed the true way |
| decisive | Whether this kick decided the shootout |
| spectacular | Whether it qualifies for an automatic replay |

### PersonalityProfile

| Field | Meaning |
|---|---|
| id and display name | For example "the_cannon", "The Cannon" |
| shootZoneWeights | Six weights for preferred shooting zones |
| powerTendency | Typical power and how much it varies |
| curveTendency | Typical curve and how much it varies |
| timingSkill | Chances of Perfect, Good and Poor grades |
| diveZoneWeights | Six weights for preferred dive zones |
| earlyDiveTendency | Chance of committing early |
| tellReliabilityByDifficulty | Four values, defaulting to 95, 80, 70, 60% |
| adaptation | How strongly it counters the player's recent pattern |
| pressureResponse | Bolder or more nervous under pressure, and by how much |
| memoryLength | How many recent player kicks it remembers |

### ShootoutState

| Field | Meaning |
|---|---|
| mode | Quick vs CPU, Hot-Seat, Daily, Practice |
| seed | The seed for this shootout |
| stateName | The current state from B.7 |
| kickIndex and round | Progress counters |
| order | Who kicks first |
| scoreA, scoreB and kicksTakenA, kicksTakenB | Score and progress |
| suddenDeath | Yes or no |
| pressureLevel | 0 to 3 |
| history | List of ShotInput and ShotResult pairs |
| opponent | Personality id and difficulty |

### SaveData

| Field | Meaning |
|---|---|
| version | Save format version, for migrations |
| profile | Display name, chosen kit colours |
| settings | Volumes per bus, quality tier, reduced motion, colourblind palette, input remaps, replays on or off, assist arrows |
| records | Best result and win count per personality and difficulty |
| daily | Streak, last attempt date, history of results |
| stats | Kicks taken, goals, saves, perfect strikes |
| consent | Telemetry choice and date |

### TuningConfig (the single home of design numbers)

| Group | Example entries (defaults mirror the GDD) |
|---|---|
| Shot | Spot distance 8 m; launch 14–30 m/s; curve up to 1.2 m; perfect 120 ms, good 250 ms; wobble 0.1, 0.35, 0.8 m; shot timer 6 s; **run-up 0.7 s** |
| Keeper | 6 zones; reach 2.6 m; dive 0.45 s; early-dive threshold 0.3 s; **CPU reaction time 0.28 / 0.24 / 0.20 / 0.18 s (Rookie / Normal / Hard / Elite)**; **catch-vs-parry threshold: catch below 18 m/s and within 0.5 m of body, else parry; parry removes ~55% of speed** |
| Tells | 95, 80, 70, 60% |
| Ball | Gravity scale 1.1; **air drag ~6% of speed per second**; **curve force a mid-flight-peaking bell profile scaled to total bend (curve × 1.2 m)**; frame restitution 0.6; ground restitution 0.5; **rolling friction ~1.8 m/s² deceleration** |
| Juice | Hit-stop 60–90 ms; slow motion ×0.35; shake 0.15 s; replay 6–8 s |
| Rules | 5 kicks each; sudden-death cap 30 |

Tuning is loaded at boot, can be edited live in the debug panel, and can be saved as named presets for comparison playtests.

## B.14 Slice Build Order S1–S12 with Acceptance Tests

The order matches GDD 3.10. Each step must pass its acceptance test before the next begins.

| Step | Build | Acceptance test (how we prove it) | Framework reference |
|---|---|---|---|
| S1 | Core loop, fixed step, event bus, seeded random source, debug panel | A headless run of 10,000 ticks with the same seed produces identical fingerprints three times | 2.5, 2.6, 3.23 |
| S2 | Stadium greybox, goal frame, camera behind the shooter | The scene renders at 60 fps on the reference laptop; goal dimensions match the data | 3.11, 3.12 |
| S3 | Ball flight with gravity, drag and curve | A shot of known values lands within 5 cm of its predicted point; curve of 1 produces 1.2 m bend ±5% | 3.3 |
| S4 | Goal collision: posts, bar, net, goal line, swept tests | A 30 m/s shot aimed at a post never tunnels in 1,000 randomised trials; whole-ball rule passes edge cases | 3.4 |
| S5 | Shot model with aim, power, curve, timing, wobble, timer, and the 0.7 s run-up | Perfect, Good and Poor grades occur exactly at 120 and 250 ms boundaries; timer auto-shoots at 6 s; contact lands exactly 0.7 s after confirmation on every machine | 3.1, 3.3 |
| S6 | Keeper controller with zones, reach, dive timing, hand volumes | Early dive to the correct corner saves a full-power corner shot; reactive dive cannot reach a perfect top-corner shot at 30 m/s | 3.7 |
| S7 | CpuBrain with five personalities and tells | Over 1,000 simulated kicks each, tell truth rates are within ±3% of 95/80/70/60%; personalities show distinct zone histograms | 3.6, 3.7 |
| S7.5 | **Headless tuning sweep (Monte Carlo)** — a batch harness that drives the shot, ball, keeper and CPU modules with no rendering, sampling every zone, a spread of power and curve values, and all five personalities, for roughly **50,000 simulated kicks** at Normal difficulty | The sweep reports a **per-zone conversion table** and an overall conversion that sits inside the **65–80%** target band *before any human playtest begins*. If it falls outside the band, tuning is corrected and the sweep re-run until it passes. This proves the maths is in range so human playtests measure feel, not broken numbers | 3.3, 3.6, 3.7 |
| S8 | Shootout state machine with early finish and sudden death | A table of 40 scripted score sequences all end exactly when the rules say | 3.8 |
| S9 | Juice director, hit-stop, slow motion, shake, replay buffer | Hit-stop length measured within one tick of target; replays play back identically to live play | 3.14, 3.15 |
| S10 | Audio layers, HUD, screens, settings | Every event has a sound; HUD legible at 1280 by 720; full play-through with keyboard, gamepad and touch | 3.16, 3.17 |
| S11 | Modes: Quick, Hot-Seat, Daily, Practice; local save | Two machines with the same date and inputs get the same Daily result; save survives reload and a version bump | 3.19, 3.21 |
| S12 | Art pass, quality tiers, performance, accessibility, telemetry | Budgets in D.3 met on the device matrix; reduced motion and colourblind modes verified | 3.12, 3.22 |

## B.15 Slice Gate (Go / No-Go)

The full game starts only when every row passes. Targets are from GDD 3.11.

| Gate measure | Target | How it is measured |
|---|---|---|
| Session length | Median **15 minutes or more** in playtests | Telemetry session timer |
| Rematch rate | **60% or more** of finished shootouts lead to a rematch | Telemetry: ShootoutDecided followed by a rematch |
| Feel score | Average **8 out of 10 or higher** | Playtest survey |
| Conversion rate | **65–80%** of human kicks score against Normal difficulty | Telemetry: ShotResult outcomes |
| Performance | **60 fps** on desktop, **30 fps** minimum on mobile; load under 3 s | Performance scenes on the device matrix |
| Stability | Zero crashes and zero determinism mismatches across a 2-hour soak | Automated soak run |

**Sample size and confidence.** A gate measure is only trustworthy if it is backed by enough data, so each row is judged against a minimum sample, not a single lucky session:

| Requirement | Detail |
|---|---|
| Playtest sessions | At least **30 distinct playtest sessions** feed the session-length, rematch and feel measures |
| Statistical bar | A measure passes only when its target is met **with a 90% confidence interval on the passing side of the line** (computed by bootstrap over sessions), not merely on the raw average. A result that beats the target but whose interval straddles it is a *re-test*, not a pass |
| Conversion sample | Conversion rate is measured at Normal across **at least 500 recorded human kicks**, and must land inside 65–80% both in the headless sweep (S7.5) and in live play |

If the gate fails, we tune and re-test the slice. We do not start Part C.




---

# PART C — FULL-GAME MODULES (AFTER THE GATE)

> 🟢 **Plain version:** Part C covers the full 3v3 match. It reuses everything the shootout built: the loop, the ball, the keeper brain, the juice director, the replay buffer, audio, HUD and save. Nothing here starts until the slice passes its gate (B.15).

**Full-game target (from the GDD):** 3v3 plus keepers on a **40 × 25 m** pitch. Matches last **2–4 minutes**. The game must be readable in one glance and fair in every collision.

## C.1 Input System

| Item | Specification |
|---|---|
| Sources | Keyboard and mouse, gamepad (standard mapping), touch (virtual stick plus 3 buttons) |
| Abstraction | Every device maps to one shared **Action State** read each tick: move (2D, 0–1 magnitude), sprint, pass, shoot (hold = charge), tackle/switch, super |
| Keys | Mapped by physical key position, not by letter, so layouts like AZERTY still work. All keys are cleared when the window loses focus |
| Buffering | Pass, shoot and tackle presses are buffered for **100 ms**. If the action is not possible on the press tick, it fires as soon as it becomes possible inside that window |
| Charge | Shot charge fills over **0.9 s**. Releasing at 85–100% counts as the "sweet zone", which mirrors the slice's timing idea |
| Dead zone | Gamepad stick radial dead zone 0.15, rescaled so movement starts smoothly |
| Touch | Shown automatically on coarse-pointer devices. The stick floats where the thumb lands; buttons are at least 64 px |
| Remapping | Every action can be rebound in Settings. Bindings are stored in the save file (D.6) |
| Replay hook | The Action State per tick is the only input the simulation sees, so recorded input streams replay matches exactly (A.7–A.8) |

## C.2 Player Movement

| Parameter | Value | Why |
|---|---|---|
| Jog speed | 5.5 m/s | Crosses the 40 m pitch in about 7 s |
| Sprint speed | 7.5 m/s (arcade cap 9 m/s with power-up) | Crossing in about 5 s, inside the 4–8 s readability band |
| Time to top speed | ≤ 0.15 s | Instant response; arcade feel |
| Stop time | ≤ 0.2 s | No "ice skating" |
| Turn rate | 720°/s jogging, 480°/s sprinting | Sprinting commits you, which creates a skill trade-off |
| Sprint stamina | 3 s of sprint, refills in 4 s | Stops endless sprinting and creates rhythm |
| With ball | Speed ×0.92 | Defenders can catch up, so tackles matter |
| Collision body | Capsule, radius 0.4 m | Players slide around each other instead of sticking |

Movement is along the camera's fixed screen axes (the camera never rotates by itself, C.8), so "up" on the stick always means "up the screen".

## C.3 Open-Play Ball Physics

Same ball module as the slice (B.4), with three additions:

| Addition | Specification |
|---|---|
| Ground rolling | Rolling friction slows the ball steadily. A firm pass travels about 18 m before stopping |
| Dribble attachment | When a player owns the ball, it is kept 0.6 m ahead of their feet with a soft spring and taps forward every 0.35 s. It is never glued: a tackle or a hard turn can knock it loose |
| Walls (arcade boards) | Pitch is enclosed by boards. Ball restitution off boards 0.7. No throw-ins, which keeps the flow non-stop |
| Swept collision | Any ball movement longer than the ball's radius in one tick is checked as a sweep, so the ball never tunnels through a post or player at 30 m/s |
| Possession | The nearest player within 1.0 m whose body faces the ball within 100° gains possession. Ties go first to the player who already held possession on the previous tick; if neither did, to the one facing the ball most directly |

## C.4 Passing, Shooting and Tackling

| Action | Rule |
|---|---|
| Pass | Tap to pass. The target is the teammate with the best score inside a 60° cone in the stick direction. The score blends angle and distance and is lowered if an opponent is in the lane. Pass speed scales with distance (12–22 m/s) |
| Through ball | Hold pass for 0.25 s. The pass is aimed at where the receiver will be in 0.8 s |
| Shot | Hold to charge, release to shoot. Power maps to 14–30 m/s (the same range as the slice). Aim uses the stick direction plus auto-aim of up to 8° toward the nearer post |
| Shot accuracy | Uses the slice's wobble bands: sweet-zone release 0.1 m, good 0.35 m, poor 0.8 m |
| Tackle | Standing tackle reaches 1.2 m. The active window is **~200 ms**. A clean tackle takes the ball. A tackle that hits the player first causes a foul and a short stun |
| Stun | Maximum **0.6 s** (GDD), with a visible stun icon and colour flash |
| Tackle cooldown | 0.8 s, so you cannot spam tackles |
| Fairness | Hit boxes for tackles are slightly smaller than the visible leg. Pickup and receive boxes are slightly larger. Players forgive the game when it errs in their favour |

## C.5 Team AI and Keeper in Open Play

**Field players** use the same utility-scoring approach as the shootout CPU (B.6), with a short list of options scored every 0.2 s:

| Role state | Options scored |
|---|---|
| Attacking with ball | Dribble toward goal, pass to the best teammate, shoot, shield |
| Attacking without ball | Make a run into space, offer a short pass, hold width |
| Defending | Press the ball carrier, mark the nearest open attacker, block the passing lane, return to position |

Formation slots (one forward, two flexible) give each AI a home position that shifts with the ball. Difficulty changes reaction time (0.35 s → 0.15 s), decision noise, and how often the AI picks the best option. It never changes physics. The AI must play by the same rules as the human.

**Open-play keeper** reuses the slice keeper module (B.5): 6 dive zones, reach 2.6 m, dive time 0.45 s. It adds positioning on the line between ball and goal centre, coming off the line for through balls, and a quick distribution after a catch. Super-shots are saved about **35%** of the time (GDD), so they feel powerful but not automatic.

## C.6 Match Rules and Flow

| Rule | Specification |
|---|---|
| Length | Default 3 minutes; options 2 or 4 minutes |
| Kickoff | After each goal; the conceding team kicks off |
| Out of play | None (boards); the ball is always live |
| Fouls | A foul tackle gives a free kick from that spot after a 1 s pause |
| Draw | Golden goal for 60 s, then the **PK shootout from the slice**. This reuses the slice's state machine as-is |
| States | Title → Team Select → Kickoff → Playing → Goal (celebration plus replay) → Kickoff … → Full Time → Results. Pause can be entered from any live state |
| Pause | Freezes the simulation, input, timers and audio together. Losing tab focus pauses automatically |

After every goal, the replay buffer (B.9) plays the last 6–8 s automatically from a broadcast camera, with slow-motion around the strike. Any key skips it.

## C.7 Super-Shot, Comeback and Power-Ups

| System | Specification |
|---|---|
| Super meter | Fills from passes completed (+4%), tackles won (+6%), shots on target (+8%) and saves (+8%). A full meter allows one super-shot |
| Super-shot | Speed 32 m/s with a visible trail and a camera kick. Keepers save it about 35% of the time |
| Comeback | When a team is **2 or more goals behind**, its meter gains are raised by **+15%**. This is visible to the player as a glowing meter, so it feels earned rather than hidden help |
| Power-ups (optional mode) | Spawn every 30 s at fixed points: Speed (+20% for 6 s), Magnet Touch (wider pickup for 8 s), Giant Keeper (keeper reach +25% for 8 s). Off in Ranked and the Daily mode |
| Rule | No power-up changes the core physics constants. Each one changes one clearly visible stat for a short time |

## C.8 Camera

| Item | Specification |
|---|---|
| Model | Broadcast side-on view, raised about 18 m and pulled back, FOV 50°. It follows the ball with damping (smooth catch-up at 8–12 per second) |
| Framing | Keeps the ball and nearest attacker in view and looks a little ahead in the direction of play |
| Rotation | Never rotates by itself. Screen axes stay fixed for the whole match |
| Goal moments | Short zoom on the scorer, then the replay camera |
| Shootout | Uses the slice's behind-the-shooter camera (B.8) |
| Collision | The camera stays above the boards and never clips into the stands |

## C.9 Online Multiplayer (Later Phase)

Online play is **not** in the first release plan. The architecture keeps it possible because the simulation is fixed-step, deterministic and driven only by input (A.6–A.7).

| Option | How it works | Pros | Cons | Fit |
|---|---|---|---|---|
| **Rollback netcode** (peer-to-peer or relayed) | Each side predicts the other's input, then rewinds and re-simulates when the real input arrives | Feels instant; ideal for 1v1 shootouts | Needs perfect determinism across browsers; re-simulating 3v3 costs CPU | **Best for online PK shootouts (first online feature)** |
| **Authoritative server** | The server runs the match and clients send input and receive state | Cheat-resistant; tolerates small differences between devices | Needs servers and running costs; adds latency, which needs client prediction | **Best for 3v3 online matches** |
| Lockstep | Everyone waits for everyone's input every tick | Simple | Lag hurts everyone | Not recommended |

**Plan:** online PK duels using rollback first (small state, one ball, two players), then 3v3 on an authoritative server. Before any online work, the cross-browser determinism test (E.1) must pass on the full device matrix.

---

# PART D — CROSS-CUTTING SYSTEMS

## D.1 Rendering and Art Pipeline

| Item | Specification |
|---|---|
| Format | glTF binary (.glb) for every model; one file per asset family |
| Materials | Physically based (base colour, normal, roughness, plus metalness and ambient occlusion where useful) |
| Lighting | HDRI environment for reflections; one shadow-casting key light tight to the play area; a fill light and a rim light; light fog for depth |
| Colour pipeline | sRGB output, filmic tone mapping at exposure about 1.0, one subtle bloom pass for emissive highlights only |
| Textures | Maximum 2K; compressed GPU formats where the browser supports them |
| Level of detail | 3 levels for players (near, mid, far); crowd as instanced low-poly figures and billboard cards |
| Crowd | Instanced meshes with per-instance colour and animation offset, so thousands of fans cost a few draw calls |
| Pitch | Tiled grass texture at real-world scale with stripe mask and line decals; decals lifted slightly off the grass to prevent flicker |
| World edge | Stadium bowl, roof and skyline backdrop; the view never shows the end of the world or empty space |
| Asset sources | Free licensed (CC0) assets first, then generated, then custom-made. Every asset is listed with source and licence in an asset register |

### WebGL context loss
Browsers can take the GPU context away at any time — a background tab, a driver reset, a laptop switching graphics chips — which fires `webglcontextlost`. The game treats this as a first-class event, not a crash:

| Step | Behaviour |
|---|---|
| On context lost | Cancel the default event, **pause the game** (same path as tab-hidden in A.7) and show a brief "restoring graphics" overlay. The **simulation state is untouched** because it lives in plain CPU data, not on the GPU |
| While lost | No rendering is attempted; the fixed-step loop stays paused so no ticks are lost or fast-forwarded |
| On context restored | Rebuild all GPU resources (textures, meshes, shaders, render targets) from the still-cached CPU-side asset data, then resume exactly where the simulation paused |
| If restore fails | Fall back to the LOW tier (D.2); if even that fails, show a friendly reload prompt rather than a blank canvas |

Because the simulation never depended on GPU state, a context loss costs the player a moment of time, never a lost kick, score or Daily attempt.

### Phased asset loading
Loading is split into phases so the first-playable screen appears fast (the under-3 s / under-15 MB budget in D.3) and heavier art streams in afterwards:

| Phase | Loaded | Goal |
|---|---|---|
| 1 — First playable | Core shaders, the ball, the goal frame, one keeper and one shooter, the essential HUD and one audio bank | Reach the title and a playable kick in under 3 s, within the 15 MB slice budget |
| 2 — Full fidelity | High-resolution textures, remaining personalities, crowd instances and chants | Streamed in the background and swapped in without interrupting play |
| 3 — On demand | Replay-only cameras, celebration extras and cosmetic variants | Fetched the first time they are actually needed |

If a later phase has not finished when it is needed, the game uses the Phase 1 stand-in (for example a lower-resolution texture) until the full asset arrives, so play never blocks on a download.

## D.2 Quality Tiers

Two tiers, decided before the renderer starts:

| Setting | HIGH (default on devices with a real GPU) | LOW (software renderers and weak devices) |
|---|---|---|
| Render scale | Device pixel ratio up to 2 | Half resolution, upscaled (HUD stays sharp) |
| Large surfaces (pitch, stands) | Full physically based materials | Simple colour-map materials |
| Environment reflections | On for everything | On only for players and ball |
| Post-processing | Composer with bloom | None; renders directly |
| Shadows | Soft shadow map | Off; soft blob shadow under each player and ball |
| Anti-aliasing | On | Off |
| Gameplay, controls, HUD | Identical | Identical |

**Choosing the tier:** a URL setting wins; otherwise the player's saved choice in Settings; otherwise automatic detection (software renderer → LOW). The game can also step down once if frame time stays above budget for 5 s, and tells the player it did.

## D.3 Performance Budgets

| Budget | Target |
|---|---|
| Frame rate | **60 fps** desktop, **30 fps** minimum mobile |
| Draw calls | ≤ 300 |
| Triangles on screen | ≤ 500,000 |
| Texture size | ≤ 2K each |
| GPU memory | ≤ 256 MB on mobile |
| First load | Under **3 s** to the title screen on broadband; the slice download under 15 MB |
| Garbage | No memory allocation inside the frame loop; memory counters flat across 10 restarts |
| Simulation | Full 3v3 tick under 2 ms on a mid-range phone |

Budgets are checked automatically in CI performance scenes (E.2). A build that breaks a budget is flagged before it ships.

## D.4 Audio Architecture

| Item | Specification |
|---|---|
| Buses | Master → Music, SFX, Crowd, UI, Commentary stingers (each with its own volume) |
| Start | Audio starts on the first player click, as browsers require |
| Crowd engine | Layered loops (murmur, chant, roar) blended by a "tension" value from the match (score gap, time left, shootout pressure 0–3) |
| Ducking | Music lowers during goals and replays; crowd swells |
| Variation | Every common sound has 3–5 variants with small pitch randomness so it never sounds repetitive |
| Spatial | Ball and player sounds placed in 3D; crowd and UI are not |
| Mute | One-touch mute; volumes saved |

## D.5 UI Architecture

| Item | Specification |
|---|---|
| Technology | HTML/CSS overlays on top of the 3D canvas (sharp at any resolution, easy to translate) |
| Screens | Title, Mode Select, Team Select, HUD, Pause, Results, Settings, Daily Penalty, Practice |
| HUD in match | Score, timer, super meter, possession indicator, active power-up |
| Readability | Minimum text 14 px body, 12 px labels, 28 px key numbers; dark translucent backing behind text over the scene |
| Flow | Every screen reachable by controller, keyboard and touch; focus is always visible |
| Localisation | All text comes from string tables; layouts allow 30% longer text |
| State | UI reads game state and sends player intents through the event bus (A.9); it never changes the simulation directly |

## D.6 Save Data, Versioning and Migration

| Item | Specification |
|---|---|
| Storage | Browser local storage for the first release; one record per profile |
| Contents | Settings, key bindings, quality tier, unlocks, best streaks, Daily Penalty history, statistics |
| Version field | Every save carries a schema version number |
| Migration | On load, older saves pass through migration steps one version at a time (v1 → v2 → v3). A failed migration keeps a backup copy and starts fresh, never crashes |
| Integrity | A checksum detects corrupted saves |
| Cloud (later) | Optional account sync uses the same record format |

## D.7 Telemetry and Privacy

| Event | Linked GDD KPI |
|---|---|
| session_start / session_end (length) | Session length ≥ 15 min (slice gate) |
| shootout_end (result, rematch chosen) | Rematch rate ≥ 60% |
| shot_taken (timing band, zone, outcome) | Conversion 65–80% |
| keeper_save (zone, personality) | Personality balance |
| daily_attempt | Daily return rate |
| feel_survey (1–10) | Feel score ≥ 8 |
| perf_sample (frame time, tier) | 60 / 30 fps budget |

**Privacy rules:** anonymous random install ID only; no names, emails or location. Analytics are off until the player agrees. Data is sent in small batches, and nothing breaks if sending fails. Players can turn it off at any time in Settings.

## D.8 Accessibility (Technical)

| Feature | Implementation |
|---|---|
| Colour-blind modes | Team colours plus shape/pattern markers; three palettes (protan, deutan, tritan) |
| Timing assist | Widens the shot timing windows (perfect 120 → 180 ms, good 250 → 350 ms); shown on the results screen to keep it honest |
| Reduced motion | Turns off camera shake, slow flashes and strong zooms |
| Hold vs toggle | Charge and sprint can be set to toggle instead of hold |
| Remapping | All controls (C.1) |
| Subtitles and captions | Commentary stingers and important sounds have on-screen captions |
| Text size | 100–150% scaling |
| One-hand play | Optional layout that puts every action on one side |

## D.9 Debug and Tuning Tooling

| Tool | Purpose |
|---|---|
| Tuning panel | Live sliders for every value in TuningConfig (B.13); changes can be exported as a new config file |
| Debug overlay | Ball path prediction, hit boxes, AI option scores, keeper read zone, frame-time graph |
| Time controls | Pause, step one tick, slow motion ×0.25 |
| Scenario loader | Jump straight to "sudden death round 7", "keeper vs Cannon", "2 goals down with 30 s left" |
| Input recorder | Records and replays input streams for bug reports and determinism tests |
| Telemetry viewer | Local view of the events above before they are ever sent |

All debug tools are removed from player builds.

---

# PART E — DELIVERY

## E.1 Testing Strategy

| Layer | What it covers | When |
|---|---|---|
| Rule tests | Shootout rules (early finish, sudden death, ABAB order), scoring, fouls, timers, meter maths | Every change |
| Deterministic replay tests | Recorded input streams must produce the identical result fingerprint (A.7) | Every change |
| Cross-browser determinism | Same recordings on Chrome, Firefox, Safari, mobile browsers | Nightly; required before online work |
| Play-path tests | Automated runs that start a game, win, lose, pause, restart and check the state | Every build |
| Performance scenes | Fixed camera scenes measuring draw calls, triangles, frame time per tier | Every build |
| Soak | 2-hour automated session; zero crashes, flat memory | Nightly |
| Device matrix | High-end desktop, mid laptop, low-end laptop, mid Android, iPhone, tablet | Each milestone |
| Playtests | Real players with the feel survey and KPIs (D.7) | Each slice step from S8 and at the gate |

## E.2 Build, Continuous Integration and Deployment

| Stage | Description |
|---|---|
| Build | Bundled, minified, content-hashed files; assets compressed |
| Check | Rule tests, replay tests, play-path tests and budget checks must pass before merge |
| Preview | Each change gets its own preview link for review and playtests |
| Release | Static hosting behind a CDN; HTML never cached, hashed assets cached long-term |
| Rollback | Previous release kept; one-step rollback |
| Versioning | Build number shown on the title screen and attached to every telemetry event and bug report |

## E.3 Risk Register

| Risk | Likelihood | Impact | Owner | Early-warning trigger | Mitigation |
|---|---|---|---|---|---|
| Shot feel not satisfying | Medium | High | Design lead | Playtest feel score trending below 8; testers describe shots as "floaty" or "mushy" | Slice first; tuning panel; feel score gate ≥ 8 |
| Keeper feels unfair (too good or too dumb) | Medium | High | Gameplay engineer | Telemetry conversion outside the 65–80% band; testers blame the keeper, not themselves | Visible tells, 6 zones, personality balance via telemetry |
| Mobile performance | High | High | Tech lead | Any device in the matrix dropping below its fps floor in CI budget checks | LOW tier, budgets in CI, device matrix every milestone |
| Determinism breaks across browsers | Medium | Medium (High for online) | Tech lead | Nightly cross-browser fingerprint mismatch on any seed | Fixed step, fingerprints, nightly cross-browser test (A.8) |
| Physics tuning and target conversion pull apart | Medium | High | Design lead + gameplay engineer | S7.5 Monte Carlo sweep lands outside the 65–80% band for believable physics values | Treat conversion as the design target and physics constants as the knobs; re-tune constants, not the target; escalate to a design review if no believable physics hits the band (B.14 S7.5) |
| Scope creep into full game before gate | Medium | High | Producer | Part C tasks appearing in sprint boards before the gate is signed | Hard gate rule (B.15); nothing in Part C starts early |
| Open-play AI feels robotic | Medium | Medium | Gameplay engineer | Playtesters predicting AI moves; AI clustering or ignoring space | Utility scoring with noise, tuning scenarios, playtests |
| Asset licensing problems | Low | High | Producer | Any asset entering the build without a source and licence row | Asset register with source and licence for every file |
| Players churn after the novelty | Medium | High | Design lead | Rematch rate or day-2 return trending down in playtests | Daily Penalty, streaks, personalities, rematch flow (GDD psychology chapters) |

## E.4 Milestone Plan

| Phase | Content | Indicative effort (small team) | Exit criteria |
|---|---|---|---|
| **Phase 1 — PK Slice** | S1–S12 (B.14): loop, ball, shot input, keeper, personalities, shootout rules, juice, replay, audio, HUD, Daily/Practice, polish | ~6–8 weeks | All acceptance tests pass |
| **Gate** | B.15 review with playtest data | ~1–2 weeks | ≥15 min sessions, ≥60% rematch, feel ≥8, 65–80% conversion, 60/30 fps, zero crashes in soak |
| **Phase 2 — Core Match** | C.1–C.4, C.6 with simple AI | ~4 weeks | 3v3 playable start to finish; draw goes to the slice shootout |
| **Phase 3 — Smart Match** | C.5 team AI, C.7 super and comeback, C.8 camera polish | ~4 weeks | AI difficulty levels feel distinct in playtests |
| **Phase 4 — Production** | D.1–D.9 complete, full art, accessibility, telemetry | ~5 weeks | All budgets met on the device matrix |
| **Phase 5 — Launch** | E.1–E.2 complete, release candidate, soak | ~2 weeks | Release checklist signed off |
| **Phase 6 — Online (later)** | C.9: rollback PK duels, then server 3v3 | Deferred — scoped after launch | Cross-browser determinism green |

(Effort figures are indicative planning ranges for a small team, not commitments; they assume the PK slice is built before any full-match work and that the gate is passed before Phase 2 begins.)

## E.5 Traceability Matrix (GDD → TDD → Framework)

| GDD feature | TDD section | Framework section |
|---|---|---|
| PK Shootout first slice (Ch. 3) | Part B (B.1–B.15) | Part 3 shooting, keeper and AI systems; Part 5 milestones |
| Shot timing and aim | B.3, B.13 | 3.x Shooting system |
| Keeper and tells | B.5 | 3.x Goalkeeper system |
| Five CPU personalities | B.6 | 3.x AI system |
| Best-of-5, sudden death | B.7 | 3.x Match rules |
| Juice (hit-stop, slow-mo, shake) | B.8 | 3.x Game feel / juice |
| Instant replay | B.9, C.6 | 3.x Replay system |
| Daily Penalty and Practice | B.12 | 3.x Modes / progression |
| 3v3 matches | C.1–C.6 | Part 3 movement, ball, passing, AI |
| Super-shot and comeback | C.7 | 3.x Special moves |
| Accessibility | D.8 | Part 6 / Appendices |
| Performance targets | D.2, D.3 | Part 2 architecture, Part 6 |
| KPIs and gate metrics | D.7, B.15 | Part 6 testing |

(Framework section numbers marked "3.x" refer to the matching system section in Part 3 of the framework, sections 3.1–3.23.)

## E.6 Technical Glossary

| Term | Plain meaning |
|---|---|
| Fixed step / tick | The game updates its rules 60 times a second, always the same size step |
| Interpolation | Smoothly drawing between two ticks so motion looks fluid |
| Deterministic | Same inputs always give the exact same result |
| Fingerprint | A short code summarising the game state, used to check two runs match |
| Event bus | A message board systems use to tell each other what happened |
| Utility AI | The AI scores each option and picks one, with a bit of randomness |
| Hit-stop | A tiny freeze on impact that makes hits feel strong |
| Draw call | One instruction to the graphics card; fewer is faster |
| LOD | Simpler versions of a model used when it is far away |
| Instancing | Drawing many copies of one model in a single draw call |
| Quality tier | HIGH or LOW visual settings chosen per device |
| Rollback | Online method that predicts, then corrects, the other player's input |
| Authoritative server | A server that decides the true game state |

## E.7 Change Log

| Version | Date | Change |
|---|---|---|
| TDD v1.0 | 12 Oct 2026 | First release. PK Shootout slice fully specified as the first build (Part B). Full-game modules, cross-cutting systems and delivery plan added. Aligned with Master GDD v1.1 and the framework |
| TDD v1.1 | 12 Oct 2026 | Hardening pass resolving eight review items: added an explicit run-up phase to the shot state machine and timings (B.3, B.5, B.7); added commit-then-reveal hidden-information handling for Hot-Seat duels (B.11); documented how cross-browser determinism is actually achieved (A.8) with downstream cross-references renumbered (A.9, C.1, D.5); filled six missing tuning values — CPU keeper reaction times, human-keeper latency note, air drag, curve profile, catch-vs-parry threshold, rolling friction (B.4, B.5, B.13); added touch controls, WebGL context-loss recovery and phased asset loading (B.3, D.1); added an S7.5 headless Monte Carlo conversion sweep (B.14) and sample-size/confidence rules for the gate (B.15); added owner and early-warning columns plus a physics-vs-conversion risk to the risk register (E.3) and indicative effort to the milestone plan (E.4); clarified the possession tie-break (C.3). Aligned with Master GDD v1.2 |

*End of Technical Design Document. Version 1.1.*
