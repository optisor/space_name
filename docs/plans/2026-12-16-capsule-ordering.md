# Ordering from the capsule — implementation plan

**Goal:** stage 5 of the base logistics, and the stage 4 change the storyboard picked (4B).
- **Ordering.** A fourth dash screen in the capsule, "Base stores". Clicking it opens a panel that pictures every storage unit's contents. You click pictures to order blocks and ore to the hold.
- **Delivery.** The ordering unit's arm puts each ordered thing onto a run that ends at the loading port, and the port's arm lifts it into the hold.
- **Refusals.** An order is refused if it doesn't fit the hold, if the unit has no run to the port, or if it asks for more than the unit holds.
- **Belts on partly filled ground.** A belt laid on ground that only partly fills its cell now sits on top of that ground, which stays. Each metre has a floor, and the belt's top runs between floors without passing through ground or blocks.

**Architecture:**
- **Belt floors.** `Belt.floor` (0..1) is stored on each metre. `linkBelts`/`BeltNet` replace the stage 4 slope kinds with joint heights: at each joint the belt is at the higher of the floors that meet there. `BeltView`, `top()`, `surface()` and the collision slab follow from that.
- **Orders.** Orders are a new pure module, `src/game/orders.ts`, saved with the base. Riders carry an order tag. `BaseArms` sends ordered things on runs ending at the port and credits arrivals.
- **The screen.** A new `ScreenId` `'stores'` sits on the dash. Its panel is a DOM panel like the equipment screen's.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/logistics.md](../design/logistics.md) is binding: section 5, plus section 4's "Where it can go" and "Joining" rows as amended for 4B. The storyboard is `docs/storyboards/capsule-ordering-mockup.html`. Everything from stages 1–4 keeps working.

## Global Constraints

- Nothing about how the work was produced may appear anywhere: not in commits, code, comments or docs. No `Co-Authored-By` or "Generated with" lines, and no folders named after tools.
- Stage files by name (`git add <file> <file>`). Never use `git add -A` or `git add .`.
- Commit messages follow the repo's style: `feat(game): ...`, `fix(game): ...`, `docs: ...`.
- Every number that is behaviour goes in `src/data/tuning.ts` with a comment. Model shapes stay in the model files.
- `belts.ts`, `machineArm.ts`, `arms.ts`, `base.ts`, `builderUnit.ts`, `drops.ts` and `orders.ts` never import Three.js.
- No per-frame allocation in the following:
  - `BeltNet.step`, `MachineArm.step`, `BaseArms.step`, the want functions and the belt view's per-frame update;
  - the stores screen's face, which is redrawn only when its lines change (the `ScreenCache` key, as for the other screens).

  Joint heights are rebuilt only on a base revision. Decisions about what to put on a start run on an arm's scan.
- No lights or new material kinds during play. Any new mesh is built from `mats.get(...)` at load and is in the scene at `warmShaders()`.
- Existing behaviour stays the same for:
  - blocks, digging and partial ground;
  - the builder's queue, tray and Take all;
  - stage 2–4 arms, storage, belts and the port;
  - the other cockpit screens and the equipment panel.
