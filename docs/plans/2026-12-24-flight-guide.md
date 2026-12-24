# Flying without the maths: implementation plan

**Goal:** A guide that works out the push the mothership needs. Every ship gets a mark on the crosshair that shows it, and an arrow on the map. An autopilot (12,000 cr at the station) flies trips fast (P) or saving fuel (O).

**Spec:** docs/design/flight-guide.md (read it first; it is the authority).

**Tech:** TypeScript, Three.js 0.171, Vitest (jsdom). Focused tests with `npx vitest run <files>`; types with `npx tsc --noEmit`.

## Global constraints

- No AI attribution anywhere: no Co-Authored-By lines, no "generated with" lines, in commits or files.
- Stage files by name only (never `git add -A` / `git add .`). Commit on main.
- Another session changes `src/game/{session,mothership,bay,base,journey}.ts` and `src/main.ts` on a branch. Change those files only where the task says, in small commits that touch nothing else. Before staging, check `git diff` for changes that are not yours.
- Files are LF. Comments and text follow the codebase's plain style ("her" for the mothership, short sentences).
- Tuning values go in `src/data/tuning.ts` (the `voyage` block) with a unit comment.

---

### Task 1: The guide and the autopilot (pure), and her autopilot part

**Files:**
- New `src/space/guide.ts`.
- `tests/space/keyPilot.ts`: it becomes a thin re-export, or wrapper, of the new module, so the existing trip tests keep passing.
- `src/data/prices.ts`, `src/data/tuning.ts`.
- New `tests/space/guide.test.ts`.
- If needed for her new part: `src/game/shop.ts`, `src/game/journey.ts`, `src/game/bay.ts`. Keep those to the minimum, in a separate commit.

**Produces:**

```ts
// src/space/guide.ts
/** The push she needs against the target: a unit direction in space (world frame) and its size in km/s. */
export interface Need { dir: THREE.Vector3; size: number }
export function need(y: Voyage, cruise: number, out?: Need): Need;
/** km/s she should be closing on the target at, at most: fast, or saving fuel. */
export function cruiseOf(y: Voyage, mode: 'fast' | 'save'): number;
export const ON_COURSE: number; // 0.05 km/s
export class Autopilot { constructor(public mode: 'fast' | 'save'); look(y: Voyage): Hands }
```

Requirements:

1. Move the test pilot's sums (`tests/space/keyPilot.ts` `look`) into `need()` and `Autopilot.look()` without changing what they do.
   - Its "what she lacks" vector W, before it is turned into her frame, becomes `need` (dir = W normalised, size = |W|). That includes the clearing of worlds in the way.
   - Its key logic (engine on above 0.05 and off under 0.015, nose within 0.985, yaw and pitch rules) becomes `Autopilot.look`.
   - `KeyPilot` in tests stays usable with the same constructor (cruise number), so `keys-near.test.ts` and `keys-far.test.ts` pass unchanged.
2. `cruiseOf`:
   - `'fast'` gives what the trip tests use now: 0.7 when the target is `giant-1004`, else 1.6.
   - `'save'` gives half of that.
   - Put the numbers in tuning (`voyage.cruise: [1.6, 0.7]` with a comment, and `voyage.saveShare: 0.5`), and make the trip tests read the same numbers.
3. `ON_COURSE = 0.05` (from tuning, `voyage.onCourse`).
4. Her autopilot part:
   - `HerPart` gains `'autopilot'`: `{ name: 'Her autopilot', about: 'Flies her trips by herself', cost: [12_000] }`.
   - `NO_STEPS` gains `autopilot: 0`. `herFrame` gains `autopilot: boolean` (steps ≥ 1). `HER_MOST` follows.
   - Make sure saving, loading (`journey.ts` counts steps up to `cost.length`), buying (`shop.ts`) and the bay (`bay.ts` places each part at `HER_AT[part]`) all take it. In the bay give it a spot beside the others. Use the same kind of model the others use; if parts are drawn generically, that is enough.
   - Old saves without `autopilot` load as 0.
5. Tests in `tests/space/guide.test.ts`:
   - For a ship heading straight at the target too fast, `need` points backwards along her way.
   - For one at rest far from the target, it points towards the target, and `size` > `ON_COURSE`.
   - The autopilot in `'save'` mode flies one near trip (from the station to the calm moon, as the `keys-near` harness does) to arrival, using less fuel than `'fast'` on the same trip and taking longer.
   - `herFrame({...NO_STEPS(), autopilot: 1}).autopilot === true`.
   - A journey record without `autopilot` loads with 0. Find where the journey tests load old records, and add one case.
6. Run: `tests/space`, the shop, journey and bay tests (grep `tests/` for them), and `npx tsc --noEmit`.

Commits:
- `feat: the guide works out the push she needs, and an autopilot flies it fast or saving fuel`
- the part, separately if it touches journey/shop/bay: `feat: her autopilot is sold at the station`

---

### Task 2: Flying with the autopilot (keys P and O)

**Files:** `src/data/keys.ts`, `src/space/spaceGame.ts`, `src/space/cockpit.ts` (only the KEY_CARD rows and nothing else), `tests/space/spaceKeys.test.ts`, and the space-game tests if any.

**Consumes:** Task 1's `Autopilot`, `cruiseOf`, and `herFrame(...).autopilot`. How spaceGame learns her frame: `y.frame` on the Voyage (it is fitted with `fit(frame)`).

