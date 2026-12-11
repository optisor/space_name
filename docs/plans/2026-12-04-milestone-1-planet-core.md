# Milestone 1: Planet Core Implementation Plan

> **Retired.** This plan predates the planet blobs, the ground look and the real geology. Milestone 1 is now built in three parts with their own designs and plans: the digging engine ([digging-engine.md](../design/digging-engine.md)), then flight, then on foot.

> Work through the tasks in order. Each task ends with passing tests (or a passing build for visual-only tasks) and a commit. Steps use checkboxes (`- [ ]`) for tracking.

> **Revision pending:** planets are now generated once and stored as blobs (spec section 5.16). Build `2026-12-04-planet-blobs.md` first. Afterwards, Tasks 2, 4–6 and 13 of this plan are revised to read heights, landing areas and ore from a blob instead of generating them from a seed on the fly; Task 1 is already covered by that plan.

**Goal:** A complete, saved planet visit in the browser. You arrive above a procedural planet, land it yourself, walk out, scan, carve down to buried ore, haul it to the lander, take off past escape velocity, and watch the docking cutscene.

**Architecture:** TypeScript and Three.js, built with Vite. Pure game logic (noise, planets, density field, mesher, physics, inventory, ore, scanner, docking timeline, save validation) lives in small modules with Vitest tests. Terrain meshing runs in a Web Worker that owns the chunk store; the main thread keeps an analytic copy of the edits for physics. A single `Game` class wires the logic to the Three.js scene, the DOM HUD and the input.

**Tech Stack:** TypeScript 5, Three.js 0.171, Vite 6, Vitest 2, Playwright 1.49 (smoke test against installed Chrome), IndexedDB.

**Spec:** `docs/design/space-mining-game.md` (section 5 is this milestone).

## Global Constraints

- No AI or tool attribution anywhere: no `Co-Authored-By` trailers, no "generated with" text in commits, files or docs.
- Commit messages: short imperative summary, for example `feat: add seeded noise`.
- All tuning numbers live in `src/data/tuning.ts` or `src/data/planetTypes.ts`, never hard-coded in logic.
- Everything generated from a seed must be deterministic: never use `Math.random()` in generation code (only for cosmetic effects such as sparks, wind gusts and flame flicker).
- Distances in metres, time in seconds, angles in radians internally (degrees only in HUD text and landing thresholds).
- Low-poly look: non-indexed geometry with flat normals, vertex colours, `MeshLambertMaterial` for terrain and `MeshPhongMaterial({ flatShading: true })` for models.
- HUD text uses Pixelify Sans; all player-facing copy in plain sentence case.
- Must run in current Chrome, Edge, Firefox and Safari; touch controls on coarse-pointer devices.

## File map

```
package.json, tsconfig.json, vite.config.ts, playwright.config.ts, index.html, .gitignore, README.md
src/main.ts                     boot: WebGL check, save store, Game, controls, frame loop
src/style.css                   page layout
src/core/random.ts              hash3, mulberry32, randomSeed
src/core/input.ts               Input: held/pressed actions, mouse deltas, keyboard listeners
src/core/gameState.ts           GameState, GameEvent, nextState
src/data/resources.ts           resource definitions and values
src/data/planetTypes.ts         the four planet types
src/data/tuning.ts              every gameplay number
src/data/bindings.ts            key code → actions
src/world/noise.ts              valueNoise2, fbm2
src/world/planet.ts             Planet, createPlanet, slopeDeg
src/world/ore.ts                OreLump, generateRegion, OreField
src/world/horizon.ts            far low-res terrain ring
src/world/terrain/constants.ts  chunk sizes and index helpers
src/world/terrain/edits.ts      Carve, EditStore
src/world/terrain/density.ts    densityAt, floorAt
src/world/terrain/chunkGeometry.ts  chunk keys, height sampling, carve grids
src/world/terrain/mesher.ts     surface nets mesher
src/world/terrain/chunkStore.ts chunk samples + edits → meshes
src/world/terrain/streaming.ts  which chunks to load and unload
src/world/terrain/protocol.ts   worker messages + handleMessage
src/world/terrain/worker.ts     Web Worker entry
src/world/terrain/terrainClient.ts  talks to the worker, falls back to main thread
src/world/terrain/terrainView.ts    Three.js meshes for chunks
src/player/lander.ts            lander physics and landing evaluation
src/player/astronaut.ts         on-foot physics
src/player/suit.ts              suit oxygen
src/player/camera.ts            chase and over-shoulder camera
src/player/models.ts            lander, astronaut, mothership, pad models
src/inventory/inventory.ts      Inventory
src/mining/digTool.ts           DigTool
src/mining/scanner.ts           Scanner
src/mining/oreView.ts           ore lump, pebble and ghost meshes
src/scenes/docking.ts           escape check and docking timeline
src/scenes/planetScene.ts       scene, lights, sky, fog, stars
src/save/saveData.ts            SaveData, validateSave, planetKey
src/save/saveStore.ts           IndexedDB backend, SaveStore
src/ui/format.ts                Readout, flightReadouts, navAngleDeg
src/ui/hud.ts, src/ui/hud.css   DOM HUD
src/game/effects.ts             sparks, debris, laser, scan pulse, ground marker
src/game/game.ts                Game: wires everything
src/game/controls.ts            pointer lock, drag look, touch buttons
src/game/testApi.ts             window.__deepcore for the smoke test
tests/**/*.test.ts              Vitest unit tests
e2e/smoke.spec.ts               Playwright smoke test
```

---

### Task 1: Project scaffold, seeded random numbers and noise

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html`, `src/style.css`, `src/main.ts` (temporary), `src/core/random.ts`, `src/world/noise.ts`
- Test: `tests/core/random.test.ts`, `tests/world/noise.test.ts`

**Interfaces:**
- Produces: `hash3(x: number, y: number, s: number): number` in [0, 1); `mulberry32(seed: number): () => number`; `randomSeed(): number`; `valueNoise2(x: number, y: number, seed: number): number` in [0, 1]; `fbm2(x: number, y: number, seed: number, octaves?: number): number` in [0, 1].

- [ ] **Step 1: Create the project files**

`package.json`:
```json
{
  "name": "deepcore",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "smoke": "playwright test"
  },
  "dependencies": {
    "three": "^0.171.0"
  },
  "devDependencies": {
    "@playwright/test": "^1.49.1",
    "@types/three": "^0.171.0",
    "typescript": "^5.7.2",
    "vite": "^6.0.3",
    "vitest": "^2.1.8"
  }
}
```

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noEmit": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "types": ["vite/client"]
  },
  "include": ["src", "tests", "e2e", "vite.config.ts", "playwright.config.ts"]
}
```

`vite.config.ts`:
```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  worker: { format: 'es' },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
```

`.gitignore`:
```
node_modules/
dist/
test-results/
playwright-report/
```

`index.html`:
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Deepcore</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@500;700&family=Work+Sans:wght@400;600&display=swap" rel="stylesheet">
</head>
<body>
  <div id="app"><div id="hud"></div></div>
  <script type="module" src="/src/main.ts"></script>
</body>
</html>
```

`src/style.css`:
```css
html, body { margin: 0; height: 100%; background: #05060c; overflow: hidden; }
#app { position: fixed; inset: 0; }
#app canvas { display: block; width: 100%; height: 100%; }
```

`src/main.ts` (temporary, replaced in Task 20):
```ts
import './style.css';
import * as THREE from 'three';

const app = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
app.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07080f);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
const resize = () => {
  renderer.setSize(app.clientWidth, app.clientHeight, false);
  camera.aspect = app.clientWidth / app.clientHeight;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
};
new ResizeObserver(resize).observe(app);
```

- [ ] **Step 2: Install dependencies**

Run: `npm install`
Expected: installs without errors and creates `package-lock.json`.

- [ ] **Step 3: Write the failing tests**

`tests/core/random.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { hash3, mulberry32, randomSeed } from '../../src/core/random';

describe('hash3', () => {
  it('is deterministic and in [0, 1)', () => {
    for (let i = 0; i < 200; i++) {
      const a = hash3(i, i * 7 - 3, 42);
      expect(a).toBe(hash3(i, i * 7 - 3, 42));
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(1);
    }
  });
  it('changes with the seed', () => {
    expect(hash3(1, 2, 3)).not.toBe(hash3(1, 2, 4));
  });
});

describe('mulberry32', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = mulberry32(99), b = mulberry32(99);
    for (let i = 0; i < 50; i++) expect(a()).toBe(b());
  });
  it('gives values in [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('randomSeed', () => {
  it('returns a positive integer', () => {
    const s = randomSeed();
    expect(Number.isInteger(s)).toBe(true);
    expect(s).toBeGreaterThan(0);
  });
});
```

`tests/world/noise.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { fbm2, valueNoise2 } from '../../src/world/noise';

