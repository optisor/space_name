# Light underground (mines stage 1) Implementation Plan

**Goal:** Every open metre underground gets a daylight level that fades 1/12 per metre of the way in from the open sky. Ground, blocks and every lit object draw with it, so a deep mine is pitch black except for the helmet lamp.

**Architecture:**
- A pure grid, `src/voxel/light.ts`, keeps two bytes for each 1 m cell in a 128 × 64 × 128 window around the player: daylight, and lamp light (0 until stage 2).
- It is worked out by a level-ordered breadth-first spread through open cells below the ground. A change works out the cells within 12 m of it again; a window move shifts the kept cells and works out the new strip.
- `src/render/lightShader.ts` uploads the grid as one RG 3D texture.
- It patches lit materials (standard, Lambert and Phong) so that:
  - the directional, ambient and hemisphere light are multiplied by the daylight read half a metre out along the normal;
  - lamp light is added on top.
- `PlanetScene` owns the grid, feeds it the world, patches the terrain and every object, and moves the window with the camera.

**Tech Stack:** TypeScript, Three.js 0.171 (Data3DTexture, onBeforeCompile), Vitest.

**Spec:** docs/design/mine-light-power.md, section 1 (stage 1). The plan argues from it.

## Global Constraints

- No new lights or materials during play. The light grid is a texture; nothing adds or removes a `THREE.Light` or makes a material after a visit starts.
- No allocation per frame in the light grid's `follow`, `changed` or region work, or in the texture update. All work arrays are made in the constructor.
- Every behaviour number lives in `src/data/tuning.ts` under `light`.
- `src/voxel/light.ts` does not import Three.js.
- Plain words in comments and messages. No AI attribution anywhere. Stage files by name; never `git add -A` or `git add .`.
- Run only the tests named in your task, not the whole suite. The full suite runs once, at the end of the build.

---

### Task 1: the light grid

**Files:**
- Modify: `src/data/tuning.ts`. Add a `light` block after the `belts` block.
- Create: `src/voxel/light.ts`
- Test: `tests/voxel/light.test.ts`

**Interfaces:**
- Produces `LightWorld`, `LightGrid` with:
  - `sx`, `sy`, `sz`
  - `ox`, `oy`, `oz`
  - `data: Uint8Array` (RG, x fastest, then y, then z)
  - `version: number`
  - `reset(x, y, z)`
  - `follow(x, y, z): boolean`
  - `changed(x0, y0, z0, x1, y1, z1)`, in world cells, inclusive
  - `day(x, y, z): number` (0..1, 1 outside the window)
  - `lamp(x, y, z): number`
- Produces `TUNING.light`.

- [ ] **Step 1: tuning.** Add to `TUNING` in `src/data/tuning.ts`, after `belts`:

```ts
  // Light underground (mines design, 1): daylight fading with the way in from the open sky; lamp light comes in stage 2.
  light: {
    dayFall: 1 / 12,       // daylight lost per metre of the way in: none left 12 m in
    window: { x: 128, y: 64, z: 128, below: 48 }, // m of cells kept around you; `below` of the 64 are under your feet
    recentre: { side: 16, up: 8 }, // m from the window's middle before it moves that far that way
    lampColor: 0xffd9a0,   // the warm light lamps add (stage 2)
    normalOffset: 0.5,     // m out along a surface's normal where it reads its light, so walls read the cell in front
  },
```

