# Day and night, part 1: the sky and the clock: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Time passes on every world. One to three suns rise and set, the moons and the parent planet show in the sky
with real phases, eclipses happen when bodies line up, nights are as dark as the sky makes them, solar output follows
the light, and a HUD chip shows the local time and the next sunrise or sunset.

**Architecture:**
- **The star system** (`src/sky/system.ts`, new, pure): `makeSystem(seed, typeId, pad)` turns a world into suns,
  bodies, day length, latitude and landing hour.
- **The sky now** (`src/sky/sky.ts`, new, pure): `skyAt(system, clock)` gives each sun's direction, light and eclipsed
  share, and each body's direction and lit share. It also gives the night light, the solar share and the clock text.
- **Drawing** (`src/render/atmosphere.ts`, plus `src/render/skyView.ts`, new):
  - the rig gets one directional light per sun, fixed at open, and an `apply(now)` that moves them and sets the sky,
    hemisphere and star brightness;
  - `SkyView` draws a gradient dome (worlds with air), sun discs with glow, and body discs with a phase shader.
- **Wiring:**
  - `PlanetScene.open` takes `sky`, and `PlanetScene.setSky(now)` runs once a frame;
  - the session keeps `skyClock` (saved as `sky.clock`), feeds `session.sun` from `now.solar`, and fills the HUD
    chip.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/day-night-weather.md](../design/day-night-weather.md), sections 1–5, the clock chip from
section 8, and `sky.clock` from section 10. Weather (part 2) and space weather (part 3) are not in this plan.

## Global Constraints

- **`src/sky/` is pure:** no Three.js, no DOM. It imports only `src/core/random`, `src/data/planetTypes` and
  `src/data/tuning`.
- **New numbers** go in `src/data/tuning.ts` under a new `sky` block, each with a comment like its neighbours.
- **Determinism:** the system comes only from `(seed, typeId, pad)` through `mulberry32`/`hash3`, with no
  `Math.random`. The sky comes only from `(system, clock)`.
- **No allocation a frame:** `skyAt` with an `out` argument, `AtmosphereRig.apply`, `SkyView.update` and
  `PlanetScene.setSky`.
- **Shader compile cost:** the sky shaders have no loops and no noise calls. Their materials are warmed with the
  surface meshes in `warmShaders`. The light count is fixed at `open`, so programs never rebuild mid-visit.
- **The viewer is unchanged:** a scene opened without `sky` keeps today's fixed sun (tests check this).
- **Saves:** `sky` is a new optional field of the player record (`v` stays 4). Old saves start at the landing hour.
- **Tests per task:** the task's focused test files and `npx tsc --noEmit`. No full-suite run inside tasks; one full
  `npx vitest run` at the end (Task 7).
- **Commits:** stage files by name, never `git add -A` or `git add .`. No Co-Authored-By, no "Generated with", no
  tool-named folders. Plain conventional messages. Commit on `main` after each task.
- **Battery retune (spec section 2): not needed.** `STARTER_KIT` already holds a small reactor (`smr: 1`, 100 kW),
  so a starter base runs through any night. Leave `T.power` as it is.

## File map

| File | Change |
| --- | --- |
| `src/data/tuning.ts` | new `sky` block |
| `src/sky/system.ts` | new: `makeSystem`, types |
| `src/sky/sky.ts` | new: `skyAt`, `skyDir`, `discCover`, `localHour`, `clockText`, `nextSunEvent`, `skyChipText` |
| `src/render/atmosphere.ts` | one light per sun, `apply(now)`, current sky and hemisphere values |
| `src/render/skyView.ts` | new: dome, sun discs, body discs |
| `src/scene/planetScene.ts` | `SceneOptions.sky`, `setSky`, `paintSky` split out of `applyMode`, warm sky materials |
| `src/game/save.ts` | `PlayerRecord.sky?: { clock: number }` |
| `src/game/session.ts` | sky clock, `sun` from the sky, `debugSun` override, `debugSkyHour`, `HudState.sky` |
| `src/game/hud.ts`, `src/game/game.css` | the sky chip |
| `src/main.ts` | expose `debugSkyHour` next to `debugSun` |
| tests | `tests/sky/system.test.ts`, `tests/sky/sky.test.ts`, `tests/render/atmosphere.test.ts`, `tests/render/skyView.test.ts`, `tests/game/save.test.ts`, `tests/game/hud.test.ts` |

---

### Task 1: The star system

**Files:**
- Modify: `src/data/tuning.ts` (add the `sky` block after the `power` block)
- Create: `src/sky/system.ts`
- Test: `tests/sky/system.test.ts`

**Interfaces:**
- Produces: `makeSystem(seed: number, typeId: PlanetTypeId, pad?: number): StarSystem` and the types `Star`,
  `SkyBody`, `BodyKind`, `StarSystem`.

- [ ] **Step 1: Add the tuning block.** In `src/data/tuning.ts`, after the closing `},` of `power: { ... }`, add:

```ts
  // The sky (day and night design, 1-5): star systems, the clock, night light.
  sky: {
    suns: [0.6, 0.9],          // draw below 0.6: one sun; below 0.9: two; else three (about the real share)
    day: [7200, 18000],        // s, real length of a day: 2 to 5 hours
    landHour: [7.5, 9.5],      // local hour at landing
    latitude: 0.7,             // rad, the landing latitude is within ± this
    sunRadius: [0.0035, 0.0065], // rad, a main sun's angular radius
    sunDec: 0.25,              // rad, the main sun's declination is within ± this
    sunDrift: [0.08, 12],      // rad and days: the sun's declination wanders by ± this over this many days
    companion: [0.15, 0.7],    // rad, a companion sun's hour-angle offset from the main sun
    parentRadius: [0.09, 0.26], // rad, a parent planet's angular radius (18 to 30 degrees across)
    moonRadius: [0.004, 0.035], // rad, a moon's angular radius
    moonPeriod: [0.5, 6],      // days between a moon's new phases
    moonTilt: 0.12,            // rad, a moon's path is tilted by up to this
    nodeDays: [10, 40],        // days for a moon's tilt to come round (eclipses only some days)
    nightK: 10,                // night light per (lit share × albedo × angular radius²)
    nightMax: 0.25,            // night light at most, share of day ambient
    starlight: 0.012,          // night light from the stars alone, share of day ambient
    horizonFade: 0.08,         // sine of elevation over which a sun's light fades in at the horizon
  },
```

- [ ] **Step 2: Write the failing test.** Create `tests/sky/system.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { makeSystem } from '../../src/sky/system';
import { T } from '../../src/data/tuning';

const S = T.sky;

describe('makeSystem', () => {
  it('is the same for the same seed, type and pad', () => {
    expect(makeSystem(1234, 'moon', 0)).toEqual(makeSystem(1234, 'moon', 0));
    expect(makeSystem(1234, 'moon', 0)).not.toEqual(makeSystem(1235, 'moon', 0));
  });
  it('gives one sun about 60% of the time, two 30%, three 10%', () => {
    const n = [0, 0, 0, 0];
    for (let s = 1; s <= 2000; s++) n[makeSystem(s, 'storm').suns.length]++;
    expect(n[1] / 2000).toBeGreaterThan(0.54);
    expect(n[1] / 2000).toBeLessThan(0.66);
    expect(n[2] / 2000).toBeGreaterThan(0.25);
    expect(n[3] / 2000).toBeGreaterThan(0.06);
  });
  it('puts the brightest sun first', () => {
    for (let s = 1; s <= 300; s++) {
      const suns = makeSystem(s, 'giant').suns;
      for (const x of suns) expect(x.brightness).toBeLessThanOrEqual(suns[0].brightness);
      expect(suns[0].offset).toBe(0);
    }
  });
  it('gives moons a fixed parent planet, planets none', () => {
    for (let s = 1; s <= 200; s++) {
      for (const id of ['moon', 'ice'] as const) {
        const sys = makeSystem(s, id);
        expect(sys.isMoon).toBe(true);
        const parents = sys.bodies.filter((b) => b.fixed);
        expect(parents.length).toBe(1);
        expect(parents[0].radius).toBeGreaterThanOrEqual(S.parentRadius[0]);
        expect(parents[0].radius).toBeLessThanOrEqual(S.parentRadius[1]);
      }
      for (const id of ['storm', 'giant'] as const) {
        const sys = makeSystem(s, id);
        expect(sys.isMoon).toBe(false);
        expect(sys.bodies.every((b) => !b.fixed)).toBe(true);
        expect(sys.bodies.length).toBeLessThanOrEqual(4);
      }
      expect(makeSystem(s, 'asteroid').bodies).toEqual([]);
    }
  });
  it('keeps sizes, day length and landing hour in range', () => {
    for (let s = 1; s <= 300; s++) {
      const sys = makeSystem(s, 'moon');
      expect(sys.dayLength).toBeGreaterThanOrEqual(S.day[0]);
      expect(sys.dayLength).toBeLessThanOrEqual(S.day[1]);
      expect(sys.landHour).toBeGreaterThanOrEqual(S.landHour[0]);
      expect(sys.landHour).toBeLessThanOrEqual(S.landHour[1]);
      expect(Math.abs(sys.latitude)).toBeLessThanOrEqual(S.latitude);
      for (const b of sys.bodies.filter((x) => !x.fixed)) {
        expect(b.radius).toBeGreaterThanOrEqual(S.moonRadius[0]);
        expect(b.radius).toBeLessThanOrEqual(S.moonRadius[1]);
      }
    }
  });
  it('moves the fixed parent with the landing pad', () => {
    const a = makeSystem(77, 'moon', 0).bodies.find((b) => b.fixed)!.fixed!;
    const b = makeSystem(77, 'moon', 1).bodies.find((x) => x.fixed)!.fixed!;
    expect(a).not.toEqual(b);
  });
});
```

