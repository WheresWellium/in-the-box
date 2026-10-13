# STRIKER RUSH — Rigging & Animation Mastery Bible
### Technical-art specification for the PK Shootout first vertical slice
### Companion to: Master GDD v1.1, Technical Design Document v1.0, PK Slice Asset & Resource Manifest, and the Arcade Soccer Three.js Framework

> **This document contains no code.** It is the senior-level craft standard for rigging, skinning, animation, collision mapping and interaction authoring for the penalty-shootout slice. It is written to be handed directly to character artists, riggers, animators, and the gameplay/technical-art engineer so that the rigs and animations are built **right the first time** — smooth, readable, physically honest, and perfectly in sync with the simulation described in the TDD.

---

## Director's Charter — the standard we are holding

I have shipped characters and systems across three console generations as a 3D generalist and as a systems and architecture lead. The lesson that matters most for a slice like this is simple and unforgiving: **in an arcade penalty game the camera lives on the two characters and the ball.** There is nowhere to hide. A sticky foot plant, a hand that passes through the ball, a dive that visibly cheats toward the save, a celebration that pops — any one of these reads as "cheap" instantly, and no amount of lighting or audio rescues it. The rig and the animation set are therefore not "art dressing" bolted onto the gameplay; in this slice they **are** the gameplay surface.

"One shot" success is achievable here, but only because the scope is finite and knowable. There are exactly two hero characters, one ball, one goal, and a crowd that never needs to be examined closely. The entire interaction vocabulary is: aim, build power, add curve, strike, fly, and either beat or be beaten by a six-zone keeper. That is a closed set. If we specify every clip, every collision volume, every contact marker, and every blend transition **before** anyone opens Blender, and we agree the acceptance test for each one up front, then the work converges instead of thrashing. This bible exists to remove the ambiguity that causes re-work.

Five non-negotiables govern everything below.

**What you see is what collides.** The TDD states it plainly for the keeper — "hand volumes follow the dive animation exactly, so what the player sees is what collides." We extend that to the whole slice. The ball, the gloves, the posts, the net and the shooter's foot interact through collision volumes that are **driven by the animated pose**, never by a separate invisible approximation that drifts from the art. A save that the eye reads as a save must *be* a save in the simulation, and a goal the eye reads as beating the glove must *be* a goal.

**The simulation owns truth; animation serves it.** The ball's flight, the goal/no-goal decision, the save/parry outcome and the timing grade are all decided by the deterministic simulation (TDD A.6–A.8, B.3–B.7). Animation visualises those decisions frame-accurately. We never let a pretty animation change the result, and we never let the result produce an ugly pose. The reconciliation between the two is engineered deliberately (Sections 6–8), not left to chance.

**Readability beats realism, always.** This is arcade football at an 8-metre penalty spot, not a broadcast sim. Silhouettes must read in a wide shot in under a fifth of a second. Tells must be legible but honest. Strike types must be distinguishable by body shape alone. We exaggerate where it aids reading and we restrain where exaggeration would lie about the outcome.

**Determinism extends to animation selection.** The same seed and the same inputs must produce the same visible performance (TDD A.8). Clip choice, mirroring, variation picks and procedural offsets that affect gameplay-relevant poses are driven from the seeded random source, so a replay re-simulates identically and a Daily Penalty looks the same for every player.

**Every clip ships clean.** The final GLB carries deformation bones and approved actions only — no control rig, no widgets, no hidden meshes, no unused library takes. A clean rig is not housekeeping; it is what keeps us inside the 15 MB slice budget and the per-frame CPU budget, and what makes retargeting and debugging sane.

---

## 1. The single skeleton standard (the source of truth)

Nothing in this slice costs more, if it is wrong, than an inconsistent skeleton. Two characters, dozens of clips, retargeted motion from several sources, pose-driven colliders, and a replay system that re-feeds recorded poses — all of it assumes one agreed skeleton. We lock it first and we never quietly change it.

### 1.1 One humanoid convention for both heroes

The shooter and the keeper share **one deformation skeleton convention**: identical bone names, identical local bone orientations (axis roll), identical hierarchy, the same rest/bind pose family, the same world scale, and the same export rules. Their meshes and proportions may differ — a keeper may be taller and heavier — but a clip authored or retargeted on one must drop onto the other with only proportion-driven cleanup, never a renaming or re-axis exercise.