- [ ] **Step 2: write the failing tests** in `tests/voxel/light.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { LightGrid, type LightWorld } from './light';

const CFG = { dayFall: 1 / 12, window: { x: 32, y: 32, z: 32, below: 16 }, recentre: { side: 4, up: 4 }, lampColor: 0, normalOffset: 0.5 };
const GROUND = 10; // flat ground: cells with iy < 10 are underground

function world() {
  const dug = new Set<string>(), placed = new Set<string>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const w: LightWorld & { dig(x: number, y: number, z: number): void; place(x: number, y: number, z: number): void } = {
    open: (x, y, z) => !placed.has(k(x, y, z)) && (y >= GROUND || dug.has(k(x, y, z))),
    ground: () => GROUND,
    dig: (x, y, z) => { dug.add(k(x, y, z)); placed.delete(k(x, y, z)); },
    place: (x, y, z) => { placed.add(k(x, y, z)); },
  };
  return w;
}
const lv = (d: number) => Math.round(255 * Math.max(0, 1 - d / 12)) / 255;

describe('LightGrid', () => {
  it('gives full daylight above the ground, none in solid ground, and 1 outside the window', () => {
    const w = world(), g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(5.5, 12.5, 5.5)).toBe(1);
    expect(g.day(5.5, 5.5, 5.5)).toBe(0);
    expect(g.day(500, 5, 500)).toBe(1);
    expect(g.lamp(5.5, 5.5, 5.5)).toBe(0);
  });

  it('fades down a shaft one twelfth a metre, to nothing 12 m in', () => {
    const w = world();
    for (let y = -4; y < GROUND; y++) w.dig(5, y, 5);
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    for (let d = 1; d <= 13; d++) expect(g.day(5.5, GROUND - d + 0.5, 5.5)).toBeCloseTo(lv(d), 5);
  });

  it('keeps fading along a tunnel from the shaft bottom, and takes the brighter of two ways', () => {
    const w = world();
    for (let y = 4; y < GROUND; y++) w.dig(5, y, 5);   // shaft 1: cells 9..4
    for (let x = 6; x <= 12; x++) w.dig(x, 4, 5);      // tunnel along x at y 4
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(9.5, 4.5, 5.5)).toBeCloseTo(lv(6 + 4), 5); // 6 down, 4 along
    for (let y = 4; y < GROUND; y++) w.dig(12, y, 5);  // shaft 2 over the tunnel's far end
    g.changed(12, 4, 5, 12, 9, 5);
    expect(g.day(11.5, 4.5, 5.5)).toBeCloseTo(lv(7), 5);  // now 6 down shaft 2, 1 along
    expect(g.day(7.5, 4.5, 5.5)).toBeCloseTo(lv(8), 5);   // shaft 1 is still the shorter way here
  });

  it('darkens what lies behind a block placed in the shaft mouth', () => {
    const w = world();
    for (let y = 2; y < GROUND; y++) w.dig(5, y, 5);
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(5.5, 6.5, 5.5)).toBeCloseTo(lv(4), 5);
    w.place(5, 9, 5);
    g.changed(5, 9, 5, 5, 9, 5);
    expect(g.day(5.5, 6.5, 5.5)).toBe(0);
    expect(g.day(5.5, 8.5, 5.5)).toBe(0);
  });

  it('lights cells near a new opening', () => {
    const w = world();
    for (let x = 3; x <= 9; x++) w.dig(x, 8, 5);       // a closed tunnel, 2 m down
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(6.5, 8.5, 5.5)).toBe(0);
    w.dig(6, 9, 5);
    g.changed(6, 9, 5, 6, 9, 5);
    expect(g.day(6.5, 8.5, 5.5)).toBeCloseTo(lv(2), 5);
    expect(g.day(9.5, 8.5, 5.5)).toBeCloseTo(lv(5), 5);
  });

  it('moves its window in steps and then matches a grid worked out fresh there', () => {
    const w = world();
    for (let y = 0; y < GROUND; y++) { w.dig(10, y, 5); w.dig(-3, y, 2); }
    for (let x = -3; x <= 14; x++) w.dig(x, 3, 5);
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.follow(5 + 3, 10, 5)).toBe(false);
    expect(g.follow(5 + 5, 10, 5)).toBe(true);           // past 4 m: one 4 m step along x
    expect(g.ox).toBe(5 - 16 + 4);
    expect(g.follow(9, 10 - 6, 5 - 7)).toBe(true);        // one axis per call
    expect(g.follow(9, 10 - 6, 5 - 7)).toBe(true);
    expect(g.follow(9, 10 - 6, 5 - 7)).toBe(false);
    const fresh = new LightGrid(w, CFG);
    fresh.reset(g.ox + 16, g.oy + 16, g.oz + 16);
    expect([fresh.ox, fresh.oy, fresh.oz]).toEqual([g.ox, g.oy, g.oz]);
    expect(Buffer.from(g.data).equals(Buffer.from(fresh.data))).toBe(true);
  });

  it('bumps its version on every change', () => {
    const w = world(), g = new LightGrid(w, CFG);
    g.reset(0, 10, 0);
    const v = g.version;
    g.changed(0, 5, 0, 0, 5, 0);
    expect(g.version).toBeGreaterThan(v);
  });
});
```

- [ ] **Step 3: run them to see them fail.** Run `npx vitest run tests/voxel/light.test.ts`. Expected: they fail because `./light` does not exist yet.

- [ ] **Step 4: write `src/voxel/light.ts`:**

