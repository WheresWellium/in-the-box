# STRIKER RUSH — Game Design Document
### An arcade soccer game for the browser, built with Three.js
### Companion to: *Technical Design Document* (Arcade_Soccer_TDD.md) and *Arcade Soccer Three.js Framework*

**Version: Master v1.2 — 12 Oct 2026**

> **This document contains no code.** Anyone can read it: a 12-year-old, a first-time designer, a producer, or a veteran systems designer. Every important idea is explained in three layers:
>
> - 🟢 **Simple:** the idea in one or two everyday sentences.
> - 🔵 **Deeper:** why it works and how we use it.
> - 🟣 **Expert:** the theory, the research tradition, the edge cases and the tuning levers.
>
> Read only the green layers and you will understand the whole game. Read all three and you can run its design.

---

## ⚽ FIRST SLICE: THE PK SHOOTOUT

> **The first playable we build is the Penalty Kick Shootout. Nothing else starts until it feels great.**
>
> 🟢 **Simple:** Before we make a whole football match, we make one tiny, perfect piece of it: penalties. One shooter, one keeper, one ball, one goal, a crowd holding its breath. If one penalty isn't thrilling, a whole match won't be either.
>
> 🔵 **Deeper:** The shootout is the smallest *complete* game inside soccer. It has a start, a choice, a risk, a result, a winner and a loser, and it naturally pulls players into "one more". It also exercises most of the technology the full game needs: ball flight, curve, goalkeeper behaviour, camera direction, slow motion, replays, crowd audio and the scoreboard. And it does this without the hardest parts (team AI, tackling, offside-style chaos, netcode).
>
> 🟣 **Expert:** In production terms this is a *vertical slice*. It is thin in breadth but final quality in depth, and it de-risks the "feel" pillar first. It is also a pure test of the game's psychological engine: anticipation, uncertainty, near-miss, loss aversion and peak-end memory all sit inside one 12-second loop. If the slice can't hold a playtester for 15 minutes, no amount of later content will fix the core. **Chapter 3 is the full slice specification.**

---

## Table of Contents

0. How to Read This Document
1. Executive Summary
2. Vision, Pillars and the Player Fantasy
3. **The First Slice: PK Shootout (full specification)**
4. The Psychology Toolkit: 24 Principles, Explained for Everyone
5. Core Loops at Four Time Scales
6. The Full-Game Mechanics Catalogue
7. Onboarding: The First Five Minutes
8. Progression, Rewards and Economy
9. Social, Rivalry and Competition
10. Live Operations and Content Rhythm
11. Measuring What Matters: Metrics and KPIs
12. The Ethical Engagement Charter
13. Accessibility and Inclusion
14. Plain-Language Glossary
15. The Designer's Checklist
16. How This Document Connects to the Framework

---

## 0. How to Read This Document

🟢 **Simple:** Each chapter answers one question: *what* the player does, *why* it feels good, and *how* we keep it fair.

🔵 **Deeper:** Every mechanic in this document follows the same five-part template, so you never get lost:

| Part | Question it answers |
|---|---|
| **The Mechanic** | What does the player actually do? |
| **The Hook** | Why does the brain enjoy it and want it again? |
| **The Framework** | Which theory explains it? |
| **The Tuning** | Which knobs and numbers do we turn? |
| **The Guardrail** | How do we stop it becoming manipulative or frustrating? |

🟣 **Expert:** The template forces every "addictive" choice to be *justified* and *bounded*. Engagement design without a guardrail column drifts toward dark patterns. Guardrails without a hook column drift toward worthy-but-dull games. We need both on every row.

**A word on "addicting".** In this document, "addicting" means *compelling*: the game is so satisfying that players *choose* to come back. It never means *compulsive*, where players come back because they feel anxious, trapped or financially baited. Chapter 12 makes this a binding rule.

---

## 1. Executive Summary

🟢 **Simple:** *Striker Rush* is fast, loud, colourful football you can play in a web browser in two minutes. Small teams, a small pitch, huge shots, big saves, instant replays. It starts with a penalty shootout and grows into full 3-versus-3 matches, cups, rivalries and daily challenges.

🔵 **Deeper:**

| Item | Decision |
|---|---|
| Genre | Arcade sports (soccer), skill-first, short sessions |
| Platform | Desktop and mobile browsers (Three.js / WebGL); keyboard, gamepad, touch |
| Match format (full game) | 3v3 default (keepers included), 40 × 25 m pitch, 2–4 minute matches |
| **First slice** | **PK Shootout: best-of-5 then sudden death, vs CPU or local hot-seat** |
| Session target | 8–20 minutes; one "unit" (a shootout or a match) takes 1–4 minutes |
| Tone | Bright, stylised, celebratory, a bit comedic; never grim |
| Monetisation stance | Premium or cosmetic-only. No pay-to-win, no paid random boxes (Chapter 12) |
| Core promise | "Every touch feels amazing, and every match ends with a story." |

🟣 **Expert:** The design bets on *mastery-driven intrinsic motivation* (competence and autonomy in Self-Determination Theory) as the main retention engine. *Extrinsic* systems (XP, cosmetics, streaks) only frame and celebrate that mastery; they never replace it. This is the opposite of the many mobile sports titles where the extrinsic layer *is* the product. That approach produces fast early retention and weak long-term love.

---

## 2. Vision, Pillars and the Player Fantasy

### 2.1 The Player Fantasy
🟢 **Simple:** "I am the hero who scores the impossible goal, or makes the impossible save, while the crowd explodes."

🔵 **Deeper:** Every feature must feed one of three fantasy moments: **the strike** (power and precision), **the save** (reflex and reading the opponent), and **the comeback** (pressure and redemption).

🟣 **Expert:** A fantasy works as a *design compass*. When two features compete for the schedule, we pick the one that produces more fantasy moments per minute played. We call this metric **"moments-per-minute"** and track it in playtests (Chapter 11).

### 2.2 The Five Pillars

