# Storage yard, stage 1: the small tower arm

**Goal:** a belt feeds a tower arm that stacks real blocks in towers round itself; its computer sends blocks back out.

**Spec:** [docs/design/storage-yard.md](../design/storage-yard.md)

**Approach:** `yardarm` is a new machine kind, so the kit, X, M, screens and power already know it. Its foot is the
machine's footprint; the tray, the control post and the pad are the yard's own. All stacking is in `yard.ts`, pure, in the
machine's own frame, working on the world through a small interface. The towers are never stored: they are read from
the block grids.

**Constraints:** no `Math.random`; no shader program built in play; old saves load; no block is ever lost or doubled.

| Task | Files | Tests |
|---|---|---|
| 1. Stacking logic: bays, scan, sorting, mixed tower, ore bin, requests, arm path, save | `src/game/yard.ts`, `src/data/tuning.ts` | `tests/game/yard.test.ts` |
| 2. The machine: data, planning on a flat pad, protection, collision, power, base save | `src/data/modules.ts`, `base.ts`, `baseShape.ts`, `yardPlan.ts` | `tests/game/yardPlan.test.ts`, `tests/data/modules.test.ts` |
| 3. The world side: setting and taking many blocks at once; belts in and out | `digSession.ts`, `planetScene.ts`, `yardBelts.ts`, `arms.ts` | `tests/game/yardBelts.test.ts` |
| 4. The model: foot, mast, arm, claw, tray, post, bin; the ghost with its coloured pad | `yardModel.ts`, `yardView.ts`, `buildMode.ts`, `moduleModels.ts` | `tests/game/yardModel.test.ts` |
| 5. The computer: status, pictures, map, Send and Cancel | `pieceStatus.ts`, `pieceSettings.ts`, `pieceScreen.ts`, `game.css` | `tests/game/yardScreen.test.ts` |
| 6. The session: stepping, taking back, saving; checks in the running game; README | `session.ts`, `README.md` | in the browser, on a real graphics card |

For stage 3: a medium arm reaches past nearer towers, so its arm must come down over them from above. The small arm's
towers all stand next to the mast, so it never has to.