- The full test suite runs once, at the end of the last code task (Task 3). Each task runs only its focused test files plus `npx tsc --noEmit -p .`.
- Real-GPU checks run only in Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`.

## Plan rulings

1. **Floors.**
   - `Belt.floor` is a number in [0, 1): how far up its own cell the metre rests. It is 0 on an empty cell over solid ground or a block. On a partial cell it is the ground's top at the cell's middle minus the cell's bottom, measured when the metre is laid.
   - Saved; older records load with 0. Their cells were cleared, so 0 is right.
   - The metre's floor height is `y + floor`.
2. **Laying on partial ground (4B).**
   - `planBelt` accepts the aimed cell when it is EMPTY over a solid cell, or when it holds partial ground (`BeltEnv.replaces` becomes `BeltEnv.floorAt(cell): number | null`, null meaning not partial).
   - A partial cell whose floor would be over `T.belts.maxFloor` (0.8) is refused with "Too full: lay it one higher". Build mode's aim then offers the cell above, which stands on that ground: the support check counts partial ground below as support.
   - Laying no longer clears ground (remove the `clearGround` call for belts; keep `DigSession.clearGround` only if something else uses it, otherwise delete it with its test).
   - `Base.protects` covers the belt's own cell (its ground) as well as the cell under it, with the same "A belt stands on it" message.
3. **Joint heights** replace the stage 4 slope kinds (`slp`, the dip, peak, same-direction and single-feeder link rules).
   - Links: a metre links to the metre in front of it at the same y or y±1, as before. With floors, a ±1 step's real height difference is `1 + floor difference`; refuse a link when it is over 1.2 m (`T.belts.maxStep`), which the run then treats as an end.
   - Each metre has one back-edge height and one front-edge height:
     - The back edge is the max of its own floor height and the floor heights of all metres that feed it.
     - The front edge is the next metre's back edge, or its own floor height at a run's end.
     - At a start, the back edge is its own floor height.
   - The top runs straight from the back edge to the front edge, plus `T.belts.height`. A dip is bridged level, a whole-block step is a ramp on the lower metre, and a join shares one back-edge height.
   - `BeltNet` keeps `e0[i]` and `e1[i]` in flat arrays, rebuilt in `rebuild`. `top(i)`, `surface(i, u)`, rider positions and `BeltView` all read them. `linkBelts` stays the one place links are decided.
   - The rider queue rules are unchanged.
4. **Headroom.**
   - If `max(e0, e1) + T.belts.height > y + 1`, the cell above the metre must be clear.
   - When laying, `planBelt` refuses "No room for the ramp", checking the new metre and the neighbours whose edges it changes.
   - Placing a block into such a cell is refused: "A belt ramp runs under it" (`Base.rampUnder`, cached per revision, reads the joint heights).
   - The parked stage 4 case (a take-back that raises an edge under a block) may still clip. Leave it.
5. **View and collision.**
   - `BeltView` draws each metre's frame from its floor height up to the top, with the top as one sloped piece from `e0` to `e1`. The chevrons follow it with a continuous phase.
   - The collision slab is flat at the floor height up to `floor + T.belts.height`. The walker steps over the rest.
   - The build ghost sits at the floor.
6. **Orders (pure, `src/game/orders.ts`).**
   - `OrderLine { id, unit, item, n, sent, aboard }`, where `unit` is the storage module id and `item` is the cargo item key/JSON as storage stacks hold it.
   - `Orders` provides:
     - `add(unit, item, d, ctx)`, which returns a refusal string or null. `ctx` gives what the unit holds of the item, the item's kg, the hold's free kg, and whether the unit can send.
     - `less(unit, item)`, `cancel(id)` (sets `n = sent`, and drops the line if nothing is left), `open()`, `next(unit)` (the line with the most unsent), `onSent(id)`, `onArrived(id)`, `onLost(id)`.
     - `pendingKg(kgOf)`, plus `toJSON`/`fromJSON`.
   - Refusal texts:
     - "No belt to the port"
     - `Only ${n} in ${unitName}`
     - `Too heavy: ${free} free in the hold`. The test is that the kg of every line's `n - aboard`, plus the addition, must not exceed the hold's free kg.
   - Done lines (`aboard === n`) stay until `clearDone()`, which the panel calls when it opens.
   - Saved in `Base.toJSON` as `orders?`.
7. **Riders remember their order.**
   - `BeltNet` keeps a parallel `Int32Array` order tag per rider (−1 for none), set by `accept(d, i, fromKey, order = -1)`. It is saved with the rider (`order?`) and restored on load.
   - `drop`, `spillSaved` and rebuild spills report the tag, so `Orders.onLost` decrements `sent`.
   - When the port's arm lands a tagged rider, it calls `onArrived`.
8. **Sending.**
   - On its scan, a storage arm that is idle and has no builder hand-out to do looks at the start metres within its reach whose run ends at the port's arm (`endOwner === PORT_ARM`).
   - If its unit has an open line with unsent items, the start is free, and the hold has room for that item plus everything already on the way to it, the arm hands one item out onto that start, tagged with the line. This uses `handOutToBelt` with the item and counts as on the way from the start of the reach, as stage 4's fix does. `onSent` fires when it starts.
   - Builder feeding keeps priority on runs to the builder. Orders use only runs to the port.
   - A unit "can send" when its arm reaches at least one start whose run ends at the port. `BaseArms.canSend(unitId)` is computed per revision.
9. **The screen.**
   - `ScreenId` gains `'stores'`. The dash has four screens, evenly spread, left to right: hold, stores, life, power. Check the cabin model and dash still fit them; keep `DASH.width`, and narrow the spread if needed.
   - The face uses `storesScreen(state)` in `screens.ts`. Its lines are:
     - `Base stores`;
     - `${units} units · ${mass}`;
     - one line per open order: `${name} ×${n} · ${aboard} aboard`, with `warn` when waiting, at most `MAX_SCREEN_LINES`.
   - `ScreenState` gains `stores?`.
10. **The panel.**
    - `src/game/storesPanel.ts` is a DOM panel like `equipmentScreen.ts`.
    - **Opening and closing:** focusing the stores screen opens it and frees the mouse, as `onPanel('locker')` does for equip. Esc or clicking outside closes it and ends the focus.
    - **Layout:**
      - Units are columns of item pictures from `itemIcons`, with counts and fill.
      - A greyed unit carries "No belt to the port".
      - The order list shows lines with a picture, `name ×n · unit`, mass, and state ("n aboard · m on the belt", "waiting: hold full", "all aboard").
      - The hold's free room is shown.
    - **Input:**
      - Click: +1. Shift-click: +5. Right-click: −1.
      - Right-click on a line cancels it.
      - A refusal flashes the picture red and shows its text.
    - The panel state is a pure function (`storesPanelState(...)`), so tests need no DOM.
11. **Session.**
    - Passes orders and the hold to `BaseArms`, and builds `stores` screen state.
    - Opens and closes the panel, and saves orders with the base.
    - Debug helpers in dev: `debugOrders()` returns the lines, `canSend` per unit and the hold's free kg; `debugOrder(unit, itemJSON, d)` returns the refusal or null.

## Tuning
```ts
belts: { speed: 1, height: 0.2, putWait: 3, maxFloor: 0.8, maxStep: 1.2 }, // add maxFloor (share of a cell a belt may rest on), maxStep (m, the most a link may rise or fall)
```

---

### Task 1: Belts on partly filled ground (4B)
**Files:**
- `src/game/base.ts`: Belt.floor, planBelt, linkBelts, protects, rampUnder
- `src/game/belts.ts`: e0/e1, top, surface, step
- `src/game/beltView.ts`
- `src/game/buildMode.ts`: the aim and ghost at the floor
- `src/game/session.ts`: `floorAt`; no clearGround for belts; the block refusal
- `src/scene/digSession.ts`, if `clearGround` goes
- `src/data/tuning.ts`
- tests: base, belts, beltView, buildMode, digSession

Requirements: rulings 1–5. Tests first:
- Laying:
  - on a partial cell, the ground is kept and `floor` is set;
  - "Too full: lay it one higher" over `maxFloor`;
  - a metre is laid on top of partial ground in the cell above.
- Protection: the ground in the belt's own cell is protected.
- Joint heights:
  - a flat run with varying floors gives edges equal to the max of neighbouring floors;
  - a whole-block step up and step down are ramps on the lower metre, matching stage 4's heights at progress 0, 0.5 and 1 for floor 0;
  - a dip is bridged level;
  - a join shares one back edge;
  - a link over `maxStep` is refused.
- Riders: rider heights follow the top, and no rider is ever below its metre's floor plus half a drop.
- Headroom refusals, for both laying and blocks.
- `BeltView` draws a sloped top and a frame down to the floor.
- Saving: an old save gets floor 0.

Commit `feat(game): belts sit on top of partly filled ground; joint heights replace ramp kinds`.

### Task 2: Orders, sending and arriving (pure)
**Files:**
- new `src/game/orders.ts`
- `src/game/belts.ts`: order tags
- `src/game/arms.ts`: canSend, sending, arriving, lost
- `src/game/base.ts`: orders saved
- tests: orders (new), belts, arms, base

Requirements: rulings 6–8. Tests first, with real `Drops` on flat ground as `arms.test.ts` does:
- `Orders`: add, +5, less, cancel and clearDone; each refusal; `pendingKg`.
- A storage unit beside the start of a run that ends at the port:
  - order 3 basalt: exactly 3 are put on, each tagged;
  - the port's arm lands them; the line reads `aboard 3`, and the unit is 3 lighter.
- With the hold nearly full: one arrives, the rest wait (no put-ons), then resume when the hold is emptied.
- A unit with no run to the port: `canSend` is false, and the order is refused.
- Builder feeding by belt still works next to an order run.
- A rider spilled by take-back: `sent` goes down and the order resends.
- Save and load keep lines and tagged riders, and nothing is counted twice.

Commit `feat(game): orders to the hold: storage arms send by belt to the port, lines count arrivals`.

### Task 3: The capsule screen and panel (last code task: one full run)
**Files:**
- `src/game/cockpitLayout.ts`, `src/game/cockpitView.ts` (and the cabin model if the dash needs it)
- `src/game/screens.ts`
- new `src/game/storesPanel.ts`
- `src/game/game.css`
- `src/game/session.ts`, `src/main.ts`
- tests: cockpitLayout, screens, storesPanel (new), and others as relevant

Requirements: rulings 9–11, matching the storyboard's steps 1–5 (the panel works as its live step 3 does). Tests:
- four dash screens in the right order, each pickable;
- the stores screen's lines;
- `storesPanelState`: greyed units, line states, refusals, clearDone on open.

Then run the full suite once (`npx vitest run`) and `npm run build`, and report both.

Commit `feat(game): the capsule's Base stores screen: order blocks and ore to the hold`.

### Task 4: Controller
README bullet, the real-GPU check on five worlds (the dash screen, the panel, an order delivered by belt into the hold, belts on uneven ground), `reviews/capsule-ordering-review.html`, and the push.
