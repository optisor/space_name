# Storage units — implementation plan

**Goal:** stage 3 of the base logistics. A storage unit is a machine from the lander's kit (key 5, 2 in the kit),
1.8 m square and 2.6 m tall on four legs, with a machine arm on a post off its +x side. It holds blocks and ore up to
10 t. Its arm gathers every block and ore drop within 5 m, one at a time like the machine arms, but leaves a drop that
a machine's arm wants now and reaches. It feeds the builder only arm to arm, one block at a time. When the builder's
tray is within the storage arm's reach, it lifts a block the queue wants out of the unit and lowers it into the tray.
Otherwise, when the two arms' reaches overlap, it sets the block down on a clear spot both reach, and the builder's arm
takes it. E at a unit opens the Hold tab with the unit's column. Its light is green while it has room for a 1.5 t block
and amber when it hasn't. Taking it back is refused while it holds anything. Its contents are saved with the base.

**Architecture:**
- A new machine kind `'storage'` in `src/data/modules.ts`.
- `Base` holds each unit's store, an `ArmInput` over a block-only `Cargo` of 10 t, keyed by module id.
- `MachineArm` gains a hand-out cycle. It reaches to its own hopper, takes one block out of its store (lent, so a save
  keeps it in the store), carries it as a held drop, and either lands it in another machine's input or lets it go over
  a ground spot.
- `BaseArms` makes an arm for every storage unit (key = module id, kind `'storage'`), decides what it gathers, and
  starts hand-outs to the builder.
- The view draws the unit, its arm and its light.
- The session opens the unit's column in the Hold tab on E.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/logistics.md](../design/logistics.md) section 3 (binding), with the storyboard
`docs/storyboards/storage-units-mockup.html`. It builds on section 2 (machine arms), whose code and plan
([2026-12-15-machine-arms.md](2026-12-15-machine-arms.md)) define `MachineArm`, `ArmInput`, `BaseArms`, claims and held
drops. Everything there keeps working.

## Global Constraints

- Nothing about how the work was produced may appear anywhere: not in commits, code, comments or docs. No
  `Co-Authored-By` or "Generated with" lines, and no folders named after tools.
- Stage files by name (`git add <file> <file>`). Never use `git add -A` or `git add .`.
- Commit messages follow the repo's style: `feat(game): ...`, `fix(game): ...`.
- Every number that is behaviour goes in `src/data/tuning.ts` with a comment. Model shapes stay in the model files.
- `machineArm.ts`, `arms.ts`, `base.ts` and `drops.ts` never import Three.js.
- No per-frame allocation in `MachineArm.step`, `BaseArms.step` or the want functions. The exceptions are the item a
  gripped drop becomes, and the drop a hand-out creates (once a cycle). The hand-out decision and the spot search run
  only on an arm's scan (`scanEvery`), not every frame.
- No lights or new material kinds during play. The unit's model is built like the other machines' in `BaseView.sync`
  from `mats.get(...)` standard materials. The light is two meshes (green and amber) of the kind the extractor's lit
  mark already uses, one shown at a time (visibility swap, no material swap). The storage arm is `buildArm(mats)`, like
  an extractor's.
- Existing behaviour stays: the builder's queue, sources (backpack, mule, hold within 30 m), screen and Take all; the
  extractor's feed; the machine arms' cycle, claims, ground and reach checks.
- The full test suite runs once, at the end of the last code task (Task 4). Each task runs only its focused test files
  plus `npx tsc --noEmit -p .`.
