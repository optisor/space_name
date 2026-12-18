# Equipment screens: implementation plan

**Goal:** Each machine, power piece and lift carries a small status screen in the world. Pointing at the piece and
pressing E opens its full screen, a panel with the piece's controls.

**Architecture:**
- **Settings.** A new pure module, `pieceSettings.ts`, holds a typed settings record per piece kind, its choices and
  its defaults. `Base` keeps the records by piece id, saves the ones that are not default, and carries them through
  pick up, put back and set down.
- **Behaviour.** The settings act where the behaviour lives:
  - the power step (`Base.tick`, `stepPower`): solar on/off, battery mode and rank, machine on/off, rank, stop-at and
    keep-at;
  - the storage arms (`BaseArms`): takes in, resting;
  - the lift step (`stepLifts`): waits at the surface.
- **Status.** A pure module, `pieceStatus.ts`, turns base and session state into a piece's world lines and full lines.
- **The world.** The models get a screen plane, from the hatch screens' unlit canvas material. `BaseView` paints a
  piece's screen only when its text changed. The session paces this to `screens.hz` within `screens.near`.
- **The full screen.** `pieceScreen.ts` has a pure state and a DOM panel in the builder screen's style. `whatE` gains
  the open screen and the looked-at screen.

**Tech stack:** TypeScript, Three.js 0.171, Vite, Vitest (jsdom per file for DOM tests).

**Spec:** [docs/design/equipment-screens.md](../design/equipment-screens.md)

## Global constraints

- Behaviour numbers go in `src/data/tuning.ts`:
  - a new top-level group `screens`:
    - `hz: 2`: world-screen redraws a second at most;
    - `near: 12`: m from the player within which world screens redraw (and past which an open full screen closes);
    - `reach: 3`: m within which E opens a piece's full screen.
  - `lift.homeAfter: 20`: s an idle, empty, powered cage waits before going back to the top stop, when it waits at
    the surface.
  - Each key has a comment, like its neighbours.
- The screen's size is the hatch screen's: `T.base.hatch.screenSize` ([0.5, 0.32]). Its canvas is `T.base.screenPx`.
  Mount offsets are model shapes; they live in `screenMounts.ts`, as other shapes live in the model files.
- No new materials or programs during play, and no lights:
  - each screen uses `makeScreen()` from `baseView.ts`, a `MeshBasicMaterial` with a map and `toneMapped: false`, like
    the hatch screens; the hatch-screen stand-in already compiles that program before the first frame;
  - every other model part uses `ModelMaterials` (`mats.get`).
- No per-frame allocation:
  - the world screens' text is built at most `screens.hz` times a second;
  - the aimed screen is looked for at the HUD's rate (`hudEvery`), as the storage prompt is today;
  - the power step and the arms allocate nothing new per step for settings: settings are read through
    `Base.setting`, which returns a stored record or a frozen default.
- Pure modules don't import Three.js: `base.ts`, `power.ts`, `lift.ts`, `liftStep.ts`, `pieceSettings.ts`,
  `pieceStatus.ts`, `screenMounts.ts`, and the pure half of `pieceScreen.ts`.
- Defaults keep today's behaviour. Every existing test passes unchanged, except where a task names a changed field
  (`storageLooked`, `storage` in the HUD state, the `whatE` action `'storage'`).
- Tests: while working, run only the focused files you touch and `npx tsc --noEmit`. The controller runs the full
  suite at the end.
- Stage files by name, never `git add -A` or `git add .`. No AI attribution anywhere, commits included. Commit on main.

---

### Task 1: Piece settings, stored, saved and moved

**Files:**
- New `src/game/pieceSettings.ts`
- `src/game/base.ts`
- Tests:
  - new `tests/game/pieceSettings.test.ts`;
  - `tests/game/baseMove.test.ts` (moving);
  - `tests/game/base.test.ts` (save round trip).

**Produces (used by every later task):**

```ts
// src/game/pieceSettings.ts (pure)
export type ScreenKind = 'battery' | 'solar' | 'extractor' | 'generator' | 'storage' | 'lift';
export type Priority = 'normal' | 'high' | 'low';
export type BatteryMode = 'both' | 'charge' | 'give';
export type TakesIn = 'any' | 'ore' | 'blocks' | 'none';
export type ArmMode = 'working' | 'resting';
export type WaitsAt = 'stopped' | 'surface';
export type SettingValue = string | number | boolean;
export interface BatterySettings { kind: 'battery'; mode: BatteryMode; priority: Priority }
export interface SolarSettings { kind: 'solar'; on: boolean }
export interface ExtractorSettings { kind: 'extractor'; on: boolean; priority: Priority; stopAt: 1 | 0.9 | 0.5 }
export interface GeneratorSettings { kind: 'generator'; on: boolean; priority: Priority; keepAt: 1 | 0.8 | 0.5 }
export interface StorageSettings { kind: 'storage'; takesIn: TakesIn; arm: ArmMode }
export interface LiftSettings { kind: 'lift'; waitsAt: WaitsAt }
export type PieceSettings = BatterySettings | SolarSettings | ExtractorSettings | GeneratorSettings | StorageSettings | LiftSettings;
export type SettingsOf<K extends ScreenKind> = Extract<PieceSettings, { kind: K }>;
/** One control row: its key in the record, its label, its choices in order; the first is the default. */
export interface SettingRow { key: string; label: string; choices: readonly { value: SettingValue; label: string }[] }
export const SETTING_ROWS: { readonly [K in ScreenKind]: readonly SettingRow[] };
/** The defaults, frozen (the first choice of each row). */
export const DEFAULTS: { readonly [K in ScreenKind]: Readonly<SettingsOf<K>> };
/** 0 for high, 1 for normal, 2 for low. */
export const RANK: Readonly<Record<Priority, 0 | 1 | 2>>;
/** The screen kind of a build kind: biglift is 'lift'; hatch, belt, upbelt, pole, lamp and polelamp are null. */
export function screenKind(kind: BuildKind): ScreenKind | null;
export function validSetting(kind: ScreenKind, key: string, value: unknown): boolean;
/** A copy with one setting changed. */
export function withSetting<S extends PieceSettings>(s: S, key: string, value: SettingValue): S;
/** The settings not at their default, or null when all are. */
export function settingsJSON(s: PieceSettings): Record<string, SettingValue> | null;
/** Settings from a save: missing keys default. Throws `new Error('Bad settings')` on an unknown key or a bad value. */
export function settingsFromJSON(kind: ScreenKind, j: unknown): PieceSettings;
```

The rows, with labels exactly as the panel shows them (the first choice is the default):

