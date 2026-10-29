# Asset register

Every file under `assets/` needs a source and a licence before it enters the build (TDD E.3).

| File                         | Use                        | Source                                                                                                 | Licence                                                                             | Status                                                   |
| ---------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `characters/fox-captain.glb` | Penalty shooter and keeper | User-supplied Meshy export of a Mixamo-rigged fox captain, included by the project owner for this game | Supplied by the project owner for this game. Not a third-party open-source licence. | The 2048 PNG was resized to a 1024 JPEG for the browser. |

Generated at runtime, not stored as files:

| What                 | Where                         | Notes                                                                            |
| -------------------- | ----------------------------- | -------------------------------------------------------------------------------- |
| Grass stripe texture | `src/presentation/pitch.ts`   | Canvas pixels, no third-party image                                              |
| Crowd blocks         | `src/presentation/greybox.ts` | Instanced boxes, stand-in for the crowd                                          |
| Jersey number 9      | `src/presentation/players.ts` | Canvas plate on the shooter's back                                               |
| Keeper kit           | `src/presentation/players.ts` | Recolor of the fox albedo: white chest becomes the shirt, orange shifts to green |