| Pillar | Plain meaning | Test question for any feature |
|---|---|---|
| **1. Feel first** | Touching the ball must feel delicious | Does it make the next touch feel better? |
| **2. Readable chaos** | Wild, but you always understand what happened | Can a spectator explain the last goal? |
| **3. Short and complete** | Every session has a satisfying ending | Can you finish something in 2 minutes? |
| **4. Skill with a safety net** | Better players win more, but new players still have moments | Does a beginner score at least once per match? |
| **5. Fair hooks** | Come back because it's fun, not because you're trapped | Would we be proud to explain this to a parent? |

---

## 3. The First Slice: PK Shootout (Full Specification)

### 3.1 Why the Shootout Comes First

🟢 **Simple:** A penalty is a tiny story with a huge ending. If we can make that tiny story thrilling, we know our ball, our goalkeeper, our camera and our sound all work.

🔵 **Deeper:** There are six reasons, ranked:

1. **Maximum drama per second.** Penalties are the most tense moments in real football. We inherit decades of cultural excitement for free.
2. **Proves the "feel" stack.** Ball flight, curve, net physics, keeper dives, hit-stop, slow motion, replay, crowd swell and camera cuts all get built to final quality.
3. **Smallest complete loop.** It has a win, a loss, a score and a rematch, so it can be playtested as a real game in week one.
4. **Low technical risk.** No team AI, no tackling, no off-ball movement, no netcode needed.
5. **Reusable everywhere.** The same systems later power drawn cup matches, a "Daily Penalty" challenge, the tutorial, and goals in open play.
6. **Clear psychological lab.** We can measure anticipation, near-miss and "one more" behaviour in isolation before they get mixed with match chaos.

🟣 **Expert:** In vertical-slice terms, the shootout keeps *scope* small while maximising *risk retired per week*. The riskiest unknown in an arcade sports game is not "can we render a stadium". It is "does kicking a ball feel good enough to repeat 10,000 times". The slice answers that directly. It is also a symmetric *mixed-strategy game* (game theory). The shooter picks a side, the keeper guesses a side, and the best long-run play is to be unpredictable. Real-world penalty data famously approximates this equilibrium, which tells us the decision layer is inherently deep despite being simple to explain.

### 3.2 Slice Scope: What's In, What's Out

| IN the first slice | OUT (later milestones) |
|---|---|
| One stadium end (goal, net, box, spot, crowd stands) at final art quality | Full pitch, both ends, open play |
| One shooter and one keeper per side, swapping roles each round | Team AI, passing, tackling |
| Aim, power, curve and timing-meter shooting | Super-shots in open play, power-ups |
| Keeper dive, read and "commit" mechanic (player-controlled when you defend) | Online multiplayer |
| CPU opponent with 3 difficulty levels and distinct "personalities" | Career, leagues, cups |
| Best-of-5, then sudden death | Full progression economy |
| Local hot-seat 2-player (same screen, alternating) | Cosmetics store |
| Goal/save celebrations, hit-stop, slow-mo, instant replay of the deciding kick | Commentary voice |
| Crowd audio that reacts to tension | Weather, night lighting variants |
| Scoreboard with the classic ✅ ❌ penalty dots | |
| Daily Penalty Challenge (one seeded shootout per day, local best score) | Global leaderboards |
| Simple end screen: result, best streak, "Rematch" and "Swap sides" | |

🟣 **Expert:** The out-list matters as much as the in-list. Scope creep into the slice ("let's just add one power-up…") is the single biggest risk to its timeline. Anything not on the left side needs a written exception.

### 3.3 The Shooter Experience

#### The Mechanic
🟢 **Simple:** You choose *where* to aim, *how hard* to hit, and *how much* to bend the ball, then press at the right moment as a meter swings past a sweet spot.

🔵 **Deeper:** A shot is four small decisions packed into about 3 seconds:

| Step | What you do | What it controls | Feel goal |
|---|---|---|---|
| **1. Aim** | Move a soft reticle over the goal | Target point in the goal mouth | Smooth, slightly "sticky" near corners |
| **2. Power** | Hold the shoot button; a ring fills | Ball speed | Strong but not maxed is ideal |
| **3. Curve** (optional) | Tilt the stick or swipe while holding | Sideways bend in flight | Rewards style; visible trail |
| **4. Strike timing** | Release as the run-up meter passes the sweet spot | Accuracy wobble around your aim | "Perfect" feels crunchy and loud |

The **risk ladder** is the heart of it. Aiming at the corners is hard to save but easy to miss. Aiming at the middle is easy to hit but easy to save. Overpowering sends the ball over the bar. The **sweet-spot timing meter** shrinks or grows the miss-wobble. A perfect release puts the ball almost exactly where you aimed.

#### The Hook
🟢 **Simple:** You are always *almost* in control. When you nail it, it's *your* goal, not luck.

🔵 **Deeper:** Several hooks stack here:
- **Competence (SDT):** skill visibly improves outcomes.
- **Agency:** four decisions means four ways to express yourself.
- **Near-miss:** a ball that clips the post triggers a "so close!" response. That response *raises* the urge to retry rather than lowering it.
- **Self-attribution:** you hold the trigger, so success feels earned.

#### The Framework
🟣 **Expert:**
- **Risk–reward curves** (classic game design): every target has a clear expected value, and players can *feel* the trade-off.
- **Near-miss research** (gambling and skill-game studies) shows that near-misses activate reward-related regions much like wins and increase persistence. We use this in a **skill context only**: the near-miss is genuinely caused by player inaccuracy, never faked.
- **Skill–luck balance** (inspired by "Characteristics of Games", Elias, Garfield and Gutschera): we keep a small amount of luck (the miss-wobble) so beginners occasionally score great goals and experts are never 100% safe. This keeps outcomes uncertain, and uncertainty is fuel for engagement.

#### The Tuning (slice starting values; final values tuned in playtests)