- Real-GPU checks only in Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`.

## Plan rulings

1. **The kind.** `'storage'` joins `MachineKind`, `MODULE_KINDS`, `isMachineKind` and `BUILD_KINDS` (last, so key 5),
   with `BUILD_NAMES.storage = 'Storage unit'` and `STARTER_KIT.storage = 2`.
   - `MODULES.storage`: `{ half: { x: 0.9, z: 0.9 }, height: 2.6, kw: 0, legs: 0.85 }`.
   - The network counts only solar, generator and extractor, so a unit draws nothing.
   - An older save's kit without `storage` loads with `STARTER_KIT.storage` less the units already placed (the
     existing per-kind rule).
2. **Posts.** A helper `armPost(m: Module): Vec3 | null` in `base.ts` gives the post foot for an extractor (the
   existing `extractorPost`) or a storage unit (post at tuning `post.storage` = `[1.15, -0.55]`, foot at
   `m.y - m.legs[1]`), and null for other kinds. Every place that special-cases the extractor's post uses it instead:
   - the `'post'` collision shapes;
   - the fixture rects;
   - the plan's own rects;
   - the arms' sites.
3. **The store.** `Base.stores: Map<number, ArmInput>`, one per storage module. It is made when the module is added and
   dropped when it is taken back.
   - `put` is a `BlockCargo` (a `Cargo` subclass whose `canAdd` refuses `item`-kind items) with
     `limitKg = T.base.storage.kg` (10000).
   - `ArmInput` gains a lent list: `lend(key, item, kg)` when an arm takes an item out to hand on, `unlend(key)` when it
     arrives (gone from the store for good), and `restore(key)` when the hand-out fails (back into `put`).
   - `inKg()` returns put + riding + lent, for the room check.
   - `toJSON` writes put, plus riding, plus lent. So a save mid-cycle keeps an item going in as in, and one going out
     as still in.
4. **Saving.** `BaseJSON.stores?: { id: number; cargo: CargoJSON }[]`, optional.
   - Older saves load with empty stores.
   - A store holding a non-block, non-ore item, or for an id that is not a storage module, is refused as corrupt.
   - Version numbers stay.
5. **Taking back.** `removeRefusal` returns `'Empty it first'` for a storage unit whose store has anything put, riding
   or lent.
6. **Gathering (`wantStore`).** A storage arm wants a drop when all of these hold:
   - it is a block or ore drop (drops are only those kinds);
   - its kg fits the store's room: `limitKg - inKg() >= kg`;
   - no machine arm wants it and reaches it. Machine arms are the builder's (its `wantBlock >= 0`) and the extractors'
     (`wantIce >= 0`). "Reaches" means within that arm's `reach` of its post along the ground.
   - Its rank is 0 (nearest first).
   - Storage arms do not defer to each other: claims keep them apart.
7. **Hand-outs.** On each scan while it rests, a storage arm checks whether to hand the builder a block. It needs all of
   these:
   - a builder;
   - a material `m` with `builder.wanted(m) >= 0` and `store.put.count(m) > 0`, taking the lowest-rank such `m`;
   - no drop of a wanted material resting within the builder arm's reach;
   - no other arm already handing out to the builder.

   Then it picks a destination:
   - **Tray:** when the builder site's `into` point is within `reach` of this arm's post along the ground and within
     its stretch.
   - **Spot:** otherwise, `handOffSpot(storageSite, builderSite, blocked, groundAt)`. It searches points on the segment
     between the two posts and 1 m to either side of it, every 0.5 m. A point qualifies when it is within `reach - 0.5`
     of both posts, its ground is finite and within `below` of both feet, and it lies outside every base rect (machines,
     hatches, posts, the builder, the port) grown by 0.5 m. The first point found nearest the midpoint wins. Null means
     no hand-out.

   The arm reaches to its own `into` point (`reachSeconds`) and grips (`gripSeconds`). At grip it takes one `m` out of
   `put` (`lend`) and makes a held drop at the claw: `Drops.putHeld(kind, material, tonnes, at, key)`, which returns the
   drop, claimed and held. With the tray as destination it also rides on the builder's input.

   It swings (`swingSeconds`) to the destination:
   - the builder's `into`: take the drop, `land` it on the builder's input, `unlend` it from the store;
   - or 0.35 m (`over`) above the spot's ground: `letGo`, `unlend`. The drop falls the last bit and rests, unclaimed,
     and the builder's arm takes it because the builder wants it. The storage arm leaves it (ruling 6).

   If the store no longer holds `m` at grip, it folds back empty. If its unit is taken back mid-carry, the drop is let
   go, `restore` does not apply (the unit is gone, and the drop lies on the ground), and the builder's input `unride`s.
8. **Ground height.** `BaseArms.step` takes a `groundAt(x, z): number` (NaN while not loaded, −∞ with nothing under).
   The session passes one made once, from `groundBelow(this.worldSolid, ...)`, as the loading port does. Tests pass
   flat ground.
9. **Keys and kinds.** A storage arm's key is its module id, the same as an extractor's, and its `ArmKind` is
   `'storage'`. The site comes from `storageSite(m)`: post from `armPost`, `into` from tuning
   `into.storage = [0, 2.75, 0]`, top `m.y + 2.6`.
10. **E.**
    - Looking at a storage unit within `T.base.storage.useReach` (2.5 m), found with the existing `pickPiece` aim,
      shows the prompt "E: storage unit".
    - E opens the Hold tab (`onPanel('hold')`) with `stores.storage` set to that unit's `put`, beside the backpack and
      the mule when near. The hold itself is not shown.
    - The screen closes past `closeReach` (4 m), when you board, when the unit is taken back, or by the screen's own
      close, like the loading port.
    - `LoadPlace` and `StoreId` gain `'storage'`, and `STORE_NAME.storage` is `'Storage unit'`. Moves into it respect
      its limit and refuse tools, packs and charges, through `canAdd`.
11. **Light.** `BaseView` gives each unit's model two light meshes. `setStoreFull(id, full)` shows the green one while
    `limitKg - inKg() >= T.base.storage.fullBelowKg` (1500) and the amber one otherwise. The session calls it per unit
    each frame, which is cheap: two visibility writes.
12. **Debug.** `Session.debugArms()` also reports each store's kg, and each arm's destination kind (`'tray' | 'spot' |
    null`), for the real-GPU check.

## Tuning

Under `base.arm`, add `storage: [1.15, -0.55]` to `post` and `storage: [0, 2.75, 0]` to `into`. Then add after `arm`:

```ts
    // Storage units (logistics design, 3).
    storage: {
      kg: 10000,          // most a unit holds, blocks and ore: about 4 to 6 rock blocks; bigger models later
      fullBelowKg: 1500,  // room under which its light turns amber: no room for a light block
      useReach: 2.5,      // m within which E opens it
      closeReach: 4,      // m past which its screen closes
      spotStep: 0.5,      // m between the points tried for a hand-off spot
      spotSide: 1,        // m either side of the line between the posts that points are tried
      spotMargin: 0.5,    // m a hand-off spot keeps from every machine, hatch, post and the builder, and inside both reaches
    },