| Convention | Standard for this slice | Why it matters here |
|---|---|---|
| Units & scale | 1 Blender unit = 1 metre; characters authored at true arcade scale (penalty spot 8 m from the line, reach 2.6 m) | Collision volumes, reach maths and the ball's flight all live in metres (TDD B.3–B.5). A mis-scaled rig silently breaks the save geometry. |
| Up axis / forward | Z-up in authoring, exported to glTF's Y-up convention via the exporter's standard transform; forward is -Z in engine space | A single agreed transform removes the "character lies on its back / faces backward" class of import bugs. |
| Bind pose | Relaxed A-pose (arms ~30–45° from the torso), not a stiff T-pose | The keeper's arms live in a ready-guard position; an A-pose bind gives cleaner shoulder deformation through the full dive-reach range than a T-pose. |
| Naming | One documented convention, side-suffixed (…_L / …_R), human-readable, no auto-generated hashes | Retargeting maps, mirroring, and pose-driven collider binding all key off names. One typo in a hand bone name breaks a save volume. |
| Bone roll | Documented per-bone local axes, consistent left-to-right | Curve leans, additive tells and reach layers are authored as rotations on specific axes; inconsistent roll makes a "lean left" clip twist instead. |
| Frame rate | Author at 30 fps baseline, with the physics-critical strike and dive windows reviewed at 60 fps | The sim runs a fixed step with interpolation (TDD A.7). Contact frames must land cleanly on the tick grid; authoring and sim cadence must agree. |

### 1.2 Bone budget and hierarchy

A clean humanoid for this slice needs roughly **55–75 deformation bones** per character. That is enough for believable spine, shoulder, hand and foot work in close replay, and lean enough to stay inside the per-frame skinning cost on a mid-range phone (TDD D.3). Spend the budget where the camera looks: spine and chest (for strike torque and dive arc), clavicles and shoulders (for the keeper's extreme reach), and feet and toes (for the shooter's plant and contact). Starve the budget where it never shows: no facial rig beyond a couple of optional jaw/brow bones used only in the results close-up, minimal finger articulation (a curl per hand is plenty — gloves and a ball hide the rest).

The hierarchy is standard and non-exotic: a root at the floor, a hips/pelvis driver, a three-to-four-joint spine to chest and neck to head, clavicle-shoulder-elbow-wrist-hand per arm with one or two forearm twist bones, and hip-knee-ankle-ball-toe per leg with one thigh and one shin twist bone. Twist bones are mandatory on the forearms and thighs: the keeper's dives and the shooter's follow-through put the limbs through large axial rotation, and without twist distribution the elbows and knees "candy-wrap" — the single most common amateur deformation failure, and exactly the kind the replay camera magnifies.

### 1.3 Deformation rig versus control rig

Riggers build whatever control rig they like — IK/FK arms and legs, pole targets, foot rolls, spine controllers, reverse-foot setups, space switches. That rig is a **workshop tool** and it stays in the working files. What leaves the building is the **deformation skeleton only**, with motion baked onto the deformation bones. This separation is not negotiable because the engine, the replay buffer and the pose-driven colliders all read the deformation skeleton; a shipped control bone is dead weight at best and a source of non-determinism at worst. The export step bakes, strips, and validates (Section 16).

---

## 2. Skinning & deformation mastery

Skinning is where "AAA" is won or lost on characters this exposed. The dives and strikes push the shoulders, hips and spine to the edge of their range, and the replay slow-motion (×0.35, TDD B.8) gives the player a long, unhurried look at any collapse.

### 2.1 Weighting standards

Cap skin influences at **four bones per vertex** — the glTF/engine-friendly maximum and plenty for a stylised arcade character. Weights are normalised, with no stray micro-weights from distant bones (a classic cause of a shoulder vertex twitching when the opposite hand moves). Joints get smooth, anatomically plausible falloff, not a hard 50/50 seam. The problem zones that must be weighted and then **stress-tested in the actual extreme poses** are: the shoulder and clavicle through the keeper's full high-reach; the hip and waist through the low dive and the shooter's plant-and-swing; the knee through the deep plant; the elbow through the parry; and the ankle/toe through the contact frame.

### 2.2 Corrective shapes where the budget allows

A small number of **corrective (driven) shape keys** on the shoulder and hip rescue the extreme poses without adding bones or runtime cost in engine — they are baked into the clips. Reserve them for the three or four poses the camera dwells on: the top-corner save stretch, the low diving save, and the power-strike plant. Do not scatter correctives everywhere; each one is authoring and QA surface area, and most of the rig does not need them.

### 2.3 The keeper is the hard case — plan for it

Budget the keeper's skinning time at roughly double the shooter's. The shooter performs a repeatable, mostly forward action from a stable base. The keeper throws the whole body sideways and up, lands, and gets up, repeatedly, on both sides. Every one of the six dive zones, the parries, the landings and the get-ups passes through poses no idle ever shows. Weight the keeper **to the poses, not to the rest pose** — load the dive clips during weighting and paint while scrubbing the extremes, not the bind.

---

## 3. Retargeting & motion fidelity

The manifest fixes the sourcing policy and licences (Mixamo for general bipedal motion with per-clip approval, Blender as the primary retargeter, Rokoko/DeepMotion/ActorCore as fallbacks, football-specific motion custom or commissioned). This section fixes the **fidelity standard** so retargeted motion does not arrive as subtly-broken mush.

### 3.1 The retarget-to-ship path

