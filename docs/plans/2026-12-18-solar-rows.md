# Solar rows: implementation plan

**Goal:** A solar array placed within 3 m of the end of a row of solar arrays snaps into line beside it, touching,
turned as the row. The panels of a row are one array: they are joined by a cable on the ground, one pole near any of
them powers them all, and the first panel's screen shows and switches the whole array.

**Architecture:**
- **Rows from placement.** A new pure module, `solarRows.ts`, finds the rows from where the solar arrays stand:
  - `besideOf` tells whether two panels touch side by side;
  - `solarRows` chains neighbours into rows, each headed by its lowest id, with one cable per pair of neighbours;
  - `snapSlot` finds the free slot past a row's end nearest the aim;
  - `writeCable` writes a cable's line pieces.

  Nothing is saved: `Base.rows()` works the rows out again when `revision` changes.
- **One network.** `networks()` (and so `networkOf`, `wiresFor`) and `Base.tick`'s power step take the cables as wires.
  The cables are never in `base.wires`.
- **One switch.** `Base.setSetting` on a solar array sets its whole row; a panel that joins a row takes its head's
  settings (`matchRow`, after `build` and `setDown`).
- **One screen.** `Base.screenShown(id)` is false for a panel that isn't its row's head. Screen mounts, the E aim,
  `pieceStatus` and the view read it. The head's status adds up its row.
- **Snapping.** `planSolar` snaps the aim to a slot and plans it with `plan`. It passes the rows the slot touches: their
  wires don't refuse it (`wireHits`' skip), and their network is not wired again (`wiresFor`'s `joined`). Build mode
  plans every solar array, built or moved, through it.
- **Drawing.** The cables are drawn in the wires' line mesh, after the wires. Each solar model keeps its screen, plate
  and post as `screenParts`, hidden on panels that aren't heads. The build ghost draws its planned cable with its
  planned wires and hides its own screen when snapped.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/solar-rows.md](../design/solar-rows.md)

## Global Constraints

- Behaviour numbers go in `src/data/tuning.ts`, each with a comment like its neighbours:
  `base.solarRow: { snap: 3, step: 1, tol: 0.001, cableLift: 0.03, maxCables: 256 }`.
- **Hot paths allocate nothing.** `Base.rows()` allocates only when `revision` changed. `screenShown` and `rowHead` are
  map lookups. The view writes cables into its existing line array only when the revision changed. `planSolar`
  allocates as `plan` already does: it runs on a placement recheck, not every frame.
- Pure modules don't import Three.js: `solarRows.ts`, `base.ts`, `pieceStatus.ts`, `screenMounts.ts`, `power.ts`.
  `solarRows.ts` does not import `base.ts` (which imports it).
- **Saves.** Nothing in the save format changes. Rows are found again on load from the panels' places and turns; each
  panel's settings save as today. Old saves must load: `tests/game/save.test.ts` passes unchanged.
- Every existing test passes unchanged, except where a task names a changed expectation.
- Tests: while working, run only the focused test files a task names, and `npx tsc --noEmit`. The full suite runs once,
  in the last task.
- Stage files by name; never `git add -A` or `git add .`. No AI attribution anywhere: no Co-Authored-By, no "Generated
  with", no tool-named folders. Commit on `main`.

## File map

| File | Change |
|---|---|
| Create `src/game/solarRows.ts` | `RowPanel`, `PITCH`, `besideOf`, `solarRows`, `snapSlot`, `groundUnder`, `CABLE_PIECES`, `writeCable` |
| `src/data/tuning.ts` | `base.solarRow` |
| `src/game/base.ts` | `rows`, `rowHead`, `screenShown`, `matchRow`; cables in `networks` and `tick`; `setSetting` sets a row; `planSolar`, `ROW_STEP`, `RowJoin`; `plan`'s `row`; `wireHits`' `skip`; `wiresFor`'s `joined`; `Placement.next` |
| `src/game/buildMode.ts` | Solar arrays planned by `planSolar`; the ghost's cable; a snapped ghost's screen hidden |
| `src/game/session.ts`, `src/main.ts` | `debugBuildSolar`, `debugRows` |
| `src/game/pieceStatus.ts` | No status for a hidden screen; an array's status adds up its row |
| `src/game/screenMounts.ts` | No mount, and no E, for a hidden screen |
| `src/game/moduleModels.ts` | `ModuleModel.screenParts`, `setScreenShown` |
| `src/game/baseView.ts` | Cables in the wire lines; hidden screens on panels that aren't heads |
| `README.md` | Solar rows |
| Tests under `tests/game/` | `solarRows` (new), `base.power`, `buildMode`, `pieceStatus`, `screenMounts`, `moduleModels`, `baseView` |

---

### Task 1: Rows from placement

**Files:**
- Create: `src/game/solarRows.ts`, `tests/game/solarRows.test.ts`
- Modify: `src/data/tuning.ts`

**Interfaces:**
- Produces (used by Tasks 2 to 5):

```ts
// src/game/solarRows.ts (pure)
/** A panel as rows read it: a solar array's id, the middle of its floor, its turn and its legs. */
export interface RowPanel { id: number; x: number; y: number; z: number; yaw: number; legs: readonly number[] }
/** M between the middles of two neighbours: a panel's width, as they touch. */
export const PITCH: number;
/** Which side of `a` panel `b` touches in line: 1 its +x, −1 its −x, 0 neither. */
export function besideOf(a: RowPanel, b: RowPanel): -1 | 0 | 1;
export interface SolarRows {
  /** Each panel's row head: the lowest id of its row (a lone panel heads its own). */
  head: Map<number, number>;
  /** Each head's panels in order along +x, by ascending head. */
  rows: Map<number, number[]>;
  /** One per pair of neighbours, `a` the one on the −x side. */
  cables: { a: number; b: number }[];
}
export function solarRows(panels: readonly RowPanel[]): SolarRows;
/** A free slot past a row's end: its middle, the row's turn, the row's head, and the end panel it touches. */
export interface RowSlot { x: number; z: number; yaw: number; head: number; next: number }
/** The slot whose middle is nearest (x, z), within solarRow.snap; ties go to the row met first (the lower head). */
export function snapSlot(panels: readonly RowPanel[], rows: SolarRows, x: number, z: number): RowSlot | null;
```

- [ ] **Step 1: Write the failing tests**

