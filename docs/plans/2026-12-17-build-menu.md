# Build bar Implementation Plan

**Goal:** Replace build mode's numbered strip with a two-row bar: groups on top, the group's pieces below, a selector
slid with the mouse wheel, left click to choose, right click to go back.

**Architecture:** A pure `BuildMenu` state machine (src/game/buildMenu.ts, no Three.js) holds the phase
(groups / pieces / placing), the selector and what it remembers. The session routes the wheel, the left and right buttons,
R and B through it by phase, and drives `BuildMode` (the ghost) from `menu.kind`. The HUD draws the two rows or the folded
placing cell from a widened `BuildHud`.

**Tech Stack:** TypeScript, Vite, Vitest (tests under tests/ only), DOM HUD.

**Spec:** docs/design/build-menu.md

## Global Constraints

- Groups are, in this order: Power & light (solar, battery, pole, lamp, polelamp) · Machines (extractor, generator, storage) · Moving things (belt, upbelt, lift) · Rooms (hatch). The group names are exactly `Power & light`, `Machines`, `Moving things`, `Rooms`.
- The wheel slides only in the groups and pieces phases, wrapping at the ends; in placing it turns the ghost (as does R).
- Left click: groups → pieces (on the piece last chosen in that group, else its first); pieces → placing (chooses the piece under the selector); placing → places.
- Right click: groups → close build mode; pieces → groups; placing → pieces (selector on the chosen piece). Outside build mode right click still places a loose block.
- B opens build mode in the groups phase, the selector on the last group used; B or Esc closes from any phase.
- The ghost is hidden in the groups phase. In the pieces phase it shows the piece under the selector, and in placing the chosen piece.
- Prompts are exactly:
  - groups: `wheel: group · click: open · right-click or B: done`
  - pieces: `wheel: piece · click: choose · right-click: back`
  - placing: `click: place · wheel or R: turn · X: take back · right-click: choose · B: done`
- Remove the `build5`…`build12` key bindings and `buildKeyIndex`; `belt1`…`belt4` stay (equipment belt slots) but do nothing in build mode.
- No per-frame allocation in the HUD update; DOM is built once and changed in place (rows rebuilt only when the group changes).
- Pure modules (src/data, buildMenu.ts) don't import Three.js. Stage files by name. No AI attribution in commits.

---

### Task 1: Groups data, the BuildMenu state machine, keys out

**Files:**
- Modify: `src/data/modules.ts` (add `BUILD_GROUPS` after `BUILD_KINDS`; fix the BuildKind doc comment that mentions keys)
- Create: `src/game/buildMenu.ts`
- Modify: `src/data/keys.ts` (remove build5…build12), `src/game/buildMode.ts` (remove `BUILD_KEYS`, `buildKeyIndex`; `choose` doc comment no longer mentions keys)
- Modify: `src/game/session.ts` only as far as needed to compile after `buildKeyIndex` goes (drop its use in `buildKey`; the number keys then fall to `default: return true`)
- Test: `tests/game/buildMenu.test.ts` (new), `tests/data/modules.test.ts` or the existing modules test file (groups), update `tests/data/keys.test.ts`, `tests/game/buildMode.test.ts` (drop the buildKeyIndex assertions; choose by `BUILD_KINDS.indexOf(...)` instead)

**Interfaces — Produces:**