describe('valueNoise2', () => {
  it('is deterministic and in [0, 1]', () => {
    for (let i = 0; i < 100; i++) {
      const v = valueNoise2(i * 0.37, i * -0.21, 5);
      expect(v).toBe(valueNoise2(i * 0.37, i * -0.21, 5));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it('is continuous', () => {
    const a = valueNoise2(3.5, 2.25, 1), b = valueNoise2(3.5001, 2.25, 1);
    expect(Math.abs(a - b)).toBeLessThan(0.01);
  });
});

describe('fbm2', () => {
  it('stays in [0, 1] and depends on the seed', () => {
    let differs = false;
    for (let i = 0; i < 100; i++) {
      const v = fbm2(i * 0.13, i * 0.07, 11);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      if (v !== fbm2(i * 0.13, i * 0.07, 12)) differs = true;
    }
    expect(differs).toBe(true);
  });
});
```

- [ ] **Step 4: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL, cannot resolve `../../src/core/random` and `../../src/world/noise`.

- [ ] **Step 5: Implement**

`src/core/random.ts`:
```ts
/** Integer hash of three numbers to a float in [0, 1). Deterministic. */
export function hash3(x: number, y: number, s: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Small fast seeded generator returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh seed for a new planet. The only place Math.random feeds generation. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 0x7ffffffe) + 1;
}
```

`src/world/noise.ts`:
```ts
import { hash3 } from '../core/random';

const smooth = (t: number) => t * t * (3 - 2 * t);

/** 2D value noise in [0, 1]. */
export function valueNoise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash3(xi, yi, seed), b = hash3(xi + 1, yi, seed);
  const c = hash3(xi, yi + 1, seed), d = hash3(xi + 1, yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

/** Fractal value noise in [0, 1]: each octave doubles frequency and halves amplitude. */
export function fbm2(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0, amp = 0.5, norm = 0, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(x * freq, y * freq, seed + i) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}
```

- [ ] **Step 6: Run the tests and the build**

Run: `npm test` then `npm run build`
Expected: all tests PASS; build succeeds.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold project with seeded random numbers and noise"
```

---

### Task 2: Game data and planet generation

**Files:**
- Create: `src/data/resources.ts`, `src/data/planetTypes.ts`, `src/data/tuning.ts`, `src/world/planet.ts`
- Test: `tests/world/planet.test.ts`

**Interfaces:**
- Consumes: `fbm2`, `hash3` (Task 1).
- Produces:
  - `type Tier = 0 | 1 | 2`; `interface ResourceDef { id; name; tier: Tier; color: number; value: number }`; `RESOURCES: Record<string, ResourceDef>`; `resource(id: string): ResourceDef` (throws on unknown).
  - `type PlanetTypeId = 'moon' | 'storm' | 'asteroid' | 'giant'`; `interface PlanetType` (fields below); `PLANET_TYPES`; `PLANET_TYPE_IDS`.
  - `TUNING` (constant object below).
  - `interface Planet { seed; type: PlanetType; pad: { x; y; z }; rawHeight(x, z): number; height(x, z): number }`; `createPlanet(seed: number, typeId?: PlanetTypeId): Planet`; `slopeDeg(planet: Planet, x: number, z: number): number`.

- [ ] **Step 1: Write the data files** (data only, covered by the planet tests)

`src/data/resources.ts`:
```ts
export type Tier = 0 | 1 | 2;

export interface ResourceDef {
  id: string;
  name: string;
  tier: Tier;
  color: number;
  value: number;
}

const VALUE = [4, 12, 60] as const;
const def = (id: string, name: string, tier: Tier, color: number): ResourceDef => ({ id, name, tier, color, value: VALUE[tier] });

export const RESOURCES: Record<string, ResourceDef> = Object.fromEntries(
  [
    def('iron', 'Iron', 0, 0xc0704a),
    def('silicon', 'Silicon', 1, 0x6fd6ff),
    def('moonglass', 'Moon glass', 2, 0xf4f8ff),
    def('copper', 'Copper', 0, 0xe08a4a),
    def('ionsalt', 'Ion salt', 1, 0xff8af0),
    def('stormpearl', 'Storm pearl', 2, 0xd6c0ff),
    def('nickel', 'Nickel', 0, 0xb8c0b0),
    def('waterice', 'Water ice', 1, 0x9fe8ff),
    def('voidcrystal', 'Void crystal', 2, 0x9a6cff),
    def('carbon', 'Carbon', 0, 0x3a3a3a),
    def('sulfur', 'Sulfur', 1, 0xffe04a),
    def('corediamond', 'Core diamond', 2, 0xffffff),
  ].map((d) => [d.id, d]),
);

export function resource(id: string): ResourceDef {
  const d = RESOURCES[id];
  if (!d) throw new Error(`Unknown resource: ${id}`);
  return d;
}
```

`src/data/planetTypes.ts`:
```ts
export type PlanetTypeId = 'moon' | 'storm' | 'asteroid' | 'giant';

export interface PlanetType {
  id: PlanetTypeId;
  name: string;
  gravity: number;       // m/s²
  wind: number;          // max gust acceleration, m/s²
  amp: number;           // terrain height amplitude, m
  freq: number;          // terrain noise frequency, 1/m
  padRadius: number;     // flattened landing pad radius, m
  sky: number;
  fog: [number, number]; // near, far
  stars: boolean;
  sun: number;
  ambient: number;
  surface: [number, number, number, number]; // low to high
  rock: [number, number];                    // alternating strata below the surface
  resources: [string, string, string];       // common, uncommon, rare
}

export const PLANET_TYPES: Record<PlanetTypeId, PlanetType> = {
  moon: {
    id: 'moon', name: 'Calm moon', gravity: 1.6, wind: 0, amp: 11, freq: 1 / 70, padRadius: 7,
    sky: 0x07080f, fog: [150, 420], stars: true, sun: 0xffffff, ambient: 0x8890a8,
    surface: [0x4f5460, 0x6f7480, 0x8f94a0, 0xb8bcc6], rock: [0x3b3f4a, 0x2c2f38],
    resources: ['iron', 'silicon', 'moonglass'],
  },
  storm: {
    id: 'storm', name: 'Storm world', gravity: 3.8, wind: 2.6, amp: 16, freq: 1 / 60, padRadius: 6,
    sky: 0x3a2550, fog: [50, 190], stars: false, sun: 0xffd6f0, ambient: 0x8a6aa8,
    surface: [0x3a2546, 0x5c3b6e, 0x7a5390, 0xa77fb8], rock: [0x2c1a36, 0x3d2549],
    resources: ['copper', 'ionsalt', 'stormpearl'],
  },
  asteroid: {
    id: 'asteroid', name: 'Asteroid', gravity: 0.6, wind: 0, amp: 26, freq: 1 / 38, padRadius: 4.5,
    sky: 0x000000, fog: [160, 440], stars: true, sun: 0xfff2dd, ambient: 0x6a6258,
    surface: [0x3e352c, 0x5a4d40, 0x7a6a58, 0x9a8a76], rock: [0x2e261f, 0x3d3229],
    resources: ['nickel', 'waterice', 'voidcrystal'],
  },
  giant: {
    id: 'giant', name: 'Heavy giant', gravity: 7, wind: 0.8, amp: 30, freq: 1 / 55, padRadius: 5.5,
    sky: 0xb0562a, fog: [60, 240], stars: false, sun: 0xffe0b0, ambient: 0xa0603a,
    surface: [0x3a1a0a, 0x6a3015, 0x8a4a22, 0xc07a40], rock: [0x2a1206, 0x3d1c0c],
    resources: ['carbon', 'sulfur', 'corediamond'],
  },
};

export const PLANET_TYPE_IDS = Object.keys(PLANET_TYPES) as PlanetTypeId[];
```

`src/data/tuning.ts`:
```ts
export const TUNING = {
  landing: { maxDown: 3.5, maxSide: 2.5, maxTilt: 14, maxSlope: 22 },
  lander: {
    minThrust: 5, thrustPerG: 2.4, fuelBurn: 5, fuelRefillLanded: 5,
    tiltRate: 1.3, maxTilt: 0.75, levelRate: 1.8, turnRate: 1.4, legHeight: 1.64,
  },
  arrival: { height: 46, distance: 60, speed: 4, sink: 1.5 },
  escape: { altitude: 150, minClimb: 3 },
  crashHoldLoss: 0.25,
  astronaut: {
    walk: 4.2, run: 7, jumpHeight: 1.1, minJump: 3.4,
    jetAccelPerG: 1.9, minJetAccel: 4, maxJetUp: 6, jetDrain: 28, jetRecharge: 30,
    headHeight: 1.3, stepDown: 0.5, turnRate: 2.2, boardDistance: 5, mouseSensitivity: 0.0028,
  },
  suit: { o2Seconds: 150 },
  dig: { interval: 0.11, radius: 1.3, reach: 7, maxDepth: 60 },
  ore: {
    unitTime: [0.4, 0.8, 1.5],
    regionSize: 176,
    perRegion: 18,
    depth: [[1.2, 3], [3, 6], [6, 11]],
    units: [[8, 12], [5, 8], [3, 5]],
    pebbles: [5, 3, 2],
  },
  scan: { radius: 60, pulseSeconds: 1.3, revealSeconds: 15, cooldown: 3 },
  inventory: { pack: 20, hold: 60 },
  terrain: { loadRadius: 120, unloadRadius: 160, updateDistance: 6, horizonSize: 1200, horizonStep: 8, horizonSnap: 24, horizonHole: 72 },
  dock: { duration: 7.5 },
  save: { intervalSeconds: 30 },
  ui: { toastCooldown: 2.5 },
} as const;
```

- [ ] **Step 2: Write the failing test**

`tests/world/planet.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createPlanet, slopeDeg } from '../../src/world/planet';
import { PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { RESOURCES } from '../../src/data/resources';

describe('createPlanet', () => {
  it('is deterministic for a seed', () => {
    const a = createPlanet(1234), b = createPlanet(1234);
    expect(a.type.id).toBe(b.type.id);
    expect(a.pad).toEqual(b.pad);
    expect(a.height(17.3, -40.1)).toBe(b.height(17.3, -40.1));
  });
  it('uses the requested type', () => {
    expect(createPlanet(5, 'giant').type.id).toBe('giant');
  });
  it('picks every type for some seed', () => {
    const seen = new Set<string>();
    for (let s = 1; s < 200; s++) seen.add(createPlanet(s).type.id);
    expect([...seen].sort()).toEqual([...PLANET_TYPE_IDS].sort());
  });
  it('flattens the landing pad', () => {
    const p = createPlanet(77, 'asteroid');
    expect(p.height(p.pad.x, p.pad.z)).toBeCloseTo(p.pad.y, 6);
    expect(p.height(p.pad.x + p.type.padRadius * 0.7, p.pad.z)).toBeCloseTo(p.pad.y, 6);
    expect(slopeDeg(p, p.pad.x, p.pad.z)).toBeLessThan(0.01);
  });
  it('places the pad 12 to 26 m from the origin', () => {
    for (let s = 1; s < 50; s++) {
      const d = Math.hypot(createPlanet(s).pad.x, createPlanet(s).pad.z);
      expect(d).toBeGreaterThanOrEqual(12);
      expect(d).toBeLessThanOrEqual(26);
    }
  });
  it('keeps terrain within the amplitude', () => {
    const p = createPlanet(9, 'moon');
    for (let i = 0; i < 200; i++) expect(Math.abs(p.rawHeight(i * 13, i * -7))).toBeLessThanOrEqual(p.type.amp);
  });
  it('only references known resources', () => {
    for (const id of PLANET_TYPE_IDS) for (const r of createPlanet(1, id).type.resources) expect(RESOURCES[r]).toBeDefined();
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run tests/world/planet.test.ts`
Expected: FAIL, cannot resolve `../../src/world/planet`.

- [ ] **Step 4: Implement**

`src/world/planet.ts`:
```ts
import { hash3 } from '../core/random';
import { fbm2 } from './noise';
import { PLANET_TYPES, PLANET_TYPE_IDS, type PlanetType, type PlanetTypeId } from '../data/planetTypes';

export interface Planet {
  seed: number;
  type: PlanetType;
  pad: { x: number; y: number; z: number };
  /** Terrain height without the pad flattening. */
  rawHeight(x: number, z: number): number;
  /** Terrain height with the pad flattened. This is the surface everything uses. */
  height(x: number, z: number): number;
}

const PAD_BLEND = 14;
const smooth = (t: number) => t * t * (3 - 2 * t);

export function createPlanet(seed: number, typeId?: PlanetTypeId): Planet {
  const id = typeId ?? PLANET_TYPE_IDS[Math.floor(hash3(seed, 0, 7) * PLANET_TYPE_IDS.length)];
  const type = PLANET_TYPES[id];
  const rawHeight = (x: number, z: number) => (fbm2(x * type.freq, z * type.freq, seed) - 0.5) * 2 * type.amp;
  const angle = hash3(seed, 1, 9) * Math.PI * 2;
  const dist = 12 + hash3(seed, 2, 9) * 14;
  const pad = { x: Math.cos(angle) * dist, y: 0, z: Math.sin(angle) * dist };
  pad.y = rawHeight(pad.x, pad.z);
  const height = (x: number, z: number) => {
    const h = rawHeight(x, z);
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d >= type.padRadius + PAD_BLEND) return h;
    const t = d <= type.padRadius ? 0 : smooth((d - type.padRadius) / PAD_BLEND);
    return pad.y + (h - pad.y) * t;
  };
  return { seed, type, pad, rawHeight, height };
}

/** Ground slope in degrees at (x, z), from central differences 1 m apart. */
export function slopeDeg(p: Planet, x: number, z: number): number {
  const gx = (p.height(x + 1, z) - p.height(x - 1, z)) / 2;
  const gz = (p.height(x, z + 1) - p.height(x, z - 1)) / 2;
  return (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI;
}
```

- [ ] **Step 5: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add planet types, resources, tuning and planet generation"
```

---

### Task 3: Terrain edits and the density field

**Files:**
- Create: `src/world/terrain/edits.ts`, `src/world/terrain/density.ts`
- Test: `tests/world/terrain/density.test.ts`

**Interfaces:**
- Consumes: `Planet` (Task 2).
- Produces:
  - `interface Carve { x: number; y: number; z: number; r: number }`
  - `class EditStore { add(c: Carve): void; near(x: number, z: number): Carve[] | undefined; hasNear(x: number, z: number, r: number): boolean; all(): Carve[]; size: number; static from(list: Carve[]): EditStore }`. `all()` returns the internal array (the same reference every time), so the save system can hold it.
  - `densityAt(planet, edits, x, y, z): number` (positive means solid).
  - `floorAt(planet, edits, x, z, fromY): number` (first solid surface at or below `fromY`; equals `planet.height` where nothing is carved).

- [ ] **Step 1: Write the failing test**

`tests/world/terrain/density.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createPlanet } from '../../../src/world/planet';
import { EditStore } from '../../../src/world/terrain/edits';
import { densityAt, floorAt } from '../../../src/world/terrain/density';

const planet = createPlanet(42, 'moon');

describe('EditStore', () => {
  it('finds edits near a point, including across cell borders', () => {
    const e = new EditStore();
    e.add({ x: 5.9, y: 0, z: 5.9, r: 1.3 });
    expect(e.near(5.9, 5.9)?.length).toBe(1);
    expect(e.near(6.5, 6.5)?.length).toBe(1);
    expect(e.near(30, 30)).toBeUndefined();
    expect(e.hasNear(8, 5.9, 1)).toBe(true);
    expect(e.hasNear(20, 20, 1)).toBe(false);
  });
  it('keeps the same array for all()', () => {
    const e = EditStore.from([{ x: 1, y: 2, z: 3, r: 1 }]);
    const list = e.all();
    e.add({ x: 4, y: 5, z: 6, r: 1 });
    expect(list.length).toBe(2);
    expect(e.size).toBe(2);
  });
});

describe('densityAt and floorAt', () => {
  it('matches the surface when nothing is carved', () => {
    const e = new EditStore();
    const h = planet.height(10, 20);
    expect(densityAt(planet, e, 10, h - 1, 20)).toBeCloseTo(1, 6);
    expect(densityAt(planet, e, 10, h + 1, 20)).toBeCloseTo(-1, 6);
    expect(floorAt(planet, e, 10, 20, h + 50)).toBe(h);
  });
  it('is negative inside a carved sphere', () => {
    const e = new EditStore();
    const h = planet.height(0, 0);
    e.add({ x: 0, y: h - 3, z: 0, r: 2 });
    expect(densityAt(planet, e, 0, h - 3, 0)).toBeLessThan(0);
    expect(densityAt(planet, e, 0, h - 6, 0)).toBeGreaterThan(0);
  });
  it('finds the bottom of a pit dug from the surface', () => {
    const e = new EditStore();
    const h = planet.height(0, 0);
    e.add({ x: 0, y: h, z: 0, r: 1.3 });
    expect(floorAt(planet, e, 0, 0, h + 5)).toBeCloseTo(h - 1.3, 1);
  });
  it('finds a tunnel floor below an overhang', () => {
    const e = new EditStore();
    const h = planet.height(0, 0);
    e.add({ x: 0, y: h - 5, z: 0, r: 2 });
    expect(floorAt(planet, e, 0, 0, h - 4)).toBeCloseTo(h - 7, 1);
    expect(floorAt(planet, e, 0, 0, h + 10)).toBe(h);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/world/terrain/density.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement**

`src/world/terrain/edits.ts`:
```ts
export interface Carve {
  x: number;
  y: number;
  z: number;
  r: number;
}

const CELL = 6;
const cellKey = (i: number, k: number) => `${i},${k}`;

/** All carving edits for one planet, indexed by 6 m horizontal cells for fast point queries. */
export class EditStore {
  private cells = new Map<string, Carve[]>();
  private list: Carve[] = [];

  static from(list: Carve[]): EditStore {
    const s = new EditStore();
    for (const c of list) s.add(c);
    return s;
  }

  add(c: Carve): void {
    this.list.push(c);
    for (let i = Math.floor((c.x - c.r) / CELL); i <= Math.floor((c.x + c.r) / CELL); i++) {
      for (let k = Math.floor((c.z - c.r) / CELL); k <= Math.floor((c.z + c.r) / CELL); k++) {
        const key = cellKey(i, k);
        let cell = this.cells.get(key);
        if (!cell) this.cells.set(key, (cell = []));
        cell.push(c);
      }
    }
  }

  near(x: number, z: number): Carve[] | undefined {
    return this.cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
  }

  hasNear(x: number, z: number, r: number): boolean {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (let k = Math.floor((z - r) / CELL); k <= Math.floor((z + r) / CELL); k++) {
        const cell = this.cells.get(cellKey(i, k));
        if (cell) for (const c of cell) if (Math.hypot(c.x - x, c.z - z) < r + c.r) return true;
      }
    }
    return false;
  }

  all(): Carve[] {
    return this.list;
  }

  get size(): number {
    return this.list.length;
  }
}
```

`src/world/terrain/density.ts`:
```ts
import type { Planet } from '../planet';
import type { EditStore } from './edits';

/** Signed density: positive inside rock, negative in air or carved space. */
export function densityAt(planet: Planet, edits: EditStore, x: number, y: number, z: number): number {
  let v = planet.height(x, z) - y;
  const near = edits.near(x, z);
  if (near) {
    for (const e of near) {
      const d = Math.hypot(x - e.x, y - e.y, z - e.z) - e.r;
      if (d < v) v = d;
    }
  }
  return v;
}

/** Height of the first solid ground at or below fromY. */
export function floorAt(planet: Planet, edits: EditStore, x: number, z: number, fromY: number): number {
  const h = planet.height(x, z);
  if (!edits.near(x, z)) return h;
  let y = Math.min(fromY, h);
  for (let step = 0; step < 240; step++) {
    if (densityAt(planet, edits, x, y, z) > 0) {
      let lo = y, hi = y + 0.25;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2;
        if (densityAt(planet, edits, x, mid, z) > 0) lo = mid;
        else hi = mid;
      }
      return lo;
    }
    y -= 0.25;
  }
  return y;
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add terrain edits and density field"
```

---

### Task 4: Chunk geometry and the surface nets mesher

**Files:**
- Create: `src/world/terrain/constants.ts`, `src/world/terrain/chunkGeometry.ts`, `src/world/terrain/mesher.ts`
- Test: `tests/world/terrain/mesher.test.ts`

**Interfaces:**
- Consumes: `Planet`, `Carve`, `hash3`.
- Produces:
  - constants `N = 16`, `CELL = 1.5`, `CHUNK = 24`, `NP = 18`; `sampleIndex(i, j, k)`; `columnIndex(i, k)` (indices run from -1 to N).
  - `interface ChunkKey { cx; cy; cz }`; `chunkKey(cx, cy, cz): string`; `parseChunkKey(key): ChunkKey`; `sampleHeights(planet, cx, cz): Float32Array`; `newCarveGrid(): Float32Array`; `applyCarve(grid, cx, cy, cz, c: Carve): boolean`; `chunksTouched(c: Carve): ChunkKey[]`.
  - `interface ChunkSamples { cx; cy; cz; heights: Float32Array; carve: Float32Array | null }`; `interface MeshPalette { surface: readonly number[]; rock: readonly number[]; amp: number; pad: { x; z; r }; seed: number }`; `interface ChunkMesh { key: string; positions: Float32Array; colors: Float32Array }`; `meshChunk(s: ChunkSamples, pal: MeshPalette): ChunkMesh`.

- [ ] **Step 1: Write the failing test**

`tests/world/terrain/mesher.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { CELL, CHUNK, NP, N, columnIndex } from '../../../src/world/terrain/constants';
import { applyCarve, chunkKey, chunksTouched, newCarveGrid, parseChunkKey } from '../../../src/world/terrain/chunkGeometry';
import { meshChunk, type ChunkSamples, type MeshPalette } from '../../../src/world/terrain/mesher';
import type { Carve } from '../../../src/world/terrain/edits';

const pal: MeshPalette = { surface: [0x101010, 0x202020, 0x303030, 0x404040], rock: [0x505050, 0x606060], amp: 10, pad: { x: 1e6, z: 1e6, r: 1 }, seed: 1 };

function samples(cx: number, cy: number, cz: number, height: number, carves: Carve[] = []): ChunkSamples {
  const heights = new Float32Array(NP * NP);
  for (let k = -1; k <= N; k++) for (let i = -1; i <= N; i++) heights[columnIndex(i, k)] = height;
  let carve: Float32Array | null = null;
  if (carves.length) {
    carve = newCarveGrid();
    for (const c of carves) applyCarve(carve, cx, cy, cz, c);
  }
  return { cx, cy, cz, heights, carve };
}

const vkey = (p: Float32Array, i: number) => `${p[i].toFixed(4)},${p[i + 1].toFixed(4)},${p[i + 2].toFixed(4)}`;

describe('chunk keys', () => {
  it('round-trips', () => {
    expect(parseChunkKey(chunkKey(-3, 0, 7))).toEqual({ cx: -3, cy: 0, cz: 7 });
  });
  it('lists every chunk a carve can affect', () => {
    const keys = chunksTouched({ x: 23.9, y: 0.1, z: 12, r: 1.3 }).map((k) => chunkKey(k.cx, k.cy, k.cz));
    expect(keys).toContain('0,0,0');
    expect(keys).toContain('1,0,0');
    expect(keys).toContain('0,-1,0');
  });
});

describe('meshChunk', () => {
  it('makes nothing for an all-air or all-rock chunk', () => {
    expect(meshChunk(samples(0, 0, 0, -50), pal).positions.length).toBe(0);
    expect(meshChunk(samples(0, 0, 0, 500), pal).positions.length).toBe(0);
  });

  it('makes a surface for flat ground crossing the chunk', () => {
    const m = meshChunk(samples(0, 0, 0, 10.3), pal);
    expect(m.positions.length).toBeGreaterThan(0);
    expect(m.positions.length % 9).toBe(0);
    expect(m.colors.length).toBe(m.positions.length);
    for (let i = 1; i < m.positions.length; i += 3) expect(m.positions[i]).toBeCloseTo(10.3, 4);
  });

  it('makes a closed cavity mesh with normals facing into the cavity', () => {
    const c = { x: 12, y: 12, z: 12, r: 5 };
    const m = meshChunk(samples(0, 0, 0, 500, [c]), pal);
    const p = m.positions;
    expect(p.length).toBeGreaterThan(0);
    const edges = new Map<string, number>();
    for (let t = 0; t < p.length; t += 9) {
      const v = [vkey(p, t), vkey(p, t + 3), vkey(p, t + 6)];
      for (let e = 0; e < 3; e++) {
        const a = v[e], b = v[(e + 1) % 3];
        const k = a < b ? `${a}|${b}` : `${b}|${a}`;
        edges.set(k, (edges.get(k) ?? 0) + 1);
      }
      const ax = p[t], ay = p[t + 1], az = p[t + 2];
      const ux = p[t + 3] - ax, uy = p[t + 4] - ay, uz = p[t + 5] - az;
      const wx = p[t + 6] - ax, wy = p[t + 7] - ay, wz = p[t + 8] - az;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const cxm = (ax + p[t + 3] + p[t + 6]) / 3, cym = (ay + p[t + 4] + p[t + 7]) / 3, czm = (az + p[t + 5] + p[t + 8]) / 3;
      expect(nx * (c.x - cxm) + ny * (c.y - cym) + nz * (c.z - czm)).toBeGreaterThan(0);
    }
    for (const n of edges.values()) expect(n % 2).toBe(0);
  });

  it('joins neighbouring chunks without gaps', () => {
    const a = meshChunk(samples(0, 0, 0, 10.3), pal);
    const b = meshChunk(samples(1, 0, 0, 10.3), pal);
    const inA = new Set<string>();
    for (let i = 0; i < a.positions.length; i += 3) inA.add(vkey(a.positions, i));
    let shared = 0;
    for (let i = 0; i < b.positions.length; i += 3) {
      if (b.positions[i] < CHUNK) {
        expect(inA.has(vkey(b.positions, i))).toBe(true);
        shared++;
      }
    }
    expect(shared).toBeGreaterThan(0);
  });

  it('colours carved walls with rock colours', () => {
    // Surface colours top out at 0x40 (0.28 after jitter); rock colours 0x50/0x60 start at 0.276 and reach 0.42.
    const m = meshChunk(samples(0, 0, 0, 20, [{ x: 12, y: 12, z: 12, r: 4 }]), pal);
    expect(m.colors.length).toBeGreaterThan(0);
    expect(Array.from(m.colors).some((v) => v > 0.29)).toBe(true);
  });

  it('uses a cell size of 1.5 m', () => {
    expect(CELL * N).toBe(CHUNK);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/world/terrain/mesher.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement**

`src/world/terrain/constants.ts`:
```ts
/** Cells per chunk edge. */
export const N = 16;
/** Cell size in metres. */
export const CELL = 1.5;
/** Chunk edge length in metres. */
export const CHUNK = N * CELL;
/** Samples per axis, including one margin sample on each side (indices -1..N). */
export const NP = N + 2;

export const sampleIndex = (i: number, j: number, k: number) => i + 1 + (j + 1) * NP + (k + 1) * NP * NP;
export const columnIndex = (i: number, k: number) => i + 1 + (k + 1) * NP;
```

`src/world/terrain/chunkGeometry.ts`:
```ts
import type { Planet } from '../planet';
import type { Carve } from './edits';
import { CELL, CHUNK, N, NP, columnIndex, sampleIndex } from './constants';

export interface ChunkKey {
  cx: number;
  cy: number;
  cz: number;
}

export const chunkKey = (cx: number, cy: number, cz: number) => `${cx},${cy},${cz}`;

export function parseChunkKey(key: string): ChunkKey {
  const [cx, cy, cz] = key.split(',').map(Number);
  return { cx, cy, cz };
}

/** Surface heights for every sample column of a chunk column, margins included. */
export function sampleHeights(planet: Planet, cx: number, cz: number): Float32Array {
  const h = new Float32Array(NP * NP);
  const ox = cx * CHUNK, oz = cz * CHUNK;
  for (let k = -1; k <= N; k++) for (let i = -1; i <= N; i++) h[columnIndex(i, k)] = planet.height(ox + i * CELL, oz + k * CELL);
  return h;
}

/** A carve grid starts far from every edit. */
export const newCarveGrid = () => new Float32Array(NP * NP * NP).fill(1e9);

/** Writes a carve sphere into a chunk's carve grid. Returns true if any sample changed. */
export function applyCarve(grid: Float32Array, cx: number, cy: number, cz: number, c: Carve): boolean {
  const ox = cx * CHUNK, oy = cy * CHUNK, oz = cz * CHUNK;
  const lo = (v: number) => Math.max(-1, Math.ceil(v));
  const hi = (v: number) => Math.min(N, Math.floor(v));
  let touched = false;
  for (let k = lo((c.z - c.r - oz) / CELL); k <= hi((c.z + c.r - oz) / CELL); k++) {
    for (let j = lo((c.y - c.r - oy) / CELL); j <= hi((c.y + c.r - oy) / CELL); j++) {
      for (let i = lo((c.x - c.r - ox) / CELL); i <= hi((c.x + c.r - ox) / CELL); i++) {
        const d = Math.hypot(ox + i * CELL - c.x, oy + j * CELL - c.y, oz + k * CELL - c.z) - c.r;
        const n = sampleIndex(i, j, k);
        if (d < grid[n]) {
          grid[n] = d;
          touched = true;
        }
      }
    }
  }
  return touched;
}

/** Every chunk whose samples (margins included) a carve can reach. */
export function chunksTouched(c: Carve): ChunkKey[] {
  const m = c.r + CELL;
  const out: ChunkKey[] = [];
  for (let cx = Math.floor((c.x - m) / CHUNK); cx <= Math.floor((c.x + m) / CHUNK); cx++) {
    for (let cy = Math.floor((c.y - m) / CHUNK); cy <= Math.floor((c.y + m) / CHUNK); cy++) {
      for (let cz = Math.floor((c.z - m) / CHUNK); cz <= Math.floor((c.z + m) / CHUNK); cz++) out.push({ cx, cy, cz });
    }
  }
  return out;
}
```

`src/world/terrain/mesher.ts`:
```ts
import { hash3 } from '../../core/random';
import { CELL, CHUNK, N, NP, columnIndex, sampleIndex } from './constants';
import { chunkKey } from './chunkGeometry';

export interface ChunkSamples {
  cx: number;
  cy: number;
  cz: number;
  heights: Float32Array;
  carve: Float32Array | null;
}

export interface MeshPalette {
  surface: readonly number[];
  rock: readonly number[];
  amp: number;
  pad: { x: number; z: number; r: number };
  seed: number;
}

export interface ChunkMesh {
  key: string;
  positions: Float32Array;
  colors: Float32Array;
}

const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
const EDGES: [number, number][] = [];
for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGES.push([a, a | b]);
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const;
const NC = N + 1;
const cellIndex = (i: number, j: number, k: number) => i + 1 + (j + 1) * NC + (k + 1) * NC * NC;
const PAD_COLOR = 0x30343c;

/** Bilinear surface height from the chunk's sampled height columns. */
function gridHeight(s: ChunkSamples, x: number, z: number): number {
  const fx = (x - s.cx * CHUNK) / CELL, fz = (z - s.cz * CHUNK) / CELL;
  const i = Math.max(-1, Math.min(N - 1, Math.floor(fx))), k = Math.max(-1, Math.min(N - 1, Math.floor(fz)));
  const tx = Math.max(0, Math.min(1, fx - i)), tz = Math.max(0, Math.min(1, fz - k));
  const h00 = s.heights[columnIndex(i, k)], h10 = s.heights[columnIndex(i + 1, k)];
  const h01 = s.heights[columnIndex(i, k + 1)], h11 = s.heights[columnIndex(i + 1, k + 1)];
  return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
}

function colorFor(s: ChunkSamples, pal: MeshPalette, x: number, y: number, z: number, out: number[]): void {
  const depth = gridHeight(s, x, z) - y;
  let hex: number;
  if (depth < 1.1) {
    const t = (y / pal.amp + 1) / 2;
    hex = pal.surface[Math.max(0, Math.min(3, Math.floor(t * 4)))];
    if (depth < 0.5 && Math.hypot(x - pal.pad.x, z - pal.pad.z) < pal.pad.r) hex = PAD_COLOR;
  } else {
    hex = pal.rock[Math.floor(depth / 2.5) % 2];
  }
  const jitter = 0.88 + hash3(Math.floor(x * 2), Math.floor(z * 2) + Math.floor(y * 2) * 7919, pal.seed) * 0.24;
  out.push(((hex >> 16) & 255) / 255 * jitter, ((hex >> 8) & 255) / 255 * jitter, (hex & 255) / 255 * jitter);
}

/**
 * Naive surface nets. One vertex per surface-crossing cell, one quad per surface-crossing edge.
 * The chunk owns edges whose start point is in [0, N) on every axis, so neighbours never overlap or leave gaps.
 */
export function meshChunk(s: ChunkSamples, pal: MeshPalette): ChunkMesh {
  const ox = s.cx * CHUNK, oy = s.cy * CHUNK, oz = s.cz * CHUNK;
  const D = new Float32Array(NP * NP * NP);
  for (let k = -1; k <= N; k++) {
    for (let j = -1; j <= N; j++) {
      const y = oy + j * CELL;
      for (let i = -1; i <= N; i++) {
        const n = sampleIndex(i, j, k);
        let v = s.heights[columnIndex(i, k)] - y;
        if (s.carve && s.carve[n] < v) v = s.carve[n];
        D[n] = v;
      }
    }
  }

  const cells = new Int32Array(NC * NC * NC).fill(-1);
  const verts: number[] = [];
  const cv = new Float64Array(8);
  for (let k = -1; k < N; k++) {
    for (let j = -1; j < N; j++) {
      for (let i = -1; i < N; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const o = CORNERS[c];
          cv[c] = D[sampleIndex(i + o[0], j + o[1], k + o[2])];
          if (cv[c] > 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [a, b] of EDGES) {
          if (cv[a] > 0 === cv[b] > 0) continue;
          const t = cv[a] / (cv[a] - cv[b]);
          const A = CORNERS[a], B = CORNERS[b];
          sx += A[0] + (B[0] - A[0]) * t;
          sy += A[1] + (B[1] - A[1]) * t;
          sz += A[2] + (B[2] - A[2]) * t;
          n++;
        }
        cells[cellIndex(i, j, k)] = verts.length / 3;
        verts.push(ox + (i + sx / n) * CELL, oy + (j + sy / n) * CELL, oz + (k + sz / n) * CELL);
      }
    }
  }

  const pos: number[] = [];
  const col: number[] = [];
  const tri = (a: number, b: number, c: number) => {
    for (const v of [a, b, c]) pos.push(verts[v * 3], verts[v * 3 + 1], verts[v * 3 + 2]);
    const x = (verts[a * 3] + verts[b * 3] + verts[c * 3]) / 3;
    const y = (verts[a * 3 + 1] + verts[b * 3 + 1] + verts[c * 3 + 1]) / 3;
    const z = (verts[a * 3 + 2] + verts[b * 3 + 2] + verts[c * 3 + 2]) / 3;
    const rgb: number[] = [];
    colorFor(s, pal, x, y, z, rgb);
    for (let r = 0; r < 3; r++) col.push(rgb[0], rgb[1], rgb[2]);
  };

  for (let k = 0; k < N; k++) {
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const s0 = D[sampleIndex(i, j, k)] > 0;
        for (let a = 0; a < 3; a++) {
          const e = AXES[a];
          const s1 = D[sampleIndex(i + e[0], j + e[1], k + e[2])] > 0;
          if (s0 === s1) continue;
          const u = AXES[(a + 1) % 3], v = AXES[(a + 2) % 3];
          const c00 = cells[cellIndex(i - u[0] - v[0], j - u[1] - v[1], k - u[2] - v[2])];
          const c10 = cells[cellIndex(i - v[0], j - v[1], k - v[2])];
          const c11 = cells[cellIndex(i, j, k)];
          const c01 = cells[cellIndex(i - u[0], j - u[1], k - u[2])];
          if (c00 < 0 || c10 < 0 || c11 < 0 || c01 < 0) continue;
          // Solid at the edge start means the outward normal points along +axis: counter-clockwise order.
          if (s0) {
            tri(c00, c10, c11);
            tri(c00, c11, c01);
          } else {
            tri(c00, c01, c11);
            tri(c00, c11, c10);
          }
        }
      }
    }
  }

  return { key: chunkKey(s.cx, s.cy, s.cz), positions: new Float32Array(pos), colors: new Float32Array(col) };
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS. If the cavity test reports an odd edge count, print the offending edge and check the `cells` lookups against the `c00/c10/c11/c01` formula before changing anything else.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add chunk geometry helpers and surface nets mesher"
```

---

### Task 5: Chunk store and streaming

**Files:**
- Create: `src/world/terrain/chunkStore.ts`, `src/world/terrain/streaming.ts`
- Test: `tests/world/terrain/chunkStore.test.ts`, `tests/world/terrain/streaming.test.ts`

**Interfaces:**
- Consumes: Task 4 exports, `Planet`, `Carve`.
- Produces:
  - `paletteFor(planet: Planet): MeshPalette`
  - `class ChunkStore { constructor(planet: Planet); addEdits(list: Carve[]): void; load(keys: ChunkKey[]): ChunkMesh[]; unload(keys: string[]): void; carve(c: Carve): ChunkMesh[]; isLoaded(key: string): boolean; loadedCount: number }`
  - `columnRange(planet, cx, cz): [number, number]`; `wantedChunks(planet, px, pz, radius, edited: Set<string>): ChunkKey[]`; `keysToUnload(keys: Iterable<string>, px, pz, radius): string[]`

- [ ] **Step 1: Write the failing tests**

`tests/world/terrain/streaming.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createPlanet } from '../../../src/world/planet';
import { CHUNK } from '../../../src/world/terrain/constants';
import { chunkKey } from '../../../src/world/terrain/chunkGeometry';
import { columnRange, keysToUnload, wantedChunks } from '../../../src/world/terrain/streaming';

const planet = createPlanet(3, 'moon');

describe('streaming', () => {
  it('covers the surface under the player', () => {
    const keys = wantedChunks(planet, 0, 0, 120, new Set()).map((k) => chunkKey(k.cx, k.cy, k.cz));
    const cy = Math.floor(planet.height(0, 0) / CHUNK);
    expect(keys).toContain(chunkKey(0, cy, 0));
  });
  it('stays within the radius', () => {
    for (const k of wantedChunks(planet, 0, 0, 120, new Set())) {
      expect(Math.hypot((k.cx + 0.5) * CHUNK, (k.cz + 0.5) * CHUNK)).toBeLessThanOrEqual(120);
    }
  });
  it('includes deep chunks that have edits', () => {
    const deep = chunkKey(0, -5, 0);
    const keys = wantedChunks(planet, 0, 0, 120, new Set([deep])).map((k) => chunkKey(k.cx, k.cy, k.cz));
    expect(keys).toContain(deep);
  });
  it('gives a column range with margin around the surface', () => {
    const [lo, hi] = columnRange(planet, 0, 0);
    expect(lo).toBeLessThanOrEqual(hi);
    expect(lo * CHUNK).toBeLessThan(planet.height(0, 0));
    expect((hi + 1) * CHUNK).toBeGreaterThan(planet.height(0, 0));
  });
  it('unloads far columns only', () => {
    const out = keysToUnload(['0,0,0', '20,0,0'], 0, 0, 160);
    expect(out).toEqual(['20,0,0']);
  });
});
```

`tests/world/terrain/chunkStore.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createPlanet } from '../../../src/world/planet';
import { CHUNK } from '../../../src/world/terrain/constants';
import { ChunkStore } from '../../../src/world/terrain/chunkStore';

const planet = createPlanet(8, 'moon');
const surfaceKey = () => ({ cx: 0, cy: Math.floor(planet.height(12, 12) / CHUNK), cz: 0 });

describe('ChunkStore', () => {
  it('meshes loaded chunks once', () => {
    const s = new ChunkStore(planet);
    const k = surfaceKey();
    expect(s.load([k]).length).toBe(1);
    expect(s.load([k]).length).toBe(0);
    expect(s.loadedCount).toBe(1);
  });
  it('re-meshes after a carve', () => {
    const s = new ChunkStore(planet);
    const k = surfaceKey();
    const before = s.load([k])[0];
    const h = planet.height(12, 12);
    const after = s.carve({ x: 12, y: h, z: 12, r: 3 });
    const same = after.find((m) => m.key === before.key)!;
    expect(same).toBeDefined();
    expect(same.positions.length).not.toBe(before.positions.length);
  });
  it('creates deep chunks reached by a carve', () => {
    const s = new ChunkStore(planet);
    const h = planet.height(12, 12);
    const out = s.carve({ x: 12, y: h - 40, z: 12, r: 2 });
    expect(out.some((m) => m.positions.length > 0)).toBe(true);
  });
  it('replays edits when a chunk is loaded again', () => {
    const s = new ChunkStore(planet);
    const k = surfaceKey();
    s.load([k]);
    const h = planet.height(12, 12);
    const carved = s.carve({ x: 12, y: h, z: 12, r: 3 }).find((m) => m.key === `${k.cx},${k.cy},${k.cz}`)!;
    s.unload([`${k.cx},${k.cy},${k.cz}`]);
    const again = s.load([k])[0];
    expect(Array.from(again.positions)).toEqual(Array.from(carved.positions));
  });
  it('applies saved edits before the first load', () => {
    const h = planet.height(12, 12);
    const fresh = new ChunkStore(planet).load([surfaceKey()])[0];
    const s = new ChunkStore(planet);
    s.addEdits([{ x: 12, y: h, z: 12, r: 3 }]);
    expect(s.load([surfaceKey()])[0].positions.length).not.toBe(fresh.positions.length);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/world/terrain`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement**

`src/world/terrain/chunkStore.ts`:
```ts
import type { Planet } from '../planet';
import type { Carve } from './edits';
import { applyCarve, chunkKey, chunksTouched, newCarveGrid, sampleHeights, type ChunkKey } from './chunkGeometry';
import { meshChunk, type ChunkMesh, type ChunkSamples, type MeshPalette } from './mesher';

export function paletteFor(planet: Planet): MeshPalette {
  const t = planet.type;
  return { surface: t.surface, rock: t.rock, amp: t.amp, pad: { x: planet.pad.x, z: planet.pad.z, r: t.padRadius }, seed: planet.seed };
}

/** Owns chunk samples and edits for one planet and turns them into meshes. Runs in the worker or the main thread. */
export class ChunkStore {
  private chunks = new Map<string, ChunkSamples>();
  private editsByChunk = new Map<string, Carve[]>();
  private palette: MeshPalette;

  constructor(private planet: Planet) {
    this.palette = paletteFor(planet);
  }

  /** Records edits (for example from a save) without meshing anything. */
  addEdits(list: Carve[]): void {
    for (const c of list) this.record(c);
  }

  load(keys: ChunkKey[]): ChunkMesh[] {
    const out: ChunkMesh[] = [];
    for (const k of keys) {
      if (this.chunks.has(chunkKey(k.cx, k.cy, k.cz))) continue;
      out.push(meshChunk(this.create(k), this.palette));
    }
    return out;
  }

  unload(keys: string[]): void {
    for (const k of keys) this.chunks.delete(k);
  }

  carve(c: Carve): ChunkMesh[] {
    const out: ChunkMesh[] = [];
    for (const k of this.record(c)) {
      const key = chunkKey(k.cx, k.cy, k.cz);
      const existing = this.chunks.get(key);
      if (!existing) {
        out.push(meshChunk(this.create(k), this.palette));
        continue;
      }
      existing.carve ??= newCarveGrid();
      if (applyCarve(existing.carve, k.cx, k.cy, k.cz, c)) out.push(meshChunk(existing, this.palette));
    }
    return out;
  }

  isLoaded(key: string): boolean {
    return this.chunks.has(key);
  }

  get loadedCount(): number {
    return this.chunks.size;
  }

  private record(c: Carve): ChunkKey[] {
    const keys = chunksTouched(c);
    for (const k of keys) {
      const key = chunkKey(k.cx, k.cy, k.cz);
      let list = this.editsByChunk.get(key);
      if (!list) this.editsByChunk.set(key, (list = []));
      list.push(c);
    }
    return keys;
  }

  private create(k: ChunkKey): ChunkSamples {
    const key = chunkKey(k.cx, k.cy, k.cz);
    const s: ChunkSamples = { cx: k.cx, cy: k.cy, cz: k.cz, heights: sampleHeights(this.planet, k.cx, k.cz), carve: null };
    const edits = this.editsByChunk.get(key);
    if (edits?.length) {
      s.carve = newCarveGrid();
      for (const c of edits) applyCarve(s.carve, k.cx, k.cy, k.cz, c);
    }
    this.chunks.set(key, s);
    return s;
  }
}
```

`src/world/terrain/streaming.ts`:
```ts
import type { Planet } from '../planet';
import { CHUNK } from './constants';
import { parseChunkKey, type ChunkKey } from './chunkGeometry';

const MARGIN = 8;

/** Vertical chunk range that can contain this column's surface, with an 8 m margin. */
export function columnRange(planet: Planet, cx: number, cz: number): [number, number] {
  let mn = Infinity, mx = -Infinity;
  for (let a = 0; a <= 4; a++) {
    for (let b = 0; b <= 4; b++) {
      const h = planet.height(cx * CHUNK + (a * CHUNK) / 4, cz * CHUNK + (b * CHUNK) / 4);
      if (h < mn) mn = h;
      if (h > mx) mx = h;
    }
  }
  return [Math.floor((mn - MARGIN) / CHUNK), Math.floor((mx + MARGIN) / CHUNK)];
}

/** Chunks that should be loaded around (px, pz): surface chunks plus any edited chunks in range. */
export function wantedChunks(planet: Planet, px: number, pz: number, radius: number, edited: Set<string>): ChunkKey[] {
  const editedByColumn = new Map<string, number[]>();
  for (const key of edited) {
    const k = parseChunkKey(key);
    const col = `${k.cx},${k.cz}`;
    let list = editedByColumn.get(col);
    if (!list) editedByColumn.set(col, (list = []));
    list.push(k.cy);
  }
  const out: ChunkKey[] = [];
  const r = Math.ceil(radius / CHUNK);
  const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
  for (let cx = pcx - r; cx <= pcx + r; cx++) {
    for (let cz = pcz - r; cz <= pcz + r; cz++) {
      if (Math.hypot((cx + 0.5) * CHUNK - px, (cz + 0.5) * CHUNK - pz) > radius) continue;
      const [lo, hi] = columnRange(planet, cx, cz);
      const cys = new Set<number>();
      for (let cy = lo; cy <= hi; cy++) cys.add(cy);
      for (const cy of editedByColumn.get(`${cx},${cz}`) ?? []) cys.add(cy);
      for (const cy of cys) out.push({ cx, cy, cz });
    }
  }
  return out;
}

/** Loaded chunk keys whose column centre is farther than radius from (px, pz). */
export function keysToUnload(keys: Iterable<string>, px: number, pz: number, radius: number): string[] {
  const out: string[] = [];
  for (const key of keys) {
    const k = parseChunkKey(key);
    if (Math.hypot((k.cx + 0.5) * CHUNK - px, (k.cz + 0.5) * CHUNK - pz) > radius) out.push(key);
  }
  return out;
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add chunk store and terrain streaming"
```

---

### Task 6: Terrain worker, client and view

**Files:**
- Create: `src/world/terrain/protocol.ts`, `src/world/terrain/worker.ts`, `src/world/terrain/terrainClient.ts`, `src/world/terrain/terrainView.ts`
- Test: `tests/world/terrain/protocol.test.ts`

**Interfaces:**
- Consumes: `ChunkStore`, `wantedChunks`, `keysToUnload`, `chunksTouched`, `chunkKey`, `createPlanet`, `PlanetTypeId`, `TUNING`.
- Produces:
  - `type ToWorker`; `type FromWorker`; `interface WorkerState { store: ChunkStore | null }`; `handleMessage(state: WorkerState, msg: ToWorker): FromWorker | null`.
  - `class TerrainClient { constructor(planet: Planet, edits: Carve[], onMeshes: (m: ChunkMesh[]) => void, onUnload: (keys: string[]) => void, useWorker?: boolean); update(px: number, pz: number, force?: boolean): void; carve(c: Carve): void; dispose(): void; requestedCount: number }`
  - `class TerrainView { group: THREE.Group; apply(list: ChunkMesh[]): void; remove(keys: string[]): void; clear(): void; count: number; targets(): THREE.Object3D[] }`

- [ ] **Step 1: Write the failing test**

`tests/world/terrain/protocol.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createPlanet } from '../../../src/world/planet';
import { CHUNK } from '../../../src/world/terrain/constants';
import { handleMessage, type WorkerState } from '../../../src/world/terrain/protocol';
import { TerrainClient } from '../../../src/world/terrain/terrainClient';
import type { ChunkMesh } from '../../../src/world/terrain/mesher';

const planet = createPlanet(21, 'moon');
const cy = Math.floor(planet.height(5, 5) / CHUNK);

describe('handleMessage', () => {
  it('refuses work before init', () => {
    const state: WorkerState = { store: null };
    expect(handleMessage(state, { type: 'load', keys: [{ cx: 0, cy, cz: 0 }] })?.type).toBe('error');
  });
  it('loads and carves after init', () => {
    const state: WorkerState = { store: null };
    expect(handleMessage(state, { type: 'init', seed: 21, typeId: 'moon', edits: [] })).toBeNull();
    const loaded = handleMessage(state, { type: 'load', keys: [{ cx: 0, cy, cz: 0 }] });
    expect(loaded?.type).toBe('meshes');
    const carved = handleMessage(state, { type: 'carve', carve: { x: 5, y: planet.height(5, 5), z: 5, r: 2 } });
    expect(carved?.type === 'meshes' && carved.meshes.length > 0).toBe(true);
    expect(handleMessage(state, { type: 'unload', keys: [`0,${cy},0`] })).toBeNull();
  });
});

describe('TerrainClient on the main thread', () => {
  it('streams chunks and unloads them when the player leaves', () => {
    const got: ChunkMesh[] = [];
    const unloaded: string[] = [];
    const c = new TerrainClient(planet, [], (m) => got.push(...m), (k) => unloaded.push(...k), false);
    c.update(0, 0, true);
    expect(got.length).toBeGreaterThan(10);
    expect(c.requestedCount).toBeGreaterThan(10);
    c.update(2000, 0, true);
    expect(unloaded.length).toBeGreaterThan(10);
    c.dispose();
  });
  it('sends carves to the store', () => {
    const got: ChunkMesh[] = [];
    const c = new TerrainClient(planet, [], (m) => got.push(...m), () => {}, false);
    c.update(0, 0, true);
    const before = got.length;
    c.carve({ x: 5, y: planet.height(5, 5), z: 5, r: 2 });
    expect(got.length).toBeGreaterThan(before);
    c.dispose();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/world/terrain/protocol.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement**

`src/world/terrain/protocol.ts`:
```ts
import type { PlanetTypeId } from '../../data/planetTypes';
import { createPlanet } from '../planet';
import type { ChunkKey } from './chunkGeometry';
import { ChunkStore } from './chunkStore';
import type { Carve } from './edits';
import type { ChunkMesh } from './mesher';

export type ToWorker =
  | { type: 'init'; seed: number; typeId: PlanetTypeId; edits: Carve[] }
  | { type: 'load'; keys: ChunkKey[] }
  | { type: 'unload'; keys: string[] }
  | { type: 'carve'; carve: Carve };

export type FromWorker = { type: 'meshes'; meshes: ChunkMesh[] } | { type: 'error'; message: string };

export interface WorkerState {
  store: ChunkStore | null;
}

const notReady: FromWorker = { type: 'error', message: 'Terrain store used before init' };

/** The whole worker logic, kept pure so it runs (and is tested) on the main thread too. */
export function handleMessage(state: WorkerState, msg: ToWorker): FromWorker | null {
  switch (msg.type) {
    case 'init': {
      state.store = new ChunkStore(createPlanet(msg.seed, msg.typeId));
      state.store.addEdits(msg.edits);
      return null;
    }
    case 'load':
      return state.store ? { type: 'meshes', meshes: state.store.load(msg.keys) } : notReady;
    case 'unload':
      state.store?.unload(msg.keys);
      return null;
    case 'carve':
      return state.store ? { type: 'meshes', meshes: state.store.carve(msg.carve) } : notReady;
  }
}
```

`src/world/terrain/worker.ts`:
```ts
import { handleMessage, type ToWorker, type WorkerState } from './protocol';

const ctx = self as unknown as {
  postMessage(msg: unknown, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};
const state: WorkerState = { store: null };

ctx.onmessage = (e) => {
  try {
    const out = handleMessage(state, e.data);
    if (!out) return;
    const transfer: Transferable[] = [];
    if (out.type === 'meshes') for (const m of out.meshes) transfer.push(m.positions.buffer, m.colors.buffer);
    ctx.postMessage(out, transfer);
  } catch (err) {
    ctx.postMessage({ type: 'error', message: String(err) });
  }
};
```

`src/world/terrain/terrainClient.ts`:
```ts
import { TUNING as T } from '../../data/tuning';
import type { Planet } from '../planet';
import { chunkKey, chunksTouched } from './chunkGeometry';
import type { Carve } from './edits';
import type { ChunkMesh } from './mesher';
import { handleMessage, type FromWorker, type ToWorker, type WorkerState } from './protocol';
import { keysToUnload, wantedChunks } from './streaming';

/** Decides which chunks to load around the player and gets them meshed, in a worker when possible. */
export class TerrainClient {
  private requested = new Set<string>();
  private edited = new Set<string>();
  private edits: Carve[];
  private last: { x: number; z: number } | null = null;
  private worker: Worker | null = null;
  private local: WorkerState | null = null;
  private replied = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private planet: Planet,
    edits: Carve[],
    private onMeshes: (m: ChunkMesh[]) => void,
    private onUnload: (keys: string[]) => void,
    useWorker = typeof Worker !== 'undefined',
  ) {
    this.edits = [...edits];
    for (const c of this.edits) for (const k of chunksTouched(c)) this.edited.add(chunkKey(k.cx, k.cy, k.cz));
    if (useWorker) {
      try {
        this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (e: MessageEvent<FromWorker>) => this.receive(e.data);
        this.worker.onerror = (e) => {
          console.warn('Terrain worker failed, meshing on the main thread.', e.message);
          this.switchToLocal();
        };
        this.timer = setTimeout(() => {
          if (!this.replied && this.worker) {
            console.warn('Terrain worker did not answer in 5 s, meshing on the main thread.');
            this.switchToLocal();
          }
        }, 5000);
      } catch (err) {
        console.warn('Terrain worker unavailable, meshing on the main thread.', err);
        this.worker = null;
      }
    }
    this.post(this.initMessage());
  }

  get requestedCount(): number {
    return this.requested.size;
  }

  update(px: number, pz: number, force = false): void {
    if (!force && this.last && Math.hypot(px - this.last.x, pz - this.last.z) < T.terrain.updateDistance) return;
    this.last = { x: px, z: pz };
    const wanted = wantedChunks(this.planet, px, pz, T.terrain.loadRadius, this.edited);
    const fresh = wanted.filter((k) => !this.requested.has(chunkKey(k.cx, k.cy, k.cz)));
    for (const k of fresh) this.requested.add(chunkKey(k.cx, k.cy, k.cz));
    if (fresh.length) this.post({ type: 'load', keys: fresh });
    const gone = keysToUnload(this.requested, px, pz, T.terrain.unloadRadius);
    if (gone.length) {
      for (const k of gone) this.requested.delete(k);
      this.post({ type: 'unload', keys: gone });
      this.onUnload(gone);
    }
  }

  carve(c: Carve): void {
    this.edits.push(c);
    for (const k of chunksTouched(c)) {
      const key = chunkKey(k.cx, k.cy, k.cz);
      this.edited.add(key);
      this.requested.add(key);
    }
    this.post({ type: 'carve', carve: c });
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = null;
  }

  private initMessage(): ToWorker {
    return { type: 'init', seed: this.planet.seed, typeId: this.planet.type.id, edits: this.edits };
  }

  private post(msg: ToWorker): void {
    if (this.worker) {
      this.worker.postMessage(msg);
      return;
    }
    this.local ??= { store: null };
    const out = handleMessage(this.local, msg);
    if (out) this.receive(out);
  }

  private switchToLocal(): void {
    if (this.timer) clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = null;
    this.local = { store: null };
    this.post(this.initMessage());
    const keys = [...this.requested].map((k) => {
      const [cx, cy, cz] = k.split(',').map(Number);
      return { cx, cy, cz };
    });
    if (keys.length) this.post({ type: 'load', keys });
  }

  private receive(msg: FromWorker): void {
    this.replied = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (msg.type === 'error') {
      console.error('Terrain error:', msg.message);
      return;
    }
    const live = msg.meshes.filter((m) => this.requested.has(m.key));
    if (live.length) this.onMeshes(live);
  }
}
```

`src/world/terrain/terrainView.ts`:
```ts
import * as THREE from 'three';
import type { ChunkMesh } from './mesher';

/** Three.js meshes for loaded terrain chunks. */
export class TerrainView {
  readonly group = new THREE.Group();
  readonly material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private meshes = new Map<string, THREE.Mesh>();

  apply(list: ChunkMesh[]): void {
    for (const m of list) {
      this.removeOne(m.key);
      if (!m.positions.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
      g.setAttribute('color', new THREE.BufferAttribute(m.colors, 3));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, this.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.chunk = m.key;
      this.group.add(mesh);
      this.meshes.set(m.key, mesh);
    }
  }

  remove(keys: string[]): void {
    for (const k of keys) this.removeOne(k);
  }

  clear(): void {
    for (const k of [...this.meshes.keys()]) this.removeOne(k);
  }

  get count(): number {
    return this.meshes.size;
  }

  targets(): THREE.Object3D[] {
    return this.group.children;
  }

  private removeOne(key: string): void {
    const m = this.meshes.get(key);
    if (!m) return;
    this.group.remove(m);
    m.geometry.dispose();
    this.meshes.delete(key);
  }
}
```

- [ ] **Step 4: Run the tests and the build**

Run: `npm test` then `npm run build`
Expected: PASS; the build emits a separate worker chunk (`dist/assets/worker-*.js`).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add terrain worker, client with main-thread fallback, and chunk view"
```

---

### Task 7: Key bindings and input

**Files:**
- Create: `src/data/bindings.ts`, `src/core/input.ts`
- Test: `tests/core/input.test.ts`

**Interfaces:**
- Produces:
  - `type Action = 'forward' | 'back' | 'left' | 'right' | 'arrowUp' | 'arrowDown' | 'arrowLeft' | 'arrowRight' | 'turnLeft' | 'turnRight' | 'thrust' | 'run' | 'dig' | 'scan' | 'interact' | 'newPlanet'`; `KEY_BINDINGS: Record<string, readonly Action[]>` (keyed by `KeyboardEvent.code`).
  - `class Input { keyDown(code: string, repeat?: boolean): boolean; keyUp(code: string): boolean; press(a: Action): void; release(a: Action): void; isHeld(a: Action): boolean; wasPressed(a: Action): boolean; addMouse(dx: number, dy: number): void; takeMouse(): { dx: number; dy: number }; endFrame(): void; releaseAll(): void; attach(target: Window): void }`

How Task 20 reads the actions:
- In the ship: W/S or ↑/↓ tilt forward and back, A/D or ←/→ roll, Q/E turn.
- On foot: W/S or ↑/↓ walk, A/D strafe, ←/→ or Q/E turn.
- E is also "interact". Only one of its meanings applies in each state: turning while flying, interacting while landed or on foot. While on foot, E does not turn the astronaut.

- [ ] **Step 1: Write the failing test**

`tests/core/input.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Input } from '../../src/core/input';

describe('Input', () => {
  it('tracks held and pressed actions', () => {
    const i = new Input();
    expect(i.keyDown('KeyW')).toBe(true);
    expect(i.isHeld('forward')).toBe(true);
    expect(i.wasPressed('forward')).toBe(true);
    i.endFrame();
    expect(i.wasPressed('forward')).toBe(false);
    expect(i.isHeld('forward')).toBe(true);
    i.keyUp('KeyW');
    expect(i.isHeld('forward')).toBe(false);
  });
  it('ignores key repeat for presses', () => {
    const i = new Input();
    i.keyDown('Space');
    i.endFrame();
    i.keyDown('Space', true);
    expect(i.wasPressed('thrust')).toBe(false);
    expect(i.isHeld('thrust')).toBe(true);
  });
  it('maps one key to several actions', () => {
    const i = new Input();
    i.keyDown('KeyE');
    expect(i.wasPressed('interact')).toBe(true);
    expect(i.isHeld('turnRight')).toBe(true);
  });
  it('reports unknown keys as unhandled', () => {
    expect(new Input().keyDown('KeyZ')).toBe(false);
  });
  it('supports press and release from buttons, including a tap in one frame', () => {
    const i = new Input();
    i.press('thrust');
    i.release('thrust');
    expect(i.wasPressed('thrust')).toBe(true);
    expect(i.isHeld('thrust')).toBe(false);
  });
  it('accumulates and drains mouse movement', () => {
    const i = new Input();
    i.addMouse(3, -2);
    i.addMouse(1, 1);
    expect(i.takeMouse()).toEqual({ dx: 4, dy: -1 });
    expect(i.takeMouse()).toEqual({ dx: 0, dy: 0 });
  });
  it('releases everything', () => {
    const i = new Input();
    i.keyDown('KeyF');
    i.releaseAll();
    expect(i.isHeld('dig')).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/core/input.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement**

`src/data/bindings.ts`:
```ts
export type Action =
  | 'forward' | 'back' | 'left' | 'right'
  | 'arrowUp' | 'arrowDown' | 'arrowLeft' | 'arrowRight'
  | 'turnLeft' | 'turnRight'
  | 'thrust' | 'run' | 'dig' | 'scan' | 'interact' | 'newPlanet';

export const KEY_BINDINGS: Record<string, readonly Action[]> = {
  KeyW: ['forward'],
  KeyS: ['back'],
  KeyA: ['left'],
  KeyD: ['right'],
  ArrowUp: ['arrowUp'],
  ArrowDown: ['arrowDown'],
  ArrowLeft: ['arrowLeft'],
  ArrowRight: ['arrowRight'],
  KeyQ: ['turnLeft'],
  KeyE: ['turnRight', 'interact'],
  Space: ['thrust'],
  ShiftLeft: ['run'],
  ShiftRight: ['run'],
  KeyF: ['dig'],
  KeyR: ['scan'],
  KeyN: ['newPlanet'],
};
```

`src/core/input.ts`:
```ts
import { KEY_BINDINGS, type Action } from '../data/bindings';

export class Input {
  private held = new Set<Action>();
  private pressed = new Set<Action>();
  private mx = 0;
  private my = 0;

  constructor(private bindings: Record<string, readonly Action[]> = KEY_BINDINGS) {}

  keyDown(code: string, repeat = false): boolean {
    const acts = this.bindings[code];
    if (!acts) return false;
    for (const a of acts) {
      if (!repeat && !this.held.has(a)) this.pressed.add(a);
      this.held.add(a);
    }
    return true;
  }

  keyUp(code: string): boolean {
    const acts = this.bindings[code];
    if (!acts) return false;
    for (const a of acts) this.held.delete(a);
    return true;
  }

  press(a: Action): void {
    if (!this.held.has(a)) this.pressed.add(a);
    this.held.add(a);
  }

  release(a: Action): void {
    this.held.delete(a);
  }

  isHeld(a: Action): boolean {
    return this.held.has(a);
  }

  wasPressed(a: Action): boolean {
    return this.pressed.has(a);
  }

  addMouse(dx: number, dy: number): void {
    this.mx += dx;
    this.my += dy;
  }

  takeMouse(): { dx: number; dy: number } {
    const r = { dx: this.mx, dy: this.my };
    this.mx = 0;
    this.my = 0;
    return r;
  }

  /** Call once at the end of every frame. */
  endFrame(): void {
    this.pressed.clear();
  }

  releaseAll(): void {
    this.held.clear();
    this.pressed.clear();
    this.mx = 0;
    this.my = 0;
  }

  attach(target: Window): void {
    target.addEventListener('keydown', (e) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (this.keyDown(e.code, e.repeat)) {
        e.preventDefault();
        if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      }
    });
    target.addEventListener('keyup', (e) => {
      if (this.keyUp(e.code)) e.preventDefault();
    });
    target.addEventListener('blur', () => this.releaseAll());
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add key bindings and input handling"
```

---

### Task 8: Game state machine

**Files:**
- Create: `src/core/gameState.ts`
- Test: `tests/core/gameState.test.ts`

**Interfaces:**
- Produces: `type GameState = 'arriving' | 'flying' | 'landed' | 'onFoot' | 'crashed' | 'docking' | 'docked'`; `type GameEvent = 'start' | 'touchdown' | 'crash' | 'exit' | 'board' | 'rescued' | 'takeoff' | 'escape' | 'dockComplete' | 'descend' | 'newPlanet' | 'retry'`; `nextState(s: GameState, e: GameEvent): GameState | null`.

- [ ] **Step 1: Write the failing test**

`tests/core/gameState.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { nextState } from '../../src/core/gameState';

describe('nextState', () => {
  it('follows a full visit', () => {
    let s = nextState('arriving', 'start')!;
    expect(s).toBe('flying');
    s = nextState(s, 'touchdown')!;
    expect(s).toBe('landed');
    s = nextState(s, 'exit')!;
    expect(s).toBe('onFoot');
    s = nextState(s, 'board')!;
    expect(s).toBe('landed');
    s = nextState(s, 'takeoff')!;
    expect(s).toBe('flying');
    s = nextState(s, 'escape')!;
    expect(s).toBe('docking');
    s = nextState(s, 'dockComplete')!;
    expect(s).toBe('docked');
    expect(nextState(s, 'descend')).toBe('arriving');
    expect(nextState(s, 'newPlanet')).toBe('arriving');
  });
  it('handles crashes and rescues', () => {
    expect(nextState('flying', 'crash')).toBe('crashed');
    expect(nextState('crashed', 'retry')).toBe('arriving');
    expect(nextState('onFoot', 'rescued')).toBe('landed');
  });
  it('rejects events that make no sense', () => {
    expect(nextState('onFoot', 'takeoff')).toBeNull();
    expect(nextState('docking', 'crash')).toBeNull();
    expect(nextState('arriving', 'exit')).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/core/gameState.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`src/core/gameState.ts`:
```ts
export type GameState = 'arriving' | 'flying' | 'landed' | 'onFoot' | 'crashed' | 'docking' | 'docked';
export type GameEvent =
  | 'start' | 'touchdown' | 'crash' | 'exit' | 'board' | 'rescued'
  | 'takeoff' | 'escape' | 'dockComplete' | 'descend' | 'newPlanet' | 'retry';

const TRANSITIONS: Record<GameState, Partial<Record<GameEvent, GameState>>> = {
  arriving: { start: 'flying', newPlanet: 'arriving' },
  flying: { touchdown: 'landed', crash: 'crashed', escape: 'docking' },
  landed: { exit: 'onFoot', takeoff: 'flying' },
  onFoot: { board: 'landed', rescued: 'landed' },
  crashed: { retry: 'arriving' },
  docking: { dockComplete: 'docked' },
  docked: { descend: 'arriving', newPlanet: 'arriving' },
};

export function nextState(s: GameState, e: GameEvent): GameState | null {
  return TRANSITIONS[s][e] ?? null;
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add game state machine"
```

---

### Task 9: Lander physics and landing evaluation

**Files:**
- Create: `src/player/lander.ts`
- Test: `tests/player/lander.test.ts`

**Interfaces:**
- Consumes: `TUNING`.
- Produces:
  - `interface LanderState { pos: Vector3; vel: Vector3; yaw: number; pitch: number; roll: number; fuel: number; thrusting: boolean }`
  - `interface FlightControls { tiltForward: number; tiltRight: number; turn: number; thrust: boolean }` (each axis -1..1; `turn` positive = left)
  - `createLander(pos: Vector3, yaw: number): LanderState`; `landerQuaternion(s, out?): Quaternion`; `landerUp(s, out?): Vector3`; `thrustAccel(gravity): number`; `stepLander(s, c, env: { gravity: number; wind: Vector3 }, dt): void`; `tiltDeg(s): number`
  - `type FloorFn = (x: number, z: number, fromY: number) => number`; `LEG_TIPS_LOCAL: Vector3[]`; `contactClearance(s, floor: FloorFn): number`
  - `interface Touchdown { down: number; side: number; tilt: number; slope: number }`; `type LandingResult = { ok: true } | { ok: false; reason: 'steep' | 'fast' | 'tilted' | 'sideways'; message: string }`; `evaluateTouchdown(t: Touchdown): LandingResult`

- [ ] **Step 1: Write the failing test**

`tests/player/lander.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { contactClearance, createLander, evaluateTouchdown, landerUp, stepLander, thrustAccel, tiltDeg } from '../../src/player/lander';

const env = (g: number) => ({ gravity: g, wind: new Vector3() });
const none = { tiltForward: 0, tiltRight: 0, turn: 0, thrust: false };

describe('stepLander', () => {
  it('falls under gravity', () => {
    const s = createLander(new Vector3(0, 100, 0), 0);
    for (let i = 0; i < 100; i++) stepLander(s, none, env(1.6), 0.01);
    expect(s.vel.y).toBeCloseTo(-1.6, 5);
  });
  it('climbs with thrust and burns fuel', () => {
    const s = createLander(new Vector3(0, 100, 0), 0);
    for (let i = 0; i < 100; i++) stepLander(s, { ...none, thrust: true }, env(1.6), 0.01);
    expect(s.vel.y).toBeCloseTo(thrustAccel(1.6) - 1.6, 4);
    expect(s.fuel).toBeCloseTo(95, 4);
    expect(s.thrusting).toBe(true);
  });
  it('cannot thrust without fuel', () => {
    const s = createLander(new Vector3(0, 100, 0), 0);
    s.fuel = 0;
    stepLander(s, { ...none, thrust: true }, env(1.6), 0.1);
    expect(s.thrusting).toBe(false);
  });
  it('drifts forward when tilted forward and thrusting', () => {
    const s = createLander(new Vector3(0, 100, 0), 0);
    for (let i = 0; i < 50; i++) stepLander(s, { ...none, tiltForward: 1 }, env(1.6), 0.01);
    expect(landerUp(s).z).toBeLessThan(0);
    for (let i = 0; i < 50; i++) stepLander(s, { ...none, tiltForward: 1, thrust: true }, env(1.6), 0.01);
    expect(s.vel.z).toBeLessThan(0);
  });
  it('drifts right when rolled right', () => {
    const s = createLander(new Vector3(0, 100, 0), 0);
    for (let i = 0; i < 50; i++) stepLander(s, { ...none, tiltRight: 1 }, env(1.6), 0.01);
    expect(landerUp(s).x).toBeGreaterThan(0);
  });
  it('levels itself without input', () => {
    const s = createLander(new Vector3(0, 100, 0), 0);
    s.pitch = 0.5;
    for (let i = 0; i < 300; i++) stepLander(s, none, env(1.6), 0.01);
    expect(Math.abs(s.pitch)).toBeLessThan(0.05);
  });
  it('limits tilt', () => {
    const s = createLander(new Vector3(0, 100, 0), 0);
    for (let i = 0; i < 500; i++) stepLander(s, { ...none, tiltForward: 1 }, env(1.6), 0.01);
    expect(Math.abs(s.pitch)).toBeCloseTo(0.75, 5);
    expect(tiltDeg(s)).toBeCloseTo(43, 0);
  });
});

describe('contactClearance', () => {
  it('measures from the leg tips', () => {
    const s = createLander(new Vector3(0, 10, 0), 0);
    expect(contactClearance(s, () => 0)).toBeCloseTo(10 - 1.64, 5);
  });
});

describe('evaluateTouchdown', () => {
  it('accepts a soft, level landing on flat ground', () => {
    expect(evaluateTouchdown({ down: 2, side: 1, tilt: 5, slope: 3 })).toEqual({ ok: true });
  });
  it('explains each failure, steep ground first', () => {
    expect(evaluateTouchdown({ down: 9, side: 9, tilt: 30, slope: 30 })).toMatchObject({ ok: false, reason: 'steep' });
    expect(evaluateTouchdown({ down: 4, side: 1, tilt: 5, slope: 3 })).toMatchObject({ ok: false, reason: 'fast' });
    expect(evaluateTouchdown({ down: 2, side: 1, tilt: 20, slope: 3 })).toMatchObject({ ok: false, reason: 'tilted' });
    expect(evaluateTouchdown({ down: 2, side: 3, tilt: 5, slope: 3 })).toMatchObject({ ok: false, reason: 'sideways' });
  });
  it('includes the measured value in the message', () => {
    const r = evaluateTouchdown({ down: 5.25, side: 0, tilt: 0, slope: 0 });
    expect(r.ok === false && r.message.includes('5.3 m/s')).toBe(true);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/player/lander.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`src/player/lander.ts`:
```ts
import { Euler, Quaternion, Vector3 } from 'three';
import { TUNING as T } from '../data/tuning';

export interface LanderState {
  pos: Vector3;
  vel: Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  fuel: number;
  thrusting: boolean;
}

export interface FlightControls {
  tiltForward: number;
  tiltRight: number;
  turn: number;
  thrust: boolean;
}

export type FloorFn = (x: number, z: number, fromY: number) => number;

export interface Touchdown {
  down: number;
  side: number;
  tilt: number;
  slope: number;
}

export type LandingResult =
  | { ok: true }
  | { ok: false; reason: 'steep' | 'fast' | 'tilted' | 'sideways'; message: string };

const L = T.lander;
const euler = new Euler(0, 0, 0, 'YXZ');
const UP = new Vector3(0, 1, 0);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export const LEG_TIPS_LOCAL = [
  new Vector3(1.45, -L.legHeight, 1.45),
  new Vector3(1.45, -L.legHeight, -1.45),
  new Vector3(-1.45, -L.legHeight, 1.45),
  new Vector3(-1.45, -L.legHeight, -1.45),
];

export function createLander(pos: Vector3, yaw: number): LanderState {
  return { pos: pos.clone(), vel: new Vector3(), yaw, pitch: 0, roll: 0, fuel: 100, thrusting: false };
}

export function landerQuaternion(s: LanderState, out = new Quaternion()): Quaternion {
  euler.set(s.pitch, s.yaw, s.roll, 'YXZ');
  return out.setFromEuler(euler);
}

export function landerUp(s: LanderState, out = new Vector3()): Vector3 {
  return out.copy(UP).applyQuaternion(landerQuaternion(s));
}

export function thrustAccel(gravity: number): number {
  return Math.max(L.minThrust, gravity * L.thrustPerG);
}

export function stepLander(s: LanderState, c: FlightControls, env: { gravity: number; wind: Vector3 }, dt: number): void {
  s.yaw += c.turn * L.turnRate * dt;
  // Positive pitch tips the nose up, so tilting forward lowers pitch. Positive roll tips left.
  if (c.tiltForward) s.pitch -= c.tiltForward * L.tiltRate * dt;
  else s.pitch *= Math.max(0, 1 - L.levelRate * dt);
  if (c.tiltRight) s.roll -= c.tiltRight * L.tiltRate * dt;
  else s.roll *= Math.max(0, 1 - L.levelRate * dt);
  s.pitch = clamp(s.pitch, -L.maxTilt, L.maxTilt);
  s.roll = clamp(s.roll, -L.maxTilt, L.maxTilt);
  s.thrusting = c.thrust && s.fuel > 0;
  if (s.thrusting) {
    s.vel.addScaledVector(landerUp(s), thrustAccel(env.gravity) * dt);
    s.fuel = Math.max(0, s.fuel - L.fuelBurn * dt);
  }
  s.vel.addScaledVector(env.wind, dt);
  s.vel.y -= env.gravity * dt;
  s.pos.addScaledVector(s.vel, dt);
}

export function tiltDeg(s: LanderState): number {
  return (Math.acos(clamp(landerUp(s).y, -1, 1)) * 180) / Math.PI;
}

/** Smallest gap between the ground and a leg tip or the hull bottom. Zero or less means contact. */
export function contactClearance(s: LanderState, floor: FloorFn): number {
  const q = landerQuaternion(s);
  let min = Infinity;
  const p = new Vector3();
  for (const tip of LEG_TIPS_LOCAL) {
    p.copy(tip).applyQuaternion(q).add(s.pos);
    min = Math.min(min, p.y - floor(p.x, p.z, p.y + 1.5));
  }
  return Math.min(min, s.pos.y - 0.6 - floor(s.pos.x, s.pos.z, s.pos.y));
}

export function evaluateTouchdown(t: Touchdown): LandingResult {
  const M = T.landing;
  if (t.slope >= M.maxSlope) return { ok: false, reason: 'steep', message: `The ground was too steep (${t.slope.toFixed(0)}°).` };
  if (t.down >= M.maxDown) return { ok: false, reason: 'fast', message: `You hit the ground at ${t.down.toFixed(1)} m/s. Under ${M.maxDown} is safe.` };
  if (t.tilt >= M.maxTilt) return { ok: false, reason: 'tilted', message: `You were tilted ${t.tilt.toFixed(0)}°. Under ${M.maxTilt}° is safe.` };
  if (t.side >= M.maxSide) return { ok: false, reason: 'sideways', message: `Too much sideways speed (${t.side.toFixed(1)} m/s).` };
  return { ok: true };
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add lander physics and landing evaluation"
```

---

### Task 10: Astronaut movement and suit oxygen

**Files:**
- Create: `src/player/astronaut.ts`, `src/player/suit.ts`
- Test: `tests/player/astronaut.test.ts`, `tests/player/suit.test.ts`

**Interfaces:**
- Consumes: `TUNING`.
- Produces:
  - `interface AstronautState { pos: Vector3; vy: number; yaw: number; pitch: number; onGround: boolean; jet: number; jetting: boolean; walkPhase: number }`
  - `interface FootControls { forward: number; strafe: number; turn: number; run: boolean; jetHeld: boolean }` (strafe positive = right, turn positive = left)
  - `interface FootWorld { gravity: number; density(x: number, y: number, z: number): number; floor(x: number, z: number, fromY: number): number }`
  - `createAstronaut(pos: Vector3, yaw: number): AstronautState`; `lookDirection(a, out?): Vector3`; `jump(a, gravity): boolean`; `stepAstronaut(a, c, w, dt): void`
  - `class Suit { o2: number; tick(dt: number, outside: boolean): boolean; refill(): void; empty: boolean }` (`tick` returns true on the frame the tank runs dry)

- [ ] **Step 1: Write the failing tests**

`tests/player/astronaut.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { createAstronaut, jump, lookDirection, stepAstronaut, type FootWorld } from '../../src/player/astronaut';

const flat: FootWorld = { gravity: 1.6, density: (_x, y) => -y, floor: () => 0 };
const still = { forward: 0, strafe: 0, turn: 0, run: false, jetHeld: false };

describe('stepAstronaut', () => {
  it('walks toward where it faces', () => {
    const a = createAstronaut(new Vector3(0, 0, 0), 0);
    for (let i = 0; i < 100; i++) stepAstronaut(a, { ...still, forward: 1 }, flat, 0.01);
    expect(a.pos.z).toBeCloseTo(-4.2, 3);
    expect(a.pos.x).toBeCloseTo(0, 5);
  });
  it('runs faster', () => {
    const a = createAstronaut(new Vector3(), 0);
    for (let i = 0; i < 100; i++) stepAstronaut(a, { ...still, forward: 1, run: true }, flat, 0.01);
    expect(a.pos.z).toBeCloseTo(-7, 3);
  });
  it('is stopped by walls', () => {
    const wall: FootWorld = { ...flat, density: (x, y) => (x > 1 ? 1 : -y) };
    const a = createAstronaut(new Vector3(), 0);
    for (let i = 0; i < 200; i++) stepAstronaut(a, { ...still, strafe: 1 }, wall, 0.01);
    expect(a.pos.x).toBeLessThanOrEqual(1);
    expect(a.pos.x).toBeGreaterThan(0.9);
  });
  it('falls into a hole and lands', () => {
    const hole: FootWorld = { ...flat, floor: (x) => (x > 2 ? -5 : 0) };
    const a = createAstronaut(new Vector3(), 0);
    for (let i = 0; i < 100; i++) stepAstronaut(a, { ...still, strafe: 1 }, hole, 0.01);
    expect(a.onGround).toBe(false);
    for (let i = 0; i < 600; i++) stepAstronaut(a, still, hole, 0.01);
    expect(a.onGround).toBe(true);
    expect(a.pos.y).toBeCloseTo(-5, 5);
  });
  it('jumps and comes back down', () => {
    const a = createAstronaut(new Vector3(), 0);
    expect(jump(a, 1.6)).toBe(true);
    expect(jump(a, 1.6)).toBe(false);
    let top = 0;
    for (let i = 0; i < 1000; i++) {
      stepAstronaut(a, still, flat, 0.01);
      top = Math.max(top, a.pos.y);
    }
    expect(top).toBeGreaterThan(1);
    expect(a.onGround).toBe(true);
  });
  it('uses and recharges the jetpack', () => {
    const a = createAstronaut(new Vector3(), 0);
    jump(a, 1.6);
    for (let i = 0; i < 50; i++) stepAstronaut(a, { ...still, jetHeld: true }, flat, 0.01);
    expect(a.jet).toBeLessThan(100);
    expect(a.vy).toBeGreaterThan(0);
    for (let i = 0; i < 2000; i++) stepAstronaut(a, still, flat, 0.01);
    expect(a.jet).toBe(100);
  });
  it('stops rising at a ceiling', () => {
    const cave: FootWorld = { ...flat, density: (_x, y) => (y > 2.5 ? 1 : -y) };
    const a = createAstronaut(new Vector3(), 0);
    jump(a, 1.6);
    for (let i = 0; i < 300; i++) stepAstronaut(a, { ...still, jetHeld: true }, cave, 0.01);
    expect(a.pos.y).toBeLessThan(1);
  });
});

describe('lookDirection', () => {
  it('points forward and down with negative pitch', () => {
    const a = createAstronaut(new Vector3(), 0);
    a.pitch = -0.5;
    const d = lookDirection(a);
    expect(d.z).toBeLessThan(0);
    expect(d.y).toBeLessThan(0);
    expect(d.length()).toBeCloseTo(1, 6);
  });
});
```

`tests/player/suit.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Suit } from '../../src/player/suit';

describe('Suit', () => {
  it('drains only outside and reports running out once', () => {
    const s = new Suit();
    expect(s.tick(10, false)).toBe(false);
    expect(s.o2).toBe(100);
    let outs = 0;
    for (let i = 0; i < 1600; i++) if (s.tick(0.1, true)) outs++;
    expect(outs).toBe(1);
    expect(s.empty).toBe(true);
    s.refill();
    expect(s.o2).toBe(100);
  });
  it('lasts 150 seconds', () => {
    const s = new Suit();
    s.tick(75, true);
    expect(s.o2).toBeCloseTo(50, 6);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/player`
Expected: FAIL for the two new files, modules not found.

- [ ] **Step 3: Implement**

`src/player/astronaut.ts`:
```ts
import { Vector3 } from 'three';
import { TUNING as T } from '../data/tuning';

export interface AstronautState {
  pos: Vector3;
  vy: number;
  yaw: number;
  pitch: number;
  onGround: boolean;
  jet: number;
  jetting: boolean;
  walkPhase: number;
}

export interface FootControls {
  forward: number;
  strafe: number;
  turn: number;
  run: boolean;
  jetHeld: boolean;
}

export interface FootWorld {
  gravity: number;
  density(x: number, y: number, z: number): number;
  floor(x: number, z: number, fromY: number): number;
}

const A = T.astronaut;

export function createAstronaut(pos: Vector3, yaw: number): AstronautState {
  return { pos: pos.clone(), vy: 0, yaw, pitch: -0.38, onGround: true, jet: 100, jetting: false, walkPhase: 0 };
}

export function lookDirection(a: AstronautState, out = new Vector3()): Vector3 {
  return out.set(-Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), -Math.cos(a.yaw) * Math.cos(a.pitch));
}

export function jump(a: AstronautState, gravity: number): boolean {
  if (!a.onGround) return false;
  a.onGround = false;
  a.vy = Math.max(A.minJump, Math.sqrt(2 * gravity * A.jumpHeight));
  return true;
}

export function stepAstronaut(a: AstronautState, c: FootControls, w: FootWorld, dt: number): void {
  a.yaw += c.turn * A.turnRate * dt;
  const speed = c.run ? A.run : A.walk;
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
  let dx = fx * c.forward + rx * c.strafe, dz = fz * c.forward + rz * c.strafe;
  const len = Math.hypot(dx, dz);
  if (len > 1) {
    dx /= len;
    dz /= len;
  }
  dx *= speed * dt;
  dz *= speed * dt;
  const free = (x: number, z: number) => w.density(x, a.pos.y + A.headHeight, z) <= 0;
  if (dx || dz) {
    if (free(a.pos.x + dx, a.pos.z + dz)) {
      a.pos.x += dx;
      a.pos.z += dz;
    } else if (free(a.pos.x + dx, a.pos.z)) a.pos.x += dx;
    else if (free(a.pos.x, a.pos.z + dz)) a.pos.z += dz;
  }

  const floor = w.floor(a.pos.x, a.pos.z, a.pos.y + 0.7);
  a.jetting = c.jetHeld && !a.onGround && a.jet > 0;
  if (a.onGround) {
    if (floor < a.pos.y - A.stepDown) {
      a.onGround = false;
      a.vy = 0;
    } else a.pos.y = floor;
    a.jet = Math.min(100, a.jet + A.jetRecharge * dt);
  }
  if (!a.onGround) {
    a.vy -= w.gravity * dt;
    if (a.jetting) {
      a.vy = Math.min(A.maxJetUp, a.vy + Math.max(A.minJetAccel, w.gravity * A.jetAccelPerG) * dt);
      a.jet = Math.max(0, a.jet - A.jetDrain * dt);
    }
    if (a.vy > 0 && w.density(a.pos.x, a.pos.y + 1.95, a.pos.z) > 0) a.vy = 0;
    a.pos.y += a.vy * dt;
    if (a.pos.y <= floor) {
      a.pos.y = floor;
      a.onGround = true;
      a.vy = 0;
    }
  }
  if ((c.forward !== 0 || c.strafe !== 0) && a.onGround) a.walkPhase += speed * dt * 2;
}
```

`src/player/suit.ts`:
```ts
import { TUNING as T } from '../data/tuning';

export class Suit {
  o2 = 100;

  /** Drains oxygen outside. Returns true on the frame the tank runs dry. */
  tick(dt: number, outside: boolean): boolean {
    if (!outside || this.o2 <= 0) return false;
    this.o2 = Math.max(0, this.o2 - (100 / T.suit.o2Seconds) * dt);
    return this.o2 === 0;
  }

  refill(): void {
    this.o2 = 100;
  }

  get empty(): boolean {
    return this.o2 <= 0;
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add astronaut movement and suit oxygen"
```

---

### Task 11: Camera

**Files:**
- Create: `src/player/camera.ts`
- Test: `tests/player/camera.test.ts`

**Interfaces:**
- Consumes: `LanderState`, `FloorFn` (Task 9), `AstronautState`, `lookDirection` (Task 10).
- Produces:
  - `chaseTarget(s: LanderState, floor: FloorFn): { pos: Vector3; look: Vector3 }`
  - `type BlockFn = (from: Vector3, dir: Vector3, max: number) => number | null` (distance to the first terrain hit, or null)
  - `footRig(a: AstronautState, block: BlockFn): { pivot: Vector3; dir: Vector3; distance: number; pos: Vector3; look: Vector3 }`
  - `class CameraController { constructor(camera: PerspectiveCamera); snapNext: boolean; lookDir: Vector3; pivot: Vector3; distance: number; followLander(s, floor): void; followAstronaut(a, block): void; setPose(pos: Vector3, look: Vector3): void }`

- [ ] **Step 1: Write the failing test**

`tests/player/camera.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { chaseTarget, footRig } from '../../src/player/camera';
import { createLander } from '../../src/player/lander';
import { createAstronaut } from '../../src/player/astronaut';

describe('chaseTarget', () => {
  it('sits behind and above the lander', () => {
    const t = chaseTarget(createLander(new Vector3(0, 50, 0), 0), () => 0);
    expect(t.pos.z).toBeCloseTo(15, 5);
    expect(t.pos.y).toBeCloseTo(56.5, 5);
    expect(t.look.z).toBeLessThan(0);
  });
  it('stays above the ground', () => {
    const t = chaseTarget(createLander(new Vector3(0, 1, 0), 0), () => 20);
    expect(t.pos.y).toBeGreaterThanOrEqual(22);
  });
});

describe('footRig', () => {
  it('looks over the shoulder at full distance when nothing blocks', () => {
    const r = footRig(createAstronaut(new Vector3(), 0), () => null);
    expect(r.distance).toBeCloseTo(4.2, 6);
    expect(r.pos.z).toBeGreaterThan(0);
  });
  it('pulls in when terrain blocks the view', () => {
    const r = footRig(createAstronaut(new Vector3(), 0), () => 1.5);
    expect(r.distance).toBeCloseTo(1.2, 6);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/player/camera.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`src/player/camera.ts`:
```ts
import { PerspectiveCamera, Vector3 } from 'three';
import type { FloorFn, LanderState } from './lander';
import { lookDirection, type AstronautState } from './astronaut';

export type BlockFn = (from: Vector3, dir: Vector3, max: number) => number | null;

const FOOT_DISTANCE = 4.2;

export function chaseTarget(s: LanderState, floor: FloorFn): { pos: Vector3; look: Vector3 } {
  const back = new Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
  const pos = s.pos.clone().addScaledVector(back, 15);
  pos.y += 6.5;
  const minY = floor(pos.x, pos.z, pos.y) + 2;
  if (pos.y < minY) pos.y = minY;
  const look = s.pos.clone().addScaledVector(back, -5);
  look.y -= 2;
  return { pos, look };
}

export function footRig(a: AstronautState, block: BlockFn) {
  const dir = lookDirection(a);
  const pivot = new Vector3(a.pos.x + Math.cos(a.yaw) * 0.75, a.pos.y + 1.75, a.pos.z - Math.sin(a.yaw) * 0.75);
  let distance = FOOT_DISTANCE;
  const hit = block(pivot, dir.clone().negate(), FOOT_DISTANCE);
  if (hit !== null) distance = Math.max(0.4, hit - 0.3);
  const pos = pivot.clone().addScaledVector(dir, -distance);
  const look = pivot.clone().addScaledVector(dir, 10);
  return { pivot, dir, distance, pos, look };
}

export class CameraController {
  snapNext = true;
  readonly lookDir = new Vector3(0, 0, -1);
  readonly pivot = new Vector3();
  distance = 0;
  private smoothPos = new Vector3();

  constructor(readonly camera: PerspectiveCamera) {}

  followLander(s: LanderState, floor: FloorFn): void {
    const t = chaseTarget(s, floor);
    if (this.snapNext) {
      this.smoothPos.copy(t.pos);
      this.snapNext = false;
    } else this.smoothPos.lerp(t.pos, 0.08);
    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(t.look);
  }

  followAstronaut(a: AstronautState, block: BlockFn): void {
    const r = footRig(a, block);
    this.lookDir.copy(r.dir);
    this.pivot.copy(r.pivot);
    this.distance = r.distance;
    this.smoothPos.copy(r.pos);
    this.camera.position.copy(r.pos);
    this.camera.lookAt(r.look);
    this.snapNext = true;
  }

  setPose(pos: Vector3, look: Vector3): void {
    this.smoothPos.copy(pos);
    this.camera.position.copy(pos);
    this.camera.lookAt(look);
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add chase and over-the-shoulder cameras"
```

---

### Task 12: Inventory

**Files:**
- Create: `src/inventory/inventory.ts`
- Test: `tests/inventory/inventory.test.ts`

**Interfaces:**
- Consumes: `resource()` (Task 2).
- Produces: `class Inventory { constructor(capacity?: number); capacity: number; count: number; free: number; get(id): number; add(id, n?): number; remove(id, n): number; entries(): [string, number][]; transferAllTo(other: Inventory): number; loseFraction(f: number): number; value(): number; clear(): void; summary(): string; toJSON(): Record<string, number>; static fromJSON(capacity: number, data: Record<string, number>): Inventory }`. `add` and `remove` return how many units actually moved.

- [ ] **Step 1: Write the failing test**

`tests/inventory/inventory.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Inventory } from '../../src/inventory/inventory';

describe('Inventory', () => {
  it('respects capacity', () => {
    const inv = new Inventory(3);
    expect(inv.add('iron', 2)).toBe(2);
    expect(inv.add('silicon', 5)).toBe(1);
    expect(inv.count).toBe(3);
    expect(inv.free).toBe(0);
    expect(inv.add('iron')).toBe(0);
  });
  it('transfers as much as fits', () => {
    const pack = new Inventory(20), hold = new Inventory(3);
    pack.add('iron', 2);
    pack.add('moonglass', 2);
    expect(pack.transferAllTo(hold)).toBe(3);
    expect(hold.count).toBe(3);
    expect(pack.count).toBe(1);
  });
  it('loses a rounded-up fraction of each stack', () => {
    const inv = new Inventory();
    inv.add('iron', 5);
    inv.add('silicon', 1);
    expect(inv.loseFraction(0.25)).toBe(3);
    expect(inv.get('iron')).toBe(3);
    expect(inv.get('silicon')).toBe(0);
  });
  it('adds up value and describes itself', () => {
    const inv = new Inventory();
    expect(inv.summary()).toBe('Empty');
    inv.add('iron', 2);
    inv.add('moonglass', 1);
    expect(inv.value()).toBe(2 * 4 + 60);
    expect(inv.summary()).toBe('2 Iron · 1 Moon glass');
  });
  it('round-trips through JSON', () => {
    const inv = new Inventory(20);
    inv.add('copper', 4);
    const back = Inventory.fromJSON(20, JSON.parse(JSON.stringify(inv.toJSON())));
    expect(back.get('copper')).toBe(4);
    expect(back.capacity).toBe(20);
  });
  it('is unlimited by default', () => {
    const inv = new Inventory();
    expect(inv.add('iron', 10000)).toBe(10000);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/inventory/inventory.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`src/inventory/inventory.ts`:
```ts
import { resource } from '../data/resources';

export class Inventory {
  private items = new Map<string, number>();

  constructor(readonly capacity = Infinity) {}

  static fromJSON(capacity: number, data: Record<string, number>): Inventory {
    const inv = new Inventory(capacity);
    for (const [id, n] of Object.entries(data)) if (typeof n === 'number' && n > 0) inv.add(id, Math.floor(n));
    return inv;
  }

  get count(): number {
    let n = 0;
    for (const v of this.items.values()) n += v;
    return n;
  }

  get free(): number {
    return this.capacity - this.count;
  }

  get(id: string): number {
    return this.items.get(id) ?? 0;
  }

  add(id: string, n = 1): number {
    const k = Math.max(0, Math.min(n, this.free));
    if (k > 0) this.items.set(id, this.get(id) + k);
    return k;
  }

  remove(id: string, n: number): number {
    const k = Math.min(n, this.get(id));
    const left = this.get(id) - k;
    if (left > 0) this.items.set(id, left);
    else this.items.delete(id);
    return k;
  }

  entries(): [string, number][] {
    return [...this.items.entries()];
  }

  transferAllTo(other: Inventory): number {
    let moved = 0;
    for (const [id, n] of this.entries()) {
      const k = other.add(id, n);
      this.remove(id, k);
      moved += k;
      if (other.free <= 0) break;
    }
    return moved;
  }

  loseFraction(f: number): number {
    let lost = 0;
    for (const [id, n] of this.entries()) lost += this.remove(id, Math.ceil(n * f));
    return lost;
  }

  value(): number {
    let v = 0;
    for (const [id, n] of this.items) v += resource(id).value * n;
    return v;
  }

  clear(): void {
    this.items.clear();
  }

  summary(): string {
    const e = this.entries();
    return e.length ? e.map(([id, n]) => `${n} ${resource(id).name}`).join(' · ') : 'Empty';
  }

  toJSON(): Record<string, number> {
    return Object.fromEntries(this.items);
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add inventory"
```

---

### Task 13: Ore placement

**Files:**
- Create: `src/world/ore.ts`
- Test: `tests/world/ore.test.ts`

**Interfaces:**
- Consumes: `hash3`, `mulberry32` (Task 1); `Planet`, `Tier`, `TUNING` (Task 2).
- Produces:
  - `interface OreLump { id: string; x: number; y: number; z: number; radius: number; tier: Tier; resourceId: string; total: number; left: number; progress: number; pebbles: { x: number; y: number; z: number }[] }`. `id` is `"rx:rz:i"`; `y` is the lump centre; `radius` is `0.9 + tier × 0.3`.
  - `regionOf(planet, x, z): { rx: number; rz: number }` (176 m cells centred on the pad)
  - `generateRegion(planet, rx, rz): OreLump[]`
  - `class OreField { constructor(planet: Planet, mined?: Record<string, number>); ensureAround(x: number, z: number): OreLump[]; all(): OreLump[]; get(id: string): OreLump | undefined; nearby(x: number, y: number, z: number, r: number): OreLump[]; recordMined(l: OreLump): void; minedRecord(): Record<string, number> }`. `ensureAround` generates the 3×3 regions around a point once and returns only the lumps that are new. Lumps recorded with 0 left are never returned.

How placement works:
- Each region places 18 lumps at random points, using `mulberry32(hash3(rx, rz, seed) * 2³²)`.
- Points closer than `padRadius + 6` m to the pad are moved.
- Score: `0.55 × min(1, distance to pad ÷ 200) + 0.3 × height (0 at the lowest terrain, 1 at the highest) + 0.25 × random`.
- The 3 highest scores are rare, the next 6 uncommon, the rest common.

- [ ] **Step 1: Write the failing test**

`tests/world/ore.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createPlanet } from '../../src/world/planet';
import { generateRegion, OreField, regionOf } from '../../src/world/ore';
import { TUNING as T } from '../../src/data/tuning';

const planet = createPlanet(4242, 'moon');

describe('generateRegion', () => {
  it('is deterministic', () => {
    expect(generateRegion(planet, 0, 0)).toEqual(generateRegion(planet, 0, 0));
  });
  it('makes 3 rare, 6 uncommon and 9 common lumps', () => {
    const lumps = generateRegion(planet, 1, -2);
    expect(lumps.length).toBe(18);
    expect(lumps.filter((l) => l.tier === 2).length).toBe(3);
    expect(lumps.filter((l) => l.tier === 1).length).toBe(6);
  });
  it('buries each tier at its depth with its unit count', () => {
    for (const l of generateRegion(planet, 0, 0)) {
      const depth = planet.height(l.x, l.z) - l.y;
      const [d0, d1] = T.ore.depth[l.tier];
      const [u0, u1] = T.ore.units[l.tier];
      expect(depth).toBeGreaterThanOrEqual(d0);
      expect(depth).toBeLessThanOrEqual(d1);
      expect(l.total).toBeGreaterThanOrEqual(u0);
      expect(l.total).toBeLessThanOrEqual(u1);
      expect(l.left).toBe(l.total);
      expect(l.resourceId).toBe(planet.type.resources[l.tier]);
      expect(l.pebbles.length).toBe(T.ore.pebbles[l.tier]);
    }
  });
  it('keeps the pad clear', () => {
    for (const l of generateRegion(planet, 0, 0)) {
      expect(Math.hypot(l.x - planet.pad.x, l.z - planet.pad.z)).toBeGreaterThanOrEqual(planet.type.padRadius + 6);
    }
  });
  it('puts rare ore farther from the pad on average', () => {
    let rare = 0, common = 0, nr = 0, nc = 0;
    for (let s = 1; s <= 20; s++) {
      const p = createPlanet(s, 'moon');
      for (const l of generateRegion(p, 0, 0)) {
        const d = Math.hypot(l.x - p.pad.x, l.z - p.pad.z);
        if (l.tier === 2) { rare += d; nr++; }
        if (l.tier === 0) { common += d; nc++; }
      }
    }
    expect(rare / nr).toBeGreaterThan(common / nc);
  });
});

describe('regionOf', () => {
  it('centres region 0,0 on the pad', () => {
    expect(regionOf(planet, planet.pad.x, planet.pad.z)).toEqual({ rx: 0, rz: 0 });
    expect(regionOf(planet, planet.pad.x + 100, planet.pad.z)).toEqual({ rx: 1, rz: 0 });
  });
});

describe('OreField', () => {
  it('generates each region once', () => {
    const f = new OreField(planet);
    expect(f.ensureAround(planet.pad.x, planet.pad.z).length).toBe(9 * 18);
    expect(f.ensureAround(planet.pad.x + 10, planet.pad.z).length).toBe(0);
    expect(f.all().length).toBe(9 * 18);
  });
  it('remembers mined lumps', () => {
    const f = new OreField(planet);
    f.ensureAround(planet.pad.x, planet.pad.z);
    const lump = f.all()[0];
    lump.left = 0;
    f.recordMined(lump);
    const g = new OreField(planet, f.minedRecord());
    g.ensureAround(planet.pad.x, planet.pad.z);
    expect(g.get(lump.id)).toBeUndefined();
    const other = f.all()[1];
    other.left = 2;
    f.recordMined(other);
    const h = new OreField(planet, f.minedRecord());
    h.ensureAround(planet.pad.x, planet.pad.z);
    expect(h.get(other.id)?.left).toBe(2);
  });
  it('finds lumps nearby', () => {
    const f = new OreField(planet);
    f.ensureAround(planet.pad.x, planet.pad.z);
    const l = f.all()[5];
    expect(f.nearby(l.x, l.y, l.z, 1).map((n) => n.id)).toContain(l.id);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/world/ore.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`src/world/ore.ts`:
```ts
import { hash3, mulberry32 } from '../core/random';
import type { Tier } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import type { Planet } from './planet';

export interface OreLump {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  tier: Tier;
  resourceId: string;
  total: number;
  left: number;
  progress: number;
  pebbles: { x: number; y: number; z: number }[];
}

const O = T.ore;

export function regionOf(planet: Planet, x: number, z: number): { rx: number; rz: number } {
  return {
    rx: Math.floor((x - planet.pad.x) / O.regionSize + 0.5),
    rz: Math.floor((z - planet.pad.z) / O.regionSize + 0.5),
  };
}

export function generateRegion(planet: Planet, rx: number, rz: number): OreLump[] {
  const rand = mulberry32(Math.floor(hash3(rx, rz, planet.seed) * 4294967296));
  const between = (a: number, b: number) => a + rand() * (b - a);
  const cx = planet.pad.x + rx * O.regionSize, cz = planet.pad.z + rz * O.regionSize;
  const keepOut = planet.type.padRadius + 6;
  const spots: { x: number; z: number; score: number }[] = [];
  for (let i = 0; i < O.perRegion; i++) {
    let x = 0, z = 0;
    do {
      x = cx + (rand() - 0.5) * O.regionSize;
      z = cz + (rand() - 0.5) * O.regionSize;
    } while (Math.hypot(x - planet.pad.x, z - planet.pad.z) < keepOut);
    const dist = Math.min(1, Math.hypot(x - planet.pad.x, z - planet.pad.z) / 200);
    const high = (planet.rawHeight(x, z) / planet.type.amp + 1) / 2;
    spots.push({ x, z, score: dist * 0.55 + high * 0.3 + rand() * 0.25 });
  }
  const order = spots.map((_, i) => i).sort((a, b) => spots[b].score - spots[a].score);
  const tierOf = new Map<number, Tier>();
  order.forEach((idx, rank) => tierOf.set(idx, rank < 3 ? 2 : rank < 9 ? 1 : 0));

  return spots.map((s, i) => {
    const tier = tierOf.get(i)!;
    const [d0, d1] = O.depth[tier];
    const [u0, u1] = O.units[tier];
    const ground = planet.height(s.x, s.z);
    const total = Math.floor(between(u0, u1 + 1 - 1e-9));
    const pebbles: OreLump['pebbles'] = [];
    for (let k = 0; k < O.pebbles[tier]; k++) {
      const a = rand() * Math.PI * 2, r = 0.6 + rand() * 1.9;
      const px = s.x + Math.cos(a) * r, pz = s.z + Math.sin(a) * r;
      pebbles.push({ x: px, y: planet.height(px, pz), z: pz });
    }
    return {
      id: `${rx}:${rz}:${i}`,
      x: s.x,
      y: ground - between(d0, d1),
      z: s.z,
      radius: 0.9 + tier * 0.3,
      tier,
      resourceId: planet.type.resources[tier],
      total,
      left: total,
      progress: 0,
      pebbles,
    };
  });
}

export class OreField {
  private lumps = new Map<string, OreLump>();
  private regions = new Set<string>();
  private mined: Record<string, number>;

  constructor(private planet: Planet, mined: Record<string, number> = {}) {
    this.mined = { ...mined };
  }

  ensureAround(x: number, z: number): OreLump[] {
    const { rx, rz } = regionOf(this.planet, x, z);
    const fresh: OreLump[] = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${rx + dx}:${rz + dz}`;
        if (this.regions.has(key)) continue;
        this.regions.add(key);
        for (const l of generateRegion(this.planet, rx + dx, rz + dz)) {
          const left = this.mined[l.id];
          if (left !== undefined) {
            if (left <= 0) continue;
            l.left = Math.min(l.total, left);
          }
          this.lumps.set(l.id, l);
          fresh.push(l);
        }
      }
    return fresh;
  }

  all(): OreLump[] {
    return [...this.lumps.values()];
  }

  get(id: string): OreLump | undefined {
    return this.lumps.get(id);
  }

  nearby(x: number, y: number, z: number, r: number): OreLump[] {
    const out: OreLump[] = [];
    for (const l of this.lumps.values()) if (Math.hypot(l.x - x, l.y - y, l.z - z) <= r + l.radius) out.push(l);
    return out;
  }

  recordMined(l: OreLump): void {
    this.mined[l.id] = l.left;
    if (l.left <= 0) this.lumps.delete(l.id);
  }

  minedRecord(): Record<string, number> {
    return { ...this.mined };
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add seeded ore placement"
```

---

### Task 14: Dig tool

**Files:**
- Create: `src/mining/digTool.ts`
- Test: `tests/mining/digTool.test.ts`

**Interfaces:**
- Consumes: `Carve` (Task 3), `TUNING`, `Inventory` (Task 12), `OreLump` (Task 13).
- Produces:
  - `interface DigHit { point: Vector3; dir: Vector3 }` (the laser's hit point and its unit direction)
  - `type DigEvent = { type: 'carve'; carve: Carve } | { type: 'mined'; lump: OreLump; resourceId: string; depleted: boolean } | { type: 'packFull' } | { type: 'tooDeep' }`
  - `class DigTool { tick(dt: number, active: boolean, hit: DigHit | null, ctx: { lumps: OreLump[]; pack: Inventory; surfaceHeight: number }): DigEvent[]; centre(hit: DigHit): Vector3 }`

Rules:
- The carve centre is `point + dir × 0.45`.
- While active, the tool carves every `dig.interval`.
- A lump within `lump.radius + dig.radius` of the centre gains `dt` of progress. Each `ore.unitTime[tier]` of progress moves one unit to the pack.
- `packFull` is emitted when a lump is in reach but the pack has no room.
- `tooDeep` replaces the carve when the centre is more than `dig.maxDepth` below the surface.

- [ ] **Step 1: Write the failing test**

`tests/mining/digTool.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DigTool } from '../../src/mining/digTool';
import { Inventory } from '../../src/inventory/inventory';
import type { OreLump } from '../../src/world/ore';

const hit = { point: new Vector3(0, 0, 0), dir: new Vector3(0, -1, 0) };
const lump = (over: Partial<OreLump> = {}): OreLump => ({
  id: '0:0:0', x: 0, y: -1.5, z: 0, radius: 0.9, tier: 0, resourceId: 'iron',
  total: 3, left: 3, progress: 0, pebbles: [], ...over,
});

describe('DigTool', () => {
  it('carves on an interval while active', () => {
    const t = new DigTool();
    const ctx = { lumps: [], pack: new Inventory(20), surfaceHeight: 0 };
    let carves = 0;
    for (let i = 0; i < 100; i++) carves += t.tick(0.01, true, hit, ctx).filter((e) => e.type === 'carve').length;
    expect(carves).toBe(9);
    expect(t.tick(0.5, false, hit, ctx)).toEqual([]);
  });
  it('carves just past the hit point', () => {
    const t = new DigTool();
    const ev = t.tick(0.2, true, hit, { lumps: [], pack: new Inventory(20), surfaceHeight: 0 });
    const c = ev.find((e) => e.type === 'carve');
    expect(c?.type === 'carve' && c.carve).toMatchObject({ x: 0, y: -0.45, z: 0, r: 1.3 });
  });
  it('mines units from a lump in reach', () => {
    const t = new DigTool();
    const l = lump();
    const pack = new Inventory(20);
    const mined: string[] = [];
    for (let i = 0; i < 130; i++) {
      for (const e of t.tick(0.01, true, hit, { lumps: [l], pack, surfaceHeight: 0 })) if (e.type === 'mined') mined.push(e.resourceId);
    }
    expect(mined).toEqual(['iron', 'iron', 'iron']);
    expect(l.left).toBe(0);
    expect(pack.get('iron')).toBe(3);
  });
  it('reports the last unit as depleting the lump', () => {
    const t = new DigTool();
    const l = lump({ left: 1 });
    const ev = t.tick(0.5, true, hit, { lumps: [l], pack: new Inventory(20), surfaceHeight: 0 });
    expect(ev.find((e) => e.type === 'mined')).toMatchObject({ depleted: true });
  });
  it('stops when the pack is full', () => {
    const t = new DigTool();
    const pack = new Inventory(1);
    pack.add('iron');
    const ev = t.tick(0.5, true, hit, { lumps: [lump()], pack, surfaceHeight: 0 });
    expect(ev.some((e) => e.type === 'packFull')).toBe(true);
    expect(ev.some((e) => e.type === 'mined')).toBe(false);
  });
  it('ignores lumps out of reach', () => {
    const t = new DigTool();
    const ev = t.tick(0.5, true, hit, { lumps: [lump({ y: -10 })], pack: new Inventory(20), surfaceHeight: 0 });
    expect(ev.some((e) => e.type === 'mined')).toBe(false);
  });
  it('refuses to dig too deep', () => {
    const t = new DigTool();
    const deep = { point: new Vector3(0, -70, 0), dir: new Vector3(0, -1, 0) };
    const ev = t.tick(0.2, true, deep, { lumps: [], pack: new Inventory(20), surfaceHeight: 0 });
    expect(ev.map((e) => e.type)).toEqual(['tooDeep']);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/mining/digTool.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`src/mining/digTool.ts`:
```ts
import { Vector3 } from 'three';
import { TUNING as T } from '../data/tuning';
import type { Inventory } from '../inventory/inventory';
import type { OreLump } from '../world/ore';
import type { Carve } from '../world/terrain/edits';

export interface DigHit {
  point: Vector3;
  dir: Vector3;
}

export type DigEvent =
  | { type: 'carve'; carve: Carve }
  | { type: 'mined'; lump: OreLump; resourceId: string; depleted: boolean }
  | { type: 'packFull' }
  | { type: 'tooDeep' };

export class DigTool {
  private timer = 0;

  centre(hit: DigHit): Vector3 {
    return hit.point.clone().addScaledVector(hit.dir, 0.45);
  }

  tick(dt: number, active: boolean, hit: DigHit | null, ctx: { lumps: OreLump[]; pack: Inventory; surfaceHeight: number }): DigEvent[] {
    if (!active || !hit) {
      this.timer = 0;
      return [];
    }
    const events: DigEvent[] = [];
    const c = this.centre(hit);
    this.timer += dt;
    while (this.timer >= T.dig.interval) {
      this.timer -= T.dig.interval;
      if (c.y < ctx.surfaceHeight - T.dig.maxDepth) {
        events.push({ type: 'tooDeep' });
        this.timer = 0;
        break;
      }
      events.push({ type: 'carve', carve: { x: c.x, y: c.y, z: c.z, r: T.dig.radius } });
    }
    let full = false;
    for (const l of ctx.lumps) {
      if (l.left <= 0 || Math.hypot(l.x - c.x, l.y - c.y, l.z - c.z) > l.radius + T.dig.radius) continue;
      if (ctx.pack.free <= 0) {
        full = true;
        continue;
      }
      l.progress += dt;
      const unit = T.ore.unitTime[l.tier];
      while (l.progress >= unit && l.left > 0) {
        if (ctx.pack.free <= 0) {
          full = true;
          break;
        }
        l.progress -= unit;
        l.left--;
        ctx.pack.add(l.resourceId);
        events.push({ type: 'mined', lump: l, resourceId: l.resourceId, depleted: l.left === 0 });
      }
    }
    if (full) events.push({ type: 'packFull' });
    return events;
  }
}
```

Check against the first test: 100 ticks of 0.01 s add up to 1.0 s. That gives 9 carves at 0.11 s each (0.99 s).

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add dig tool with mining progress"
```

---

### Task 15: Scanner

**Files:**
- Create: `src/mining/scanner.ts`
- Test: `tests/mining/scanner.test.ts`

**Interfaces:**
- Consumes: `TUNING`, `OreLump`.
- Produces:
  - `interface ScanResult { counts: [number, number, number]; lumps: OreLump[] }` (`counts[tier]`)
  - `class Scanner { scan(origin: Vector3, lumps: OreLump[], now: number): ScanResult | null; isRevealed(id: string, now: number): boolean; ready(now: number): boolean; pulseState(now: number): { origin: Vector3; radius: number; alpha: number } | null }`. `scan` returns null during the cooldown.
- A lump at distance `d` is revealed from `now + d ÷ scan.radius × scan.pulseSeconds`, when the pulse ring reaches it, for `scan.revealSeconds`.

- [ ] **Step 1: Write the failing test**

`tests/mining/scanner.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Scanner } from '../../src/mining/scanner';
import type { OreLump } from '../../src/world/ore';

const at = (id: string, x: number, tier: 0 | 1 | 2, left = 5): OreLump => ({
  id, x, y: 0, z: 0, radius: 1, tier, resourceId: 'iron', total: 5, left, progress: 0, pebbles: [],
});

describe('Scanner', () => {
  const lumps = [at('a', 10, 0), at('b', 30, 2), at('c', 59, 1), at('d', 80, 2), at('e', 5, 0, 0)];
  it('counts lumps in range by tier, skipping empty ones', () => {
    const r = new Scanner().scan(new Vector3(), lumps, 0)!;
    expect(r.counts).toEqual([1, 1, 1]);
    expect(r.lumps.map((l) => l.id).sort()).toEqual(['a', 'b', 'c']);
  });
  it('reveals lumps when the pulse reaches them, for 15 seconds', () => {
    const s = new Scanner();
    s.scan(new Vector3(), lumps, 100);
    expect(s.isRevealed('b', 100)).toBe(false);
    expect(s.isRevealed('b', 100.7)).toBe(true);
    expect(s.isRevealed('b', 115.6)).toBe(true);
    expect(s.isRevealed('b', 115.7)).toBe(false);
    expect(s.isRevealed('d', 101)).toBe(false);
  });
  it('has a cooldown', () => {
    const s = new Scanner();
    expect(s.scan(new Vector3(), lumps, 0)).not.toBeNull();
    expect(s.ready(2)).toBe(false);
    expect(s.scan(new Vector3(), lumps, 2)).toBeNull();
    expect(s.scan(new Vector3(), lumps, 3)).not.toBeNull();
  });
  it('animates a pulse ring', () => {
    const s = new Scanner();
    expect(s.pulseState(0)).toBeNull();
    s.scan(new Vector3(), lumps, 0);
    expect(s.pulseState(0.65)?.radius).toBeCloseTo(30, 6);
    expect(s.pulseState(1.4)).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/mining/scanner.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`src/mining/scanner.ts`:
```ts
import { Vector3 } from 'three';
import { TUNING as T } from '../data/tuning';
import type { OreLump } from '../world/ore';

export interface ScanResult {
  counts: [number, number, number];
  lumps: OreLump[];
}

const S = T.scan;

export class Scanner {
  private last = -Infinity;
  private reveal = new Map<string, { from: number; until: number }>();
  private pulse: { origin: Vector3; start: number } | null = null;

  ready(now: number): boolean {
    return now - this.last >= S.cooldown;
  }

  scan(origin: Vector3, lumps: OreLump[], now: number): ScanResult | null {
    if (!this.ready(now)) return null;
    this.last = now;
    this.pulse = { origin: origin.clone(), start: now };
    const counts: [number, number, number] = [0, 0, 0];
    const found: OreLump[] = [];
    for (const l of lumps) {
      if (l.left <= 0) continue;
      const d = Math.hypot(l.x - origin.x, l.y - origin.y, l.z - origin.z);
      if (d > S.radius) continue;
      counts[l.tier]++;
      found.push(l);
      const from = now + (d / S.radius) * S.pulseSeconds;
      this.reveal.set(l.id, { from, until: from + S.revealSeconds });
    }
    return { counts, lumps: found };
  }

  isRevealed(id: string, now: number): boolean {
    const r = this.reveal.get(id);
    return !!r && now >= r.from && now < r.until;
  }

  pulseState(now: number): { origin: Vector3; radius: number; alpha: number } | null {
    if (!this.pulse) return null;
    const t = (now - this.pulse.start) / S.pulseSeconds;
    if (t < 0 || t > 1) return null;
    return { origin: this.pulse.origin, radius: t * S.radius, alpha: 1 - t };
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add ore scanner"
```

---

### Task 16: Escape and docking timeline

**Files:**
- Create: `src/scenes/docking.ts`
- Test: `tests/scenes/docking.test.ts`

**Interfaces:**
- Consumes: `TUNING`.
- Produces:
  - `DOCK_PORT: Vector3` (offset of the docking port below the mothership centre: `(0, -7.3, 0)`)
  - `mothershipPositionFor(start: Vector3): Vector3` (`start + (10, 70, -30)`)
  - `escapeProgress(altitude: number): number` (0..1, altitude above the ground ÷ 150)
  - `hasEscaped(altitude: number, climb: number): boolean`
  - `interface DockPose { pos: Vector3; camPos: Vector3; camLook: Vector3; bayLocked: boolean; spaceMix: number }`
  - `dockingPose(t: number, start: Vector3, camStart: Vector3, mother: Vector3): DockPose` where `t` is 0..1 (elapsed ÷ `dock.duration`)

Timeline:
- To 0.55, the lander arcs from `start` to 14 m below the port, swinging up to 10 m sideways.
- To 0.86, it rises into the port.
- After that it is held in the port.
- The camera moves to `mother + (62, -10, 22)` over the first half.
- `spaceMix` (sky fading to space) runs over the first 60%.
- The bay ring turns green after 0.9.

- [ ] **Step 1: Write the failing test**

`tests/scenes/docking.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DOCK_PORT, dockingPose, escapeProgress, hasEscaped, mothershipPositionFor } from '../../src/scenes/docking';

const start = new Vector3(5, 160, -3);
const cam = new Vector3(5, 166, 12);
const mother = mothershipPositionFor(start);
const port = mother.clone().add(DOCK_PORT);

describe('escape', () => {
  it('needs 150 m and a climb faster than 3 m/s', () => {
    expect(hasEscaped(151, 4)).toBe(true);
    expect(hasEscaped(151, 2)).toBe(false);
    expect(hasEscaped(140, 10)).toBe(false);
    expect(escapeProgress(75)).toBeCloseTo(0.5, 6);
    expect(escapeProgress(-3)).toBe(0);
    expect(escapeProgress(400)).toBe(1);
  });
});

describe('dockingPose', () => {
  it('starts at the lander and ends in the port', () => {
    expect(dockingPose(0, start, cam, mother).pos.distanceTo(start)).toBeLessThan(1e-6);
    expect(dockingPose(1, start, cam, mother).pos.distanceTo(port)).toBeLessThan(1e-6);
    expect(dockingPose(0.9, start, cam, mother).pos.distanceTo(port)).toBeLessThan(1e-6);
  });
  it('moves without jumps', () => {
    let prev = dockingPose(0, start, cam, mother).pos;
    for (let i = 1; i <= 400; i++) {
      const p = dockingPose(i / 400, start, cam, mother).pos;
      expect(p.distanceTo(prev)).toBeLessThan(1.5);
      prev = p;
    }
  });
  it('locks the bay and fades to space', () => {
    expect(dockingPose(0.5, start, cam, mother).bayLocked).toBe(false);
    expect(dockingPose(0.95, start, cam, mother).bayLocked).toBe(true);
    expect(dockingPose(0, start, cam, mother).spaceMix).toBe(0);
    expect(dockingPose(0.7, start, cam, mother).spaceMix).toBe(1);
  });
  it('moves the camera to the side view', () => {
    const end = mother.clone().add(new Vector3(62, -10, 22));
    expect(dockingPose(0, start, cam, mother).camPos.distanceTo(cam)).toBeLessThan(1e-6);
    expect(dockingPose(0.6, start, cam, mother).camPos.distanceTo(end)).toBeLessThan(1e-6);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/scenes/docking.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`src/scenes/docking.ts`:
```ts
import { Vector3 } from 'three';
import { TUNING as T } from '../data/tuning';

export const DOCK_PORT = new Vector3(0, -7.3, 0);
const MOTHER_OFFSET = new Vector3(10, 70, -30);
const CAM_OFFSET = new Vector3(62, -10, 22);

export interface DockPose {
  pos: Vector3;
  camPos: Vector3;
  camLook: Vector3;
  bayLocked: boolean;
  spaceMix: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

export function mothershipPositionFor(start: Vector3): Vector3 {
  return start.clone().add(MOTHER_OFFSET);
}

export function escapeProgress(altitude: number): number {
  return clamp01(altitude / T.escape.altitude);
}

export function hasEscaped(altitude: number, climb: number): boolean {
  return altitude >= T.escape.altitude && climb > T.escape.minClimb;
}

export function dockingPose(t: number, start: Vector3, camStart: Vector3, mother: Vector3): DockPose {
  const port = mother.clone().add(DOCK_PORT);
  const below = port.clone().add(new Vector3(0, -14, 0));
  let pos: Vector3;
  if (t < 0.55) {
    const u = smooth(t / 0.55);
    pos = start.clone().lerp(below, u);
    pos.x += Math.sin(u * Math.PI) * 10;
  } else if (t < 0.86) {
    pos = below.clone().lerp(port, smooth((t - 0.55) / 0.31));
  } else pos = port;
  const camPos = camStart.clone().lerp(mother.clone().add(CAM_OFFSET), smooth(t / 0.5));
  const camLook = pos.clone().lerp(mother, 0.4);
  return { pos, camPos, camLook, bayLocked: t > 0.9, spaceMix: smooth(t / 0.6) };
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add escape check and docking timeline"
```

---

### Task 17: Saving

**Files:**
- Create: `src/save/saveData.ts`, `src/save/saveStore.ts`
- Test: `tests/save/sample.ts`, `tests/save/saveData.test.ts`, `tests/save/saveStore.test.ts`

**Interfaces:**
- Consumes: `RESOURCES`, `PLANET_TYPE_IDS`, `PlanetTypeId` (Task 2), `Carve` (Task 3).
- Produces:
  - `SAVE_VERSION = 1`
  - `interface Vec3J { x: number; y: number; z: number }`
  - `type SavedState = 'landed' | 'onFoot' | 'docked'`
  - `interface SaveData { version: 1; savedAt: number; planet: { seed: number; typeId: PlanetTypeId }; state: SavedState; lander: { pos: Vec3J; yaw: number; fuel: number }; astronaut: { pos: Vec3J; yaw: number; o2: number } | null; pack: Record<string, number>; hold: Record<string, number>; bay: Record<string, number>; edits: Record<string, Carve[]>; mined: Record<string, Record<string, number>> }`. `edits` and `mined` are keyed by `planetKey`, so every visited planet keeps its holes and its mined lumps.
  - `planetKey(seed: number, typeId: PlanetTypeId): string` (`"moon:1234"`)
  - `validateSave(raw: unknown): SaveData | null`
  - `interface SaveBackend { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<void> }`; `class MemoryBackend implements SaveBackend`; `class IdbBackend implements SaveBackend { static open(): Promise<IdbBackend> }` (database `deepcore`, object store `kv`)
  - `class SaveStore { constructor(backend: SaveBackend | null); available: boolean; load(): Promise<{ data: SaveData | null; corrupt: boolean }>; save(d: SaveData): Promise<boolean> }`. The save key is `deepcore-save`. A corrupt save is copied to `deepcore-save-backup` before the game starts fresh.

Saves only happen when landed, on foot or docked. Flying is never saved, so loading never puts the player in mid-air.

- [ ] **Step 1: Write the failing tests**

`tests/save/sample.ts` (a shared fixture, not a test file):
```ts
import { planetKey, type SaveData } from '../../src/save/saveData';

export const sample = (): SaveData => ({
  version: 1,
  savedAt: 1700000000000,
  planet: { seed: 1234, typeId: 'moon' },
  state: 'onFoot',
  lander: { pos: { x: 1, y: 2, z: 3 }, yaw: 0.5, fuel: 80 },
  astronaut: { pos: { x: 4, y: 2, z: 6 }, yaw: 1, o2: 70 },
  pack: { iron: 3 },
  hold: { moonglass: 1 },
  bay: {},
  edits: { [planetKey(1234, 'moon')]: [{ x: 1, y: 0, z: 1, r: 1.3 }] },
  mined: { [planetKey(1234, 'moon')]: { '0:0:3': 0 } },
});
```

`tests/save/saveData.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { validateSave } from '../../src/save/saveData';
import { sample } from './sample';

describe('validateSave', () => {
  it('accepts a good save', () => {
    expect(validateSave(JSON.parse(JSON.stringify(sample())))).toEqual(sample());
  });
  it('rejects junk and other versions', () => {
    expect(validateSave(null)).toBeNull();
    expect(validateSave('save')).toBeNull();
    expect(validateSave({ ...sample(), version: 2 })).toBeNull();
  });
  it('rejects unknown resources and bad numbers', () => {
    expect(validateSave({ ...sample(), pack: { gold: 3 } })).toBeNull();
    expect(validateSave({ ...sample(), hold: { iron: -1 } })).toBeNull();
    expect(validateSave({ ...sample(), lander: { pos: { x: NaN, y: 0, z: 0 }, yaw: 0, fuel: 1 } })).toBeNull();
    expect(validateSave({ ...sample(), planet: { seed: 1, typeId: 'sun' } })).toBeNull();
    expect(validateSave({ ...sample(), state: 'flying' })).toBeNull();
    expect(validateSave({ ...sample(), edits: { 'moon:1': [{ x: 1, y: 2, z: 'a', r: 1 }] } })).toBeNull();
  });
  it('allows a missing astronaut', () => {
    expect(validateSave({ ...sample(), state: 'landed', astronaut: null })?.astronaut).toBeNull();
  });
});
```

`tests/save/saveStore.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { MemoryBackend, SaveStore } from '../../src/save/saveStore';
import { sample } from './sample';

describe('SaveStore', () => {
  it('round-trips a save, terrain edits included', async () => {
    const store = new SaveStore(new MemoryBackend());
    expect(await store.load()).toEqual({ data: null, corrupt: false });
    expect(await store.save(sample())).toBe(true);
    const { data, corrupt } = await store.load();
    expect(corrupt).toBe(false);
    expect(data).toEqual(sample());
    expect(data?.edits['moon:1234'][0].r).toBe(1.3);
  });
  it('backs up a corrupt save and starts fresh', async () => {
    const backend = new MemoryBackend();
    await backend.set('deepcore-save', { version: 99 });
    const store = new SaveStore(backend);
    expect(await store.load()).toEqual({ data: null, corrupt: true });
    expect(await backend.get('deepcore-save-backup')).toEqual({ version: 99 });
  });
  it('works without a backend', async () => {
    const store = new SaveStore(null);
    expect(store.available).toBe(false);
    expect(await store.load()).toEqual({ data: null, corrupt: false });
    expect(await store.save(sample())).toBe(false);
  });
  it('reports a failing backend as a failed save', async () => {
    const store = new SaveStore({ get: async () => undefined, set: async () => { throw new Error('quota'); } });
    expect(await store.save(sample())).toBe(false);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/save`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement**

`src/save/saveData.ts`:
```ts
import { PLANET_TYPE_IDS, type PlanetTypeId } from '../data/planetTypes';
import { RESOURCES } from '../data/resources';
import type { Carve } from '../world/terrain/edits';

export const SAVE_VERSION = 1;

export interface Vec3J {
  x: number;
  y: number;
  z: number;
}

export type SavedState = 'landed' | 'onFoot' | 'docked';

export interface SaveData {
  version: 1;
  savedAt: number;
  planet: { seed: number; typeId: PlanetTypeId };
  state: SavedState;
  lander: { pos: Vec3J; yaw: number; fuel: number };
  astronaut: { pos: Vec3J; yaw: number; o2: number } | null;
  pack: Record<string, number>;
  hold: Record<string, number>;
  bay: Record<string, number>;
  edits: Record<string, Carve[]>;
  mined: Record<string, Record<string, number>>;
}

export function planetKey(seed: number, typeId: PlanetTypeId): string {
  return `${typeId}:${seed}`;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const vec = (v: unknown): v is Vec3J => isObj(v) && num(v.x) && num(v.y) && num(v.z);
const items = (v: unknown): v is Record<string, number> =>
  isObj(v) && Object.entries(v).every(([k, n]) => k in RESOURCES && num(n) && n >= 0 && Number.isInteger(n));
const carves = (v: unknown): v is Carve[] =>
  Array.isArray(v) && v.every((c) => isObj(c) && num(c.x) && num(c.y) && num(c.z) && num(c.r) && c.r > 0);

export function validateSave(raw: unknown): SaveData | null {
  if (!isObj(raw) || raw.version !== SAVE_VERSION || !num(raw.savedAt)) return null;
  const p = raw.planet;
  if (!isObj(p) || !num(p.seed) || !(PLANET_TYPE_IDS as readonly unknown[]).includes(p.typeId)) return null;
  if (raw.state !== 'landed' && raw.state !== 'onFoot' && raw.state !== 'docked') return null;
  const l = raw.lander;
  if (!isObj(l) || !vec(l.pos) || !num(l.yaw) || !num(l.fuel)) return null;
  const a = raw.astronaut;
  if (a !== null && !(isObj(a) && vec(a.pos) && num(a.yaw) && num(a.o2))) return null;
  if (raw.state === 'onFoot' && a === null) return null;
  if (!items(raw.pack) || !items(raw.hold) || !items(raw.bay)) return null;
  if (!isObj(raw.edits) || !Object.values(raw.edits).every(carves)) return null;
  if (!isObj(raw.mined) || !Object.values(raw.mined).every((m) => isObj(m) && Object.values(m).every(num))) return null;
  return raw as unknown as SaveData;
}
```

`src/save/saveStore.ts`:
```ts
import { validateSave, type SaveData } from './saveData';

const KEY = 'deepcore-save';
const BACKUP_KEY = 'deepcore-save-backup';

export interface SaveBackend {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export class MemoryBackend implements SaveBackend {
  private map = new Map<string, unknown>();
  async get(key: string): Promise<unknown> {
    const v = this.map.get(key);
    return v === undefined ? undefined : structuredClone(v);
  }
  async set(key: string, value: unknown): Promise<void> {
    this.map.set(key, structuredClone(value));
  }
}

export class IdbBackend implements SaveBackend {
  private constructor(private db: IDBDatabase) {}

  static open(): Promise<IdbBackend> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is not available'));
        return;
      }
      const req = indexedDB.open('deepcore', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(new IdbBackend(req.result));
      req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
      req.onblocked = () => reject(new Error('IndexedDB open blocked'));
    });
  }

  get(key: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const req = this.db.transaction('kv', 'readonly').objectStore('kv').get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  set(key: string, value: unknown): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Save aborted'));
    });
  }
}

export class SaveStore {
  constructor(private backend: SaveBackend | null) {}

  get available(): boolean {
    return this.backend !== null;
  }

  async load(): Promise<{ data: SaveData | null; corrupt: boolean }> {
    if (!this.backend) return { data: null, corrupt: false };
    let raw: unknown;
    try {
      raw = await this.backend.get(KEY);
    } catch (err) {
      console.warn('Could not read the save.', err);
      return { data: null, corrupt: false };
    }
    if (raw === undefined || raw === null) return { data: null, corrupt: false };
    const data = validateSave(raw);
    if (data) return { data, corrupt: false };
    try {
      await this.backend.set(BACKUP_KEY, raw);
    } catch (err) {
      console.warn('Could not back up the corrupt save.', err);
    }
    return { data: null, corrupt: true };
  }

  async save(d: SaveData): Promise<boolean> {
    if (!this.backend) return false;
    try {
      await this.backend.set(KEY, JSON.parse(JSON.stringify(d)));
      return true;
    } catch (err) {
      console.warn('Save failed.', err);
      return false;
    }
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add save data validation and IndexedDB save store"
```

---

### Task 18: HUD

**Files:**
- Create: `src/ui/format.ts`, `src/ui/hud.ts`, `src/ui/hud.css`
- Test: `tests/ui/format.test.ts`

**Interfaces:**
- Consumes: `TUNING`.
- Produces:
  - `interface Readout { label: string; value: string; ok: boolean | null }` (`null` means neutral, no colour)
  - `flightReadouts(f: { altitude: number; down: number; side: number; tilt: number; slope: number | null; fuel: number }): Readout[]`
  - `navAngleDeg(from: { x: number; z: number }, yaw: number, to: { x: number; z: number }): number` (−180..180, 0 straight ahead, positive to the right)
  - `formatDistance(m: number): string`
  - `interface HudModel { planet: string; mode: 'flight' | 'landed' | 'foot' | 'none'; readouts: Readout[]; escape: number | null; o2: number | null; jet: number | null; pack: string; hold: string; value: string; nav: { label: string; angle: number; distance: string } | null; hint: string; labels: { x: number; y: number; text: string; color: string }[]; crosshair: boolean }`
  - `interface MessageAction { label: string; onClick?: () => void }`
  - `class Hud { constructor(root: HTMLElement); update(m: HudModel): void; toast(text: string): void; message(title: string, body: string, kind: 'info' | 'good' | 'bad', actions?: MessageAction[]): void; hideMessage(): void; messageOpen: boolean; fatal(text: string): void }`

`down` is the downward speed: positive when falling. The slope readout is only shown within 25 m of the ground; the game passes `null` above that.

- [ ] **Step 1: Write the failing test**

`tests/ui/format.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { flightReadouts, formatDistance, navAngleDeg } from '../../src/ui/format';

describe('flightReadouts', () => {
  it('marks safe and unsafe values', () => {
    const r = flightReadouts({ altitude: 12.4, down: 4, side: 1, tilt: 3, slope: 30, fuel: 50 });
    const by = Object.fromEntries(r.map((x) => [x.label, x]));
    expect(by['Altitude']).toEqual({ label: 'Altitude', value: '12 m', ok: null });
    expect(by['Down speed'].ok).toBe(false);
    expect(by['Side speed'].ok).toBe(true);
    expect(by['Tilt'].value).toBe('3°');
    expect(by['Slope'].ok).toBe(false);
    expect(by['Fuel'].value).toBe('50%');
  });
  it('shows a dash for slope when too high to measure', () => {
    const r = flightReadouts({ altitude: 80, down: 0, side: 0, tilt: 0, slope: null, fuel: 10 });
    const slope = r.find((x) => x.label === 'Slope')!;
    expect(slope).toEqual({ label: 'Slope', value: '–', ok: null });
    expect(r.find((x) => x.label === 'Fuel')!.ok).toBe(false);
  });
});

describe('navAngleDeg', () => {
  it('is relative to the facing direction', () => {
    expect(navAngleDeg({ x: 0, z: 0 }, 0, { x: 0, z: -10 })).toBeCloseTo(0, 6);
    expect(navAngleDeg({ x: 0, z: 0 }, 0, { x: 10, z: 0 })).toBeCloseTo(90, 6);
    expect(navAngleDeg({ x: 0, z: 0 }, 0, { x: -10, z: 0 })).toBeCloseTo(-90, 6);
    expect(navAngleDeg({ x: 0, z: 0 }, Math.PI / 2, { x: -10, z: 0 })).toBeCloseTo(0, 6);
    expect(Math.abs(navAngleDeg({ x: 0, z: 0 }, 0, { x: 0, z: 10 }))).toBeCloseTo(180, 6);
  });
});

describe('formatDistance', () => {
  it('uses metres then kilometres', () => {
    expect(formatDistance(42.4)).toBe('42 m');
    expect(formatDistance(1530)).toBe('1.5 km');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/ui/format.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement the formatters**

`src/ui/format.ts`:
```ts
import { TUNING as T } from '../data/tuning';

export interface Readout {
  label: string;
  value: string;
  ok: boolean | null;
}

export function flightReadouts(f: { altitude: number; down: number; side: number; tilt: number; slope: number | null; fuel: number }): Readout[] {
  const M = T.landing;
  return [
    { label: 'Altitude', value: `${Math.max(0, f.altitude).toFixed(0)} m`, ok: null },
    { label: 'Down speed', value: `${f.down.toFixed(1)} m/s`, ok: f.down < M.maxDown },
    { label: 'Side speed', value: `${f.side.toFixed(1)} m/s`, ok: f.side < M.maxSide },
    { label: 'Tilt', value: `${f.tilt.toFixed(0)}°`, ok: f.tilt < M.maxTilt },
    f.slope === null
      ? { label: 'Slope', value: '–', ok: null }
      : { label: 'Slope', value: `${f.slope.toFixed(0)}°`, ok: f.slope < M.maxSlope },
    { label: 'Fuel', value: `${f.fuel.toFixed(0)}%`, ok: f.fuel > 15 },
  ];
}

export function navAngleDeg(from: { x: number; z: number }, yaw: number, to: { x: number; z: number }): number {
  let a = Math.atan2(to.x - from.x, -(to.z - from.z)) + yaw;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return (a * 180) / Math.PI;
}

export function formatDistance(m: number): string {
  return m < 1000 ? `${m.toFixed(0)} m` : `${(m / 1000).toFixed(1)} km`;
}
```

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Implement the DOM HUD** (checked by the build here and by the smoke test in Task 21)

`src/ui/hud.ts`:
```ts
import './hud.css';
import { TUNING as T } from '../data/tuning';
import type { Readout } from './format';

export interface HudModel {
  planet: string;
  mode: 'flight' | 'landed' | 'foot' | 'none';
  readouts: Readout[];
  escape: number | null;
  o2: number | null;
  jet: number | null;
  pack: string;
  hold: string;
  value: string;
  nav: { label: string; angle: number; distance: string } | null;
  hint: string;
  labels: { x: number; y: number; text: string; color: string }[];
  crosshair: boolean;
}

export interface MessageAction {
  label: string;
  onClick?: () => void;
}

const TEMPLATE = `
  <div class="hud-top">
    <div class="hud-panel" data-id="planet"></div>
    <div class="hud-panel hud-cargo">
      <span data-id="pack"></span><span data-id="hold"></span><span data-id="value"></span>
    </div>
  </div>
  <div class="hud-panel hud-instruments" data-id="instruments"></div>
  <div class="hud-panel hud-suit" data-id="suit">
    <label>Oxygen <span data-id="o2"></span></label><div class="hud-bar"><i data-id="o2bar"></i></div>
    <label>Jetpack</label><div class="hud-bar hud-jet"><i data-id="jetbar"></i></div>
  </div>
  <div class="hud-escape" data-id="escape"><div class="hud-bar"><i data-id="escapebar"></i></div><span>Escape velocity</span></div>
  <div class="hud-nav" data-id="nav"><b data-id="navarrow">▲</b><span data-id="navtext"></span></div>
  <div class="hud-hint" data-id="hint"></div>
  <div class="hud-crosshair" data-id="crosshair"></div>
  <div class="hud-labels" data-id="labels"></div>
  <div class="hud-toasts" data-id="toasts"></div>
  <div class="hud-message" data-id="message">
    <h2 data-id="msgtitle"></h2><p data-id="msgbody"></p><div class="hud-actions" data-id="msgactions"></div>
  </div>
`;

export class Hud {
  private el: Record<string, HTMLElement> = {};
  private cache = new Map<string, string>();
  private rows = new Map<string, { row: HTMLElement; value: HTMLElement }>();
  private labelPool: HTMLElement[] = [];
  private lastToast = new Map<string, number>();

  constructor(readonly root: HTMLElement) {
    root.classList.add('hud');
    root.innerHTML = TEMPLATE;
    root.querySelectorAll<HTMLElement>('[data-id]').forEach((e) => (this.el[e.dataset.id!] = e));
  }

  get messageOpen(): boolean {
    return this.el.message.classList.contains('open');
  }

  update(m: HudModel): void {
    this.text('planet', m.planet);
    this.text('pack', `Pack ${m.pack}`);
    this.text('hold', `Hold ${m.hold}`);
    this.text('value', m.value);
    this.show('instruments', m.mode === 'flight' || m.mode === 'landed');
    for (const r of m.readouts) this.readout(r);
    this.show('suit', m.o2 !== null);
    if (m.o2 !== null) {
      this.text('o2', `${m.o2.toFixed(0)}%`);
      this.el.o2bar.style.width = `${m.o2}%`;
      this.el.suit.classList.toggle('low', m.o2 < 25);
    }
    if (m.jet !== null) this.el.jetbar.style.width = `${m.jet}%`;
    this.show('escape', m.escape !== null);
    if (m.escape !== null) this.el.escapebar.style.width = `${(m.escape * 100).toFixed(1)}%`;
    this.show('nav', m.nav !== null);
    if (m.nav) {
      this.el.navarrow.style.transform = `rotate(${m.nav.angle.toFixed(0)}deg)`;
      this.text('navtext', `${m.nav.label} ${m.nav.distance}`);
    }
    this.text('hint', m.hint);
    this.show('crosshair', m.crosshair);
    this.labels(m.labels);
  }

  toast(text: string): void {
    const now = performance.now() / 1000;
    if (now - (this.lastToast.get(text) ?? -Infinity) < T.ui.toastCooldown) return;
    this.lastToast.set(text, now);
    const t = document.createElement('div');
    t.className = 'hud-toast';
    t.textContent = text;
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstElementChild!.remove();
    setTimeout(() => t.classList.add('gone'), 2600);
    setTimeout(() => t.remove(), 3200);
  }

  message(title: string, body: string, kind: 'info' | 'good' | 'bad', actions: MessageAction[] = [{ label: 'OK' }]): void {
    const box = this.el.message;
    box.className = `hud-message open ${kind}`;
    this.el.msgtitle.textContent = title;
    this.el.msgbody.textContent = body;
    this.el.msgactions.replaceChildren(
      ...actions.map((a) => {
        const b = document.createElement('button');
        b.textContent = a.label;
        b.addEventListener('click', () => {
          this.hideMessage();
          a.onClick?.();
        });
        return b;
      }),
    );
  }

  hideMessage(): void {
    this.el.message.classList.remove('open');
  }

  fatal(text: string): void {
    this.root.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'hud-fatal';
    box.textContent = text;
    this.root.appendChild(box);
  }

  private text(id: string, value: string): void {
    if (this.cache.get(id) === value) return;
    this.cache.set(id, value);
    this.el[id].textContent = value;
  }

  private show(id: string, on: boolean): void {
    this.el[id].style.display = on ? '' : 'none';
  }

  private readout(r: Readout): void {
    let row = this.rows.get(r.label);
    if (!row) {
      const el = document.createElement('div');
      el.className = 'hud-row';
      const label = document.createElement('span');
      label.textContent = r.label;
      const value = document.createElement('b');
      el.append(label, value);
      this.el.instruments.appendChild(el);
      row = { row: el, value };
      this.rows.set(r.label, row);
    }
    if (row.value.textContent !== r.value) row.value.textContent = r.value;
    row.row.classList.toggle('ok', r.ok === true);
    row.row.classList.toggle('bad', r.ok === false);
  }

  private labels(list: HudModel['labels']): void {
    while (this.labelPool.length < list.length) {
      const d = document.createElement('div');
      d.className = 'hud-label';
      this.el.labels.appendChild(d);
      this.labelPool.push(d);
    }
    this.labelPool.forEach((d, i) => {
      const l = list[i];
      if (!l) {
        d.style.display = 'none';
        return;
      }
      d.style.display = '';
      d.style.transform = `translate(${l.x.toFixed(0)}px, ${l.y.toFixed(0)}px)`;
      d.style.borderColor = l.color;
      if (d.textContent !== l.text) d.textContent = l.text;
    });
  }
}
```

`src/ui/hud.css`:
```css
.hud { position: absolute; inset: 0; pointer-events: none; font-family: 'Pixelify Sans', monospace; color: #e8ecf8; font-size: 15px; user-select: none; }
.hud-panel { background: rgba(8, 10, 22, 0.66); border: 1px solid rgba(160, 180, 255, 0.18); border-radius: 6px; padding: 6px 10px; }
.hud-top { position: absolute; top: 12px; left: 12px; right: 12px; display: flex; justify-content: space-between; gap: 12px; }
.hud-cargo { display: flex; gap: 14px; }
.hud-instruments { position: absolute; left: 12px; bottom: 12px; min-width: 190px; }
.hud-row { display: flex; justify-content: space-between; gap: 16px; line-height: 1.5; }
.hud-row.ok b { color: #7dff9a; }
.hud-row.bad b { color: #ff6b6b; }
.hud-suit { position: absolute; left: 12px; bottom: 12px; width: 200px; }
.hud-suit label { display: block; margin-top: 4px; }
.hud-bar { height: 8px; background: rgba(255, 255, 255, 0.1); border-radius: 4px; overflow: hidden; }
.hud-bar i { display: block; height: 100%; width: 0; background: #6fd6ff; }
.hud-jet i { background: #ffb347; }
.hud-suit.low .hud-bar i { background: #ff6b6b; animation: hud-blink 0.6s steps(2) infinite; }
.hud-escape { position: absolute; top: 60px; left: 50%; width: 300px; transform: translateX(-50%); text-align: center; }
.hud-escape i { background: #c69bff; }
.hud-nav { position: absolute; top: 60px; right: 12px; display: flex; align-items: center; gap: 8px; }
.hud-nav b { display: inline-block; color: #ffd166; }
.hud-hint { position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%); opacity: 0.85; text-align: center; }
.hud-crosshair { position: absolute; left: 50%; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 50%; }
.hud-labels { position: absolute; inset: 0; }
.hud-label { position: absolute; left: 0; top: 0; font-size: 12px; padding: 2px 6px; background: rgba(8, 10, 22, 0.7); border-left: 3px solid; white-space: nowrap; }
.hud-toasts { position: absolute; left: 50%; bottom: 60px; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; }
.hud-toast { background: rgba(8, 10, 22, 0.8); padding: 6px 12px; border-radius: 6px; transition: opacity 0.5s; }
.hud-toast.gone { opacity: 0; }
.hud-message { display: none; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(440px, 90vw); background: rgba(8, 10, 22, 0.92); border: 1px solid rgba(160, 180, 255, 0.3); border-radius: 10px; padding: 18px 22px; pointer-events: auto; font-family: 'Work Sans', sans-serif; }
.hud-message.open { display: block; }
.hud-message h2 { font-family: 'Pixelify Sans', monospace; margin: 0 0 8px; }
.hud-message.bad h2 { color: #ff6b6b; }
.hud-message.good h2 { color: #7dff9a; }
.hud-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.hud-actions button { font: inherit; padding: 8px 14px; border-radius: 6px; border: 1px solid #6fd6ff; background: #13223a; color: #e8ecf8; cursor: pointer; }
.hud-actions button:hover { background: #1d3456; }
.hud-fatal { position: absolute; inset: 0; display: grid; place-items: center; padding: 24px; text-align: center; font-family: 'Work Sans', sans-serif; font-size: 18px; color: #e8ecf8; background: #05060c; }
@keyframes hud-blink { 50% { opacity: 0.3; } }
```

- [ ] **Step 6: Run the build**

Run: `npm run build`
Expected: PASS (type check and bundle).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add HUD and flight readouts"
```

---

### Task 19: Scene, horizon, models, effects and ore visuals

**Files:**
- Create: `src/scenes/planetScene.ts`, `src/world/horizon.ts`, `src/player/models.ts`, `src/game/effects.ts`, `src/mining/oreView.ts`
- Test: `tests/world/horizon.test.ts`

**Interfaces:**
- Consumes: `Planet`, `PlanetType`, `EditStore`, `OreLump`, `Carve`, `resource()`, `TUNING`.
- Produces:
  - `class PlanetScene { scene: Scene; camera: PerspectiveCamera; renderer: WebGLRenderer; constructor(container: HTMLElement); applyPlanet(t: PlanetType): void; setSpaceMix(t: number): void; follow(p: Vector3): void; resize(): void; render(): void }`
  - `buildHorizonGeometry(planet: Planet, cx: number, cz: number, edits: EditStore | null): { positions: Float32Array; colors: Float32Array }`
  - `class Horizon { mesh: Mesh; constructor(planet: Planet); update(px: number, pz: number, edits: EditStore, force?: boolean): void; dispose(): void }`
  - `createLanderModel(): { group: Group; flame: Mesh }`; `createAstronautModel(): { group: Group; legs: [Object3D, Object3D]; flame: Mesh }`; `createMothershipModel(): { group: Group; bayRing: Mesh }`; `createPadModel(radius: number): Group`
  - `class Effects { constructor(scene: Scene); sparks(p: Vector3, color: number, n?: number): void; thrusterDust(p: Vector3, color: number): void; debris(p: Vector3, color: number): void; laser(from: Vector3 | null, to?: Vector3): void; pulse(p: Vector3 | null, radius?: number, alpha?: number): void; marker(ground: Vector3 | null, from?: Vector3, ok?: boolean): void; update(dt: number, gravity: number): void }`
  - `class OreView { group: Group; constructor(scene: Scene); add(lumps: OreLump[]): void; refresh(l: OreLump): void; remove(id: string): void; hidePebblesNear(c: Carve): void; setRevealed(id: string, on: boolean): void; targets(): Object3D[]; ids(): string[]; clear(): void }`

Horizon rules:
- A 1200 m grid with 8 m steps, centred on the player position snapped to 24 m.
- Squares lying entirely within 72 m of the centre (on each axis) are skipped, because the chunk terrain covers that area.
- Every vertex sits 0.8 m below the true surface, so chunk terrain always draws on top.
- Vertices near an edit (`edits.hasNear(x, z, 4)`, so within 4 m plus the carve radius) sink 12 m, so holes dug on an earlier visit are not covered over once you walk away from them.

- [ ] **Step 1: Write the failing test**

`tests/world/horizon.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createPlanet } from '../../src/world/planet';
import { buildHorizonGeometry } from '../../src/world/horizon';
import { EditStore } from '../../src/world/terrain/edits';
import { TUNING as T } from '../../src/data/tuning';

const planet = createPlanet(8, 'storm');
const H = T.terrain;

describe('buildHorizonGeometry', () => {
  it('leaves a hole in the middle for the chunk terrain', () => {
    const g = buildHorizonGeometry(planet, 0, 0, null);
    const n = H.horizonSize / H.horizonStep;
    const holeCells = ((H.horizonHole * 2) / H.horizonStep) ** 2;
    expect(g.positions.length / 9).toBe((n * n - holeCells) * 2);
    for (let i = 0; i < g.positions.length; i += 9) {
      const cx = (g.positions[i] + g.positions[i + 3] + g.positions[i + 6]) / 3;
      const cz = (g.positions[i + 2] + g.positions[i + 5] + g.positions[i + 8]) / 3;
      expect(Math.max(Math.abs(cx), Math.abs(cz))).toBeGreaterThan(H.horizonHole);
    }
  });
  it('sits just below the real surface', () => {
    const g = buildHorizonGeometry(planet, 0, 0, null);
    for (let i = 0; i < g.positions.length; i += 300) {
      expect(g.positions[i + 1]).toBeCloseTo(planet.height(g.positions[i], g.positions[i + 2]) - 0.8, 4);
    }
  });
  it('sinks under old edits', () => {
    const edits = new EditStore();
    edits.add({ x: 200, y: planet.height(200, 200), z: 200, r: 1.3 });
    const g = buildHorizonGeometry(planet, 0, 0, edits);
    let sunk = 0;
    for (let i = 0; i < g.positions.length; i += 3) {
      const x = g.positions[i], z = g.positions[i + 2];
      if (Math.hypot(x - 200, z - 200) < 4) {
        expect(g.positions[i + 1]).toBeLessThan(planet.height(x, z) - 10);
        sunk++;
      }
    }
    expect(sunk).toBeGreaterThan(0);
  });
  it('has one colour per vertex', () => {
    const g = buildHorizonGeometry(planet, 24, -48, null);
    expect(g.colors.length).toBe(g.positions.length);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/world/horizon.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement the horizon**

`src/world/horizon.ts`:
```ts
import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { Planet } from './planet';
import type { EditStore } from './terrain/edits';

const H = T.terrain;
const tmp = new THREE.Color();
const tmp2 = new THREE.Color();

function surfaceColor(planet: Planet, y: number, out: THREE.Color): THREE.Color {
  const s = planet.type.surface;
  const t = Math.max(0, Math.min(0.999, (y / planet.type.amp + 1) / 2)) * (s.length - 1);
  const i = Math.floor(t);
  return out.set(s[i]).lerp(tmp2.set(s[i + 1]), t - i);
}

export function buildHorizonGeometry(planet: Planet, cx: number, cz: number, edits: EditStore | null) {
  const n = H.horizonSize / H.horizonStep;
  const half = H.horizonSize / 2;
  const heights = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = cx - half + i * H.horizonStep, z = cz - half + j * H.horizonStep;
      let y = planet.height(x, z) - 0.8;
      if (edits && edits.hasNear(x, z, 4)) y -= 12;
      heights[j * (n + 1) + i] = y;
    }
  const pos: number[] = [];
  const col: number[] = [];
  const push = (i: number, j: number) => {
    const y = heights[j * (n + 1) + i];
    pos.push(cx - half + i * H.horizonStep, y, cz - half + j * H.horizonStep);
    surfaceColor(planet, y, tmp);
    col.push(tmp.r, tmp.g, tmp.b);
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x0 = -half + i * H.horizonStep, z0 = -half + j * H.horizonStep;
      const x1 = x0 + H.horizonStep, z1 = z0 + H.horizonStep;
      if (x0 >= -H.horizonHole && x1 <= H.horizonHole && z0 >= -H.horizonHole && z1 <= H.horizonHole) continue;
      push(i, j); push(i, j + 1); push(i + 1, j);
      push(i + 1, j); push(i, j + 1); push(i + 1, j + 1);
    }
  return { positions: new Float32Array(pos), colors: new Float32Array(col) };
}

export class Horizon {
  readonly mesh: THREE.Mesh;
  private centre: { x: number; z: number } | null = null;

  constructor(private planet: Planet) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  update(px: number, pz: number, edits: EditStore, force = false): void {
    const x = Math.round(px / H.horizonSnap) * H.horizonSnap;
    const z = Math.round(pz / H.horizonSnap) * H.horizonSnap;
    if (!force && this.centre && this.centre.x === x && this.centre.z === z) return;
    this.centre = { x, z };
    const g = buildHorizonGeometry(this.planet, x, z, edits);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(g.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(g.colors, 3));
    geo.computeVertexNormals();
    this.mesh.geometry.dispose();
    this.mesh.geometry = geo;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
```

The hole test relies on 72 m being a multiple of the 8 m step and on the centre being a multiple of 8. Both hold because the snap is 24 m.

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Implement the scene**

`src/scenes/planetScene.ts`:
```ts
import * as THREE from 'three';
import type { PlanetType } from '../data/planetTypes';

const SPACE = new THREE.Color(0x02030a);

export class PlanetScene {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  private sun = new THREE.DirectionalLight(0xffffff, 1.6);
  private ambient = new THREE.AmbientLight(0x8890a8, 0.9);
  private stars: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private sky = new THREE.Color();
  private fogRange: [number, number] = [150, 420];
  private planetStars = true;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.prepend(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 3000);
    this.scene.fog = new THREE.Fog(0x000000, 150, 420);
    this.sun.position.set(60, 120, 40);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 400;
    this.scene.add(this.sun, this.sun.target, this.ambient);

    const pts: number[] = [];
    for (let i = 0; i < 1500; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.05, Math.random() - 0.5).normalize().multiplyScalar(1500);
      pts.push(v.x, v.y, v.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true });
    this.stars = new THREE.Points(g, this.starMat);
    this.scene.add(this.stars);
    this.resize();
  }

  applyPlanet(t: PlanetType): void {
    this.sky.set(t.sky);
    this.fogRange = t.fog;
    this.planetStars = t.stars;
    this.sun.color.set(t.sun);
    this.ambient.color.set(t.ambient);
    this.setSpaceMix(0);
  }

  /** 0 = the planet's sky, 1 = open space. */
  setSpaceMix(t: number): void {
    const c = this.sky.clone().lerp(SPACE, t);
    this.scene.background = c;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(c);
    fog.near = this.fogRange[0] + t * 1500;
    fog.far = this.fogRange[1] + t * 2500;
    this.starMat.opacity = this.planetStars ? 1 : t;
    this.stars.visible = this.starMat.opacity > 0.01;
  }

  follow(p: THREE.Vector3): void {
    this.sun.position.set(p.x + 60, p.y + 120, p.z + 40);
    this.sun.target.position.copy(p);
    this.stars.position.copy(p);
  }

  resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
```

- [ ] **Step 6: Implement the models**

`src/player/models.ts`:
```ts
import * as THREE from 'three';

const phong = (color: number, extra: THREE.MeshPhongMaterialParameters = {}) =>
  new THREE.MeshPhongMaterial({ color, flatShading: true, shininess: 20, ...extra });

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Lander: origin at the body centre; leg tips 1.64 m below, matching LEG_TIPS_LOCAL. */
export function createLanderModel(): { group: THREE.Group; flame: THREE.Mesh } {
  const g = new THREE.Group();
  const hull = phong(0xd8dce6), dark = phong(0x3a4052), accent = phong(0xffb347);
  g.add(mesh(new THREE.CylinderGeometry(1.1, 1.4, 1.2, 8), hull));
  g.add(mesh(new THREE.ConeGeometry(1.1, 0.9, 8), hull, 0, 1.05, 0));
  const glass = mesh(new THREE.BoxGeometry(0.9, 0.35, 0.1), phong(0x6fd6ff, { emissive: 0x1a4a66 }), 0, 0.3, -1.22);
  g.add(glass);
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.4, 8), dark, 0, -0.75, 0));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const leg = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 5), dark);
    leg.position.set(sx * 1.15, -0.85, sz * 1.15);
    leg.rotation.set(sz * 0.32, 0, -sx * 0.32);
    g.add(leg);
    g.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 6), accent, sx * 1.45, -1.6, sz * 1.45));
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.8, 7),
    new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85 }),
  );
  flame.rotation.x = Math.PI;
  flame.position.y = -1.85;
  flame.visible = false;
  g.add(flame);
  return { group: g, flame };
}

/** Astronaut: origin at the feet. */
export function createAstronautModel(): { group: THREE.Group; legs: [THREE.Object3D, THREE.Object3D]; flame: THREE.Mesh } {
  const g = new THREE.Group();
  const suit = phong(0xeef0f4), dark = phong(0x2b3040), visor = phong(0xffb347, { emissive: 0x553300 });
  g.add(mesh(new THREE.BoxGeometry(0.6, 0.7, 0.38), suit, 0, 1.15, 0));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.45, 0.45), suit, 0, 1.72, 0));
  g.add(mesh(new THREE.BoxGeometry(0.38, 0.22, 0.05), visor, 0, 1.74, -0.24));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.6, 0.25), dark, 0, 1.2, 0.3));
  const legs: THREE.Object3D[] = [];
  for (const sx of [-0.16, 0.16]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.8, 0);
    pivot.add(mesh(new THREE.BoxGeometry(0.22, 0.8, 0.26), suit, 0, -0.4, 0));
    g.add(pivot);
    legs.push(pivot);
  }
  for (const sx of [-0.4, 0.4]) g.add(mesh(new THREE.BoxGeometry(0.18, 0.6, 0.2), suit, sx, 1.15, 0));
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.6, 6), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.8 }));
  flame.rotation.x = Math.PI;
  flame.position.set(0, 0.6, 0.35);
  flame.visible = false;
  g.add(flame);
  return { group: g, legs: [legs[0], legs[1]], flame };
}

/** Mothership: origin at its centre; the docking port is 7.3 m below (DOCK_PORT). */
export function createMothershipModel(): { group: THREE.Group; bayRing: THREE.Mesh } {
  const g = new THREE.Group();
  const hull = phong(0x9aa3b8), dark = phong(0x3a4052), glow = phong(0x6fd6ff, { emissive: 0x2a6a8a });
  g.add(mesh(new THREE.BoxGeometry(22, 8, 46), hull));
  g.add(mesh(new THREE.BoxGeometry(14, 5, 20), hull, 0, 6, 8));
  g.add(mesh(new THREE.BoxGeometry(36, 1.2, 10), dark, 0, 0, 6));
  for (const sx of [-8, 8]) g.add(mesh(new THREE.CylinderGeometry(2.6, 3.4, 6, 8), dark, sx, 0, 25).rotateX(Math.PI / 2));
  for (const sx of [-8, 8]) g.add(mesh(new THREE.CircleGeometry(2.4, 8), glow, sx, 0, 28.1));
  const bayRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.35, 6, 16), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  bayRing.rotation.x = Math.PI / 2;
  bayRing.position.y = -4.1;
  g.add(bayRing);
  g.visible = false;
  return { group: g, bayRing };
}

export function createPadModel(radius: number): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.6, radius, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    light.position.set(Math.cos(a) * (radius + 0.6), 0.15, Math.sin(a) * (radius + 0.6));
    g.add(light);
  }
  return g;
}
```

- [ ] **Step 7: Implement the effects**

`src/game/effects.ts`:
```ts
import * as THREE from 'three';

const MAX = 600;

/** Cosmetic particles and helper lines. Uses Math.random, which is allowed for effects only. */
export class Effects {
  private pos = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 3);
  private vel = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private next = 0;
  private points: THREE.Points;
  private debrisList: { mesh: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; t: number }[] = [];
  private laserLine: THREE.Line;
  private pulseMesh: THREE.Mesh;
  private ring: THREE.Mesh;
  private drop: THREE.Line;
  private c = new THREE.Color();

  constructor(private scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.18, vertexColors: true }));
    this.points.frustumCulled = false;
    this.pos.fill(-99999);
    scene.add(this.points);

    this.laserLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xff5a5a }),
    );
    this.laserLine.visible = false;
    this.laserLine.frustumCulled = false;
    scene.add(this.laserLine);

    this.pulseMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 12),
      new THREE.MeshBasicMaterial({ color: 0x6fd6ff, wireframe: true, transparent: true, depthWrite: false }),
    );
    this.pulseMesh.visible = false;
    scene.add(this.pulseMesh);

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2, 24),
      new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.ring);
    this.drop = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.5 }),
    );
    this.drop.visible = false;
    this.drop.frustumCulled = false;
    scene.add(this.drop);
  }

  private spawn(p: THREE.Vector3, v: THREE.Vector3, color: number, life: number): void {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set([v.x, v.y, v.z], i * 3);
    this.c.set(color);
    this.col.set([this.c.r, this.c.g, this.c.b], i * 3);
    this.life[i] = life;
  }

  sparks(p: THREE.Vector3, color: number, n = 6): void {
    for (let k = 0; k < n; k++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).multiplyScalar(5);
      this.spawn(p, v, color, 0.5 + Math.random() * 0.4);
    }
  }

  thrusterDust(p: THREE.Vector3, color: number): void {
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * Math.PI * 2;
      this.spawn(p, new THREE.Vector3(Math.cos(a) * 6, 0.6, Math.sin(a) * 6), color, 0.8);
    }
  }

  debris(p: THREE.Vector3, color: number): void {
    const mat = new THREE.MeshPhongMaterial({ color, flatShading: true });
    for (let k = 0; k < 14; k++) {
      const s = 0.2 + Math.random() * 0.5;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), mat);
      mesh.position.copy(p);
      mesh.castShadow = true;
      this.scene.add(mesh);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.3, Math.random() - 0.5).multiplyScalar(12);
      this.debrisList.push({ mesh, v, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(6), t: 4 });
    }
    this.sparks(p, 0xffa040, 40);
  }

  laser(from: THREE.Vector3 | null, to?: THREE.Vector3): void {
    if (!from || !to) {
      this.laserLine.visible = false;
      return;
    }
    const a = this.laserLine.geometry.attributes.position as THREE.BufferAttribute;
    a.setXYZ(0, from.x, from.y, from.z);
    a.setXYZ(1, to.x, to.y, to.z);
    a.needsUpdate = true;
    this.laserLine.visible = true;
  }

  pulse(p: THREE.Vector3 | null, radius = 1, alpha = 1): void {
    if (!p) {
      this.pulseMesh.visible = false;
      return;
    }
    this.pulseMesh.visible = true;
    this.pulseMesh.position.copy(p);
    this.pulseMesh.scale.setScalar(Math.max(0.01, radius));
    (this.pulseMesh.material as THREE.MeshBasicMaterial).opacity = alpha * 0.6;
  }

  marker(ground: THREE.Vector3 | null, from?: THREE.Vector3, ok = true): void {
    this.ring.visible = this.drop.visible = !!ground;
    if (!ground || !from) return;
    this.ring.position.set(ground.x, ground.y + 0.15, ground.z);
    (this.ring.material as THREE.MeshBasicMaterial).color.set(ok ? 0x7dff9a : 0xff6b6b);
    const a = this.drop.geometry.attributes.position as THREE.BufferAttribute;
    a.setXYZ(0, from.x, from.y, from.z);
    a.setXYZ(1, ground.x, ground.y, ground.z);
    a.needsUpdate = true;
    this.drop.computeLineDistances();
  }

  update(dt: number, gravity: number): void {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[i * 3 + 1] = -99999;
        continue;
      }
      this.vel[i * 3 + 1] -= gravity * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt;
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    for (const d of this.debrisList) {
      d.t -= dt;
      d.v.y -= gravity * dt;
      d.mesh.position.addScaledVector(d.v, dt);
      d.mesh.rotation.x += d.spin.x * dt;
      d.mesh.rotation.y += d.spin.y * dt;
    }
    for (const d of this.debrisList.filter((x) => x.t <= 0)) {
      this.scene.remove(d.mesh);
      d.mesh.geometry.dispose();
    }
    this.debrisList = this.debrisList.filter((x) => x.t > 0);
  }
}
```

Debris falls through the ground on purpose: it is short-lived and hidden by the crash panel.

- [ ] **Step 8: Implement the ore visuals**

`src/mining/oreView.ts`:
```ts
import * as THREE from 'three';
import { resource } from '../data/resources';
import type { OreLump } from '../world/ore';
import type { Carve } from '../world/terrain/edits';