`tests/game/solarRows.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { PITCH, besideOf, snapSlot, solarRows, type RowPanel } from '../../src/game/solarRows';

const LEGS = [0.2, 0.2, 0.2, 0.2];
const panel = (id: number, x: number, z = 0, yaw = 0, y = 0.2): RowPanel => ({ id, x, y, z, yaw, legs: LEGS });
/** The panel `k` places along +x from a panel turned `yaw` at (x0, z0). */
const along = (id: number, x0: number, z0: number, yaw: number, k: number): RowPanel =>
  panel(id, x0 + k * PITCH * Math.cos(yaw), z0 - k * PITCH * Math.sin(yaw), yaw);

describe('solar rows', () => {
  it('finds a panel touching in line on either side, turned alike and level enough', () => {
    expect(PITCH).toBe(4);
    const a = panel(1, 0);
    expect(besideOf(a, panel(2, 4))).toBe(1);
    expect(besideOf(a, panel(2, -4))).toBe(-1);
    expect(besideOf(a, panel(2, 4.5))).toBe(0);                                    // a gap
    expect(besideOf(a, panel(2, 0, 2.5))).toBe(0);                                 // in front: not a row
    expect(besideOf(a, panel(2, 4, 0, 0.26))).toBe(0);                             // turned another way
    expect(besideOf(a, panel(2, 4, 0, 0, 0.2 + T.base.solarRow.step + 0.01))).toBe(0); // a step too far up
    expect(besideOf(along(1, 3, 5, 0.7, 0), along(2, 3, 5, 0.7, 1))).toBe(1);
  });

  it('chains neighbours into rows headed by their lowest id, in order along +x, one cable a pair', () => {
    const r = solarRows([panel(7, 4), panel(3, 0), panel(9, 8), panel(5, 30)]);
    expect(r.head.get(9)).toBe(3);
    expect(r.head.get(5)).toBe(5);
    expect(r.rows.get(3)).toEqual([3, 7, 9]);
    expect(r.rows.get(5)).toEqual([5]);
    expect(r.cables).toEqual([{ a: 3, b: 7 }, { a: 7, b: 9 }]);
  });

  it('splits a row where a panel is missing', () => {
    const r = solarRows([panel(1, 0), panel(3, 8), panel(4, 12)]);
    expect([...r.rows.values()]).toEqual([[1], [3, 4]]);
    expect(r.cables).toEqual([{ a: 3, b: 4 }]);
  });

  it('snaps an aim within 3 m of a slot past either end, turned as the row', () => {
    const ps = [panel(1, 0), panel(2, 4)], r = solarRows(ps);
    expect(snapSlot(ps, r, 9, 1)).toEqual({ x: 8, z: 0, yaw: 0, head: 1, next: 2 });
    expect(snapSlot(ps, r, -5, -2)).toEqual({ x: -4, z: 0, yaw: 0, head: 1, next: 1 });
    expect(snapSlot(ps, r, 11.1, 0)).toBeNull();   // 3.1 m from the slot
    expect(snapSlot(ps, r, 2, 3)).toBeNull();      // in front of the row, not at an end
  });

  it('takes the nearest slot of two rows, and fills a one-panel gap between two rows in line', () => {
    const two = [panel(1, 0), panel(2, 0, 10)], r2 = solarRows(two);
    expect(snapSlot(two, r2, 4.5, 8)!.head).toBe(2);
    expect(snapSlot(two, r2, 4.5, 2)!.head).toBe(1);
    const gap = [panel(1, 0), panel(5, 8)], r = solarRows(gap);
    expect(snapSlot(gap, r, 4.2, 0.5)).toEqual({ x: 4, z: 0, yaw: 0, head: 1, next: 1 });
    expect(solarRows([...gap, panel(9, 4)]).rows.get(1)).toEqual([1, 9, 5]);
  });

  it('works for a turned row', () => {
    const t = 1.1, ps = [along(1, 10, 10, t, 0)], want = along(0, 10, 10, t, 1);
    const s = snapSlot(ps, solarRows(ps), want.x + 1, want.z - 1)!;
    expect(s.x).toBeCloseTo(want.x, 9);
    expect(s.z).toBeCloseTo(want.z, 9);
    expect(s.yaw).toBe(t);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/solarRows.test.ts`
Expected: FAIL. `solarRows.ts` does not exist.

- [ ] **Step 3: Tuning**

In `T.base`, after `solar:`:

```ts
    // Solar rows (solar rows design): a solar array aimed within `snap` m of a free slot past a row's end stands in it;
    // two panels turned alike, touching in line (within `tol`, m and radians) and at most `step` m up or down are one
    // row. Its cables lie `cableLift` m over the ground; at most `maxCables` are drawn.
    solarRow: { snap: 3, step: 1, tol: 0.001, cableLift: 0.03, maxCables: 256 },
```

- [ ] **Step 4: Write `src/game/solarRows.ts`**

```ts
// Solar rows (solar rows design): solar arrays touching side by side, turned alike, are one array. Found from where
// the panels stand; nothing is saved. Pure: no Three.js, and not base.ts (which uses this).
import { MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';

const R = T.base.solarRow;

/** A panel as rows read it: a solar array's id, the middle of its floor, its turn and its legs. */
export interface RowPanel { id: number; x: number; y: number; z: number; yaw: number; legs: readonly number[] }

/** M between the middles of two neighbours: a panel's width, as they touch. */
export const PITCH = 2 * MODULES.solar.half.x;

/** a − b as an angle in (−π, π]. */
function turnDiff(a: number, b: number): number {
  const t = Math.PI * 2;
  let d = (a - b) % t;
  if (d <= -Math.PI) d += t;
  else if (d > Math.PI) d -= t;
  return d;
}

/**
 * Which side of `a` panel `b` touches in line: 1 on a's +x, −1 on its −x, 0 neither (turned another way, out of line,
 * not touching, or more than solarRow.step up or down).
 */
export function besideOf(a: RowPanel, b: RowPanel): -1 | 0 | 1 {
  if (Math.abs(turnDiff(a.yaw, b.yaw)) > R.tol || Math.abs(a.y - b.y) > R.step) return 0;
  // b's middle in a's frame (as base.ts's toLocal).
  const c = Math.cos(a.yaw), s = Math.sin(a.yaw), dx = b.x - a.x, dz = b.z - a.z;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  if (Math.abs(lz) > R.tol) return 0;
  if (Math.abs(lx - PITCH) <= R.tol) return 1;
  return Math.abs(lx + PITCH) <= R.tol ? -1 : 0;
}

export interface SolarRows {
  /** Each panel's row head: the lowest id of its row (a lone panel heads its own). */
  head: Map<number, number>;
  /** Each head's panels in order along +x, by ascending head. */
  rows: Map<number, number[]>;
  /** One per pair of neighbours, `a` the one on the −x side. */
  cables: { a: number; b: number }[];
}

/** The rows: chains of neighbours, each from the panel with none on its −x side. */
export function solarRows(panels: readonly RowPanel[]): SolarRows {
  const n = panels.length, plus = new Array<number>(n).fill(-1), minus = new Array<number>(n).fill(-1);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n && plus[i] < 0; j++) {
      if (i !== j && besideOf(panels[i], panels[j]) === 1) {
        plus[i] = j;
        minus[j] = i;
      }
    }
  }
  const seen = new Array<boolean>(n).fill(false), lists: number[][] = [];
  for (let i = 0; i < n; i++) {
    if (minus[i] >= 0 || seen[i]) continue;
    const ids: number[] = [];
    for (let k = i; k >= 0 && !seen[k]; k = plus[k]) {
      seen[k] = true;
      ids.push(panels[k].id);
    }
    lists.push(ids);
  }
  // Panels in line never close a loop; any panel left over stands alone.
  for (let i = 0; i < n; i++) if (!seen[i]) lists.push([panels[i].id]);
  const out: SolarRows = { head: new Map(), rows: new Map(), cables: [] };
  const heads = lists.map((ids) => ({ head: Math.min(...ids), ids })).sort((p, q) => p.head - q.head);
  for (const { head, ids } of heads) {
    out.rows.set(head, ids);
    for (let k = 0; k < ids.length; k++) {
      out.head.set(ids[k], head);
      if (k) out.cables.push({ a: ids[k - 1], b: ids[k] });
    }
  }
  return out;
}

/** A free slot past a row's end: its middle, the row's turn, the row's head, and the end panel it touches. */
export interface RowSlot { x: number; z: number; yaw: number; head: number; next: number }

/**
 * The slot past a row's end (+x end first, then −x) whose middle is nearest ground point (x, z), within solarRow.snap;
 * a tie goes to the row met first, the lower head. Null when none is in reach.
 */
export function snapSlot(panels: readonly RowPanel[], rows: SolarRows, x: number, z: number): RowSlot | null {
  const byId = new Map(panels.map((p) => [p.id, p]));
  let best: RowSlot | null = null, bestD = R.snap + 1e-9;
  for (const [head, ids] of rows.rows) {
    for (const side of [1, -1] as const) {
      const p = byId.get(side > 0 ? ids[ids.length - 1] : ids[0]);
      if (!p) continue;
      const sx = p.x + side * PITCH * Math.cos(p.yaw), sz = p.z - side * PITCH * Math.sin(p.yaw);
      const d = Math.hypot(sx - x, sz - z);
      if (d < bestD - 1e-9) {
        best = { x: sx, z: sz, yaw: p.yaw, head, next: p.id };
        bestD = d;
      }
    }
  }
  return best;
}
```