```ts
import { TUNING as T } from '../data/tuning';

/** What the light grid asks of the world, in whole-metre cells (cell ix spans ix..ix+1). */
export interface LightWorld {
  /** Whether the cell is open: air, not ground or a placed block. Unloaded ground counts as closed. */
  open(ix: number, iy: number, iz: number): boolean;
  /** The original ground height of the column through (x, z), m. */
  ground(x: number, z: number): number;
}

type LightTuning = typeof T.light;

/** Distance marks: 0 is open sky; FAR is underground and unreached; SHUT is underground and closed (tested). */
const FAR = 255, SHUT = 254;

/**
 * Light underground (mines design, 1): two bytes for every 1 m cell in a window around the player, daylight then lamp
 * light, 0 to 255. Every cell whose middle is at or above its column's ground has full daylight. Below the ground,
 * daylight spreads from there through open cells to the six face neighbours, losing `dayFall` a metre, so it reaches
 * 1 / dayFall metres along the way in. Lamp light stays 0 until stage 2.
 */
export class LightGrid {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  /** The window's lowest corner, whole metres. */
  ox = 0;
  oy = 0;
  oz = 0;
  /** Two bytes a cell (daylight, lamp light), x fastest, then y, then z: what the texture shows. */
  readonly data: Uint8Array;
  /** Rises whenever `data` changes. */
  version = 0;
  private readonly dist: Uint8Array;
  private readonly queue: Int32Array;
  private readonly extra: Int32Array;
  /** Ground top cell (the first cell at or above the ground) of each column of a region and its border. */
  private readonly tops: Int32Array;
  private readonly far: number;
  private readonly levels: Uint8Array;
  private readonly below: number;
  private readonly step: { side: number; up: number };

  constructor(private readonly world: LightWorld, cfg: LightTuning = T.light) {
    this.sx = cfg.window.x; this.sy = cfg.window.y; this.sz = cfg.window.z;
    this.below = cfg.window.below;
    this.step = cfg.recentre;
    const n = this.sx * this.sy * this.sz;
    this.dist = new Uint8Array(n);
    this.data = new Uint8Array(n * 2);
    this.queue = new Int32Array(n);
    this.extra = new Int32Array(2 * (this.sx * this.sy + this.sy * this.sz + this.sx * this.sz) + 8);
    this.tops = new Int32Array((this.sx + 2) * (this.sz + 2));
    this.far = Math.min(SHUT, Math.ceil(1 / cfg.dayFall - 1e-9));
    this.levels = new Uint8Array(256);
    for (let d = 0; d < 256; d++) this.levels[d] = d >= this.far ? 0 : Math.round(255 * Math.max(0, 1 - d * cfg.dayFall));
  }

  /** Centres the window on (x, y, z) and works out every cell. */
  reset(x: number, y: number, z: number): void {
    this.ox = Math.floor(x) - (this.sx >> 1);
    this.oy = Math.floor(y) - this.below;
    this.oz = Math.floor(z) - (this.sz >> 1);
    this.region(0, 0, 0, this.sx - 1, this.sy - 1, this.sz - 1, false);
  }

  /** Moves the window one step along one axis when (x, y, z) has gone past the step from its middle. Returns whether it moved. */
  follow(x: number, y: number, z: number): boolean {
    const dx = Math.floor(x) - (this.ox + (this.sx >> 1));
    const dy = Math.floor(y) - (this.oy + this.below);
    const dz = Math.floor(z) - (this.oz + (this.sz >> 1));
    const s = this.step.side, u = this.step.up;
    if (Math.abs(dx) > s) this.shift(0, Math.sign(dx) * s);
    else if (Math.abs(dz) > s) this.shift(2, Math.sign(dz) * s);
    else if (Math.abs(dy) > u) this.shift(1, Math.sign(dy) * u);
    else return false;
    return true;
  }

  /** Works out daylight again near a change in the cells x0..x1, y0..y1, z0..z1 (world cells, inclusive). */
  changed(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const m = this.far;
    this.region(x0 - m - this.ox, y0 - m - this.oy, z0 - m - this.oz, x1 + m - this.ox, y1 + m - this.oy, z1 + m - this.oz, true);
  }

  /** Daylight at a point, 0..1; 1 outside the window. */
  day(x: number, y: number, z: number): number {
    const i = this.index(x, y, z);
    return i < 0 ? 1 : this.data[i * 2] / 255;
  }

  /** Lamp light at a point, 0..1; 0 outside the window. */
  lamp(x: number, y: number, z: number): number {
    const i = this.index(x, y, z);
    return i < 0 ? 0 : this.data[i * 2 + 1] / 255;
  }

  private index(x: number, y: number, z: number): number {
    const lx = Math.floor(x) - this.ox, ly = Math.floor(y) - this.oy, lz = Math.floor(z) - this.oz;
    if (lx < 0 || ly < 0 || lz < 0 || lx >= this.sx || ly >= this.sy || lz >= this.sz) return -1;
    return lx + this.sx * (ly + this.sy * lz);
  }

  /** Moves the origin d cells along an axis, keeping the cells still covered, then works out the newly covered ones. */
  private shift(axis: 0 | 1 | 2, d: number): void {
    const { sx, sy, sz } = this;
    const a = Math.abs(d), len = axis === 0 ? sx : axis === 1 ? sy : sz;
    if (a >= len) {
      if (axis === 0) this.ox += d; else if (axis === 1) this.oy += d; else this.oz += d;
      this.region(0, 0, 0, sx - 1, sy - 1, sz - 1, false);
      return;
    }
    const { dist, data } = this, sxy = sx * sy;
    if (axis === 2) { this.slide(dist, 0, sxy * sz, d * sxy); this.slide(data, 0, 2 * sxy * sz, 2 * d * sxy); }
    else if (axis === 1) for (let z = 0; z < sz; z++) { this.slide(dist, z * sxy, sxy, d * sx); this.slide(data, 2 * z * sxy, 2 * sxy, 2 * d * sx); }
    else for (let r = 0; r < sy * sz; r++) { this.slide(dist, r * sx, sx, d); this.slide(data, 2 * r * sx, 2 * sx, 2 * d); }
    if (axis === 0) this.ox += d; else if (axis === 1) this.oy += d; else this.oz += d;
    const m = this.far;
    // The newly covered cells and `far` cells back into the kept ones, whose ways in may now pass through them; and
    // `far` cells at the side left behind, whose ways in may have passed through cells no longer covered.
    const lo = d > 0 ? len - a - m : 0, hi = d > 0 ? len - 1 : a - 1 + m;
    const lo2 = d > 0 ? 0 : len - m, hi2 = d > 0 ? m - 1 : len - 1;
    for (const [p, q] of [[lo, hi], [lo2, hi2]]) {
      if (axis === 0) this.region(p, 0, 0, q, sy - 1, sz - 1, true);
      else if (axis === 1) this.region(0, p, 0, sx - 1, q, sz - 1, true);
      else this.region(0, 0, p, sx - 1, sy - 1, q, true);
    }
  }

  /** Within arr[start, start + len), moves values so new[i] = old[i + by]; the uncovered end is left as it was. */
  private slide(arr: Uint8Array, start: number, len: number, by: number): void {
    if (by > 0) arr.copyWithin(start, start + by, start + len);
    else arr.copyWithin(start - by, start, start + len + by);
  }

  /**
   * Works out daylight for the local box (inclusive, clipped to the window). With `keepOutside`, cells just outside
   * the box keep their distances and light into it.
   */
  private region(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, keepOutside: boolean): void {
    const { sx, sy, sz, dist, queue, world, far } = this;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); z0 = Math.max(0, z0);
    x1 = Math.min(sx - 1, x1); y1 = Math.min(sy - 1, y1); z1 = Math.min(sz - 1, z1);
    if (x0 > x1 || y0 > y1 || z0 > z1) return;
    const sxy = sx * sy, tw = x1 - x0 + 3;
    const top = (x: number, z: number) => this.tops[(x - x0 + 1) + tw * (z - z0 + 1)];
    // 1. Each column's ground top (its border too), and every cell's start: open sky, or unreached.
    for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) {
      const g = world.ground(this.ox + x + 0.5, this.oz + z + 0.5);
      this.tops[(x - x0 + 1) + tw * (z - z0 + 1)] = Math.ceil(g - 0.5) - this.oy; // first local y whose middle is >= g
    }
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const t = top(x, z);
      for (let y = y0; y <= y1; y++) dist[x + sx * y + sxy * z] = y >= t ? 0 : FAR;
    }
    let tail = 0;
    // 2. Seeds: open underground cells with a face neighbour above the ground are 1 m in.
    if (far > 1) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const t = top(x, z);
      const tn = Math.min(top(x - 1, z), top(x + 1, z), top(x, z - 1), top(x, z + 1));
      const ya = Math.max(y0, Math.min(t - 1, tn)), yb = Math.min(y1, t - 1);
      for (let y = ya; y <= yb; y++) {
        const i = x + sx * y + sxy * z;
        if (!world.open(this.ox + x, this.oy + y, this.oz + z)) { dist[i] = SHUT; continue; }
        dist[i] = 1; queue[tail++] = i;
      }
    }
    // 3. Lit cells just outside the box light into it, joining the spread at their own distance.
    let ne = 0;
    if (keepOutside) {
      const add = (x: number, y: number, z: number) => {
        if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return;
        const i = x + sx * y + sxy * z, d = dist[i];
        if (d > 0 && d < far - 1) this.extra[ne++] = i;
      };
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) { add(x0 - 1, y, z); add(x1 + 1, y, z); }
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { add(x, y0 - 1, z); add(x, y1 + 1, z); }
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { add(x, y, z0 - 1); add(x, y, z1 + 1); }
    }
    // 4. The spread, one distance at a time, so every cell takes its shortest way in.
    let head = 0;
    for (let level = 1; level < far - 1; level++) {
      for (let e = 0; e < ne; e++) if (dist[this.extra[e]] === level) queue[tail++] = this.extra[e];
      const end = tail;
      while (head < end) {
        const i = queue[head++];
        if (dist[i] !== level) continue;
        const z = (i / sxy) | 0, r = i - z * sxy, y = (r / sx) | 0, x = r - y * sx;
        for (let k = 0; k < 6; k++) {
          const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0), nz = z + (k === 4 ? 1 : k === 5 ? -1 : 0);
          if (nx < x0 || ny < y0 || nz < z0 || nx > x1 || ny > y1 || nz > z1) continue;
          const n = nx + sx * ny + sxy * nz;
          if (dist[n] !== FAR) continue;
          if (!world.open(this.ox + nx, this.oy + ny, this.oz + nz)) { dist[n] = SHUT; continue; }
          dist[n] = level + 1;
          queue[tail++] = n;
        }
      }
    }
    // 5. Levels from distances.
    const { data, levels } = this;
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = x + sx * y + sxy * z;
      data[i * 2] = levels[dist[i]];
    }
    this.version++;
  }
}
```