interface LumpVisual {
  lump: OreLump;
  crystals: THREE.Group;
  ghost: THREE.Mesh;
  pebbles: THREE.Mesh[];
}

const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
const pebbleGeo = new THREE.DodecahedronGeometry(0.16, 0);
const ghostGeo = new THREE.IcosahedronGeometry(1, 0);

export class OreView {
  readonly group = new THREE.Group();
  private pebbleGroup = new THREE.Group();
  private items = new Map<string, LumpVisual>();
  private mats = new Map<string, { crystal: THREE.Material; pebble: THREE.Material; ghost: THREE.Material }>();

  constructor(scene: THREE.Scene) {
    scene.add(this.group, this.pebbleGroup);
  }

  add(lumps: OreLump[]): void {
    for (const l of lumps) {
      if (this.items.has(l.id) || l.left <= 0) continue;
      const m = this.materials(l.resourceId);
      const crystals = new THREE.Group();
      crystals.position.set(l.x, l.y, l.z);
      const count = 4 + l.tier * 2;
      for (let i = 0; i < count; i++) {
        const c = new THREE.Mesh(crystalGeo, m.crystal);
        const a = (i / count) * Math.PI * 2;
        const r = i === 0 ? 0 : l.radius * 0.55;
        c.position.set(Math.cos(a) * r, (i % 3) * 0.15 - 0.15, Math.sin(a) * r);
        c.scale.set(0.7, 1.3 + (i % 2) * 0.5, 0.7).multiplyScalar(l.radius * 0.9);
        c.rotation.set(i * 0.7, i * 1.3, i * 0.4);
        c.userData.lumpId = l.id;
        crystals.add(c);
      }
      this.group.add(crystals);
      const ghost = new THREE.Mesh(ghostGeo, m.ghost);
      ghost.position.copy(crystals.position);
      ghost.scale.setScalar(l.radius * 1.3);
      ghost.visible = false;
      ghost.renderOrder = 10;
      this.group.add(ghost);
      const pebbles = l.pebbles.map((p) => {
        const mesh = new THREE.Mesh(pebbleGeo, m.pebble);
        mesh.position.set(p.x, p.y + 0.05, p.z);
        this.pebbleGroup.add(mesh);
        return mesh;
      });
      this.items.set(l.id, { lump: l, crystals, ghost, pebbles });
      this.refresh(l);
    }
  }