Every externally sourced clip travels the same road: import onto the source skeleton, retarget onto the project deformation rig with **uniform scale and a verified source-to-target bone map**, then **bake** to the deformation bones, then **clean** (remove jitter, fix foot/hand contacts, re-seat the root, trim to the agreed in/out poses), then **validate** against the handoff standard (Section 14), then export. Motion that cannot survive cleanup to our quality line is rejected, not shipped "because it was free." The seeded-determinism rule means the final baked clip is the artefact of record; we never retarget live at runtime.

### 3.2 The distortion checklist

Retargeting fails in a handful of predictable ways, and a veteran checks for all of them before approving a clip: non-uniform scale between source and target (produces limb-length pops), a mismatched rest pose (bakes a permanent offset into every frame), wrong bone-roll mapping (turns a clean lean into a twist), root-motion leakage (the character slides because the source had baked translation we did not want), and foot/hand sliding where contact should be locked. Each of these is cheap to fix at the clip stage and ruinous to discover after fifty clips are "done."

### 3.3 What must be original

Treat as **custom/commissioned/recorded from day one**, not as a retarget hope: all six keeper dive zones, the parries and blocks, the football strike variants with their specific foot-ball contact frames, and the tells. General-purpose motion libraries do not contain honest six-zone goalkeeping or arcade penalty strikes, and approximating six dives by scaling one side dive is explicitly forbidden (manifest 3.4) — high, mid and low saves have different launch, hand path, torso angle and landing, and the collision system reads all of them.


---

## 4. Collision architecture — "what you see is what collides"

This is the heart of the slice and the section to get perfect. The player's entire sense of fairness rests on the ball interacting with exactly the shapes the eye sees. The TDD already specifies the collider families (B.4); this section specifies **how the animation and the colliders are bound together** so they never drift.

### 4.1 Two collider layers, one driven by the pose

Think of collision in this slice as two cooperating layers.

The **static/world layer** never moves: the two posts and the bar (cylinders), the goal-line plane, the net soft-volume behind the line, the ground plane, and the out-of-play box beyond the goal and sidelines. These are authored once, in metres, locked to the goal and pitch geometry, and are the easy half.

The **pose-driven layer** is the keeper's hand, arm and body volumes and the shooter's strike foot. These volumes are **parented to, and follow, specific deformation bones**, so when the animation moves the glove, the collider that can save the ball moves with it, frame for frame. This is the mechanism that delivers the TDD's promise that hand volumes "follow the dive animation exactly." The binding is by bone name (Section 1.1), which is why the skeleton standard is the first thing we lock.

### 4.2 The keeper collider rig

The keeper carries a compact set of primitives, each bound to a bone, each sized once and then trusted:

| Volume | Primitive | Bound to | Role in the save decision |
|---|---|---|---|
| Glove, left / right | Sphere (or short capsule) | Left / right hand bone | The primary save surface. Its centre tracks the hand; its radius is the "reach" the eye reads. |
| Forearm, left / right | Capsule | Elbow→wrist | Catches deflections off the arm on mid saves. |
| Upper body / chest | Capsule | Chest bone | Central catches and blocks near the torso (TDD B.4 "catch on slower shots near the body"). |
| Lower body / legs | Capsule(s) | Hips / shin | Low central leg blocks. |

Because every volume is bound to a bone, the six dives automatically present six different, honest reach envelopes — a high-left dive lifts the left glove into the top corner, a low-right dive drops the right glove to the post base — with no per-zone collider scripting. The reach number the design depends on (**2.6 m at full stretch**, TDD B.5) is a property of the dive **pose plus the glove radius**, so the animators and the technical artist must co-own it: the pose is authored until the glove volume reaches 2.6 m at the full-stretch frame, and that frame is marked (Section 13). If the art and the number disagree, we change the art, because the rule is what-you-see-collides.

### 4.3 The shooter's foot and the contact authority

The shooter's strike foot carries a small sphere bound to the kicking foot/toe bone, but — and this is the subtlety that separates a clean build from a janky one — **the foot collider does not decide the shot.** The shot's launch values are solved by the shot model at release (TDD B.3), and the ball is launched on the **contact frame marker** inside the strike clip (Section 13), not by a physical foot-ball overlap test. The foot volume exists only for the rare presentation case and to keep the plant honest. Letting a soft, animated foot volume physically "kick" a simulated ball is a well-known source of non-determinism and mush; we avoid it by making the contact marker authoritative and the foot visual.

### 4.4 The ball

The ball is a single sphere in both its visual and collision form — the one case where the collider can simply be the mesh radius. Its honesty comes from **swept collision** (TDD B.4): at up to 30 m/s the ball moves about half a metre per tick, so the simulation tests the whole swept segment each tick against posts, bar, keeper volumes and goal line. This is what guarantees a 30 m/s shot can never tunnel through a post or a diving glove — the single most important correctness guarantee in the slice, and the reason a "the ball went through his hands" bug can be designed out rather than chased.

### 4.5 Collider authoring discipline