Notes for the implementer:
- **Cells the slide leaves behind** at the uncovered end hold stale values. The first `region` call that follows
  rewrites all of them, because its box covers the whole newly covered strip.
- **The "moves its window" test pins the behaviour:** after any steps, the grid must equal one worked out fresh at the
  same origin.
- **Spread limits.** A cell at distance `far − 1` gets no neighbours: its neighbours would be `far`, which has no light.
  The spread therefore stops at `far − 1`, and `levels[far − 1]` is the last lit level.

- [ ] **Step 5: run the tests to see them pass.** Run `npx vitest run tests/voxel/light.test.ts`. Expected: all pass. If the shaft test is off by one, check `tops`: a cell is above the ground when its middle (`iy + 0.5`) is at or above the ground height.

- [ ] **Step 6: commit.**

```bash
git add src/data/tuning.ts src/voxel/light.ts tests/voxel/light.test.ts
git commit -m "feat(light): a light grid underground, daylight fading 1/12 a metre of the way in"
```

---

### Task 2: the light texture and the shader patch

**Files:**
- Create: `src/render/lightShader.ts`
- Test: `tests/render/lightShader.test.ts`

**Interfaces:**
- Consumes `LightGrid` (Task 1): `sx`, `sy`, `sz`, `ox`, `oy`, `oz`, `data`, `version`.
- Produces:
  - `LightUniforms`
  - `LightTexture`, with `constructor(grid)`, `uniforms: LightUniforms`, `update(grid)` and `setOn(on: boolean)`
  - `injectLight(shader, uniforms)`, which patches a lit material's shader, and `isLit(material)`
  - `LIGHT_KEY`, a suffix for program cache keys