| Kind | key | label | choices (value: label) |
|---|---|---|---|
| battery | `mode` | Mode | `both`: Charge & give, `charge`: Only charge, `give`: Only give |
| battery | `priority` | Priority | `normal`: Normal, `high`: High, `low`: Low |
| solar | `on` | Power | `true`: On, `false`: Off |
| extractor | `on` | Power | `true`: On, `false`: Off |
| extractor | `priority` | Priority | as the battery's |
| extractor | `stopAt` | Stop at | `1`: Full, `0.9`: 90%, `0.5`: 50% |
| generator | `on` | Power | `true`: On, `false`: Off |
| generator | `priority` | Priority | as the battery's |
| generator | `keepAt` | Keep oxygen at | `1`: Full, `0.8`: 80%, `0.5`: 50% |
| storage | `takesIn` | Takes in | `any`: Anything, `ore`: Ore only, `blocks`: Blocks only, `none`: Nothing |
| storage | `arm` | Its arm | `working`: Working, `resting`: Resting |
| lift | `waitsAt` | Waits at | `stopped`: Where it stopped, `surface`: Surface |

```ts
// src/game/base.ts
export interface Moving { /* existing fields */ settings: Entry<PieceSettings> | null }
export interface BaseJSON { /* existing fields */ settings?: { id: number; s: Record<string, SettingValue> }[] }
class Base {
  /** Bumped by every setting change. */
  settingsRevision: number;
  /** The screen kind of a module or lift id, or null for any other id. */
  screenKindOf(id: number): ScreenKind | null;
  /** The piece's settings: its stored record, else DEFAULTS[kind]; null for an id with no screen kind. */
  settingsOf(id: number): Readonly<PieceSettings> | null;
  /** Typed: the stored record when it is of `kind`, else DEFAULTS[kind]. No allocation. */
  setting<K extends ScreenKind>(id: number, kind: K): Readonly<SettingsOf<K>>;
  /** Sets one setting; false (nothing changed) for an id with no screen kind, an unknown key or a bad value. */
  setSetting(id: number, key: string, value: SettingValue): boolean;
}
```

**Steps (test first for each):**
1. **The module.** Write `pieceSettings.test.ts`:
   - `screenKind`:
     - `'battery'`, `'solar'`, `'extractor'`, `'generator'`, `'storage'` and `'lift'` map to themselves;
     - `'biglift'` gives `'lift'`;
     - `'hatch'`, `'belt'`, `'upbelt'`, `'pole'`, `'lamp'` and `'polelamp'` give null.
   - `DEFAULTS.battery` is `{ kind: 'battery', mode: 'both', priority: 'normal' }`.
   - `DEFAULTS.extractor.stopAt` is 1, `DEFAULTS.generator.keepAt` is 1, `DEFAULTS.storage` is `{ takesIn: 'any', arm:
     'working' }` (with its kind), and `DEFAULTS.lift.waitsAt` is `'stopped'`.
   - Each `DEFAULTS[k]` is frozen, and equals the first choice of each of `SETTING_ROWS[k]`.
   - `validSetting`:
     - `('battery', 'mode', 'give')` is true;
     - `('battery', 'mode', 'off')` is false;
     - `('solar', 'priority', 'high')` is false (the solar array has no priority);
     - `('extractor', 'stopAt', 0.9)` is true;
     - `('extractor', 'stopAt', 0.8)` is false;
     - `('generator', 'keepAt', 0.8)` is true.
   - `withSetting(DEFAULTS.solar, 'on', false)` is `{ kind: 'solar', on: false }`, and `DEFAULTS.solar.on` is still
     true.
   - `settingsJSON`:
     - of a default record it is null;
     - of `{ kind: 'battery', mode: 'charge', priority: 'normal' }` it is `{ mode: 'charge' }`.
   - `settingsFromJSON`:
     - `('battery', { priority: 'low' })` gives mode `'both'` and priority `'low'`;
     - `('battery', { colour: 'red' })` throws;
     - `('extractor', { stopAt: 0.7 })` throws;
     - `('lift', null)` throws.
2. **Base storage.** Extend `base.test.ts`:
   - a new battery's `settingsOf` is `DEFAULTS.battery` (the same object);
   - a pole's is null;
   - `setSetting(battery, 'mode', 'give')` is true, `setting(id, 'battery').mode` is `'give'`, and
     `settingsRevision` went up by 1;
   - these give false and leave `settingsRevision` as it was:
     - `setSetting(battery, 'stopAt', 0.9)`;
     - `setSetting(pole, 'on', false)`;
     - `setSetting(lift, 'waitsAt', 'top')`.
   - `setSetting(bigLift, 'waitsAt', 'surface')` is true.
   - `remove(id)` and `removeLift(id)` forget the record. Re-adding gives a new id; check the old id's settings are
     gone from `toJSON().settings`.
3. **Saves.** Extend `base.test.ts`:
   - a base with every setting at its default writes no `settings` field: `'settings' in base.toJSON()` is false;
   - a battery at `priority: 'high'` and a storage unit at `takesIn: 'ore'` round-trip through `toJSON` and
     `Base.fromJSON(JSON.parse(JSON.stringify(...)))`. The record holds only the changed keys, e.g.
     `{ id, s: { priority: 'high' } }`;
   - a save with no `settings` (every old save) loads with defaults;
   - `fromJSON` throws `'Base is corrupt'` on each of these:
     - an entry whose id is a pole, a hatch or no piece;
     - the same id twice;
     - an unknown key;
     - a bad value.
   - In `fromJSON`, read `settings` after the modules and lifts (beside `charge`). Write it only when at least one
     record is not default.
4. **Moving.** Extend `baseMove.test.ts`:
   - `pickUp` takes the entry out (`takeEntry(this.settingsMap, id)`) into `Moving.settings`;
   - `putBack` restores it at its place (`putEntry`);
   - `setDown` sets it under the new id (as `store` and `charge` do);
   - `toJSON` while moving writes it at its old id, spliced in as stores are;
   - `takeBack` forgets it: take back a battery set to `'give'`, build a new one from the kit, and the new one is
     default.
   - Tests:
     - a storage unit set to `'ore'` is picked up and put back, still `'ore'`, at the same id;
     - picked up and set down, it is `'ore'` under the new id, and the old id has nothing;
     - a lift set to `'surface'` moved by set-down keeps it;
     - toJSON while a battery set to `'give'` moves has `{ id: old, s: { mode: 'give' } }`.

**Commit:** `feat(base): settings for each piece with a screen, saved and moved with it`

### Task 2: Power controls

**Files:**
- `src/game/power.ts`
- `src/game/base.ts` (`tick`, `PowerReport`, machine state)
- Tests in `tests/game/power.test.ts` and `tests/game/base.power.test.ts`.

**Consumes:** `Base.setting`, `RANK` from Task 1.

**Produces (used by Task 4):**

```ts
// src/game/power.ts
export interface PowerNode { /* existing */ give?: boolean; take?: boolean; rank?: 0 | 1 | 2 } // a battery's: never gives when give is false, never charges when take is false; rank 1 when left out
export interface PowerNet { /* existing */ users: number } // users joined to it, probes included
export interface PowerResult {
  /* existing */
  /** kW each battery node gave (positive) or took (negative) this step; every battery of a listed network, 0 when idle. */
  battery: Map<number, number>;
  /** kW each solar node gave this step: its share (by its kw) of what its network used from solar, charging included. */
  solar: Map<number, number>;
  /** The network id (PowerNet.id) of every node of a listed network. */
  netOf: Map<number, number>;
}
// src/game/base.ts
export type MachineState = 'running' | 'off' | 'noPower' | 'noIce' | 'noWater' | 'waterFull' | 'oxygenFull';
export interface PowerReport {
  networks: PowerNet[]; on: ReadonlySet<number>; unjoined: number[];
  granted: ReadonlyMap<number, number>; battery: ReadonlyMap<number, number>; solar: ReadonlyMap<number, number>; netOf: ReadonlyMap<number, number>;
}
class Base { machineState(id: number): MachineState } // 'noPower' for an id never stepped
```