```ts
// src/data/modules.ts
export interface BuildGroup { readonly name: string; readonly kinds: readonly BuildKind[] }
export const BUILD_GROUPS: readonly BuildGroup[];

// src/game/buildMenu.ts
export type MenuPhase = 'groups' | 'pieces' | 'placing';
export class BuildMenu {
  constructor(groups?: readonly BuildGroup[]);   // default BUILD_GROUPS
  phase: MenuPhase;            // 'groups' after open()
  group: number;               // index of the group under the selector / gone into
  piece: number;               // index within the group: under the selector (pieces) or chosen (placing)
  open(): void;                // phase = 'groups', group = last group used (0 at first)
  /** The wheel in groups/pieces: one step, wrapping. Returns false in placing (the caller turns the ghost). */
  slide(step: number): boolean;
  /** Left click in groups/pieces: true when handled; false in placing (the caller places). */
  click(): boolean;
  /** Right click: 'close' in groups (caller closes build mode), else moves back and returns null. */
  back(): 'close' | null;
  /** A click on a group cell: goes into that group (pieces phase, its remembered piece). */
  enterGroup(g: number): void;
  /** A click on a piece cell of the current group: chooses it (placing). */
  pickPiece(i: number): void;
  /** The piece under the selector or chosen; null in the groups phase. */
  get kind(): BuildKind | null;
  /** The ghost should show (pieces or placing). */
  get ghost(): boolean;
}
```

Rules: `slide` with step 0 does nothing (returns true in groups/pieces). Sliding the groups row does not change what is
remembered per group. Remember per group the last piece *chosen* (placing entered), and the last group gone into, and keep
both for the life of the object. `enterGroup`/`pickPiece` ignore out-of-range indices.

- [ ] **Step 1: Write failing tests** for: BUILD_GROUPS names and order exactly as in Global Constraints; every BUILD_KIND appears exactly once across groups; open → groups phase, kind null, ghost false; slide wraps both ways in groups (4 groups) and pieces (e.g. Moving things has 3); click groups→pieces lands on the first piece first time, on the remembered piece later; click pieces→placing sets kind; slide in placing returns false and changes nothing; click in placing returns false; back: placing→pieces (piece kept), pieces→groups, groups→'close'; open after a visit returns to the last group; enterGroup / pickPiece, including out-of-range ignored; keys: Digit5…Equal map to null now, Digit1 still belt1.
- [ ] **Step 2: Run** `npx vitest run tests/game/buildMenu.test.ts tests/data` and see them fail.
- [ ] **Step 3: Implement** modules.ts groups, buildMenu.ts, remove keys and buildKeyIndex, fix session.ts and buildMode tests to compile.
- [ ] **Step 4: Run** `npx vitest run tests/game/buildMenu.test.ts tests/game/buildMode.test.ts tests/data` and `npx tsc --noEmit`; pass.
- [ ] **Step 5: Commit** `feat(build): groups and the build bar's selector`.

---

### Task 2: The session drives build mode through the menu

**Files:**
- Modify: `src/game/session.ts`, `src/game/hud.ts` (prompt texts only: replace `BUILD_PROMPT` with `buildPrompt(phase)`), `src/game/buildMode.ts` if needed
- Test: the existing session/hud tests that cover build mode and the prompt (find them with `grep -rn "BUILD_PROMPT\|build" tests/game/session*.test.ts tests/game/hud.test.ts`), plus new cases

**Interfaces — Consumes:** `BuildMenu`, `BUILD_GROUPS` (Task 1). **Produces** (for Task 3), in src/game/session.ts:

```ts
export interface BuildHud {
  phase: MenuPhase;
  group: number;                 // index into BUILD_GROUPS
  piece: number;                 // index within BUILD_GROUPS[group].kinds
  chosen: number;                // index into BUILD_KINDS of menu.kind, −1 in the groups phase
  free: boolean;
  counts: (number | null)[];     // by BUILD_KINDS index, as before
  why: string | null;            // ghost's reason; null in the groups phase
}
// session public methods for the HUD's cell clicks (replacing chooseModule):
chooseGroup(g: number): void;    // only while build mode is open: menu.enterGroup(g)
choosePiece(i: number): void;    // only while open and in pieces or placing: menu.pickPiece(i)
// src/game/hud.ts
export function buildPrompt(phase: MenuPhase): string;   // the three exact prompts
```