- [ ] **Step 3: Run it and see it fail.** Run `npx vitest run tests/sky/system.test.ts`. Expected: FAIL, cannot
  resolve `../../src/sky/system`.

- [ ] **Step 4: Write `src/sky/system.ts`.**

```ts
import { hash3, mulberry32 } from '../core/random';
import type { PlanetTypeId } from '../data/planetTypes';
import { T } from '../data/tuning';

const S = T.sky;

export type SpectralClass = 'F' | 'G' | 'K' | 'M';
/** A sun (day and night design, 1). Angles in radians. */
export interface Star {
  cls: SpectralClass;
  colour: number;
  /** Light relative to the main sun (the main sun is 1). */
  brightness: number;
  /** Angular radius. */
  radius: number;
  /** Hour angle behind the main sun (0 for the main sun). */
  offset: number;
  /** Declination added to the main sun's. */
  dec: number;
}
export type BodyKind = 'banded' | 'ringed' | 'rocky' | 'moon';
/** A planet or moon in the sky. Angles in radians. */
export interface SkyBody {
  kind: BodyKind;
  radius: number;
  albedo: number;
  /** Three colours: base, band, highlight (display hex). */
  colours: [number, number, number];
  rings: boolean;
  /** The parent planet seen from its tidally locked moon: a fixed hour angle and declination. Null for moving bodies. */
  fixed: { ha: number; dec: number } | null;
  /** Moving bodies: days of this world between new phases, starting phase angle, path tilt, node start and period. */
  period: number;
  phase0: number;
  tilt: number;
  node0: number;
  nodeDays: number;
}
export interface StarSystem {
  suns: Star[];
  bodies: SkyBody[];
  /** Whether this world is a moon (it has a fixed parent planet in its sky). */
  isMoon: boolean;
  /** Real seconds in one day. */
  dayLength: number;
  /** Local hour (0-24) when the clock is 0. */
  landHour: number;
  latitude: number;
  /** The main sun's declination. */
  sunDec: number;
}

const CLASS: Record<SpectralClass, { colour: number; light: number }> = {
  F: { colour: 0xf4f6ff, light: 1.3 },
  G: { colour: 0xfff4e0, light: 1 },
  K: { colour: 0xffd8a8, light: 0.6 },
  M: { colour: 0xffa060, light: 0.2 },
};
const PALETTES: Record<BodyKind, [number, number, number][]> = {
  banded: [[0xc9a27a, 0xa77a55, 0xe0c49c], [0xd8c0a0, 0xb09070, 0xf0e0c8], [0xb8a088, 0x8a6a50, 0xd8c8b0]],
  ringed: [[0x7fa8d8, 0x5a86c0, 0xa8c8ec], [0x9fc8d0, 0x78a8b4, 0xc8e4ea], [0xd8d0b0, 0xb8a880, 0xf0ead0]],
  rocky: [[0x8a7a6a, 0x6a5a4a, 0xaa9a8a], [0xa08060, 0x7a6048, 0xc0a080]],
  moon: [[0xb9b4ab, 0x8a857c, 0xd9d4cb], [0x9a948a, 0x6e6a62, 0xbab4aa], [0xc8bca8, 0x9a8c78, 0xe0d8c8]],
};

const lerp = (r: readonly [number, number], k: number) => r[0] + (r[1] - r[0]) * k;
const pick = <X>(xs: readonly X[], k: number): X => xs[Math.min(xs.length - 1, Math.floor(k * xs.length))];

function spectral(k: number): SpectralClass {
  return k < 0.15 ? 'F' : k < 0.5 ? 'G' : k < 0.85 ? 'K' : 'M';
}

function moon(r: () => number): SkyBody {
  return {
    kind: 'moon', radius: lerp(S.moonRadius, r() * r()), albedo: 0.1 + r() * 0.3, colours: pick(PALETTES.moon, r()), rings: false,
    fixed: null, period: lerp(S.moonPeriod, r()), phase0: r() * Math.PI * 2, tilt: (r() * 2 - 1) * S.moonTilt,
    node0: r() * Math.PI * 2, nodeDays: lerp(S.nodeDays, r()),
  };
}

/** The star system over a world (day and night design, 1): the same for the same seed, type and landing pad. */
export function makeSystem(seed: number, typeId: PlanetTypeId, pad = 0): StarSystem {
  const r = mulberry32(Math.floor(hash3(seed, 31, 977) * 0x7fffffff) + 1);
  const n = r() < S.suns[0] ? 1 : r() < (S.suns[1] - S.suns[0]) / (1 - S.suns[0]) ? 2 : 3;
  const mainCls = spectral(r());
  const suns: Star[] = [{ cls: mainCls, colour: CLASS[mainCls].colour, brightness: 1, radius: lerp(S.sunRadius, r()), offset: 0, dec: 0 }];
  for (let i = 1; i < n; i++) {
    const cls = spectral(r());
    const near = 0.3 + r() * 0.7; // how close the companion is: dimmer and smaller when far
    suns.push({
      cls, colour: CLASS[cls].colour, brightness: Math.min(0.95, (CLASS[cls].light / CLASS[mainCls].light) * near),
      radius: suns[0].radius * (0.4 + 0.6 * near), offset: (r() < 0.5 ? -1 : 1) * lerp(S.companion, r()), dec: (r() * 2 - 1) * 0.15,
    });
  }
  suns.sort((a, b) => b.brightness - a.brightness);
  const isMoon = typeId === 'moon' || typeId === 'ice';
  const bodies: SkyBody[] = [];
  if (isMoon) {
    const kind: BodyKind = typeId === 'ice' ? (r() < 0.6 ? 'ringed' : 'banded') : pick(['banded', 'banded', 'rocky', 'ringed'] as const, r());
    // Where the parent hangs depends on where on the moon you are: the landing pad moves it.
    const p = (k: number) => hash3(seed, pad, 4001 + k);
    bodies.push({
      kind, radius: lerp(S.parentRadius, r()), albedo: 0.35 + r() * 0.25, colours: pick(PALETTES[kind], r()), rings: kind === 'ringed',
      fixed: { ha: (p(0) - 0.5) * 1.6, dec: (p(1) - 0.5) * 0.9 }, period: 0, phase0: 0, tilt: 0, node0: 0, nodeDays: 1,
    });
    const sisters = Math.floor(r() * 4);
    for (let i = 0; i < sisters; i++) bodies.push(moon(r));
  } else if (typeId !== 'asteroid') {
    const count = Math.floor(r() * 5);
    for (let i = 0; i < count; i++) bodies.push(moon(r));
  }
  return {
    suns, bodies, isMoon, dayLength: lerp(S.day, r()), landHour: lerp(S.landHour, r()),
    latitude: (hash3(seed, pad, 4003) * 2 - 1) * S.latitude, sunDec: (r() * 2 - 1) * S.sunDec,
  };
}
```

  The `suns` count uses two draws: the first decides one sun, the second splits two from three among the rest.
  `(0.9 - 0.6) / (1 - 0.6) = 0.75`, which gives 30% and 10% overall.

- [ ] **Step 5: Run the test and see it pass.** Run `npx vitest run tests/sky/system.test.ts`. Expected: PASS (6
  tests).

- [ ] **Step 6: Typecheck.** Run `npx tsc --noEmit`. Expected: no errors.

- [ ] **Step 7: Commit.**

```bash
git add src/data/tuning.ts src/sky/system.ts tests/sky/system.test.ts
git commit -m "feat(sky): star systems made from the world seed"
```

---

### Task 2: The sky at a moment

**Files:**
- Create: `src/sky/sky.ts`
- Test: `tests/sky/sky.test.ts`

**Interfaces:**
- Consumes: `StarSystem`, `Star`, `SkyBody` from Task 1.
- Produces:
  - `skyAt(sys: StarSystem, clock: number, out?: SkyNow): SkyNow`
  - `newSkyNow(sys: StarSystem): SkyNow`
  - `skyDir(ha: number, dec: number, lat: number, out: Vec3): Vec3`
  - `discCover(rs: number, rb: number, d: number): number`
  - `localHour(sys, clock): number`
  - `clockText(hour: number): string`
  - `nextSunEvent(sys, clock): { kind: 'sunrise' | 'sunset'; in: number } | null`
  - `skyChipText(sys, clock, now): string`
  - `dayLengthText(sys): string`
  - Types: `Vec3 = [number, number, number]`, `SunNow`, `BodyNow`, `SkyNow`.

  World axes: +x east, +y up, −z north.

