---
name: watching-the-sweep
description: Use when someone wants to see the penalty simulation, the conversion sweep, or the fox kick on the pitch, including from a terminal or a /watch command.
---

# Watching the sweep

## Overview

Watch mode plays the conversion samples on the pitch, one kick at a time. The shootout stays off. The tally is the only score.

## When to use

- "Show me the simulation", "watch the kicks", "open watch mode"
- A terminal request for the sweep
- The `/watch` command

Skip this when the task is to change a kick's result or the 78.8% sweep. Watching does not retune.

## Recipe

1. From the repo root, run `npm run watch`.
2. Leave that process running. It serves `http://127.0.0.1:5173/?watch=1&quality=high` and asks the OS to open it.
3. If the browser does not open, give that URL. `watch=1` is the mode. `quality=high` keeps the fox, shadows, and full resolution.
4. Confirm the page: the top-right tally names the personality and the zone, then `goals/taken` and a percent. The scoreboard is hidden. Keys do not shoot or dive.
5. Stop with Ctrl-C in that terminal. Do not kill a different preview on port 4173 unless it is stale and blocking the user.

## What is on screen

Each sample arms, charges to its power, strikes, then holds 75 ticks. The next sample follows. The keeper is the sample's personality. The shooter is the fox. The ball uses the same flight as a played kick.

## Common mistakes

- Opening `/` without `watch=1`. That is a human match, not the sweep.
- Leaving the shootout engaged. Watch mode must call `setEngaged(false)` or the ball gets parked and the roles swap.
- Binding the gamepad while watching. `humanShoots` and `live` stay false so a pad cannot fight the script.
- Rebuilding the 51,000-kick sweep to "fix" what you see. The picture is the existing samples.

## Red flags

- A second server on 5173 (`strictPort` should fail; free the port or pick it)
- Player controls visible as the way to take the watched kick
- Any edit to `sampleAt` or zone power while only trying to watch