  refresh(l: OreLump): void {
    const v = this.items.get(l.id);
    if (!v) return;
    const s = 0.45 + 0.55 * (l.left / l.total);
    v.crystals.scale.setScalar(s);
  }

  remove(id: string): void {
    const v = this.items.get(id);
    if (!v) return;
    this.group.remove(v.crystals, v.ghost);
    for (const p of v.pebbles) this.pebbleGroup.remove(p);
    this.items.delete(id);
  }

  hidePebblesNear(c: Carve): void {
    for (const v of this.items.values())
      for (const p of v.pebbles) {
        if (p.visible && p.position.distanceTo(new THREE.Vector3(c.x, c.y, c.z)) < c.r + 0.3) p.visible = false;
      }
  }

  setRevealed(id: string, on: boolean): void {
    const v = this.items.get(id);
    if (v) v.ghost.visible = on;
  }

  /** Crystal meshes the dig laser can hit. */
  targets(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const v of this.items.values()) out.push(...v.crystals.children);
    return out;
  }

  ids(): string[] {
    return [...this.items.keys()];
  }

  clear(): void {
    for (const id of [...this.items.keys()]) this.remove(id);
  }

  private materials(id: string) {
    let m = this.mats.get(id);
    if (!m) {
      const color = resource(id).color;
      m = {
        crystal: new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.45, flatShading: true }),
        pebble: new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.25, flatShading: true }),
        ghost: new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.85, depthTest: false }),
      };
      this.mats.set(id, m);
    }
    return m;
  }
}
```

Task 20 uses `ids()` to update the reveal state of every lump each frame.

- [ ] **Step 9: Run the tests and the build**

Run: `npm test` then `npm run build`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: add planet scene, horizon, models, effects and ore visuals"
```