| Knob | Starting value | Why |
|---|---|---|
| Penalty spot distance | ~8 m from goal line (arcade-scaled to the 40 m pitch) | Close enough for drama, far enough for keeper reaction |
| Goal size | As per the framework's pitch tuning table | Keeps slice and full game consistent |
| Ball speed range | Soft placement ≈ 14 m/s → full blast ≈ 30 m/s | Blasts beat reactions; placement beats blasts |
| Over-the-bar threshold | Power above ~88% + vertical aim in top third | The "greed tax" |
| Sweet-spot window (Normal) | ~120 ms "Perfect", ~250 ms "Good" | Tight enough to master, loose enough to hit |
| Miss-wobble radius | Perfect ≈ 0.1 m · Good ≈ 0.35 m · Poor ≈ 0.8 m | Readable consequences |
| Curve maximum | ~1.2 m sideways bend over the flight | Visible, stylish, not absurd |
| Decision timer | 6 seconds to shoot, with a soft warning at 2 s | Pressure without panic |

#### The Guardrail
🔵 **Deeper:** Beginners get an optional **"Assist Aim"** that widens the sweet spot and reduces wobble. It is clearly labelled and fully player-chosen (dignity, autonomy). We never secretly change outcomes against the player ("rubber-banding" that's hidden). Invisible manipulation erodes trust the moment it's discovered.

### 3.4 The Keeper Experience

#### The Mechanic
🟢 **Simple:** When you're in goal, you watch the shooter's run-up for clues and dive left, right, or stay in the middle. Dive too early and they'll see you; too late and you'll miss.

🔵 **Deeper:**

| Action | Input | Effect |
|---|---|---|
| **Read** | Watch the shooter's run-up | Each CPU personality has a subtle "tell" (hip angle, glance, run-up curve) |
| **Shuffle / feint** | Small taps left/right on the line before the kick | Can bait CPU shooters into changing aim (a mind game) |
| **Commit dive** | Direction + button | Choose one of 6 zones (top/low × left/centre/right) |
| **Timing** | When you commit relative to contact | Early = more reach but the shooter can adjust; late = less reach but no information leaked |
| **Fingertip save** | Automatic when the ball is at the edge of reach | Dramatic deflection onto the post or over the bar |

#### The Hook
🟢 **Simple:** Guessing right feels like reading someone's mind.

🔵 **Deeper:** The keeper role turns the shootout into a **duel between two minds** (relatedness, even against CPU personalities). The "tell" system rewards *attention*. Players who watch closely feel clever, and feeling clever is one of the strongest intrinsic rewards there is.

🟣 **Expert:**
- **Mixed-strategy equilibrium:** neither player should have a dominant move. If CPU shooters always pick the same side when tired, players exploit it, and exploiting a pattern *is* fun, as long as the pattern rotates (see personalities below).
- **Signal detection theory:** tells are signals hidden in noise. The difficulty setting controls the signal-to-noise ratio (Easy = obvious tells; Legend = tells only 60% reliable and occasional fake tells).
- **Information timing (commitment problem):** an early dive leaks information to the opponent. This creates a genuine *timing* skill on top of the *guessing* skill.

#### The Tuning

| Knob | Starting value |
|---|---|
| Dive reach (full stretch) | ~2.6 m from the keeper's centre |
| Dive duration to full stretch | ~0.45 s |
| "Early dive" window that lets the CPU shooter re-aim | committing > 0.3 s before contact |
| Fingertip save zone | Outer 15% of reach; ball deflects with dramatic slow-mo |
| Tell reliability | Easy 95% · Normal 80% · Hard 70% · Legend 60% (with fakes) |

#### The Guardrail
Keepers must save at least ~20–30% of shots at matched skill. Below that, defending feels hopeless and players start skipping their keeper turns emotionally. Above ~45%, shooting feels unfair. We tune toward real-world penalty conversion (roughly three in four scored) and nudge slightly upward for arcade joy.

### 3.5 CPU Opponent Personalities

🟢 **Simple:** The computer isn't one boring robot. It's a cast of characters with habits you can learn.

🔵 **Deeper:**

| Personality | Shooting habit | Keeper habit | Tell |
|---|---|---|---|
| **The Cannon** | Blasts high and central; over-the-bar risk | Dives early and big | Long, straight run-up |
| **The Artist** | Curled shots into corners | Stays tall, reacts late | Curved run-up, open hips |
| **The Ice Cold** | Waits for the keeper to move, then passes it in | Patient, rarely guesses | Slow stutter step |
| **The Gambler** | Panenka chips and top corners | Guesses wildly, sometimes heroic | Glances at a corner (sometimes a bluff) |
| **The Rookie** (Easy) | Hits where it looks | Dives late | Exaggerated, honest tells |

🟣 **Expert:** Personalities turn the CPU into a *learnable system*. This produces the "aha" moment of pattern discovery, a key competence reward. Each personality also gets a **pressure trait**. For example, The Cannon gets *more* likely to blast high in sudden death. This makes late-shootout reads feel like real psychological insight. Personalities rotate in the Daily Challenge to stop a single solved pattern.

### 3.6 Turn Structure and Rules

🟢 **Simple:** Each side takes five penalties, taking turns. Most goals wins. If it's tied, it becomes sudden death: one each until someone scores and the other misses.

🔵 **Deeper:**
- Shooter and keeper alternate every kick. When you shoot, the CPU keeps goal; when the CPU shoots, you keep goal. In hot-seat mode, the players swap.
- **Early finish:** if one side can no longer catch up (e.g. 3–0 after three rounds each), the shootout ends immediately. This keeps tension high and never asks for meaningless kicks.
- Sudden death runs until it's decided. From the 10th round, the decision timer shrinks slightly and the crowd gets louder ("pressure escalation").

🟣 **Expert:** We use the classic alternating format (ABAB) by default. A configurable variant (ABBA) is available for later testing. Real-world research suggests the team shooting first has a small advantage under ABAB, and the slice is a cheap place to measure whether players *feel* that.

### 3.7 One Penalty, Beat by Beat (The Juice Timeline)

🟢 **Simple:** This is the exact "movie" of one penalty, so everyone builds toward the same feeling.

🔵 **Deeper:**

| Time | Beat | What the player sees and hears | Psychological job |
|---|---|---|---|
| 0.0 s | **Walk-up** | Camera behind the shooter, crowd murmur, scoreboard dots pulse | Set stakes ("this matters") |
| 0.8 s | **Placement** | Ball placed on the spot with a soft thud; keeper bounces on the line | Ritual builds anticipation |
| 1.5 s | **The Hush** | Crowd audio ducks to a held breath; heartbeat bass enters if the kick is decisive | Contrast: silence before the explosion |
| 1.5–5 s | **Decide** | Aim reticle, power ring, curve hint, timing meter | Agency under pressure |
| ~5 s | **Run-up** | 3–4 strides; the camera dollies in slightly | Anticipation peak (dopamine rises *before* the result) |
| Contact | **Strike** | 60–90 ms hit-stop, ball-impact flash, crunchy kick sound, gentle controller rumble | "Reward punctuation": the brain marks the moment |
| +0.1–0.6 s | **Flight** | Slow-mo ramps in (×0.35) if the shot is near the keeper's reach or the posts | Stretches the most uncertain moment |
| Result | **GOAL** | Net bulges, crowd erupts, camera shake 0.15 s, confetti burst, ✅ dot fills | Release; peak positive emotion |
| Result | **SAVE** | Keeper glove flash, deflection spin, crowd gasp → roar, ❌ dot | Mirror reward for the defender |
| Result | **POST / BAR** | Metallic *clang*, ball slow-mo along the line, crowd "OOOH" | Near-miss: "so close!" drive to retry |
| +2 s | **Reaction** | Short celebration or dejection pose; skippable after 0.5 s | Emotional closure, never forced waiting |
| Deciding kick | **Replay** | Automatic 3-second slow-mo replay from a broadcast angle | Peak-end: the final memory is the best one |
| End | **Result screen** | Winner banner, penalty dots, "Rematch" button already highlighted | Reduce friction to "one more" |

🟣 **Expert:**
- **Reward prediction error (Schultz):** dopamine responds most to *uncertain* outcomes and to the *gap* between expectation and result. The hush, the run-up and the slow-mo all lengthen and sharpen the uncertainty window. That is why a slow-mo save near the post feels so much bigger than an obvious goal.
- **Hit-stop** freezes the frame for a few hundredths of a second. It's a technique from fighting games that makes impact readable and satisfying. We use it only on contact and on saves, so it stays special.
- **Contrast principle:** loudness feels bigger after silence. The crowd duck is the cheapest emotional amplifier we own.
- **Skippability:** every non-essential beat can be skipped after a minimum readable time. Respecting player time prevents irritation from turning juice into "bloat".

### 3.8 Pressure Escalation (The Shootout's Emotional Curve)

🟢 **Simple:** Every kick feels a bit more important than the last, until the final one feels huge.

🔵 **Deeper:**

| Situation | Escalation layer |
|---|---|
| Rounds 1–3 | Normal crowd, normal camera |
| Rounds 4–5 | Crowd chanting, tighter camera, "MUST SCORE" banner if applicable |
| Match-point kick | Heartbeat audio, desaturated edges, slower walk-up |
| Sudden death | Floodlight flicker effect, crowd stands up, timer −0.5 s per round from round 10 |

🟣 **Expert:** This follows the **dramatic arc** (Freytag) and the **peak-end rule** (Kahneman). People remember an experience mostly by its most intense moment and its ending, not its average. The shootout is structurally perfect for this, and the escalation layers make sure the peak *is* the end.

### 3.9 Modes Inside the Slice

| Mode | Description | Why it's in the slice |
|---|---|---|
| **Quick Shootout vs CPU** | Pick difficulty and opponent personality | Core loop |
| **Hot-Seat Duel** | Two players, one device, alternating | Tests the social, couch-competition magic early |
| **Daily Penalty** | Same seeded shootout for everyone today; your best margin of victory is saved locally | Tests the "come back tomorrow" ritual without online infrastructure |
| **Practice Range** | Unlimited shots, targets in goal corners, no keeper or a passive keeper | Onboarding and skill sandbox |

🔵 **Deeper — fair hidden information in Hot-Seat Duel:** Because two people share one screen, the shooter's aim must never leak to the keeper, and the keeper's dive choice must never leak to the shooter. The design intent is "commit, then reveal": each player locks in their choice privately (the other player looks away or the screen briefly hides the aim indicator), both choices are committed, and only then does the kick play out for both to watch. The TDD specifies the exact commit-then-reveal sequence (TDD B.11); the design rule is simply that neither player can react to the other's input before both are locked.

### 3.10 Slice Build Order (Mapped to the Framework)

🟢 **Simple:** This is the order we build things so that something playable exists from the very first week.

🔵 **Deeper:** Each step names the framework system it uses. The *Arcade Soccer Three.js Framework* document has the full technical detail.

| Step | What we build | Framework system(s) | "Done" when… |
|---|---|---|---|
| S1 | Goal, net, spot, a plain stadium blockout, fixed camera | Rendering, Camera | Scene loads in under 3 s, 60 fps on a mid laptop |
| S2 | Ball flight: power, aim, curve, crossbar/post/net collisions | Ball physics, Collision | 100 test shots behave consistently; net catches the ball believably |
| S3 | Shooter input: aim reticle, power ring, timing meter | Input, UI/HUD | A new player shoots on target within 3 tries |
| S4 | Keeper: 6-zone dive, reach, fingertip saves | Goalkeeper, Animation | Saves look plausible from every zone |
| S5 | Turn structure: best-of-5, early finish, sudden death | Rules / Match state machine | All edge cases (early finish, endless SD) pass tests |
| S6 | CPU shooter and keeper with 5 personalities and tells | Field AI (utility scoring, difficulty) | Testers can name at least one personality's tell after 3 shootouts |
| S7 | Juice pass: hit-stop, slow-mo, shake, particles, net bulge | VFX juice matrix | "Feel" playtest score ≥ 8/10 |
| S8 | Audio: kick, net, post clang, crowd layers, hush, heartbeat | Audio | Testers report "tension" unprompted |
| S9 | Deciding-kick instant replay | Instant replay ring buffer | Replay plays automatically and is skippable |
| S10 | Scoreboard, penalty dots, result screen, Rematch | UI/HUD | Rematch reached in ≤ 1 input |
| S11 | Hot-seat and Daily Penalty modes, local save | Modes, Save | Daily seed is identical across devices |
| S12 | Art and polish: final stadium end, crowd, lighting | Rendering/Art, Asset pipeline | Screenshot-worthy from the broadcast angle |

### 3.11 Slice Success Criteria (The "Gate")

The full-game milestones start **only** when the slice passes this gate.

| Measure | Target |
|---|---|
| Voluntary session length (playtesters, no prompting) | ≥ 15 minutes median |
| Rematch rate after a shootout | ≥ 60% |
| "Feel" score (1–10: "kicking feels…") | ≥ 8 average |
| Players who can explain *why* they missed | ≥ 80% (readability) |
| Players who noticed a CPU tell by shootout 3 | ≥ 50% |
| Conversion rate at matched difficulty | 65–80% scored |
| Crashes / blocking bugs | Zero in a 2-hour soak test |
| Performance | Stable 60 fps desktop, ≥ 30 fps mid-range mobile |

🟣 **Expert:** If rematch rate is high but explanation rate is low, the game is being "pulled" by randomness, not mastery. That is a warning sign of slot-machine dynamics, and we fix it with clearer feedback before moving on.

### 3.12 How the Slice Grows into the Full Game

🟢 **Simple:** Everything we build for penalties gets reused, like LEGO pieces.

| Slice piece | Becomes in the full game |
|---|---|
| Shooting model (aim, power, curve, timing) | Open-play shooting and the super-shot |
| Keeper dive and tells | Goalkeeper AI in matches |
| CPU personalities | Opponent team identities and star players |
| Juice timeline | Every goal, save and post hit in matches |
| Deciding-kick replay | The match instant-replay system |
| Shootout rules | Tie-breakers in cup knockout matches |
| Daily Penalty | The daily challenge system (rotating challenge types) |
| Hot-seat | Local multiplayer matches |

---


## 4. The Psychology Toolkit: 24 Principles, Explained for Everyone

🟢 **Simple:** These are the "why" behind every fun moment. Each one is a small truth about how human brains enjoy things, with an example from our game and a rule to keep it fair.

🔵 **Deeper:** The principles are grouped into five families: **Mastery**, **Anticipation and Reward**, **Memory and Meaning**, **Momentum and Return**, and **Social**. "Unconventional use" shows how we apply each one in a way most sports games don't.

### 4.1 Family A: Mastery (the engine)

| # | Principle | 🟢 Simple | 🟣 Expert source | Unconventional use in *Striker Rush* | Guardrail |
|---|---|---|---|---|---|
| 1 | **Competence** | People love getting better at things | Self-Determination Theory (Deci & Ryan) | The result screen shows *why* you scored or missed ("Perfect timing!", "Too much power"), so every loss teaches | Never hide the reason for failure |
| 2 | **Autonomy** | People love choosing how to play | SDT | Four ways to shoot (place, blast, curve, chip); no "correct" style | No forced build or meta |
| 3 | **Flow** | Fun lives between "too easy" and "too hard" | Csikszentmihalyi's flow channel | CPU difficulty adapts *openly*: after 3 straight losses we *offer* an easier personality; we never secretly cheat | Adaptation is visible and optional |
| 4 | **Clear feedback** | You must instantly know what happened | Game feel (Swink); learning theory | Every outcome has a unique sound: net swish, glove slap, post clang, crowd groan | No ambiguous outcomes |
| 5 | **Mastery gradient** | There's always a next level of skill | "Easy to learn, hard to master" (Bushnell's law) | Hidden depth: curve plus perfect timing produces a "Knuckleball" that wobbles. Players discover it rather than being told | Depth must be discoverable, not secret pay content |