- [ ] **Step 1: Write the failing test.** Create `tests/sky/sky.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { makeSystem, type StarSystem } from '../../src/sky/system';
import { clockText, dayLengthText, discCover, localHour, nextSunEvent, newSkyNow, skyAt, skyChipText, skyDir, type Vec3 } from '../../src/sky/sky';

/** A plain one-sun system on the equator with the sun on the equator: noon overhead. */
function plain(extra: Partial<StarSystem> = {}): StarSystem {
  return {
    suns: [{ cls: 'G', colour: 0xffffff, brightness: 1, radius: 0.005, offset: 0, dec: 0 }], bodies: [], isMoon: false,
    dayLength: 7200, landHour: 0, latitude: 0, sunDec: 0, ...extra,
  };
}
const at = (sys: StarSystem, hour: number) => (hour / 24) * sys.dayLength;

describe('skyDir', () => {
  it('puts hour angle 0, declination 0 straight up on the equator', () => {
    const v = skyDir(0, 0, 0, [0, 0, 0]);
    expect(v[1]).toBeCloseTo(1);
  });
  it('rises in the east (hour angle −90° is +x)', () => {
    const v = skyDir(-Math.PI / 2, 0, 0, [0, 0, 0]);
    expect(v[0]).toBeCloseTo(1);
    expect(v[1]).toBeCloseTo(0);
  });
  it('is a unit vector', () => {
    const v = skyDir(0.7, 0.3, -0.5, [0, 0, 0]);
    expect(Math.hypot(...v)).toBeCloseTo(1);
  });
});

describe('discCover', () => {
  it('is 0 apart, 1 fully covered, 0.5-ish half over', () => {
    expect(discCover(1, 1, 3)).toBe(0);
    expect(discCover(1, 2, 0.5)).toBe(1);
    expect(discCover(1, 1, 0)).toBeCloseTo(1);
    const half = discCover(1, 100, 1); // a huge disc whose edge runs through the sun's middle
    expect(half).toBeGreaterThan(0.45);
    expect(half).toBeLessThan(0.55);
  });
  it('covers a small sun by a smaller moon by the area ratio when inside', () => {
    expect(discCover(1, 0.5, 0)).toBeCloseTo(0.25);
  });
});

describe('skyAt', () => {
  it('has the sun highest at noon and below the horizon at midnight', () => {
    const sys = plain();
    const noon = skyAt(sys, at(sys, 12));
    expect(noon.suns[0].height).toBeCloseTo(1, 3);
    expect(noon.solar).toBeCloseTo(1, 3);
    const night = skyAt(sys, at(sys, 0));
    expect(night.suns[0].height).toBeLessThan(0);
    expect(night.solar).toBe(0);
    expect(night.suns[0].light).toBe(0);
  });
  it('starts at the landing hour', () => {
    const sys = plain({ landHour: 8 });
    expect(localHour(sys, 0)).toBeCloseTo(8);
    expect(localHour(sys, sys.dayLength / 2)).toBeCloseTo(20);
  });
  it('shows the fixed parent full at midnight and new at noon, with its lit side to the sun', () => {
    const sys = plain({
      isMoon: true,
      bodies: [{ kind: 'banded', radius: 0.15, albedo: 0.5, colours: [0, 0, 0], rings: false, fixed: { ha: 0, dec: 0.3 }, period: 0, phase0: 0, tilt: 0, node0: 0, nodeDays: 1 }],
    });
    const mid = skyAt(sys, at(sys, 0)), noon = skyAt(sys, at(sys, 12)), eve = skyAt(sys, at(sys, 18));
    expect(mid.bodies[0].lit).toBeGreaterThan(0.95);
    expect(noon.bodies[0].lit).toBeLessThan(0.05);
    expect(eve.bodies[0].lit).toBeGreaterThan(0.4);
    expect(eve.bodies[0].lit).toBeLessThan(0.6);
    // The parent does not move.
    expect(mid.bodies[0].dir).toEqual(noon.bodies[0].dir);
    // A full parent lights the night; a bare sky gives only starlight.
    expect(mid.night).toBeGreaterThan(skyAt(plain(), at(plain(), 0)).night * 5);
  });
  it('dims a sun by the share a body covers', () => {
    // The parent sits exactly where the sun is at noon: a total eclipse at noon.
    const sys = plain({
      isMoon: true,
      bodies: [{ kind: 'rocky', radius: 0.1, albedo: 0.3, colours: [0, 0, 0], rings: false, fixed: { ha: 0, dec: 0 }, period: 0, phase0: 0, tilt: 0, node0: 0, nodeDays: 1 }],
    });
    const noon = skyAt(sys, at(sys, 12));
    expect(noon.suns[0].covered).toBe(1);
    expect(noon.solar).toBe(0);
    const later = skyAt(sys, at(sys, 14));
    expect(later.suns[0].covered).toBe(0);
  });
  it('adds a second sun\'s light to the solar share, at most 1', () => {
    const sys = plain();
    sys.suns.push({ cls: 'K', colour: 0xffd8a8, brightness: 0.5, radius: 0.003, offset: 0.4, dec: 0 });
    const s = skyAt(sys, at(sys, 12));
    expect(s.suns.length).toBe(2);
    expect(s.solar).toBe(1);
    const evening = skyAt(sys, at(sys, 17));
    expect(evening.solar).toBeGreaterThan(evening.suns[0].height);
  });
  it('reuses out without allocating new arrays', () => {
    const sys = makeSystem(42, 'storm');
    const out = newSkyNow(sys);
    const suns = out.suns, dir = out.suns[0].dir;
    skyAt(sys, 100, out);
    expect(out.suns).toBe(suns);
    expect(out.suns[0].dir).toBe(dir);
  });
  it('is the same for the same system and clock', () => {
    const sys = makeSystem(9, 'giant');
    expect(skyAt(sys, 4321)).toEqual(skyAt(sys, 4321));
  });
});

describe('clock text', () => {
  it('formats the local hour', () => {
    expect(clockText(0)).toBe('00:00');
    expect(clockText(14.5)).toBe('14:30');
    expect(clockText(23.999)).toBe('23:59');
  });
  it('finds the next sunset in the afternoon and sunrise at night', () => {
    const sys = plain();
    const pm = nextSunEvent(sys, at(sys, 15))!;
    expect(pm.kind).toBe('sunset');
    expect(pm.in).toBeCloseTo(at(sys, 3), -1);
    expect(nextSunEvent(sys, at(sys, 22))!.kind).toBe('sunrise');
  });
  it('writes the chip and the day length', () => {
    const sys = plain();
    const t = at(sys, 15);
    expect(skyChipText(sys, t, skyAt(sys, t))).toBe('☀ 15:00 · sunset in 15 min');
    const n = at(sys, 22);
    expect(skyChipText(sys, n, skyAt(sys, n))).toMatch(/^☾ 22:00 · sunrise in \d+ min$/);
    expect(dayLengthText(sys)).toBe('Day: 2 h 0 min');
  });
});
```

- [ ] **Step 2: Run it and see it fail.** Run `npx vitest run tests/sky/sky.test.ts`. Expected: FAIL, cannot resolve
  `../../src/sky/sky`.

- [ ] **Step 3: Write `src/sky/sky.ts`.**