Colliders are authored to the **silhouette the player reads**, then frozen. We do not fatten a glove volume to make saves feel better, or shrink it to make goals feel better — that is exactly the dishonesty the charter forbids, and players feel it even when they cannot name it. If saves feel too easy or too hard, we tune the **dive timing, reach distance and personality profile** (TDD B.5–B.6), which are honest, learnable levers, not the hidden collider size. Every pose-driven volume is reviewed in the extreme frames of its clip, because a glove sphere that is perfect at mid-dive can clip inside the forearm at full stretch if the pose and the binding were not checked together.

---

## 5. Ball interaction & contact authority

Every moment where the ball meets a character or the goal is a **scripted handshake** between the simulation and the animation, defined here so there is no guesswork.

### 5.1 The strike handshake

The player releases; the shot model produces the ShotInput and solves the launch (TDD B.3). The chosen strike clip plays. On the clip's **contact frame marker**, three things happen on the same tick: the ball is launched with the solved values, the BallContact event fires with the contact-quality grade, and the Juice Director freezes the frame with hit-stop (60 ms normal, up to 90 ms on a perfect strike, TDD B.8). The animation's follow-through then plays out purely as presentation while the ball flies under the simulation. The one hard requirement on the animator is that the **visual foot-ball contact must land on the marked frame** — if the foot visibly meets the ball two frames after launch, the strike looks dubbed. This is a per-clip acceptance test (Section 15).

### 5.2 The save, parry and catch handshake

While the ball is in flight, the keeper's pose-driven volumes sweep through space. The swept ball test reports the first contact (TDD B.4): a **parry** deflects the ball away with lost speed and fires the glove-burst VFX and parry sound; a **catch**, only on slower shots near the body, stops the ball and **attaches it to the catch-hand or chest bone** for the duration of the catch/landing clip, then it is dead. The attach-and-release timing is authored as markers in the catch clips (manifest calls for "ball attachment timing defined"): the ball parents on the catch-contact frame and the hands must visibly be on the ball at that frame. A catch where the ball snaps to the chest a few frames early is the catch equivalent of the dubbed strike.

### 5.3 The frame and net handshakes

A post or bar hit reflects the ball (restitution ~0.6) and fires the "ting" and the post-agony presentation. The net is a soft volume: on a goal the ball decelerates sharply and the **net mesh ripples** (Section 11.3), then the ball is dead. The net ripple is presentation only and must be driven from the ball's entry point and speed so the bulge appears where the ball actually hit the net — a centred ripple on a top-corner goal is an immersion break the replay will expose.

### 5.4 The timing guard

If a kick has not resolved within four seconds of contact, it resolves as a miss (TDD B.4). Animation must therefore never assume an outcome clip will be cued promptly; idle/neutral recovery states must be reachable from any flight state so the characters are never caught mid-blend when the guard fires.

---

## 6. Keeper six-zone dive system — the make-or-break mechanic

The six-zone keeper is the skill core of the shootout, and its animation set is the most demanding in the slice. The dive mechanic is **physics, not a dice roll** (TDD B.5): the keeper reaches only as far as the dive has progressed when the ball arrives, so fast top-corner shots beat reactive dives and slow central shots are saved. The animation must make that honest physics **legible**.

### 6.1 The six clips are six real performances

Low-left, mid-left, high-left, low-right, mid-right, high-right are six authored dives (plus the three central blocks — low, mid, high). They are **not** one dive mirrored and scaled. Each has its own launch direction off the standing base, its own hand path to its corner, its own torso angle, and its own safe landing. Left and right are cleaned independently even when they begin as mirrors, because real goalkeeping is slightly asymmetric and because the collision volumes must be verified per side. The acceptance bar for each: at the clip's full-stretch frame, the relevant glove volume reaches the 2.6 m envelope into the correct zone, with no floor penetration on the low dives and a safe, readable landing on the high ones.

### 6.2 Dive timing and the commit rule

The dive runs **0.45 s from standing to full stretch** (TDD B.5). An early dive is committed more than 0.3 s before contact and cannot be recovered; a reactive dive is committed after contact and is reach-limited. The animation system must therefore let the dive **start on command at the committed frame** and progress at the authored rate so the full-stretch frame lands when the sim expects it. A committed dive cannot change direction (TDD B.5) — so once a dive clip starts, it plays through; there is no mid-dive re-aim blend. This is a gameplay rule the animation honours by **not** offering a transition that would let a dive pivot.

### 6.3 The procedural reach layer — correction, not stretch

A small **additive reach layer** (Keeper_Reach_Extend_Left/Right in the manifest) lets the system nudge the glove the last few centimetres toward a ball that is a hair outside the baked pose, so near-misses feel earned rather than robotic. The hard limit, stated in the manifest and enforced here: this is a **small correction only; it never visibly stretches anatomy.** The layer adjusts within believable range; beyond that the ball beats the keeper, as designed. A reach layer that rubber-bands the arm to save an un-saveable shot destroys the learnable physics and is a bug, not a feature.

### 6.4 The tell system in the body