- [ ] **Step 5: Run the tests and the type check**

Run: `npx vitest run tests/game/solarRows.test.ts && npx tsc --noEmit`
Expected: PASS. If `toEqual` on a slot fails on `-0`, check the slot's z is worked out as `p.z - side * PITCH * sin`
(which gives `+0` at yaw 0) before changing the test.

- [ ] **Step 6: Commit**

```bash
git add src/game/solarRows.ts src/data/tuning.ts tests/game/solarRows.test.ts
git commit -m "feat(base): solar rows found from where the panels stand"
```

---

### Task 2: One array: one network, one switch, its first panel's screen

**Files:**
- Modify: `src/game/base.ts`
- Test: `tests/game/base.power.test.ts`

**Interfaces:**
- Consumes: `solarRows`, `SolarRows` (Task 1).
- Produces (used by Tasks 3 to 5):

```ts
// src/game/base.ts
class Base {
  /** The solar rows, worked out again only when `revision` changed. */
  rows(): SolarRows;
  /** A panel's row head; the id itself for anything else. */
  rowHead(id: number): number;
  /** Whether a piece shows a status screen: one with a screen kind, but not a solar array that isn't its row's head. */
  screenShown(id: number): boolean;
}
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/base.power.test.ts` (add `type Placement` to the import from `../../src/game/base`):

```ts
describe('solar rows: one array', () => {
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  const panelAt = (b: Base, x: number) => b.add({ kind: 'solar', x, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;
  const pole = (b: Base, x: number) => b.addPole({ x, y: 0, z: -1, bracket: false, fromKit: true }).id;
  const at = (x: number): Placement => ({ kind: 'solar', x, y: 0.2, z: 0, yaw: 0, legs: [...LEGS], why: null });

  it('powers the whole row through one pole wired to any panel, and the cables are not wires', () => {
    const base = new Base();
    const ids = [0, 4, 8].map((x) => panelAt(base, x));
    const p = pole(base, 14);
    expect(base.addWire(ids[2], p)).toBe(true);
    expect(base.wires).toHaveLength(1);
    expect(base.rows().cables).toEqual([{ a: ids[0], b: ids[1] }, { a: ids[1], b: ids[2] }]);
    const net = networkOf(base);
    expect(new Set([...ids, p].map((id) => net.get(id)))).toEqual(new Set([ids[0]]));
    base.step(1, 1, () => 0);
    expect(base.power.networks).toHaveLength(1);
    expect(base.power.networks[0].inKW).toBeCloseTo(6, 9);
  });

  it('splits the row when a middle panel is taken back; each half keeps the wires of its own panels', () => {
    const base = new Base();
    const [a, mid, c] = [0, 4, 8].map((x) => panelAt(base, x));
    const p1 = pole(base, -6), p2 = pole(base, 14);
    base.addWire(a, p1);
    base.addWire(c, p2);
    expect(networkOf(base).get(p2)).toBe(a);
    base.takeBack({ kind: 'module', module: base.get(mid)! });
    const net = networkOf(base);
    expect(net.get(a)).not.toBe(net.get(c));
    expect(net.get(p1)).toBe(net.get(a));
    expect(net.get(p2)).toBe(net.get(c));
    expect(base.rows().cables).toEqual([]);
  });

  it("switches the whole row from any panel, and a joining panel takes its row's switch", () => {
    const base = new Base();
    const [a, b] = [0, 4].map((x) => panelAt(base, x));
    expect(base.setSetting(b, 'on', false)).toBe(true);
    expect(base.setting(a, 'solar').on).toBe(false);
    base.build(at(8), false);
    const c = base.modules[2].id;
    expect(base.setting(c, 'solar').on).toBe(false);
    expect(base.rowHead(c)).toBe(a);
    expect([a, b, c].map((id) => base.screenShown(id))).toEqual([true, false, false]);
    // Two rows joined by the panel between them take the first panel's switch.
    const two = new Base(), p = panelAt(two, 0), q = panelAt(two, 8);
    two.setSetting(q, 'on', false);
    two.build(at(4), false);
    expect(two.setting(q, 'solar').on).toBe(true);
    // The first panel taken back, the next one built shows the screen.
    base.takeBack({ kind: 'module', module: base.get(a)! });
    expect(base.screenShown(b)).toBe(true);
  });

  it('keeps the cable clear: not solid to walk, and nothing is built or dug on it', () => {
    const base = new Base();
    [0, 4].forEach((x) => panelAt(base, x));
    // The cable runs along z = 0 from x = 0 to x = 4, 3 cm over the ground (y = 0).
    for (const x of [0.5, 2, 3.5]) expect(base.shape().solid(x, T.base.solarRow.cableLift, 0)).toBe(false);
    expect(planPole(base, { x: 2, y: 0, z: 0 }, world()).why).toBe('Blocked');
    expect(base.protects({ x: 2, y: -1, z: 0 })).toBe(true);
  });

  it('finds the rows again in a loaded save, which holds nothing new', () => {
    const base = new Base();
    const [a, b] = [0, 4].map((x) => panelAt(base, x));
    base.setSetting(a, 'on', false);
    const j = base.toJSON();
    expect(Object.keys(j).some((k) => /row|cable/i.test(k))).toBe(false);
    const back = Base.fromJSON(JSON.parse(JSON.stringify(j)));
    expect(back.rows().rows.get(a)).toEqual([a, b]);
    expect(back.setting(b, 'solar').on).toBe(false);
  });
});
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/base.power.test.ts`
Expected: FAIL. `rows`, `rowHead` and `screenShown` don't exist.

- [ ] **Step 3: The rows in `Base`**

```ts
import { solarRows, type SolarRows } from './solarRows';

  private rowsRev = -1;
  private rowsNow: SolarRows = solarRows([]);

  /** The solar rows (solar rows design), worked out again only when `revision` changed. */
  rows(): SolarRows {
    if (this.rowsRev !== this.revision) {
      this.rowsRev = this.revision;
      this.rowsNow = solarRows(this.modules.filter((m) => m.kind === 'solar'));
    }
    return this.rowsNow;
  }

  /** A panel's row head (the lowest id of its row); the id itself for anything else. */
  rowHead(id: number): number {
    return this.rows().head.get(id) ?? id;
  }

  /**
   * Whether a piece shows a status screen: one with a screen kind, but not a solar array that isn't its row's head
   * (solar rows: one screen for the array). Its settings are still kept and saved.
   */
  screenShown(id: number): boolean {
    if (this.screenKindOf(id) === null) return false;
    return this.get(id)?.kind !== 'solar' || this.rowHead(id) === id;
  }

  /** Gives every panel of a solar array's row its head's settings: what a panel joining a row takes (solar rows). */
  private matchRow(id: number): void {
    const rows = this.rows(), head = rows.head.get(id);
    if (head === undefined) return;
    const s = this.settingsMap.get(head);
    for (const p of rows.rows.get(head) ?? []) {
      if (p === head) continue;
      if (s) this.settingsMap.set(p, s);
      else this.settingsMap.delete(p);
    }
    this.settingsRevision++;
  }
```