```ts
import { T } from '../data/tuning';
import type { SkyBody, Star, StarSystem } from './system';

const S = T.sky;
const TAU = Math.PI * 2;

/** +x east, +y up, −z north. */
export type Vec3 = [number, number, number];
export interface SunNow {
  star: Star;
  dir: Vec3;
  /** Sine of the elevation: 1 overhead, below 0 under the horizon. */
  height: number;
  /** Share of its disc covered by bodies, 0 to 1. */
  covered: number;
  /** Its light on the ground: brightness × the horizon fade × what is not covered. */
  light: number;
}
export interface BodyNow {
  body: SkyBody;
  dir: Vec3;
  height: number;
  /** Share of its disc lit by the main sun, 0 (new) to 1 (full). */
  lit: number;
}
export interface SkyNow {
  hour: number;
  suns: SunNow[];
  bodies: BodyNow[];
  /** Night light, share of day ambient: starlight plus what the bodies reflect. */
  night: number;
  /** Solar panel share, 0 to 1 (replaces the base's fixed sun height factor). */
  solar: number;
}

/** A direction in the sky from hour angle, declination and latitude. Writes and returns `out`. */
export function skyDir(ha: number, dec: number, lat: number, out: Vec3): Vec3 {
  const cd = Math.cos(dec), sd = Math.sin(dec), cl = Math.cos(lat), sl = Math.sin(lat), ch = Math.cos(ha);
  const east = -cd * Math.sin(ha);
  const up = sl * sd + cl * cd * ch;
  const north = cl * sd - sl * cd * ch;
  out[0] = east;
  out[1] = up;
  out[2] = -north;
  return out;
}

/** Share of a disc of angular radius rs covered by a disc of radius rb whose middle is d away. */
export function discCover(rs: number, rb: number, d: number): number {
  if (d >= rs + rb) return 0;
  if (d <= rb - rs) return 1;
  if (d <= rs - rb) return (rb * rb) / (rs * rs);
  const a = Math.acos((d * d + rs * rs - rb * rb) / (2 * d * rs));
  const b = Math.acos((d * d + rb * rb - rs * rs) / (2 * d * rb));
  const area = rs * rs * (a - Math.sin(2 * a) / 2) + rb * rb * (b - Math.sin(2 * b) / 2);
  return Math.min(1, area / (Math.PI * rs * rs));
}

export function localHour(sys: StarSystem, clock: number): number {
  const h = (sys.landHour + (clock / sys.dayLength) * 24) % 24;
  return h < 0 ? h + 24 : h;
}

export function newSkyNow(sys: StarSystem): SkyNow {
  return {
    hour: 0, night: 0, solar: 0,
    suns: sys.suns.map((star) => ({ star, dir: [0, 1, 0] as Vec3, height: 0, covered: 0, light: 0 })),
    bodies: sys.bodies.map((body) => ({ body, dir: [0, 1, 0] as Vec3, height: 0, lit: 0 })),
  };
}

const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** The sky at `clock` seconds after landing (day and night design, 3-5). Fills `out` when given. */
export function skyAt(sys: StarSystem, clock: number, out: SkyNow = newSkyNow(sys)): SkyNow {
  const hour = localHour(sys, clock);
  out.hour = hour;
  const days = clock / sys.dayLength;
  const sunHa = (hour / 24) * TAU - Math.PI;
  const sunDec = sys.sunDec + S.sunDrift[0] * Math.sin((days / S.sunDrift[1]) * TAU);
  for (let i = 0; i < out.suns.length; i++) {
    const s = out.suns[i];
    skyDir(sunHa + s.star.offset, sunDec + s.star.dec, sys.latitude, s.dir);
    s.height = s.dir[1];
  }
  const main = out.suns[0].dir;
  let night = S.starlight;
  for (let i = 0; i < out.bodies.length; i++) {
    const b = out.bodies[i], B = b.body;
    if (B.fixed) skyDir(B.fixed.ha, B.fixed.dec, sys.latitude, b.dir);
    else {
      const ph = B.phase0 + (days / B.period) * TAU;
      const node = B.node0 + (days / B.nodeDays) * TAU;
      skyDir(sunHa + ph, sunDec + B.tilt * Math.sin(ph + node), sys.latitude, b.dir);
    }
    b.height = b.dir[1];
    b.lit = (1 - (main[0] * b.dir[0] + main[1] * b.dir[1] + main[2] * b.dir[2])) / 2;
    if (b.height > 0) night += b.lit * B.albedo * B.radius * B.radius * S.nightK * Math.min(1, b.height / 0.1);
  }
  out.night = Math.min(S.nightMax, night);
  let solar = 0;
  for (let i = 0; i < out.suns.length; i++) {
    const s = out.suns[i];
    let covered = 0;
    for (let j = 0; j < out.bodies.length; j++) covered += discCover(s.star.radius, out.bodies[j].body.radius, angle(s.dir, out.bodies[j].dir));
    s.covered = Math.min(1, covered);
    const fade = Math.max(0, Math.min(1, s.height / S.horizonFade));
    s.light = s.height > 0 ? s.star.brightness * fade * (1 - s.covered) : 0;
    if (s.height > 0) solar += s.star.brightness * s.height * (1 - s.covered);
  }
  out.solar = Math.min(1, solar);
  return out;
}

export function clockText(hour: number): string {
  const m = Math.floor(hour * 60) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

const scratch = (sys: StarSystem) => newSkyNow(sys);

/** The next time the main sun crosses the horizon, within one day: seconds from `clock`. */
export function nextSunEvent(sys: StarSystem, clock: number): { kind: 'sunrise' | 'sunset'; in: number } | null {
  const out = scratch(sys), step = sys.dayLength / 720;
  const up0 = skyAt(sys, clock, out).suns[0].height > 0;
  for (let t = step; t <= sys.dayLength; t += step) {
    if (skyAt(sys, clock + t, out).suns[0].height > 0 !== up0) return { kind: up0 ? 'sunset' : 'sunrise', in: t };
  }
  return null;
}

/** The HUD chip: "☀ 14:20 · sunset in 38 min". */
export function skyChipText(sys: StarSystem, clock: number, now: SkyNow): string {
  const icon = now.suns[0].height > 0 ? '☀' : '☾';
  const e = nextSunEvent(sys, clock);
  return `${icon} ${clockText(now.hour)}${e ? ` · ${e.kind} in ${Math.round(e.in / 60)} min` : ''}`;
}

export function dayLengthText(sys: StarSystem): string {
  const m = Math.round(sys.dayLength / 60);
  return `Day: ${Math.floor(m / 60)} h ${m % 60} min`;
}
```

  `nextSunEvent` steps up to 720 times, so call it a few times a second at most. The HUD chip is refreshed at the
  HUD's rate (Task 6), not every frame.

- [ ] **Step 4: Run the test and see it pass.** Run `npx vitest run tests/sky/sky.test.ts`. Expected: PASS. If
  "sunset in 15 min" is off by one minute because of the step size, keep the step and change the test to the computed
  `Math.round(e.in / 60)`. Don't change the rounding.

- [ ] **Step 5: Typecheck.** Run `npx tsc --noEmit`. Expected: no errors.

- [ ] **Step 6: Commit.**

```bash
git add src/sky/sky.ts tests/sky/sky.test.ts
git commit -m "feat(sky): sun paths, phases, eclipses, night light and the clock"
```

---

### Task 3: The rig follows the sky

**Files:**
- Modify: `src/render/atmosphere.ts`
- Test: `tests/render/atmosphere.test.ts` (add a `describe('AtmosphereRig.apply')` block)