Before an early dive the keeper shows a **tell** — a lean, weight shift or glance — starting ~0.6 s before contact and lasting ~0.3 s (TDD B.6). Tells are **additive layers** over the ready idle (Keeper_Tell_* clips), so they can play on the neutral stance without committing the dive, and a **fake** tell blends toward one side and then the dive goes the other way. The craft requirement: a tell must be readable in a wide shot yet never so strong that it pre-announces the dive beyond the design's reliability (95% down to 60% by difficulty). Author the honest tell and the fake tell to the **same strength** so the fake is not given away by being weaker — the deception lives in direction, not intensity. In assist mode the HUD arrow mirrors the same moment (TDD B.6), so the tell's start frame is a marked event.

### 6.5 Landings, get-ups and reset

Every dive resolves into a landing and a get-up on its side (Keeper_Landing_*, Keeper_GetUp_*), and both must be fast and readable because the shootout cadence is brisk. No floor penetration on landing; no uncontrolled root slide on get-up. A dedicated **Keeper_Practice_Reset** returns the keeper to centre immediately for the Practice Range's rapid repetition. The get-ups must blend back to the ready idle from either side so the keeper is always ready for the next kick without a visible "settling" beat.

---

## 7. Shooter strike system — readable power, honest contact

The shooter's job is to make the player's aim-power-curve-timing choices **visible in the body** before the ball even launches, and to make the strike type legible by silhouette.

### 7.1 Aim, power and curve as additive feedback

The aim shifts (left/right/high/low), the power build, and the curve leans are **additive layers** over the neutral idle, so they compose: a player aiming high-left with heavy curve and near-full power shows a high-left body orientation, a left lean and a loaded, tense posture simultaneously, all blended over one idle. The power build supports a **variable hold duration** (the player holds to fill 0–100%) and must also honour reduced-motion mode by damping the visual tension while preserving the gameplay timing. The critical restraint: aim-shift clips must cue the target **without committing so hard that they pre-spoil the shot direction** for an observer — the shooter should look loaded and dangerous, not telegraph the exact corner, because against a human keeper the shooter's tell is part of the mind game but must stay within the design's readability, not hand the keeper a free save.

### 7.2 The run-up lock

The run-up (Shooter_Runup_Start, optional Shooter_Runup_Loop) carries an **exact timing marker for the player-control lock** (manifest 3.3): once the strike commits, input is locked and the clip plays to contact. The optional run-up loop exists only if a variable approach reads better than a fixed one; the manifest's own guidance is to eliminate it if a fixed run-up produces better contact. Favour the fixed run-up for the slice — it makes the contact frame deterministic and the timing meter honest.

### 7.3 Strike variants mapped to launch

The strike set — inside-left (left curve), inside-right (right curve), power (high central), placed-low, placed-high, plus mistimed-early and mistimed-late — is **selected to match the solved shot**, not chosen for looks. A heavy-curve left shot plays the inside-left strike; a full-power central shot plays the power strike with its strong follow-through and stable plant. The mistimed strikes give Poor-grade shots a distinct **mishit silhouette** so the player can see they got the timing wrong, which closes the learning loop. Each strike's follow-through (balanced, or stumble for overpowered/mistimed) blends from the strike without root drift.

### 7.4 The plant foot is sacred

The non-kicking plant foot must stay **locked to the ground** through the strike via foot-IK (Section 9) — a sliding plant foot is the single most common tell that a kick animation is amateur, and at an 8-metre penalty with the camera behind the shooter it is right in frame. The contact frame, the plant lock and the follow-through balance are reviewed together.

---

## 8. Animation state machine, blending & root motion

Smooth interaction is a property of the **transitions**, not the clips. A library of beautiful clips stitched with wrong blend times feels worse than plainer clips blended well.

### 8.1 The slice state map

The shooter and keeper each run a compact state machine driven by the shootout state machine's events (TDD B.7): setup/idle → aim (additive) → commit/run-up → strike → follow-through → outcome reaction → reset → idle, for the shooter; ready idle → tell (additive) → dive/block → contact (save/parry/catch) → landing → get-up → reset → idle, for the keeper. Every state has a defined exit to a neutral reset so the four-second timing guard (Section 5.4) can never strand a character mid-state.

### 8.2 Blend and transition standards

Idle variations cross-fade over roughly a quarter to half a second; additive feedback layers (aim, power, curve, tells) fade in fast (around 0.1–0.15 s) so the feedback feels responsive; the **strike and the dive are one-shots that must not be interrupted** once committed (they carry gameplay-authoritative contact frames). Outcome reactions blend in on the KickResolved event. The guiding rule: anything that carries a gameplay-authoritative marker (strike contact, dive full-stretch, catch attach) plays through uninterrupted; everything else blends freely.

### 8.3 Root-motion policy — decide per clip, document per clip

Root motion is the quiet killer of sync. The policy for this slice: the **penalty spot and the goal line are fixed anchors**, so gameplay positions are owned by the simulation, and most clips are **in-place** with the root authored to stay put. The run-up may carry authored root translation to cover the approach, but that translation must be **reconciled with the fixed 8 m penalty distance** so the shooter arrives at the ball exactly at the contact frame. Dives are in-place from the standing base; the glove reaches its zone through the pose, not through root travel. Every clip's handoff record states its root-motion policy explicitly (Section 14), because an undocumented baked translation is how a character mysteriously drifts off the spot.

