# Design documents

These are the source documents for Striker Rush. They contain no implementation.

| Document | Owns | When it wins |
|---|---|---|
| `Arcade_Soccer_GDD.md` | What the game is, how it feels, why players return | Design intent and tuning targets |
| `Arcade_Soccer_TDD.md` | How it is built | Technical decisions, module boundaries, and the slice build order |
| `Arcade_Soccer_Rigging_Animation_Bible.md` | Rigs, clips, and the rule that what you see is what collides | Animation and collider authoring, once those systems are built |
| `ThreeJS_Interactive_Menu_Sandbox.md` | A separate presentation-sandbox architecture | It does not replace the TDD. Borrow its discipline (validation at boundaries, authored versus derived state, reproducible builds) without adopting its screen-template product |

The penalty shootout is the first vertical slice. Part C of the TDD (open play) does not start until the slice gate in TDD B.15 passes.

The TDD's S1 is the simulation kernel. The GDD's chapter 3.10 uses the same step numbers for a different sequence that starts with the stadium. The TDD wins that ordering. The greybox in this repo is TDD S2, built on top of that kernel.