`screenKindOf` stays as it is: loading a save reads it for every settings record, a hidden panel's too.

- [ ] **Step 4: One switch**

In `setSetting`, in place of its `settingsMap.set` line:

```ts
    const next = withSetting(this.settingsMap.get(id) ?? DEFAULTS[kind], key, value);
    // An array's switch sets every panel of its row (solar rows). Settings records are only ever replaced, so the
    // panels can share one.
    const ids = kind === 'solar' ? this.rows().rows.get(this.rowHead(id)) ?? [id] : [id];
    for (const p of ids) this.settingsMap.set(p, next);
```

In `build`, keep the id `place` returns and match the row:

```ts
  build(p: AnyPlacement, fromKit: boolean): void {
    const id = this.place(p, fromKit);
    if (fromKit) this.kit[placementKind(p)]--;
    if (p.kind === 'solar') this.matchRow(id);
  }
```

At the end of `setDown`, after the settings are moved to the new id: `if (p.kind === 'solar') this.matchRow(id);`.

- [ ] **Step 5: One network**

In `networks()`, after the loop over `base.wires`, join the cables the same way:

```ts
  // A row's cables join its panels as wires do (solar rows); they are not wires.
  for (const w of base.rows().cables) {
    if (!up.has(w.a) || !up.has(w.b)) continue;
    const ra = root(w.a), rb = root(w.b);
    if (ra !== rb) up.set(Math.max(ra, rb), Math.min(ra, rb));
  }
```

In `tick`, give the power step the cables with the wires:

```ts
    const cables = this.rows().cables, own = cables.length ? [...this.wires, ...cables] : this.wires;
    const wires = legacy ? [...own, ...solarIds.slice(1).map((id) => ({ a: solarIds[0], b: id }))] : own;
```

`tick` runs once a second (`base.tick`), not each frame; the array it builds is its own, as the legacy one is.

- [ ] **Step 6: Run the tests and the type check**

Run: `npx vitest run tests/game/base.power.test.ts tests/game/base.test.ts tests/game/baseMove.test.ts tests/game/pieceSettings.test.ts tests/game/save.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/game/base.ts tests/game/base.power.test.ts
git commit -m "feat(base): a row of solar arrays is one network with one switch"
```

---

### Task 3: The snap: a panel near a row's end lines up and joins it

**Files:**
- Modify: `src/game/base.ts`, `src/game/buildMode.ts`, `src/game/session.ts`, `src/main.ts`
- Test: `tests/game/base.power.test.ts`, `tests/game/buildMode.test.ts`

**Interfaces:**
- Consumes: `snapSlot`, `besideOf`, `groundUnder` (`groundUnder` is added here, in `solarRows.ts`), `rows` (Task 2).
- Produces (used by Task 5):

```ts
// src/game/solarRows.ts
/** The ground under a panel's middle: its floor less its mean leg. */
export const groundUnder: (p: RowPanel) => number;
// src/game/base.ts
export interface Placement { /* … */ next?: number } // the panel a snapped solar array touches
/** What a snapped placement joins: wires ending at these panels don't refuse it; these nodes' networks it joins by cable. */
export interface RowJoin { skip: ReadonlySet<number>; joined: readonly number[] }
export const ROW_STEP = 'Not level with the row';
export function plan(base: Base, kind: ModuleKind, aim: Vec3, yaw: number, env: PlaceEnv, row?: RowJoin): Placement;
export function wireHits(base: Base, box: WireBox, skip?: ReadonlySet<number>): boolean;
export function wiresFor(base: Base, from: Vec3, env: PowerEnv, extra?: readonly WireBox[], self?: number, joined?: readonly number[]): Wire[];
export function planSolar(base: Base, aim: Vec3, yaw: number, env: PlaceEnv): Placement;
// src/game/session.ts
debugBuildSolar(x: number, z: number, yaw?: number): string | null;
debugRows(): { head: number; panels: number[] }[];
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/base.power.test.ts` (add `planSolar, ROW_STEP` to the import from `../../src/game/base`):

```ts
describe('planSolar (solar rows)', () => {
  const LEGS = [0.2, 0.2, 0.2, 0.2];
  const panelAt = (b: Base, x: number) => b.add({ kind: 'solar', x, y: 0.2, z: 0, yaw: 0, legs: [...LEGS] }).id;

  it('snaps a panel aimed within 3 m of a row end into line, turned as the row; further out it stands where aimed', () => {
    const base = new Base(), a = panelAt(base, 0);
    const p = planSolar(base, { x: 5, y: 0, z: 1 }, 1.2, penv());
    expect(p).toMatchObject({ kind: 'solar', x: 4, z: 0, yaw: 0, next: a, why: null });
    expect(p.y).toBeCloseTo(0.2, 3); // groundBelow finds the ground to within a few hundredths of a millimetre
    expect(planSolar(base, { x: -6, y: 0, z: -1 }, 1.2, penv())).toMatchObject({ x: -4, z: 0, yaw: 0, next: a });
    const free = planSolar(base, { x: 9, y: 0, z: 0 }, 1.2, penv());
    expect(free).toMatchObject({ x: 9, z: 0, yaw: 1.2, why: null });
    expect(free.next).toBeUndefined();
  });

  it('refuses a snapped panel more than 1 m up or down from the panel it touches', () => {
    const base = new Base();
    panelAt(base, 0);
    const shelf: Solidity = (x, y) => (x >= 2 ? 1.5 : 0) - y;
    expect(planSolar(base, { x: 4, y: 1.5, z: 0 }, 0, penv({ world: shelf })).why).toBe(ROW_STEP);
    const low: Solidity = (x, y) => (x >= 2 ? 0.5 : 0) - y;
    expect(planSolar(base, { x: 4, y: 0.5, z: 0 }, 0, penv({ world: low })).why).toBeNull();
  });

  it("is not refused by a wire to the row's mast it will stand over, and wires only to other networks", () => {
    const base = new Base(), a = panelAt(base, 0);
    const p = base.addPole({ x: 8, y: 0, z: -1, bracket: false, fromKit: true }).id;
    // The wire runs from the pole to a's mast at x = 2.25, through the slot past a's +x end.
    expect(base.addWire(a, p)).toBe(true);
    expect(plan(base, 'solar', { x: 4, y: 0, z: 0 }, 0, penv()).why).toBe(ON_WIRE);
    const snapped = planSolar(base, { x: 4.5, y: 0, z: 0.3 }, 0, penv());
    expect(snapped.why).toBeNull();
    expect(snapped.wires).toEqual([]);   // the pole is a's network already
    // An unwired pole in reach of the new mast is another network: it is wired.
    const lone = base.addPole({ x: 9, y: 0, z: 3, bracket: false, fromKit: true }).id;
    const p2 = planSolar(base, { x: 4.5, y: 0, z: 0.3 }, 0, penv());
    expect(p2.wires).toEqual([{ a: NEW_NODE, b: lone }]);
    base.build(p2, false);
    const net = networkOf(base);
    expect(net.get(lone)).toBe(net.get(a));
  });
});
```