### 8.4 Mirroring policy

Where a clip is mirrored (some left/right pairs), the mirror is a **starting point that is then cleaned and validated independently**, and its mirror status is recorded. The collision volumes on a mirrored clip are re-verified on the mirrored side — a mirror that is visually fine can still have a glove sphere a few centimetres off because the binding was not re-checked.

---

## 9. Procedural layers — the polish that sells "mastery"

Three lightweight procedural systems, layered over the baked clips, lift the whole slice from "good clips" to "alive."

**Foot-IK ground lock.** The plant foot on the strike and the keeper's base foot before the dive are locked to the ground with inverse kinematics so they never slide or float, regardless of small pose or ground variation. This is the highest-value procedural layer in the slice and it is cheap. It is also what makes the plant-foot requirement (Section 7.4) achievable without hand-animating every micro-adjustment.

**Look-at / head aim.** A gentle head-and-eye look-at keeps the shooter glancing at the aim point and the keeper tracking the ball in flight, within believable neck limits. It adds enormous life for almost no cost and reinforces readability — the keeper's eyes following the ball tells the player the keeper is reacting.

**Reach correction.** The keeper's additive reach layer (Section 6.3), strictly limited to a small honest correction. It is listed here as a procedural layer because it runs on top of the baked dive, but its gameplay limits are owned by Section 6.

A full ragdoll is **out of scope** for the slice — it is cost and risk the penalty format does not need. If a flourish is wanted later, a brief ragdoll-lite on the losing keeper in the results screen is the only place it earns its keep, and it is explicitly a post-gate consideration.

---

## 10. Event & contact marker system — the sync contract

Markers are the contract between animation and simulation, and they are what make deterministic replay and frame-accurate juice possible. Every gameplay-relevant moment in a clip carries a named marker that the engine reads, so the simulation reacts to the **art's actual timing**, not an assumed timing.

| Marker | Lives in | Fires / enables |
|---|---|---|
| Strike contact | Each shooter strike clip | Ball launch, BallContact event, hit-stop |
| Dive commit | Dive clips (entry) | The committed, non-recoverable dive window begins |
| Full-stretch | Dive clips | The frame the glove volume reaches the 2.6 m zone envelope |
| Tell start / end | Tell additive clips | ~0.6 s pre-contact tell window; HUD assist arrow in accessibility mode |
| Catch attach / release | Catch clips | Ball parents to / releases from the catch bone |
| Control lock | Run-up start | Input lock for the committed shot |
| Decisive beat | Any clip flagged for replay | Replay/slow-motion focus point (TDD B.8–B.9) |

Markers are authored in the DCC and travel with the clip through export, and they are part of the acceptance test — a strike clip without a correct contact marker is incomplete, not merely un-polished.

---

## 11. Supporting animated systems

### 11.1 Crowd — motion by instancing, not by clip count

The crowd is thousands of figures rendered as instanced meshes and billboard cards for a few draw calls (TDD D.1). Its animation is a **small library of loops and one-shots applied by sector** (manifest 3.5), with variety coming from **phase offsets, sector activation, mirroring and colour variation**, not from dozens of unique downloaded clips. The crowd reacts to the pressure level and outcomes — a goal cheer, a save reaction, a tension lean in sudden death — but it is never examined up close, so vertex or GPU-driven loops are preferred over skeletal clips to stay inside budget. The crowd's job is peripheral energy; spend almost nothing per figure and let the aggregate sell it.

### 11.2 The ball's visual spin

The ball mesh rotates in proportion to curve and speed (TDD B.4) — purely visual, driven by the simulation's velocity and curve values, never animated by hand. The only requirement on the art is a ball texture with enough surface detail (panels, a logo) that the spin reads; a featureless ball looks static even while spinning.

### 11.3 The net ripple

The net is a mesh that ripples on a goal (TDD B.4), driven from the ball's entry point and speed so the bulge appears where the ball struck (Section 5.3). It is presentation only and must settle quickly so it is ready for the next kick. Author or source it as a lightweight deforming mesh; it does not need cloth simulation, and a scripted/driven ripple is cheaper, more controllable and more deterministic than live cloth for this use.

---

## 12. Replay fidelity — the animation must survive the slow-motion microscope

