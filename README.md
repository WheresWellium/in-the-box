# Striker Rush

Arcade soccer in the browser. The first playable slice is a penalty shootout, built to ship quality before any open-play system exists.

The design documents in `docs/design/` describe the game in prose. This repository is the implementation. `docs/ARCHITECTURE.md` is the map of the code, and `docs/SLICE_STATUS.md` says which slice steps exist.

## Run

```bash
npm install
npm run dev
```

The dev server opens the penalty spot. After a beat, a driven shot bends into the goal and the camera lifts to show the arc. Strike repeats it. The arrow keys change power and curve. The tuning panel is development-only and is not part of a player build.

```bash
npm test
npm run verify
```

`verify` formats, lints, typechecks, tests, and builds.

## Stack

TypeScript in strict mode, Vite, Three.js, and Vitest. The simulation is headless. Three.js is only imported from `src/presentation`.

Hosting is a static site. `netlify.toml` caches hashed assets and does not cache `index.html`.

## Current build

S1 through S4 are implemented: the kernel, the greybox, ball flight, and goal collision. The shot model is the next step. Full-match systems stay out until the slice gate in the technical design document passes.