**Steps (test first for each):**
1. **Batteries in `stepPower`.**
   - Giving: `giveCap` counts only batteries whose `give !== false`. What the fixed users need beyond solar is drawn
     tier by tier, ranks 0, 1, then 2. Within a tier it is shared by each battery's give limit, as today; a tier
     gives all it can before the next gives anything.
   - Charging: from solar left, batteries whose `take !== false`, by rank and then by id.
   - Record each battery's kW in `battery`: the share given as positive, the kW taken as negative, 0 otherwise.
   - Tests (h = 1, `cfg` the tuning's):
     - No solar, batteries 1 (rank 0) and 2 (rank 1), each with 10 kWh, one 3 kW fixed user wired to them: charge
       becomes {1: 7, 2: 10}, and `battery` is {1: 3, 2: 0}. With both at rank 1 it is shared {1: 8.5, 2: 8.5}, as
       today.
     - Battery 1 at rank 2 and battery 2 at rank 1: battery 2 gives the 3 kW.
     - Rank 0 battery 1 with 1 kWh and rank 1 battery 2 with 10 kWh, user 3 kW: `battery` {1: 1, 2: 2}.
     - Solar 6 kW, no users, batteries 1 (rank 1) and 2 (rank 0), both empty: charge {1: 1, 2: 5}, `battery`
       {1: -1, 2: -5}. With both at rank 1 it is {1: 5, 2: 1}, as today.
     - A `give: false` battery with 10 kWh and no solar, user 3 kW: the user is off (`off` 1), the charge stays 10,
       and `battery` is 0.
     - A `take: false` empty battery with solar 2 kW: the charge stays 0.
2. **Flows and networks in `stepPower`.**
   - `solar`: for each listed network, with `usedSolar = solar − solarLeft` once the batteries have charged, each
     panel node gets `usedSolar × kw / solar` (0 when `solar` is 0).
   - `netOf`: each member node maps to the network's id.
   - `users`: `joined.length`.
   - Tests:
     - Two panels of 1.5 kW wired together, one 2 kW fixed user: `solar` {1: 1, 2: 1}.
     - A panel at kw 0 (night) is in `solar` at 0 and in `netOf`.
     - The first test of the file (`joins wired nodes...`): `netOf` maps 1 and 2 to network 1 and 3 to network 2;
       `networks[0].users` is 1.
3. **Base power step.** In `Base.tick`:
   - **Solar off:** its node's kw is 0, and it does not light its network for `fed`.
   - **Batteries:** each battery node gets `give: mode !== 'charge'`, `take: mode !== 'give'` and
     `rank: RANK[priority]`.
   - **Machines:** a machine is active when `on` and below its share:
     - an extractor while `water < stopAt × waterMaxKg − EPS`;
     - a generator while `oxygen < keepAt × oxygenMaxKg − EPS`.
   - Only active machines are users and are counted in `fed`.
   - Each machine's want, with all default settings, is the same as today:
     - an extractor's: `min(kw, min(stopAt × waterMaxKg − water, hopper) × meltKWhPerKg / hours / max(1, fed.extractor))`;
     - a generator's: `min(kw, min(water, (keepAt × oxygenMaxKg − oxygen) / o2PerWaterKg) × splitKWhPerKg / hours / max(1, fed.generator))`.
   - The hopper is fed while some extractor is active and the hopper is empty.
   - **Machine order:** users are pushed for rank 0, then 1, then 2; within a rank, generators before extractors, each
     in module order. With all at rank 1 this is today's order. Lamps and lifts are pushed as today, with no rank.
   - **Machine state:** fill a kept `Map<number, MachineState>` after the step:
     - an extractor: `off` when not on, `waterFull` at its share, `running` when granted > EPS, `noIce` with an empty
       hopper, else `noPower`;
     - a generator: `off`, `oxygenFull`, `running`, `noWater` when water ≤ EPS, else `noPower`.
   - **Hatch screen texts:** `network.machines` texts follow the state:
     - `off`: "Switched off";
     - `waterFull`: "Water store full" at a stop of 1, else "Water store at 90%" (the share as a whole percent);
     - `oxygenFull`: "Oxygen store full", or "Oxygen store at 80%";
     - a solar array that is off: "Switched off".
   - **The report:** `this.power` takes `granted`, `battery`, `solar` and `netOf` from the result. Its first value has
     empty maps.
   - Tests in `base.power.test.ts`, with the existing tests' set-up of machines near a solar array:
     - two generators with water 1000 and oxygen 0, one 2 kW array at sun 1: in module order the first gets 2 kW
       (`power.granted`) and the second 0. Set the second to `priority: 'high'`: the second gets 2 and the first 0.
       Set the first to `'low'` instead: the second gets 2.
     - An extractor with `stopAt: 0.9`, water at 1900 kg and a hopper with ice: granted 0, `machineState` is
       `'waterFull'`, and the text is "Water store at 90%". At `stopAt: 1` it melts (`running`).
     - A generator with `keepAt: 0.8` and oxygen 170 kg: `'oxygenFull'`. At oxygen 150 kg it runs.
     - A generator switched off: `'off'`, granted 0, text "Switched off", and the other machines get its share.
     - The solar array off with a lamp wired: the lamp is off, `power.solar.get(array)` is 0, and its network still
       has `source` true.
     - A battery set to `'charge'` with 20 kWh and a lamp at night: the lamp is off.
     - Existing tests pass as they are; update only tests that compare `base.power` whole (add the new maps).

**Commit:** `feat(power): solar on/off, battery mode and priority, machine on/off, priority and stop levels`

### Task 3: Storage and lift controls

**Files:**
- `src/data/tuning.ts` (`lift.homeAfter: 20`)
- `src/game/pieceSettings.ts` (`takesItem`)
- `src/game/arms.ts`
- `src/game/lift.ts` (`LiftCage.idle`)
- `src/game/liftStep.ts` (homing)
- `src/game/liftPanel.ts` (`sendTo`)
- `src/game/session.ts` (only `liftWorld.home`)
- Tests in:
  - `tests/game/pieceSettings.test.ts`;
  - `tests/game/arms.test.ts` (in `storage arms` and `arms and belts`);
  - `tests/game/lift.test.ts` (`LiftCage`);
  - `tests/game/liftStep.test.ts`;
  - `tests/game/liftPanel.test.ts`.

**Consumes:** `Base.setting`, `TakesIn` from Task 1.

**Produces (used by Tasks 4 and 6):**

```ts
// src/game/pieceSettings.ts
export function takesItem(t: TakesIn, kind: 'block' | 'ore'): boolean; // any: both; ore: ore; blocks: block; none: neither
// src/game/arms.ts
export type ArmDoing = 'idle' | 'resting' | 'collecting' | 'feeding' | 'sending';
class BaseArms { storageDoing(unit: number): ArmDoing } // allocation-free
// src/game/lift.ts
class LiftCage { /** Seconds still since its last trip (or since made); 0 whenever a target is set. */ idle: number }
// src/game/liftStep.ts
interface LiftStepWorld { /* existing */ home?(l: Lift): number | null } // the top stop when it waits at the surface and its stops are known, else null
// src/game/liftPanel.ts
export const LIFT_HERE_NOW = 'The lift is here';
/** Sends a cage to stop y from outside it (the lift's full screen): NO_STOP, or the reason without power (the target left as it is), or LIFT_HERE_NOW when it already stands there; null when sent. */
export function sendTo(r: { stops: readonly number[]; cage: LiftCage; powered: boolean; why?: string }, y: number): string | null;
```

**Steps (test first for each):**
1. **`takesItem`.**
   - `('ore', 'block')` is false and `('ore', 'ore')` is true.
   - `('blocks', 'ore')` is false.
   - `('none', x)` is false and `('any', x)` is true, for both kinds.
2. **Takes in.** In `BaseArms.wantStore`, return −1 when the unit's arm is resting or
   `!takesItem(takesIn, d.kind)`. Read `this.base?.setting(arm.key, 'storage')`. That one check covers both picking
   drops up and taking riders off belt ends (`takeOff` uses the same want). Hands are not affected: the equipment
   screen's moves into the store do not go through `wantStore`.
   - Tests:
     - A unit set to `'ore'` leaves a regolith block 3 m off its post (as `gathers a block 3 m off its post`), and
       gathers an ore drop there. Make the ore drop as `lay` makes a block, with
       `{ kind: 'ore', material: 0, slot: 1, tonnes: 0 }`.
     - A unit set to `'blocks'` leaves the ore drop.
     - A unit set to `'none'` leaves both.
     - Belts: in the `arms and belts` set-up where a belt run ends at a storage unit's arm, a unit set to `'ore'`
       leaves a block rider waiting on the end. Set back to `'any'`, it takes it.
3. **Resting.** In `BaseArms.look`, a storage arm whose unit is `'resting'` skips `handOut` and `putOn`: it does not
   feed the builder. It still takes nothing (step 2) and still `send`s ordered items. A move already under way
   finishes.
   - Tests:
     - `hands the builder's tray only what its queue lacks` with the unit resting: the tray gets nothing in 20 s, and
       the store still holds 3.
     - A resting unit leaves a block 3 m off its post.
4. **What the arm is doing.** `storageDoing(unit)` looks at the unit's arm:
   - `'resting'` when the unit is set to resting and the arm is at rest with nothing handed;
   - `'sending'` when `sendingOrder >= 0`;
   - `'feeding'` while `handing` is not null;
   - `'collecting'` while its phase is not `'rest'`;
   - else `'idle'`.
   - Tests:
     - a unit with nothing near: `'idle'`;
     - after the first step with a drop 3 m off: `'collecting'`;
     - during the tray hand-out: `'feeding'`;
     - set to resting with nothing near: `'resting'`.
5. **The cage's idle time.**
   - `LiftCage.idle` starts at 0.
   - The `target` setter sets it to 0 for a non-null target.
   - `step` sets it to 0 while it moves.
   - Test: a new cage has `idle` 0; set `idle = 5`, then `target = 3`, and it is 0.
6. **Homing in `stepLifts`.** For each lift, before `w.wants.set`, while `c.target === null`:
   - add dt to `c.idle`;
   - if all of these hold, set `c.target = home`:
     - `const home = w.home?.(l) ?? null` is not null;
     - `c.idle >= T.lift.homeAfter`;
     - `Math.abs(c.y - home) > 1e-6`;
     - `w.powered(l.id)`;
     - nobody is in the cage: no rider with `inColumn(l, r.x, r.z)` and `r.y` between `l.cage - 0.1` and
       `l.cage + T.lift.cageHeight`, and no mule parked on it (`parkedOn === l.id`) or riding it (`muleRides`).
   - Tests (lift y0 −10, y1 0, cage at −10, powered, `home` giving 0):
     - after 19.9 s of steps the target is null;
     - by 20.0 s it is 0 and `wants` is true;
     - with the walker standing in the cage it never goes;
     - unpowered it never goes;
     - with `home` giving null (where it stopped) it never goes;
     - a cage already at 0 never goes;
     - a cage that arrives at −10 after a trip waits a further 20 s.
7. **Session.** The session's `liftWorld` gains
   `home: (l) => self.snapped.has(l.id) && self.base.setting(l.id, 'lift').waitsAt === 'surface' ? l.y1 : null`.
   (`y1` is always the top stop: `liftStops` ends with it.)
8. **`sendTo`.**
   - Tests (stops [−15, −7, 0], cage at −15):
     - `sendTo(.., 0)` is null and the target is 0;
     - unpowered, it gives `NO_POWER` and the target is unchanged;
     - with `why: NOT_ENOUGH_POWER`, it gives that;
     - `sendTo(.., −3)` gives `NO_STOP`;
     - a still cage at −7 sent to −7 gives `LIFT_HERE_NOW` and the target stays null.
   - Add `LIFT_HERE_NOW` to `liftPanel.ts` and use it in the session's call message (`'The lift is here'`).

**Commit:** `feat(base): storage takes in and resting arms; lifts wait at the surface; send a cage from outside`

### Task 4: Status text (pure)

**Files:**
- New `src/game/pieceStatus.ts`
- `src/game/baseCost.ts` (`iceCount`)
- Tests in the new `tests/game/pieceStatus.test.ts`.

**Consumes:**
- `Base.setting`, `settingsOf` and `SETTING_ROWS` (Task 1);
- `Base.machineState` and `Base.power.{granted, battery, solar, netOf, networks}` (Task 2);
- `ArmDoing` (Task 3);
- `stopName` and `nearestStop`, `ofText` and `formatMass`, and `liftKW`.

**Produces (used by Tasks 5 and 6):**

```ts
// src/game/baseCost.ts
/** How many water-bearing items a cargo holds (waterOf > 0), counted by stack counts. */
export function iceCount(c: Cargo, commodities: readonly string[]): number;
// src/game/pieceStatus.ts (pure)
export interface StatusWorld {
  /** The sun's height factor (Base.step's `sun`). */
  sun: number;
  /** Water-bearing items waiting for the extractors: base.iceIn plus the hold's (iceCount). */
  holdIce: number;
  nameOf(item: ItemKind): string;
  armDoing(unit: number): ArmDoing;
  /** A lift's cage and stops as the session has them. */
  lift(l: Lift): { y: number; target: number | null; stops: readonly number[] };
}
export interface PieceStatus {
  kind: ScreenKind;
  /** "Battery 1", "Big lift 1": numbered within its kind in base order, as Base.tick numbers machines. */
  name: string;
  /** The world screen: the title line, then at most 3 status lines. */
  world: ScreenLine[];
  /** The full screen's status lines (no title). */
  full: ScreenLine[];
}
export function pieceName(base: Base, id: number): string | null;
export function pieceStatus(base: Base, id: number, w: StatusWorld): PieceStatus | null; // null for an id with no screen kind
/** Real seconds as "m:ss" or "h:mm:ss", as the cockpit's clock. */
export function clockText(seconds: number): string;
```

**Rules:**
- **The title line.** It is the name in capitals. Settings away from their default are appended with " · ", each as
  its chosen label, in row order:
  - "BATTERY 1 · Only charge · High";
  - "WATER EXTRACTOR 1 · Off · Stop at 90%";
  - "STORAGE UNIT 2 · Ore only · Resting";
  - "LIFT 1 · Waits at surface".
  - A stop-at or keep-at choice reads "Stop at 90%" or "Keep oxygen at 80%". An on/off choice reads "Off".
- **Battery:** kWh is `base.charge`, kW is `power.battery`, and the network is `netOf`.
  - Time left, in real seconds: `kwh / kw × 3600 / T.base.timeScale` while giving, and
    `(batteryKWh − kwh) / |kw| × 3600 / timeScale` while charging.
  - World:
    - `{ text: 'Charge 45% · 9.0 kWh', bar: 0.45 }`;
    - "Giving 2.5 kW · empty in 4:30", or "Charging 1.0 kW · full in 13:45", or "Idle";
    - "Network 1".
  - Full: the charge line, then "Giving 2.5 kW", "Empty in 4:30" (no time line when idle), and "Network 1".
- **Solar array:** sun % is `round(clamp01(sun) × 100)`; kW is `power.solar`; the most is `MODULES.solar.kw`; the
  network's users are `PowerNet.users`.
  - World:
    - `{ text: 'Sun 80%', bar: 0.8 }`;
    - "Giving 1.2 of 2.0 kW", or `{ text: 'Switched off', warn: true }` when off;
    - "Network 1 · 3 users".
  - Full: "Sun 80%", "Giving 1.2 kW" (or "Switched off"), "Most 2.0 kW", "Network 1", "3 users".
- **Water extractor:** kW is `power.granted`. The state text:
  - running: "Melting ice · 1.5 kW";
  - noPower: "No power" (warn);
  - noIce: "No ice in the hold";
  - waterFull: "Water store full" or "Water store at 90%";
  - off: "Switched off".
  - World:
    - the state text;
    - `{ text: 'Water ' + ofText(water, waterMaxKg, ' / '), bar }`;
    - "Ice in the hold: 3".
  - Full: the state without kW ("Melting ice"), "Using 1.5 kW", the water line, "Ice in the hold: 3".
- **Oxygen generator:** the state text:
  - running: "Splitting water · 2.0 kW";
  - noWater: "No water";
  - oxygenFull: "Oxygen store full" or "Oxygen store at 80%";
  - noPower and off as for the extractor.
  - Water used, kg a minute: `kw / splitKWhPerKg × timeScale / 60`, one decimal.
  - World: the state text, `{ text: 'Oxygen ' + ofText(oxygen, oxygenMaxKg, ' / '), bar }`, "Water used 0.3 kg/min".
  - Full: the state without kW, "Using 2.0 kW", the oxygen line, "Water used 0.3 kg/min".
- **Storage unit:**
  - World:
    - `{ text: ofText(kg, T.base.storage.kg, ' / '), bar }`;
    - the two heaviest stacks, "Basalt ×3, Iron ore ×2", then " +N more" past two, or "Empty";
    - the arm line: idle "Arm idle", resting "Arm resting", collecting "Arm collecting", feeding "Arm feeding the
      builder", sending "Arm sending to the port".
  - Full: the kg line, up to 6 stacks heaviest first ("Basalt × 3 · 2.1 t", with `formatMass`), "and N more" past 6,
    then the arm line.
- **Lift:**
  - The cage line: "At −7 m" (its nearest stop, via `stopName`) while still, "Going to Surface" while it has a target.
  - Wired means a wire ends at it.
  - The power line:
    - `{ text: 'Not wired', warn: true }` when not wired;
    - else `base.liftNoPower(id)` as a warning ("No power", "Not enough power");
    - else "Power 3.0 kW" (`liftKW`).
  - World: the cage line, the power line, "3 stops".
  - Full:
    - the cage line;
    - "Wired · 3.0 kW while moving", or "Not wired" (warn);
    - "Has power", "No power" or "Not enough power" (warn for the last two);
    - "Stops: Surface, −7 m, −15 m".

**Steps (test first):**
1. `iceCount`: a cargo with 2 ice-bearing regolith blocks (a material with `waterShare > 0`), 1 basalt and 3 water-ore
   lumps (`commodities` with `WATER_ORE` at slot 1) gives 5.
2. `clockText`: 270 gives "4:30", 825 gives "13:45", 3725 gives "1:02:05".
3. `pieceStatus`, each with a `Base` built in the test and `base.power` set through a real step, or assigned directly
   where the step is not the point:
   - **Battery** with 9 kWh, `power.battery` 2.5, `netOf` 1:
     - `world` equals `[{ text: 'BATTERY 1' }, { text: 'Charge 45% · 9.0 kWh', bar: 0.45 }, { text: 'Giving 2.5 kW · empty in 4:30' }, { text: 'Network 1' }]`;
     - at kW −1: "Charging 1.0 kW · full in 13:45";
     - at 0: "Idle";
     - set to only charge and high: the title is "BATTERY 1 · Only charge · High".
   - **Solar** at sun 0.8 giving 1.2 kW, on network 1 with 3 users: the world lines as above. Switched off: line 2 is
     `{ text: 'Switched off', warn: true }`.
   - **Extractor** in each of the five states gives its text. `world.length` is at most 4.
   - **Generator** at 2 kW: "Water used 0.3 kg/min".
   - **Storage unit** holding 3 basalt and 2 + 1 more kinds: line 2 is "Basalt ×3, Iron ore ×2 +1 more" (names from
     `nameOf`). The arm lines come from `armDoing`.
   - **Lift** with stops [−15, −7, 0]:
     - still at −7: "At −7 m";
     - with target 0: "Going to Surface";
     - not wired: `Not wired` (warn);
     - wired, with `liftNoPower` "Not enough power": that line (warn);
     - full ends with "Stops: Surface, −7 m, −15 m".
   - A pole's id gives null. A second battery is "BATTERY 2". A big lift is "Big lift 1".

**Commit:** `feat(base): each piece's status for its screens`

### Task 5: Screens in the world

**Files:**
- `src/data/tuning.ts` (`screens: { hz: 2, near: 12, reach: 3 }`)
- New `src/game/screenMounts.ts`
- `src/game/moduleModels.ts`
- `src/game/baseView.ts`
- `src/game/session.ts` (drawing, the glow, a debug hook)
- `src/main.ts` (the hook)
- Tests:
  - new `tests/game/screenMounts.test.ts`;
  - `tests/game/moduleModels.test.ts`;
  - `tests/game/baseView.test.ts`.

**Consumes:** `screenKind`, `Base.screenKindOf` (Task 1); `pieceStatus` (Task 4).

**Produces (used by Task 6):**

```ts
// src/game/screenMounts.ts (pure)
/** A screen's middle and facing in its piece's frame: a machine's (origin the middle of its floor, before its yaw) or a lift tower's (origin the middle of the top stop's floor). The plane faces +z turned by `yaw`. */
export interface ScreenMount { x: number; y: number; z: number; yaw: number }
export function screenMount(kind: ScreenKind, size?: number): ScreenMount;
/** The screen's middle in the world, written into out; null for an id with no screen. */
export function screenPoint(base: Base, id: number, out: Vec3): Vec3 | null;
/** The screen's world box (its plate, 0.02 m thick), written into out; null for an id with no screen. */
export function screenBox(base: Base, id: number, out: Box): Box | null;
/**
 * The piece whose screen E would open (spec, the full screen): a battery, solar array, extractor, generator or storage
 * unit that is the first piece the view meets within reach (pickPieceT) in sight (inSight with `ground`); or a lift
 * whose screen box the view meets within reach, in sight and no farther than the first piece met (+0.05). Null else.
 */
export function screenLooked(base: Base, eye: Vec3, dir: Vec3, reach: number, ground: number): number | null;
/** True at most hz times a second: `step(dt)` adds dt and, once 1/hz has passed, resets and is true. */
export class ScreenPacer { constructor(hz: number); step(dt: number): boolean }
// src/game/moduleModels.ts
export interface ModuleModel { /* existing */ screen?: THREE.Mesh } // set for screen kinds
export function buildModule(kind: ModuleKind, mats: ModelMaterials, screen?: THREE.Material): ModuleModel;
export function buildLiftTower(mats: ModelMaterials, size?: number, screen?: THREE.Material): THREE.Group;
/** The tower's screen plane (named 'screen'). */
export function towerScreen(tower: THREE.Group): THREE.Mesh | undefined;
// src/game/baseView.ts
class BaseView {
  /** Paints a piece's screen with `lines` when `key` differs from the last painted key; whether the key changed. */
  drawPieceScreen(id: number, lines: readonly ScreenLine[], key: string): boolean;
  /** Browser checks: how many times each piece's screen was painted. */
  screenPaints(id: number): number;
}
```

**The mounts** (the plane is `T.base.hatch.screenSize` = 0.5 × 0.32 m; each has a dark back plate 0.04 m larger,
0.02 m thick, `mats.get(C.dark)`):

| Kind | Mount (x, y, z, yaw) | Where |
|---|---|---|
| battery | (−batteryBox/2 − 0.01, 0.5, 0, −π/2) | the −x face, away from the mast on +x |
| extractor | (−half.x − 0.01, 1.0, 0, −π/2) | the −x face, away from the pipe on +x |
| generator | (−half.x − 0.01, 0.55, 0, −π/2) | the −x face |
| storage | (−0.58, height/2, −half.z − 0.01, π) | the −z face, beside the light (which spans x ±0.31) |
| solar | (0, 1.15, −1.05, π) | on a stand: a post `mats.get(PC.pole)` 0.06 × 1.0 × 0.06 at (0, 0.5, −1.0), under the panel's low front edge (−z, `panelLow` 2 m over it), inside the footprint (half.z 1.25) |
| lift | (0, T.lift.tower.clear + 0.25, −size/2 − 0.005, π) | the tower's −z face just above its ring of beams (2.75 m over the top stop), centred: above the cage and every opening, so stepping out stays clear; a hair proud of the footprint as the call buttons are |

**Steps (test first for each):**
1. **Tuning.** Add the `screens` group with its three keys and comments.
2. **Mounts.** Write `screenMounts.test.ts`:
   - `screenBox` for a battery at (10, 0.2, 5), yaw 0: min ≈ (9.505, 0.54, 4.75) and max ≈ (9.525, 0.86, 5.25)
     (`toBeCloseTo`, 3 places).
   - At yaw π/2 its middle is turned with `turn`: `screenPoint` ≈ (10, 0.7, 5.485).
   - A lift at x 0, z 0, y0 −10, y1 0, size 1: `screenPoint` ≈ (0.5, 2.75, −0.005). A big lift at the same corner
     (tower origin (1, 0, 1), mount (0, 2.75, −1.005)) gives (1, 2.75, −0.005).
   - Each solar mount point lies inside `MODULES.solar.half`, and its top (y + 0.16) is under `B.solar.panelLow`.
   - `screenLooked`:
     - for the battery above, eye (8, 0.7, 5) looking +x with reach 3 gives its id;
     - from (6, 0.7, 5) it gives null (too far);
     - with `ground` 1.0 it gives null (rock in front);
     - for the lift, eye (0.5, 2.75, −2.5) looking +z gives its id;
     - from (0.9, 2.75, −2.5) it gives null: it meets the tower, not the screen;
     - from a stop at (0.5, −6.4, −2) looking +z it gives null;
     - a pole or a hatch looked at gives null.
   - `ScreenPacer(2)`:
     - `step(0.3)` is false and then `step(0.3)` is true;
     - then `step(0.4)` is false and `step(0.1)` is true.
3. **Models.**
   - `buildModule(kind, mats, screen?)`:
     - for the five screen kinds, it adds the back plate and the plane at `screenMount(kind)` under `body` (so it
       unfolds with it), the plane drawn with `screen ?? mats.get(C.dark)`, and sets `model.screen`;
     - the solar array gets its stand.
   - `buildLiftTower(mats, size, screen?)` adds the plate and plane (named `'screen'`) at `screenMount('lift', size)`.
   - Tests:
     - every screen kind has `screen`, at its mount's position and turned by its yaw;
     - the battery's and extractor's screens face away from their mast or pipe (both on +x): the plane's normal has
       x < 0;
     - the existing size and material tests still pass, so the screen and stand stay within the size + 0.15 and use
       standard materials when no screen material is given;
     - given a `MeshBasicMaterial`, the plane uses it;
     - `towerScreen(buildLiftTower(mats, 2))` is at (0, 2.75, −1.005);
     - the tower's other materials are still the run's and cage's.
4. **View.**
   - In `BaseView.sync`, each module of a screen kind is built with a `makeScreen()` material, and each lift's tower
     with one. Keep `{ screen: Screen; key: string; paints: number }` by piece id. Free the texture and material when
     the piece goes, and in `dispose`.
   - `drawPieceScreen` compares the key. On a change it stores it, counts a paint, and paints with
     `paintScreen(canvas, lines, null)` where there is a canvas (`texture.needsUpdate = true`). It returns whether the
     key changed.
   - Tests:
     - after `sync`, a battery's model has a screen whose material is a `MeshBasicMaterial` with `toneMapped` false,
       like the hatch screens (no new kind of program), and a pole has none;
     - `drawPieceScreen(id, lines, 'a')` is true, again with `'a'` is false, and with `'b'` is true; `screenPaints`
       is 2;
     - taking the battery back and syncing frees its screen (its material's `dispose` was called: spy on it);
     - a lift's tower carries its screen.
5. **Session drawing.** Add `drawPieceScreens(dt)` after `drawBaseScreens` in `frame`:
   - On foot only, with a `ScreenPacer(T.screens.hz)` made once.
   - It draws when the pacer fires, or at once when `base.settingsRevision` changed since the last draw.
   - It builds one `StatusWorld`, a field made once:
     - `sun`: `this.sun`;
     - `holdIce`: `base.iceIn` plus `iceCount(lander.hold, commodities)`;
     - `nameOf`: `itemName(item, commodities)`;
     - `armDoing`: `this.arms?.storageDoing(unit) ?? 'idle'`;
     - `lift`: from `cageOf` and `stopsOf`.
   - For each module of a screen kind and each lift, it reads `screenPoint` (into a scratch Vec3) and, within
     `T.screens.near` of the player, calls
     `baseView.drawPieceScreen(id, st.world, key)`, with the key the lines' texts and warn marks joined.
   - Far screens are left as they were.
6. **The glow.** In `hud()` (every `hudEvery`), outside build mode and on foot:
   - `screenLooked(base, eye, dir, T.screens.reach, ground)` with the ground from `scene.dig.aim`;
   - fit the session's `aimGlow` to `screenBox` when one is found, else hide it;
   - keep the id in `this.screenAimed` for Task 6;
   - build mode's `stepAim` keeps the glow while build mode is open, and `closeBuild` hides it as today.
7. **Debug.** Add `session.debugScreens(): { id: number; kind: ScreenKind; lines: string[]; paints: number }[]`,
   which builds the status now, and `game.debugScreens` in `main.ts`.

**Commit:** `feat(base): status screens on machines, power pieces and lift towers`

### Task 6: The full screen (E)

**Files:**
- New `src/game/pieceScreen.ts` (pure state and DOM)
- `src/game/game.css`
- `src/game/loadingPort.ts` (`EState`, `whatE`, `screenHint`)
- `src/game/hud.ts` (`promptText`)
- `src/game/session.ts`
- `src/main.ts`
- Tests:
  - new `tests/game/pieceScreen.test.ts` (pure);
  - new `tests/game/pieceScreenDom.test.ts`, with `// @vitest-environment jsdom` as `hud.test.ts` has;
  - `tests/game/loadingPort.test.ts`;
  - `tests/game/hud.test.ts`.

**Consumes:**
- `SETTING_ROWS`, `Base.settingsOf` and `setSetting` (Task 1);
- `sendTo` and `LIFT_HERE_NOW` (Task 3);
- `pieceStatus` (Task 4);
- `screenLooked` and `this.screenAimed` (Task 5);
- `liftPanelState` (the stop marks).

**Produces:**

```ts
// src/game/pieceScreen.ts
export interface ControlChoice { value: SettingValue; label: string; on: boolean }
export interface ControlRow { key: string; label: string; choices: ControlChoice[] }
export interface PieceScreenState {
  id: number; kind: ScreenKind; title: string; status: ScreenLine[]; rows: ControlRow[];
  /** A lift's "Send the cage to" buttons, top first, with liftPanelState's marks; null for any other piece. */
  stops: LiftStopView[] | null;
  /** A storage unit's Contents button. */
  contents: boolean;
}
export function pieceScreenState(id: number, st: PieceStatus, s: Readonly<PieceSettings>,
  lift: { stops: readonly number[]; cage: { y: number; target: number | null } } | null): PieceScreenState;
/** Rebuilt only when this changes: the id, the rows' keys and labels, the stops' names, contents. */
export const pieceStructureKey: (s: PieceScreenState) => string;
export interface PieceScreenSource {
  view(): PieceScreenState | null;   // null closes it
  set(key: string, value: SettingValue): void;
  send(y: number): string | null;    // a refusal for the HUD, or null
  contents(): void;                  // a storage unit's column opens (the panel closes first)
}
export class PieceScreen {
  onClose: () => void; onRefused: (why: string) => void;
  constructor(parent: HTMLElement, source: PieceScreenSource);
  isOpen(): boolean; open(): void; close(): void; refresh(): void; dispose(): void;
  debugDom(): { open: boolean; title: string; status: string[]; rows: { label: string; choices: string[]; on: string }[]; stops: string[]; contents: boolean };
}
// src/game/loadingPort.ts
export interface EState { /* existing, with storageLooked replaced by: */ screenOpen: boolean; screenLooked: boolean }
export type EAction = 'closeScreen' | 'closeBuilder' | 'closePort' | 'hatch' | 'port' | 'screen' | 'board' | 'builder' | 'body' | null;
export const screenHint: (s: { aboard: boolean; open: boolean; screen: string | null }) => string | null;
// src/game/session.ts
interface HudState { /* storage: boolean replaced by */ screen: string | null } // "storage unit", "battery", "lift", ...
class GameSession {
  onScreen: (open: boolean) => void;
  pieceScreenSource(): PieceScreenSource;
  pieceClosed(): void;
  debugOpenScreen(id: number): boolean;
  debugSetting(id: number, key: string, value: SettingValue): boolean;
}
```

**Steps (test first for each):**
1. **The pure state** (`pieceScreen.test.ts`):
   - **Battery, default:** the rows are `[{ key: 'mode', label: 'Mode', choices: ['Charge & give' (on), 'Only charge', 'Only give'] }, { key: 'priority', label: 'Priority', choices: ['Normal' (on), 'High', 'Low'] }]`.
     - `stops` is null and `contents` is false.
     - `title` is `st.name` in capitals with no settings note.
     - `status` is `st.full`.
   - **Extractor** set to `stopAt: 0.5`: the 'Stop at' row has '50%' on.
   - **Storage:** `contents` is true, and the rows are 'Takes in' and 'Its arm'.
   - **Lift** with stops [−15, −7, 0], cage at −7:
     - the stops are 'Surface', '−7 m', '−15 m', with `here` on '−7 m';
     - the rows are only 'Waits at';
     - with target 0, 'Surface' is `going`.
   - `pieceStructureKey` is the same when only `on` or the status changes, and differs when the stops change.
2. **E's order** (`loadingPort.test.ts`; rename `storageLooked` to `screenLooked` in the existing cases and `'storage'`
   to `'screen'`):
   - `screenOpen` gives `'closeScreen'`, whatever else is true;
   - `screenLooked` gives `'screen'`, also with `canBoard` or `nearBuilder`;
   - a hatch in a room still wins;
   - `portLooked` with `screenLooked` gives `'port'`;
   - `portOpen` gives `'closePort'`.
   - `screenHint`:
     - `({ aboard: false, open: false, screen: 'battery' })` gives `'battery'`;
     - aboard, or with a screen open, it gives null.
3. **The prompt** (`hud.test.ts`):
   - `promptText({ ...S, screen: 'storage unit' })` is "E: storage unit";
   - `screen: 'battery'` gives "E: battery";
   - a hatch in a room still wins.
   - The other cases change `storage: false` to `screen: null`.
4. **The DOM** (`pieceScreenDom.test.ts`, with a fake source whose state the test changes):
   - opening shows it (`hidden` false): the title, the status lines in `.ps-line` (warn lines with `warn`), each row's
     label and buttons, and the chosen button with class `on`;
   - a click on 'Off' calls `set('on', false)` and then refreshes; the fake now says off, so 'Off' has `on` and 'On'
     not; the button elements are the same objects (not rebuilt);
   - Escape closes it and calls `onClose`; a `view()` of null closes it on `refresh`;
   - the storage's 'Contents' button calls `contents()` and closes;
   - a lift stop refused gives `onRefused('No power')` and stays open; accepted, it stays open, and the next refresh
     marks it `going`;
   - `debugDom()` reads all of this back.
5. **The panel.**
   - `PieceScreen` follows `BuilderScreen` and `LiftPanel`:
     - root `.piece-screen` with a `.bs-title`, a `.ps-status` of `.ps-line` rows, and a `.ps-rows`;
     - each row is a `.bs-label` and a `.bs-row` of `.bs-btn` buttons, the chosen one `bs-btn on`;
     - a lift's "Send the cage to" row, with `here` and `going` classes;
     - the Contents button;
     - the hint "E or Esc closes.".
   - Opening exits the pointer lock. Esc, or the pointer lock coming back, closes it.
   - Its structure is rebuilt only when `pieceStructureKey` changes; marks and status lines change in place.
   - CSS: `.piece-screen` as `.builder-screen` (with `[hidden] { display: none; }`), `.ps-status` and `.ps-line` as
     `.bs-net` and `.bs-line`, and `.ps-rows` a column with 6 px gaps.
6. **Session.**
   - Add `pieceOpen: number | null` and `onScreen`. Reset it, and call `onScreen(false)` when open, where
     `builderOpen` is reset: the start (~565), `stop()` (~706), `die()` (~2696) and boarding.
   - `pieceScreenSource()` is made once. Its `view()` gives null (closing it) when the piece is gone, you are aboard,
     or the screen's point is farther than `T.screens.near`. Otherwise it gives `pieceScreenState(id,
     pieceStatus(...), base.settingsOf(id), lift ? { stops, cage } : null)`.
     - `set` calls `base.setSetting` and sets `dirty`.
     - `send` uses `sendTo` with `stopsOf`, `cageOf`, `liftPowered` and `liftNoPower`. It returns null for
       `LIFT_HERE_NOW` and shows it as a plain message.
     - `contents` closes the piece screen, sets `storageOpen = id` and calls `onPanel('storage')`.
   - In `board()`, look once: `const screen = this.screenLookedNow(dir)` (`screenLooked` with
     `T.screens.reach` and the ground).
     - `liftE` runs only when no piece screen is open either. It takes `screen` and returns false before calling the
       cage when `screen === l.id`, so looking at the tower screen from the top stop opens the screen. The cage panel
       still comes first.
     - `whatE` gets `screenOpen: this.pieceOpen !== null` and `screenLooked: screen !== null`.
     - `'closeScreen'` closes it; `'screen'` sets `pieceOpen = screen` and calls `onScreen(true)`.
   - `storageLooked` goes; `stepPort` still closes the column.
   - `moveAimed` closes the piece screen of the piece it picks up.
   - `hud()` sets `screen: screenHint({ aboard, open: portOpen || storageOpen !== null || pieceOpen !== null, screen:
     this.screenAimed === null ? null : <its BUILD_NAMES name in lower case> })`.
   - Debug: `debugOpenScreen(id)` opens it for a screen piece (false otherwise), and `debugSetting(id, key, value)`
     calls `setSetting`.
7. **main.ts.**
   - Make `const pieceScreen = new PieceScreen(hudRoot, session.pieceScreenSource())`, with
     `pieceScreen.onClose = () => session.pieceClosed()`,
     `session.onScreen = (open) => (open ? pieceScreen.open() : pieceScreen.close())`, and
     `pieceScreen.onRefused = (why) => hud.message(why, true)`.
   - Close it with the others in `play` and `onRunOver`, and refresh it in `onHud`.
   - Add `debugPieceScreen: () => pieceScreen.debugDom()`, `debugOpenScreen` and `debugSetting` to `window.game`.

**Commit:** `feat(base): E opens a piece's full screen with its controls`