### 4.2 Family B: Anticipation and Reward (the spark)

| # | Principle | 🟢 Simple | 🟣 Expert source | Unconventional use | Guardrail |
|---|---|---|---|---|---|
| 6 | **Reward prediction error** | The "maybe" moment is more exciting than the "yes" | Dopamine research (Schultz) | Slow-mo only triggers when the outcome is genuinely uncertain, so slow-mo itself becomes a signal: "this could go either way!" | Never slow down obvious results (that cheapens it) |
| 7 | **Variable rewards** | Surprises are more exciting than guarantees | Operant conditioning, variable-ratio schedules (Skinner) | Rewards vary in *flavour*, not *value*: post-match "Moment Cards" (best save, longest curve) differ each time | Never paid; never random power; cosmetic/celebratory only |
| 8 | **Near-miss** | "So close!" makes you want to try again | Near-miss studies (Reid; Clark) | Post and bar hits get special treatment: a slow-mo clang and the crowd "OOOH". The miss becomes a *moment* instead of a failure | Near-misses must be real, never faked |
| 9 | **Hit-stop as punctuation** | A tiny pause makes an action feel powerful | Fighting-game feel design | Hit-stop marks *meaningful* contacts only (shots, saves, tackles), so the body learns "freeze = something big" | Reserve it; overuse dulls it |
| 10 | **Contrast** | Loud feels louder after quiet | Perceptual contrast | The crowd hush before decisive kicks | Keep total audio comfortable; volume caps |
| 11 | **Curiosity gap** | Unknowns make us want to find out | Loewenstein's information-gap theory | Locked trophy silhouettes show a *hint* ("Score with a curl from the edge of the box") | Hints must be achievable, not paywalled |