- [ ] **Step 1: write the failing tests** in `tests/render/lightShader.test.ts`:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LightGrid } from '../voxel/light';
import { injectLight, isLit, LightTexture } from './lightShader';

const CFG = { dayFall: 1 / 12, window: { x: 8, y: 8, z: 8, below: 4 }, recentre: { side: 2, up: 2 }, lampColor: 0xffd9a0, normalOffset: 0.5 };
const grid = () => { const g = new LightGrid({ open: () => true, ground: () => 0 }, CFG); g.reset(0, 0, 0); return g; };
const shaderOf = (lib: { vertexShader: string; fragmentShader: string }) => ({ uniforms: {} as Record<string, THREE.IUniform>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader });

describe('LightTexture', () => {
  it('shows the grid as a two-channel 3D texture placed at its origin', () => {
    const g = grid(), t = new LightTexture(g);
    const tex = t.uniforms.uLight.value;
    expect(tex).toBeInstanceOf(THREE.Data3DTexture);
    expect(tex.format).toBe(THREE.RGFormat);
    expect([tex.image.width, tex.image.height, tex.image.depth]).toEqual([8, 8, 8]);
    expect(t.uniforms.uLightOrigin.value.toArray()).toEqual([g.ox, g.oy, g.oz]);
    expect(t.uniforms.uLightSize.value.toArray()).toEqual([8, 8, 8]);
  });

  it('uploads again only when the grid changed, and follows its origin', () => {
    const g = grid(), t = new LightTexture(g);
    const tex = t.uniforms.uLight.value;
    const v0 = tex.version;
    t.update(g);
    expect(tex.version).toBe(v0);
    g.changed(0, -1, 0, 0, -1, 0);
    g.follow(10, 0, 0);
    t.update(g);
    expect(tex.version).toBeGreaterThan(v0);
    expect(t.uniforms.uLightOrigin.value.x).toBe(g.ox);
  });

  it('turns the light reading off and on', () => {
    const t = new LightTexture(grid());
    t.setOn(false);
    expect(t.uniforms.uLightOn.value).toBe(0);
    t.setOn(true);
    expect(t.uniforms.uLightOn.value).toBe(1);
  });
});

