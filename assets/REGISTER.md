# Asset register

Every file under `assets/` needs a source and a licence before it enters the build (TDD E.3).

| File | Use | Source | Licence | Status                                                                               |
| ---- | --- | ------ | ------- | ------------------------------------------------------------------------------------ |
| —    | —   | —      | —       | The greybox is procedural. No external model, texture, or audio file is shipped yet. |

Generated at runtime, not stored as files:

| What                 | Where                         | Notes                                   |
| -------------------- | ----------------------------- | --------------------------------------- |
| Grass stripe texture | `src/presentation/pitch.ts`   | Canvas pixels, no third-party image     |
| Crowd blocks         | `src/presentation/greybox.ts` | Instanced boxes, stand-in for the crowd |