Requirements:

1. `SPACE_KEYS` gains `autoFast: ['KeyP']` and `autoSave: ['KeyO']`.
2. In `down`:
   - P or O with `y.frame.autopilot`: start the autopilot in that mode (a second press of the same key stops it), and tell 'Autopilot: fast' or 'Autopilot: saving fuel' (2.5 s).
   - Without the part: tell 'The autopilot is sold at the station: 12,000 cr' (3 s).
   - The cost comes from `HER_PARTS.autopilot.cost[0]`, formatted the way the game formats credits elsewhere (grep `credits(`).
3. While the autopilot flies, `step()` gives `y.step` the autopilot's hands instead of the keys'.
   - Pressing any of engine, back, left, right, up, down, noseUp, noseDown, noseLeft, noseRight, rollLeft, rollRight or flip stops it, then acts as normal. Tell 'Autopilot off: you fly' (2.5 s).
   - It also stops when she arrives, is lost, or the flying stops (`stop()`).
   - Time keys (T), Tab and V do not stop it. Tab changing the target while it flies is allowed: it flies to the new target.
4. While it flies with nothing else being told, the cockpit's line says 'Autopilot: fast' or 'Autopilot: saving fuel'. Use the existing `tell`, refreshed, or a small `cockpit.autopilot(mode | null)` that `advice()` shows when nothing more important is said. Your choice; keep it small.
5. `KEY_CARD` gains, before H:
   - P: 'Autopilot: fast (once bought)'
   - O: 'Autopilot: saving fuel (once bought)'
6. Tests:
   - The key codes map right, with no code bound twice.
   - The key card has both rows.
   - If spaceGame has no tests and is hard to build in jsdom, put the "who flies" choice in a small pure function (for example `pilotHands(auto, keys, y)`) and test that: a flying key stops the autopilot, T does not.

Commit: `feat: P and O hand her to the autopilot; any flying key takes her back`.

---

### Task 3: The mark on the crosshair, and the arrow on the map

**Files:** `src/space/cockpit.ts`, `src/style.css` (the cockpit's styles), new pure helpers in `src/space/mark.ts`, new `tests/space/mark.test.ts`.

**Consumes:** Task 1's `need`, `cruiseOf`, `ON_COURSE`.

Requirements:

1. `src/space/mark.ts` (pure, tested):
   - `markArm(sizeKmS: number): number`: px, `16 + 44 · min(1, ln(1 + s/0.02) / ln(1 + 2/0.02))`, for s ≥ 0.
   - `crossArm(given: number, still: number, base: number): number`: the crosshair's arm.
     - It is `base` when `given` is 0.
     - It grows to `markArm(given + still)` as `still` falls to 0, by the share `given / (given + still)` of the way from `base` to the mark's arm.
     - `base` is the crosshair's own arm now.
   - `class Given`, which counts the push given since W was pressed:
     - `step(dt, burning: boolean, pushKmS2: number, onCourse: boolean)`: adds `push × dt` while burning.
     - It goes back to 0 after 1.5 s not burning, or when on course.
     - `value: number`.
   - `turnArrow(angle: number)`: the arrow's size share, 1 at 90° and over, falling to 0 at 10°.
2. In the cockpit, each update while flying (not in the film):
   - Get `need(y, cruiseOf(y, 'fast'))` (or the autopilot's mode while it flies), and the angle between her nose and `need.dir`.
   - **Over 10° and not on course:** a cyan arrow beside the crosshair, pointing the way to turn on the screen. Use where `need.dir` falls through the window, as the existing marks do (`put(...)` and the view projection). When the direction is behind her, point the arrow towards the nearest screen edge of its side.
     - Its length scales with `turnArrow(angle)`.
     - No mark.
   - **Within 10° and not on course:** the mark, a cyan cross centred on the crosshair with arms `markArm(given + need.size)`. The crosshair's own arms are `crossArm(given, need.size, base)`.
   - **On course:** no arrow, no mark, the plain crosshair.
   - Read the real crosshair element (it is in the cockpit: find it) and draw both as SVG, or reshape the existing one. Keep the existing nose mark and the orange brake cross as they are.
3. On the map (`drawMap`): when not on course, a cyan arrow from her (the white triangle) along `need.dir` (its x and z on the map), 14 to 40 px long with `markArm`'s shape of growth.
4. No new words on the line (answer 2A).
5. Tests in `tests/space/mark.test.ts`:
   - `markArm` at 0 is 16, at 2 and at 5 is 60, and it grows monotonically.
   - `crossArm` is `base` at given 0, and `markArm(given)` at still 0.
   - `Given` adds while burning, keeps its value briefly after, is 0 after 1.5 s, and is 0 when on course.
   - `turnArrow` is 1 at 90°, 0 at 10°, and between them in between.
   - A jsdom cockpit test, if the cockpit can be built in jsdom (Task 2 of the jets work did that in `tests/space/spaceKeys.test.ts`; see there): with a voyage far off course and nose away, the arrow shows and the mark does not.

Commit: `feat: the mark on her crosshair shows the push she needs; your crosshair grows as you give it`.

---

### After the tasks (controller)

- Final whole-branch review, then fixes.
- Real-GPU check: fly with the mark from the station to the calm moon, and buy the autopilot with debug money if there is a way (or set the step on the journey in the browser). Then P and O.
- README; the design's link from `docs/design/space-flight.md`.
- Ask before pushing.