### 4.3 Family C: Memory and Meaning (the story)

| # | Principle | 🟢 Simple | 🟣 Expert source | Unconventional use | Guardrail |
|---|---|---|---|---|---|
| 12 | **Peak-end rule** | We remember the best bit and the last bit | Kahneman | Every session ends on an *auto-highlight*: the best moment replays before the menu | Never end on a hard sell or a nag |
| 13 | **Storytelling by default** | Moments become stories when they have names | Narrative psychology | Moments get auto-titles: "The Ice-Cold Panenka", "Fingertip Miracle" | Titles celebrate, never mock |
| 14 | **IKEA effect** | We love what we helped make | Norton, Mochon & Ariely | Players design their team crest and celebration combos from simple parts | All customisation earnable by play |
| 15 | **Identity** | We keep doing what "people like me" do | Self-perception theory | Earned titles reflect playstyle: "The Artist" (curve goals), "The Wall" (saves) | Titles describe, never pressure |
| 16 | **Endowed progress** | Starting partway makes finishing feel likely | Nunes & Drèze (loyalty card study) | The first cup's progress bar starts with the tutorial already counted as "Round 1 cleared" | Honest: the tutorial *is* real progress |

### 4.4 Family D: Momentum and Return (the pull)

| # | Principle | 🟢 Simple | 🟣 Expert source | Unconventional use | Guardrail |
|---|---|---|---|---|---|
| 17 | **Zeigarnik effect** | Unfinished things nag at us in a good way | Zeigarnik | A cup run saves mid-bracket, and the menu shows "Semi-final awaits" | Never punish leaving; progress never decays |
| 18 | **Goal-gradient** | We speed up as the finish line nears | Hull; Kivetz et al. | XP bar segments get visually *bigger* near level-up, so the final stretch feels fast | Same real XP; only presentation changes |
| 19 | **Low-friction "one more"** | If restarting is easy, we restart | Fogg Behavior Model (Motivation × Ability × Prompt) | The Rematch button is pre-selected; one press restarts within 2 seconds | A gentle "nice session" summary appears after ~45 minutes (Chapter 12) |
| 20 | **Rituals, not chores** | Small daily habits feel good when they're short and optional | Habit formation (Wood; Duhigg); Hooked model (Eyal) | The Daily Penalty is one 90-second shootout, a ritual, not a checklist | No streak punishment; missed days don't erase progress |
| 21 | **Loss aversion (used gently)** | Losing hurts more than winning pleases | Kahneman & Tversky, prospect theory | Used *inside matches* for drama ("must score to survive"), never for real-world value (no expiring purchases) | No fear-of-missing-out sales, no streak shame |