**Interfaces:**
- Consumes: `SkyNow` from Task 2.
- Produces:
  - `new AtmosphereRig(scene, a, q, suns = 1)`;
  - `rig.suns: THREE.DirectionalLight[]`, with `rig.sun === rig.suns[0]`;
  - `rig.apply(now: SkyNow): void`;
  - `rig.skyColour(): THREE.Color`, the current sky (a shared instance: copy it, don't keep it);
  - `rig.horizonColour(): THREE.Color`;
  - `rig.surfaceHemi: { intensity: number; sky: THREE.Color; ground: THREE.Color }`;
  - `rig.starOpacity(): number`.

- [ ] **Step 1: Write the failing tests.** Append to `tests/render/atmosphere.test.ts`:

```ts
import { makeSystem } from '../../src/sky/system';
import { skyAt } from '../../src/sky/sky';

describe('AtmosphereRig.apply', () => {
  const sys = { ...makeSystem(5, 'storm'), latitude: 0, sunDec: 0, landHour: 0, dayLength: 7200 };
  sys.suns = [sys.suns[0]];
  sys.bodies = [];
  const at = (h: number) => skyAt(sys, (h / 24) * 7200);

  it('keeps today\'s fixed sun until apply is called', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    expect(rig.suns.length).toBe(1);
    expect(rig.sun.intensity).toBe(WORLD_LOOKS.storm.atmosphere.sunIntensity);
  });
  it('makes one light per sun, only the first casting a shadow', () => {
    const scene = new THREE.Scene();
    const rig = new AtmosphereRig(scene, WORLD_LOOKS.moon.atmosphere, QUALITY.high, 3);
    expect(rig.suns.length).toBe(3);
    expect(rig.suns.map((s) => s.castShadow)).toEqual([true, false, false]);
    expect(scene.children.filter((c) => c instanceof THREE.DirectionalLight).length).toBe(3);
  });
  it('puts the sun overhead at noon and turns it off at night', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    rig.apply(at(12));
    rig.follow(new THREE.Vector3(0, 0, 0));
    const d = rig.sun.position.clone().sub(rig.sun.target.position).normalize();
    expect(d.y).toBeGreaterThan(0.99);
    expect(rig.sun.intensity).toBeCloseTo(WORLD_LOOKS.storm.atmosphere.sunIntensity);
    rig.apply(at(0));
    expect(rig.sun.intensity).toBe(0);
  });
  it('darkens an air world\'s sky and hemisphere at night and shows its stars', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.storm.atmosphere, QUALITY.low);
    rig.apply(at(12));
    const day = rig.skyColour().clone(), dayHemi = rig.surfaceHemi.intensity;
    expect(rig.starOpacity()).toBe(0);
    rig.apply(at(0));
    expect(rig.skyColour().getHSL({ h: 0, s: 0, l: 0 }).l).toBeLessThan(day.getHSL({ h: 0, s: 0, l: 0 }).l / 4);
    expect(rig.surfaceHemi.intensity).toBeLessThan(dayHemi / 4);
    expect(rig.starOpacity()).toBeGreaterThan(0.5);
  });
  it('keeps an airless world\'s sky black with stars always out', () => {
    const rig = new AtmosphereRig(new THREE.Scene(), WORLD_LOOKS.moon.atmosphere, QUALITY.low);
    rig.apply(at(12));
    expect(rig.skyColour().getHex()).toBe(0x000000);
    expect(rig.starOpacity()).toBe(1);
  });
});
```

- [ ] **Step 2: Run it and see it fail.** Run `npx vitest run tests/render/atmosphere.test.ts`. Expected: FAIL
  (`rig.suns` undefined, `apply` not a function).

- [ ] **Step 3: Change `src/render/atmosphere.ts`.** Make these edits:

  1. Imports: add `import type { SkyNow } from '../sky/sky';` and `import { T } from '../data/tuning';`.
  2. Fields: replace `readonly sun: THREE.DirectionalLight;` with:

```ts
  /** One light per sun (fixed at construction, so shader programs never rebuild); the first is the main sun and casts the shadow. */
  readonly suns: THREE.DirectionalLight[] = [];
  readonly sun: THREE.DirectionalLight;
  /** The sky and sky light on the surface now (planetScene copies these unless underground or in the x-ray view). */
  readonly surfaceHemi = { intensity: 0, sky: new THREE.Color(), ground: new THREE.Color() };
  private readonly sky = new THREE.Color();
  private readonly horizon = new THREE.Color();
  private readonly daySky: THREE.Color;
  private readonly duskSky: THREE.Color;
  private readonly nightSky: THREE.Color;
  private stars01 = 1;
  /** Each extra sun's direction toward it (the main sun's is `dir`). */
  private readonly dirs: THREE.Vector3[] = [];
  private readonly tint: THREE.Color;
  private readonly sunColour = new THREE.Color();
```

  3. Constructor signature: `constructor(private scene: THREE.Scene, private a: Atmosphere, q: QualitySettings, sunCount = 1)`.
     Replace the block that makes `this.sun` (from `this.sun = new THREE.DirectionalLight(...)` through
     `this.sun.shadow.normalBias = 1.2;`) with:

```ts
    for (let i = 0; i < Math.max(1, sunCount); i++) {
      const l = new THREE.DirectionalLight(a.sun, i === 0 ? a.sunIntensity : 0);
      l.castShadow = i === 0;
      if (i === 0) {
        l.shadow.bias = -0.0015;
        l.shadow.normalBias = 1.2;
      }
      this.suns.push(l);
      this.dirs.push(this.dir.clone());
    }
    this.sun = this.suns[0];
    this.tint = new THREE.Color(a.sun);
    this.daySky = new THREE.Color(a.sky);
    this.duskSky = new THREE.Color(a.sky).lerp(new THREE.Color(0xc8603a), 0.6);
    this.nightSky = new THREE.Color(a.sky).multiplyScalar(0.06);
    this.sky.set(a.sky);
    this.horizon.set(a.sky);
    this.surfaceHemi.intensity = a.ambient;
    this.surfaceHemi.sky.set(a.ambientSky);
    this.surfaceHemi.ground.set(a.ambientGround);
```

     Replace the stars material with a transparent one:
     `new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 1 })`.
     Replace `scene.add(this.sun, this.sun.target, this.hemi, this.stars);` with:

```ts
    for (const l of this.suns) scene.add(l, l.target);
    scene.add(this.hemi, this.stars);
```

  4. Move the basis lines into a method, and call it from the constructor where they were:

```ts
  /** The shadow camera's right and up axes for the main sun's direction (same basis as Object3D.lookAt). */
  private basis(): void {
    const worldUp = Math.abs(this.dir.y) > 0.999 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    this.right.crossVectors(worldUp, this.dir).normalize();
    this.up.crossVectors(this.dir, this.right);
  }
```

     `this.dir` stops being readonly. Allocating `worldUp` in `basis` is the one exception to the no-allocation
     rule. Remove it by keeping two constant vectors as module constants (`const Y = new THREE.Vector3(0, 1, 0), Z =
     new THREE.Vector3(0, 0, 1);`) and using `Math.abs(this.dir.y) > 0.999 ? Z : Y`.

  5. `follow(target)`: after placing the main sun, place the extra suns the same way, without snapping:

```ts
    for (let i = 1; i < this.suns.length; i++) {
      const l = this.suns[i];
      l.target.position.copy(t);
      l.position.copy(t).addScaledVector(this.dirs[i], SUN_DISTANCE);
      l.target.updateMatrixWorld();
    }
```

  6. Add `apply`:

```ts
  /** Moves the suns and sets the sky, the sky light and the stars for this moment (day and night design, 3 and 5). */
  apply(now: SkyNow): void {
    const a = this.a;
    for (let i = 0; i < this.suns.length; i++) {
      const s = now.suns[i], l = this.suns[i];
      if (!s) { l.intensity = 0; continue; }
      const d = i === 0 ? this.dir : this.dirs[i];
      d.set(s.dir[0], Math.max(s.dir[1], 0.02), s.dir[2]).normalize();
      l.intensity = a.sunIntensity * s.light;
      l.color.copy(this.sunColour.setHex(s.star.colour)).multiply(this.tint);
    }
    this.basis();
    const h = now.suns[0].height, air = !a.stars;
    if (air) {
      if (h > 0) this.sky.copy(this.duskSky).lerp(this.daySky, Math.min(1, h * 3));
      else this.sky.copy(this.duskSky).lerp(this.nightSky, Math.min(1, -h * 4));
      this.horizon.copy(this.sky).lerp(this.duskSky, Math.max(0, 1 - Math.abs(h) * 4) * 0.7);
    } else {
      this.sky.setHex(0x000000);
      this.horizon.setHex(0x000000);
    }
    const day = air ? Math.max(0, Math.min(1, h * 4 + 0.15)) : Math.max(0, Math.min(1, h * 10));
    this.surfaceHemi.intensity = a.ambient * Math.max(day, now.night);
    this.stars01 = air ? Math.max(0, Math.min(1, -h * 5)) * (a.haze > 0.0025 ? 0.3 : 0.8) : 1;
    const m = this.stars.material as THREE.PointsMaterial;
    m.opacity = this.stars01;
    this.stars.visible = this.stars01 > 0;
    if (this.scene.fog) this.scene.fog.color.copy(this.horizon);
  }

  starOpacity(): number { return this.stars01; }
  horizonColour(): THREE.Color { return this.horizon; }
```

  7. `skyColour()` returns `this.sky` instead of a new colour, keeping its doc comment.
  8. `dispose()`: remove every sun and target:
     `for (const l of this.suns) { this.scene.remove(l, l.target); l.shadow.dispose(); }`, then
     `this.scene.remove(this.hemi, this.stars)`. Keep the star geometry and material disposal.

  The constructor's first `this.stars.visible = a.stars` line stays. Until `apply` runs, everything is as today.

- [ ] **Step 4: Run the tests and see them pass.** Run `npx vitest run tests/render/atmosphere.test.ts`. Expected:
  PASS, old and new.

- [ ] **Step 5: Run the scene tests that build a rig.** Run `npx vitest run tests/scene/planetScene.light.test.ts
  tests/scene/planetSceneParts.test.ts`. Expected: PASS. A caller that kept `skyColour()` as its own colour would
  now share it. `planetScene.ts` line ~2177 assigns it to `scene.background`. Change that line to
  `(this.scene.background instanceof THREE.Color ? this.scene.background : (this.scene.background = new THREE.Color())).copy(this.rig!.horizonColour());`
  so the background is a copy.

- [ ] **Step 6: Typecheck.** Run `npx tsc --noEmit`. Expected: no errors.

- [ ] **Step 7: Commit.**

```bash
git add src/render/atmosphere.ts src/scene/planetScene.ts tests/render/atmosphere.test.ts
git commit -m "feat(render): the sky rig moves its suns and darkens the sky with the clock"
```

---

### Task 4: Drawing the sky: dome, suns, planets and moons

**Files:**
- Create: `src/render/skyView.ts`
- Test: `tests/render/skyView.test.ts`

**Interfaces:**
- Consumes: `StarSystem` (Task 1), `SkyNow` (Task 2).
- Produces: `class SkyView { readonly group: THREE.Group; readonly materials: THREE.Material[]; constructor(sys:
  StarSystem, air: boolean); update(now: SkyNow, cam: THREE.Vector3, sky: THREE.Color, horizon: THREE.Color): void;
  dispose(): void }`, and the exported constant `SKY_DISTANCE = 4500`.

- [ ] **Step 1: Write the failing test.** Create `tests/render/skyView.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SkyView, SKY_DISTANCE } from '../../src/render/skyView';
import { makeSystem } from '../../src/sky/system';
import { skyAt } from '../../src/sky/sky';

const findMoon = () => { for (let s = 1; ; s++) { const sys = makeSystem(s, 'moon'); if (sys.bodies.length >= 2) return sys; } };

describe('SkyView', () => {
  it('has a disc per sun and per body, and a dome only on air worlds', () => {
    const sys = findMoon();
    const air = new SkyView(sys, true), bare = new SkyView(sys, false);
    const count = (v: SkyView) => v.group.children.length;
    expect(count(air)).toBe(1 + sys.suns.length + sys.bodies.length);
    expect(count(bare)).toBe(sys.suns.length + sys.bodies.length);
  });
  it('places each disc along its direction at the sky distance, sized by its angular radius', () => {
    const sys = findMoon();
    const v = new SkyView(sys, false), cam = new THREE.Vector3(10, 5, -3);
    const now = skyAt(sys, 1000);
    v.update(now, cam, new THREE.Color(0), new THREE.Color(0));
    const parent = v.group.children[sys.suns.length] as THREE.Mesh;
    const d = parent.position.clone().sub(cam);
    expect(d.length()).toBeCloseTo(SKY_DISTANCE, 0);
    expect(d.normalize().dot(new THREE.Vector3(...now.bodies[0].dir))).toBeGreaterThan(0.9999);
    const want = 2 * SKY_DISTANCE * Math.tan(sys.bodies[0].radius) * (sys.bodies[0].rings ? 2.4 : 1);
    expect(parent.scale.x).toBeCloseTo(want, 3);
  });
  it('hides bodies under the horizon and feeds the phase to the shader', () => {
    const sys = findMoon();
    const v = new SkyView(sys, false), now = skyAt(sys, 0);
    v.update(now, new THREE.Vector3(), new THREE.Color(0), new THREE.Color(0));
    now.bodies.forEach((b, i) => {
      const m = v.group.children[sys.suns.length + i] as THREE.Mesh;
      expect(m.visible).toBe(b.height > -0.3);
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      expect(u.uSun.value).toBeInstanceOf(THREE.Vector3);
    });
  });
  it('uses no loops in its shaders', () => {
    const v = new SkyView(findMoon(), true);
    for (const m of v.materials) {
      const s = m as THREE.ShaderMaterial;
      expect(s.fragmentShader).not.toMatch(/\bfor\s*\(/);
      expect(s.fog).toBe(false);
      expect(s.depthWrite).toBe(false);
    }
  });
});
```

- [ ] **Step 2: Run it and see it fail.** Run `npx vitest run tests/render/skyView.test.ts`. Expected: FAIL, cannot
  resolve `../../src/render/skyView`.

- [ ] **Step 3: Write `src/render/skyView.ts`.**

```ts
import * as THREE from 'three';
import type { SkyNow } from '../sky/sky';
import type { StarSystem } from '../sky/system';

/** How far out the sky discs are drawn, metres: inside the camera's far plane (9000), beyond the stars' fog. */
export const SKY_DISTANCE = 4500;

const QUAD_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// A sun: a bright core and a soft glow, added to the sky.
const SUN_FS = /* glsl */ `
uniform vec3 uColour; uniform float uLight; uniform float uCore;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float core = 1.0 - smoothstep(uCore * 0.9, uCore, r);
  float glow = pow(max(0.0, 1.0 - r), 3.0) * 0.6;
  float a = (core + glow) * uLight;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uColour * a, a);
}`;

// A planet or moon: a lit sphere seen as a disc, bands, an optional ring; the dark side takes the sky's colour on air
// worlds (it hides what is behind it, as the real one does).
const BODY_FS = /* glsl */ `
uniform vec3 uSun; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uDark;
uniform float uRings; uniform float uBands; uniform float uSeed;
varying vec2 vUv;
void main() {
  vec2 p = vUv * (uRings > 0.5 ? 2.4 : 1.0);
  float r2 = dot(p, p);
  // The ring: a thin tilted ellipse round the disc, drawn where the disc isn't in front of it.
  float ry = p.y + p.x * 0.25;
  float ring = uRings * step(r2, 5.76) * (1.0 - smoothstep(0.0, 0.07, abs(length(vec2(p.x, ry * 4.5)) - 1.9))) * step(1.0, r2 + step(0.0, ry) * 2.0);
  if (r2 > 1.0) {
    if (ring < 0.01) discard;
    gl_FragColor = vec4(mix(uDark, uC, 0.8) , ring * 0.85);
    return;
  }
  // The disc's +z points away from the camera (SkyView.place), so the seen half has negative z.
  vec3 n = vec3(p, -sqrt(1.0 - r2));
  float lit = smoothstep(-0.05, 0.12, dot(n, uSun));
  float band = 0.5 + 0.5 * sin((p.y + 0.15 * sin(p.x * 3.0 + uSeed)) * uBands);
  vec3 surface = mix(uA, uB, band * step(0.5, uBands * 0.1));
  surface = mix(surface, uC, smoothstep(0.85, 1.0, band) * 0.4);
  gl_FragColor = vec4(mix(uDark, surface * (0.35 + 0.65 * dot(n, uSun) * 0.5 + 0.5 * lit), lit), 1.0);
}`;

const DOME_VS = /* glsl */ `
varying vec3 vDir;
void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DOME_FS = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHorizon;
varying vec3 vDir;
void main() { gl_FragColor = vec4(mix(uHorizon, uTop, smoothstep(0.0, 0.45, max(vDir.y, 0.0))), 1.0); }`;

const shader = (vs: string, fs: string, uniforms: Record<string, THREE.IUniform>, additive = false) =>
  new THREE.ShaderMaterial({
    vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    ...(additive ? { blending: THREE.AdditiveBlending } : {}),
  });

/** The sky's dome (air worlds), its suns, and its planets and moons with their phases (day and night design, 3-4). */
export class SkyView {
  readonly group = new THREE.Group();
  readonly materials: THREE.Material[] = [];
  private readonly dome: THREE.Mesh | null = null;
  private readonly suns: THREE.Mesh[] = [];
  private readonly bodies: THREE.Mesh[] = [];
  private readonly quad = new THREE.PlaneGeometry(1, 1);
  private readonly v = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly zero = new THREE.Vector3();
  private readonly upY = new THREE.Vector3(0, 1, 0);
  private readonly sunLocal = new THREE.Vector3();
  private readonly inv = new THREE.Quaternion();

  constructor(private readonly sys: StarSystem, air: boolean) {
    this.group.renderOrder = -10;
    if (air) {
      const mat = shader(DOME_VS, DOME_FS, { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } });
      mat.side = THREE.BackSide;
      mat.transparent = false;
      this.dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_DISTANCE + 200, 24, 12), mat);
      this.dome.renderOrder = -12;
      this.dome.frustumCulled = false;
      this.materials.push(mat);
      this.group.add(this.dome);
    }
    for (const s of sys.suns) {
      const mat = shader(QUAD_VS, SUN_FS, { uColour: { value: new THREE.Color(s.colour) }, uLight: { value: 1 }, uCore: { value: 0.12 } }, true);
      const mesh = new THREE.Mesh(this.quad, mat);
      mesh.renderOrder = -11;
      mesh.frustumCulled = false;
      this.materials.push(mat);
      this.suns.push(mesh);
      this.group.add(mesh);
    }
    sys.bodies.forEach((b, i) => {
      const mat = shader(QUAD_VS, BODY_FS, {
        uSun: { value: new THREE.Vector3(0, 0, 1) }, uA: { value: new THREE.Color(b.colours[0]) }, uB: { value: new THREE.Color(b.colours[1]) },
        uC: { value: new THREE.Color(b.colours[2]) }, uDark: { value: new THREE.Color(0x05060a) }, uRings: { value: b.rings ? 1 : 0 },
        uBands: { value: b.kind === 'banded' || b.kind === 'ringed' ? 14 : 0 }, uSeed: { value: i * 1.7 },
      });
      const mesh = new THREE.Mesh(this.quad, mat);
      mesh.renderOrder = -10;
      mesh.frustumCulled = false;
      this.materials.push(mat);
      this.bodies.push(mesh);
      this.group.add(mesh);
    });
  }

  /** Places everything round the camera for this moment; `sky` and `horizon` are the rig's colours now. */
  update(now: SkyNow, cam: THREE.Vector3, sky: THREE.Color, horizon: THREE.Color): void {
    if (this.dome) {
      this.dome.position.copy(cam);
      const u = (this.dome.material as THREE.ShaderMaterial).uniforms;
      (u.uTop.value as THREE.Color).copy(sky);
      (u.uHorizon.value as THREE.Color).copy(horizon);
    }
    now.suns.forEach((s, i) => {
      const mesh = this.suns[i];
      mesh.visible = s.height > -0.05;
      if (!mesh.visible) return;
      this.place(mesh, cam, s.dir, s.star.radius * 8);
      // An eclipsed sun keeps its core but loses its glow (the body disc drawn after it hides the core).
      (mesh.material as THREE.ShaderMaterial).uniforms.uLight.value = 1 - s.covered * 0.8;
    });
    const main = now.suns[0].dir;
    now.bodies.forEach((b, i) => {
      const mesh = this.bodies[i];
      mesh.visible = b.height > -0.3;
      if (!mesh.visible) return;
      this.place(mesh, cam, b.dir, b.body.radius * (b.body.rings ? 2.4 : 1));
      const u = (mesh.material as THREE.ShaderMaterial).uniforms;
      // The main sun's direction in the disc's own frame: x right, y up, z toward the camera.
      this.inv.copy(mesh.quaternion).invert();
      (u.uSun.value as THREE.Vector3).copy(this.sunLocal.set(main[0], main[1], main[2]).applyQuaternion(this.inv));
      (u.uDark.value as THREE.Color).copy(this.dome ? sky : (u.uDark.value as THREE.Color).setHex(0x05060a));
    });
  }

  /** A camera-facing disc `angRadius` radians across its half-width, SKY_DISTANCE out along `dir`. */
  private place(mesh: THREE.Mesh, cam: THREE.Vector3, dir: readonly number[], angRadius: number): void {
    mesh.position.set(dir[0], dir[1], dir[2]).multiplyScalar(SKY_DISTANCE).add(cam);
    // Matrix4.lookAt(eye, target, up) points +z from target to eye: with eye = dir and target = 0, the disc's +z
    // points along dir (away from the camera); the quads are double-sided, and the sun vector is taken into the disc's
    // frame through the same quaternion, so the lit side is right either way.
    const pole = Math.abs(dir[1]) > 0.999;
    this.upY.set(0, pole ? 0 : 1, pole ? 1 : 0);
    this.v.set(dir[0], dir[1], dir[2]);
    this.m.lookAt(this.v, this.zero, this.upY);
    mesh.quaternion.setFromRotationMatrix(this.m);
    const size = 2 * SKY_DISTANCE * Math.tan(angRadius);
    mesh.scale.set(size, size, 1);
  }

  dispose(): void {
    this.quad.dispose();
    this.dome?.geometry.dispose();
    for (const m of this.materials) m.dispose();
  }
}
```

  The quads are double-sided (`shader()`), and the dome sets `BackSide` after. The body shader's sphere normal has
  negative z because the disc's +z points away from the camera. Task 7's screenshots check by eye that the lit side
  faces the sun. If it faces away, flip the sign there and nowhere else.