```

---

### Task 1: The storage unit as a machine, and its store

**Files:** `src/data/modules.ts`, `src/data/tuning.ts`, `src/game/machineArm.ts` (`ArmInput` lent list only),
`src/game/cargo.ts` (or a new `src/game/blockCargo.ts` for `BlockCargo`), `src/game/base.ts`,
`tests/game/base.test.ts` (or the base test file that exists), `tests/game/machineArm.test.ts` (ArmInput only).

**Interfaces produced:** `'storage'` kind; `T.base.storage`; `post.storage`; `into.storage`; `armPost(m)`;
`Base.stores`; `BlockCargo`; `ArmInput.lend/unlend/restore/inKg`; `removeRefusal` "Empty it first"; `BaseJSON.stores`.

Requirements: plan rulings 1–5, and the tuning above.

Tests to write first (they fail, then pass):
- Adding a storage module makes an empty store with limit 10000. Taking it back removes the store.
- `BlockCargo` refuses an `item` kind and takes a block up to the limit.
- `ArmInput`:
  - `lend` takes nothing from `put` itself (the caller already took it) but counts in `inKg()` and in `toJSON()`;
  - `unlend` forgets it;
  - `restore` puts it back into `put`.
- `removeRefusal` is `'Empty it first'` with a block in the store, and null when it is empty (and you are not inside
  it).
- Save → load keeps a store's contents, including riding and lent items. An older record without `stores` loads with
  empty stores. A store with a tool in it, or for a non-storage id, throws.
- An older record's kit without `storage` gets 2 less the units placed.
- `armPost` gives the storage post at `[1.15, -0.55]` turned by yaw, with its foot at `y - legs[1]`. The base's
  collision shapes include a `'post'` for each storage unit. Placement refuses a machine overlapping a storage unit's
  post.

Steps: write the tests, run `npx vitest run <those files>` (fail), implement, run them again (pass), `npx tsc --noEmit -p .`,
commit `feat(game): storage units as machines, with a 10 t store each`.

### Task 2: The hand-out cycle in `MachineArm`

**Files:** `src/voxel/drops.ts` (`putHeld`), `src/game/machineArm.ts`, `tests/voxel/drops.test.ts`,
`tests/game/machineArm.test.ts`.

**Interfaces consumed:** `ArmInput.lend/unlend/restore` (Task 1).

**Interfaces produced:**
- `ArmKind` gains `'storage'`.
- `Drops.putHeld(kind: 'block' | 'ore', material: number, slot: number, tonnes: number, at: Vec3, key: number): Drop`.
  It appends a drop that is claimed by `key`, held, resting, and at `at`. It is not saved, as held drops already
  aren't.
- `ArmDrops` gains `'putHeld'`.
- `MachineArm.handOut(drops: ArmDrops, store: ArmInput, material: number, dest: Vec3, destInput: ArmInput | null): boolean`.
  It starts the cycle from rest or fold. It returns false when the arm is busy or the store lacks `material`.
  `destInput` null means "let go at `dest`".
- `MachineArm.handing: 'tray' | 'spot' | null` reports the cycle under way.

Requirements: plan ruling 7's arm part.
- The reach to its own `site.into` uses the existing `moveTo`/`moveRound`, including the swing height and reach cap.
- At grip:
  - take one block of `material` out of `store.put` (`Cargo.take(material)`) and `lend` it;
  - make the held drop with `putHeld` at the claw less `over`, with its tonnes from `itemKg` (blocks carry no tonnes:
    pass 0, as gathered block drops do);
  - with `destInput`, `ride` it there.
- The swing goes to `dest`; for a spot, `dest.y` is the spot's ground + `over` + half a drop.
- On arrival:
  - with `destInput`: `drops.take(id)` then `destInput.land(key)`, `store.unlend(key)`;
  - without: `drops.letGo(d, key)`, `store.unlend(key)`.
  - Then it looks for its next job as after a delivery: `choose` for a gathered drop, else fold.
- `release(...)` mid-hand-out: let the drop go, `destInput?.unride(key)` and `store.unlend(key)`. The unit is gone, and
  the drop now lies on the ground.
- A hand-out never gathers: during it the arm does not scan.
- Existing gathering behaviour is unchanged.

Tests to write first:
- `putHeld` makes a held, claimed drop that `saved()` leaves out and step does not move.
- A storage arm with a store holding 2 regolith and a tray `dest` within reach:
  - after about `reach + grip + swing` seconds the destination input holds 1 regolith;
  - the store holds 1 and has no lent item;
  - the arm then folds;
  - the cycle time is within one frame of 2.5 s.
- With `destInput` null and a ground `dest`, the drop is let go there: it ends resting within 0.5 m of `dest`
  horizontally, unclaimed, and the store has lost it.
- `handOut` returns false while the arm reaches for a gathered drop, and when the store lacks the material.
- Mid-swing `release`: the drop falls, the dest input has nothing riding, the store has nothing lent.
- A save mid-hand-out keeps the block in the store: `toJSON` of the store counts it.

Steps as Task 1. Commit `feat(game): a machine arm can hand a block out of its store into a tray or onto the ground`.

### Task 3: Storage arms in `BaseArms`: gathering and hand-outs to the builder

**Files:** `src/game/arms.ts`, `tests/game/arms.test.ts`.

**Interfaces consumed:** Tasks 1–2.

**Interfaces produced:**
- `storageSite(m)`.
- `handOffSpot(a: ArmSite, b: ArmSite, blocked: (x: number, z: number) => boolean, groundAt: (x: number, z: number) => number): Vec3 | null`,
  exported and pure.
- `BaseArms.step(dt, base, drops, waits, groundAt)`: a new last parameter, defaulting to a function returning NaN (no
  spot found) so old callers compile.
- `BaseArms.storeArms()` or similar for the session's debug.

Requirements: plan rulings 6–9.
- `sync` makes and drops storage arms with their modules. A dropped one releases, as extractors' do.
- Each storage arm steps with `wantStore` and its own store as the input.
- On its scan while resting, it runs the hand-out decision (ruling 7). The scan cadence is its own, using the arm's
  phase: decide only when `phase === 'rest'`, at most every `scanEvery`, kept in a per-arm timer array (no allocation).
- `blocked` tests the point against the base's rects (machines' footprints, hatches, posts, the builder's box, the
  port's), each grown by `spotMargin`. Use the existing rect helpers in `base.ts`.
- The extractor's and the builder's existing wants are unchanged, except that a storage arm's claim keeps them off a
  drop, as any claim does.

Tests to write first, with a real `Drops` on flat ground as the existing `arms.test.ts` does:
- A storage unit with block drops 3 m and 7 m off its post gathers the 3 m one and leaves the 7 m one.
- Full store: a drop heavier than the room left is left.
- A queued brick job, the builder's arm reaching a regolith drop, and a storage unit whose arm also reaches it: the
  builder's arm gets it and the storage arm never claims it. A basalt drop there goes to storage.
- An extractor with hopper room and an ice drop within both reaches: the extractor's arm gets it.
- Hand-out into the tray: a storage unit 4 m from the builder (tray in reach) holding regolith, with a brick queued and
  no drops about, puts regolith into the builder's input. It hands out no more than the queue wants: with the queue
  needing 2, at most 2 arrive, and the store keeps the rest.
- Hand-out via a spot: a storage unit 8 m from the builder (tray out of reach, reaches overlap) sets regolith down
  within both reaches, and the builder's arm then takes it into the builder's input.
- No overlap (a unit 12 m off): nothing is handed out.
- `handOffSpot`:
  - picks a point within both reaches and outside blocked areas;
  - moves aside when the midpoint is blocked;
  - gives null when every point is blocked or the posts are too far apart.

Steps as Task 1. Commit `feat(game): storage arms gather drops round them and hand the builder what it needs`.

### Task 4: The drawn unit, its light, E, and the session (last code task: one full run)

**Files:** `src/game/moduleModels.ts`, `src/game/baseView.ts`, `src/game/itemIcons.ts` (the build strip's picture for
`storage`), `src/game/equipment.ts`, `src/game/equipView.ts`, `src/game/loadingPort.ts` (`equipStores` gains
`storage`), `src/game/session.ts`, `src/main.ts` if `debugArms` needs nothing new, the matching test files
(`tests/game/baseView.test.ts`, `tests/game/equipView.test.ts`, `tests/game/loadingPort.test.ts`, and others as
relevant).

Requirements: plan rulings 10–12.
- **Model.** A body box in a grey-blue standard material, a rim, a small hatch on top, legs as the other machines (the
  shared leg code), and the green and amber light panels on its −z face, half-way up. It unfolds when placed, like the
  others.
- **Arm.** `BaseView.sync` builds a storage unit's arm as it does an extractor's (hidden until posed and unfolded).
  `armOf(id)` serves both. `Session.drawArms` already poses any non-builder arm by key; check that it covers storage
  arms.
- **Build strip.** Key 5 selects the storage unit, and its picture is drawn like the other machines' (pictures, not
  text).
- **E.**
  - `EState` gains `storageLooked`, and the E decision opens the storage unit at the same priority as the port.
  - The prompt reads "E: storage unit".
  - The screen opens with `stores.storage`, and closes as ruling 10 says.
  - `equipStores` takes `storage: Cargo | null`.
  - The equipment screen shows the column with its name and tonnes, as it does the hold, and lets you move stacks in
    and out.
- **Light.** The session calls `baseView.setStoreFull(id, full)` for each unit each frame.
- **Arms.** The session passes `groundAt` to `arms.step` (made once, NaN while not loaded).
- **Debug.** `debugArms()` reports stores and `handing` (ruling 12).
- **Tests:**
  - `BaseView` builds a storage model with an arm, and `setStoreFull` swaps the light's visibility;
  - `equipStores` includes `storage` when given;
  - the equipment screen lists the storage column with name `'Storage unit'`;
  - moving a block into a full storage column is refused;
  - a tool can't be moved into it.
- Then run the **full suite** once (`npx vitest run`) and `npm run build`, and report both.

Commit `feat(game): storage units in the game: drawn with their arm and light, opened with E`.

### Task 5 (controller): README, real-GPU check on five worlds, review page

- README: a "Storage units" bullet under The base, after Machine arms, and the loading port's "comes next" line updated.
- A real-GPU check on each world:
  - place a storage unit near the builder (tray in reach) and one 8 m off;
  - gathering: drops round the unit go in, and an item drop is left;
  - both hand-outs feed a queued brick job;
  - the light turns amber when full;
  - E opens the column;
  - frames keep the display pace;
  - no page errors.
- `reviews/storage-units-review.html` with the pictures.