describe('injectLight', () => {
  for (const [name, lib] of [['standard', THREE.ShaderLib.standard], ['lambert', THREE.ShaderLib.lambert], ['phong', THREE.ShaderLib.phong]] as const) {
    it(`patches a ${name} shader: daylight scales sun, ambient and sky light; lamp light adds`, () => {
      const s = shaderOf(lib), t = new LightTexture(grid());
      injectLight(s, t.uniforms);
      expect(s.uniforms.uLight).toBe(t.uniforms.uLight);
      expect(s.vertexShader).toContain('vLitPos =');
      expect(s.fragmentShader).not.toContain('#include <lights_fragment_begin>');
      expect(s.fragmentShader).toContain('directLight.color *= litDay;');
      expect(s.fragmentShader).toContain('getAmbientLightIrradiance( ambientLightColor ) * litDay;');
      expect(s.fragmentShader).toContain('irradiance += litDay * getHemisphereLightIrradiance(');
      expect(s.fragmentShader).toContain('litLamp * material.diffuseColor');
      expect(s.fragmentShader).toContain('texture( uLight,');
    });
  }

  it('fails loudly when a shader has nothing to patch', () => {
    expect(() => injectLight({ uniforms: {}, vertexShader: 'void main(){}', fragmentShader: 'void main(){}' }, new LightTexture(grid()).uniforms)).toThrow();
  });

  it('knows which materials are lit', () => {
    expect(isLit(new THREE.MeshStandardMaterial())).toBe(true);
    expect(isLit(new THREE.MeshLambertMaterial())).toBe(true);
    expect(isLit(new THREE.MeshPhongMaterial())).toBe(true);
    expect(isLit(new THREE.MeshBasicMaterial())).toBe(false);
    expect(isLit(new THREE.LineBasicMaterial())).toBe(false);
  });
});
```

- [ ] **Step 2: run them to see them fail.** Run `npx vitest run tests/render/lightShader.test.ts`. Expected: they fail because the module is missing.

- [ ] **Step 3: write `src/render/lightShader.ts`:**

```ts
import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';

/** The light grid's fields this module reads (src/voxel/light.ts). */
export interface LightSource {
  sx: number; sy: number; sz: number; ox: number; oy: number; oz: number; data: Uint8Array; version: number;
}

export interface LightUniforms {
  uLight: { value: THREE.Data3DTexture };
  uLightOrigin: { value: THREE.Vector3 };
  uLightSize: { value: THREE.Vector3 };
  /** 1 reads the grid; 0 (the x-ray view) reads full daylight everywhere. */
  uLightOn: { value: number };
  uLampColor: { value: THREE.Color };
}

interface Shader { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }

/** Appended to a material's program cache key once it reads the light grid. */
export const LIGHT_KEY = '-lit1';

/** The light grid on the graphics card: one two-channel 3D texture, uploaded when the grid changes. */
export class LightTexture {
  readonly uniforms: LightUniforms;
  private seen = -1;

  constructor(grid: LightSource) {
    const tex = new THREE.Data3DTexture(grid.data, grid.sx, grid.sy, grid.sz);
    tex.format = THREE.RGFormat;
    tex.type = THREE.UnsignedByteType;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = tex.wrapR = THREE.ClampToEdgeWrapping;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    this.uniforms = {
      uLight: { value: tex },
      uLightOrigin: { value: new THREE.Vector3(grid.ox, grid.oy, grid.oz) },
      uLightSize: { value: new THREE.Vector3(grid.sx, grid.sy, grid.sz) },
      uLightOn: { value: 1 },
      uLampColor: { value: new THREE.Color(T.light.lampColor) },
    };
    this.seen = grid.version;
  }

  /** Uploads the grid again if it changed since the last call. */
  update(grid: LightSource): void {
    if (grid.version === this.seen) return;
    this.seen = grid.version;
    this.uniforms.uLightOrigin.value.set(grid.ox, grid.oy, grid.oz);
    this.uniforms.uLight.value.needsUpdate = true;
  }

  setOn(on: boolean): void {
    this.uniforms.uLightOn.value = on ? 1 : 0;
  }

  dispose(): void {
    this.uniforms.uLight.value.dispose();
  }
}

/** Whether a material is lit by the scene's lights, and so reads the light grid. */
export function isLit(m: THREE.Material): boolean {
  return m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshPhongMaterial;
}