- [ ] **Step 4: Run the test and see it pass.** Run `npx vitest run tests/render/skyView.test.ts`. Expected: PASS.

- [ ] **Step 5: Typecheck.** Run `npx tsc --noEmit`. Expected: no errors.

- [ ] **Step 6: Commit.**

```bash
git add src/render/skyView.ts tests/render/skyView.test.ts
git commit -m "feat(render): sky dome, sun discs, and planets and moons with phases"
```

---

### Task 5: The scene opens with a sky and follows it

**Files:**
- Modify: `src/scene/planetScene.ts` (`SceneOptions`, `open`, `applyMode`, `warmShaders`, `close`, new `setSky`)
- Test: `tests/scene/planetScene.light.test.ts` (add one `it`) or a new `tests/scene/planetSceneSky.test.ts`. Use
  whichever of the existing scene tests already opens a scene headlessly, and copy its setup (`planetSceneParts.test.ts`
  builds the parts without WebGL).

**Interfaces:**
- Consumes: `StarSystem`, `SkyNow`, `AtmosphereRig.apply`, `surfaceHemi`, `skyColour`, `horizonColour`,
  `SkyView`.
- Produces: `SceneOptions.sky?: StarSystem` and `PlanetScene.setSky(now: SkyNow): void`.

- [ ] **Step 1: Write the failing test.** Using the setup of the existing headless scene test, open a scene with
  `sky: makeSystem(seed, typeId)`. Check that:
  - the scene holds one `DirectionalLight` per sun;
  - after `setSky(skyAt(sys, noonClock))`, `scene.background` (a `Color`) equals `rig.horizonColour()`;
  - after `setSky(skyAt(sys, midnightClock))` on a storm world, the hemisphere light's intensity is below a quarter
    of its noon value.

  A scene opened **without** `sky` has one directional light, and its hemisphere intensity equals the preset's
  `ambient` after any frame (the viewer is unchanged).