### 4.5 Family E: Social (the glue)

| # | Principle | 🟢 Simple | 🟣 Expert source | Unconventional use | Guardrail |
|---|---|---|---|---|---|
| 22 | **Relatedness** | We play more with people we care about | SDT | Hot-seat duels track *head-to-head history* with named local profiles ("You vs Sam: 14–12") | Friendly framing, no toxicity surfaces |
| 23 | **Rivalry** | A specific opponent is more motivating than a crowd | Social comparison (Festinger) | Each CPU personality keeps a rivalry record and taunts or praises you based on history | Banter is playful, never insulting |
| 24 | **Social proof and sharing** | We like what others enjoy | Cialdini | One-button GIF export of replays makes great moments shareable | Opt-in only; no forced social posting for rewards |

🟣 **Expert note on the Hooked model and MDA.** The Hooked loop (Trigger → Action → Variable Reward → Investment) maps onto our design as *Daily Penalty prompt → one shootout → varied moment cards → crest/celebration customisation*. Through the MDA lens (Mechanics → Dynamics → Aesthetics; Hunicke, LeBlanc and Zubek), we design *mechanics* (aim/power/curve/timing) for the *dynamics* (mind games, risk-taking) that create the target *aesthetics*: **Challenge, Fantasy, Fellowship and Expression**.

---

## 5. Core Loops at Four Time Scales

🟢 **Simple:** Good games are loops inside loops: a tiny loop every few seconds, a bigger one every few minutes, and bigger ones every day and week.

| Scale | Loop | Example (slice) | Example (full game) | Main reward |
|---|---|---|---|---|
| **Seconds (3–12 s)** | Decide → act → feedback | One penalty | Receive → move → pass/shoot | Juice, competence |
| **Minutes (1–4 min)** | Play → result → rematch | One shootout | One match | Victory, story, moment cards |
| **Session (8–20 min)** | Several units → highlight | 4–6 shootouts | A cup round or 3–5 matches | Peak-end highlight, XP, progress |
| **Days/weeks** | Ritual → progress → identity | Daily Penalty best | Cups, seasons, rivalries, titles | Identity, collection, mastery |

🔵 **Deeper:** Each loop must be satisfying *on its own*. If the seconds loop isn't fun, the weekly loop just becomes a chore wrapped around boredom. That's why the slice proves the seconds and minutes loops first.

🟣 **Expert:** The nested-loop model (a "compulsion loop" in industry slang) is neutral. It becomes healthy or harmful based on *what* the reward is and *what* leaving costs. Our rule: **rewards celebrate skill; leaving costs nothing.**

---

## 6. The Full-Game Mechanics Catalogue

Each mechanic below uses the five-part template in compact form. Technical behaviour is specified in the TDD and the framework.

| Mechanic | What the player does | The hook | Framework | Key tuning | Guardrail |
|---|---|---|---|---|---|
| **Movement and sprint** | Run, sprint with a stamina bar | Speed feels powerful; stamina adds choices | Risk–reward | Walk/run/sprint speeds and stamina drain per the framework tuning table | Stamina refills fast; never "stuck slow" |
| **Passing** | Tap to pass to the highlighted teammate; hold for a lofted pass | Team play feels clever | Competence, flow | Smart target selection cone | Assist is visible and adjustable |
| **Shooting** | The same model as the PK slice, under pressure | Consistent mastery from slice to match | Transfer of learning | Shot meter shortens when pressured | Clear "why I missed" feedback |
| **Super-shot** | Fill a meter by good play; unleash a flaming shot | Big payoff for sustained skill | Goal-gradient, variable reward | Meter fills from passes, tackles, saves | Keeper can still save it (~35%) |
| **Tackles and shoulder barges** | Timed steal or barge | Defensive heroics | Competence | Timing window ~200 ms; fouls are rare and arcade-forgiving | No injury or long stun; max stun 0.6 s |
| **Keeper drama** | Manual or assisted saves, quick throw-outs | Every save is a moment | Peak moments, near-miss | Fingertip saves with slow-mo | Assisted keeper option |
| **Power-ups (optional mode)** | Pick-ups such as Mega-Ball and Ice Boots | Chaos, comedy, surprise | Variable reward | Off in ranked; on in Party mode | Never purchasable |
| **Comeback "Momentum"** | The losing team's super-meter fills slightly faster | Hope stays alive | Flow, loss aversion | +15% fill rate when 2+ goals behind | Shown openly; capped so it never decides matches |
| **Instant replay** | Auto-replay of goals; save favourites | Pride, sharing | Peak-end, social proof | 6–8 s ring buffer | Always skippable |
| **Cups** | A bracket of 4–8 matches; draws go to the PK shootout | A story arc with a climax | Zeigarnik, dramatic arc | Saves between rounds | No entry fees, no decay |
| **Leagues/seasons** | Weekly table vs CPU clubs or friends | Long-term goals | Goal-gradient, identity | 6-week seasons | Rewards cosmetic only |
| **Challenges** | Skill puzzles ("score 3 curve goals") | Directed mastery | Curiosity gap, competence | 3 daily, 5 weekly, all optional | Never required for core content |
| **Cosmetics and crests** | Kits, crests, boots, celebrations | Self-expression, IKEA effect | Identity | Earned by play | No paid random boxes |
| **Local multiplayer** | 1v1, 2v2 couch | Fellowship, banter | Relatedness | Head-to-head records | No toxic chat surfaces |