const VERTEX_HEAD = 'varying vec3 vLitPos;\nvarying vec3 vLitN;\n';
// Before any curve: the grid is in the flat world's metres.
const VERTEX_BODY = `
{
  vec4 litP = vec4( transformed, 1.0 );
  vec3 litN = objectNormal;
  #ifdef USE_INSTANCING
    litP = instanceMatrix * litP;
    litN = mat3( instanceMatrix ) * litN;
  #endif
  vLitPos = ( modelMatrix * litP ).xyz;
  vLitN = mat3( modelMatrix ) * litN;
}
`;
const FRAGMENT_HEAD = `
uniform highp sampler3D uLight;
uniform vec3 uLightOrigin;
uniform vec3 uLightSize;
uniform float uLightOn;
uniform vec3 uLampColor;
varying vec3 vLitPos;
varying vec3 vLitN;
float litDay = 1.0;
vec3 litLamp = vec3( 0.0 );
`;
const OFFSET = T.light.normalOffset.toFixed(3);
const FRAGMENT_READ = `
if ( uLightOn > 0.5 ) {
  vec3 litOut = dot( vLitN, vLitN ) > 0.0 ? normalize( vLitN ) * ${OFFSET} : vec3( 0.0 );
  vec3 litQ = ( vLitPos + litOut - uLightOrigin ) / uLightSize;
  if ( all( greaterThanEqual( litQ, vec3( 0.0 ) ) ) && all( lessThanEqual( litQ, vec3( 1.0 ) ) ) ) {
    vec2 litV = texture( uLight, litQ ).rg;
    litDay = litV.r;
    litLamp = litV.g * uLampColor;
  }
}
`;

function replaceOnce(src: string, find: string, by: string): string {
  const at = src.indexOf(find);
  if (at < 0 || src.indexOf(find, at + find.length) >= 0) throw new Error(`light patch: "${find}" not found once`);
  return src.slice(0, at) + by + src.slice(at + find.length);
}