---

### Task 20: Game integration and boot

**Files:**
- Create: `src/game/game.ts`, `src/game/controls.ts`, `src/game/testApi.ts`
- Modify: `src/main.ts` (replace the temporary file), `src/style.css` (touch controls), `index.html` (empty favicon, so the browser does not log a 404)

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `class Game { state: GameState; constructor(view: PlanetScene, hud: Hud, input: Input, saves: SaveStore, useWorker?: boolean); start(save: SaveData | null, seed?: number): void; update(dt: number): void; step(seconds: number): void; save(): void; toSave(): SaveData | null; snapshot(): Snapshot; debugLand(): void; debugExit(): void; debugMineNearest(maxSeconds?: number): number; debugBoard(): void; debugEscape(): void }`
  - `attachControls(canvas: HTMLCanvasElement, overlay: HTMLElement, input: Input): void`
  - `installTestApi(game: Game): void` sets `window.__deepcore = { snapshot, land, exit, mineNearest, board, escape, step }`

How the frame works: `main.ts` calls `game.update(dt)` with `dt` capped at 0.05 s, then `input.endFrame()`, then `view.render()`. `Game.update` runs the handler for the current state, then updates effects, scan reveals, the sun position and the HUD.

How each state reads the controls:

| State | Controls |
|---|---|
| flying | W/S or ↑/↓ tilt, A/D or ←/→ roll, Q/E turn, Space thrust, R scan |
| landed | E steps out, Space takes off, R scan. The lander refuels and the suit refills. |
| onFoot | Mouse looks. W/S or ↑/↓ walk, A/D strafe, ←/→ or Q turn, Shift runs. Space jumps, held Space in the air uses the jetpack. F or left mouse digs, R scans, E boards within 5 m. Suit oxygen drains. |
| crashed | E or the panel button retries |
| docking | No controls |
| docked | Panel buttons; N picks the first new planet |