### Task 7 (controller): README, real-GPU checks on 5 worlds, push

- Run the final review against the spec, then the full suite and `npx tsc --noEmit`.
- Update the README:
  - the screens;
  - E's order;
  - each piece's controls;
  - the storage unit's Contents button.
- Run the real-GPU check (ANGLE D3D11) on 5 worlds. On each:
  - Walk up to a battery, an extractor, a generator, a storage unit and a solar array. Check each screen's place
    (beside the storage light, on the solar stand under the panel), its text, and that it updates. Walk past 12 m and
    check it stops redrawing (`debugScreens` paints).
  - Point at each and see the glow and the prompt. Press E, then check that the mouse is freed, the controls click
    and the world screen follows, and that E and Esc close it.
  - Switch the solar array off and see the lamps go dark. Set a battery to only charge.
  - Set a storage unit to ore only and drop a block by it. Press Contents and move a block in by hand.
  - Set a lift to wait at the surface, ride it down, step out, and see it come back after 20 s. From the top stop,
    look at the tower screen, press E and send the cage down. At a lower stop, check E on the shaft still calls it.
  - Save, reload, and check the settings stayed. Move a storage unit (M) and check its settings moved. Take one back
    and rebuild it to check it is default.
  - Check no shader compile stall on the first screen in view (the frame times).