```ts
it('opens with one light per sun and follows setSky; without a sky it stays as today', () => {
  const sys = { ...makeSystem(3, 'storm'), latitude: 0, sunDec: 0, landHour: 0, dayLength: 7200 };
  const { scene, three } = openHeadless('storm', { sky: sys }); // the existing test's helper, or its inline setup
  const lights = three.children.filter((c) => c instanceof THREE.DirectionalLight);
  expect(lights.length).toBe(sys.suns.length);
  scene.setSky(skyAt(sys, 3600));      // noon
  const hemi = three.children.find((c) => c instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  const noonHemi = hemi.intensity;
  scene.setSky(skyAt(sys, 0));         // midnight
  expect(hemi.intensity).toBeLessThan(noonHemi / 4);
  const plain = openHeadless('storm', {});
  expect(plain.three.children.filter((c) => c instanceof THREE.DirectionalLight).length).toBe(1);
});
```

  If no headless open exists, test `setSky`'s pieces through a small exported function instead:
  `paintSurfaceSky(rig, scene, mode)` (Step 3). Don't build a WebGL renderer in a unit test.

- [ ] **Step 2: Run it and see it fail.** Expected: FAIL (`sky` not in `SceneOptions`, `setSky` missing).

- [ ] **Step 3: Change `src/scene/planetScene.ts`:**

  1. Imports: `import { SkyView } from '../render/skyView';` and
     `import type { StarSystem } from '../sky/system'; import type { SkyNow } from '../sky/sky';`.
  2. `SceneOptions`: add `/** The world's star system (day and night design): the sky moves with setSky. Without it the sun stands still (the viewer). */ sky?: StarSystem;`
  3. Fields: `private skyView: SkyView | null = null;`
  4. In `open`, replace `this.rig = new AtmosphereRig(this.scene, look.atmosphere, q);` with:

```ts
    this.rig = new AtmosphereRig(this.scene, look.atmosphere, q, opts.sky?.suns.length ?? 1);
    if (opts.sky) {
      this.skyView = new SkyView(opts.sky, !look.atmosphere.stars);
      this.scene.add(this.skyView.group);
    }
```

     Delete the three lines that cache `hemiNormal`, `hemiSky` and `hemiGround` from the rig, and the three fields.
     `paintSky` reads the rig's `surfaceHemi` instead.
  5. Split the lower half of `applyMode` (from `// An open pit keeps the surface sky…` to `this.lightTex.setOn(!see);`)
     into `private paintSky(): void`. It works out `darkSky`, `xrayUnder` and `see` from `this.mode`,
     `this.underground` and `this.see`, and does the same assignments. The surface branch copies the rig's
     `horizonColour()` into the background colour (Task 3, Step 5), and the hemisphere takes
     `rig.surfaceHemi.intensity`, `.sky` and `.ground`. `applyMode` calls `this.paintSky()` at the end. The sky view
     shows only on the surface: `if (this.skyView) this.skyView.group.visible = !darkSky && !see;`.
  6. Add:

```ts
  /** Moves the sky to this moment (day and night design): suns, sky colour, sky light, stars and the sky's discs. */
  setSky(now: SkyNow): void {
    const rig = this.rig;
    if (!rig) return;
    rig.apply(now);
    this.skyView?.update(now, this.camera.position, rig.skyColour(), rig.horizonColour());
    this.paintSky();
  }
```

  7. `warmShaders`: add `...(this.skyView ? [this.skyView.group] : [])` to the **surface** list compiled under
     `this.rigFog` (the list passed in `compile(this.rigFog, surface)`).
  8. `close`: before `this.rig?.dispose();` add
     `if (this.skyView) { this.scene.remove(this.skyView.group); this.skyView.dispose(); this.skyView = null; }`.

- [ ] **Step 4: Run the test and see it pass.** Run the new test file, then `npx vitest run tests/scene
  tests/render`. Expected: PASS.

- [ ] **Step 5: Typecheck.** Run `npx tsc --noEmit`. Expected: no errors.

- [ ] **Step 6: Commit.**

```bash
git add src/scene/planetScene.ts tests/scene/<the test file>
git commit -m "feat(scene): the planet scene opens with its star system and follows the sky"
```

---

### Task 6: The game's clock, power, save and HUD chip

**Files:**
- Modify: `src/game/save.ts`, `src/game/session.ts`, `src/game/hud.ts`, `src/game/game.css`, `src/main.ts`
- Test: `tests/game/save.test.ts` (add), `tests/game/hud.test.ts` (add)

**Interfaces:**
- Consumes: `makeSystem`, `skyAt`, `newSkyNow`, `skyChipText`, `dayLengthText`, `PlanetScene.setSky`,
  `SceneOptions.sky`.
- Produces:
  - `PlayerRecord.sky?: { clock: number }`;
  - `HudState.sky: { text: string; night: boolean; title: string } | null`;
  - `session.debugSkyHour(hour: number): number`, exposed in `main.ts` next to `debugSun`.

- [ ] **Step 1: Write the failing tests.**

  In `tests/game/save.test.ts`, use the file's existing record-making helper (the one other tests pass to
  `encodePlayer`) and add:

```ts
it('keeps the sky clock, and loads a record without one', () => {
  const r = { ...makeRecord(), sky: { clock: 1234.5 } };
  expect(decodePlayer(encodePlayer(r)).sky).toEqual({ clock: 1234.5 });
  const { sky: _, ...old } = r;
  expect(decodePlayer(encodePlayer(old)).sky).toBeUndefined();
  expect(() => decodePlayer(encodePlayer({ ...r, sky: { clock: -1 } }))).toThrow('Player record is corrupt');
});
```

  In `tests/game/hud.test.ts`, use the file's existing `Hud` setup and `HudState` fixture and add:

```ts
it('shows the sky chip and hides it with no sky', () => {
  hud.update({ ...state, sky: { text: '☀ 14:20 · sunset in 38 min', night: false, title: 'Day: 3 h 20 min' } });
  const chip = root.querySelector('.sky-clock') as HTMLElement;
  expect(chip.hidden).toBe(false);
  expect(chip.textContent).toBe('☀ 14:20 · sunset in 38 min');
  expect(chip.title).toBe('Day: 3 h 20 min');
  hud.update({ ...state, sky: null });
  expect(chip.hidden).toBe(true);
});
```

  Add `sky: null` to the file's base `HudState` fixture so the other tests still typecheck.

- [ ] **Step 2: Run them and see them fail.** Run `npx vitest run tests/game/save.test.ts tests/game/hud.test.ts`.
  Expected: FAIL.

- [ ] **Step 3: Saving.** In `src/game/save.ts`:
  - Add to `PlayerRecord`:
    `/** The sky clock: seconds of play on this planet (day and night design, 10); missing in older records. */ sky?: { clock: number };`
  - `encodePlayer` needs nothing: `...r` copies the plain object.
  - Add, in `decodePlayer`'s returned object after the `decor` line:
    `...(o.sky !== undefined ? { sky: skyOf(o.sky) } : {}),`
  - Add above `decodePlayer`:

```ts
/** A record's sky clock: a finite number of seconds, 0 or more. */
function skyOf(j: unknown): { clock: number } {
  const c = (j as { clock?: unknown } | null)?.clock;
  if (typeof c !== 'number' || !Number.isFinite(c) || c < 0) return fail();
  return { clock: c };
}
```