Add to `tests/game/buildMode.test.ts`, in `describe('build mode', …)`:

```ts
  it('snaps a solar array aimed near a row end into its slot, turned as the row, whatever the wheel says', () => {
    const { b } = mode();
    const base = new Base(), a = base.add({ kind: 'solar', x: 17, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('solar'));
    b.turn(1);
    // The aim meets the ground at (20, 0, 0); the slot past a's +x end is at (21, 0.5).
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())).toMatchObject({ kind: 'solar', x: 21, z: 0.5, yaw: 0, next: a.id, why: null });
  });
```

Add to `describe('moving a piece in build mode', …)`:

```ts
  it('snaps a moved solar array into a row too', () => {
    const { b } = mode();
    const base = new Base();
    const legs = [0.2, 0.2, 0.2, 0.2];
    const left = base.add({ kind: 'solar', x: 13, y: 0.2, z: 0.5, yaw: 0, legs, fromKit: true });
    const right = base.add({ kind: 'solar', x: 17, y: 0.2, z: 0.5, yaw: 0, legs, fromKit: true });
    b.start(0);
    base.pickUp({ kind: 'module', module: left });
    b.startMove({ kind: 'module', module: left });
    expect(b.update(0.016, base, EYE, AT_GROUND, FLAT, env())).toMatchObject({ kind: 'solar', x: 21, z: 0.5, next: right.id, why: null });
  });
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/base.power.test.ts tests/game/buildMode.test.ts`
Expected: FAIL. `planSolar` and `ROW_STEP` don't exist, and build mode plans a solar array where aimed.

- [ ] **Step 3: `groundUnder` in `solarRows.ts`**

```ts
/** The ground under a panel's middle: its floor less its mean leg (exact on a flat slope). */
export const groundUnder = (p: RowPanel): number => p.y - (p.legs[0] + p.legs[1] + p.legs[2] + p.legs[3]) / 4;
```

- [ ] **Step 4: `wireHits`' skip, `wiresFor`'s joined, `plan`'s row**

```ts
/**
 * Whether any of the base's wires passes through a box: what refuses building there ("A power wire runs there"). A
 * wire with an end in `skip` is passed over (solar rows: the masts a snapped panel stands over).
 */
export function wireHits(base: Base, box: WireBox, skip?: ReadonlySet<number>): boolean {
  for (const w of base.wires) {
    if (skip && (skip.has(w.a) || skip.has(w.b))) continue;
    const a = wirePoint(base, w.a), b = wirePoint(base, w.b);
    if (a && b && segmentHits(a, b, box)) return true;
  }
  return false;
}
```

In `wiresFor`, add the parameter `joined: readonly number[] = []` after `self`, and after `net` is made:

```ts
  // The networks the new node joins by its cable (solar rows) get no wire.
  for (const id of joined) done.add(net.get(id) ?? id);
```

Update its comment: the networks of `joined` nodes are passed over.

In `plan`:

```ts
/** What a snapped solar array joins (solar rows): wires ending at `skip` don't refuse it; `joined` nodes' networks get no wire. */
export interface RowJoin { skip: ReadonlySet<number>; joined: readonly number[] }

export function plan(base: Base, kind: ModuleKind, aim: Vec3, yaw: number, env: PlaceEnv, row?: RowJoin): Placement {
  // …
  if (boxes.some((b) => wireHits(base, b, row?.skip))) return fail(ON_WIRE);
  // …
    out.wires = wiresFor(base, accessPoint(out), { open, short: env.short }, boxes, undefined, row?.joined);
```

Add to `Placement`:

```ts
  /** A solar array snapped into a row (solar rows): the panel it touches; left out for one placed where aimed. */
  next?: number;
```

- [ ] **Step 5: `planSolar`**

```ts
import { besideOf, groundUnder, snapSlot, solarRows, type RowPanel, type SolarRows } from './solarRows';

/** A refusal: a panel snapped into a row more than solarRow.step up or down from the panel it touches. */
export const ROW_STEP = 'Not level with the row';

/**
 * Works out a solar array (solar rows design): aimed within solarRow.snap of the free slot past a row's end, it stands
 * in that slot, turned as the row, touching `next`; else where aimed, as `plan` does. Snapped, the rows it touches (on
 * either side of the slot) are passed to `plan`: their wires don't refuse it (their masts stand under it) and their
 * network gets no wire (its cable joins it). It is refused ROW_STEP more than solarRow.step up or down from `next`.
 */
export function planSolar(base: Base, aim: Vec3, yaw: number, env: PlaceEnv): Placement {
  const panels = base.modules.filter((m) => m.kind === 'solar'), rows = base.rows();
  const slot = snapSlot(panels, rows, aim.x, aim.z);
  if (!slot) return plan(base, 'solar', aim, yaw, env);
  const next = base.get(slot.next)!;
  const probe: RowPanel = { id: NEW_NODE, x: slot.x, y: next.y, z: slot.z, yaw: slot.yaw, legs: next.legs };
  const skip = new Set<number>(), joined: number[] = [];
  for (const m of panels) {
    if (besideOf(probe, m) === 0) continue;
    joined.push(m.id);
    for (const id of rows.rows.get(rows.head.get(m.id) ?? m.id) ?? [m.id]) skip.add(id);
  }
  // Its legs are found from the ground under the panel it touches.
  const out = plan(base, 'solar', { x: slot.x, y: groundUnder(next), z: slot.z }, slot.yaw, env, { skip, joined });
  out.next = slot.next;
  if (!out.why && Math.abs(out.y - next.y) > T.base.solarRow.step) out.why = ROW_STEP;
  return out;
}
```

(`solarRows` and `SolarRows` are already imported in Task 2; keep one import line.)

- [ ] **Step 6: Build mode plans solar arrays through it**

In `BuildMode.update`, before the last `plan(...)` branch:

```ts
        // A solar array near a row's end snaps into line (solar rows), built or moved.
        : kind === 'solar' ? planSolar(base, hit, this.yaw, env.place)
```

Import `planSolar` from `./base`. Update the comment over `update`: a solar array is planned by `planSolar`.

- [ ] **Step 7: Browser helpers**

In `session.ts`, beside `debugBuildBattery`:

```ts
  /**
   * Browser checks (solar rows): stands a solar array on the ground at (x, z), turned `yaw` (radians, default 0), as a
   * click in build mode would: snapped into a row's slot within 3 m of its end; why not, or null once it is built.
   */
  debugBuildSolar(x: number, z: number, yaw = 0): string | null {
    if (![x, z, yaw].every(Number.isFinite)) return 'Not a spot';
    if (!this.scene.ready(x, z)) return 'Not yet: the ground is loading';
    const g = groundBelow(this.worldSolid, x, z, this.lander.at.y + 20, 60);
    if (!Number.isFinite(g)) return 'No ground there';
    return this.debugFinish(planSolar(this.base, { x, y: g, z }, yaw, {
      world: this.worldSolid, lander: this.lander.at, bodies: this.standing(), short: this.shortFor, open: this.powerOpen,
    }));
  }

  /** Browser checks (solar rows): each row's head and its panels along +x. */
  debugRows(): { head: number; panels: number[] }[] {
    return [...this.base.rows().rows].map(([head, panels]) => ({ head, panels: [...panels] }));
  }
```

