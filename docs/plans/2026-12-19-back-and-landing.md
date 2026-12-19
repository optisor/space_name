# Leaving play, and a run per landing zone: implementation plan

**Goal:** Esc during play shows a small pause menu with Resume and Back to the planets. Leaving saves once more and
goes straight to the planet list. Every landing zone of a planet is its own run, with its own crew, base, gear,
ground and decor changes. Today's runs move into the zone they were played at. Opening a planet shows a map of it
from above, with its zones as dots coloured by difficulty. You hover to read a zone, click to choose it, and press
Land here, Continue here or Start again here. The run-over screen works per zone.

**Architecture:**
- **Runs in the store.** `DigStore` already saves every value under an id string. A run's id is `planetId@pad`
  (`DigStore.runId`), passed where the planet id went. `DigStore.runs` lists a planet's runs for the map.
  `DigStore.migratePlanet` moves an old per-planet run into its zone, once.
- **The game's saver opens a run.** `GameSaves.load(p, pad)` remembers the run, and every later write goes to it.
  `laterSave` takes a small `SaveTarget` in place of a whole planet. The session lands at the zone it is given.
- **The pause menu.** `src/game/pauseMenu.ts` draws into the page's existing `#menu` layer.
  - The session reports the mouse being freed in play (`onMouseFreed`). Main opens the menu when no panel is open.
  - `session.hold(on)` stands the world still and, on letting go, asks for the mouse again (`Input.lock`).