---

## 7. Onboarding: The First Five Minutes

🟢 **Simple:** A new player should score a great goal within 60 seconds, without reading anything.

🔵 **Deeper:** The **PK shootout is the tutorial**. It's the first thing any player sees, which conveniently matches our first slice.

| Time | What happens | Psychology |
|---|---|---|
| 0:00–0:20 | The game opens straight on the penalty spot; no menus. A glowing corner says "Aim here". | Zero friction (Fogg: ability) |
| 0:20–0:40 | The first shot is generously assisted and scores in slow-mo with a full celebration | Early competence, endowed progress |
| 0:40–1:30 | Three more shots introduce power, then curve, then timing, one idea at a time | Chunking; cognitive load theory (Sweller) |
| 1:30–2:30 | Swap to keeper: "Watch his hips…", then a save | Mastery of both roles; the mind-reading fantasy |
| 2:30–4:00 | A real best-of-5 vs "The Rookie" | First full loop |
| 4:00–5:00 | Result screen, then an unlock: crest editor and "Daily Penalty" | IKEA effect, ritual seed |

🟣 **Expert:** Teach by *doing*, not by *telling* (show-don't-tell onboarding, as in Nintendo's 1-1 design philosophy). Each new idea is introduced in a safe context, tested in a mild context, and then combined: the *introduce → test → twist* cadence.

---

## 8. Progression, Rewards and Economy

🟢 **Simple:** You earn coins and XP by playing. You spend them on looks, not on power. Better players win because they're better, not because they paid.

| Currency/track | Earned by | Spent on | Notes |
|---|---|---|---|
| **XP / Player Level** | Every match and shootout, with bonuses for skill moments | Unlocks modes, editors, cosmetic tiers | Never resets |
| **Coins** | Matches, challenges, cup wins | Kits, boots, celebrations, stadium themes | Fixed prices shown in coins; no conversion tricks |
| **Moment Cards** | Auto-earned from highlights (best save, longest curve) | Collection album; sets unlock titles | Duplicates convert to coins at a fair rate |
| **Titles** | Playstyle stats | Display on profile | Identity reinforcement |

🔵 **Deeper:** The economy is a *celebration layer*. Its job is to make mastery visible and give players things to show off.

🟣 **Expert:** Avoid *currency obfuscation* (multiple premium currencies hiding real prices), *artificial scarcity timers* and *paid randomness*. These raise short-term revenue but damage trust and attract regulatory risk (loot-box rules in several countries). If monetised, the model is premium or a transparent cosmetic store with fixed prices.

---

## 9. Social, Rivalry and Competition

| Feature | Description | Psychology | Guardrail |
|---|---|---|---|
| Head-to-head records | Local profiles track rivalries | Relatedness, rivalry | Friendly framing |
| CPU rivals with memory | Personalities remember your history and react | Narrative, rivalry | Playful tone only |
| Replay sharing | One-button clip export | Social proof, pride | Opt-in only |
| Online (later milestone) | Casual and ranked 1v1/3v3 | Competence via comparison | Skill-based matchmaking; quick-chat only; report/mute |
| Friend leaderboards (later) | Daily Penalty scores among friends | Small-pond comparison | Friends-only by default; no global shame boards |

🟣 **Expert:** Comparison to a *small, known group* motivates. Comparison to a huge anonymous ladder often demotivates the majority (the "big-fish-little-pond" effect). So friends-first is the default.

---

## 10. Live Operations and Content Rhythm

| Cadence | Content | Purpose |
|---|---|---|
| Daily | Daily Penalty (rotating personality and conditions), 3 challenges | Ritual |
| Weekly | Featured cup, 5 weekly challenges, a themed "Moment of the Week" | Mid-term goal |
| Seasonal (6 weeks) | New kits/stadium theme, a season league, a new CPU personality | Novelty, long-term goals |
| Events | World-cup-style tournaments, holiday party modes (power-ups on) | Spikes of excitement |

🟢 **Simple:** Something small every day, something medium every week, something big every six weeks, and *nothing* you lose by taking a break.

---

## 11. Measuring What Matters: Metrics and KPIs

| Metric | What it tells us | Healthy target (early) |
|---|---|---|
| Moments-per-minute | How often players feel a "wow" | ≥ 2 per minute in matches; ≥ 4 per minute in shootouts |
| Rematch rate | Is the minute loop compelling? | ≥ 60% |
| Day-1 / Day-7 return | Is the daily ritual working? | D1 ≥ 40%, D7 ≥ 15% (web benchmarks vary) |
| Median session length | Is it satisfying but not exhausting? | 8–20 min |
| "Why I lost" clarity | Readability | ≥ 80% can explain |
| Rage-quit rate | Frustration | < 5% of matches |
| Share rate | Pride moments | ≥ 3% of sessions export a clip |
| Healthy-play signal | Sessions ending voluntarily before the 45-min summary | Majority |

🟣 **Expert:** Pair every engagement metric with a *wellbeing counter-metric*. Session length alone can be gamed by friction; it must be read together with rage-quit rate and voluntary session endings.

---

## 12. The Ethical Engagement Charter

🟢 **Simple:** We want players to love the game and still feel good about their time. These rules are not optional.