- [ ] **Step 4: The session.** In `src/game/session.ts`:
  - Imports: `import { makeSystem, type StarSystem } from '../sky/system';` and
    `import { dayLengthText, newSkyNow, skyAt, skyChipText, type SkyNow } from '../sky/sky';`.
  - `HudState`: add
    `/** The sky chip (day and night design, 8): local time and the next sunrise or sunset; null before landing. */ sky: { text: string; night: boolean; title: string } | null;`
  - Fields, next to `sun`:

```ts
  /** The star system over this planet, and seconds of play on it (saved), and the sky now. */
  private skySys: StarSystem | null = null;
  private skyClock = 0;
  private skyNow: SkyNow | null = null;
  /** Browser checks: a fixed sun share from debugSun, until the next visit. */
  private sunOverride: number | null = null;
  /** The chip, worked out again at most twice a second (nextSunEvent steps through a day), or at once when stale. */
  private skyChip: HudState['sky'] = null;
  private lastSkyChipAt = -Infinity;
```

  - At the visit's open, replace `this.sun = sunHeight(WORLD_LOOKS[typeOf(p).id].atmosphere.sunDir);` with:

```ts
    this.skySys = makeSystem(p.meta.seed, typeOf(p).id, this.pad);
    this.skyClock = r?.sky?.clock ?? 0;
    this.skyNow = skyAt(this.skySys, this.skyClock, newSkyNow(this.skySys));
    this.sunOverride = null;
    this.sun = this.skyNow.solar;
    this.lastSkyChipAt = -Infinity;
```

    Here `r` is the saved record this method already reads (the same `r` as in `r?.decor` a few lines down). If that
    variable is declared after this line, move these lines below its declaration, but keep them before `s.open(...)`.
    Pass the system to the scene: add `sky: this.skySys` to the options object of the `s.open(p, { ... })` call.
    Remove the `sunHeight` and `WORLD_LOOKS` imports if nothing else uses them; `tsc` with `noUnusedLocals` tells
    you.
  - In `frame(dt)`, inside `if (!paused && !this.over) {`, right after `this.clock += dt;`:

```ts
      if (this.skySys && this.skyNow) {
        this.skyClock += dt;
        skyAt(this.skySys, this.skyClock, this.skyNow);
        this.sun = this.sunOverride ?? this.skyNow.solar;
        this.scene.setSky(this.skyNow);
      }
```

    While paused, the sky stands still and is not re-applied. The scene keeps the last state.
  - `debugSun(share)`: set `this.sunOverride` to the clamped value as well as `this.sun`.
  - Add, next to `debugSun`:

```ts
  /** Browser checks: jumps the sky clock to this local hour (0-24) today; returns the clock. */
  debugSkyHour(hour: number): number {
    const sys = this.skySys;
    if (!sys || !Number.isFinite(hour)) return this.skyClock;
    const day = Math.floor(this.skyClock / sys.dayLength) * sys.dayLength;
    this.skyClock = day + ((((hour - sys.landHour) % 24) + 24) % 24) / 24 * sys.dayLength;
    if (this.skyNow) this.scene.setSky(skyAt(sys, this.skyClock, this.skyNow));
    this.lastSkyChipAt = -Infinity;
    return this.skyClock;
  }
```

  - `record()`: add `sky: { clock: this.skyClock },` after `decor: this.scene.decor?.state,`.
  - Where the HUD state is built (the object with `baseAir: this.air.breathable,`), add `sky: this.skyChipNow(),`
    and add the method:

```ts
  /** The sky chip, worked out again at most twice a second of session clock. */
  private skyChipNow(): HudState['sky'] {
    const sys = this.skySys, now = this.skyNow;
    if (!sys || !now) return null;
    if (this.clock - this.lastSkyChipAt >= 0.5) {
      this.lastSkyChipAt = this.clock;
      this.skyChip = { text: skyChipText(sys, this.skyClock, now), night: now.suns[0].height <= 0, title: dayLengthText(sys) };
    }
    return this.skyChip;
  }
```

- [ ] **Step 5: The HUD.** In `src/game/hud.ts`:
  - Field: `/** The sky chip: local time and the next sunrise or sunset (day and night design, 8). */ private readonly skyEl: HTMLElement;`
  - In the constructor, right after `const side = el('div', 'side', b);`, before the crew line:
    `this.skyEl = el('div', 'sky-clock', side); this.skyEl.hidden = true;`
  - In `update(s)`, next to the `roomLine` lines:

```ts
    this.skyEl.hidden = !s.sky;
    if (s.sky) {
      setText(this.skyEl, s.sky.text);
      setTitle(this.skyEl, s.sky.title);
      this.skyEl.classList.toggle('night', s.sky.night);
    }
```

  In `src/game/game.css`, after the `.mule-state.wait` line, add:

```css
.sky-clock { font-size: 14px; padding: 2px 10px; color: #ffe9b0; background: rgba(8, 10, 18, 0.6); border-radius: 4px; }
.sky-clock.night { color: #bcd2ff; }
```

  If `setTitle` in `src/game/dom.ts` has a different signature than `(el, text)`, use the one it has.

- [ ] **Step 6: Expose the debug hook.** In `src/main.ts`, next to
  `debugSun: (share: number) => session.debugSun(share),` add
  `debugSkyHour: (hour: number) => session.debugSkyHour(hour),`.

- [ ] **Step 7: Run the tests and see them pass.** Run `npx vitest run tests/game/save.test.ts tests/game/hud.test.ts
  tests/game/saving.test.ts tests/game/base.power.test.ts`. Expected: PASS.

- [ ] **Step 8: Typecheck.** Run `npx tsc --noEmit`. Expected: no errors. Fix every `HudState` literal that `tsc`
  flags by adding `sky: null`.

- [ ] **Step 9: Commit.**

```bash
git add src/game/save.ts src/game/session.ts src/game/hud.ts src/game/game.css src/main.ts tests/game/save.test.ts tests/game/hud.test.ts
git commit -m "feat(game): the sky clock runs, solar follows the sun, and the HUD shows the time"
```

---

### Task 7: See it in the real game, on the real GPU

**Files:**
- Create: `reviews/day-night/index.html` (git-ignored: screenshots for the user, images inlined as base64)
- Modify: none, unless the checks find a fault (fix it in the file at fault, with a test, and commit it as
  `fix(sky): …`)

- [ ] **Step 1: Run the full suite once.** Run `npx vitest run`. Expected: all pass. Report the count of tests that
  passed. Fix any failure before going on.

- [ ] **Step 2: Real-GPU run.** With `npm run dev` running, launch Playwright's Chromium
  (`~/AppData/Local/ms-playwright/chromium-1194/chrome-win/chrome.exe`) with `--use-angle=d3d11 --enable-gpu
  --ignore-gpu-blocklist`. Open the game and land on one world of each type: start a new game, or use the
  world-picking hook that `main.ts` exposes next to `debugSun`. For each world:
  - call `debugSkyHour(h)` for h = 7, 12, 18.5, 0, and screenshot each;
  - on a moon, also screenshot the hour when the parent planet is full, looking at it;
  - look for an eclipse: step `debugSkyHour` over a few days of noons (add `dayLength` to the clock through repeated
    calls) until `skyNow.suns[0].covered > 0.5`, and screenshot it.

  Time an open-and-fly run (the same script as the last shader check) against `main` before this plan. Expected:
  under 1 s more wall time, and no new first-view stall on the first look at the sky.

- [ ] **Step 3: Check the pictures yourself, against the storyboard.** For each world, check that:
  - the sun moves and shadows follow it;
  - night is black on a bare sky, and readable under a full parent planet;
  - the sky reddens at dusk on the storm world and the giant;
  - stars show at night on air worlds;
  - phases face the sun;
  - the HUD chip reads right;
  - solar on a base's screen drops to 0 at night.

  Fix what is wrong, with a test where the fault is in pure code.

- [ ] **Step 4: Make the review page.** Write `reviews/day-night/index.html`: one row per world, its four hours side
  by side, plus the full planet and the eclipse. Images are inlined as base64 (the user can't open multi-file pages).
  Open it in the user's browser.

- [ ] **Step 5: Commit any fixes.** Stage the fixed files by name and commit with a `fix(sky): …` message. The
  review page is not committed (`reviews/` is git-ignored).

---

## Self-review

- **Spec coverage, part 1:**
  - section 1 (system): Task 1;
  - section 2 (clock, day length, landing hour, time only while playing, saved): Tasks 1, 2 and 6. The battery
    retune is dropped with a reason under Global Constraints;
  - section 3 (moving suns, shadows, sky colours, stars, quality note): Tasks 3 and 5. **The second-sun shadow on
    High is deferred.** Extra suns light but cast no shadow in this part. A second shadow map changes the program
    count and needs its own warm-up work. Note it for part 2;
  - section 4 (bodies, phases, rings, glow): Task 4;
  - section 5 (night light, eclipses, solar output): Tasks 2 and 6. The eclipse forecast belongs to the forecast in
    part 2;
  - section 8 (the clock chip): Task 6. Forecast chips are part 2;
  - section 10 (`sky.clock`): Task 6. `dust` and `dose` are parts 2 and 3;
  - the lander's "Day: 3 h 20 min": the chip's tooltip, Task 6.
- **Types:** `StarSystem`, `SkyNow`, `SunNow.light`/`covered`/`height`, `BodyNow.lit`, `rig.apply`,
  `rig.surfaceHemi`, `rig.horizonColour`, `SkyView.update(now, cam, sky, horizon)` and `PlanetScene.setSky(now)`
  match across Tasks 2–6.