Import `planSolar` from `./base`. In `src/main.ts`, beside `debugBuildBattery`:

```ts
      debugBuildSolar: (x: number, z: number, yaw?: number) => session.debugBuildSolar(x, z, yaw),
      debugRows: () => session.debugRows(),
```

- [ ] **Step 8: Run the tests and the type check**

Run: `npx vitest run tests/game/base.power.test.ts tests/game/buildMode.test.ts tests/game/base.test.ts tests/game/baseMove.test.ts tests/game/solarRows.test.ts && npx tsc --noEmit`
Expected: PASS. The level test's `low` shelf puts the slot's legs 0.5 m up, inside the step; if `plan` refuses it as
too steep, check that the probe starts from `groundUnder(next)` (0) plus legMax + 1 before changing the test.

- [ ] **Step 9: Commit**

```bash
git add src/game/solarRows.ts src/game/base.ts src/game/buildMode.ts src/game/session.ts src/main.ts tests/game/base.power.test.ts tests/game/buildMode.test.ts
git commit -m "feat(base): a solar array aimed near a row's end snaps into line and joins it"
```

---

### Task 4: One screen for the array

**Files:**
- Modify: `src/game/pieceStatus.ts`, `src/game/screenMounts.ts`
- Test: `tests/game/pieceStatus.test.ts`, `tests/game/screenMounts.test.ts`

**Interfaces:**
- Consumes: `rows`, `screenShown` (Task 2).
- Produces: `pieceStatus` is null for a hidden screen; `screenPoint`, `screenBox` are null and `screenLooked` never
  gives one. The session's screen drawing, its full screen and `debugScreens` read these, so they need no change.

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/pieceStatus.test.ts`, in `describe('pieceStatus', …)`:

```ts
  it("solar row: the first panel's screen adds up the array; the others have none", () => {
    const b = new Base();
    const ids = [0, 4, 8].map((x) => mod(b, 'solar', x).id);
    setPower(b, { solar: new Map(ids.map((id) => [id, 1.2])), netOf: new Map(ids.map((id) => [id, 1])), networks: [{ id: 1, users: 3 } as never] });
    expect(pieceStatus(b, ids[0], world())!.world).toEqual([
      { text: 'SOLAR ARRAY 1 · 3 PANELS' }, { text: 'Sun 80%', bar: 0.8 }, { text: 'Giving 3.6 of 6.0 kW' }, { text: 'Network 1 · 3 users' }]);
    expect(pieceStatus(b, ids[0], world())!.full.map((l) => l.text)).toEqual(['3 panels', 'Sun 80%', 'Giving 3.6 kW', 'Most 6.0 kW', 'Network 1', '3 users']);
    expect(pieceStatus(b, ids[1], world())).toBeNull();
    expect(pieceStatus(b, ids[2], world())).toBeNull();
  });
```

Add to `tests/game/screenMounts.test.ts`, in `describe('screenLooked', …)`:

```ts
  it("finds a solar row by its first panel's screen only", () => {
    const b = new Base();
    const [a, c] = [0, 4].map((x) => b.add({ kind: 'solar', x, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true }).id);
    expect(screenLooked(b, { x: 0, y: 1.15, z: -3 }, PLUS_Z, 3, Infinity)).toBe(a);
    expect(screenLooked(b, { x: 4, y: 1.15, z: -3 }, PLUS_Z, 3, Infinity)).toBeNull();
    expect(screenPoint(b, a, v())).not.toBeNull();
    expect(screenPoint(b, c, v())).toBeNull();
    expect(screenBox(b, c, box())).toBeNull();
  });
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/pieceStatus.test.ts tests/game/screenMounts.test.ts`
Expected: FAIL. The second panel has a status and a screen.

- [ ] **Step 3: `pieceStatus`**

At the top of `pieceStatus`: `if (!base.screenShown(id)) return null;`.

The solar status adds up its row:

```ts
function solar(base: Base, id: number, w: StatusWorld, title: ScreenLine): PieceStatus {
  const sun = Number.isFinite(w.sun) ? Math.round(Math.min(1, Math.max(0, w.sun)) * 100) : 0;
  const sunLine: ScreenLine = { text: `Sun ${sun}%`, bar: sun / 100 };
  // An array's screen is its first panel's and shows every panel of its row (solar rows).
  const row = base.rows().rows.get(id) ?? [id], n = row.length;
  let kw = 0;
  for (const p of row) kw += base.power.solar.get(p) ?? 0;
  const on = base.setting(id, 'solar').on, most = MODULES.solar.kw * n;
  const head: ScreenLine = n > 1 ? { text: `${title.text} · ${n} PANELS` } : title;
  const net = netLine(base, id), users = usersText(usersOf(base, id));
  const world = [head, sunLine, on ? { text: `Giving ${kw.toFixed(1)} of ${most.toFixed(1)} kW` } : { text: 'Switched off', warn: true }, { text: `${net} · ${users}` }];
  const full: ScreenLine[] = [sunLine, on ? { text: `Giving ${kw1(kw)}` } : { text: 'Switched off', warn: true }, { text: `Most ${kw1(most)}` }, { text: net }, { text: users }];
  if (n > 1) full.unshift({ text: `${n} panels` });
  return { kind: 'solar', name: '', world, full };
}
```

Use the module's own names for the users helpers (today `users(base, id)` and `usersText`); keep the lone panel's lines
exactly as before.

- [ ] **Step 4: `screenMounts.ts`**

In `frame`, refuse a hidden screen: `if (!kind || kind === 'lift' || !base.screenShown(id)) return false;`.

In `screenLooked`, the module branch: `if (kind && kind !== 'lift' && base.screenShown(id)) return id;`. Update its
comment: a solar array that isn't its row's first panel has no screen.

- [ ] **Step 5: Run the tests and the type check**

Run: `npx vitest run tests/game/pieceStatus.test.ts tests/game/screenMounts.test.ts tests/game/pieceScreen.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/game/pieceStatus.ts src/game/screenMounts.ts tests/game/pieceStatus.test.ts tests/game/screenMounts.test.ts
git commit -m "feat(base): one screen for a solar array, on its first panel"
```

---

### Task 5: The cable on the ground, and the hidden screens, drawn

**Files:**
- Modify: `src/game/solarRows.ts`, `src/game/moduleModels.ts`, `src/game/baseView.ts`, `src/game/buildMode.ts`
- Test: `tests/game/solarRows.test.ts`, `tests/game/moduleModels.test.ts`, `tests/game/baseView.test.ts`,
  `tests/game/buildMode.test.ts`

**Interfaces:**
- Consumes: `rows`, `screenShown` (Task 2), `Placement.next`, `groundUnder` (Task 3).
- Produces:

```ts
// src/game/solarRows.ts
/** Line pieces per cable: down the first stand, along the ground, up the second. */
export const CABLE_PIECES = 3;
/** Writes a cable from a's stand foot to b's into line positions from float `k` (2 points a piece); the next k. */
export function writeCable(arr: Float32Array, k: number, a: RowPanel, b: RowPanel): number;
// src/game/moduleModels.ts
interface ModuleModel { /* … */ screenParts?: THREE.Mesh[] } // a solar array's screen, its plate and its post
export function setScreenShown(m: ModuleModel, shown: boolean): void;
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/solarRows.test.ts` (import `CABLE_PIECES, groundUnder, writeCable` too):

```ts
  it('lays a cable from stand foot to stand foot, straight along the ground under them', () => {
    const lift = T.base.solarRow.cableLift;
    const a = { ...panel(1, 0), legs: [0.2, 0.4, 0.4, 0.2] }, b = { ...panel(2, 4), legs: [0.4, 0.6, 0.6, 0.4] };
    expect(groundUnder(a)).toBeCloseTo(-0.1, 9);
    expect(CABLE_PIECES * 2).toBeLessThanOrEqual(T.power.wireSegments * 2); // fits one wire's room in the wire lines
    const arr = new Float32Array(CABLE_PIECES * 6);
    expect(writeCable(arr, 0, a, b)).toBe(CABLE_PIECES * 6);
    const pts = [0, 1, 2, 3, 4, 5].map((i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]]);
    const want = [[0, 0.2, 0], [0, -0.1 + lift, 0], [0, -0.1 + lift, 0], [4, -0.3 + lift, 0], [4, -0.3 + lift, 0], [4, 0.2, 0]];
    pts.forEach((p, i) => p.forEach((c, j) => expect(c).toBeCloseTo(want[i][j], 5)));
  });