The replay buffer records ball and character position, rotation **and animation clip with its time** every tick, and plays it back through the same renderer so the replay looks identical to live play (TDD B.9). This has a direct, non-obvious consequence for animation: **every gameplay clip is also a replay clip**, viewed from broadcast cameras (behind the goal, the side, the low keeper's-eye view) and often at ×0.35. There is no "gameplay-only" quality tier for the hero animations — a pose that reads fine at speed from behind the shooter but collapses when seen from the side in slow motion is a failure, because the replay *will* show it from the side in slow motion. Author and QA the dives and strikes from the replay camera angles as well as the gameplay angle. This is where the corrective shapes (Section 2.2) and the twist bones (Section 1.2) pay for themselves.

---

## 13. Performance budgets for rigs & animation

The animation set lives inside the slice's hard budgets (TDD D.3): 60 fps desktop, 30 fps mobile floor, the full simulation tick under 2 ms on a mid-range phone, no memory allocation inside the frame loop, and the whole slice under 15 MB to download.

| Concern | Budget / standard | How we hold it |
|---|---|---|
| Bones per hero | ~55–75 deformation bones | Spend on spine/shoulder/foot; starve face/fingers. |
| Skin influences | ≤ 4 per vertex, normalised | Enforced at skinning and re-checked at export. |
| Clip memory | Lean; curves cleaned and keys reduced | Bake, then decimate redundant keys without visible change; no control-rig curves shipped. |
| Animation LOD | Full on the two heroes; reduced update on distant crowd | Crowd uses instanced/phase-offset loops, not per-figure skeletal updates. |
| Frame-loop allocation | Zero | Clip and collider data pooled; no per-tick object creation (ties to TDD D.3 "memory counters flat across 10 restarts"). |
| GLB hygiene | No unused actions, control bones, widgets or hidden meshes | Automated export validation (Section 16) blocks a dirty GLB. |

The cheapest big win is clip hygiene: a GLB fat with source-library takes and control bones can blow the download budget by itself. The second is crowd discipline: the moment the crowd becomes per-figure skeletal animation, the mobile budget is gone.

---

## 14. The animation handoff standard (the per-clip contract)

Carried over and enforced from the manifest (3.6), because it is the mechanism that makes "one shot" realistic. No clip is "done" until its record is complete. Every clip ships with: its exact name; the character and skeleton version it targets; the authoring frame rate; its duration; whether it loops or is a one-shot; its root-motion policy; its start and end poses; its contact markers; its gameplay event markers; its replay suitability; its mirroring status; its source and licence; its retargeting notes; and its QA approval. A clip missing any field is returned, not shipped. This record is also what lets a new team member, or a tool, understand a clip months later without opening it — the "memory" a senior pipeline depends on.

---

## 15. One-shot success — the acceptance gates

"Success in one shot" is not a hope; it is the product of agreeing the test before doing the work. These are the gates. Nothing advances until it passes its gate, mirroring the slice's own go/no-go discipline (TDD B.15).

### 15.1 Per-clip gate

A clip passes when: it plays cleanly on the current skeleton with no deformation collapse in any frame, including the extremes, viewed from the gameplay **and** the replay camera angles; its contact/event markers are present and land on the correct frames; its root-motion policy matches its record and produces no unwanted drift or foot slide; its start/end poses blend cleanly to the states that precede and follow it; and its handoff record (Section 14) is complete.

### 15.2 Per-interaction gate

An interaction passes when the **pose and the collision agree**: the strike launches the ball on the visual contact frame; each of the six dives presents its glove volume at the 2.6 m envelope into the correct zone at full stretch, with no floor penetration; the catch attaches the ball with the hands visibly on it; the parry deflects from the glove the eye sees; the net ripples where the ball entered; and swept collision is confirmed to prevent tunnelling at 30 m/s against every post, the bar and the diving glove.

### 15.3 Per-system gate

The keeper system passes when the six zones, tells (honest and fake, at the designed reliabilities), reach layer (within its honest limit), landings and get-ups all compose through the state machine without a visible hitch and honour the "committed dive cannot re-aim" rule. The shooter system passes when aim/power/curve feedback composes additively, the run-up locks and arrives on the spot, every strike variant maps to its solved shot and lands contact on frame, and the plant foot never slides. The slice passes when a full best-of-5 — including sudden death, all five personalities, all four modes, and the full juice-and-replay timeline — runs with no sync break, no collider drift, and no deformation failure under the replay microscope.

### 15.4 The honest-physics gate

The overarching acceptance test, and the one that protects the design: across a large sample of kicks, **outcomes match what the eye reads** — balls the eye sees beaten into the top corner are goals, balls the eye sees reach the glove are saves — with no hidden collider fudging and no rubber-band reach. If this gate fails, we fix the pose or the timing, never the hidden volume size.

---

## 16. Tooling & automation for the rig/anim pipeline

The toolchain is fixed in the manifest (Section 9 there); this section names only what the **rigging and animation** work specifically leans on, and the automation that keeps it honest.

**Authoring & retargeting.** Blender is the primary rig, skin, retarget, bake and clean environment, with its glTF exporter as the single export path. Rokoko Studio, DeepMotion and ActorCore are the fallbacks for custom-character retargeting and recorded/stock motion, under the licence conditions the manifest records.

**Export validation (automated).** An export-time validation step is the keystone of one-shot delivery. It rejects any GLB that contains control-rig or widget bones, unused or unapproved actions, hidden meshes, non-normalised or >4-influence skin weights, missing required markers on strike/dive/catch clips, or a skeleton version mismatch. This is run as part of the asset pipeline (gltf-transform and the project's validation step, manifest Section 8) so a dirty rig cannot reach the build. Describe and maintain it in prose and configuration, not as shipped code.

**In-engine inspection.** A debug overlay (the tuning GUI and stats tools from the manifest's Three.js stack) must be able to **draw the live collision volumes and the marker events** over the characters at runtime, so a technical artist can see the glove sphere track the dive and the contact marker fire on the correct frame. You cannot certify "what you see is what collides" without being able to see what collides.

**Version control for binaries.** Rigs, clips and GLBs are versioned with Git LFS (manifest Section 9), with the handoff record (Section 14) committed alongside each asset so history and provenance travel together.

---

## 17. Veteran anti-patterns — the mistakes we are designing out

A short, blunt list of the failures that most often sink a character-heavy slice, each already addressed above, collected here so the team can self-check against them.

The skeleton is changed after clips are authored — every clip is now subtly wrong. (Prevented by Section 1 locking it first.) Six dives are faked by mirroring and scaling one dive — the zones are dishonest and the volumes drift. (Forbidden, Section 6.1.) The glove volume is secretly fattened to make saves feel good — players sense the cheat. (Forbidden, Section 4.5 / 15.4.) The strike launches the ball a few frames off the visual contact — every kick looks dubbed. (Prevented by the contact marker, Sections 5.1 / 10.) The plant foot slides — the whole kick reads amateur. (Prevented by foot-IK, Section 7.4 / 9.) Root motion is left undocumented — characters drift off the spot. (Prevented by Section 8.3 / 14.) The GLB ships with control bones and source takes — the download budget is blown. (Prevented by export validation, Sections 13 / 16.) Animations are QA'd only at gameplay speed from the gameplay camera — they collapse in the replay slow-motion. (Prevented by Section 12 / 15.1.) The crowd becomes per-figure skeletal animation — the mobile budget is gone. (Prevented by Section 11.1.) The reach layer rubber-bands to save un-saveable shots — the learnable physics dies. (Forbidden, Section 6.3.)

---

## 18. Master rigging & animation deliverables checklist

The complete punch list for the slice. Build nothing that is not here; ship nothing here that has not passed its gate (Section 15).

### 18.1 Rigs

| Item | Deliverable | Gate |
|---|---|---|
| Shared skeleton standard | Documented bone list, naming, orientation, scale, bind pose, fps | Locked and signed off before any clip |
| Shooter deformation rig | Skinned, corrective shapes on shoulder/hip/plant, twist bones | Deformation clean through all strike extremes + replay angles |
| Keeper deformation rig | Skinned (double budget), correctives on reach/dive, twist bones | Deformation clean through all six dives + replay angles |
| Shooter collider rig | Foot sphere bound to kick foot (visual authority only) | Tracks foot; contact marker is authoritative |
| Keeper collider rig | Glove spheres, forearm/chest/leg capsules bound to bones | Volumes reach 2.6 m zones at full stretch; no drift at extremes |
| Ball | Single sphere, visual = collider | Swept collision confirmed; spin reads |

### 18.2 Shooter clips

The complete set (per manifest 3.3): two neutral idles; aim shifts left/right/high/low; power build; curve leans left/right; run-up start (and optional loop); strike variants — inside-left, inside-right, power, placed-low, placed-high, mistimed-early, mistimed-late; follow-through balanced and stumble; celebrations A, B and calm; saved disbelief; miss frustration; win and loss; reset walk-back; and practice reset. Each with contact/event markers, root-motion policy, and a complete handoff record.

### 18.3 Keeper clips

The complete set (per manifest 3.4): two centre idles and a bounce loop; tells — subtle left/right, high, low, fake-left, fake-right; the six required dives — low/mid/high × left/right; central blocks — low/mid/high; catches — chest and overhead; parries left/right; landings left/right; get-ups left/right; save celebrate; concede frustration; win and loss; and practice reset. The six dives and the catches/parries custom or commissioned; all with markers and handoff records.

### 18.4 Crowd & supporting

Crowd loops and one-shots by sector (idle seated A/B, idle standing, tension lean, tension hands-up, goal cheer A/B, save reaction, miss reaction, decisive win, wave left/right, reset) as instanced/phase-offset loops; the ball spin (sim-driven); the net ripple (ball-entry-driven, lightweight deforming mesh).

### 18.5 Systems & automation

The shooter and keeper state machines with the transition standards; the additive layer set (aim, power, curve, tells, reach); the foot-IK and look-at procedural layers; the marker/event contract wired to ball launch, dive commit, catch attach, tell window and replay beats; the export-validation step; the in-engine collider/marker debug overlay; and Git LFS with per-asset handoff records.

---

*End of Rigging & Animation Mastery Bible. Version 1.0 — companion to the PK Slice Asset & Resource Manifest. No code; all specifications are craft and systems direction for one-shot delivery.*