1. **Skill decides outcomes.** No hidden rubber-banding, no paid advantages.
2. **No paid randomness.** No loot boxes, no gacha, no paid "spins".
3. **Leaving is free.** No decaying progress, no streak punishment, no guilt messages.
4. **Honest presentation.** Visual tricks (goal-gradient bars, slow-mo) never misrepresent real values or outcomes.
5. **Respect time.** All celebrations are skippable; a friendly session summary appears after ~45 minutes of continuous play.
6. **Kids-safe by default.** No open chat; quick-chat only; no social posting without opt-in.
7. **Transparent adaptation.** Difficulty assistance is offered openly and always player-controlled.
8. **Near-misses are real.** We never fake "almost" outcomes.
9. **Data minimalism.** We collect only what improves the game; analytics are anonymised.
10. **The parent test.** If we'd be uncomfortable explaining a mechanic to a parent, it doesn't ship.

🟣 **Expert:** This charter separates **engagement** (players returning for intrinsic value) from **compulsion** (players returning to relieve anxiety or chase sunk costs). Literature on dark patterns (e.g. Zagal, Björk & Lewis) is the "never do" list we audit against at every milestone.

---

## 13. Accessibility and Inclusion

| Area | Feature |
|---|---|
| Motor | Remappable controls, hold-to-toggle options, assist aim, one-button shooting mode |
| Visual | Colour-blind palettes, high-contrast reticle, scalable UI, team identification by shape not just colour |
| Auditory | Visual cues for all audio events (hush indicator, post clang icon), subtitles for any voice |
| Cognitive | Optional simplified mode (aim + one press), slower decision timers, clear iconography |
| Comfort | Screen-shake and flash intensity sliders, slow-mo toggle, motion-reduction mode |

🟢 **Simple:** Everyone should be able to score a great goal.

---

## 14. Plain-Language Glossary

| Term | Plain meaning |
|---|---|
| **Vertical slice** | A tiny piece of the game made to final quality, to prove the whole idea works (ours is the PK shootout) |
| **Core loop** | The action you repeat most, like "aim, shoot, see result" |
| **Juice** | All the little effects (sounds, shakes, sparkles) that make actions feel satisfying |
| **Hit-stop** | A tiny freeze when something hits hard, so you *feel* the impact |
| **Flow** | Being so absorbed that time disappears, because the challenge matches your skill |
| **Near-miss** | When you almost succeed, like hitting the post |
| **Peak-end rule** | We remember experiences by their best moment and their ending |
| **Zeigarnik effect** | Unfinished tasks stay on our mind |
| **Goal-gradient** | We try harder as we get close to a goal |
| **Endowed progress** | Being given a head start makes us more likely to finish |
| **IKEA effect** | We value things more when we helped build them |
| **Loss aversion** | Losing something feels worse than gaining the same thing feels good |
| **Variable reward** | A reward that changes, so it stays surprising |
| **SDT** | Self-Determination Theory: we're motivated by Autonomy (choice), Competence (skill) and Relatedness (connection) |
| **MDA** | Mechanics (rules) → Dynamics (what happens in play) → Aesthetics (how it feels) |
| **Tell** | A clue an opponent accidentally gives away |
| **Rubber-banding** | Secretly helping the losing side; we only allow an *open*, capped version |
| **Dark pattern** | A design trick that manipulates people against their interests; banned here |
| **KPI** | A number we track to see if the game is healthy |
| **TDD** | Technical Design Document: the plan for *how* the game is built |

---

## 15. The Designer's Checklist

Use this before approving any feature.

| ✔ | Question |
|---|---|
| ☐ | Does it serve a pillar and a fantasy moment (strike, save, comeback)? |
| ☐ | Can a beginner understand it in 10 seconds? |
| ☐ | Does it have expert depth? |
| ☐ | Which psychology principle drives it, and is that principle used honestly? |
| ☐ | What is its guardrail? |
| ☐ | Is the feedback instant and unambiguous? |
| ☐ | Is it skippable or optional where it costs time? |
| ☐ | Does it pass the parent test? |
| ☐ | Can we measure whether it works (metric + counter-metric)? |
| ☐ | Is it reusable from, or reusable by, the PK slice systems? |

---

## 16. How This Document Connects to the Others

| Document | Role | Authority |
|---|---|---|
| **Game Design Document (this file)** | *What* the game is and *why* it's fun | **Master source** for design intent, player experience, psychology and scope |
| **Technical Design Document** (Arcade_Soccer_TDD.md) | *How* the game is built: architecture, modules, data, budgets, testing. The PK slice spec is in Part B, with its gate review in B.15; full matches are in Part C | Master source for technical decisions; must implement this GDD |
| **Arcade Soccer Three.js Framework** | The original systems blueprint and how-to guides | Reference detail; where it conflicts with the TDD, the TDD wins |

**Current production decision (latest):** The **PK Shootout is the first vertical slice** (Chapter 3). All three documents follow this order: slice first, gate review, then full matches.

**Tuning numbers:** Every number in this GDD mirrors the TDD's TuningConfig (TDD B.13 for the slice, Part C for full matches). If the two ever disagree, the GDD sets the design intent and the TDD records the implemented value, and both documents are updated together in the same change.

### Change Log

| Version | Date | Changes |
|---|---|---|
| Master v1.0 | Oct 2026 | First master GDD: pillars, core loop, mechanics, psychology, modes, progression, metrics |
| Master v1.1 | 12 Oct 2026 | PK Shootout confirmed as the first vertical slice; Technical Design Document created and linked; full-game values (3v3, 40×25 m pitch, super shot 35%, comeback boost +15%, stun 0.6 s, tackle window ~200 ms) aligned with TDD Part C |
| Master v1.2 | 12 Oct 2026 | Aligned with TDD v1.1 hardening pass: added the design intent for fair "commit, then reveal" hidden information in the Hot-Seat Duel (3.9, see TDD B.11). The underlying slice tuning, timings and conversion target are unchanged; the TDD v1.1 edits (run-up phase, keeper reaction times, ball constants, touch controls, context-loss recovery, conversion sweep and gate confidence) are implementation detail that already matches this GDD's design intent |

*End of Game Design Document. Version: Master v1.2.*