- Push to origin main.

---

## Self-review against the spec

- Which pieces, and where (battery away from its mast, extractor and generator sides, storage beside its light, solar
  on a stand in its footprint, lift on its tower just above the ring of beams): Task 5 mounts. Belts, poles, lamps
  and hatches get none (`screenKind` null, Task 1). Hatch screens and the builder's E are untouched.
- The screen and stand are part of the model, so they are built, moved and taken back with it: Task 5 (in `body` /
  the tower).
- The world screen: name and up to 3 lines (Task 4 `world`); green on dark, unlit canvas material, no new program, no
  lights (Task 5); at most `screens.hz`, within `screens.near`, only on a text change, far screens kept (Task 5); the
  glow when pointed at (Task 5).
- The full screen: within `screens.reach` (Task 5 `screenLooked`, Task 6); builder screen style, mouse freed, E or
  Esc closes (Task 6); status then button rows, chosen lit, a click applies at once, and the world screen follows at
  once (Task 6 `set` plus Task 5's redraw on `settingsRevision`).
- E's order: open screen closes first (`whatE`); cage panel; a call at a stop unless the tower screen is looked at
  (`liftE` with `screen`); the tower screen opens the lift's screen; storage opens its screen and Contents opens the
  column; builder, port, hatches and boarding keep E (Task 6).
- Battery mode and priority, solar on/off, machine on/off, priority, stop at and keep at (Task 2). Storage takes in
  for the arm and belts, not hands; the arm resting (Task 3). Lift sending, refused without power with the reason
  (Task 3 `sendTo`, Task 6); waits at the surface after `lift.homeAfter` (Task 3).
- Each status (Task 4).
- Saves: defaults not written, old saves default; moving keeps settings, and taking back forgets them (Task 1).
- Rulings: priorities rank batteries among batteries and machines among machines, while lamps and lifts are served
  as today (Task 2); defaults keep today's behaviour (Task 2's default-order tests, and the existing suite
  unchanged).