This task is wiring: it is checked by the build, a manual run and the smoke test in Task 21.

- [ ] **Step 1: Write the game**

`src/game/game.ts`:
```ts
import * as THREE from 'three';
import { nextState, type GameEvent, type GameState } from '../core/gameState';
import type { Input } from '../core/input';
import { hash3, randomSeed } from '../core/random';
import type { Action } from '../data/bindings';
import type { PlanetTypeId } from '../data/planetTypes';
import { resource } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import { Inventory } from '../inventory/inventory';
import { DigTool, type DigEvent, type DigHit } from '../mining/digTool';
import { OreView } from '../mining/oreView';
import { Scanner } from '../mining/scanner';
import { createAstronaut, jump, stepAstronaut, type AstronautState, type FootWorld } from '../player/astronaut';
import { CameraController } from '../player/camera';
import { contactClearance, createLander, evaluateTouchdown, landerQuaternion, stepLander, tiltDeg, type LanderState } from '../player/lander';
import { createAstronautModel, createLanderModel, createMothershipModel, createPadModel } from '../player/models';
import { Suit } from '../player/suit';
import { planetKey, type SaveData } from '../save/saveData';
import type { SaveStore } from '../save/saveStore';
import { dockingPose, escapeProgress, hasEscaped, mothershipPositionFor } from '../scenes/docking';
import type { PlanetScene } from '../scenes/planetScene';
import { flightReadouts, formatDistance, navAngleDeg } from '../ui/format';
import type { Hud, HudModel } from '../ui/hud';
import { Horizon } from '../world/horizon';
import { OreField, type OreLump } from '../world/ore';
import { createPlanet, slopeDeg, type Planet } from '../world/planet';
import { densityAt, floorAt } from '../world/terrain/density';
import { EditStore, type Carve } from '../world/terrain/edits';
import { TerrainClient } from '../world/terrain/terrainClient';
import { TerrainView } from '../world/terrain/terrainView';
import { Effects } from './effects';

export interface PlanetOption {
  seed: number;
  typeId: PlanetTypeId;
  name: string;
}

export interface Snapshot {
  state: GameState;
  planet: string;
  pack: number;
  hold: number;
  bay: number;
  chunks: number;
  edits: number;
  fuel: number;
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export class Game {
  state: GameState = 'arriving';
  planet!: Planet;
  edits!: EditStore;
  ore!: OreField;
  lander!: LanderState;
  astro: AstronautState | null = null;
  suit = new Suit();
  pack = new Inventory(T.inventory.pack);
  hold = new Inventory(T.inventory.hold);
  bay = new Inventory();
  time = 0;

  private terrain: TerrainClient | null = null;
  private terrainView = new TerrainView();
  private horizon: Horizon | null = null;
  private oreView: OreView;
  private effects: Effects;
  private cam: CameraController;
  private landerModel = createLanderModel();
  private astroModel = createAstronautModel();
  private mother = createMothershipModel();
  private pad: THREE.Group | null = null;
  private dig = new DigTool();
  private scanner = new Scanner();
  private allEdits: Record<string, Carve[]> = {};
  private allMined: Record<string, Record<string, number>> = {};
  private wind = new THREE.Vector3();
  private windTarget = new THREE.Vector3();
  private gustTimer = 0;
  private liftoffGrace = 0;
  private saveTimer = 0;
  private lastSlope: number | null = null;
  private dock: { t: number; start: THREE.Vector3; camStart: THREE.Vector3; mother: THREE.Vector3 } | null = null;
  private ray = new THREE.Raycaster();

  constructor(
    private view: PlanetScene,
    private hud: Hud,
    private input: Input,
    private saves: SaveStore,
    private useWorker = true,
  ) {
    this.oreView = new OreView(view.scene);
    this.effects = new Effects(view.scene);
    this.cam = new CameraController(view.camera);
    view.scene.add(this.terrainView.group, this.landerModel.group, this.astroModel.group, this.mother.group);
    this.astroModel.group.visible = false;
  }

  // ---------- lifecycle ----------

  start(save: SaveData | null, seed = randomSeed()): void {
    if (save) this.restore(save);
    else {
      this.loadPlanet(seed);
      this.arrive();
    }
  }

  update(dt: number): void {
    this.time += dt;
    switch (this.state) {
      case 'flying':
        this.updateFlying(dt);
        break;
      case 'landed':
        this.updateLanded(dt);
        break;
      case 'onFoot':
        this.updateFoot(dt);
        break;
      case 'crashed':
        if (this.input.wasPressed('interact')) {
          this.hud.hideMessage();
          this.retry();
        }
        break;
      case 'docking':
        this.updateDocking(dt);
        break;
      case 'docked':
        if (this.input.wasPressed('newPlanet')) {
          const o = this.planetOptions()[0];
          this.hud.hideMessage();
          this.newPlanet(o.seed, o.typeId);
        }
        break;
      case 'arriving':
        break;
    }
    const pulse = this.scanner.pulseState(this.time);
    this.effects.pulse(pulse?.origin ?? null, pulse?.radius, pulse?.alpha);
    for (const id of this.oreView.ids()) this.oreView.setRevealed(id, this.scanner.isRevealed(id, this.time));
    this.effects.update(dt, this.planet.type.gravity);
    this.view.follow(this.astro?.pos ?? this.lander.pos);
    this.hud.update(this.hudModel());
  }

  /** Runs the simulation forward in fixed 1/60 s steps (used by the smoke test). */
  step(seconds: number): void {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      this.update(1 / 60);
      this.input.endFrame();
    }
  }

  loadPlanet(seed: number, typeId?: PlanetTypeId): void {
    this.terrain?.dispose();
    this.terrainView.clear();
    this.oreView.clear();
    if (this.horizon) {
      this.view.scene.remove(this.horizon.mesh);
      this.horizon.dispose();
    }
    if (this.pad) this.view.scene.remove(this.pad);
    this.planet = createPlanet(seed, typeId);
    const key = this.key();
    this.edits = EditStore.from(this.allEdits[key] ?? []);
    this.allEdits[key] = this.edits.all();
    this.ore = new OreField(this.planet, this.allMined[key] ?? {});
    this.terrain = new TerrainClient(
      this.planet,
      this.edits.all(),
      (m) => this.terrainView.apply(m),
      (k) => this.terrainView.remove(k),
      this.useWorker,
    );
    this.horizon = new Horizon(this.planet);
    this.view.scene.add(this.horizon.mesh);
    this.pad = createPadModel(this.planet.type.padRadius);
    this.pad.position.set(this.planet.pad.x, this.planet.pad.y, this.planet.pad.z);
    this.view.scene.add(this.pad);
    this.view.applyPlanet(this.planet.type);
    this.mother.group.visible = false;
  }

  arrive(): void {
    const A = T.arrival, p = this.planet.pad;
    const a = hash3(this.planet.seed, 3, 11) * Math.PI * 2;
    const x = p.x + Math.cos(a) * A.distance, z = p.z + Math.sin(a) * A.distance;
    const y = Math.max(this.planet.height(x, z), p.y) + A.height;
    this.lander = createLander(new THREE.Vector3(x, y, z), Math.atan2(-(p.x - x), -(p.z - z)));
    this.lander.vel.set(p.x - x, 0, p.z - z).setLength(A.speed).setY(-A.sink);
    this.astro = null;
    this.dock = null;
    this.liftoffGrace = 0;
    this.landerModel.group.visible = true;
    this.astroModel.group.visible = false;
    this.mother.group.visible = false;
    this.view.setSpaceMix(0);
    this.hud.hideMessage();
    this.cam.snapNext = true;
    this.refreshWorld(x, z, true);
    this.syncLanderModel();
    this.state = 'arriving';
    this.go('start');
    this.hud.toast(`Approaching ${this.planet.type.name}. Land gently, ideally on the pad.`);
  }

  // ---------- flying ----------

  private updateFlying(dt: number): void {
    const L = this.lander;
    this.updateWind(dt);
    stepLander(L, this.flightControls(), { gravity: this.planet.type.gravity, wind: this.wind }, dt);
    this.liftoffGrace = Math.max(0, this.liftoffGrace - dt);
    const ground = this.floor(L.pos.x, L.pos.z, L.pos.y);
    const altitude = L.pos.y - T.lander.legHeight - ground;
    this.lastSlope = altitude < 25 ? slopeDeg(this.planet, L.pos.x, L.pos.z) : null;
    const clearance = contactClearance(L, this.floor);
    if (clearance <= 0) {
      if (this.liftoffGrace > 0) {
        L.pos.y -= clearance;
        L.vel.y = Math.max(L.vel.y, 0);
      } else {
        const result = evaluateTouchdown({
          down: -L.vel.y,
          side: Math.hypot(L.vel.x, L.vel.z),
          tilt: tiltDeg(L),
          slope: slopeDeg(this.planet, L.pos.x, L.pos.z),
        });
        if (result.ok) this.touchdown();
        else this.crash(result.message);
        return;
      }
    }
    if (hasEscaped(altitude, L.vel.y)) {
      this.startDocking();
      return;
    }
    if (this.input.wasPressed('scan')) this.doScan(L.pos);
    this.refreshWorld(L.pos.x, L.pos.z);
    this.cam.followLander(L, this.floor);
    this.syncLanderModel();
    if (L.thrusting && altitude < 12) {
      this.effects.thrusterDust(new THREE.Vector3(L.pos.x, ground + 0.2, L.pos.z), this.planet.type.surface[1]);
    }
    this.effects.marker(this.predictTouchdown(ground), L.pos, this.lastSlope === null || this.lastSlope < T.landing.maxSlope);
  }

  private flightControls() {
    const h = (a: Action) => (this.input.isHeld(a) ? 1 : 0);
    return {
      tiltForward: Math.max(h('forward'), h('arrowUp')) - Math.max(h('back'), h('arrowDown')),
      tiltRight: Math.max(h('right'), h('arrowRight')) - Math.max(h('left'), h('arrowLeft')),
      turn: h('turnLeft') - h('turnRight'),
      thrust: this.input.isHeld('thrust'),
    };
  }

  private updateWind(dt: number): void {
    const max = this.planet.type.wind;
    if (max <= 0) {
      this.wind.set(0, 0, 0);
      return;
    }
    this.gustTimer -= dt;
    if (this.gustTimer <= 0) {
      this.gustTimer = 2 + Math.random() * 3;
      const a = Math.random() * Math.PI * 2, m = Math.random() * max;
      this.windTarget.set(Math.cos(a) * m, 0, Math.sin(a) * m);
    }
    this.wind.lerp(this.windTarget, Math.min(1, dt * 0.8));
  }

  /** Where the lander would touch down with no more thrust. */
  private predictTouchdown(ground: number): THREE.Vector3 | null {
    const L = this.lander, g = this.planet.type.gravity;
    const h = L.pos.y - T.lander.legHeight - ground;
    if (h > 120) return null;
    const vy = -L.vel.y;
    const t = Math.min(10, (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * Math.max(0, h)))) / g);
    const x = L.pos.x + L.vel.x * t, z = L.pos.z + L.vel.z * t;
    return new THREE.Vector3(x, this.floor(x, z, L.pos.y), z);
  }

  private touchdown(): void {
    const L = this.lander;
    L.vel.set(0, 0, 0);
    L.pitch = 0;
    L.roll = 0;
    L.thrusting = false;
    L.pos.y -= contactClearance(L, this.floor);
    this.go('touchdown');
    this.effects.marker(null);
    this.syncLanderModel();
    const onPad = Math.hypot(L.pos.x - this.planet.pad.x, L.pos.z - this.planet.pad.z) < this.planet.type.padRadius;
    this.hud.toast(onPad ? 'Touchdown on the pad. Press E to step out.' : 'Touchdown. Press E to step out.');
    this.save();
  }

  private crash(reason: string): void {
    this.go('crash');
    const lost = this.hold.loseFraction(T.crashHoldLoss);
    this.landerModel.group.visible = false;
    this.effects.marker(null);
    this.effects.debris(this.lander.pos.clone(), 0xd8dce6);
    this.hud.message('Crashed', `${reason}${lost ? ` You lost ${lost} units from the hold.` : ''}`, 'bad', [
      { label: 'Try again', onClick: () => this.retry() },
    ]);
  }

  private retry(): void {
    if (this.go('retry')) this.arrive();
  }

  // ---------- landed ----------

  private updateLanded(dt: number): void {
    const L = this.lander;
    L.fuel = Math.min(100, L.fuel + T.lander.fuelRefillLanded * dt);
    this.suit.refill();
    if (this.input.wasPressed('interact')) {
      this.exitLander();
      return;
    }
    if (this.input.isHeld('thrust') && L.fuel > 0) {
      this.go('takeoff');
      this.liftoffGrace = 0.6;
      L.pos.y += 0.05;
      this.hud.toast('Lift-off. Climb past 150 m to reach the mothership.');
      return;
    }
    if (this.input.wasPressed('scan')) this.doScan(L.pos);
    this.cam.followLander(L, this.floor);
    this.syncLanderModel();
  }

  private exitLander(): void {
    const L = this.lander;
    const x = L.pos.x + Math.cos(L.yaw) * 3.2, z = L.pos.z - Math.sin(L.yaw) * 3.2;
    this.astro = createAstronaut(new THREE.Vector3(x, this.floor(x, z, L.pos.y + 2), z), L.yaw);
    this.go('exit');
    this.astroModel.group.visible = true;
    this.saveTimer = 0;
    this.hud.toast('Hold the left mouse button or F to dig. R scans for ore.');
  }

  // ---------- on foot ----------

  private updateFoot(dt: number): void {
    const a = this.astro!;
    const A = T.astronaut;
    const m = this.input.takeMouse();
    a.yaw -= m.dx * A.mouseSensitivity;
    a.pitch = Math.max(-1.2, Math.min(0.9, a.pitch - m.dy * A.mouseSensitivity));
    const h = (x: Action) => (this.input.isHeld(x) ? 1 : 0);
    if (this.input.wasPressed('thrust')) jump(a, this.planet.type.gravity);
    const world: FootWorld = {
      gravity: this.planet.type.gravity,
      density: (x, y, z) => densityAt(this.planet, this.edits, x, y, z),
      floor: this.floor,
    };
    stepAstronaut(
      a,
      {
        forward: Math.max(h('forward'), h('arrowUp')) - Math.max(h('back'), h('arrowDown')),
        strafe: h('right') - h('left'),
        turn: Math.max(h('arrowLeft'), h('turnLeft')) - h('arrowRight'),
        run: this.input.isHeld('run'),
        jetHeld: this.input.isHeld('thrust'),
      },
      world,
      dt,
    );
    this.pushOutOfLander(a);
    if (this.suit.tick(dt, true)) {
      this.rescue();
      return;
    }
    this.cam.followAstronaut(a, (from, dir, max) => this.raycast(from, dir, max, false)?.distance ?? null);
    this.updateDig(dt, a);
    if (this.input.wasPressed('interact') && a.pos.distanceTo(this.lander.pos) <= A.boardDistance) {
      this.board();
      return;
    }
    if (this.input.wasPressed('scan')) this.doScan(a.pos);
    this.saveTimer += dt;
    if (this.saveTimer >= T.save.intervalSeconds) {
      this.saveTimer = 0;
      this.save();
    }
    this.refreshWorld(a.pos.x, a.pos.z);
    this.syncAstronautModel(a);
  }

  private pushOutOfLander(a: AstronautState): void {
    const dx = a.pos.x - this.lander.pos.x, dz = a.pos.z - this.lander.pos.z;
    const d = Math.hypot(dx, dz), min = 1.9;
    if (d >= min || a.pos.y > this.lander.pos.y + 1.5) return;
    if (d < 1e-4) {
      a.pos.x = this.lander.pos.x + min;
      return;
    }
    a.pos.x = this.lander.pos.x + (dx / d) * min;
    a.pos.z = this.lander.pos.z + (dz / d) * min;
  }

  private updateDig(dt: number, a: AstronautState): void {
    const camera = this.view.camera;
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const chest = new THREE.Vector3(a.pos.x, a.pos.y + 1.2, a.pos.z);
    let hit: DigHit | null = null;
    if (this.input.isHeld('dig')) {
      const h = this.raycast(camera.position, dir, this.cam.distance + T.dig.reach + 1, true);
      if (h && h.point.distanceTo(chest) <= T.dig.reach) hit = { point: h.point.clone(), dir };
    }
    this.effects.laser(hit ? chest : null, hit?.point);
    if (!hit) {
      this.dig.tick(dt, false, null, { lumps: [], pack: this.pack, surfaceHeight: 0 });
      return;
    }
    const c = this.dig.centre(hit);
    const lumps = this.ore.nearby(c.x, c.y, c.z, T.dig.radius + 1);
    this.handleDig(this.dig.tick(dt, true, hit, { lumps, pack: this.pack, surfaceHeight: this.planet.height(c.x, c.z) }), c, lumps);
  }

  private handleDig(events: DigEvent[], c: THREE.Vector3, lumps: OreLump[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'carve': {
          this.edits.add(e.carve);
          this.terrain?.carve(e.carve);
          this.oreView.hidePebblesNear(e.carve);
          const near = lumps.find((l) => l.left > 0 && Math.hypot(l.x - c.x, l.y - c.y, l.z - c.z) < l.radius + T.dig.radius);
          this.effects.sparks(c, near ? resource(near.resourceId).color : this.rockColor(c.y));
          break;
        }
        case 'mined':
          this.oreView.refresh(e.lump);
          this.ore.recordMined(e.lump);
          this.allMined[this.key()] = this.ore.minedRecord();
          this.hud.toast(`+1 ${resource(e.resourceId).name} (pack ${this.pack.count}/${this.pack.capacity})`);
          if (e.depleted) {
            this.oreView.remove(e.lump.id);
            this.hud.toast('Lump used up.');
          }
          break;
        case 'packFull':
          this.hud.toast('Backpack full. Take it back to the lander.');
          break;
        case 'tooDeep':
          this.hud.toast("Too deep. The laser can't cut any further down.");
          break;
      }
    }
  }

  private rockColor(y: number): number {
    const r = this.planet.type.rock;
    return r[Math.abs(Math.floor(y / 2)) % 2];
  }

  private board(): void {
    const moved = this.pack.transferAllTo(this.hold);
    const left = this.pack.count;
    this.suit.refill();
    this.leaveFoot();
    this.go('board');
    if (moved > 0) this.hud.toast(`Unloaded ${moved} units into the hold.`);
    if (left > 0) this.hud.toast(`The hold is full. ${left} units stay in your pack.`);
    this.save();
  }

  private rescue(): void {
    const lost = this.pack.count;
    this.pack.clear();
    this.suit.refill();
    this.leaveFoot();
    this.go('rescued');
    this.hud.message(
      'Oxygen ran out',
      `A rescue drone carried you back to the lander.${lost ? ` Your backpack (${lost} units) was left behind.` : ''}`,
      'bad',
    );
    this.save();
  }

  private leaveFoot(): void {
    this.astro = null;
    this.astroModel.group.visible = false;
    this.effects.laser(null);
    this.cam.snapNext = true;
  }

  private syncAstronautModel(a: AstronautState): void {
    const m = this.astroModel;
    m.group.position.copy(a.pos);
    m.group.rotation.y = a.yaw;
    const swing = a.onGround ? Math.sin(a.walkPhase) * 0.6 : 0.2;
    m.legs[0].rotation.x = swing;
    m.legs[1].rotation.x = -swing;
    m.flame.visible = a.jetting;
  }

  // ---------- scanning ----------

  private doScan(origin: THREE.Vector3): void {
    const r = this.scanner.scan(origin, this.ore.all(), this.time);
    if (!r) {
      this.hud.toast('Scanner recharging.');
      return;
    }
    const [common, uncommon, rare] = r.counts;
    this.hud.toast(
      common + uncommon + rare === 0
        ? 'Scan: no ore within 60 m.'
        : `Scan: ${rare} rare, ${uncommon} uncommon, ${common} common within 60 m.`,
    );
  }

  // ---------- docking ----------

  private startDocking(): void {
    this.go('escape');
    const start = this.lander.pos.clone();
    const mother = mothershipPositionFor(start);
    this.dock = { t: 0, start, camStart: this.view.camera.position.clone(), mother };
    this.mother.group.position.copy(mother);
    this.mother.group.visible = true;
    (this.mother.bayRing.material as THREE.MeshBasicMaterial).color.set(0xffb347);
    this.effects.marker(null);
    this.input.releaseAll();
    this.hud.toast('Escape velocity reached. Docking…');
  }

  private updateDocking(dt: number): void {
    const d = this.dock!;
    d.t = Math.min(1, d.t + dt / T.dock.duration);
    const pose = dockingPose(d.t, d.start, d.camStart, d.mother);
    const L = this.lander;
    L.pos.copy(pose.pos);
    L.pitch *= 0.95;
    L.roll *= 0.95;
    L.thrusting = d.t < 0.86;
    this.syncLanderModel();
    (this.mother.bayRing.material as THREE.MeshBasicMaterial).color.set(pose.bayLocked ? 0x7dff9a : 0xffb347);
    this.view.setSpaceMix(pose.spaceMix);
    this.cam.setPose(pose.camPos, pose.camLook);
    if (d.t >= 1) this.finishDocking();
  }

  private finishDocking(): void {
    const summary = this.hold.summary();
    const value = this.hold.value();
    this.hold.transferAllTo(this.bay);
    this.lander.fuel = 100;
    this.lander.vel.set(0, 0, 0);
    this.go('dockComplete');
    this.save();
    this.showDockedPanel(`Unloaded: ${summary}${value ? ` (worth ${value})` : ''}.`);
  }

  private showDockedPanel(lead: string): void {
    this.hud.message('Docked with the mothership', `${lead} Bay total: ${this.bay.value()}.`, 'good', [
      { label: 'Fly down again', onClick: () => this.descend() },
      ...this.planetOptions().map((o) => ({ label: `New planet: ${o.name}`, onClick: () => this.newPlanet(o.seed, o.typeId) })),
    ]);
  }

  planetOptions(): PlanetOption[] {
    return [1, 2, 3].map((i) => {
      const seed = Math.floor(hash3(this.planet.seed, i, 99) * 2147483647);
      const p = createPlanet(seed);
      return { seed, typeId: p.type.id, name: `${p.type.name} ${seed % 1000}` };
    });
  }

  private descend(): void {
    if (this.go('descend')) this.arrive();
  }

  private newPlanet(seed: number, typeId: PlanetTypeId): void {
    if (!this.go('newPlanet')) return;
    this.loadPlanet(seed, typeId);
    this.arrive();
  }

  // ---------- saving ----------

  save(): void {
    const data = this.toSave();
    if (data) void this.saves.save(data);
  }

  toSave(): SaveData | null {
    if (this.state !== 'landed' && this.state !== 'onFoot' && this.state !== 'docked') return null;
    const v = (p: THREE.Vector3) => ({ x: p.x, y: p.y, z: p.z });
    return {
      version: 1,
      savedAt: Date.now(),
      planet: { seed: this.planet.seed, typeId: this.planet.type.id },
      state: this.state,
      lander: { pos: v(this.lander.pos), yaw: this.lander.yaw, fuel: this.lander.fuel },
      astronaut: this.astro ? { pos: v(this.astro.pos), yaw: this.astro.yaw, o2: this.suit.o2 } : null,
      pack: this.pack.toJSON(),
      hold: this.hold.toJSON(),
      bay: this.bay.toJSON(),
      edits: this.allEdits,
      mined: this.allMined,
    };
  }

  private restore(d: SaveData): void {
    this.allEdits = d.edits;
    this.allMined = d.mined;
    this.pack = Inventory.fromJSON(T.inventory.pack, d.pack);
    this.hold = Inventory.fromJSON(T.inventory.hold, d.hold);
    this.bay = Inventory.fromJSON(Infinity, d.bay);
    this.loadPlanet(d.planet.seed, d.planet.typeId);
    const p = d.lander.pos;
    this.lander = createLander(new THREE.Vector3(p.x, p.y, p.z), d.lander.yaw);
    this.lander.fuel = d.lander.fuel;
    this.cam.snapNext = true;
    this.state = d.state;
    this.landerModel.group.visible = d.state !== 'docked';
    this.syncLanderModel();
    if (d.state === 'onFoot' && d.astronaut) {
      const ap = d.astronaut.pos;
      this.astro = createAstronaut(new THREE.Vector3(ap.x, ap.y, ap.z), d.astronaut.yaw);
      this.suit.o2 = d.astronaut.o2;
      this.astroModel.group.visible = true;
    }
    const focus = this.astro?.pos ?? this.lander.pos;
    this.refreshWorld(focus.x, focus.z, true);
    if (d.state === 'docked') {
      this.view.setSpaceMix(1);
      this.cam.setPose(this.lander.pos.clone().add(new THREE.Vector3(30, 5, 30)), this.lander.pos);
      this.showDockedPanel('Welcome back.');
    } else {
      this.hud.toast(`Welcome back to ${this.planet.type.name}.`);
    }
  }

  // ---------- helpers ----------

  private key(): string {
    return planetKey(this.planet.seed, this.planet.type.id);
  }

  private go(e: GameEvent): boolean {
    const n = nextState(this.state, e);
    if (!n) {
      console.warn(`Ignored ${e} while ${this.state}`);
      return false;
    }
    this.state = n;
    return true;
  }

  private floor = (x: number, z: number, fromY: number): number => floorAt(this.planet, this.edits, x, z, fromY);

  private refreshWorld(x: number, z: number, force = false): void {
    this.terrain?.update(x, z, force);
    this.horizon?.update(x, z, this.edits, force);
    const fresh = this.ore.ensureAround(x, z);
    if (fresh.length) this.oreView.add(fresh);
  }

  private raycast(from: THREE.Vector3, dir: THREE.Vector3, far: number, withOre: boolean): THREE.Intersection | null {
    this.ray.set(from, dir);
    this.ray.far = far;
    const targets = withOre ? [...this.terrainView.targets(), ...this.oreView.targets()] : this.terrainView.targets();
    return this.ray.intersectObjects(targets, false)[0] ?? null;
  }

  private syncLanderModel(): void {
    const m = this.landerModel;
    m.group.position.copy(this.lander.pos);
    landerQuaternion(this.lander, m.group.quaternion);
    m.flame.visible = this.lander.thrusting;
    if (this.lander.thrusting) m.flame.scale.setScalar(0.8 + Math.random() * 0.4);
  }

  // ---------- HUD ----------

  hudModel(): HudModel {
    const L = this.lander, type = this.planet.type;
    const flying = this.state === 'flying', landed = this.state === 'landed';
    const a = this.state === 'onFoot' ? this.astro : null;
    const ground = this.floor(L.pos.x, L.pos.z, L.pos.y);
    const altitude = L.pos.y - T.lander.legHeight - ground;
    const nearLander = !!a && a.pos.distanceTo(L.pos) <= T.astronaut.boardDistance;
    let hint = '';
    if (flying) hint = 'Space thrust · W/S A/D tilt · Q/E turn · R scan';
    else if (landed) hint = 'E step out · Space take off · R scan';
    else if (a) hint = nearLander ? 'E board the lander' : 'Hold left mouse or F to dig · R scan · Space jump, hold for jetpack';
    const navFrom = a ? { pos: a.pos, yaw: a.yaw, label: 'Lander', to: L.pos } : { pos: L.pos, yaw: L.yaw, label: 'Pad', to: this.planet.pad };
    const navDist = Math.hypot(navFrom.to.x - navFrom.pos.x, navFrom.to.z - navFrom.pos.z);
    return {
      planet: `${type.name} · gravity ${type.gravity.toFixed(1)} m/s²`,
      mode: flying ? 'flight' : landed ? 'landed' : a ? 'foot' : 'none',
      readouts:
        flying || landed
          ? flightReadouts({
              altitude: Math.max(0, altitude),
              down: -L.vel.y,
              side: Math.hypot(L.vel.x, L.vel.z),
              tilt: tiltDeg(L),
              slope: landed ? slopeDeg(this.planet, L.pos.x, L.pos.z) : this.lastSlope,
              fuel: L.fuel,
            })
          : [],
      escape: flying ? escapeProgress(altitude) : null,
      o2: a ? this.suit.o2 : null,
      jet: a ? a.jet : null,
      pack: `${this.pack.count}/${this.pack.capacity}`,
      hold: `${this.hold.count}/${this.hold.capacity}`,
      value: `Value ${this.pack.value() + this.hold.value()} · Bay ${this.bay.value()}`,
      nav: (flying || a) && navDist > 3
        ? { label: navFrom.label, angle: navAngleDeg(navFrom.pos, navFrom.yaw, navFrom.to), distance: formatDistance(navDist) }
        : null,
      hint,
      labels: this.oreLabels(),
      crosshair: !!a,
    };
  }

  private oreLabels(): HudModel['labels'] {
    const out: HudModel['labels'] = [];
    const cam = this.view.camera;
    const el = this.view.renderer.domElement;
    const from = this.astro?.pos ?? this.lander.pos;
    for (const l of this.ore.all()) {
      if (!this.scanner.isRevealed(l.id, this.time)) continue;
      const p = new THREE.Vector3(l.x, l.y + l.radius + 0.4, l.z).project(cam);
      if (p.z < -1 || p.z > 1) continue;
      const res = resource(l.resourceId);
      const dist = Math.hypot(l.x - from.x, l.y - from.y, l.z - from.z);
      const depth = Math.max(0, this.planet.height(l.x, l.z) - l.y);
      out.push({
        x: ((p.x + 1) / 2) * el.clientWidth,
        y: ((1 - p.y) / 2) * el.clientHeight,
        text: `${res.name} · ${formatDistance(dist)} · ${depth.toFixed(0)} m deep`,
        color: hex(res.color),
      });
    }
    return out;
  }

  // ---------- test hooks ----------

  snapshot(): Snapshot {
    return {
      state: this.state,
      planet: this.key(),
      pack: this.pack.count,
      hold: this.hold.count,
      bay: this.bay.count,
      chunks: this.terrainView.count,
      edits: this.edits.size,
      fuel: this.lander.fuel,
    };
  }

  /** Puts the lander on the pad with a gentle touchdown. */
  debugLand(): void {
    if (this.state !== 'flying') return;
    const p = this.planet.pad, L = this.lander;
    L.pos.set(p.x, p.y + T.lander.legHeight - 0.01, p.z);
    L.vel.set(0, -0.5, 0);
    L.pitch = 0;
    L.roll = 0;
    this.liftoffGrace = 0;
    this.updateFlying(1 / 60);
  }

  debugExit(): void {
    if (this.state === 'landed') this.exitLander();
  }

  /** Digs straight down onto the nearest lump until one unit is mined. Returns units mined. */
  debugMineNearest(maxSeconds = 30): number {
    const a = this.astro;
    if (!a || this.state !== 'onFoot') return 0;
    const lump = this.ore
      .all()
      .filter((l) => l.left > 0)
      .sort((p, q) => Math.hypot(p.x - a.pos.x, p.z - a.pos.z) - Math.hypot(q.x - a.pos.x, q.z - a.pos.z))[0];
    if (!lump) return 0;
    a.pos.set(lump.x + 2.5, this.planet.height(lump.x + 2.5, lump.z), lump.z);
    const before = this.pack.count;
    const dir = new THREE.Vector3(0, -1, 0);
    const step = 1 / 30;
    for (let t = 0; t < maxSeconds && this.pack.count === before; t += step) {
      const bottom = this.floor(lump.x, lump.z, this.planet.height(lump.x, lump.z));
      const point = new THREE.Vector3(lump.x, Math.max(bottom, lump.y + lump.radius * 0.5), lump.z);
      const hit = { point, dir };
      const c = this.dig.centre(hit);
      const lumps = this.ore.nearby(c.x, c.y, c.z, T.dig.radius + 1);
      this.handleDig(this.dig.tick(step, true, hit, { lumps, pack: this.pack, surfaceHeight: this.planet.height(c.x, c.z) }), c, lumps);
    }
    return this.pack.count - before;
  }

  debugBoard(): void {
    if (this.state === 'onFoot') this.board();
  }

  /** Lifts off and puts the lander just past escape altitude, climbing. */
  debugEscape(): void {
    if (this.state !== 'landed') return;
    this.go('takeoff');
    const L = this.lander;
    L.pos.y = this.floor(L.pos.x, L.pos.z, L.pos.y) + T.lander.legHeight + T.escape.altitude + 1;
    L.vel.set(0, 6, 0);
    this.updateFlying(1 / 60);
  }
}
```