```

Add to `tests/game/moduleModels.test.ts`, in `describe('status screens on the models (equipment screens)', …)` (import
`setScreenShown`):

```ts
  it("keeps the solar array's screen, its plate and its post as parts that hide together", () => {
    const m = buildModule('solar', new ModelMaterials());
    expect(m.screenParts).toHaveLength(3);
    expect(m.screenParts).toContain(m.screen);
    setScreenShown(m, false);
    expect(m.screenParts!.every((p) => !p.visible)).toBe(true);
    setScreenShown(m, true);
    expect(m.screenParts!.every((p) => p.visible)).toBe(true);
    expect(buildModule('battery', new ModelMaterials()).screenParts).toBeUndefined();
  });
```

Add to `tests/game/baseView.test.ts`, in `describe('the base view', …)` (import `CABLE_PIECES` from
`../../src/game/solarRows`):

```ts
  it("lays each row's cables in the wire lines and shows only the first panel's screen", () => {
    const { view } = stage();
    const base = new Base();
    const ids = [0, 4, 8].map((x) => base.add({ kind: 'solar', x, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] }).id);
    view.sync(base, false);
    view.update(base, 0);
    expect(view.wireLines.geometry.drawRange.count).toBe(2 * CABLE_PIECES * 2);
    expect(view.wireLines.visible).toBe(true);
    expect(view.modelOf(ids[0])!.screenParts!.every((p) => p.visible)).toBe(true);
    expect(view.modelOf(ids[1])!.screenParts!.every((p) => !p.visible)).toBe(true);
    base.takeBack({ kind: 'module', module: base.get(ids[0])! });
    view.sync(base, false);
    view.update(base, 0);
    expect(view.wireLines.geometry.drawRange.count).toBe(CABLE_PIECES * 2);
    expect(view.modelOf(ids[1])!.screenParts!.every((p) => p.visible)).toBe(true);
  });