- **The zone map.** `src/game/zoneMap.ts` has pure helpers (hit test, the card's words, the first zone) and a
  `ZoneMap` DOM class. Its 2D canvas is drawn from the planet's heights with the viewer's `shadeHeights`.
- **Main** replaces the pad list with the map, makes the run-over screen per zone, wires the menu, and leaves through
  `session.stop()`.

**Tech Stack:** TypeScript, Three.js 0.171, Vite, Vitest (jsdom for DOM tests).

**Spec:** [docs/design/back-and-landing.md](../design/back-and-landing.md)

## Global Constraints

- **Saves stay loadable.** The player record's format does not change. A planet's old run is moved, never dropped.
  The viewer's own saves (under the planet id) are untouched apart from that move.
- **No new tuning keys.** `ESC_GRACE_MS`, `MAP_PX` and `HIT_PX` are UI constants exported from their modules.
- **Strings.** User-facing words are exactly those in the design: plain, short English.
- Every existing test passes unchanged, except `tests/game/saving.test.ts`, which Task 2 rewrites for `load(p, pad)`.
- **Tests:** each task runs only the focused test files it names, plus `npx tsc --noEmit`. Do not run the full suite.
- **Commits:** stage files by name; never `git add -A` or `git add .`. No AI attribution anywhere: no Co-Authored-By,
  no "Generated with", no tool-named folders. Commit on `main` after each task.

## File map

- `src/voxel/store.ts`: `RunSummary`, `DigStore.runId`, `runs`, `migratePlanet` (Task 1).
- `src/voxel/laterSave.ts`: `SaveTarget` (Task 2).
- `src/game/saving.ts`: `load(p, pad)`, writes go to the open run (Task 2).
- `src/game/session.ts`: lands at the given zone (Task 2), `onMouseFreed` and `hold` (Task 3).
- `src/game/input.ts`: `lock()` (Task 3).
- `src/game/pauseMenu.ts`: new (Task 3).
- `src/game/zoneMap.ts`: new (Task 4).
- `src/style.css`: pause menu and zone map styles (Tasks 3 and 4).
- `src/main.ts`: the wiring (Task 5).
- Tests: `tests/voxel/store.test.ts`, `tests/game/saving.test.ts`, `tests/game/inputLock.test.ts` (new),
  `tests/game/pauseMenu.test.ts` (new), `tests/game/zoneMap.test.ts` (new).

---

### Task 1: Runs in the store

**Files:**
- Modify: `src/voxel/store.ts`
- Test: `tests/voxel/store.test.ts`

**Interfaces:**
- Consumes: `decodePlayer(bytes: Uint8Array, landers?: readonly Vec3[]): PlayerRecord` (src/game/save.ts),
  `Crew.left` (src/game/crew.ts).
- Produces:

```ts
// src/voxel/store.ts
export interface RunSummary { pad: number; crewLeft: number | null }
DigStore.runId(planetId: string, pad: number): string;                      // 'moon-1@3'
DigStore.prototype.runs(planetId: string, pads: number): Promise<RunSummary[]>;
DigStore.prototype.migratePlanet(planetId: string, pads: number): Promise<number | null>;
```

- [ ] **Step 1: Write the failing tests**

Append to `tests/voxel/store.test.ts` (after the last `describe` block; every import it needs is already at the top of
the file):

```ts
describe('runs per landing zone (back and landing design, 3)', () => {
  function record(pad: number, x = 1): PlayerRecord {
    const gear = new Gear();
    return {
      v: 4, pad, x, y: 2, z: 3, yaw: 0, pitch: 0, shoulder: false, aboard: false, jet: 0,
      gear, hold: new Cargo(T.gear.holdKg), locker: new Cargo(Infinity), mule: new Mule(0, 0, 0),
      crew: Crew.start(() => gear.newPack()), oxygen: new Oxygen(), chargeSize: T.blockDig.chargeMin, shipAir: ShipAir.full(),
    };
  }

  it('names a run by planet and zone, apart from the planet and from other zones', () => {
    expect(DigStore.runId('moon-1', 3)).toBe('moon-1@3');
    expect(DigStore.playerKey(DigStore.runId('moon-1', 3))).toBe('moon-1@3#player');
    expect(DigStore.damageKey(DigStore.runId('moon-1', 3))).toBe('moon-1@3#damage');
    expect(DigStore.key(DigStore.runId('moon-1', 3), 7, '0,1,1')).toBe('moon-1@3/7/blocks/0,1,1');
  });

  it("clears one run and leaves the planet's other runs, including ones sharing its prefix", async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug();
    for (const pad of [1, 10]) {
      const run = DigStore.runId('moon-1', pad);
      await store.save(run, 7, b, b.keys());
      await store.saveDamage(run, 7, new BlockDamage());
      await store.savePlayer(run, record(pad));
    }
    await store.clearPlanet(DigStore.runId('moon-1', 1));
    expect(await kv.keys('moon-1@1/')).toEqual([]);
    expect(await kv.get('moon-1@1#player')).toBeUndefined();
    expect(await kv.get('moon-1@1#damage')).toBeUndefined();
    expect((await kv.keys('moon-1@10')).length).toBe(b.keys().length + 2);
  });

  it("lists each zone's saved run with its crew left, and an unreadable one with null", async () => {
    const kv = new MemoryKv(), store = new DigStore(kv);
    await store.savePlayer(DigStore.runId('moon-1', 0), record(0));
    const over = record(2);
    while (over.crew.left > 0) over.crew.die({ x: 0, y: 0, z: 0 });
    await store.savePlayer(DigStore.runId('moon-1', 2), over);
    await kv.put('moon-1@3#player', new Uint8Array([1, 2, 3]));
    // The planet's own old record is not a zone's run, and a zone past the planet's is not read.
    await store.savePlayer('moon-1', record(1));
    await store.savePlayer(DigStore.runId('moon-1', 4), record(4));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(await store.runs('moon-1', 4)).toEqual([
        { pad: 0, crewLeft: T.onFoot.crew },
        { pad: 2, crewLeft: 0 },
        { pad: 3, crewLeft: null },
      ]);
    } finally {
      warn.mockRestore();
    }
    expect(await store.runs('moon-2', 4)).toEqual([]);
  });

  it("moves a planet's old run into the zone it was played at, digs and damage too, once", async () => {
    const kv = new MemoryKv(), store = new DigStore(kv), b = dug(), d = new BlockDamage();
    d.add({ x: 1, y: 2, z: 3 }, 9);
    await store.save('moon-1', 7, b, b.keys());
    await store.save('moon-1', 6, b, b.keys());
    await store.saveDamage('moon-1', 7, d);
    await store.saveStock('moon-1', new Stock());
    await store.savePlayer('moon-1', record(2, 42));
    expect(await store.migratePlanet('moon-1', 4)).toBe(2);
    const run = DigStore.runId('moon-1', 2);
    expect((await store.loadPlayer(run)).record?.x).toBe(42);
    const loaded = await store.load(run, 7);
    expect(loaded.grids.keys().sort()).toEqual(b.keys().sort());
    // The version-6 chunks came along, set aside as before.
    expect(loaded.stale).toBe(b.keys().length);
    expect((await store.loadDamage(run, 7)).get({ x: 1, y: 2, z: 3 })).toBe(9);
    expect(await kv.keys('moon-1/')).toEqual([]);
    expect(await kv.get('moon-1#player')).toBeUndefined();
    expect(await kv.get('moon-1#damage')).toBeUndefined();
    // Only the viewer uses the stock: it stays with the planet.
    expect(await kv.get('moon-1#stock')).toBeDefined();
    expect(await store.migratePlanet('moon-1', 4)).toBeNull();
    expect((await store.loadPlayer(run)).record?.x).toBe(42);
  });

  it('moves an unreadable record, or one past the zones, to zone 0, and never over a run already there', async () => {
    const kv = new MemoryKv(), store = new DigStore(kv);
    await kv.put('moon-1#player', new Uint8Array([1, 2, 3]));
    expect(await store.migratePlanet('moon-1', 4)).toBe(0);
    expect(await kv.get('moon-1@0#player')).toEqual(new Uint8Array([1, 2, 3]));
    await store.savePlayer('moon-3', record(9, 8));
    expect(await store.migratePlanet('moon-3', 4)).toBe(0);
    expect((await store.loadPlayer(DigStore.runId('moon-3', 0))).record?.x).toBe(8);
    await store.savePlayer('moon-2', record(1, 5));
    await store.savePlayer(DigStore.runId('moon-2', 1), record(1, 6));
    expect(await store.migratePlanet('moon-2', 4)).toBeNull();
    expect((await store.loadPlayer('moon-2')).record?.x).toBe(5);
    expect((await store.loadPlayer(DigStore.runId('moon-2', 1))).record?.x).toBe(6);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/voxel/store.test.ts`
Expected: the new tests fail (`DigStore.runId is not a function`, `store.runs is not a function`,
`store.migratePlanet is not a function`); the older ones pass.

- [ ] **Step 3: Implement**

In `src/voxel/store.ts`, add above the `/** The key's format marker` comment:

```ts
/** A planet's saved run at one landing zone (back and landing design, 3). */
export interface RunSummary {
  /** The zone: its index in the planet's landingAreas. */
  pad: number;
  /** Crew members left; null when the run is saved but its record does not read. */
  crewLeft: number | null;
}
```

Replace the class's doc comment:

```ts
/**
 * Block grids per planet, keyed by planet id, generator version, format marker and chunk; each planet's stock and its
 * block damage, keyed by planet id alone (no "/", so they never show among the planet's chunks and clearing stale
 * chunks leaves them).
 */
```

with:

```ts
/**
 * Block grids keyed by id, generator version, format marker and chunk; the stock, block damage and player record keyed
 * by id alone (no "/", so they never show among the chunks and clearing stale chunks leaves them). The viewer saves
 * under a planet's id; the game saves under a run's id (`runId`: the planet and a landing zone).
 */
```

Add after `static playerKey`:

```ts
  /**
   * A run's id: the planet and the landing zone (its index in landingAreas). Every value the game saves for a run
   * (grids, damage, player record) is kept under it in place of a planet id. Planet ids never hold "@", and every
   * key's id part ends at "/" or "#", so a run's keys never mix with its planet's or another zone's.
   */
  static runId(planetId: string, pad: number): string {
    return `${planetId}@${pad}`;
  }
```

Replace `clearPlanet`'s doc comment line

```ts
  /** Deletes everything saved for a planet: block grids of every version, stock, damage and the player record. */
```

with

```ts
  /** Deletes everything saved under an id (a planet or a run): block grids of every version, stock, damage, player record. */
```

and add after `clearPlanet`:

```ts
  /** Each landing zone's saved run on a planet with `pads` zones, in zone order; zones with nothing saved are left out. */
  async runs(planetId: string, pads: number): Promise<RunSummary[]> {
    const out: RunSummary[] = [];
    for (let pad = 0; pad < pads; pad++) {
      const { record, corrupt } = await this.loadPlayer(DigStore.runId(planetId, pad));
      if (record) out.push({ pad, crewLeft: record.crew.left });
      else if (corrupt) out.push({ pad, crewLeft: null });
    }
    return out;
  }

  /**
   * Moves a planet's run saved before each zone had its own (under the planet id) into the run of the zone it was
   * played at, in one write: the player record, the block grids of every version and the block damage. The stock
   * stays (only the viewer uses it). A record that does not read, or names a zone past `pads`, goes to zone 0.
   * Nothing moves when the planet has no record of its own, or that zone already has a run. Returns the zone moved
   * to, or null.
   */
  async migratePlanet(planetId: string, pads: number): Promise<number | null> {
    const old = await this.kv.get(DigStore.playerKey(planetId));
    if (!old) return null;
    let pad = 0;
    try {
      pad = decodePlayer(old).pad;
    } catch {
      // Unreadable: zone 0 keeps the bytes, and the game says it could not be read, as before.
    }
    if (pad >= pads) pad = 0;
    const run = DigStore.runId(planetId, pad);
    if (await this.kv.get(DigStore.playerKey(run))) return null;
    const entries: [string, Uint8Array | null][] = [];
    for (const key of await this.kv.keys(`${planetId}/`)) {
      const bytes = await this.kv.get(key);
      entries.push([key, null]);
      if (bytes) entries.push([`${run}${key.slice(planetId.length)}`, bytes]);
    }
    const damage = await this.kv.get(DigStore.damageKey(planetId));
    if (damage) entries.push([DigStore.damageKey(run), damage], [DigStore.damageKey(planetId), null]);
    entries.push([DigStore.playerKey(run), old], [DigStore.playerKey(planetId), null]);
    await this.kv.write(entries);
    return pad;
  }
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `npx vitest run tests/voxel/store.test.ts` and `npx tsc --noEmit`
Expected: all pass; no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/voxel/store.ts tests/voxel/store.test.ts
git commit -m "feat(save): a run per landing zone in the store, and moving a planet's old run into its zone"
```

---

### Task 2: The game saves per run, and lands at the zone it is given

**Files:**
- Modify: `src/voxel/laterSave.ts`, `src/game/saving.ts`, `src/game/session.ts`
- Test: `tests/game/saving.test.ts` (rewritten)

**Interfaces:**
- Consumes: `DigStore.runId` (Task 1).
- Produces:

```ts
// src/voxel/laterSave.ts
export interface SaveTarget { meta: { id: string; generatorVersion: number } }
LaterSave<V>.queue(p: SaveTarget, value: V): void;          // PlanetData still fits, so the viewer is unchanged
// src/game/saving.ts
GameSaves.prototype.load(p: PlanetData, pad: number): Promise<LoadedGame>;   // later writes go to this run
// queueGrids, queueDamage, savePlayer keep their signatures and write to the open run
```

- [ ] **Step 1: Write the failing tests**

Replace `tests/game/saving.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Crew } from '../../src/game/crew';
import { Gear } from '../../src/game/gear';
import { Mule } from '../../src/game/mule';
import { Oxygen } from '../../src/game/oxygen';
import type { PlayerRecord } from '../../src/game/save';
import { GameSaves } from '../../src/game/saving';
import type { PlanetData } from '../../src/planetgen/generate';
import { Cargo } from '../../src/game/cargo';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { BlockDamage } from '../../src/voxel/damage';
import { DigStore, MemoryKv } from '../../src/voxel/store';

const planet = { meta: { id: 'moon-7', generatorVersion: 1 } } as unknown as PlanetData;
const run0 = DigStore.runId(planet.meta.id, 0);
const record = (x: number, pad = 0): PlayerRecord => {
  const gear = new Gear();
  return {
    v: 4, pad, x, y: 0, z: 0, yaw: 0, pitch: 0, shoulder: false, aboard: false, jet: T.onFoot.jetSeconds,
    gear, hold: new Cargo(T.gear.holdKg), locker: new Cargo(Infinity), mule: new Mule(0, 0, 0), oxygen: new Oxygen(),
    crew: Crew.start(() => gear.newPack()), chargeSize: T.blockDig.chargeMin,
  };
};

/** Memory storage whose reads of zone 0's player record fail, as a broken IndexedDB can. */
class FailingPlayerKv extends MemoryKv {
  failing = true;
  async get(key: string): Promise<Uint8Array | undefined> {
    if (this.failing && key === DigStore.playerKey(run0)) throw new Error('read failed');
    return super.get(key);
  }
}

describe('GameSaves', () => {
  it('never saves over a player record it could not read', async () => {
    const kv = new FailingPlayerKv();
    const ds = new DigStore(kv);
    await ds.savePlayer(run0, record(42));
    const saves = new GameSaves(Promise.resolve(ds));
    const loaded = await saves.load(planet, 0);
    expect(loaded.record).toBeNull();
    expect(loaded.unread).toBe(true);
    expect(loaded.corrupt).toBe(false);
    saves.savePlayer(planet, record(1));
    await saves.flush();
    kv.failing = false;
    expect((await ds.loadPlayer(run0)).record?.x).toBe(42);
  });

  it('saves the player record after a clean read', async () => {
    const kv = new FailingPlayerKv();
    kv.failing = false;
    const ds = new DigStore(kv);
    const saves = new GameSaves(Promise.resolve(ds));
    const loaded = await saves.load(planet, 0);
    expect(loaded.unread).toBe(false);
    saves.savePlayer(planet, record(5));
    await saves.flush();
    expect((await ds.loadPlayer(run0)).record?.x).toBe(5);
  });

  it("keeps each landing zone's run apart: digs, damage and the player record (back and landing design, 3)", async () => {
    const ds = new DigStore(new MemoryKv());
    const saves = new GameSaves(Promise.resolve(ds));
    await saves.load(planet, 0);
    const dug = new BlockGrids();
    dug.set(3, 4, 5, BROKEN);
    saves.queueGrids(planet, dug, dug.keys());
    const damage = new BlockDamage();
    damage.add({ x: 1, y: 2, z: 3 }, 9);
    saves.queueDamage(planet, damage);
    saves.savePlayer(planet, record(7));
    await saves.flush();

    const other = await saves.load(planet, 1);
    expect(other.blocks.keys()).toEqual([]);
    expect(other.damage.get({ x: 1, y: 2, z: 3 })).toBe(0);
    expect(other.record).toBeNull();
    saves.savePlayer(planet, record(8, 1));
    await saves.flush();

    const back = await saves.load(planet, 0);
    expect(back.blocks.keys()).toEqual(dug.keys());
    expect(back.damage.get({ x: 1, y: 2, z: 3 })).toBe(9);
    expect(back.record?.x).toBe(7);
    expect((await ds.loadPlayer(DigStore.runId(planet.meta.id, 1))).record?.x).toBe(8);
    // Nothing is written under the planet's own id any more.
    expect(await ds.loadPlayer(planet.meta.id)).toEqual({ record: null, corrupt: false });
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/game/saving.test.ts`
Expected: FAIL. The records are written under `moon-7#player`, not `moon-7@0#player`, so the reads come back empty,
and zone 1 sees zone 0's digs.

- [ ] **Step 3: Implement `SaveTarget` in `src/voxel/laterSave.ts`**

Add above `export interface LaterSave<V>`:

```ts
/** What a value is saved under: a planet, or a planet's run. Only the id and the generator version are read. */
export interface SaveTarget {
  meta: { id: string; generatorVersion: number };
}
```

In `LaterSave<V>` replace `queue(p: PlanetData, value: V): void;` with `queue(p: SaveTarget, value: V): void;`.
In `laterSave` replace `const queue = (p: PlanetData, value: V): void => {` with
`const queue = (p: SaveTarget, value: V): void => {`, and delete the now unused line
`import type { PlanetData } from '../planetgen/generate';`.

- [ ] **Step 4: Open `GameSaves` on a run in `src/game/saving.ts`**

Replace the imports

```ts
import { laterSave, type LaterSave } from '../voxel/laterSave';
import { SaveQueue } from '../voxel/saveQueue';
import type { DigStore } from '../voxel/store';
```

with

```ts
import { laterSave, type LaterSave, type SaveTarget } from '../voxel/laterSave';
import { SaveQueue } from '../voxel/saveQueue';
import { DigStore } from '../voxel/store';
```

Replace the class doc comment's first sentence so it reads:

```ts
/**
 * The game page's saves (on-foot design, 4.8): block grids through a SaveQueue, block damage and the player record
 * through laterSave, as the viewer saves its grids and damage. Everything is kept per run, a planet's landing zone
 * (back and landing design, 3). `onNoSave` hears of a missing or failing store.
 */
```

Add after `private playerUnread = false;`:

```ts
  /** The open run's id (the planet and a landing zone); empty until a run is loaded, and nothing is written then. */
  private run = '';
```

Replace the whole `load` method's head, from its doc comment down to `const { id, generatorVersion: version } = p.meta;`:

```ts
  /** Reads a planet's grids, damage and player record, after any write still landing. */
  async load(p: PlanetData): Promise<LoadedGame> {
    const out: LoadedGame = { blocks: new BlockGrids(), damage: new BlockDamage(), record: null, corrupt: false, unread: false };
    this.damageUnread = false;
    this.playerUnread = false;
    const ds = await this.store;
    if (!ds) return out;
    const { id, generatorVersion: version } = p.meta;
```

with:

```ts
  /**
   * Reads the run of planet `p` at landing zone `pad`: its grids, damage and player record, after any write still
   * landing. Every later write goes to this run.
   */
  async load(p: PlanetData, pad: number): Promise<LoadedGame> {
    const out: LoadedGame = { blocks: new BlockGrids(), damage: new BlockDamage(), record: null, corrupt: false, unread: false };
    this.damageUnread = false;
    this.playerUnread = false;
    this.run = DigStore.runId(p.meta.id, pad);
    const ds = await this.store;
    if (!ds) return out;
    const id = this.run, version = p.meta.generatorVersion;
```

(The rest of `load` is unchanged: it already reads through `id` and `version`.)

Replace `queueGrids`, `queueDamage` and `savePlayer` with:

```ts
  /** The open run as laterSave's target: its id with the planet's generator version. */
  private target(p: PlanetData): SaveTarget {
    return { meta: { id: this.run, generatorVersion: p.meta.generatorVersion } };
  }

  queueGrids(p: PlanetData, blocks: BlockGrids, keys: string[]): void {
    if (this.run) this.grids.queue(this.run, p.meta.generatorVersion, blocks, keys);
  }

  queueDamage(p: PlanetData, damage: BlockDamage): void {
    if (this.run && !this.damageUnread) this.damage.queue(this.target(p), damage);
  }

  /** Writes the player record now (after earlier writes); never over a record that could not be read this visit. */
  savePlayer(p: PlanetData, r: PlayerRecord): void {
    if (!this.run || this.playerUnread) return;
    this.player.queue(this.target(p), r);
    void this.player.flush();
  }
```

- [ ] **Step 5: Land at the zone given in `src/game/session.ts`**

Replace

```ts
  /**
   * Opens a planet on foot: continues its saved record, or starts beside the lander on pad `pad`. A call made while an
   * earlier start is still loading is refused (it resolves at once and changes nothing).
   */
```

with

```ts
  /**
   * Opens the run at landing zone `pad` on foot: continues its saved record, or starts beside the lander there. Each
   * zone is its own run (back and landing design, 3). A call made while an earlier start is still loading is refused
   * (it resolves at once and changes nothing).
   */
```

In `begin`, replace

```ts
    await this.stop();
    const saved = await this.saves.load(p);
```

with

```ts
    await this.stop();
    // Each landing zone is its own run (back and landing design, 3): the saves are opened on this one.
    const zone = Math.max(0, Math.min(p.meta.landingAreas.length - 1, Math.round(pad) || 0));
    const saved = await this.saves.load(p, zone);
```

Replace

```ts
    this.pad = r && r.pad < p.meta.landingAreas.length ? r.pad : Math.max(0, Math.min(p.meta.landingAreas.length - 1, pad));
```

with

```ts
    this.pad = zone;
```

Replace the two messages

```ts
      if (saved.corrupt) this.onMessage('Your saved progress for this planet could not be read; starting fresh at the pad. Your digging is kept.', true);
      if (saved.unread) this.onMessage("Your saved progress for this planet could not be read, so this visit won't be saved over it.", true);
```

with

```ts
      if (saved.corrupt) this.onMessage('Your saved progress at this landing zone could not be read; starting fresh at the pad. Your digging is kept.', true);
      if (saved.unread) this.onMessage("Your saved progress at this landing zone could not be read, so this visit won't be saved over it.", true);
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `npx vitest run tests/game/saving.test.ts tests/voxel/saveQueue.test.ts tests/voxel/store.test.ts` and
`npx tsc --noEmit`
Expected: all pass; no type errors (the viewer's `laterSave` calls still pass a `PlanetData`).

- [ ] **Step 7: Commit**

```bash
git add src/voxel/laterSave.ts src/game/saving.ts src/game/session.ts tests/game/saving.test.ts
git commit -m "feat(save): the game saves each landing zone as its own run, and lands at the zone it is given"
```

---

### Task 3: The pause menu, asking for the mouse again, and holding the world still

**Files:**
- Create: `src/game/pauseMenu.ts`
- Modify: `src/game/input.ts`, `src/game/session.ts`, `src/style.css`
- Test: `tests/game/pauseMenu.test.ts`, `tests/game/inputLock.test.ts` (both new)

**Interfaces:**
- Produces:

```ts
// src/game/pauseMenu.ts
export const ESC_GRACE_MS = 300;
export interface OpenCheck { isOpen(): boolean }
export function wantsPauseMenu(menuShown: boolean, panels: readonly OpenCheck[]): boolean;
export class PauseMenu {
  onResume: () => void; onLeave: () => void;
  constructor(root: HTMLElement, now?: () => number);
  isOpen(): boolean; open(): void; close(): void; dispose(): void;
}
// src/game/input.ts
Input.prototype.lock(): void;
// src/game/session.ts
GameSession.prototype.onMouseFreed: () => void;
GameSession.prototype.hold(on: boolean): void;
```

- [ ] **Step 1: Write the failing tests**

`tests/game/pauseMenu.test.ts`:

```ts
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ESC_GRACE_MS, PauseMenu, wantsPauseMenu } from '../../src/game/pauseMenu';