- [ ] **Step 2: Write the controls**

`src/game/controls.ts`:
```ts
import type { Input } from '../core/input';
import type { Action } from '../data/bindings';

/** Mouse look with pointer lock (drag to look when the lock is refused), mouse digging and touch buttons. */
export function attachControls(canvas: HTMLCanvasElement, overlay: HTMLElement, input: Input): void {
  let locked = false;
  let dragging = false;
  let lastX = 0, lastY = 0;

  canvas.addEventListener('click', () => {
    if (locked || !canvas.requestPointerLock) return;
    try {
      const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => console.info('Pointer lock refused; drag with the mouse to look around.'));
    } catch {
      console.info('Pointer lock unavailable; drag with the mouse to look around.');
    }
  });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (!locked) input.release('dig');
  });
  canvas.addEventListener('mousedown', (e) => {
    if (locked && e.button === 0) input.press('dig');
    else if (!locked) {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.release('dig');
    dragging = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (locked) input.addMouse(e.movementX, e.movementY);
    else if (dragging) {
      input.addMouse(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  if (window.matchMedia('(pointer: coarse)').matches) buildTouch(canvas, overlay, input);
}

function buildTouch(canvas: HTMLCanvasElement, overlay: HTMLElement, input: Input): void {
  const pad = document.createElement('div');
  pad.className = 'touch';
  const buttons: [string, Action, string][] = [
    ['▲', 'forward', 'up'],
    ['▼', 'back', 'down'],
    ['◀', 'left', 'left'],
    ['▶', 'right', 'right'],
    ['Thrust', 'thrust', 'thrust'],
    ['Dig', 'dig', 'dig'],
    ['Scan', 'scan', 'scan'],
    ['E', 'interact', 'use'],
  ];
  for (const [label, action, cls] of buttons) {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = `touch-${cls}`;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      input.press(action);
    });
    const up = () => input.release(action);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    pad.appendChild(b);
  }
  overlay.appendChild(pad);

  let id: number | null = null, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    id = e.pointerId;
    lx = e.clientX;
    ly = e.clientY;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    input.addMouse((e.clientX - lx) * 1.5, (e.clientY - ly) * 1.5);
    lx = e.clientX;
    ly = e.clientY;
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId === id) id = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}
```