/** The scene's lights chunk with sun, ambient and sky light scaled by daylight. */
function lightsBegin(): string {
  let c = THREE.ShaderChunk.lights_fragment_begin;
  c = replaceOnce(c, 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= litDay;');
  c = replaceOnce(c, 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor ) * litDay;');
  c = replaceOnce(c, 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += litDay * getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );');
  return c;
}

/**
 * Makes a lit material's shader read the light grid (mines design, 1): daylight scales the sun, ambient and sky light;
 * lamp light adds warm light. Point and spot lights (the helmet lamp, the laser, blasts) are left as they are. Call it
 * from onBeforeCompile, before any curve patch, which also writes at `#include <begin_vertex>`.
 */
export function injectLight(shader: Shader, u: LightUniforms): void {
  Object.assign(shader.uniforms, u);
  let v = replaceOnce(shader.vertexShader, '#include <common>', '#include <common>\n' + VERTEX_HEAD);
  v = replaceOnce(v, '#include <begin_vertex>', '#include <begin_vertex>\n' + VERTEX_BODY);
  shader.vertexShader = v;
  let f = replaceOnce(shader.fragmentShader, '#include <common>', '#include <common>\n' + FRAGMENT_HEAD);
  f = replaceOnce(f, '#include <lights_fragment_begin>', FRAGMENT_READ + lightsBegin());
  f = replaceOnce(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += litLamp * material.diffuseColor;');
  shader.fragmentShader = f;
}
```

- [ ] **Step 4: run the tests to see them pass.** Run `npx vitest run tests/render/lightShader.test.ts`. Expected: all pass.
  - If a `replaceOnce` throws on Phong or Lambert, read `THREE.ShaderLib.<name>.fragmentShader` and keep the patch working for all three.
  - The test suite has no WebGL, so the shaders are compiled for real in Task 3's browser check.

- [ ] **Step 5: commit.**

```bash
git add src/render/lightShader.ts tests/render/lightShader.test.ts
git commit -m "feat(light): the light grid as a 3D texture, and a shader patch for lit materials"
```

---

### Task 3: the scene reads the light

**Files:**
- Modify:
  - `src/render/terrainMaterial.ts`: `WorldUniforms` gains the light uniforms; `injectTerrain` calls `injectLight`; the cache key goes to `'terrain-look-6'`.
  - `src/scene/planetScene.ts`: grid, texture, patching, window follow, block changes, dark caves.
  - `src/game/session.ts`: `debugLight`.
- Test:
  - `tests/scene/planetScene.light.test.ts` (new, small).
  - Extend existing tests if any assert the old cave lamp or cave ambient values: search `caveLamp` and `caveAmbient` in `tests/**/*.test.ts`.

**Interfaces:**
- Consumes `LightGrid` and `LightWorld` (Task 1), and `LightTexture`, `injectLight`, `isLit` and `LIGHT_KEY` (Task 2).
- Produces:
  - `PlanetScene.lightAt(x, y, z): { day: number; lamp: number }`
  - `PlanetScene.unlitMaterials(): string[]`, the debug list of lit materials in the scene that do not read the grid
  - The session's debug helper `debugLight(x?, y?, z?)`, which defaults to the camera position

**What to do:**

1. **World uniforms.**
   - Add the five light uniforms to `WorldUniforms`, where the scene builds them. The light texture exists before any
     terrain material is made.
   - In `injectTerrain`, call `injectLight(shader, uniforms)` first.
   - The terrain's own `VERTEX_BODY + CURVE` is put at `#include <begin_vertex>`. `injectLight` also writes there and
     must come before the curve: either call `injectLight` before the terrain's own `put`s, or check where
     `put(…, '#include <begin_vertex>', …)` inserts, before or after, and order them so `vLitPos` uses the uncurved
     position.
   - Bump the cache key.
2. **The grid in `PlanetScene`.**
   - Make one `LightGrid` and one `LightTexture` per scene, not per visit: the window arrays are large. On each visit
     start, `reset` the grid at the spawn point.
   - Its `LightWorld`:
     - `open` is `this.dig?.solidAt(ix + 0.5, iy + 0.5, iz + 0.5) <= 0`. With no dig session, or NaN, it is closed.
     - `ground` is `this.planet.heights.height(x, z)`.
   - Every frame, in the update where the camera lamp is placed (around `this.lamp.position.copy(cam)`), call
     `grid.follow(cam)` once, then `texture.update(grid)`.
3. **Block changes.**
   - In `blocksChanged`, call `grid.changed(...)` with the bounding box of `changed`.
   - When a piece of the underground finishes loading or unpacking, so that `solidAt` goes from NaN to numbers for its
     cells, call `grid.changed` over that piece's box. Find where unpacking completes; the carvable chunk becomes ready
     there.
   - If no such single place exists, call `grid.changed` for a chunk's box when its first carvable mesh arrives
     (`remeshCarved`, or wherever new chunk meshes are added).
4. **Patching objects.**
   - Replace `curved` / `curve` with one helper that does both:
     - for a lit material, `injectLight` first, then the curve when the world curves;
     - the cache key gets `LIGHT_KEY` for lit materials.
   - It runs for every lit material on flat worlds too. Today `curved` does nothing when the world is flat.
   - Use it in `addObject` and for the drop mesh's material.
   - Also check the rocks (`render/rocks.ts`) and any other lit `THREE.Mesh` the scene adds itself: the lander, the mule
     and belts go through `addObject` (check it). Patch them.
   - A material shared by several objects (the `ModelMaterials` cache) is patched more than once. Make the helper safe
     to run twice: mark the material, for example `material.userData.lit = true`, and skip it if marked.
5. **Dark caves.** In `applyMode`:
   - The camera's `this.lamp` underground stays at intensity 0 in a cave (pitch black). In the x-ray view it keeps
     today's 40.
   - The hemisphere light keeps its surface colours and intensity in a cave, because the grid now darkens it. The x-ray
     view keeps today's values.
   - The sky, fog and background swaps stay as today.
   - `texture.setOn(mode !== 'xray')`.
   - Leave `T.carvedLook.caveLamp`, `caveLampDecay` and `caveAmbient` in tuning only if something still reads them;
     remove them if nothing does.
6. **Debug.**
   - `PlanetScene.lightAt` reads the grid.
   - `unlitMaterials()` walks the scene and lists `"<object name or type>: <material type>"` for each lit material
     without `userData.lit`.
   - In `session.ts`, add `debugLight(x?, y?, z?)` beside the other debug helpers (`debugBelts` and the rest). It
     returns `{ day, lamp, unlit: scene.unlitMaterials() }`.
7. **Test.** `tests/scene/planetScene.light.test.ts` tests what can run without WebGL:
   - The helper patches a lit material once: a second call keeps the same `onBeforeCompile`, and the key ends with
     `LIGHT_KEY`.
   - It leaves a `MeshBasicMaterial` alone.

   If the helper cannot be reached without a full scene, export it from a small module, for example
   `src/render/objectPatch.ts`: `patchObjectMaterial(mat, key, world, light)`. Test it there.

- [ ] Write the failing test, run it (`npx vitest run tests/scene/planetScene.light.test.ts`), implement, run again, then run `npx tsc --noEmit`.
- [ ] Commit, staging by name:

```bash
git add src/render/terrainMaterial.ts src/scene/planetScene.ts src/game/session.ts tests/scene/planetScene.light.test.ts
git commit -m "feat(light): the ground and every lit thing read the light grid; caves are pitch black"
```

Add any other file you changed (for example `src/render/objectPatch.ts`, `src/render/rocks.ts` or `src/data/tuning.ts`) to the same `git add` by name.

---

### Task 4 (controller): checks, README

- Full suite, `npx tsc --noEmit`, and `npm run build`.
- Real-GPU check on all five worlds (ANGLE D3D11):
  - dig a 15 m shaft and a tunnel from its bottom (debug helpers);
  - `debugLight` at the top, at 6 m and at the bottom;
  - `unlit` is empty;
  - screenshots in the shaft and tunnel with the helmet lamp on and off;
  - the frame pace while digging and while walking 40 m along the surface (the window moving);
  - no page errors and no shader compile errors.
- README: a bullet on light underground.