Behaviour:
- The session owns one `BuildMenu` for the visit. Opening build mode (B) calls `menu.open()` then `build.start(viewYaw)`.
- `BuildMode.chosen` follows `menu.kind` (set `build.choose(BUILD_KINDS.indexOf(kind))` whenever the kind changes). In the groups phase the ghost is hidden and `stepBuild` does not plan (placement null).
- Wheel (`input.onWheel`) while open: `if (!menu.slide(step)) build.turn(step)`; closed: cycle materials as before.
- Left click (`fire(down)` with down) while open: `if (!menu.click()) buildHere()`. The click that chooses must not also place.
- Right click (`place()`): while open, `if (menu.back() === 'close') closeBuild()`; closed: place a loose block as before.
- R (`swap`) turns the ghost only in placing; in groups/pieces it does nothing. X takes back in any phase. B/Esc close in any phase.
- `promptText` returns `buildPrompt(s.build.phase)` when build mode is open.

- [ ] **Step 1: Failing tests** for the routing: wheel slides then turns only in placing; click enters/chooses without placing, then places; right click backs out and closes from groups; R ignored outside placing; ghost/placement null in groups; prompts per phase; right click outside build mode still places. Use the test harness the existing session build tests use.
- [ ] **Step 2: Run** them, see them fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the touched test files and `npx tsc --noEmit`; pass.
- [ ] **Step 5: Commit** `feat(build): the wheel, click and right click work the build bar`.

---

### Task 3: The bar on the HUD

**Files:**
- Modify: `src/game/hud.ts` (replace the strip), `src/game/game.css` (the bar's styles, replacing `.build-strip`/`.build-cell` rules), `src/main.ts` (wire `hud.onChooseGroup` / `hud.onChoosePiece` to the session)
- Test: `tests/game/hud.test.ts` (update the strip tests; jsdom)

**Interfaces — Consumes:** `BuildHud`, `buildPrompt`, `chooseGroup`, `choosePiece` (Task 2); `BUILD_GROUPS`; the build icons (`buildIcons[kind]`, name fallback when empty as today).

Drawing:
- **Groups and pieces phases:** a bar at the bottom centre with two rows. The top row has one cell per group, showing its first kind's picture and the group's name. The bottom row has the current group's pieces, each with its picture, its name and its count (`×n`, or `∞` in free building), dimmed at 0. The selector is a bright yellow border with a slight lift. In the groups phase it sits on `group` in the top row, and the bottom row is dimmed. In the pieces phase it sits on `piece` in the bottom row, the top row is dimmed, and its group stays marked. `Free building` shows above the bar when free.
- **Placing phase:** the rows are hidden; one cell shows the chosen piece's picture, name and count.
- Build the group cells once. Build the piece cells for all 12 kinds once, and show or hide them by group (or rebuild the bottom row only when `group` changes). Update classes and text in place, with no per-frame allocation.
- Clicks: a group cell calls `onChooseGroup(g)`, and a piece cell calls `onChoosePiece(i)` (its index in the group).
- Sizes: the cells look like the storyboard's (about 84 px pieces and 74 px groups), clamped for small windows as the old strip was. Pictures fill the cells. The selector colour is `#ffe38a`.

- [ ] **Step 1: Failing tests** (jsdom): four group cells in order with names; the pieces row shows the current group's kinds only; the selector class moves with group/piece per phase; dimmed rows per phase; the placing cell shows the chosen kind and hides the rows; counts and ∞; clicks call the callbacks with the right indices; prompt per phase via promptText.
- [ ] **Step 2: Run**, see them fail.
- [ ] **Step 3: Implement** the HUD, the CSS, and the main.ts wiring. Remove `buildKeyLabel` and the old strip code.
- [ ] **Step 4: Run** `npx vitest run tests/game/hud.test.ts` and `npx tsc --noEmit`; pass.
- [ ] **Step 5: Commit** `feat(build): the two-row build bar on the HUD`.

---

After the tasks the controller runs the final review and a real-GPU browser check on 5 worlds: open the bar, slide, go in, choose, place, back out, and close. It also runs the full suite, updates the README (the build bar replaces "1–0, −, =") and pushes.