Append to `src/style.css`:
```css
#app canvas { touch-action: none; }
.touch button { position: absolute; width: 64px; height: 64px; border-radius: 50%; border: 1px solid rgba(160, 180, 255, 0.4); background: rgba(8, 10, 22, 0.55); color: #e8ecf8; font: 600 14px 'Pixelify Sans', monospace; touch-action: none; z-index: 5; }
.touch-up { left: 84px; bottom: 150px; }
.touch-down { left: 84px; bottom: 20px; }
.touch-left { left: 20px; bottom: 85px; }
.touch-right { left: 148px; bottom: 85px; }
.touch-thrust { right: 20px; bottom: 20px; width: 84px !important; height: 84px !important; }
.touch-dig { right: 120px; bottom: 30px; }
.touch-scan { right: 30px; bottom: 120px; }
.touch-use { right: 120px; bottom: 120px; }
@media (pointer: coarse) {
  #hud .hud-instruments, #hud .hud-suit { top: 100px; bottom: auto; }
}
```

In `index.html`, add inside `<head>`:
```html
  <link rel="icon" href="data:,">
```

- [ ] **Step 3: Write the test API**

`src/game/testApi.ts`:
```ts
import type { Game, Snapshot } from './game';

export interface DeepcoreTestApi {
  snapshot(): Snapshot;
  land(): void;
  exit(): void;
  mineNearest(maxSeconds?: number): number;
  board(): void;
  escape(): void;
  step(seconds: number): void;
}

declare global {
  interface Window {
    __deepcore?: DeepcoreTestApi;
  }
}

export function installTestApi(game: Game): void {
  window.__deepcore = {
    snapshot: () => game.snapshot(),
    land: () => game.debugLand(),
    exit: () => game.debugExit(),
    mineNearest: (s) => game.debugMineNearest(s),
    board: () => game.debugBoard(),
    escape: () => game.debugEscape(),
    step: (s) => game.step(s),
  };
}
```

- [ ] **Step 4: Write the boot code**

`src/main.ts` (replaces the temporary file):
```ts
import './style.css';
import { Input } from './core/input';
import { attachControls } from './game/controls';
import { Game } from './game/game';
import { installTestApi } from './game/testApi';
import type { SaveData } from './save/saveData';
import { IdbBackend, SaveStore, type SaveBackend } from './save/saveStore';
import { PlanetScene } from './scenes/planetScene';
import { Hud } from './ui/hud';

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

async function boot(): Promise<void> {
  const app = document.getElementById('app')!;
  const hud = new Hud(document.getElementById('hud')!);
  if (!hasWebGL()) {
    hud.fatal('This game needs WebGL, and your browser could not start it. Try another browser or turn on hardware acceleration.');
    return;
  }
  const params = new URLSearchParams(location.search);

  let backend: SaveBackend | null = null;
  try {
    backend = await IdbBackend.open();
  } catch (err) {
    console.warn('Saving unavailable.', err);
  }
  const saves = new SaveStore(backend);

  const view = new PlanetScene(app);
  const input = new Input();
  input.attach(window);
  attachControls(view.renderer.domElement, app, input);
  const game = new Game(view, hud, input, saves);

  let data: SaveData | null = null;
  let corrupt = false;
  if (!params.has('fresh')) ({ data, corrupt } = await saves.load());
  const seed = params.has('seed') ? Number(params.get('seed')) : undefined;
  game.start(data, Number.isFinite(seed) ? seed : undefined);
  if (!saves.available) hud.toast('Saving is unavailable in this browser, so progress will not be kept.');
  if (corrupt) hud.toast('Your save could not be read. A backup was kept and a new game started.');
  if (import.meta.env.DEV || params.has('test')) installTestApi(game);

  window.addEventListener('resize', () => view.resize());
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    game.update(dt);
    input.endFrame();
    view.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error(err);
  const hudEl = document.getElementById('hud');
  if (hudEl) new Hud(hudEl).fatal('Something went wrong while starting the game. Reload the page to try again.');
});
```

- [ ] **Step 5: Run the tests and the build**

Run: `npm test` then `npm run build`
Expected: PASS.

- [ ] **Step 6: Play it**

Run: `npm run dev` and open the printed URL.
Expected:
- The lander drifts toward the pad above a low-poly planet. The HUD shows readouts, the escape bar and the pad arrow.
- A soft landing says "Touchdown".
- E steps out. Mouse look works after clicking.
- Holding the left mouse button carves the ground with sparks. R shows ore outlines and labels.
- Mining shows "+1 …".
- E near the lander boards.
- Space climbs, and past 150 m the docking cutscene plays and the docked panel appears.
- "Fly down again" keeps your holes.
- Reloading the page restores the save.
- There are no console errors.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: wire up the game loop, controls and boot"
```

---

### Task 21: Browser smoke test

**Files:**
- Create: `playwright.config.ts`, `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `window.__deepcore` (Task 20).

- [ ] **Step 1: Write the config**

`playwright.config.ts`:
```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  use: {
    baseURL: 'http://localhost:5199',
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 800 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npx vite --port 5199 --strictPort',
    url: 'http://localhost:5199',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
```

`channel: 'chrome'` uses the installed Google Chrome, so `npx playwright install` is not needed.

- [ ] **Step 2: Write the smoke test**

`e2e/smoke.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

// window.__deepcore is typed by the global declaration in src/game/testApi.ts, which tsc compiles with the rest of src.

test('arrive, land, dig, board and dock', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('fonts.g')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/?test&fresh&seed=12345');
  await page.waitForFunction(() => !!window.__deepcore);
  await page.waitForFunction(() => window.__deepcore!.snapshot().chunks > 10, null, { timeout: 30_000 });
  const snap = () => page.evaluate(() => window.__deepcore!.snapshot());
  expect((await snap()).state).toBe('flying');
  await page.screenshot({ path: 'test-results/smoke-1-arrival.png' });

  await page.evaluate(() => window.__deepcore!.land());
  expect((await snap()).state).toBe('landed');

  await page.evaluate(() => window.__deepcore!.exit());
  expect((await snap()).state).toBe('onFoot');

  const mined = await page.evaluate(() => window.__deepcore!.mineNearest(30));
  expect(mined).toBeGreaterThan(0);
  expect((await snap()).edits).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/smoke-2-dig.png' });

  await page.evaluate(() => window.__deepcore!.board());
  expect((await snap()).hold).toBeGreaterThan(0);

  await page.evaluate(() => window.__deepcore!.escape());
  expect((await snap()).state).toBe('docking');
  await page.evaluate(() => window.__deepcore!.step(4));
  await page.screenshot({ path: 'test-results/smoke-3-docking.png' });
  await page.evaluate(() => window.__deepcore!.step(4));
  const end = await snap();
  expect(end.state).toBe('docked');
  expect(end.bay).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/smoke-4-docked.png' });

  expect(errors).toEqual([]);
});
```

- [ ] **Step 3: Run it**

Run: `npm run smoke`
Expected:
- PASS.
- Four screenshots in `test-results/`. Open them and check:
  - arrival: terrain, the lander and the HUD;
  - dig: a hole next to the astronaut;
  - docking: the mothership above with the lander rising;
  - docked: the space background and the docked panel.

If the test fails with "chunks > 10" timing out, check the console for worker errors. The client should fall back to the main thread after 5 s.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "test: add browser smoke test for a full planet visit"
```

---

### Task 22: README, performance check and playtest

**Files:**
- Create: `README.md`, `scripts/perf.ts`
- Modify: `package.json` (add a `perf` script)

- [ ] **Step 1: Write the performance script**

`scripts/perf.ts`:
```ts
import { createPlanet } from '../src/world/planet';
import { ChunkStore } from '../src/world/terrain/chunkStore';
import { wantedChunks } from '../src/world/terrain/streaming';

const planet = createPlanet(1, 'moon');
const store = new ChunkStore(planet);
let t = performance.now();
const first = store.load(wantedChunks(planet, 0, 0, 120, new Set()));
console.log(`Initial load: ${first.length} chunks in ${(performance.now() - t).toFixed(0)} ms`);

const times: number[] = [];
let chunks = 0;
for (let i = 0; i < 200; i++) {
  const x = (i % 20) * 1.1, z = Math.floor(i / 20) * 1.1;
  t = performance.now();
  const out = store.carve({ x, y: planet.height(x, z) - 0.5, z, r: 1.3 });
  times.push(performance.now() - t);
  chunks += out.length;
}
times.sort((a, b) => a - b);
const total = times.reduce((s, v) => s + v, 0);
console.log(
  `Carve: median ${times[100].toFixed(2)} ms, p95 ${times[190].toFixed(2)} ms, ` +
    `${(total / chunks).toFixed(2)} ms per re-meshed chunk (target: under 5 ms)`,
);
```

In `package.json` `scripts`, add:
```json
    "perf": "vite-node scripts/perf.ts"
```

(`vite-node` ships with Vitest.)

Run: `npm run perf`
Expected: the time per re-meshed chunk is under 5 ms. If it is not, profile `meshChunk` and `applyCarve` before going further, and note the numbers in the commit message.

- [ ] **Step 2: Write the README**

`README.md`:
````markdown
# Deepcore

An endless, procedural space mining game in low-poly 3D, running in the browser.
Fly your lander down to a planet, land it yourself, dig for buried ore, haul it back and climb to the mothership.

## Running

```bash
npm install
npm run dev      # start the game at the printed URL
npm test         # unit tests
npm run smoke    # browser smoke test (needs Google Chrome installed)
npm run perf     # terrain meshing timings
npm run build    # type check and production build in dist/
```

URL options: `?fresh` ignores the save, `?seed=123` picks the starting planet, and `?test` exposes the test hooks in production builds.

## Controls

| | Ship | On foot |
|---|---|---|
| Space | Thrust | Jump, hold for jetpack |
| W/S, ↑/↓ | Tilt forward/back | Walk |
| A/D | Roll | Strafe |
| ←/→ | Roll | Turn |
| Q/E | Turn | Q turns |
| Mouse | – | Look (click to lock, Esc to free) |
| Left mouse or F | – | Dig |
| R | Scan | Scan |
| E | Step out (when landed) | Board (near the lander) |
| Shift | – | Run |

Key bindings live in `src/data/bindings.ts` and every gameplay number in `src/data/tuning.ts`.

## Docs

- Design: `docs/design/space-mining-game.md`
- Milestone plans: `docs/plans/`
````

- [ ] **Step 3: Playtest each planet type**

Run `npm run dev`. Use `?fresh&seed=N` to force a new game, and the docked panel to switch planets. Check each item and write down anything that feels off, as tuning notes for milestone 5.

Every planet:
- [ ] Arrival drifts toward the pad and a soft landing on it is easy on the first or second try.
- [ ] The touchdown ring and drop line match where the lander actually lands.
- [ ] Crashing explains why and costs a quarter of the hold. "Try again" puts you back above the planet.
- [ ] On foot, walking, running, jumping and the jetpack feel responsive. The camera never ends up inside terrain, even in a tunnel.
- [ ] Digging is smooth and shows on screen immediately. Sparks change colour at ore.
- [ ] The scanner outlines lumps through the ground, with labels, and the summary counts look right.
- [ ] Pebbles hint at ore and vanish when dug.
- [ ] A full backpack stops mining with a message. Boarding unloads it. The oxygen warning blinks under 25%.
- [ ] Letting oxygen run out triggers the rescue drone and loses the backpack.
- [ ] Escape and docking play smoothly, the docked panel lists the cargo, and "Fly down again" shows your old holes.
- [ ] Reloading the page mid-dig restores the position, inventories, holes and mined lumps.

Per type:
- [ ] Calm moon: low gravity feels floaty but controllable. The jetpack can reach high ledges.
- [ ] Storm world: gusts push the lander noticeably but fairly. Landing in wind is a challenge, not luck.
- [ ] Asteroid: rough terrain and a small pad. Rare ore is worth the risk of landing off the pad.
- [ ] Giant: high gravity makes the landing tense and fuel matters. Walking feels heavy.

Performance:
- [ ] 60 fps on a mid-range laptop at 1080p (Chrome dev tools, Performance panel or the FPS meter).
- [ ] A carve shows within 2 frames.
- [ ] The first playable frame appears within 3 s of opening the page.

- [ ] **Step 4: Commit and push**

```bash
git add -A
git commit -m "docs: add README, performance script and playtest checklist"
git push origin main
```

---

## Self-review notes

- **Spec coverage:** every item in spec section 5 has a task:
  - planets: Task 2
  - terrain and carving: Tasks 3–6 and 19
  - landing: Tasks 9 and 20
  - on foot: Tasks 10, 11 and 20
  - digging and ore: Tasks 13, 14 and 19
  - scanner: Task 15
  - inventory: Task 12
  - escape and docking: Task 16
  - HUD and touch: Tasks 18 and 20
  - saving: Task 17
  - error handling: Tasks 6, 17 and 20
  - testing: every task, plus Task 21
  - performance: Task 22
- **Edits in the save:** the spec says edits are stored "as lists of spheres per chunk". The plan stores one list of spheres per planet. The `EditStore` builds its spatial index on load, so the result is the same, and the save stays simpler.
- **Not in this milestone** (spec 5.2): base, survival stats, galaxy map, selling and crafting.