describe('the pause menu (back and landing design, 1)', () => {
  let root: HTMLElement, t: number, menu: PauseMenu;
  beforeEach(() => {
    root = document.createElement('div');
    root.hidden = true;
    document.body.appendChild(root);
    t = 1000;
    menu = new PauseMenu(root, () => t);
  });
  afterEach(() => {
    menu.dispose();
    root.remove();
  });
  const esc = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
  const buttons = () => [...root.querySelectorAll('button')].map((b) => b.textContent);

  it('shows Resume and Back to the planets, and nothing while closed', () => {
    expect(root.hidden).toBe(true);
    expect(menu.isOpen()).toBe(false);
    menu.open();
    expect(root.hidden).toBe(false);
    expect(menu.isOpen()).toBe(true);
    expect(buttons()).toEqual(['Resume', 'Back to the planets']);
  });

  it('resumes on Resume and leaves on Back, closing either way', () => {
    const resume = vi.fn(), leave = vi.fn();
    menu.onResume = resume;
    menu.onLeave = leave;
    menu.open();
    root.querySelector<HTMLButtonElement>('[data-resume]')!.click();
    expect(resume).toHaveBeenCalledTimes(1);
    expect(root.hidden).toBe(true);
    menu.open();
    root.querySelector<HTMLButtonElement>('[data-leave]')!.click();
    expect(leave).toHaveBeenCalledTimes(1);
    expect(resume).toHaveBeenCalledTimes(1);
    expect(menu.isOpen()).toBe(false);
  });

  it('ignores the Esc that freed the mouse, then resumes on the next one', () => {
    const resume = vi.fn();
    menu.onResume = resume;
    menu.open();
    t += ESC_GRACE_MS - 1;
    esc();
    expect(menu.isOpen()).toBe(true);
    t += 1;
    esc();
    expect(resume).toHaveBeenCalledTimes(1);
    expect(menu.isOpen()).toBe(false);
    esc();
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('resumes on a click on the dimmed view round it, not on one inside it', () => {
    const resume = vi.fn();
    menu.onResume = resume;
    menu.open();
    root.querySelector('h2')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(resume).not.toHaveBeenCalled();
    root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('closes without a word when play starts or the run ends', () => {
    const resume = vi.fn(), leave = vi.fn();
    menu.onResume = resume;
    menu.onLeave = leave;
    menu.open();
    menu.close();
    expect(root.hidden).toBe(true);
    expect(root.innerHTML).toBe('');
    expect(resume).not.toHaveBeenCalled();
    expect(leave).not.toHaveBeenCalled();
  });

  it('opens only when nothing shows in the menu layer and no panel is open', () => {
    const closed = { isOpen: () => false }, open = { isOpen: () => true };
    expect(wantsPauseMenu(false, [closed, closed])).toBe(true);
    expect(wantsPauseMenu(true, [closed])).toBe(false);
    expect(wantsPauseMenu(false, [closed, open])).toBe(false);
  });
});
```

`tests/game/inputLock.test.ts`:

```ts
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { Input } from '../../src/game/input';

describe('asking for the mouse again (back and landing design, 1)', () => {
  it('requests the lock, and looks without it when the browser refuses', async () => {
    const el = document.createElement('div');
    const request = vi.fn(() => Promise.reject(new Error('too soon after Esc')));
    Object.assign(el, { requestPointerLock: request });
    const input = new Input(el);
    expect(input.looking()).toBe(false);
    input.lock();
    expect(request).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    await Promise.resolve();
    expect(input.looking()).toBe(true);
    input.dispose();
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/game/pauseMenu.test.ts tests/game/inputLock.test.ts`
Expected: FAIL. `src/game/pauseMenu.ts` does not exist, and `input.lock is not a function`.

- [ ] **Step 3: Write `src/game/pauseMenu.ts`**

```ts
/**
 * Esc is ignored this long after the menu opens: some browsers deliver the Esc that freed the mouse to the page after
 * the lock is lost, and it would close the menu it just opened.
 */
export const ESC_GRACE_MS = 300;

/** A panel the pause menu must not open over. */
export interface OpenCheck {
  isOpen(): boolean;
}

/** The pause menu shows when the mouse was freed in play, unless the menu layer already shows something or a panel is open. */
export function wantsPauseMenu(menuShown: boolean, panels: readonly OpenCheck[]): boolean {
  return !menuShown && !panels.some((p) => p.isOpen());
}

/**
 * The pause menu (back and landing design, 1): Resume, or Back to the planets. It draws into the page's menu layer
 * (`#menu`, which dims the view). Resume, Esc after ESC_GRACE_MS, or a click on the dimmed view round it resume.
 */
export class PauseMenu {
  onResume: () => void = () => {};
  onLeave: () => void = () => {};
  private shown = false;
  private openedAt = -Infinity;
  private readonly unbind: () => void;

  constructor(private readonly root: HTMLElement, private readonly now: () => number = () => performance.now()) {
    const key = (e: KeyboardEvent) => {
      if (!this.shown || e.code !== 'Escape' || this.now() - this.openedAt < ESC_GRACE_MS) return;
      e.preventDefault();
      this.resume();
    };
    const backdrop = (e: MouseEvent) => {
      if (this.shown && e.target === this.root) this.resume();
    };
    window.addEventListener('keydown', key);
    root.addEventListener('mousedown', backdrop);
    this.unbind = () => {
      window.removeEventListener('keydown', key);
      root.removeEventListener('mousedown', backdrop);
    };
  }

  isOpen(): boolean {
    return this.shown;
  }

  open(): void {
    this.root.innerHTML = `<div class="panel pause"><h2>Paused</h2>
      <div class="list"><button type="button" data-resume><b>Resume</b></button><button type="button" data-leave><b>Back to the planets</b></button></div></div>`;
    this.root.hidden = false;
    this.shown = true;
    this.openedAt = this.now();
    this.root.querySelector<HTMLButtonElement>('[data-resume]')!.onclick = () => this.resume();
    this.root.querySelector<HTMLButtonElement>('[data-leave]')!.onclick = () => this.leave();
  }

  /** Hides the menu without telling anyone (a start, a stop or a run over closes it). */
  close(): void {
    if (!this.shown) return;
    this.shown = false;
    this.root.hidden = true;
    this.root.innerHTML = '';
  }

  dispose(): void {
    this.close();
    this.unbind();
  }

  private resume(): void {
    this.close();
    this.onResume();
  }

  private leave(): void {
    this.close();
    this.onLeave();
  }
}
```

- [ ] **Step 4: Add `Input.lock` in `src/game/input.ts`**

Add after `looking()`:

```ts
  /** Asks for the mouse again (Resume on the pause menu); a refusal lets dragging and the buttons work without it. */
  lock(): void {
    if (document.pointerLockElement !== this.el) this.requestLock();
  }
```

- [ ] **Step 5: Hold the world and report the freed mouse in `src/game/session.ts`**

Add after `onRunOver: () => void = () => {};`:

```ts
  /**
   * The mouse was freed during play, not by stepping back from a focused screen (back and landing design, 1). Main
   * shows the pause menu unless a panel is open (each panel frees the mouse itself when it opens).
   */
  onMouseFreed: () => void = () => {};
```

Add after `private focusOn = false;`:

```ts
  /** The pause menu is up: the world stands still and keys do nothing (back and landing design, 1). */
  private menuHeld = false;
```

In `begin`, replace `    this.debugHeld = false;` with:

```ts
    this.debugHeld = false;
    this.menuHeld = false;
```

In `stop`, replace

```ts
    // A moving piece goes back where it was before anything closes.
    this.putBackMove();
    this.breathing.stop();
```

with

```ts
    // A moving piece goes back where it was before anything closes.
    this.putBackMove();
    this.breathing.stop();
    this.menuHeld = false;
```

Add before `  /** The debug panel's tool tier, or null to take it from the laser in hand (not saved). */`:

```ts
  /**
   * Holds the world still while the pause menu is up (back and landing design, 1), as losing the page's focus does:
   * tools stop, a piece being moved goes back and the record is saved; no time passes and keys do nothing. Letting go
   * asks for the mouse again.
   */
  hold(on: boolean): void {
    if (on === this.menuHeld) return;
    this.menuHeld = on;
    if (on) {
      this.putBackMove();
      this.breathing.stop();
      this.scene.stopTools();
      this.firing = false;
      this.saveNow();
    } else this.input?.lock();
  }

```

In `bindPage`, replace

```ts
    // Esc with the mouse captured only frees it: that also returns from a focused screen (the equipment and stores
    // screens keep their focus while their panels, which free the mouse, are open).
    const lock = () => {
      if (!document.pointerLockElement && this.focusOn && this.focus !== 'equip' && this.focus !== 'stores') this.focusOn = false;
    };
```

with

```ts
    // Esc with the mouse captured only frees it: that also returns from a focused screen (the equipment and stores
    // screens keep their focus while their panels, which free the mouse, are open). Freed otherwise in play, the pause
    // menu may show (back and landing design, 1).
    const lock = () => {
      if (document.pointerLockElement) return;
      const wasFocused = this.focusOn;
      if (this.focusOn && this.focus !== 'equip' && this.focus !== 'stores') this.focusOn = false;
      if (!wasFocused && !this.over && !this.waiting && this.planet) this.onMouseFreed();
    };
```

In `active()`, replace

```ts
    return (this.debugHeld || !!this.input?.looking()) && !this.over && !this.aboard && !this.waiting && !this.input?.paused && !this.fade.busy();
```

with

```ts
    return (this.debugHeld || !!this.input?.looking()) && !this.over && !this.aboard && !this.waiting && !this.input?.paused && !this.menuHeld && !this.fade.busy();
```

In `press`, replace

```ts
    if (this.over || this.crossing) return;
```

with

```ts
    if (this.over || this.crossing || this.menuHeld) return;
```

In `frame`, replace

```ts
    const paused = !!this.input?.paused;
```

with

```ts
    const paused = !!this.input?.paused || this.menuHeld;
```

- [ ] **Step 6: Style the menu in `src/style.css`**

Add after the `#menu .link` rule:

```css
#menu .panel.pause { width: min(300px, 90vw); }
```

- [ ] **Step 7: Run the tests to see them pass**

Run: `npx vitest run tests/game/pauseMenu.test.ts tests/game/inputLock.test.ts tests/game/input.test.ts` and
`npx tsc --noEmit`
Expected: all pass; no type errors.

- [ ] **Step 8: Commit**

```bash
git add src/game/pauseMenu.ts src/game/input.ts src/game/session.ts src/style.css tests/game/pauseMenu.test.ts tests/game/inputLock.test.ts
git commit -m "feat(game): a pause menu on Esc that holds the world still, and asking for the mouse again on resume"
```

---

### Task 4: The zone map

**Files:**
- Create: `src/game/zoneMap.ts`
- Modify: `src/style.css`
- Test: `tests/game/zoneMap.test.ts` (new)

**Interfaces:**
- Consumes: `RunSummary` (Task 1), `shadeHeights(field, colors, step): Raster` (src/viewer/mapRender.ts),
  `DIFFICULTY_COLORS` (src/viewer/model.ts), `DIFFICULTY_LABELS`, `LandingArea` (src/planetgen/landing.ts),
  `PLANET_TYPES[typeId].surface` (src/data/planetTypes.ts).
- Produces:

```ts
// src/game/zoneMap.ts
export const MAP_PX = 420;
export const HIT_PX = 12;
export function clampPad(count: number, pad: number): number;
export function runOver(run: RunSummary | undefined): boolean;
export function dotAt(a: { x: number; z: number }, size: number, side: number): { x: number; y: number };
export function zoneAt(areas: readonly { x: number; z: number }[], size: number, side: number, px: number, py: number): number;
export function defaultZone(areas: readonly LandingArea[], size: number, runs: readonly RunSummary[]): number;
export interface ZoneView { name: string; difficulty: string; color: string; line: string; action: string }
export function zoneView(a: LandingArea, run: RunSummary | undefined): ZoneView;
export class ZoneMap {
  onChoose: (pad: number) => void; onBack: () => void;
  constructor(host: HTMLElement, p: PlanetData, runs: readonly RunSummary[], title: string, chosen?: number);
  selected(): number; select(i: number): void; hover(i: number): void;
}
```

- [ ] **Step 1: Write the failing tests**

`tests/game/zoneMap.test.ts`:

```ts
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HIT_PX, MAP_PX, ZoneMap, clampPad, defaultZone, dotAt, runOver, zoneAt, zoneView,
} from '../../src/game/zoneMap';
import type { PlanetData } from '../../src/planetgen/generate';
import type { LandingArea } from '../../src/planetgen/landing';

const areas: LandingArea[] = [
  { id: 'la-0', name: 'Ridge', x: 900, z: 500, y: 0, radius: 10, difficulty: 2 },
  { id: 'la-1', name: 'Basin', x: 450, z: 520, y: 0, radius: 10, difficulty: 0 },
  { id: 'la-2', name: 'Mesa', x: 100, z: 100, y: 0, radius: 10, difficulty: 0 },
];
const planet = { meta: { id: 'moon-7', typeId: 'moon', size: 1000, landingAreas: areas } } as unknown as PlanetData;

describe('the zone map helpers (back and landing design, 4)', () => {
  it('holds a zone to the planet\'s zones', () => {
    expect(clampPad(3, 7)).toBe(2);
    expect(clampPad(3, -1)).toBe(0);
    expect(clampPad(3, NaN)).toBe(0);
    expect(clampPad(3, 1)).toBe(1);
  });

  it('puts a dot where its zone is, x right and z down', () => {
    expect(dotAt(areas[2], 1000, MAP_PX)).toEqual({ x: 42, y: 42 });
    expect(dotAt(areas[0], 1000, MAP_PX)).toEqual({ x: 378, y: 210 });
  });

  it('finds the nearest dot within reach, and none further off', () => {
    expect(zoneAt(areas, 1000, MAP_PX, 50, 40)).toBe(2);
    expect(zoneAt(areas, 1000, MAP_PX, 42 + HIT_PX + 1, 42)).toBe(-1);
    expect(zoneAt([{ x: 0, z: 0 }, { x: 20, z: 0 }], MAP_PX, MAP_PX, 12, 0)).toBe(1);
  });

  it('chooses first the first living run, else the easiest zone nearest the middle', () => {
    expect(defaultZone(areas, 1000, [])).toBe(1);
    expect(defaultZone(areas, 1000, [{ pad: 2, crewLeft: 3 }])).toBe(2);
    expect(defaultZone(areas, 1000, [{ pad: 0, crewLeft: 0 }, { pad: 2, crewLeft: null }])).toBe(1);
  });

  it('says what each kind of run holds and what the button does', () => {
    expect(zoneView(areas[1], undefined)).toEqual({
      name: 'Basin', difficulty: 'Easy', color: '#7dff9a', line: 'Nobody has landed here yet.', action: 'Land here',
    });
    expect(zoneView(areas[0], { pad: 0, crewLeft: 2 })).toMatchObject({
      difficulty: 'Hard', color: '#ff9a62', line: 'Your crew is here: 2 left.', action: 'Continue here',
    });
    expect(zoneView(areas[0], { pad: 0, crewLeft: 0 })).toMatchObject({
      line: 'Your crew here is gone. The run is over.', action: 'Start again here',
    });
    expect(zoneView(areas[0], { pad: 0, crewLeft: null })).toMatchObject({
      line: 'The save here could not be read.', action: 'Continue here',
    });
    expect([runOver(undefined), runOver({ pad: 0, crewLeft: null }), runOver({ pad: 0, crewLeft: 1 }), runOver({ pad: 0, crewLeft: 0 })])
      .toEqual([false, false, false, true]);
  });
});

describe('the zone map', () => {
  let host: HTMLElement;
  beforeEach(() => {
    // jsdom draws nothing: the map's canvas is left blank and everything else still works.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    host = document.createElement('div');
    host.hidden = true;
    document.body.appendChild(host);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    host.remove();
  });
  const text = (sel: string) => host.querySelector(sel)!.textContent;

  it('shows the planet and the zone chosen first, ready to land', () => {
    const m = new ZoneMap(host, planet, [], 'Moon');
    expect(host.hidden).toBe(false);
    expect(text('h2')).toBe('Moon moon-7');
    expect(m.selected()).toBe(1);
    expect(text('[data-name]')).toBe('Basin');
    expect(text('[data-diff]')).toBe('Easy');
    expect(text('[data-line]')).toBe('Nobody has landed here yet.');
    expect(text('[data-go]')).toBe('Land here');
  });

  it("says what a chosen zone's run holds, and lands there on the button", () => {
    const m = new ZoneMap(host, planet, [{ pad: 0, crewLeft: 2 }, { pad: 2, crewLeft: 0 }], 'Moon', 2);
    const choose = vi.fn();
    m.onChoose = choose;
    expect(text('[data-go]')).toBe('Start again here');
    m.select(0);
    expect(m.selected()).toBe(0);
    expect(text('[data-name]')).toBe('Ridge');
    expect(text('[data-diff]')).toBe('Hard');
    expect(text('[data-line]')).toBe('Your crew is here: 2 left.');
    expect(text('[data-go]')).toBe('Continue here');
    host.querySelector<HTMLButtonElement>('[data-go]')!.click();
    expect(choose).toHaveBeenCalledWith(0);
    m.select(9);
    expect(m.selected()).toBe(0);
  });

  it('names a zone and its difficulty by its dot on hover, without choosing it', () => {
    const m = new ZoneMap(host, planet, [], 'Moon');
    const tip = host.querySelector<HTMLElement>('.zone-tip')!;
    expect(tip.hidden).toBe(true);
    m.hover(2);
    expect(tip.hidden).toBe(false);
    expect(tip.textContent).toBe('Mesa · Easy');
    expect(tip.style.left).toBe('54px');
    expect(tip.style.top).toBe('32px');
    m.hover(-1);
    expect(tip.hidden).toBe(true);
    expect(m.selected()).toBe(1);
  });

  it('chooses a zone by a click on its dot, and goes back on the link', () => {
    const m = new ZoneMap(host, planet, [], 'Moon');
    const back = vi.fn();
    m.onBack = back;
    const canvas = host.querySelector('canvas')!;
    canvas.dispatchEvent(new MouseEvent('click', { clientX: 45, clientY: 40 }));
    expect(m.selected()).toBe(2);
    canvas.dispatchEvent(new MouseEvent('click', { clientX: 200, clientY: 300 }));
    expect(m.selected()).toBe(2);
    host.querySelector<HTMLButtonElement>('[data-back]')!.click();
    expect(back).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `npx vitest run tests/game/zoneMap.test.ts`
Expected: FAIL, `src/game/zoneMap.ts` does not exist.

- [ ] **Step 3: Write `src/game/zoneMap.ts`**

```ts
import { PLANET_TYPES } from '../data/planetTypes';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS, type LandingArea } from '../planetgen/landing';
import { shadeHeights } from '../viewer/mapRender';
import { DIFFICULTY_COLORS } from '../viewer/model';
import type { RunSummary } from '../voxel/store';

/** The map's side on screen, in CSS pixels. */
export const MAP_PX = 420;
/** A dot is hit within this many pixels of its middle. */
export const HIT_PX = 12;
/** A dot's radius in pixels; the chosen or hovered one is 3 px larger. */
const DOT_PX = 6;
const TAU = Math.PI * 2;

/** A zone's index held to the planet's zones (an address may name one past them). */
export function clampPad(count: number, pad: number): number {
  return Math.max(0, Math.min(count - 1, Math.round(pad) || 0));
}

/** A run whose last crew member is gone. */
export function runOver(run: RunSummary | undefined): boolean {
  return !!run && run.crewLeft !== null && run.crewLeft <= 0;
}

/** Where a zone's dot sits on a map `side` pixels across of a planet `size` metres across (x right, z down). */
export function dotAt(a: { x: number; z: number }, size: number, side: number): { x: number; y: number } {
  return { x: (a.x * side) / size, y: (a.z * side) / size };
}

/** The zone whose dot is nearest (px, py) within HIT_PX, or −1. */
export function zoneAt(areas: readonly { x: number; z: number }[], size: number, side: number, px: number, py: number): number {
  let best = -1, bestD = HIT_PX;
  areas.forEach((a, i) => {
    const d = dotAt(a, size, side), r = Math.hypot(d.x - px, d.y - py);
    if (r <= bestD) {
      bestD = r;
      best = i;
    }
  });
  return best;
}

/** The zone chosen first: the first with a living run, else the easiest nearest the middle (the old pad list's top). */
export function defaultZone(areas: readonly LandingArea[], size: number, runs: readonly RunSummary[]): number {
  const alive = runs.find((r) => r.crewLeft !== null && r.crewLeft > 0 && r.pad < areas.length);
  if (alive) return alive.pad;
  const c = size / 2, far = (a: LandingArea) => Math.hypot(a.x - c, a.z - c);
  let best = 0;
  areas.forEach((a, i) => {
    const b = areas[best];
    if (a.difficulty < b.difficulty || (a.difficulty === b.difficulty && far(a) < far(b))) best = i;
  });
  return best;
}

/** The card's words for a zone. */
export interface ZoneView {
  name: string;
  difficulty: string;
  color: string;
  /** One line on the zone's run. */
  line: string;
  /** The button's words. */
  action: string;
}

export function zoneView(a: LandingArea, run: RunSummary | undefined): ZoneView {
  const base = { name: a.name, difficulty: DIFFICULTY_LABELS[a.difficulty], color: DIFFICULTY_COLORS[a.difficulty] };
  if (!run) return { ...base, line: 'Nobody has landed here yet.', action: 'Land here' };
  if (run.crewLeft === null) return { ...base, line: 'The save here could not be read.', action: 'Continue here' };
  if (run.crewLeft <= 0) return { ...base, line: 'Your crew here is gone. The run is over.', action: 'Start again here' };
  return { ...base, line: `Your crew is here: ${run.crewLeft} left.`, action: 'Continue here' };
}

/** The last planet's terrain picture: the map is drawn from the planet's heights once per planet. */
let terrain: { id: string; canvas: HTMLCanvasElement } | null = null;

/** The planet from above, hill-shaded in its surface colours, about two picture pixels a map pixel. */
function terrainOf(p: PlanetData): HTMLCanvasElement | null {
  if (terrain?.id === p.meta.id) return terrain.canvas;
  const step = Math.max(1, Math.ceil((p.heights.n - 1) / (MAP_PX * 2)));
  const r = shadeHeights(p.heights, PLANET_TYPES[p.meta.typeId].surface, step);
  const c = document.createElement('canvas');
  c.width = r.width;
  c.height = r.height;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.putImageData(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), 0, 0);
  terrain = { id: p.meta.id, canvas: c };
  return c;
}

/**
 * Choosing where to land (back and landing design, 4): the planet from above with its landing zones as dots coloured
 * by difficulty, rings on zones with a run (red with a cross when it is over), a label on hover, a click to choose, and
 * a card with the chosen zone and its button. It fills `host` (the page's menu layer).
 */
export class ZoneMap {
  onChoose: (pad: number) => void = () => {};
  onBack: () => void = () => {};
  private sel: number;
  private hovered = -1;
  private readonly canvas: HTMLCanvasElement;
  private readonly tip: HTMLElement;
  private readonly name: HTMLElement;
  private readonly diff: HTMLElement;
  private readonly line: HTMLElement;
  private readonly go: HTMLButtonElement;

  constructor(host: HTMLElement, private readonly p: PlanetData, private readonly runs: readonly RunSummary[], title: string, chosen?: number) {
    const { landingAreas: areas, size } = p.meta;
    this.sel = chosen !== undefined && chosen >= 0 && chosen < areas.length ? chosen : defaultZone(areas, size, runs);
    host.innerHTML = `<div class="panel wide"><h2><span data-title></span> <span class="muted" data-id></span></h2>
      <h3>Choose where to land</h3>
      <div class="zones">
        <div class="zone-map"><canvas></canvas><div class="zone-tip" hidden></div></div>
        <div class="zone-card"><b data-name></b><p data-diff></p><p class="muted" data-line></p>
          <div class="list"><button type="button" data-go><b></b></button></div></div>
      </div>
      <button type="button" class="link" data-back>Back to the planets</button></div>`;
    host.hidden = false;
    const q = <E extends HTMLElement = HTMLElement>(s: string) => host.querySelector<E>(s)!;
    q('[data-title]').textContent = title;
    q('[data-id]').textContent = p.meta.id;
    this.canvas = q<HTMLCanvasElement>('canvas');
    this.tip = q('.zone-tip');
    this.name = q('[data-name]');
    this.diff = q('[data-diff]');
    this.line = q('[data-line]');
    this.go = q<HTMLButtonElement>('[data-go]');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = this.canvas.height = Math.round(MAP_PX * dpr);
    const at = (e: MouseEvent): number => {
      const r = this.canvas.getBoundingClientRect(), k = r.width > 0 ? MAP_PX / r.width : 1;
      return zoneAt(areas, size, MAP_PX, (e.clientX - r.left) * k, (e.clientY - r.top) * k);
    };
    this.canvas.addEventListener('mousemove', (e) => this.hover(at(e)));
    this.canvas.addEventListener('mouseleave', () => this.hover(-1));
    this.canvas.addEventListener('click', (e) => {
      const i = at(e);
      if (i >= 0) this.select(i);
    });
    this.go.onclick = () => this.onChoose(this.sel);
    q<HTMLButtonElement>('[data-back]').onclick = () => this.onBack();
    this.card();
    this.draw();
  }

  selected(): number {
    return this.sel;
  }

  select(i: number): void {
    if (i < 0 || i >= this.p.meta.landingAreas.length) return;
    this.sel = i;
    this.card();
    this.draw();
  }

  /** Shows zone i's name and difficulty by its dot; −1 hides the label. */
  hover(i: number): void {
    const a = this.p.meta.landingAreas[i];
    this.hovered = a ? i : -1;
    if (!a) {
      this.tip.hidden = true;
      this.canvas.style.cursor = '';
    } else {
      const d = dotAt(a, this.p.meta.size, MAP_PX);
      this.tip.textContent = `${a.name} · ${DIFFICULTY_LABELS[a.difficulty]}`;
      this.tip.style.left = `${d.x + 12}px`;
      this.tip.style.top = `${d.y - 10}px`;
      this.tip.hidden = false;
      this.canvas.style.cursor = 'pointer';
    }
    this.draw();
  }

  private runOf(i: number): RunSummary | undefined {
    return this.runs.find((r) => r.pad === i);
  }

  private card(): void {
    const v = zoneView(this.p.meta.landingAreas[this.sel], this.runOf(this.sel));
    this.name.textContent = v.name;
    this.diff.textContent = v.difficulty;
    this.diff.style.color = v.color;
    this.line.textContent = v.line;
    this.go.querySelector('b')!.textContent = v.action;
  }

  private draw(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const dpr = this.canvas.width / MAP_PX;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(0, 0, MAP_PX, MAP_PX);
    const t = terrainOf(this.p);
    if (t) ctx.drawImage(t, 0, 0, MAP_PX, MAP_PX);
    const { landingAreas: areas, size } = this.p.meta;
    areas.forEach((a, i) => {
      const d = dotAt(a, size, MAP_PX), run = this.runOf(i), over = runOver(run);
      const big = i === this.sel || i === this.hovered, r = big ? DOT_PX + 3 : DOT_PX;
      if (run) {
        ctx.strokeStyle = over ? '#ff8a8a' : '#7ff3ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(d.x, d.y, r + 5, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = DIFFICULTY_COLORS[a.difficulty];
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = i === this.sel ? '#ffffff' : 'rgba(0, 0, 0, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (over) {
        ctx.strokeStyle = '#10131d';
        ctx.beginPath();
        ctx.moveTo(d.x - r * 0.6, d.y - r * 0.6);
        ctx.lineTo(d.x + r * 0.6, d.y + r * 0.6);
        ctx.moveTo(d.x + r * 0.6, d.y - r * 0.6);
        ctx.lineTo(d.x - r * 0.6, d.y + r * 0.6);
        ctx.stroke();
      }
    });
  }
}
```

- [ ] **Step 4: Style the map in `src/style.css`**

Add after the `#menu .panel.pause` rule (Task 3):

```css
#menu .panel.wide { width: min(800px, 94vw); }
#menu .zones { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; margin-bottom: 12px; }
#menu .zone-map { position: relative; flex: none; width: 420px; height: 420px; }
#menu .zone-map canvas { display: block; width: 100%; height: 100%; background: #0b0f16; border-radius: 8px; }
#menu .zone-tip { position: absolute; padding: 3px 8px; font-size: 12px; white-space: nowrap; background: rgba(0, 0, 0, 0.78); border-radius: 4px; pointer-events: none; }
#menu .zone-tip[hidden] { display: none; }
#menu .zone-card { flex: 1; min-width: 200px; }
#menu .zone-card [data-name] { display: block; margin-bottom: 4px; font-size: 17px; }
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `npx vitest run tests/game/zoneMap.test.ts` and `npx tsc --noEmit`
Expected: all pass; no type errors.

- [ ] **Step 6: Commit**

```bash
git add src/game/zoneMap.ts src/style.css tests/game/zoneMap.test.ts
git commit -m "feat(game): a map of the planet to choose the landing zone, with each zone's run on it"
```

---

### Task 5: Main: the map, a run-over screen per zone, the pause menu and leaving

**Files:**
- Modify: `src/main.ts`
- Test: none new (main is the page's wiring, with module side effects). Run the focused tests of Tasks 3 and 4 again
  and `npx tsc --noEmit`.

**Interfaces:**
- Consumes: `DigStore.runId`, `DigStore.prototype.runs`, `DigStore.prototype.migratePlanet`, `RunSummary` (Task 1);
  `session.start(p, bytes, pad)` landing at `pad`'s run (Task 2); `PauseMenu`, `wantsPauseMenu`,
  `session.onMouseFreed`, `session.hold` (Task 3); `ZoneMap`, `clampPad`, `runOver` (Task 4).
- Produces: nothing new for other modules.

- [ ] **Step 1: Imports**

In `src/main.ts` delete these two lines:

```ts
import { DIFFICULTY_LABELS } from './planetgen/landing';
```

```ts
import { DIFFICULTY_COLORS } from './viewer/model';
```

Replace

```ts
import { DigStore, openIdbKv } from './voxel/store';
```

with

```ts
import { DigStore, openIdbKv, type RunSummary } from './voxel/store';
import { PauseMenu, wantsPauseMenu } from './game/pauseMenu';
import { ZoneMap, clampPad, runOver } from './game/zoneMap';
```

- [ ] **Step 2: Wire the pause menu**

Replace

```ts
pieceScreen.onRefused = (why) => hud.message(why, true);
/** Bumped by every planet open, so a slow load that was overtaken drops its result. */
```

with

```ts
pieceScreen.onRefused = (why) => hud.message(why, true);
/** Every panel over play: each frees the mouse when it opens, so the pause menu stays away while one is open. */
const panels = [screen, builderScreen, storesPanel, liftPanel, pieceScreen];
const closePanels = () => panels.forEach((s) => s.close());
const pauseMenu = new PauseMenu(menu);
// Esc frees the mouse; with nothing else open, the pause menu shows and the world stands still (back and landing
// design, 1).
session.onMouseFreed = () => {
  if (!wantsPauseMenu(!menu.hidden, panels)) return;
  session.hold(true);
  pauseMenu.open();
};
pauseMenu.onResume = () => session.hold(false);
pauseMenu.onLeave = () => void leave();
/** Bumped by every planet open, so a slow load that was overtaken drops its result. */
```

- [ ] **Step 3: Open a planet into its map or a zone's run**

Replace the whole `openPlanet` function (from `/** Loads a planet and unpacks its underground; then the pad list, or straight into play with \`pad\`. */`
to its closing brace) with:

```ts
/** Loads a planet and unpacks its underground; then its map, or straight into zone `pad`'s run. */
async function openPlanet(id: string, pad?: number): Promise<void> {
  const token = ++loadToken;
  panel(`<h2>${esc(id)}</h2><p id="progress" class="muted">Loading…</p>`);
  try {
    const bytes = await store.get(id);
    if (token !== loadToken) return;
    if (!bytes) throw new Error('not found');
    const p = await blobToPlanet(bytes);
    if (token !== loadToken) return;
    await p.volume.loadAll((done, total) => {
      if (token === loadToken) $('progress').textContent = `Unpacking the underground… ${Math.round((done / total) * 100)}%`;
    });
    if (token !== loadToken) return;
    const ds = await digStore;
    // A run saved before each zone had its own moves into the zone it was played at (back and landing design, 3).
    if (ds) await ds.migratePlanet(p.meta.id, p.meta.landingAreas.length).catch((err) => console.warn(`Could not move this planet's old run into its zone: ${errText(err)}`));
    if (token !== loadToken) return;
    if (pad === undefined) await showZones(p, bytes);
    else {
      const zone = clampPad(p.meta.landingAreas.length, pad);
      const saved = ds ? await ds.loadPlayer(DigStore.runId(p.meta.id, zone)).catch(() => ({ record: null, corrupt: false })) : null;
      if (saved?.record && saved.record.crew.left <= 0) return showOver(p, bytes, zone);
      await play(p, bytes, zone);
    }
  } catch (err) {
    if (token === loadToken) void showPlanets(`Couldn't open ${id}: ${errText(err)}`);
  }
}
```

- [ ] **Step 4: The map in place of the pad list, and the run-over screen per zone**

Replace everything from `// ---------- pads ----------` down to the end of `showOver` (the line before
`// ---------- play ----------`) with:

```ts
// ---------- zones ----------

/** The planet's map with its landing zones and their runs (back and landing design, 4); `chosen` is picked first. */
async function showZones(p: PlanetData, bytes: Uint8Array, chosen?: number): Promise<void> {
  hudRoot.hidden = true;
  const ds = await digStore;
  let runs: RunSummary[] = [];
  if (ds) {
    try {
      runs = await ds.runs(p.meta.id, p.meta.landingAreas.length);
    } catch (err) {
      console.warn(`Could not read this planet's runs: ${errText(err)}`);
    }
  }
  const map = new ZoneMap(menu, p, runs, PLANET_TYPES[p.meta.typeId].name, chosen);
  map.onBack = () => void showPlanets();
  map.onChoose = (pad) => void land(p, bytes, pad, runs.find((r) => r.pad === pad));
}

/** Lands at a zone; a run there that is over is cleared first, so "Start again here" begins a new one. */
async function land(p: PlanetData, bytes: Uint8Array, pad: number, run: RunSummary | undefined): Promise<void> {
  if (runOver(run)) await clearRun(p, pad);
  await play(p, bytes, pad);
}

/** Deletes one zone's run; the planet's other runs stay. */
async function clearRun(p: PlanetData, pad: number): Promise<void> {
  try {
    const ds = await digStore;
    await ds?.clearPlanet(DigStore.runId(p.meta.id, pad));
  } catch (err) {
    console.warn(`Could not clear the zone's run: ${errText(err)}`);
  }
}

/** A zone's run is over (back and landing design, 5): start again there, choose another zone, or leave. */
function showOver(p: PlanetData, bytes: Uint8Array, pad: number): void {
  const area = p.meta.landingAreas[pad];
  panel(`<h2>Your last crew member at ${esc(area?.name ?? 'this zone')} is gone. This run is over.</h2>
    <div class="list"><button type="button" data-new><b>New run here</b></button><button type="button" data-zones><b>Choose another zone</b></button></div>
    <button type="button" class="link" data-back>Back to the planets</button>`);
  const closeVisit = async () => {
    await session.stop();
    hudRoot.hidden = true;
  };
  menu.querySelector<HTMLButtonElement>('[data-new]')!.onclick = async () => {
    await closeVisit();
    await clearRun(p, pad);
    await play(p, bytes, pad);
  };
  menu.querySelector<HTMLButtonElement>('[data-zones]')!.onclick = async () => {
    await closeVisit();
    await showZones(p, bytes, pad);
  };
  menu.querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => void leave();
}
```

- [ ] **Step 5: Play and leave**

Replace the whole `play` function with:

```ts
async function play(p: PlanetData, bytes: Uint8Array, pad: number): Promise<void> {
  pauseMenu.close();
  menu.hidden = true;
  hud.reset();
  closePanels();
  $('debug').hidden = true;
  hudRoot.hidden = false;
  session.onRunOver = () => {
    pauseMenu.close();
    closePanels();
    showOver(p, bytes, pad);
  };
  try {
    await session.start(p, bytes, pad);
  } catch (err) {
    await session.stop().catch(() => undefined);
    void showPlanets(`Couldn't open ${p.meta.id}: ${errText(err)}`);
    return;
  }
  hud.message('Click the view to look around; Esc frees the mouse and pauses.');
}

/**
 * Back to the planets from play (back and landing design, 2): no question; the visit saves once more, closes and
 * waits for its writes, then the planet list shows. The address loses ?planet=&pad= so a reload shows the list.
 */
async function leave(): Promise<void> {
  pauseMenu.close();
  closePanels();
  $('debug').hidden = true;
  try {
    await session.stop();
  } catch (err) {
    console.warn(`The visit did not close cleanly: ${errText(err)}`);
  }
  if (location.search) history.replaceState(null, '', location.pathname);
  void showPlanets();
}
```

- [ ] **Step 6: Check**

Run: `npx tsc --noEmit` and `npx vitest run tests/game/pauseMenu.test.ts tests/game/zoneMap.test.ts tests/game/saving.test.ts`
Expected: no type errors; all pass. `grep -n "showPads\|DIFFICULTY_LABELS\|DIFFICULTY_COLORS" src/main.ts` prints
nothing.

Then check by hand in the dev server (`npm run dev`, open the game page):
- a planet opens on its map; hovering a dot shows its name and difficulty; clicking chooses it; Land here plays;
- Esc in play shows the pause menu, and the world stands still; Resume takes the mouse again;
- Back to the planets shows the list; opening the planet again shows that zone ringed, "Your crew is here: 3 left."
  and Continue here; another zone shows Land here, and its ground has none of the first zone's digging;
- Esc while the equipment screen (Tab) is open closes the screen and shows no menu;
- `?planet=<id>&pad=<n>` goes straight into that zone's run.

- [ ] **Step 7: Commit**

```bash
git add src/main.ts
git commit -m "feat(game): choose the landing zone on the planet's map, leave play from the pause menu, and lose a run per zone"
```