```

Add to `tests/game/buildMode.test.ts`, after the snap test of Task 3 (import `CABLE_PIECES` from
`../../src/game/solarRows`):

```ts
  it("draws a snapped ghost's cable to the panel it touches, and hides the ghost's screen", () => {
    const { b, added, lines } = mode();
    const base = new Base();
    base.add({ kind: 'solar', x: 17, y: 0.2, z: 0.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    b.start(0);
    b.choose(BUILD_KINDS.indexOf('solar'));
    const p = b.update(0.016, base, EYE, AT_GROUND, FLAT, env()) as Placement;
    expect(p.next).toBeDefined();
    const w = lines[0] as THREE.LineSegments;
    expect(w.visible).toBe(true);
    expect(w.geometry.drawRange.count).toBe(CABLE_PIECES * 2);
    const pos = w.geometry.getAttribute('position');
    expect(pos.getX(0)).toBeCloseTo(17, 5);
    expect(pos.getX(CABLE_PIECES * 2 - 1)).toBeCloseTo(21, 5);
    const screens: THREE.Object3D[] = [];
    added[0].traverse((c) => { if (c.name === 'screen') screens.push(c); });
    expect(screens.every((s) => !s.visible)).toBe(true);
  });
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run tests/game/solarRows.test.ts tests/game/moduleModels.test.ts tests/game/baseView.test.ts tests/game/buildMode.test.ts`
Expected: FAIL. `writeCable`, `screenParts` and `setScreenShown` don't exist, and no cable is drawn.

- [ ] **Step 3: `writeCable`**

In `solarRows.ts`:

```ts
/** Line pieces per cable: down the first stand, along the ground, up the second. */
export const CABLE_PIECES = 3;

function put(arr: Float32Array, k: number, x: number, y: number, z: number): number {
  arr[k] = x;
  arr[k + 1] = y;
  arr[k + 2] = z;
  return k + 3;
}

/**
 * Writes a cable (solar rows) into line positions from float `k`, two points a piece: from the foot of a's stand (the
 * middle of its floor) down to solarRow.cableLift over the ground under it, straight along to the same over the
 * ground under b's, and up to b's stand foot. The next free float. Allocates nothing.
 */
export function writeCable(arr: Float32Array, k: number, a: RowPanel, b: RowPanel): number {
  const ga = groundUnder(a) + R.cableLift, gb = groundUnder(b) + R.cableLift;
  k = put(arr, k, a.x, a.y, a.z);
  k = put(arr, k, a.x, ga, a.z);
  k = put(arr, k, a.x, ga, a.z);
  k = put(arr, k, b.x, gb, b.z);
  k = put(arr, k, b.x, gb, b.z);
  return put(arr, k, b.x, b.y, b.z);
}
```

- [ ] **Step 4: The solar model's screen parts**

In `moduleModels.ts`:

```ts
  /** A solar array's screen, its plate and its post: hidden on a panel that isn't its row's first (solar rows). */
  screenParts?: THREE.Mesh[];

/** Shows or hides a solar array's screen with its plate and post (solar rows); nothing for another machine. */
export function setScreenShown(m: ModuleModel, shown: boolean): void {
  if (m.screenParts) for (const p of m.screenParts) p.visible = shown;
}
```

`screenAt` takes an optional `parts?: THREE.Mesh[]` and pushes its plate and its plane into it. In `buildModule`, for a
solar array, keep the post and pass a list:

```ts
  const parts: THREE.Mesh[] = [];
  // …
    if (kind === 'solar') parts.push(part(new THREE.BoxGeometry(0.06, 1.0, 0.06), mats.get(PC.pole, { metal: 0.5, rough: 0.45 }), body, 0, 0.5, -1.0));
    plane = screenAt(body, mats, screenMount(kind), screen, kind === 'solar' ? parts : undefined);
  // …
  if (kind === 'solar') model.screenParts = parts;
```

The parts stay children of the body, where the existing tests find them.

- [ ] **Step 5: The view**

In `baseView.ts`:
- The wire lines get room for the cables: `wireLines(P.maxWires + T.base.solarRow.maxCables, …)`. A cable takes
  `CABLE_PIECES` pieces, within one wire's room.
- `drawWires` writes the cables after the wires and sets the draw range from what it wrote:

```ts
    // Each row's cables (solar rows), on the ground, after the wires, in the wires' colour.
    let cables = 0;
    for (const c of base.rows().cables) {
      if (cables >= T.base.solarRow.maxCables) break;
      const a = base.get(c.a), b = base.get(c.b);
      if (!a || !b) continue;
      k = writeCable(arr, k, a, b);
      cables++;
    }
    pos.needsUpdate = true;
    this.wireLines.geometry.setDrawRange(0, k / 3);
    this.wireLines.visible = !this.isWarmed || k > 0;
```

  (For wires alone `k / 3` is `drawn * wireSegments * 2`, as before.)
- In `update`, in the branch that runs when `base.revision` changed, after `drawWires`:

```ts
      // Only a row's first panel shows its screen (solar rows).
      for (const m of base.modules) {
        const s = m.kind === 'solar' ? this.shown.get(m.id) : undefined;
        if (s) setScreenShown(s.model, base.screenShown(m.id));
      }
```

- In `sync`, after building a solar array's model: `if (m.kind === 'solar') setScreenShown(model, base.screenShown(m.id));`.

- [ ] **Step 6: The ghost**

In `buildMode.ts`:
- The ghost's wire lines get room for one cable more: `wireLines(GHOST_WIRES + 1, ghostWireMaterial())`.
- `showWires` draws a snapped solar array's cable after its wires, and the draw range from what it wrote:

```ts
    // A snapped solar array's cable to the panel it touches (solar rows), in the ghost's green.
    if (!p.why && 'legs' in p && p.next !== undefined) {
      const nb = base.get(p.next);
      if (nb) k = writeCable(arr, k, nb, { id: NEW_NODE, x: p.x, y: p.y, z: p.z, yaw: p.yaw, legs: p.legs });
    }
    pos.needsUpdate = true;
    lines.geometry.setDrawRange(0, k / 3);
    lines.visible = k > 0;
```

- In `show`, for a machine: `if (g.model) setScreenShown(g.model, p.kind !== 'solar' || p.next === undefined);` beside
  `setLegs`: a panel joining a row is never its first.

- [ ] **Step 7: Run the tests and the type check**

Run: `npx vitest run tests/game/solarRows.test.ts tests/game/moduleModels.test.ts tests/game/baseView.test.ts tests/game/buildMode.test.ts tests/game/powerView.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/game/solarRows.ts src/game/moduleModels.ts src/game/baseView.ts src/game/buildMode.ts tests/game/solarRows.test.ts tests/game/moduleModels.test.ts tests/game/baseView.test.ts tests/game/buildMode.test.ts
git commit -m "feat(base): solar rows draw their ground cables, and only the first panel shows its screen"
```

---

### Task 6 (controller): README, full suite, real-GPU checks

**Files:**
- Modify: `README.md`

- [ ] **Step 1: README**

In `### The base`, after the **Power lines and lamps** bullet, add:

- **Solar rows.** A solar array aimed within 3 m of the end of a row of solar arrays snaps into line beside it, touching
  and facing the same way; the wheel doesn't turn it there. A cable on the ground joins each panel to the next; you
  step over it, and nothing can be built or dug where it lies. The panels of a row are one array: a pole wired to any
  of them powers them all, and the cables don't count as wires. Only the first panel built shows a screen: it reads
  the whole array ("SOLAR ARRAY 1 · 3 PANELS", "Giving 4.8 of 6.0 kW"), and its On / Off switches every panel. Taking
  a panel back from the middle splits the row in two, each keeping the wires of its own panels. A panel more than 1 m
  up or down from the row is refused ("Not level with the row"). Nothing new is saved. The design is in
  [docs/design/solar-rows.md](docs/design/solar-rows.md).

In **Equipment screens**, after "Solar array: On / Off.", add: "In a row, the first panel's screen switches the whole
array."

- [ ] **Step 2: Final review, full suite, type check**

Run the final review against the spec. Then run:
`npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 3: Real-GPU checks (ANGLE D3D11) on 5 worlds**

On each world, with free building on:
- **The snap.** In build mode with Solar array chosen, aim 2 m past the end of a panel: the ghost jumps into line,
  touching, facing the same way, with its cable drawn in green. Turn the wheel: it stays. Aim 5 m out: it stands free
  and turns. Aim near either end. Build four in a row; `debugRows()` lists them in one row.
- **Two rows.** Start a second row 4 m in front of the first: the ghost snaps to the nearer row's end. Leave one slot
  between two rows in line and fill it: one row.
- **Level.** On a slope, grow a row downhill until a slot is refused "Not level with the row".
- **The cable.** Walk along the row under the panels: you step over each cable and nothing stops you. It lies on the
  ground from stand to stand; on uneven ground it neither floats nor sinks more than a few centimetres. Try a pole, a
  lamp and a block on it: refused.
- **Power.** Build a pole near the row's +x end and a lamp by it: in sun the lamp lights. The hatch's power screen
  shows one network with all the panels' kW. Take a middle panel back: the half without the pole's wire goes dark.
- **The screen.** Only the first panel shows a screen. It reads the panel count and the array's kW. E there, Off: no
  panel gives power. E at another panel: nothing opens, and no aim glow. Take the first panel back: the next one's
  screen appears.
- **Moving.** M a panel from the row's end and set it down past the other end: it snaps and joins.
- **Saves.** Save and reload: the rows, their cables, their switch and their screens are as before; an old save
  loads with its panels as they were.
- **Frame time.** Watch the frame times by a row of eight panels: no worse than by eight lone ones.

- [ ] **Step 4: Commit and push**

```bash
git add README.md
git commit -m "docs: README for solar rows"
git push origin main
```

---

## Self-review against the spec

- **The row.**
  - Side by side along the panel's 4 m width, touching, the same turn, within 1 m up or down: `besideOf` (Task 1).
  - A chain of neighbours, found from placement, nothing saved: `solarRows`, `Base.rows` (Tasks 1 and 2); the save
    test in Task 2.
- **The snap.**
  - Within 3 m of a slot past either end, turned as the row: `snapSlot` (Task 1), `planSolar` (Task 3).
  - Nearest wins, a tie to the lower head; a one-panel gap joins two rows: Task 1's tests.
  - Red in the slot with the reason; "Not level with the row": `planSolar` (Task 3).
  - Free further out: `planSolar` falls back to `plan` (Task 3).
  - The ghost's cable and hidden screen: Task 5.
  - Moving snaps too: build mode plans moved panels through `planSolar` (Task 3).
- **One array.**
  - One network through the cables; cables are not wires: `networks`, `tick` (Task 2).
  - A snapped panel makes no wire to its row's network, but does to others; old wires to a mast it stands over don't
    refuse it: `RowJoin` (Task 3).
  - Splitting keeps each half's own wires: Task 2's test.
- **One screen.**
  - The first panel (lowest id) shows it; the others hide theirs: `screenShown` (Task 2), the view (Task 5).
  - It adds up the row: `pieceStatus` (Task 4).
  - E only at the first panel: `screenLooked`, `frame` (Task 4).
  - The switch sets the row; a joining panel and joined rows take the first panel's setting: `setSetting`,
    `matchRow` (Task 2).
  - Named after its first panel: `pieceName` unchanged.
- **The cable.**
  - Stand foot to stand foot, straight over the legs' ground, 3 cm up: `writeCable` (Task 5).
  - Drawn in the wire lines, in their colour: Task 5.
  - Not solid; can't be cut: Task 2's test (`shape().solid`, `planPole`, `protects`).
- **Saves.** Nothing new; `save.test.ts` runs in Task 2, unchanged.
- **Hot paths.** `rows()` is cached by revision; `screenShown` and `rowHead` are map lookups; the view writes cables
  only when the revision changed (Tasks 2 and 5).
