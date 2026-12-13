# Equipment: implementation plan

**Goal:** a jointed astronaut drawn from what it wears, nine body slots (suit, helmet, breathing pack, jetpack,
backpack, boots, two hands and a belt of four) holding items of tiers 1 to 3 whose stats drive movement, air, load and
the laser, a Tab screen with front and back figures and picture storage, first-person arms and a helmet lamp, and dead
crew brought home on the mule.

**Architecture:** pure modules (no Three.js) hold every rule: `src/data/items.ts` (what each item is),
`src/game/equipment.ts` (slots, fits, outside locks, moves, belt keys, hand swap, pack swap, stats, load),
`src/game/figurePose.ts` (joint angles for every pose), `src/game/equipView.ts` (what the screen shows) and
`src/game/survey.ts` (the visor display); they are unit tested. Drawing lives apart: `itemModels.ts` (one shared
material set per renderer), `figure.ts`, `itemIcons.ts` (an offscreen stage that renders every picture once at start
and later draws the screen's figures), `equipmentScreen.ts` (DOM), `fpArms.ts` and `helmetLamp.ts`. The session gains
an `astronaut.ts` helper and a `kitPlay.ts` helper so it does not grow much; the player record moves to version 3.

**Tech stack:** TypeScript, Three.js 0.171, Vite, Vitest.

**Spec:** [docs/design/equipment.md](../design/equipment.md) (binding). Also read [gear.md](../design/gear.md),
[on-foot.md](../design/on-foot.md) and [cockpit.md](../design/cockpit.md). The approved look (layout C, the three
suits, every item) is the mockup `equipment-screen-layouts.html` on the Desktop; Tasks 4 and 6 port it.

## Global Constraints

- No mention of AI, assistants or tools anywhere: not in commits, code, comments or docs; no `Co-Authored-By` or
  "Generated with" lines; no tool-named folders.
- Stage files by name (`git add <file> <file>`); never `git add -A` or `git add .`.
- Commit messages in the repo's style: `feat(game): ...`, `fix(game): ...`, `docs: ...`.
- All numbers in `src/data/tuning.ts` (under `equip` and `figure`) or `src/data/items.ts`; key bindings in
  `src/data/keys.ts`. Model shapes and colours, and the screen's layout offsets, stay in their own files as the
  lander's, the mule's and the cockpit's do.
- Logic files are free of Three.js and unit tested; Three.js files keep logic out and get smoke tests that build them
  in node (geometry only, no rendering).
- Unknown solidity (NaN: not loaded) counts as solid everywhere.
- Items are shown as pictures rendered from their models; names only in tooltips (`title`), on the HUD, the
  equipment screen and the cockpit's Equip screen.
- `npm test` (main, then perf) and `npx tsc --noEmit` pass after every task; `npm run build` after tasks touching the
  page. The viewer (`viewer.html`) is unchanged.
- Real-GPU browser checks only in Chrome started with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` (never
  swiftshader: it hid a 20 s shader stall before). Frames hold 60 with vsync on.
- No new permanent per-frame cost and no per-frame allocation in hot paths. The helmet lamp is one `SpotLight` kept in
  the scene for the whole visit, its intensity 0 when off; lights are never added or removed during play (that
  rebuilds every shader). The cockpit's cabin lamp stays a `PointLight` in the scene for good, as now.
- Every figure, item and arm material is a flat-shaded `MeshStandardMaterial` from one `ModelMaterials` set and is
  added under the one key `'figure'`, so a newly worn item never compiles a new shader program. Shared materials are
  never disposed by removing one figure: the scene gets `detachObject` (out of the scene, nothing freed) and the owner
  frees the geometry alone.

## Tuning (Task 1 adds `equip`; Task 4 adds `figure` but for `fpElbow` and `fpHand`, which Task 7 adds)

```ts
  // Equipment: worn and carried items, the figure and the screens (equipment design).
  equip: {
    bare: { stepUp: 0.45, speed: 0.9 }, // no boots worn: m climbed without jumping; factor on walk and run
    start: { charges: 5, lockerPacks: 2, lockerCharges: 10 }, // charges on each crew member's belt; spare packs and charges in the locker
    bodyKg: 80,              // a crew member's body, kit aside
    bodyAim: 0.8,            // m from the line of sight within which F aims at a body
    figureTurn: 0.01,        // radians the screen's figures turn per pixel dragged
    iconPx: 128,             // side of an item picture
    figurePx: [310, 590],    // a figure's picture on the equipment screen
    lamp: { color: 0xfff2dd, intensity: 60, angle: 0.42, penumbra: 0.5, decay: 1.2 }, // the helmet lamp (tune by eye); its reach is the helmet's lampRange
    surveyEvery: 0.25,       // s between visor display updates
  },
  // The astronaut's poses (equipment design, 6).
  figure: {
    stride: 1.5,             // m walked per full leg cycle at walking speed (longer when running)
    runStride: 2.4,          // m per cycle at running speed
    legSwing: 0.5,           // radians of thigh swing walking
    runLegSwing: 0.9,        // radians running
    knee: 1.0,               // radians of knee bend at the back of a step, at a full swing
    armSwing: 0.45,          // radians of arm swing at a full leg swing
    breathe: 0.015,          // m the chest rises and falls standing
    breathePeriod: 3.2,      // s per breath
    jumpTuck: 0.5,           // radians the knees bend in a jump
    jetLegs: 0.2,            // radians the legs hang back under the jetpack
    flame: 0.35,             // m, length of a jet flame
    runLean: 0.12,           // radians the torso leans forward at a run
    fireArm: 1.3,            // radians the right arm is raised firing, so the held laser points level (plus the view's pitch)
    holdUpper: 0.45,         // radians the upper arm comes forward holding an item
    holdFore: 0.85,          // radians the forearm bends holding an item
    restArm: 0.14,           // radians an arm hangs out from the side
    restFore: 0.15,          // radians an empty forearm bends
    deadArms: 0.6,           // radians a body's arms lie out from its sides
    lieLift: 0.3,            // m a lying figure is raised so its back rests on the ground (tune by eye)
    fpSway: 0.012,           // m the first-person arms sway at a full stride
    fpBob: 0.008,            // m they bob
    fpElbow: [0.3, -0.42, -0.28], // m in camera space (right, up, back): the right elbow; the left mirrors it (Task 7)
    fpHand: [0.24, -0.24, -0.55], // m: the right hand (Task 7)
  },
```

---

### Task 1: Items and the Equipment rules

Spec sections 1 to 4 (rules only). Pure; the session is not touched beyond what keeps the build green.

**Files:** create `src/data/items.ts`, `src/game/equipment.ts`; modify `src/data/tuning.ts` (add `equip` as above),
`src/game/mass.ts`, `src/game/cargo.ts`, `src/game/pickup.ts`, `src/game/save.ts` (one line); tests
`tests/data/items.test.ts`, `tests/game/equipment.test.ts`, additions to `tests/game/cargo.test.ts` and
`tests/game/mass.test.ts`.

**Interfaces**

Consumes: `Cargo` (`src/game/cargo.ts`), `ItemKind` and `itemKg` (`src/game/mass.ts`), `TUNING.equip`.

Produces:
```ts
// src/data/items.ts
export type SlotKind = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots' | 'hand';
export type ItemId = 'suit1' | 'suit2' | 'suit3' | 'helmet1' | 'helmet2' | 'helmet3' | 'breath1' | 'breath2' | 'breath3'
  | 'jet1' | 'jet2' | 'jet3' | 'backpack1' | 'backpack2' | 'backpack3' | 'boots1' | 'boots2' | 'boots3'
  | 'laser1' | 'laser2' | 'laser3' | 'pack' | 'charge';
export interface ItemStats { loadN?: number; lampRange?: number; survey?: number; airSeconds?: number; jetSeconds?: number;
  jetLift?: number; backpackKg?: number; stepUp?: number; speed?: number; toolTier?: number }
export interface ItemDef { id: ItemId; slot: SlotKind; tier: 1 | 2 | 3; name: string; kg: number; stats: Readonly<ItemStats> }
export const ITEMS: Readonly<Record<ItemId, ItemDef>>;
export const ITEM_IDS: readonly ItemId[];
export function isItemId(v: unknown): v is ItemId;
// src/game/mass.ts (a new member; the old 'gear' member goes in Task 3)
export type ItemKind = ... | { kind: 'item'; id: ItemId; pack?: number | null };
// src/game/cargo.ts
export function sameItem(a: ItemKind, b: ItemKind): boolean;
Cargo.prototype.takeAt(i: number, n?: number): number;            // removes up to n of stack i; returns their kg
// src/game/equipment.ts
export type WornSlot = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots';
export type HandSlot = 'right' | 'left' | 'belt1' | 'belt2' | 'belt3' | 'belt4';
export type SlotId = WornSlot | HandSlot;
export const WORN_SLOTS: readonly WornSlot[]; export const BELT: readonly HandSlot[];
export const HAND_SLOTS: readonly HandSlot[]; export const SLOT_IDS: readonly SlotId[];
export const ABOARD_ONLY: ReadonlySet<SlotId>;
export interface Item { id: ItemId; pack?: number | null; count?: number; contents?: Cargo }
export interface Stats { loadN: number; lampRange: number; survey: number; airSeconds: number; jetSeconds: number;
  jetLift: number; backpackKg: number; stepUp: number; speed: number; toolTier: number }
export type Look = Readonly<Partial<Record<SlotId, ItemId>>>;
export type Spot = { kind: 'slot'; kit: Equipment; slot: SlotId } | { kind: 'store'; cargo: Cargo; stack: number; handsOnly: boolean };
export interface MoveCtx { me: Equipment; aboard: boolean; suitLimitKg: number }
export type MoveResult = { ok: true } | { ok: false; why: string };
export function slotKind(s: SlotId): SlotKind;
export function isLaser(id: ItemId | undefined): boolean;
export function fits(it: Item | null | undefined, s: SlotId, aboard: boolean): boolean;
export function toKind(it: Item): ItemKind;
export function itemMass(it: Item): number;                      // own kg + a laser's pack + charges × count + contents
export function backpackFullText(kg: number, limitKg: number): string; // "Backpack full (58 of 60 kg)"
export function peek(c: Cargo, i: number): Item | null;            // one unit, or a whole stack of charges
export function put(c: Cargo, it: Item): boolean;
export function packIdsIn(c: Cargo): number[];
export function everyTier(c: Cargo): Cargo;                        // one of every item but packs and charges
export function startLocker(newPack: () => number): Cargo;
export function move(from: Spot, to: Spot, ctx: MoveCtx): MoveResult;
export function statsOf(look: Look): Stats;
export class Equipment {
  readonly slots: Record<SlotId, Item | null>;
  static dressed(): Equipment;                                     // tier 1 of every worn slot, empty hands
  static start(newPack: () => number): Equipment;                  // dressed + laser 1 with a pack, charges, a spare pack
  backpack(): Cargo | null; stats(): Stats; look(): Look;
  carriedKg(): number; kitKg(): number; backpackFree(): number;
  swapHands(): void; beltKey(i: number): void;
  packIds(): number[];
  fullestPack(charge: (id: number) => number): { slot: HandSlot | null; stack: number; id: number } | null;
  canSwapPack(charge: (id: number) => number): boolean;
  swapPack(charge: (id: number) => number): number | null;
  useCharge(): boolean;
  toJSON(): { v: 1; slots: Partial<Record<SlotId, unknown>> }; static fromJSON(j: unknown): Equipment;
}
```

- [ ] **Step 1: Write the failing tests**

`tests/data/items.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_IDS, isItemId } from '../../src/data/items';

describe('items', () => {
  it('has three tiers of every worn kind and of the laser; packs and charges are hand items', () => {
    for (const k of ['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'] as const) {
      expect(ITEM_IDS.filter((id) => ITEMS[id].slot === k).map((id) => ITEMS[id].tier)).toEqual([1, 2, 3]);
    }
    expect((['laser1', 'laser2', 'laser3', 'pack', 'charge'] as const).every((id) => ITEMS[id].slot === 'hand')).toBe(true);
  });

  it('carries the spec table', () => {
    expect([ITEMS.suit1.stats.loadN, ITEMS.suit2.stats.loadN, ITEMS.suit3.stats.loadN]).toEqual([300, 400, 550]);
    expect([ITEMS.helmet1.stats.lampRange, ITEMS.helmet2.stats.lampRange, ITEMS.helmet3.stats.lampRange]).toEqual([0, 15, 30]);
    expect(ITEMS.helmet3.stats.survey).toBe(3);
    expect([ITEMS.breath1.stats.airSeconds, ITEMS.breath2.stats.airSeconds, ITEMS.breath3.stats.airSeconds]).toEqual([600, 1200, 2400]);
    expect([ITEMS.jet1.stats.jetSeconds, ITEMS.jet2.stats.jetSeconds, ITEMS.jet3.stats.jetSeconds]).toEqual([3, 5, 8]);
    expect([ITEMS.jet1.stats.jetLift, ITEMS.jet2.stats.jetLift, ITEMS.jet3.stats.jetLift]).toEqual([5, 6, 8]);
    expect([ITEMS.backpack1.stats.backpackKg, ITEMS.backpack2.stats.backpackKg, ITEMS.backpack3.stats.backpackKg]).toEqual([60, 120, 200]);
    expect([ITEMS.boots1.stats.stepUp, ITEMS.boots2.stats.stepUp, ITEMS.boots3.stats.stepUp]).toEqual([0.55, 0.7, 0.85]);
    expect([ITEMS.boots1.stats.speed, ITEMS.boots2.stats.speed, ITEMS.boots3.stats.speed]).toEqual([1, 1.1, 1.2]);
    expect([ITEMS.laser1.stats.toolTier, ITEMS.laser2.stats.toolTier, ITEMS.laser3.stats.toolTier]).toEqual([1, 2, 3]);
  });

  it('carries the spec masses', () => {
    expect([ITEMS.helmet1.kg, ITEMS.helmet2.kg, ITEMS.helmet3.kg]).toEqual([3, 4, 5]);
    expect([ITEMS.breath1.kg, ITEMS.breath2.kg, ITEMS.breath3.kg]).toEqual([12, 16, 22]);
    expect([ITEMS.jet1.kg, ITEMS.jet2.kg, ITEMS.jet3.kg]).toEqual([15, 20, 26]);
    expect([ITEMS.backpack1.kg, ITEMS.backpack2.kg, ITEMS.backpack3.kg]).toEqual([3, 4, 6]);
    expect([ITEMS.boots1.kg, ITEMS.boots2.kg, ITEMS.boots3.kg]).toEqual([3, 4, 5]);
    expect([ITEMS.laser1.kg, ITEMS.pack.kg, ITEMS.charge.kg]).toEqual([9, 4, 2.5]);
  });

  it('knows its ids', () => {
    expect(isItemId('jet2')).toBe(true);
    expect(isItemId('jet4')).toBe(false);
    expect(isItemId('toString')).toBe(false);
    expect(isItemId(3)).toBe(false);
  });
});
```

`tests/game/equipment.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ITEMS, ITEM_IDS } from '../../src/data/items';
import { GRANITE } from '../../src/geology/materials';
import { Cargo } from '../../src/game/cargo';
import {
  ABOARD_ONLY, BELT, Equipment, HAND_SLOTS, SLOT_IDS, everyTier, fits, itemMass, move, packIdsIn, peek, put, startLocker,
  type MoveCtx, type SlotId, type Spot,
} from '../../src/game/equipment';

/** Battery packs with ids from 1, full, and their charge by id. */
const packs = () => {
  const charge = new Map<number, number>();
  return {
    charge,
    newPack: () => {
      const id = charge.size + 1;
      charge.set(id, 1);
      return id;
    },
    of: (id: number) => charge.get(id) ?? 0,
  };
};
const slot = (kit: Equipment, s: SlotId): Spot => ({ kind: 'slot', kit, slot: s });
const store = (cargo: Cargo, stack = -1, handsOnly = false): Spot => ({ kind: 'store', cargo, stack, handsOnly });
const ctx = (me: Equipment, aboard: boolean, suitLimitKg = 1000): MoveCtx => ({ me, aboard, suitLimitKg });
const stackOf = (c: Cargo, id: string) => c.stacks.findIndex((s) => s.item.kind === 'item' && s.item.id === id);

describe('equipment', () => {
  it('fits each item to its own kind of slot, hand items to the hands and the belt', () => {
    for (const s of SLOT_IDS) {
      for (const id of ITEM_IDS) {
        const kind = ITEMS[id].slot;
        const want = kind === 'hand' ? (HAND_SLOTS as readonly string[]).includes(s) : kind === s;
        expect(fits({ id }, s, true)).toBe(want);
      }
    }
    expect(fits(null, 'right', true)).toBe(false);
  });

  it('locks the suit, helmet, breathing pack, jetpack and boots outside, not the hands, belt or backpack', () => {
    expect([...ABOARD_ONLY].sort()).toEqual(['boots', 'breath', 'helmet', 'jet', 'suit']);
    expect(fits({ id: 'suit2' }, 'suit', false)).toBe(false);
    expect(fits({ id: 'backpack2' }, 'backpack', false)).toBe(true);
    expect(fits({ id: 'laser2', pack: null }, 'belt3', false)).toBe(true);
    const p = packs(), me = Equipment.start(p.newPack), locker = startLocker(p.newPack);
    expect(move(store(locker, stackOf(locker, 'suit3')), slot(me, 'suit'), ctx(me, false)))
      .toEqual({ ok: false, why: 'That changes only aboard' });
    expect(move(slot(me, 'helmet'), store(locker), ctx(me, false)).ok).toBe(false);
    expect(me.slots.suit?.id).toBe('suit1');
  });

  it('starts dressed in tier 1 with a laser, charges and a spare pack; the locker holds every tier', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    expect((['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'] as const).map((s) => me.slots[s]?.id))
      .toEqual(['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1']);
    expect(me.slots.right).toEqual({ id: 'laser1', pack: 1 });
    expect(me.slots.belt1).toEqual({ id: 'charge', count: T.equip.start.charges });
    expect(me.slots.belt2).toEqual({ id: 'pack', pack: 2 });
    const locker = startLocker(p.newPack);
    for (const id of ITEM_IDS) expect(stackOf(locker, id)).toBeGreaterThanOrEqual(0);
    expect(packIdsIn(locker)).toEqual([3, 4]);
    expect(locker.stacks[stackOf(locker, 'charge')].count).toBe(T.equip.start.lockerCharges);
    expect(everyTier(new Cargo(Infinity)).stacks).toHaveLength(ITEM_IDS.length - 2);
  });

  it('takes its stats from the worn tiers', () => {
    const me = Equipment.dressed();
    expect(me.stats()).toMatchObject({ loadN: 300, lampRange: 0, survey: 0, airSeconds: 600, jetSeconds: 3, jetLift: 5,
      backpackKg: 60, stepUp: 0.55, speed: 1, toolTier: 0 });
    me.slots.suit = { id: 'suit3' };
    me.slots.helmet = { id: 'helmet3' };
    me.slots.breath = { id: 'breath2' };
    me.slots.jet = { id: 'jet3' };
    me.slots.backpack = { id: 'backpack2', contents: new Cargo(Infinity) };
    me.slots.boots = { id: 'boots2' };
    me.slots.right = { id: 'laser3', pack: null };
    expect(me.stats()).toMatchObject({ loadN: 550, lampRange: 30, survey: 3, airSeconds: 1200, jetSeconds: 8, jetLift: 8,
      backpackKg: 120, stepUp: 0.7, speed: 1.1, toolTier: 3 });
    me.slots.boots = null;
    me.slots.jet = null;
    me.slots.backpack = null;
    expect(me.stats()).toMatchObject({ stepUp: T.equip.bare.stepUp, speed: T.equip.bare.speed, jetSeconds: 0, backpackKg: 0 });
    expect(me.backpack()).toBeNull();
    expect(me.backpackFree()).toBe(0);
  });

  it('counts only the hands, the belt and the backpack contents as load', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    // Laser 9 and its pack 4, five charges 12.5, a spare pack 4.
    expect(me.carriedKg()).toBeCloseTo(29.5, 9);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 27);
    expect(me.carriedKg()).toBeCloseTo(56.5, 9);
    me.slots.suit = { id: 'suit3' };
    me.slots.jet = { id: 'jet3' };
    expect(me.carriedKg()).toBeCloseTo(56.5, 9);
    const worn = ITEMS.suit3.kg + ITEMS.helmet1.kg + ITEMS.breath1.kg + ITEMS.jet3.kg + ITEMS.backpack1.kg + ITEMS.boots1.kg;
    expect(me.kitKg()).toBeCloseTo(56.5 + worn, 9);
    expect(itemMass({ id: 'charge', count: 4 })).toBe(10);
    expect(itemMass({ id: 'laser2', pack: null })).toBe(9);
  });

  it('keeps the backpack to its own limit, even under the suit limit', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 58);
    expect(move(slot(me, 'belt2'), store(me.backpack()!, -1, true), ctx(me, false, 10000)))
      .toEqual({ ok: false, why: 'Backpack full (58 of 60 kg)' });
    expect(me.slots.belt2?.id).toBe('pack');
    expect(me.backpack()!.kg()).toBe(58);
    expect(me.backpackFree()).toBe(2);
  });

  it('refuses a move that takes the load past the suit limit, but not one that lowers it', () => {
    const p = packs(), me = Equipment.start(p.newPack), body = Equipment.start(p.newPack);
    expect(move(slot(body, 'right'), slot(me, 'left'), ctx(me, false, 35))).toEqual({ ok: false, why: 'Suit at its limit' });
    expect(body.slots.right?.id).toBe('laser1');
    expect(me.slots.left).toBeNull();
    // Already over: handing the charges to the body lowers the load, so it is allowed.
    expect(move(slot(me, 'belt1'), slot(body, 'left'), ctx(me, false, 10)).ok).toBe(true);
  });

  it('swaps: what was on the slot goes back where the new item came from', () => {
    const p = packs(), me = Equipment.start(p.newPack), locker = startLocker(p.newPack);
    expect(move(store(locker, stackOf(locker, 'suit2')), slot(me, 'suit'), ctx(me, true)).ok).toBe(true);
    expect(me.slots.suit?.id).toBe('suit2');
    expect(locker.stacks[stackOf(locker, 'suit1')].count).toBe(2); // the worn one back, beside the locker's own
    expect(stackOf(locker, 'suit2')).toBe(-1);
    expect(move(slot(me, 'belt1'), slot(me, 'right'), ctx(me, false)).ok).toBe(true);
    expect(me.slots.right?.id).toBe('charge');
    expect(me.slots.belt1?.id).toBe('laser1');
    // Taking an item off into a store; a stack of charges moves whole.
    expect(move(slot(me, 'right'), store(locker), ctx(me, true)).ok).toBe(true);
    expect(me.slots.right).toBeNull();
    const all = T.equip.start.lockerCharges + T.equip.start.charges;
    expect(locker.stacks[stackOf(locker, 'charge')].count).toBe(all);
    expect(move(store(locker, stackOf(locker, 'charge')), slot(me, 'belt4'), ctx(me, true)).ok).toBe(true);
    expect(me.slots.belt4?.count).toBe(all);
  });

  it('keeps body items out of the backpack and the mule, and full backpacks out of storage', () => {
    const p = packs(), me = Equipment.start(p.newPack), locker = startLocker(p.newPack), mule = new Cargo(10000);
    expect(move(slot(me, 'backpack'), store(mule, -1, true), ctx(me, true)))
      .toEqual({ ok: false, why: 'Backpack goes only in the locker' });
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 10);
    expect(move(slot(me, 'backpack'), store(locker), ctx(me, true))).toEqual({ ok: false, why: 'Empty the backpack first' });
    expect(move(slot(me, 'right'), store(mule, -1, true), ctx(me, false)).ok).toBe(true);
    expect(peek(mule, 0)).toEqual({ id: 'laser1', pack: 1 });
  });

  it('moves the contents into a backpack taken from storage, if they fit', () => {
    const p = packs(), me = Equipment.start(p.newPack), locker = startLocker(p.newPack);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 50);
    expect(move(store(locker, stackOf(locker, 'backpack3')), slot(me, 'backpack'), ctx(me, false)).ok).toBe(true);
    expect(me.slots.backpack?.id).toBe('backpack3');
    expect(me.backpack()!.kg()).toBe(50);
    expect(locker.stacks[stackOf(locker, 'backpack1')].count).toBe(2);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 30);
    expect(move(store(locker, stackOf(locker, 'backpack1')), slot(me, 'backpack'), ctx(me, false)))
      .toEqual({ ok: false, why: 'Backpack full (80 of 60 kg)' });
    expect(me.slots.backpack?.id).toBe('backpack3');
  });

  it('trades whole backpacks with a body, each keeping its contents', () => {
    const p = packs(), me = Equipment.start(p.newPack), body = Equipment.start(p.newPack);
    body.slots.backpack = { id: 'backpack2', contents: new Cargo(Infinity) };
    body.backpack()!.add({ kind: 'block', material: GRANITE }, 40);
    expect(move(slot(body, 'backpack'), slot(me, 'backpack'), ctx(me, false)).ok).toBe(true);
    expect(me.slots.backpack?.id).toBe('backpack2');
    expect(me.backpack()!.kg()).toBe(40);
    expect(body.slots.backpack?.id).toBe('backpack1');
    expect(body.backpack()!.kg()).toBe(0);
  });

  it('refuses a full mule and leaves everything as it was', () => {
    const p = packs(), me = Equipment.start(p.newPack), mule = new Cargo(5);
    expect(move(slot(me, 'right'), store(mule, -1, true), ctx(me, false))).toEqual({ ok: false, why: 'No room there' });
    expect(me.slots.right).toEqual({ id: 'laser1', pack: 1 });
    expect(mule.empty()).toBe(true);
  });

  it('swaps the hands with Q and a belt slot with the right hand with keys 1 to 4', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    me.swapHands();
    expect(me.slots.right).toBeNull();
    expect(me.slots.left?.id).toBe('laser1');
    me.swapHands();
    me.beltKey(0);
    expect(me.slots.right?.id).toBe('charge');
    expect(me.slots.belt1?.id).toBe('laser1');
    me.beltKey(0);
    expect(me.slots.right?.id).toBe('laser1');
    me.beltKey(3); // an empty belt slot empties the right hand
    expect(me.slots.right).toBeNull();
    expect(me.slots.belt4?.id).toBe('laser1');
    me.beltKey(9);
    expect(BELT.map((s) => me.slots[s]?.id ?? null)).toEqual(['charge', 'pack', null, 'laser1']);
  });

  it('R finds the fullest pack in the hands, the belt or the backpack and loads it into the laser', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    const a = p.newPack(), b = p.newPack();
    me.slots.left = { id: 'pack', pack: a };
    put(me.backpack()!, { id: 'pack', pack: b });
    p.charge.set(1, 0.1); // loaded
    p.charge.set(2, 0.5); // belt 2
    p.charge.set(a, 0.3);
    p.charge.set(b, 0.9);
    expect(me.fullestPack(p.of)).toEqual({ slot: null, stack: 0, id: b });
    expect(me.swapPack(p.of)).toBe(b);
    expect(me.slots.right).toEqual({ id: 'laser1', pack: b });
    expect(packIdsIn(me.backpack()!)).toEqual([1]);
    expect(me.swapPack(p.of)).toBeNull(); // nothing holds more than 0.9
    p.charge.set(a, 1);
    expect(me.canSwapPack(p.of)).toBe(true);
    expect(me.swapPack(p.of)).toBe(a);
    expect(me.slots.left).toEqual({ id: 'pack', pack: b });
    expect(me.packIds().sort()).toEqual([1, 2, a, b].sort());
    me.slots.right = null;
    expect(me.canSwapPack(p.of)).toBe(false);
  });

  it('spends charges from the right hand, emptying it with the last', () => {
    const me = Equipment.dressed();
    me.slots.right = { id: 'charge', count: 2 };
    expect(me.useCharge()).toBe(true);
    expect(me.slots.right).toEqual({ id: 'charge', count: 1 });
    expect(me.useCharge()).toBe(true);
    expect(me.slots.right).toBeNull();
    expect(me.useCharge()).toBe(false);
  });

  it('round-trips through JSON and refuses corrupt input', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 27);
    put(me.backpack()!, { id: 'laser2', pack: null });
    const back = Equipment.fromJSON(JSON.parse(JSON.stringify(me.toJSON())));
    expect(JSON.stringify(back.toJSON())).toBe(JSON.stringify(me.toJSON()));
    expect(back.carriedKg()).toBeCloseTo(me.carriedKg(), 9);
    const bad = 'Equipment is corrupt';
    expect(() => Equipment.fromJSON({ ...me.toJSON(), v: 2 })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { hat: { id: 'helmet1' } } })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { suit: { id: 'helmet1' } } })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { right: { id: 'charge', count: 0 } } })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { right: { id: 'pack' } } })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { right: { id: 'laser9' } } })).toThrow(bad);
  });
});
```

Add to `tests/game/cargo.test.ts`:
```ts
describe('cargo items', () => {
  it('merges equal items, keeps packs apart by id, and takes from a stack', () => {
    const c = new Cargo(Infinity);
    c.add({ kind: 'item', id: 'charge' }, 2.5);
    c.add({ kind: 'item', id: 'charge' }, 2.5);
    c.add({ kind: 'item', id: 'pack', pack: 1 }, 4);
    c.add({ kind: 'item', id: 'pack', pack: 2 }, 4);
    expect(c.stacks.map((s) => s.count)).toEqual([2, 1, 1]);
    expect(c.takeAt(0, 5)).toBe(5);
    expect(c.stacks).toHaveLength(2);
    expect(c.takeAt(7)).toBe(0);
    expect(Cargo.fromJSON(JSON.parse(JSON.stringify(c.toJSON()))).stacks).toEqual(c.stacks);
    const odd = { v: 1, limitKg: null, stacks: [{ item: { kind: 'item', id: 'hat' }, count: 1, kg: 1, keep: false }] };
    expect(() => Cargo.fromJSON(odd)).toThrow();
  });
});
```

Add inside the `describe` of `tests/game/mass.test.ts`:
```ts
  it('weighs equipment items, a laser with its loaded pack', () => {
    expect(itemKg({ kind: 'item', id: 'jet2' })).toBe(20);
    expect(itemKg({ kind: 'item', id: 'laser3', pack: null })).toBe(9);
    expect(itemKg({ kind: 'item', id: 'laser3', pack: 4 })).toBe(13);
    expect(itemKg({ kind: 'item', id: 'pack', pack: 4 })).toBe(4);
  });
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/data/items.test.ts tests/game/equipment.test.ts tests/game/cargo.test.ts tests/game/mass.test.ts`
Expected: FAIL (modules and members missing).

- [ ] **Step 3: Add the `equip` tuning** from the Tuning section, after `gear`.

- [ ] **Step 4: Write `src/data/items.ts`**

```ts
/** Every equipment item (equipment design, 2): its slot kind, tier, name, mass and what it gives. */
export type SlotKind = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots' | 'hand';
export type ItemId =
  | 'suit1' | 'suit2' | 'suit3' | 'helmet1' | 'helmet2' | 'helmet3' | 'breath1' | 'breath2' | 'breath3'
  | 'jet1' | 'jet2' | 'jet3' | 'backpack1' | 'backpack2' | 'backpack3' | 'boots1' | 'boots2' | 'boots3'
  | 'laser1' | 'laser2' | 'laser3' | 'pack' | 'charge';

export interface ItemStats {
  /** Suit: N borne beyond itself; the carry limit is loadN / gravity. */
  loadN?: number;
  /** Helmet: m the lamp reaches, 0 for none; m behind the aimed block the visor display reads, 0 for none. */
  lampRange?: number;
  survey?: number;
  /** Breathing pack: s of air when full. */
  airSeconds?: number;
  /** Jetpack: s of thrust when full, and m/s² of lift above gravity. */
  jetSeconds?: number;
  jetLift?: number;
  /** Backpack: its own mass limit, kg. */
  backpackKg?: number;
  /** Boots: m climbed without jumping, and the factor on walk and run speed. */
  stepUp?: number;
  speed?: number;
  /** Laser: the tool tier (the damage tier of tierDamage). */
  toolTier?: number;
}

export interface ItemDef {
  id: ItemId;
  slot: SlotKind;
  tier: 1 | 2 | 3;
  /** Shown only in tooltips. */
  name: string;
  /** Mass of one, kg (per charge for a stack of charges). */
  kg: number;
  stats: Readonly<ItemStats>;
}

const def = (id: ItemId, slot: SlotKind, tier: 1 | 2 | 3, name: string, kg: number, stats: ItemStats = {}): ItemDef =>
  ({ id, slot, tier, name, kg, stats });

export const ITEMS: Readonly<Record<ItemId, ItemDef>> = {
  // Suit masses only weigh a body on the mule (worn items never count against the load).
  suit1: def('suit1', 'suit', 1, 'Slim suit', 10, { loadN: 300 }),
  suit2: def('suit2', 'suit', 2, "Miner's suit", 14, { loadN: 400 }),
  suit3: def('suit3', 'suit', 3, 'Hard suit', 20, { loadN: 550 }),
  helmet1: def('helmet1', 'helmet', 1, 'Basic helmet', 3, { lampRange: 0, survey: 0 }),
  helmet2: def('helmet2', 'helmet', 2, 'Lamp helmet', 4, { lampRange: 15, survey: 0 }),
  helmet3: def('helmet3', 'helmet', 3, 'Survey helmet', 5, { lampRange: 30, survey: 3 }),
  breath1: def('breath1', 'breath', 1, 'Breathing pack, 10 min', 12, { airSeconds: 600 }),
  breath2: def('breath2', 'breath', 2, 'Breathing pack, 20 min', 16, { airSeconds: 1200 }),
  breath3: def('breath3', 'breath', 3, 'Breathing pack, 40 min', 22, { airSeconds: 2400 }),
  jet1: def('jet1', 'jet', 1, 'Jetpack, 3 s', 15, { jetSeconds: 3, jetLift: 5 }),
  jet2: def('jet2', 'jet', 2, 'Jetpack, 5 s', 20, { jetSeconds: 5, jetLift: 6 }),
  jet3: def('jet3', 'jet', 3, 'Jetpack, 8 s', 26, { jetSeconds: 8, jetLift: 8 }),
  backpack1: def('backpack1', 'backpack', 1, 'Backpack, 60 kg', 3, { backpackKg: 60 }),
  backpack2: def('backpack2', 'backpack', 2, 'Backpack, 120 kg', 4, { backpackKg: 120 }),
  backpack3: def('backpack3', 'backpack', 3, 'Backpack, 200 kg', 6, { backpackKg: 200 }),
  boots1: def('boots1', 'boots', 1, 'Boots', 3, { stepUp: 0.55, speed: 1 }),
  boots2: def('boots2', 'boots', 2, 'Strider boots', 4, { stepUp: 0.7, speed: 1.1 }),
  boots3: def('boots3', 'boots', 3, 'Climber boots', 5, { stepUp: 0.85, speed: 1.2 }),
  laser1: def('laser1', 'hand', 1, 'Laser 1', 9, { toolTier: 1 }),
  laser2: def('laser2', 'hand', 2, 'Laser 2', 9, { toolTier: 2 }),
  laser3: def('laser3', 'hand', 3, 'Laser 3', 9, { toolTier: 3 }),
  pack: def('pack', 'hand', 1, 'Battery pack', 4),
  charge: def('charge', 'hand', 1, 'Charge', 2.5),
};

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

export function isItemId(v: unknown): v is ItemId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, v);
}
```

- [ ] **Step 5: The item kind in mass, cargo, pickup and save**

`src/game/mass.ts` (import `ITEMS, type ItemId` from `../data/items`):
```ts
export type ItemKind =
  | { kind: 'block'; material: number }
  | { kind: 'ore'; slot: number }
  | { kind: 'gear'; gear: GearKind }
  | { kind: 'item'; id: ItemId; pack?: number | null };
// in itemKg's switch:
    case 'item': return ITEMS[item.id].kg + (item.id !== 'pack' && item.pack != null ? ITEMS.pack.kg : 0);
```

`src/game/cargo.ts`: export the comparison (replacing the private `same` everywhere in the file) and add `takeAt`:
```ts
/** Whether two items stack together: equal kinds; packs and lasers only with the same pack. */
export const sameItem = (a: ItemKind, b: ItemKind): boolean => {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'block') return a.material === (b as typeof a).material;
  if (a.kind === 'ore') return a.slot === (b as typeof a).slot;
  if (a.kind === 'item') return a.id === (b as typeof a).id && (a.pack ?? null) === ((b as typeof a).pack ?? null);
  return a.gear === (b as typeof a).gear;
};

  /** Removes up to n items from stack i (at their average mass); returns the mass removed, 0 for no such stack. */
  takeAt(i: number, n = 1): number {
    const s = this.stacks[i];
    if (!s || n <= 0) return 0;
    const k = Math.min(n, s.count), kg = (s.kg / s.count) * k;
    s.count -= k;
    if (s.count === 0) this.stacks.splice(i, 1);
    else s.kg -= kg;
    return kg;
  }
```
In `fromJSON` widen the cast to `{ kind?: unknown; material?: unknown; slot?: unknown; gear?: unknown; id?: unknown; pack?: unknown }`
and add after the `gear` branch (import `isItemId` from `../data/items`):
```ts
      else if (it?.kind === 'item' && isItemId(it.id)) {
        const withPack = it.id === 'pack' || it.id.startsWith('laser');
        const p = it.pack;
        if (withPack ? !(p === null || (Number.isInteger(p) && (p as number) >= 0)) : p !== undefined) throw bad();
        item = withPack ? { kind: 'item', id: it.id, pack: p as number | null } : { kind: 'item', id: it.id };
      }
```

`src/game/pickup.ts`: `itemName` returns `ITEMS[item.id].name` when `item.kind === 'item'`; `itemColour` already falls
back to `0x888888`. `src/game/save.ts` `stackKey`: add `i.kind === 'item' ? \`i:${i.id}:${i.pack ?? ''}\`` before the
gear case.

- [ ] **Step 6: Write `src/game/equipment.ts`**

```ts
import { ITEMS, ITEM_IDS, isItemId, type ItemId, type SlotKind } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { Cargo, sameItem } from './cargo';
import { itemKg, type ItemKind } from './mass';

/** Body slots (equipment design, 1). */
export type WornSlot = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots';
export type HandSlot = 'right' | 'left' | 'belt1' | 'belt2' | 'belt3' | 'belt4';
export type SlotId = WornSlot | HandSlot;

export const WORN_SLOTS: readonly WornSlot[] = ['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'];
export const BELT: readonly HandSlot[] = ['belt1', 'belt2', 'belt3', 'belt4'];
export const HAND_SLOTS: readonly HandSlot[] = ['right', 'left', ...BELT];
export const SLOT_IDS: readonly SlotId[] = [...WORN_SLOTS, ...HAND_SLOTS];
/** Changed only aboard; outside they are locked, on you and on a body (equipment design, 1 and 5). */
export const ABOARD_ONLY: ReadonlySet<SlotId> = new Set<SlotId>(['suit', 'helmet', 'breath', 'jet', 'boots']);

/**
 * One item on a slot. `pack`: for a battery pack its id in Gear.packs; for a laser the id of the pack loaded in it, or
 * null. `count`: the charges in a stack. `contents`: what a worn backpack holds (its own limit is applied where things
 * come in, so a backpack over it stays readable).
 */
export interface Item { id: ItemId; pack?: number | null; count?: number; contents?: Cargo }

/** What the worn items give (equipment design, 2). */
export interface Stats {
  loadN: number; lampRange: number; survey: number; airSeconds: number; jetSeconds: number; jetLift: number;
  backpackKg: number; stepUp: number; speed: number; toolTier: number;
}

/** What a figure wears and holds, by slot. */
export type Look = Readonly<Partial<Record<SlotId, ItemId>>>;

/** Where a dragged item comes from or goes to: a slot of a kit (yours or a body's), or a stack of a store. */
export type Spot =
  | { kind: 'slot'; kit: Equipment; slot: SlotId }
  | { kind: 'store'; cargo: Cargo; stack: number; handsOnly: boolean };

export interface MoveCtx { me: Equipment; aboard: boolean; suitLimitKg: number }
export type MoveResult = { ok: true } | { ok: false; why: string };

const EPS = 1e-9;

const isHand = (s: SlotId): s is HandSlot => (HAND_SLOTS as readonly SlotId[]).includes(s);

export function slotKind(s: SlotId): SlotKind {
  return isHand(s) ? 'hand' : s;
}

export function isLaser(id: ItemId | undefined): boolean {
  return id === 'laser1' || id === 'laser2' || id === 'laser3';
}

/** Whether an item may go on a slot now: its own kind of slot, and outside only the hands, belt and backpack. */
export function fits(it: Item | null | undefined, s: SlotId, aboard: boolean): boolean {
  return !!it && ITEMS[it.id].slot === slotKind(s) && (aboard || !ABOARD_ONLY.has(s));
}

/** The cargo form of one unit of an item (a charge stack's unit is one charge). */
export function toKind(it: Item): ItemKind {
  if (isLaser(it.id) || it.id === 'pack') return { kind: 'item', id: it.id, pack: it.pack ?? null };
  return { kind: 'item', id: it.id };
}

/** An item's mass: its own, a laser's loaded pack, every charge of a stack, a backpack's contents. */
export function itemMass(it: Item): number {
  const per = itemKg(toKind(it));
  return it.id === 'charge' ? per * (it.count ?? 1) : per + (it.contents?.kg() ?? 0);
}

export function backpackFullText(kg: number, limitKg: number): string {
  return `Backpack full (${Math.round(kg)} of ${Math.round(limitKg)} kg)`;
}

/** The item a store's stack gives when taken: one unit, or the whole stack of charges; null for blocks and ore. */
export function peek(c: Cargo, i: number): Item | null {
  const s = c.stacks[i];
  if (!s || s.item.kind !== 'item') return null;
  const k = s.item;
  if (k.id === 'charge') return { id: 'charge', count: s.count };
  return k.pack === undefined ? { id: k.id } : { id: k.id, pack: k.pack };
}

/** Puts an item into a store (a charge stack as one unit per charge); false, changing nothing, when it does not fit. */
export function put(c: Cargo, it: Item): boolean {
  const kind = toKind(it), n = it.id === 'charge' ? it.count ?? 1 : 1, per = itemKg(kind);
  if (!c.canAdd(kind, per * n)) return false;
  for (let k = 0; k < n; k++) c.add(kind, per);
  return true;
}

/** Ids of the battery packs in a store, loose or loaded in a laser; an id shows once per item (twice is corrupt). */
export function packIdsIn(c: Cargo): number[] {
  const out: number[] = [];
  for (const s of c.stacks) {
    if (s.item.kind !== 'item' || s.item.pack == null) continue;
    for (let k = 0; k < s.count; k++) out.push(s.item.pack);
  }
  return out;
}

/** One of every item but packs and charges (equipment design, 1: every tier in the locker until buying exists). */
export function everyTier(c: Cargo): Cargo {
  for (const id of ITEM_IDS) {
    if (id === 'pack' || id === 'charge') continue;
    put(c, isLaser(id) ? { id, pack: null } : { id });
  }
  return c;
}

/** The lander locker at the start of a run: every tier of everything, spare packs and charges. */
export function startLocker(newPack: () => number): Cargo {
  const c = everyTier(new Cargo(Infinity)), S = T.equip.start;
  for (let i = 0; i < S.lockerPacks; i++) put(c, { id: 'pack', pack: newPack() });
  put(c, { id: 'charge', count: S.lockerCharges });
  return c;
}

/**
 * Moves the item at `from` to `to` (equipment design, 5). Onto a slot it must fit, and outside the suit, helmet,
 * breathing pack, jetpack and boots are locked; what was on the slot goes back where the new item came from. Into a
 * store it goes whole (a backpack only when empty; the backpack and the mule take hand items only). A backpack taken
 * from a store takes over the contents of the one it replaces and must hold them; backpacks traded between kits keep
 * their own. A move is refused, changing nothing, when it would take the wearer's load past the suit's limit (unless it
 * lowers the load) or put more in the wearer's backpack than its own limit.
 */
export function move(from: Spot, to: Spot, ctx: MoveCtx): MoveResult {
  const no = (why: string): MoveResult => ({ ok: false, why });
  const locked = (sp: Spot) => sp.kind === 'slot' && !ctx.aboard && ABOARD_ONLY.has(sp.slot);
  if (locked(from) || locked(to)) return no('That changes only aboard');
  const it = from.kind === 'slot' ? from.kit.slots[from.slot] : peek(from.cargo, from.stack);
  if (!it) return no('Nothing to move');
  if (from.kind === 'slot' && to.kind === 'slot' && from.kit === to.kit && from.slot === to.slot) return { ok: true };
  const name = ITEMS[it.id].name;
  let back: Item | null = null;
  if (to.kind === 'slot') {
    if (!fits(it, to.slot, ctx.aboard)) return no(`${name} doesn't go there`);
    back = to.kit.slots[to.slot];
    if (back && from.kind === 'slot' && !fits(back, from.slot, ctx.aboard)) return no(`${ITEMS[back.id].name} can't go back there`);
  } else {
    if (to.handsOnly && ITEMS[it.id].slot !== 'hand') return no(`${name.split(',')[0]} goes only in the locker`);
    if (it.contents && !it.contents.empty()) return no('Empty the backpack first');
  }
  const handover = from.kind === 'store' && to.kind === 'slot' && to.slot === 'backpack';
  if (handover && back?.contents) {
    const lim = ITEMS[it.id].stats.backpackKg ?? 0, kg = back.contents.kg();
    if (kg > lim + EPS) return no(backpackFullText(kg, lim));
  }
  const bag = ctx.me.backpack(), bagKg = bag?.kg() ?? 0, before = ctx.me.carriedKg();
  const ops: (() => void)[] = [];
  const undo = (why: string): MoveResult => {
    for (let i = ops.length - 1; i >= 0; i--) ops[i]();
    return no(why);
  };
  const setSlot = (kit: Equipment, s: SlotId, v: Item | null) => {
    const old = kit.slots[s];
    kit.slots[s] = v;
    ops.push(() => { kit.slots[s] = old; });
  };
  const into = (c: Cargo, v: Item): boolean => {
    if (!put(c, v)) return false;
    ops.push(() => {
      const i = c.stacks.findIndex((st) => sameItem(st.item, toKind(v)));
      if (i >= 0) c.takeAt(i, v.id === 'charge' ? v.count ?? 1 : 1);
    });
    return true;
  };
  // Off where it was.
  if (from.kind === 'slot') setSlot(from.kit, from.slot, null);
  else {
    from.cargo.takeAt(from.stack, it.id === 'charge' ? it.count ?? 1 : 1);
    ops.push(() => { put(from.cargo, it); });
  }
  if (handover) {
    const a = it.contents, b = back?.contents;
    it.contents = b ?? new Cargo(Infinity);
    if (back) back.contents = undefined;
    ops.push(() => {
      it.contents = a;
      if (back) back.contents = b;
    });
  }
  // On where it goes, and what was there back where it came from.
  if (to.kind === 'slot') setSlot(to.kit, to.slot, it);
  else if (!into(to.cargo, it)) return undo('No room there');
  if (back) {
    if (from.kind === 'slot') setSlot(from.kit, from.slot, back);
    else if (!into(from.cargo, back)) return undo('No room there');
  }
  const after = ctx.me.carriedKg();
  if (after > ctx.suitLimitKg + EPS && after > before + EPS) return undo('Suit at its limit');
  const now = ctx.me.backpack(), lim = ctx.me.stats().backpackKg;
  if (now && now === bag && now.kg() > lim + EPS && now.kg() > bagKg + EPS) return undo(backpackFullText(bagKg, lim));
  return { ok: true };
}

/** What a look's worn items give (equipment design, 2): the screen previews a look this way before it is worn. */
export function statsOf(look: Look): Stats {
  const s = (k: WornSlot) => {
    const id = look[k];
    return id ? ITEMS[id].stats : null;
  };
  const suit = s('suit'), helmet = s('helmet'), breath = s('breath'), jet = s('jet'), pack = s('backpack'), boots = s('boots');
  const r = look.right;
  return {
    loadN: suit?.loadN ?? 0,
    lampRange: helmet?.lampRange ?? 0,
    survey: helmet?.survey ?? 0,
    airSeconds: breath?.airSeconds ?? 0,
    jetSeconds: jet?.jetSeconds ?? 0,
    jetLift: jet?.jetLift ?? 0,
    backpackKg: pack?.backpackKg ?? 0,
    stepUp: boots?.stepUp ?? T.equip.bare.stepUp,
    speed: boots?.speed ?? T.equip.bare.speed,
    toolTier: (r && ITEMS[r].stats.toolTier) || 0,
  };
}

/** One crew member's slots (equipment design, 1 to 4). */
export class Equipment {
  readonly slots = Object.fromEntries(SLOT_IDS.map((s) => [s, null])) as Record<SlotId, Item | null>;

  /** Tier 1 of every worn slot (the backpack empty), nothing in the hands or on the belt. */
  static dressed(): Equipment {
    const e = new Equipment();
    e.slots.suit = { id: 'suit1' };
    e.slots.helmet = { id: 'helmet1' };
    e.slots.breath = { id: 'breath1' };
    e.slots.jet = { id: 'jet1' };
    e.slots.backpack = { id: 'backpack1', contents: new Cargo(Infinity) };
    e.slots.boots = { id: 'boots1' };
    return e;
  }

  /** The starting kit: dressed, laser 1 with a full pack in the right hand, charges on belt 1, a spare pack on belt 2. */
  static start(newPack: () => number): Equipment {
    const e = Equipment.dressed();
    e.slots.right = { id: 'laser1', pack: newPack() };
    e.slots.belt1 = { id: 'charge', count: T.equip.start.charges };
    e.slots.belt2 = { id: 'pack', pack: newPack() };
    return e;
  }

  /** What the worn backpack holds; null with no backpack (nothing can be picked up into it). */
  backpack(): Cargo | null {
    return this.slots.backpack?.contents ?? null;
  }

  stats(): Stats {
    return statsOf(this.look());
  }

  look(): Look {
    const out: Partial<Record<SlotId, ItemId>> = {};
    for (const s of SLOT_IDS) {
      const it = this.slots[s];
      if (it) out[s] = it.id;
    }
    return out;
  }

  /** The suit's load (equipment design, 3): the hands, the belt and the backpack's contents; worn items do not count. */
  carriedKg(): number {
    let kg = 0;
    for (const s of HAND_SLOTS) {
      const it = this.slots[s];
      if (it) kg += itemMass(it);
    }
    return kg + (this.backpack()?.kg() ?? 0);
  }

  /** Everything on this kit, worn or carried. */
  kitKg(): number {
    let kg = 0;
    for (const s of SLOT_IDS) {
      const it = this.slots[s];
      if (it) kg += itemMass(it);
    }
    return kg;
  }

  /** Room left in the backpack under its own limit; 0 with none. */
  backpackFree(): number {
    const b = this.backpack();
    return b ? Math.max(0, this.stats().backpackKg - b.kg()) : 0;
  }

  /** Q: the two hands trade. */
  swapHands(): void {
    const r = this.slots.right;
    this.slots.right = this.slots.left;
    this.slots.left = r;
  }

  /** Keys 1 to 4: belt slot i and the right hand trade (an empty belt slot empties the hand). */
  beltKey(i: number): void {
    const b = BELT[i];
    if (!b) return;
    const r = this.slots.right;
    this.slots.right = this.slots[b];
    this.slots[b] = r;
  }

  /** Every battery pack on this kit: loose, loaded in a laser, in a slot or in the backpack. */
  packIds(): number[] {
    const out: number[] = [];
    for (const s of SLOT_IDS) {
      const p = this.slots[s]?.pack;
      if (p != null) out.push(p);
    }
    const b = this.backpack();
    if (b) out.push(...packIdsIn(b));
    return out;
  }

  /** The fullest loose pack in the left hand, on the belt or in the backpack (slot null, its stack); null for none. */
  fullestPack(charge: (id: number) => number): { slot: HandSlot | null; stack: number; id: number } | null {
    let best: { slot: HandSlot | null; stack: number; id: number } | null = null;
    let bestC = -1;
    for (const s of ['left', ...BELT] as HandSlot[]) {
      const it = this.slots[s];
      if (it?.id === 'pack' && it.pack != null && charge(it.pack) > bestC) {
        best = { slot: s, stack: -1, id: it.pack };
        bestC = charge(it.pack);
      }
    }
    this.backpack()?.stacks.forEach((st, i) => {
      const k = st.item;
      if (k.kind === 'item' && k.id === 'pack' && k.pack != null && charge(k.pack) > bestC) {
        best = { slot: null, stack: i, id: k.pack };
        bestC = charge(k.pack);
      }
    });
    return best;
  }

  /** Whether R would load a pack: a laser is in the right hand and a loose pack holds more than its own. */
  canSwapPack(charge: (id: number) => number): boolean {
    const r = this.slots.right;
    if (!r || !isLaser(r.id)) return false;
    const best = this.fullestPack(charge);
    return !!best && charge(best.id) > (r.pack != null ? charge(r.pack) : -1);
  }

  /** R: the fullest loose pack goes into the right hand's laser and the spent one takes its place; its id, or null. */
  swapPack(charge: (id: number) => number): number | null {
    if (!this.canSwapPack(charge)) return null;
    const r = this.slots.right!, best = this.fullestPack(charge)!, old = r.pack ?? null;
    r.pack = best.id;
    const spent: Item | null = old != null ? { id: 'pack', pack: old } : null;
    if (best.slot) this.slots[best.slot] = spent;
    else {
      const bag = this.backpack()!;
      bag.takeAt(best.stack, 1);
      if (spent) put(bag, spent);
    }
    return best.id;
  }

  /** Spends one charge of the right hand's stack; the hand empties with the last. */
  useCharge(): boolean {
    const r = this.slots.right;
    if (r?.id !== 'charge' || !r.count) return false;
    r.count--;
    if (r.count <= 0) this.slots.right = null;
    return true;
  }

  toJSON(): { v: 1; slots: Partial<Record<SlotId, unknown>> } {
    const slots: Partial<Record<SlotId, unknown>> = {};
    for (const s of SLOT_IDS) {
      const it = this.slots[s];
      if (!it) continue;
      slots[s] = {
        id: it.id,
        ...(it.pack !== undefined ? { pack: it.pack } : {}),
        ...(it.count !== undefined ? { count: it.count } : {}),
        ...(it.contents ? { contents: it.contents.toJSON() } : {}),
      };
    }
    return { v: 1, slots };
  }

  /** Strict: throws 'Equipment is corrupt' on anything a save of this class could not have written. */
  static fromJSON(j: unknown): Equipment {
    const bad = (): never => {
      throw new Error('Equipment is corrupt');
    };
    const o = j as { v?: unknown; slots?: unknown } | null;
    if (!o || typeof o !== 'object' || o.v !== 1 || !o.slots || typeof o.slots !== 'object') return bad();
    const e = new Equipment();
    for (const [k, v] of Object.entries(o.slots as Record<string, unknown>)) {
      if (!(SLOT_IDS as readonly string[]).includes(k)) bad();
      const s = k as SlotId;
      const it = readItem(v, bad);
      if (!fits(it, s, true)) bad();
      e.slots[s] = it;
    }
    return e;
  }
}

function readItem(v: unknown, bad: () => never): Item {
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || !isItemId(o.id)) return bad();
  const id = o.id;
  const nat = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
  if (isLaser(id)) return o.pack === null || nat(o.pack) ? { id, pack: o.pack as number | null } : bad();
  if (id === 'pack') return nat(o.pack) ? { id, pack: o.pack } : bad();
  if (id === 'charge') return Number.isInteger(o.count) && (o.count as number) >= 1 ? { id, count: o.count as number } : bad();
  if (ITEMS[id].slot === 'backpack') {
    try {
      return { id, contents: o.contents === undefined ? new Cargo(Infinity) : Cargo.fromJSON(o.contents) };
    } catch {
      return bad();
    }
  }
  return { id };
}
```

- [ ] **Step 7: Run the tests until they pass**

Run: `npx vitest run tests/data/items.test.ts tests/game/equipment.test.ts tests/game/cargo.test.ts tests/game/mass.test.ts`
Expected: PASS. Then `npx tsc --noEmit` and `npm test`: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/data/items.ts src/data/tuning.ts src/game/equipment.ts src/game/mass.ts src/game/cargo.ts src/game/pickup.ts src/game/save.ts tests/data/items.test.ts tests/game/equipment.test.ts tests/game/cargo.test.ts tests/game/mass.test.ts
git commit -m "feat(game): equipment items and slot rules"
```

---

### Task 2: Worn stats in movement, air, load and pickup

The pure modules learn to take their numbers from what is worn; the session passes the tier 1 values, so play is
unchanged until Task 3 switches it to the Equipment. (The suggested order put all the wiring here and the save after
it; the wiring is split instead, because the record's shape changes with Gear's, and Task 3 changes both at once so
that every commit loads and saves.)

**Files:** modify `src/game/load.ts`, `src/game/player.ts`, `src/game/oxygen.ts`, `src/game/shipAir.ts`,
`src/game/pickup.ts`, `src/game/session.ts` (call sites only); tests `tests/game/load.test.ts`,
`tests/game/player.test.ts`, `tests/game/oxygen.test.ts`, `tests/game/shipAir.test.ts`, `tests/game/pickup.test.ts`.

**Interfaces**

Consumes: `ITEMS`, `ITEM_IDS` (Task 1), `backpackFullText` (Task 1).

Produces:
```ts
// load.ts
export function suitLimitKg(gravity: number, loadN: number): number;
export function loadEffect(carriedKg: number, gravity: number, loadN: number): LoadEffect;
// player.ts
export interface Kit { stepUp: number; speed: number; jetSeconds: number; jetLift: number }
export const BASE_KIT: Readonly<Kit>;                      // tier 1 boots and jetpack: the on-foot numbers
Player.prototype.step(dt, input, env, s, load?: Readonly<LoadEffect>, kit?: Readonly<Kit>): void;
Player.prototype.jetting: boolean;                         // the jetpack fired this step
// oxygen.ts
export const MAX_AIR: number;
Oxygen.prototype.capacity: number;                         // s of air when full (the worn breathing pack's)
Oxygen.prototype.setCapacity(seconds: number): void;
// pickup.ts
export type PickupRoute = 'pack' | 'mule' | 'too-heavy' | 'mule-too-heavy' | 'mule-full' | 'suit-full' | 'backpack-full' | 'no-backpack';
export interface PickupCheck { kg; suitFreeKg; suitLimitKg; muleNear; muleFreeKg; muleLimitKg; hasPack: boolean; packFreeKg: number }
export function pickupMessage(route: PickupRoute, name: string, muleKg: number, muleLimitKg: number, kg?: number,
  pack?: { kg: number; limitKg: number }): { text: string; warn: boolean } | null;
```

- [ ] **Step 1: Write the failing tests**

`tests/game/load.test.ts`: every existing `suitLimitKg(g)` becomes `suitLimitKg(g, 400)` and every
`loadEffect(kg, g)` becomes `loadEffect(kg, g, 400)` (400 N is the old fixed force, so the numbers stay); add:
```ts
  it('takes the force from the suit', () => {
    expect(suitLimitKg(1.6, 300)).toBeCloseTo(187.5, 6);
    expect(suitLimitKg(1.6, 550)).toBeCloseTo(343.75, 6);
    expect(loadEffect(0, 1.6, 0)).toMatchObject({ move: 1, over: false });
    expect(loadEffect(1, 1.6, 0).over).toBe(true);
  });
```
In `tests/game/player.test.ts` the existing `loadEffect(...)` calls gain `400` as the last argument; add (import
`BASE_KIT` and `type Kit`):
```ts
  const kitOf = (o: Partial<Kit>): Kit => ({ ...BASE_KIT, ...o });
  const runKit = (p: Player, s: Solid, seconds: number, input: MoveInput | ((t: number) => MoveInput), kit: Kit, gravity = 1.6) => {
    let maxY = p.y;
    for (let t = 0; t < seconds; t += 1 / 60) {
      p.step(1 / 60, typeof input === 'function' ? input(t) : input, env(gravity), s, undefined, kit);
      maxY = Math.max(maxY, p.y);
    }
    return maxY;
  };

  it('climbs what the boots allow', () => {
    const a = new Player(0, 0, 0);
    runKit(a, ledge(0.8), 2, east, kitOf({ stepUp: 0.85 }));
    expect(a.x).toBeGreaterThan(3);
    expect(a.y).toBeCloseTo(0.8, 1);
    const b = new Player(0, 0, 0);
    runKit(b, ledge(0.8), 2, east, kitOf({ stepUp: 0.7 }));
    expect(b.x).toBeLessThan(2);
  });

  it('walks and runs faster in faster boots', () => {
    const p = new Player(0, 0, 0);
    runKit(p, floor, 1, east, kitOf({ speed: 1.2 }));
    expect(p.x).toBeGreaterThan(O.walk * 1.2 * 0.75);
    const q = new Player(0, 0, 0);
    runKit(q, floor, 1, east, kitOf({ speed: 1 }));
    expect(p.x).toBeGreaterThan(q.x * 1.15);
  });

  it("fires the jetpack for its own time with its own lift, and refills from empty in jetRecharge", () => {
    const kit = kitOf({ jetSeconds: 8, jetLift: 8 });
    const p = new Player(0, 0, 0);
    p.jet = 8;
    runKit(p, floor, 0.2, idle, kit);
    let fired = 0;
    for (let t = 0; t < 12; t += 1 / 60) {
      p.step(1 / 60, { ...idle, jump: true }, env(1.6), floor, undefined, kit);
      if (p.jetting) fired += 1 / 60;
    }
    expect(fired).toBeCloseTo(8, 0);
    expect(p.jetLocked).toBe(true);
    p.y = 0; // set down on the floor rather than wait for the long fall
    p.vy = 0;
    runKit(p, floor, O.jetRecharge + 0.2, idle, kit);
    expect(p.jet).toBeCloseTo(8, 6);
    expect(p.jetLocked).toBe(false);
  });

  it('has no thrust without a jetpack', () => {
    const p = new Player(0, 0, 0);
    runKit(p, floor, 0.2, idle, kitOf({ jetSeconds: 0 }));
    const top = runKit(p, floor, 5, { ...idle, jump: true }, kitOf({ jetSeconds: 0 }));
    expect(top).toBeLessThan((O.jumpSpeed ** 2 / (2 * 1.6)) * 1.07);
    expect(p.jet).toBe(0);
  });
```
`tests/game/oxygen.test.ts`, add (import `MAX_AIR`):
```ts
  it('holds the breathing pack’s air: warnings, share and refill follow its capacity', () => {
    const o = new Oxygen();
    o.setCapacity(2400);
    o.refill();
    expect(o.share()).toBe(1);
    expect(drain(o, 2400 * 0.85)).toEqual(['warn20']);
    expect(o.left).toBeCloseTo(2400 * 0.15, 6);
    o.setCapacity(600); // a smaller pack holds what it can
    expect(o.left).toBeCloseTo(360, 6);
    expect(o.share()).toBeCloseTo(0.6, 9);
    expect(o.fill(1000)).toBeCloseTo(240, 6);
    o.setCapacity(0);
    expect(o.share()).toBe(0);
    expect(MAX_AIR).toBe(2400);
  });

  it('saves its capacity, and reads a record without one as the first pack', () => {
    const o = new Oxygen();
    o.setCapacity(1200);
    o.refill();
    expect(Oxygen.fromJSON(JSON.parse(JSON.stringify(o.toJSON()))).capacity).toBe(1200);
    expect(Oxygen.fromJSON({ left: 100, suffocating: 0 }).capacity).toBe(T.onFoot.o2Seconds);
    expect(() => Oxygen.fromJSON({ capacity: 300, left: 400, suffocating: 0 })).toThrow();
    expect(() => Oxygen.fromJSON({ capacity: MAX_AIR + 1, left: 0, suffocating: 0 })).toThrow();
  });
```
`tests/game/shipAir.test.ts`, add:
```ts
  it("fills a bigger breathing pack's tank to its own capacity", () => {
    const a = ShipAir.full(), tank = new Oxygen();
    tank.setCapacity(2400);
    tank.left = 400;
    expect(a.refill(tank)).toBe(2000);
    expect(tank.left).toBe(2400);
  });
```
`tests/game/pickup.test.ts`: the `check` fixture gains `hasPack: true, packFreeKg: Infinity`; add:
```ts
  it('keeps the backpack to its own limit, and needs a backpack', () => {
    expect(routePickup(check({ kg: 40, packFreeKg: 30 }))).toBe('backpack-full');
    expect(routePickup(check({ kg: 40, packFreeKg: 30, muleNear: true }))).toBe('mule');
    expect(routePickup(check({ kg: 40, hasPack: false }))).toBe('no-backpack');
    expect(pickupMessage('backpack-full', 'Granite block', 0, 10000, 40, { kg: 58, limitKg: 60 })?.text).toBe('Backpack full (58 of 60 kg)');
    expect(pickupMessage('no-backpack', 'Granite block', 0, 10000, 40)?.text).toBe('No backpack: nothing can be picked up into it');
  });
```

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run tests/game/load.test.ts tests/game/player.test.ts tests/game/oxygen.test.ts tests/game/shipAir.test.ts tests/game/pickup.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

`src/game/load.ts`:
```ts
/** The most the suit bears in kg: the worn suit's force over gravity, so lighter worlds allow more. */
export function suitLimitKg(gravity: number, loadN: number): number {
  return gravity > 0 ? loadN / gravity : Infinity;
}

/** How a load slows the wearer: free to loadFree of the limit, then down to loadAtLimit, then a slow walk. */
export function loadEffect(carriedKg: number, gravity: number, loadN: number): LoadEffect {
  const share = carriedKg <= 0 ? 0 : carriedKg / suitLimitKg(gravity, loadN);
  if (share > 1) return { move: G.overLimitWalk, jump: 0, jet: 0, canJump: false, canJet: false, over: true };
  const f = share <= G.loadFree ? 1 : 1 - (1 - G.loadAtLimit) * (share - G.loadFree) / (1 - G.loadFree);
  return { move: f, jump: f, jet: f, canJump: true, canJet: true, over: false };
}
```

`src/game/player.ts`:
```ts
/** What the worn boots and jetpack give the walker (equipment design, 2). */
export interface Kit { stepUp: number; speed: number; jetSeconds: number; jetLift: number }
/** Tier 1 boots and jetpack: the on-foot design's numbers. */
export const BASE_KIT: Readonly<Kit> = { stepUp: O.stepUp, speed: 1, jetSeconds: O.jetSeconds, jetLift: O.jetExtra };
```
In the class add `jetting = false;` (doc: "The jetpack fired this step; the figure draws its flame.") and
`private stepUp: number = O.stepUp;`. `step` gains `kit: Readonly<Kit> = BASE_KIT` as its last parameter and:
```ts
    this.stepUp = kit.stepUp;
    if (this.jet > kit.jetSeconds) this.jet = kit.jetSeconds;
    // ...
    const speed = (input.run && !load.over ? O.run : O.walk) * kit.speed * load.move;
    // ...
    this.jetting = false;
    if (input.jump && !this.onGround && this.jetArmed && !this.jetLocked && this.jet > 0 && load.canJet && kit.jetSeconds > 0) {
      const burn = Math.min(dt, this.jet);
      this.vy += (env.gravity + kit.jetLift * load.jet) * burn;
      this.jet -= burn;
      this.jetting = burn > 0;
      if (this.jet <= 1e-9) {
        this.jet = 0;
        this.jetLocked = true;
      }
    }
    if (this.onGround && this.jet < kit.jetSeconds) {
      this.jet = Math.min(kit.jetSeconds, this.jet + (kit.jetSeconds / O.jetRecharge) * dt);
      if (this.jet >= kit.jetSeconds) this.jetLocked = false;
    }
```
and `tryFlat`'s loop bound `O.stepUp` becomes `this.stepUp`.

`src/game/oxygen.ts` (replace the class head and the methods that use `O.o2Seconds`):
```ts
import { ITEMS, ITEM_IDS } from '../data/items';
import { TUNING as T } from '../data/tuning';

export type OxygenEvent = 'warn20' | 'warn10' | 'empty' | 'dead';
const O = T.onFoot;
/** The largest tank any breathing pack holds. */
export const MAX_AIR = Math.max(O.o2Seconds, ...ITEM_IDS.map((id) => ITEMS[id].stats.airSeconds ?? 0));

/** The suit tank (on-foot design, 4.6): its size is the worn breathing pack's (equipment design, 2). */
export class Oxygen {
  /** Seconds of air when full. */
  capacity: number = O.o2Seconds;
  left: number = O.o2Seconds;
  suffocating = 0;
  private warned = 0;

  /** The breathing pack changed (aboard): the tank keeps what it holds, at most the new capacity. */
  setCapacity(seconds: number): void {
    this.capacity = Math.max(0, Math.min(MAX_AIR, seconds));
    this.left = Math.min(this.left, this.capacity);
    const share = this.share();
    this.warned = O.o2Warn.filter((w) => share <= w).length;
  }

  step(dt: number, inside: boolean): OxygenEvent[] {
    if (inside) return [];
    const out: OxygenEvent[] = [];
    if (this.left > 0) {
      this.left = Math.max(0, this.left - dt);
      const share = this.share();
      O.o2Warn.forEach((w, i) => {
        if (share <= w && this.warned <= i) {
          this.warned = i + 1;
          out.push(i === 0 ? 'warn20' : 'warn10');
        }
      });
      if (this.left === 0) out.push('empty');
      return out;
    }
    const before = this.suffocating;
    this.suffocating += dt;
    if (before < O.suffocateSeconds && this.suffocating >= O.suffocateSeconds) out.push('dead');
    return out;
  }

  refill(): void {
    this.left = this.capacity;
    this.suffocating = 0;
    this.warned = 0;
  }

  fill(seconds: number): number {
    const moved = Math.min(Math.max(0, seconds), this.capacity - this.left);
    if (moved <= 0) return 0;
    this.left += moved;
    this.suffocating = 0;
    const share = this.share();
    this.warned = O.o2Warn.filter((w) => share <= w).length;
    return moved;
  }

  share(): number {
    return this.capacity > 0 ? this.left / this.capacity : 0;
  }

  toJSON(): { capacity: number; left: number; suffocating: number; warned: number } {
    return { capacity: this.capacity, left: this.left, suffocating: this.suffocating, warned: this.warned };
  }

  /** A record without a capacity (version 2) holds the first breathing pack's. */
  static fromJSON(j: unknown): Oxygen {
    const o = j as { capacity?: unknown; left?: unknown; suffocating?: unknown; warned?: unknown };
    const num = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
    const cap = o?.capacity === undefined ? O.o2Seconds : o.capacity;
    if (!o || !num(cap, MAX_AIR) || !num(o.left, cap as number) || !num(o.suffocating, O.suffocateSeconds)) throw new Error('Oxygen is corrupt');
    const x = new Oxygen();
    x.capacity = cap as number;
    x.left = o.left as number;
    x.suffocating = o.suffocating as number;
    x.warned = num(o.warned, O.o2Warn.length) ? Math.round(o.warned as number) : 0;
    return x;
  }
}
```

`src/game/shipAir.ts` `refill`: `tank.fill(Math.min(this.seconds, tank.capacity - tank.left))`.

`src/game/pickup.ts` (import `backpackFullText` from `./equipment`):
```ts
export type PickupRoute = 'pack' | 'mule' | 'too-heavy' | 'mule-too-heavy' | 'mule-full' | 'suit-full' | 'backpack-full' | 'no-backpack';
// PickupCheck gains:
  /** A backpack is worn; with none nothing goes into it. */
  hasPack: boolean;
  /** Room left in the backpack under its own limit (equipment design, 3). */
  packFreeKg: number;

export function routePickup(c: PickupCheck): PickupRoute {
  if (c.hasPack && c.kg <= c.suitFreeKg && c.kg <= c.packFreeKg) return 'pack';
  if (c.kg > c.muleLimitKg) return 'mule-too-heavy';
  if (c.muleNear) return c.kg <= c.muleFreeKg ? 'mule' : 'mule-full';
  if (c.kg > c.suitLimitKg) return 'too-heavy';
  if (c.kg > c.suitFreeKg) return 'suit-full';
  return c.hasPack ? 'backpack-full' : 'no-backpack';
}
// pickupMessage gains a last parameter `pack?: { kg: number; limitKg: number }` and two cases:
    case 'backpack-full': return { text: backpackFullText(pack?.kg ?? 0, pack?.limitKg ?? 0), warn: true };
    case 'no-backpack': return { text: 'No backpack: nothing can be picked up into it', warn: true };
```

`src/game/session.ts` call sites, with no change in play: `suitLimitKg(g)` → `suitLimitKg(g, G.suitLoadN)` (pickup,
suitFreeKg, screenState, hud), `loadEffect(kg, type.gravity)` → `loadEffect(kg, type.gravity, G.suitLoadN)`, and the
pickup check gains `hasPack: true, packFreeKg: Infinity`.

- [ ] **Step 4: Run until green**

Run: `npx vitest run tests/game/load.test.ts tests/game/player.test.ts tests/game/oxygen.test.ts tests/game/shipAir.test.ts tests/game/pickup.test.ts`
Expected: PASS. Then `npx tsc --noEmit` and `npm test`: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/load.ts src/game/player.ts src/game/oxygen.ts src/game/shipAir.ts src/game/pickup.ts src/game/session.ts tests/game/load.test.ts tests/game/player.test.ts tests/game/oxygen.test.ts tests/game/shipAir.test.ts tests/game/pickup.test.ts
git commit -m "feat(game): movement, air, load and pickup take their numbers from worn items"
```

---

### Task 3: Record version 3 and the switch to Equipment

Gear keeps only the battery packs and the ship's power; each living crew member and each body has an `Equipment`;
the lander gets a locker; the player record goes to version 3 with a version 2 (and so version 1) conversion; and the
session plays from the worn kit: keys 1 to 4 trade a belt slot with the right hand, Q trades the hands, R loads the
fullest pack from the hands, belt or backpack, F respects the backpack's own limit, the laser's tier is the tool tier
and the stats drive movement and air. The four tool slots, their keys and the old equipment panel go. The HUD shows
the hands and belt as short text until Task 5 gives it pictures; Tab opens the backpack list until Task 6.

**Files:** modify `src/data/tuning.ts`, `src/data/keys.ts`, `src/game/mass.ts`, `src/game/cargo.ts`,
`src/game/pickup.ts`, `src/game/gear.ts`, `src/game/crew.ts`, `src/game/lander.ts`, `src/game/save.ts`,
`src/game/input.ts`, `src/game/hud.ts`, `src/game/session.ts`, `src/main.ts`; create `src/game/kitPlay.ts`; tests
`tests/game/kitPlay.test.ts` (new), rewrite `tests/game/gear.test.ts`, `tests/game/crew.test.ts`,
`tests/game/save.test.ts`; update `tests/game/lander.test.ts`, `tests/game/cargo.test.ts`, `tests/game/mass.test.ts`,
`tests/game/pickup.test.ts`.

**Interfaces**

Consumes: everything Task 1 and Task 2 produce.

Produces:
```ts
// gear.ts
export interface Pack { id: number; charge: number }
export class Gear {
  packs: Pack[]; reserveKWh: number;
  newPack(charge?: number): number;
  chargeOf(id: number | null | undefined): number;
  drain(id: number | null | undefined, dt: number, tier: number): boolean;
  charge(dt: number, aboard: ReadonlySet<number>): void;   // only the packs aboard charge
  solar(dt: number): void;
  toJSON(): { packs: Pack[]; reserveKWh: number }; static fromJSON(j: unknown): Gear;
}
// crew.ts
export interface Body { x: number; y: number; z: number; kit: Equipment; onMule: boolean }
export class Crew {
  readonly bodies: Body[]; readonly kits: Equipment[];
  constructor(kits: Equipment[]);
  static start(newPack: () => number): Crew;
  get left(): number; current(): Equipment | null;
  die(at: Vec3): 'next' | 'over';
  nearBody(at: Vec3, reach: number): number;
  toJSON(): unknown; static fromJSON(j: unknown): Crew;
}
// lander.ts
Lander.prototype.locker: Cargo;                              // Cargo(Infinity)
// save.ts
export interface PlayerRecord { v: 3; pad; x; y; z; yaw; pitch; shoulder; aboard; jet; gear: Gear; hold: Cargo;
  locker: Cargo; mule: Mule; oxygen: Oxygen; crew: Crew; chargeSize: number; drops?: SavedDrop[]; shipAir?: ShipAir }
// kitPlay.ts
export interface SlotView { id: ItemId; count?: number; charge?: number }
export interface HandsView { right: SlotView | null; left: SlotView | null; belt: (SlotView | null)[] }
export function handTool(it: Item | null): 'laser' | 'charge' | 'fly';
export function toolTier(kit: Equipment, override: number | null): number;
export function moveKit(kit: Equipment, out: Kit): Kit;
export function slotView(it: Item | null, charge: (id: number) => number): SlotView | null;
export function handsView(kit: Equipment, charge: (id: number) => number): HandsView;
export function swapRefusal(kit: Equipment, charge: (id: number) => number): string;
export function stepOutRefusal(kit: Equipment): string | null;
// keys.ts: equipment ['Tab'], belt1..belt4 ['Digit1'..'Digit4'], hands ['KeyQ']; backpack and slot1..slot4 go.
// session.ts
GameSession.prototype.kit: Equipment (getter); tierOverride: number | null; setTier(n: number | null): void;
get tier(): number; onPanel: () => void;
HudState: hands: HandsView replaces slots, slot and chargesCarried; equip and EquipState go.
```

- [ ] **Step 1: Write the failing tests**

`tests/game/kitPlay.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Equipment } from '../../src/game/equipment';
import { handTool, handsView, moveKit, stepOutRefusal, swapRefusal, toolTier } from '../../src/game/kitPlay';
import { BASE_KIT, type Kit } from '../../src/game/player';

const ids = () => {
  let n = 0;
  return () => ++n;
};

describe('kit in play', () => {
  it('names the scene tool for the right hand', () => {
    expect(handTool(null)).toBe('fly');
    expect(handTool({ id: 'laser2', pack: null })).toBe('laser');
    expect(handTool({ id: 'charge', count: 3 })).toBe('charge');
    expect(handTool({ id: 'pack', pack: 1 })).toBe('fly');
  });

  it('takes the tool tier from the laser in hand unless the debug panel overrides it', () => {
    const k = Equipment.dressed();
    expect(toolTier(k, null)).toBe(1);
    k.slots.right = { id: 'laser3', pack: null };
    expect(toolTier(k, null)).toBe(3);
    expect(toolTier(k, 5)).toBe(5);
  });

  it('gives the walker the boots and the jetpack', () => {
    const k = Equipment.dressed();
    const out: Kit = { ...BASE_KIT };
    expect(moveKit(k, out)).toEqual(BASE_KIT);
    k.slots.boots = { id: 'boots3' };
    k.slots.jet = null;
    expect(moveKit(k, out)).toEqual({ stepUp: 0.85, speed: 1.2, jetSeconds: 0, jetLift: 0 });
  });

  it('shows the hands and the belt with charge counts and pack charge', () => {
    const k = Equipment.start(ids());
    const v = handsView(k, (id) => (id === 1 ? 0.25 : 1));
    expect(v.right).toEqual({ id: 'laser1', charge: 0.25 });
    expect(v.left).toBeNull();
    expect(v.belt).toEqual([{ id: 'charge', count: T.equip.start.charges }, { id: 'pack', charge: 1 }, null, null]);
  });

  it('says why R does nothing', () => {
    const k = Equipment.start(ids());
    expect(swapRefusal(k, () => 1)).toBe('No pack holds more charge');
    k.slots.belt2 = null;
    expect(swapRefusal(k, () => 1)).toBe('No battery packs on you');
    k.slots.right = null;
    expect(swapRefusal(k, () => 1)).toBe('No laser in hand');
  });

  it('lets you step out only in a suit, a helmet and a breathing pack', () => {
    const k = Equipment.dressed();
    expect(stepOutRefusal(k)).toBeNull();
    k.slots.breath = null;
    expect(stepOutRefusal(k)).toBe('Put on a suit, a helmet and a breathing pack to step out');
  });
});
```

`tests/game/gear.test.ts` (replace the file):
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Gear } from '../../src/game/gear';
import { tierDamage } from '../../src/voxel/damage';

const run = (g: Gear, id: number, tier: number, step = 0.5) => {
  let t = 0;
  while (g.drain(id, step, tier)) t += step;
  return t;
};

describe('gear', () => {
  it('makes full packs with new ids', () => {
    const g = new Gear();
    expect([g.newPack(), g.newPack(0.5)]).toEqual([1, 2]);
    expect(g.chargeOf(1)).toBe(1);
    expect(g.chargeOf(2)).toBe(0.5);
    expect(g.chargeOf(9)).toBe(0);
    expect(g.chargeOf(null)).toBe(0);
    expect(g.reserveKWh).toBe(T.gear.reserveKWh);
  });

  it('a full pack lasts 300 s at tier 1 and about 72 s at tier 5', () => {
    const g = new Gear();
    expect(run(g, g.newPack(), 1)).toBeCloseTo(300, 0);
    const t5 = run(g, g.newPack(), 5, 0.1);
    expect(Math.abs(t5 - (300 * tierDamage(1)) / tierDamage(5))).toBeLessThan(0.5);
  });

  it('does not drain a missing pack or none', () => {
    const g = new Gear();
    expect(g.drain(7, 1, 1)).toBe(false);
    expect(g.drain(null, 1, 1)).toBe(false);
  });

  it('charges only the packs aboard: 60 s and 0.5 kWh for a full charge', () => {
    const g = new Gear();
    const a = g.newPack(0), b = g.newPack(0);
    for (let t = 0; t < T.gear.chargeSeconds; t += 0.5) g.charge(0.5, new Set([a]));
    expect(g.chargeOf(a)).toBeCloseTo(1, 9);
    expect(g.chargeOf(b)).toBe(0);
    expect(g.reserveKWh).toBeCloseTo(T.gear.reserveKWh - T.gear.packKWh, 9);
  });

  it('an empty reserve stops charging, and a charge never passes 1', () => {
    const g = new Gear();
    const a = g.newPack(0.999999);
    g.charge(1000, new Set([a]));
    expect(g.chargeOf(a)).toBe(1);
    const b = g.newPack(0);
    g.reserveKWh = 0.1;
    g.charge(1000, new Set([b]));
    expect(g.chargeOf(b)).toBeCloseTo(0.1 / T.gear.packKWh, 9);
    expect(g.reserveKWh).toBeCloseTo(0, 9);
  });

  it('solar refills the reserve up to its cap', () => {
    const g = new Gear();
    g.reserveKWh = 0;
    g.solar(3600);
    expect(g.reserveKWh).toBeCloseTo(T.gear.solarKW, 9);
    g.solar(1e9);
    expect(g.reserveKWh).toBe(T.gear.reserveKWh);
  });

  it('round-trips through JSON and refuses corrupt input', () => {
    const g = new Gear();
    g.newPack(0.3);
    g.newPack();
    g.reserveKWh = 12;
    const b = Gear.fromJSON(JSON.parse(JSON.stringify(g.toJSON())));
    expect(b.toJSON()).toEqual(g.toJSON());
    expect(() => Gear.fromJSON({ packs: [{ id: 1, charge: 1.2 }], reserveKWh: 1 })).toThrow('Gear is corrupt');
    expect(() => Gear.fromJSON({ packs: [{ id: 1, charge: 1 }, { id: 1, charge: 1 }], reserveKWh: 1 })).toThrow('Gear is corrupt');
    expect(() => Gear.fromJSON({ packs: [], reserveKWh: T.gear.reserveKWh + 1 })).toThrow('Gear is corrupt');
  });
});
```

`tests/game/crew.test.ts` (replace the file):
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Crew } from '../../src/game/crew';
import { Equipment } from '../../src/game/equipment';
import { GRANITE } from '../../src/geology/materials';

const ids = () => {
  let n = 0;
  return () => ++n;
};

describe('crew', () => {
  it('starts each crew member with a kit of their own, and the last death ends the run', () => {
    const c = Crew.start(ids());
    expect(c.left).toBe(T.onFoot.crew);
    const first = c.current()!;
    expect(first.slots.right).toEqual({ id: 'laser1', pack: 1 });
    expect(c.kits[1].slots.right).toEqual({ id: 'laser1', pack: 3 });
    expect(c.die({ x: 1, y: 2, z: 3 })).toBe('next');
    expect(c.bodies[0]).toMatchObject({ x: 1, y: 2, z: 3, onMule: false });
    expect(c.bodies[0].kit).toBe(first);
    expect(c.current()).toBe(c.kits[0]);
    expect(c.die({ x: 4, y: 5, z: 6 })).toBe('over');
    expect(c.left).toBe(0);
    expect(c.current()).toBeNull();
  });

  it('finds the nearest body within reach', () => {
    const c = new Crew([Equipment.dressed(), Equipment.dressed(), Equipment.dressed()]);
    c.die({ x: 0, y: 0, z: 0 });
    c.die({ x: 10, y: 0, z: 0 });
    expect(c.nearBody({ x: 9, y: 0.5, z: 0 }, 2)).toBe(1);
    expect(c.nearBody({ x: 5, y: 0, z: 0 }, 2)).toBe(-1);
  });

  it('round-trips through JSON', () => {
    const c = Crew.start(ids());
    c.current()!.backpack()!.add({ kind: 'block', material: GRANITE }, 2700);
    c.die({ x: 1, y: 2, z: 3 });
    c.bodies[0].onMule = true;
    const b = Crew.fromJSON(JSON.parse(JSON.stringify(c.toJSON())));
    expect(b.left).toBe(1);
    expect(b.bodies[0]).toMatchObject({ x: 1, y: 2, z: 3, onMule: true });
    expect(b.bodies[0].kit.backpack()!.kg()).toBe(2700);
    expect(JSON.stringify(b.toJSON())).toBe(JSON.stringify(c.toJSON()));
    expect(() => Crew.fromJSON({ kits: 'x', bodies: [] })).toThrow('Crew is corrupt');
    expect(() => Crew.fromJSON({ kits: [], bodies: [{ x: 0, y: 0, z: 0, kit: {}, onMule: false }] })).toThrow('Crew is corrupt');
  });
});
```

`tests/game/save.test.ts` (replace the file):
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { density } from '../../src/data/densities';
import { Cargo } from '../../src/game/cargo';
import { Crew } from '../../src/game/crew';
import { ITEM_IDS } from '../../src/data/items';
import { packIdsIn, put, startLocker } from '../../src/game/equipment';
import { Gear } from '../../src/game/gear';
import { Lander } from '../../src/game/lander';
import { Mule } from '../../src/game/mule';
import { Oxygen } from '../../src/game/oxygen';
import { ShipAir } from '../../src/game/shipAir';
import { decodePlayer, encodePlayer, type PlayerRecord } from '../../src/game/save';
import { BASALT, GRANITE, SAND } from '../../src/geology/materials';

const BAD = 'Player record is corrupt';
const blockKg = (m: number) => density(m) * 1000;
const bytes = (o: unknown) => new TextEncoder().encode(JSON.stringify(o));
const json = (r: PlayerRecord) => JSON.parse(new TextDecoder().decode(encodePlayer(r))) as Record<string, unknown>;
const stack = (c: Cargo, item: object) => c.stacks.find((s) => JSON.stringify(s.item) === JSON.stringify(item));

function record(): PlayerRecord {
  const gear = new Gear();
  const crew = Crew.start(() => gear.newPack());
  crew.current()!.backpack()!.add({ kind: 'block', material: GRANITE }, blockKg(GRANITE));
  crew.die({ x: 1, y: 2, z: 3 });
  const locker = startLocker(() => gear.newPack());
  const hold = new Cargo(T.gear.holdKg);
  hold.add({ kind: 'block', material: SAND }, 10);
  const oxygen = new Oxygen();
  oxygen.step(T.onFoot.o2Seconds * 0.85, false);
  gear.packs[0].charge = 0.4;
  const mule = new Mule(4, 5, 6);
  mule.mode = 'stay';
  mule.cargo.add({ kind: 'block', material: BASALT }, 100);
  return {
    v: 3, pad: 1, x: 10.5, y: -20, z: 30, yaw: 1.2, pitch: -0.3, shoulder: true, aboard: false, jet: 0.4,
    // In the order decodePlayer builds a record, so the two print the same.
    gear, hold, locker, mule, crew, oxygen, chargeSize: 3, shipAir: ShipAir.full(),
  };
}

/** A version 2 record: two lasers, four packs (1 loaded, 2 and 3 carried), 10 charges (5 carried), a body. */
function v2(o: Record<string, unknown> = {}): Record<string, unknown> {
  const pack = new Cargo(Infinity);
  pack.add({ kind: 'block', material: GRANITE }, blockKg(GRANITE));
  const body = new Cargo(Infinity);
  body.add({ kind: 'block', material: BASALT }, blockKg(BASALT));
  return {
    v: 2, pad: 1, x: 10.5, y: -20, z: 30, yaw: 1.2, pitch: -0.3, shoulder: true, aboard: false, jet: 0.4,
    gear: {
      lasers: 2, charges: 10, packs: [{ id: 1, charge: 0.4 }, { id: 2, charge: 1 }, { id: 3, charge: 0.7 }, { id: 4, charge: 1 }],
      slots: ['laser', 'charge', null, null], carriedPacks: [2, 3], carriedCharges: 5, loaded: 1, reserveKWh: 42,
    },
    pack: pack.toJSON(), hold: new Cargo(T.gear.holdKg).toJSON(), mule: new Mule(4, 5, 6).toJSON(),
    oxygen: { left: 300, suffocating: 0, warned: 0 },
    crew: { left: 2, bodies: [{ x: 1, y: 2, z: 3, pack: body.toJSON() }] },
    tool: 'laser', tier: 2, chargeSize: 3, ...o,
  };
}

/** A version 1 record as first released: slot inventories for the pack, the hold and each body's pack. */
function inventory(slots: ({ key: string; count: number; tonnes: number; keep: boolean } | null)[], size = slots.length) {
  return { v: 1, size, stack: 100, slots: [...slots, ...Array.from({ length: size - slots.length }, () => null)] };
}
function v1(pack: unknown, hold: unknown, bodyPack: unknown): Record<string, unknown> {
  const { gear: _g, mule: _m, ...rest } = v2();
  return { ...rest, v: 1, pack, hold, crew: { left: 1, bodies: [{ x: 1, y: 2, z: 3, pack: bodyPack }] } };
}

describe('player record', () => {
  it('round-trips version 3: kits, the locker, a body, the mule and the packs', () => {
    const r = record();
    const back = decodePlayer(encodePlayer(r));
    expect(back.v).toBe(3);
    expect(JSON.stringify(back)).toBe(JSON.stringify(r));
    expect(back.crew.bodies[0].kit.backpack()!.kg()).toBeCloseTo(blockKg(GRANITE), 6);
    expect(back.crew.current()!.slots.right).toEqual({ id: 'laser1', pack: 3 });
    expect(back.gear.packs[0].charge).toBe(0.4);
    expect(back.locker.stacks.length).toBe(r.locker.stacks.length);
    expect(back.mule.cargo.kg()).toBe(100);
  });

  it('round-trips the lying drops and the ship’s air', () => {
    const r = record();
    r.drops = [{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0, x: 1.5, y: 10.125, z: -3 }];
    r.shipAir!.breathe(5000);
    const back = decodePlayer(encodePlayer(r));
    expect(back.drops).toEqual(r.drops);
    expect(back.shipAir!.seconds).toBe(r.shipAir!.seconds);
    const { shipAir: _s, ...without } = json(r);
    expect(decodePlayer(bytes(without)).shipAir!.seconds).toBe(ShipAir.full().seconds);
  });

  it('throws on a wrong version, a NaN position, a bad charge size and other bad fields', () => {
    const j = json(record());
    for (const bad of [{ v: 4 }, { x: 'NaN' }, { chargeSize: T.blockDig.chargeMax + 1 }, { pad: -1 }, { aboard: 1 }, { oxygen: null },
      { gear: null }, { locker: null }, { hold: inventory([]) }, { mule: { ...(j.mule as object), mode: 'sit' } }, { crew: { kits: 3 } }]) {
      expect(() => decodePlayer(bytes({ ...j, ...bad }))).toThrow(BAD);
    }
  });

  it('throws when a pack is held twice or is not owned', () => {
    const r = record();
    put(r.locker, { id: 'pack', pack: 3 }); // also in the living crew member's laser
    expect(() => decodePlayer(encodePlayer(r))).toThrow(BAD);
    const s = record();
    put(s.locker, { id: 'pack', pack: 99 });
    expect(() => decodePlayer(encodePlayer(s))).toThrow(BAD);
  });

  it('throws on bytes that are not JSON', () => {
    expect(() => decodePlayer(new Uint8Array([123, 1, 2]))).toThrow(BAD);
  });

  describe('version 2', () => {
    it('puts the laser in the right hand, charges on belt 1, a spare on belt 2, and the rest in the locker', () => {
      const r = decodePlayer(bytes(v2()));
      expect(r.v).toBe(3);
      const kit = r.crew.current()!;
      expect(kit.slots.right).toEqual({ id: 'laser1', pack: 1 });
      expect(kit.slots.belt1).toEqual({ id: 'charge', count: 5 });
      expect(kit.slots.belt2).toEqual({ id: 'pack', pack: 2 });
      expect(['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'].map((s) => kit.slots[s as 'suit']?.id))
        .toEqual(['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1']);
      expect(kit.backpack()!.kg()).toBeCloseTo(blockKg(GRANITE), 6);
      expect(packIdsIn(r.locker).sort()).toEqual([3, 4]);
      expect(stack(r.locker, { kind: 'item', id: 'laser1', pack: null })?.count).toBe(2); // the second laser and the every-tier one
      expect(stack(r.locker, { kind: 'item', id: 'charge' })?.count).toBe(5);
      for (const id of ITEM_IDS) expect(r.locker.stacks.some((s) => s.item.kind === 'item' && s.item.id === id)).toBe(true);
      expect(r.gear.reserveKWh).toBe(42);
      expect(r.gear.chargeOf(1)).toBe(0.4);
      expect(r.oxygen.capacity).toBe(T.onFoot.o2Seconds);
    });

    it('gives the crew still aboard kits of their own and the bodies their backpacks', () => {
      const r = decodePlayer(bytes(v2()));
      expect(r.crew.left).toBe(2);
      expect(r.crew.kits[1].slots.right?.id).toBe('laser1');
      expect(r.gear.packs).toHaveLength(6);
      expect(r.crew.bodies).toHaveLength(1);
      expect(r.crew.bodies[0].kit.slots.suit?.id).toBe('suit1');
      expect(r.crew.bodies[0].kit.backpack()!.kg()).toBeCloseTo(blockKg(BASALT), 6);
      expect(JSON.stringify(decodePlayer(encodePlayer(r)))).toBe(JSON.stringify(r));
    });

    it('keeps a lost crew’s hand items in the locker', () => {
      const r = decodePlayer(bytes(v2({ crew: { left: 0, bodies: [] } })));
      expect(r.crew.left).toBe(0);
      expect(packIdsIn(r.locker).sort()).toEqual([1, 2, 3, 4]);
    });

    it('throws on a bad tool, tier or gear in an old record', () => {
      expect(() => decodePlayer(bytes(v2({ tool: 'borer' })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ tier: 9 })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ gear: { ...(v2().gear as object), loaded: 9 } })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ pack: { v: 1 } })))).toThrow(BAD);
    });
  });

  describe('version 1', () => {
    const landers = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 7, z: -50 }];

    it('converts the original slot inventories with nothing lost', () => {
      const pack = inventory([{ key: `b:${GRANITE}`, count: 40, tonnes: 0, keep: true }, { key: 'o:2', count: 2, tonnes: 3.5, keep: false }], 24);
      const hold = inventory([{ key: `b:${GRANITE}`, count: 5, tonnes: 0, keep: false }, { key: `b:${SAND}`, count: 7, tonnes: 0, keep: false }], 60);
      const body = inventory([{ key: `b:${BASALT}`, count: 9, tonnes: 0, keep: false }, { key: 'o:2', count: 1, tonnes: 0.5, keep: false }], 24);
      const r = decodePlayer(bytes(v1(pack, hold, body)), landers);
      expect(r.v).toBe(3);
      expect(r.crew.current()!.backpack()!.empty()).toBe(true);
      expect(stack(r.hold, { kind: 'block', material: GRANITE })).toMatchObject({ count: 45, kg: 45 * blockKg(GRANITE) });
      expect(stack(r.hold, { kind: 'block', material: SAND })).toMatchObject({ count: 7, kg: 7 * blockKg(SAND) });
      expect(stack(r.hold, { kind: 'ore', slot: 2 })).toMatchObject({ count: 2, kg: 3500 });
      expect(r.hold.stacks.every((s) => !s.keep)).toBe(true);
      const b = r.crew.bodies[0].kit.backpack()!;
      expect(stack(b, { kind: 'block', material: BASALT })).toMatchObject({ count: 9, kg: 9 * blockKg(BASALT) });
      expect(stack(b, { kind: 'ore', slot: 2 })).toMatchObject({ count: 1, kg: 500 });
      expect(r.crew.current()!.slots.right).toEqual({ id: 'laser1', pack: 1 });
      expect(JSON.stringify(decodePlayer(encodePlayer(r)))).toBe(JSON.stringify(r));
    });

    it('puts the mule 3 m beside the lander spawn point of the saved pad, or beside the saved position', () => {
      const r = decodePlayer(bytes(v1(inventory([]), inventory([]), inventory([]))), landers);
      const s = new Lander(landers[1]).spawnPoint();
      expect([r.mule.x, r.mule.y, r.mule.z]).toEqual([s.x + 3, s.y, s.z]);
      const q = decodePlayer(bytes(v1(inventory([]), inventory([]), inventory([]))));
      expect([q.mule.x, q.mule.y, q.mule.z]).toEqual([13.5, -20, 30]);
    });

    it('raises the hold limit rather than drop items', () => {
      const big = inventory([{ key: 'o:1', count: 100, tonnes: 600, keep: false }], 24);
      const r = decodePlayer(bytes(v1(big, inventory([]), inventory([]))), landers);
      expect(r.hold.kg()).toBe(600000);
      expect(decodePlayer(encodePlayer(r)).hold.kg()).toBe(600000);
    });

    it('throws when a version 1 pack is corrupt', () => {
      expect(() => decodePlayer(bytes(v1(inventory([{ key: 'x:1', count: 1, tonnes: 0, keep: false }]), inventory([]), inventory([]))))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v1(inventory([]), null, inventory([]))))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v1(inventory([]), inventory([]), { v: 1 })))).toThrow(BAD);
    });
  });
});
```

Updates: `tests/game/lander.test.ts` adds `expect(new Lander({ x: 0, y: 0, z: 0 }).locker.limitKg).toBe(Infinity);` to the
first test; `tests/game/cargo.test.ts` replaces its `gear(...)` helper with
`const laser = (): ItemKind => ({ kind: 'item', id: 'laser1', pack: null });` and the two `gear('laser')` adds with
`laser()`; `tests/game/mass.test.ts` drops 'weighs gear by its fixed mass' (Task 1 covers items);
`tests/game/pickup.test.ts` names `{ kind: 'item', id: 'pack', pack: 1 }` as `'Battery pack'` instead of the gear kind.

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run tests/game/kitPlay.test.ts tests/game/gear.test.ts tests/game/crew.test.ts tests/game/save.test.ts tests/game/lander.test.ts`
Expected: FAIL.

- [ ] **Step 3: Tuning, keys and the old gear kind**

`src/data/tuning.ts` `gear`: remove `suitLoadN`, `laserKg, packKg, chargeKg`, `toolSlots` and `start` (the suit and
items carry them now). `src/data/keys.ts`:
```ts
  equipment: ['Tab'],
  debug: ['Backquote'],
  belt1: ['Digit1'], belt2: ['Digit2'], belt3: ['Digit3'], belt4: ['Digit4'],
  hands: ['KeyQ'],
  swap: ['KeyR'],
```
(replacing `backpack` and `slot1`..`slot4`; the header comment cites "equipment design, 4"). `src/game/input.ts`
`BLOCK_DEFAULT`: `'backpack'` becomes `'equipment'`. `src/game/mass.ts`: remove `GearKind`, `GEAR_KG` and the
`'gear'` member and case. `src/game/cargo.ts`: remove the `gear` branches of `sameItem` and `fromJSON`.
`src/game/pickup.ts` `itemName`: the last line becomes `return ITEMS[item.id].name;`. `src/game/save.ts` loses the
gear `stackKey` case.

- [ ] **Step 4: `src/game/gear.ts`** (replace the file)

```ts
import { TUNING as T } from '../data/tuning';
import { tierDamage } from '../voxel/damage';

export interface Pack { id: number; charge: number } // 0 to 1

const EPS = 1e-9;

/**
 * The laser's battery packs, wherever they are (an item refers to its pack by id), and the ship's power reserve (gear
 * design, 8). Where tools are carried is the Equipment's business (equipment design, 9).
 */
export class Gear {
  packs: Pack[] = [];
  reserveKWh: number = T.gear.reserveKWh;

  /** A new pack, full unless told; its id. */
  newPack(charge = 1): number {
    const id = this.packs.reduce((m, p) => Math.max(m, p.id), 0) + 1;
    this.packs.push({ id, charge });
    return id;
  }

  private pack(id: number | null | undefined): Pack | undefined {
    return id == null ? undefined : this.packs.find((p) => p.id === id);
  }

  /** A pack's charge, 0 to 1; 0 for no pack. */
  chargeOf(id: number | null | undefined): number {
    return this.pack(id)?.charge ?? 0;
  }

  /** Firing for dt seconds at a tool tier from pack `id`; false when it is empty (or missing). */
  drain(id: number | null | undefined, dt: number, tier: number): boolean {
    const p = this.pack(id);
    if (!p || p.charge <= EPS) return false;
    const rate = tierDamage(tier) / tierDamage(1) / T.gear.packSeconds;
    p.charge = Math.max(0, p.charge - rate * dt);
    return true;
  }

  /** Aboard: the packs aboard (on the crew member and in the locker) below full charge from the reserve. */
  charge(dt: number, aboard: ReadonlySet<number>): void {
    for (const p of this.packs) {
      if (!aboard.has(p.id) || p.charge >= 1 || this.reserveKWh <= 0) continue;
      const d = Math.min(dt / T.gear.chargeSeconds, 1 - p.charge, this.reserveKWh / T.gear.packKWh);
      p.charge = Math.min(1, p.charge + d); // a rounding overshoot must never make a saved record unreadable
      this.reserveKWh = Math.max(0, this.reserveKWh - d * T.gear.packKWh);
    }
  }

  /** Solar panels refill the reserve while landed. */
  solar(dt: number): void {
    this.reserveKWh = Math.min(T.gear.reserveKWh, this.reserveKWh + (T.gear.solarKW * dt) / 3600);
  }

  toJSON(): { packs: Pack[]; reserveKWh: number } {
    return { packs: this.packs.map((p) => ({ ...p })), reserveKWh: this.reserveKWh };
  }

  /** Strict: throws 'Gear is corrupt' on anything a save of this class could not have written. */
  static fromJSON(j: unknown): Gear {
    const bad = (): never => {
      throw new Error('Gear is corrupt');
    };
    const o = j as { packs?: unknown; reserveKWh?: unknown } | null;
    if (!o || typeof o !== 'object' || !Array.isArray(o.packs)) return bad();
    const g = new Gear();
    const ids = new Set<number>();
    g.packs = (o.packs as unknown[]).map((p) => {
      const q = p as { id?: unknown; charge?: unknown } | null;
      if (!q || !Number.isInteger(q.id) || (q.id as number) < 0 || ids.has(q.id as number)) return bad();
      if (typeof q.charge !== 'number' || !(q.charge >= 0 && q.charge <= 1)) return bad();
      ids.add(q.id as number);
      return { id: q.id as number, charge: q.charge };
    });
    if (typeof o.reserveKWh !== 'number' || !(o.reserveKWh >= 0 && o.reserveKWh <= T.gear.reserveKWh)) bad();
    g.reserveKWh = o.reserveKWh as number;
    return g;
  }
}
```

- [ ] **Step 5: `src/game/crew.ts`** (replace the file) and the locker

```ts
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { Equipment } from './equipment';

/** A crew member lost for good, where they fell, with everything they wore and carried (equipment design, 7). */
export interface Body {
  x: number;
  y: number;
  z: number;
  kit: Equipment;
  /** Loaded onto the mule (drawn lying in its bed, its mass in the mule's load). */
  onMule: boolean;
}

/** The crew: a kit for each one still alive (the first is the one on foot), and the bodies of the lost. */
export class Crew {
  readonly bodies: Body[] = [];
  constructor(readonly kits: Equipment[]) {}

  /** A new run: every crew member with the starting kit. */
  static start(newPack: () => number): Crew {
    return new Crew(Array.from({ length: T.onFoot.crew }, () => Equipment.start(newPack)));
  }

  get left(): number {
    return this.kits.length;
  }

  /** The kit of the crew member on foot; null once the run is over. */
  current(): Equipment | null {
    return this.kits[0] ?? null;
  }

  /** The crew member on foot dies at `at` in their kit: 'next' when someone is left, 'over' when the run ends. */
  die(at: Vec3): 'next' | 'over' {
    const kit = this.kits.shift() ?? Equipment.dressed();
    this.bodies.push({ x: at.x, y: at.y, z: at.z, kit, onMule: false });
    return this.kits.length > 0 ? 'next' : 'over';
  }

  /** The index of the nearest body on the ground within `reach` of a point, or −1. */
  nearBody(at: Vec3, reach: number): number {
    let best = -1, bestD = reach;
    this.bodies.forEach((b, i) => {
      if (b.onMule) return;
      const d = Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  toJSON(): { kits: unknown[]; bodies: { x: number; y: number; z: number; kit: unknown; onMule: boolean }[] } {
    return {
      kits: this.kits.map((k) => k.toJSON()),
      bodies: this.bodies.map((b) => ({ x: b.x, y: b.y, z: b.z, kit: b.kit.toJSON(), onMule: b.onMule })),
    };
  }

  static fromJSON(j: unknown): Crew {
    const bad = (): never => {
      throw new Error('Crew is corrupt');
    };
    const o = j as { kits?: unknown; bodies?: unknown } | null;
    if (!o || typeof o !== 'object' || !Array.isArray(o.kits) || !Array.isArray(o.bodies)) return bad();
    try {
      const c = new Crew((o.kits as unknown[]).map((k) => Equipment.fromJSON(k)));
      for (const b of o.bodies as { x?: unknown; y?: unknown; z?: unknown; kit?: unknown; onMule?: unknown }[]) {
        if (![b?.x, b?.y, b?.z].every((v) => typeof v === 'number' && Number.isFinite(v)) || typeof b.onMule !== 'boolean') bad();
        c.bodies.push({ x: b.x as number, y: b.y as number, z: b.z as number, kit: Equipment.fromJSON(b.kit), onMule: b.onMule as boolean });
      }
      return c;
    } catch {
      return bad();
    }
  }
}
```
`src/game/lander.ts`: add `/** The locker: equipment kept aboard (equipment design, 5). */ locker = new Cargo(Infinity);`.

- [ ] **Step 6: `src/game/save.ts`** (replace the file)

```ts
import { TUNING as T } from '../data/tuning';
import type { SavedDrop } from '../voxel/drops';
import { Inventory } from '../voxel/inventory';
import type { Vec3 } from '../voxel/solidity';
import { Cargo, type Stack } from './cargo';
import { Crew } from './crew';
import { Equipment, HAND_SLOTS, everyTier, packIdsIn, put } from './equipment';
import { Gear, type Pack } from './gear';
import { Lander } from './lander';
import { itemKg, type ItemKind } from './mass';
import { Mule } from './mule';
import { Oxygen } from './oxygen';
import { ShipAir } from './shipAir';

/** Everything saved about the on-foot player of one planet. */
export interface PlayerRecord {
  v: 3;
  /** Index into the planet's landing areas. */
  pad: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  shoulder: boolean;
  aboard: boolean;
  jet: number;
  /** Battery packs and the ship's power. */
  gear: Gear;
  hold: Cargo;
  /** The lander locker: equipment kept aboard. */
  locker: Cargo;
  mule: Mule;
  oxygen: Oxygen;
  /** Each living crew member's worn items by slot (the first is on foot), and the bodies with their kit. */
  crew: Crew;
  chargeSize: number;
  /** The drops lying on the planet (they last until taken); missing in records written before drops were kept. */
  drops?: SavedDrop[];
  /** The ship's oxygen reserve; a record written without it decodes with a full one. */
  shipAir?: ShipAir;
}

const CORRUPT = 'Player record is corrupt';
const fail = (): never => {
  throw new Error(CORRUPT);
};

/** JSON in UTF-8. */
export function encodePlayer(r: PlayerRecord): Uint8Array {
  const j = {
    ...r, gear: r.gear.toJSON(), hold: r.hold.toJSON(), locker: r.locker.toJSON(), mule: r.mule.toJSON(),
    oxygen: r.oxygen.toJSON(), crew: r.crew.toJSON(), ...(r.shipAir ? { shipAir: r.shipAir.toJSON() } : {}),
  };
  return new TextEncoder().encode(JSON.stringify(j));
}

const stackKey = (i: ItemKind): string =>
  (i.kind === 'block' ? `b:${i.material}` : i.kind === 'ore' ? `o:${i.slot}` : `i:${i.id}:${i.pack ?? ''}`);

/** Adds `count` items of total mass `kg` to a cargo's stacks, merging with a stack of the same item (no limit check). */
function merge(c: Cargo, item: ItemKind, count: number, kg: number): void {
  const s = c.stacks.find((t) => stackKey(t.item) === stackKey(item));
  if (s) {
    s.count += count;
    s.kg += kg;
  } else c.stacks.push({ item, count, kg, keep: false });
}

/** A cargo from either version 1 shape: the original slot Inventory JSON, or the interim Cargo JSON. */
function oldCargo(j: unknown): Cargo {
  const o = j as { slots?: unknown; stacks?: unknown } | null;
  if (!o || typeof o !== 'object') return fail();
  if (Array.isArray(o.stacks)) return Cargo.fromJSON(j);
  const c = new Cargo(Infinity);
  for (const s of Inventory.fromJSON(j).slots) {
    if (!s) continue;
    const n = Number(s.key.slice(2));
    if (s.key.startsWith('b:')) merge(c, { kind: 'block', material: n }, s.count, s.count * itemKg({ kind: 'block', material: n }));
    else merge(c, { kind: 'ore', slot: n }, s.count, itemKg({ kind: 'ore', slot: n }, s.tonnes));
  }
  return c;
}

/** Version 2's starting gear, as it saved: laser in slot 1 with pack 1, charges in slot 2, pack 2 and 5 charges carried. */
const V2_START = {
  lasers: 1, charges: 10, packs: [{ id: 1, charge: 1 }, { id: 2, charge: 1 }, { id: 3, charge: 1 }],
  slots: ['laser', 'charge', null, null], carriedPacks: [2], carriedCharges: 5, loaded: 1, reserveKWh: T.gear.reserveKWh,
};

/**
 * Version 1 to 2 (gear design): backpack and hold items all go into the hold, body packs become cargo, the gear is the
 * starting kit and the mule starts muleStart beside the lander's spawn point (the saved position without landers).
 */
function v1ToV2(o: Record<string, unknown>, landers: readonly Vec3[] | undefined, pos: Vec3): Record<string, unknown> {
  const pad = o.pad as number;
  const crew = o.crew as { left?: unknown; bodies?: unknown } | null;
  if (!crew || typeof crew !== 'object' || !Array.isArray(crew.bodies)) return fail();
  const bodies = (crew.bodies as { pack?: unknown }[]).map((b) => ({ ...b, pack: oldCargo(b?.pack).toJSON() }));
  const all = new Cargo(Infinity);
  for (const src of [oldCargo(o.pack), oldCargo(o.hold)]) for (const s of src.stacks) merge(all, s.item, s.count, s.kg);
  // Nothing is dropped: a converted hold that would pass the limit has its limit raised to fit what it holds.
  const hold = new Cargo(Math.max(T.gear.holdKg, all.kg()));
  for (const s of all.stacks) hold.stacks.push({ ...s, keep: false } as Stack);
  const at = landers?.[pad] ? new Lander(landers[pad]).spawnPoint() : pos;
  return {
    ...o, gear: V2_START, pack: new Cargo(Infinity).toJSON(), hold: hold.toJSON(),
    mule: new Mule(at.x + T.gear.muleStart, at.y, at.z).toJSON(), crew: { left: crew.left, bodies },
  };
}

interface V2Gear { lasers: number; charges: number; packs: Pack[]; carriedPacks: number[]; carriedCharges: number; loaded: number | null; reserveKWh: number }

/** Version 2's gear, checked as strictly as version 2 read it. */
function v2Gear(j: unknown): V2Gear {
  const o = j as Record<string, unknown> | null;
  const nat = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : fail());
  if (!o || typeof o !== 'object' || !Array.isArray(o.packs) || !Array.isArray(o.slots) || !Array.isArray(o.carriedPacks)) return fail();
  const packs = (o.packs as { id?: unknown; charge?: unknown }[]).map((p) =>
    (p && typeof p.charge === 'number' && p.charge >= 0 && p.charge <= 1 ? { id: nat(p.id), charge: p.charge } : fail()));
  const ids = new Set(packs.map((p) => p.id));
  if (ids.size !== packs.length) fail();
  const loaded = o.loaded === null ? null : nat(o.loaded);
  if (loaded !== null && !ids.has(loaded)) fail();
  const carriedPacks = (o.carriedPacks as unknown[]).map(nat);
  if (carriedPacks.some((id) => !ids.has(id) || id === loaded) || new Set(carriedPacks).size !== carriedPacks.length) fail();
  for (const s of o.slots as unknown[]) if (s !== null && s !== 'laser' && s !== 'charge') fail();
  const reserve = o.reserveKWh;
  if (typeof reserve !== 'number' || !(reserve >= 0 && reserve <= T.gear.reserveKWh)) fail();
  const g = { lasers: nat(o.lasers), charges: nat(o.charges), packs, carriedPacks, carriedCharges: nat(o.carriedCharges), loaded, reserveKWh: reserve as number };
  if (g.carriedCharges > g.charges) fail();
  return g;
}

/**
 * Version 2 to 3 (equipment design, 8): the laser goes into the right hand with its loaded pack, carried charges onto
 * belt 1 and a carried spare pack onto belt 2; tier 1 of the rest is worn and the backpack keeps its contents; every
 * other owned item, and every tier of everything, goes into the locker. The crew still aboard get starting kits;
 * bodies wear tier 1 with their backpack. Nothing is lost.
 */
function fromV2(o: Record<string, unknown>): Pick<PlayerRecord, 'gear' | 'hold' | 'locker' | 'mule' | 'crew'> {
  const g = v2Gear(o.gear);
  const gear = new Gear();
  gear.packs = g.packs.map((p) => ({ ...p }));
  gear.reserveKWh = g.reserveKWh;
  const kit = Equipment.dressed();
  kit.slots.backpack!.contents = Cargo.fromJSON(o.pack);
  const locker = everyTier(new Cargo(Infinity));
  let lasers = g.lasers;
  if (lasers > 0) {
    kit.slots.right = { id: 'laser1', pack: g.loaded };
    lasers--;
  }
  for (let i = 0; i < lasers; i++) put(locker, { id: 'laser1', pack: null });
  if (g.carriedCharges > 0) kit.slots.belt1 = { id: 'charge', count: g.carriedCharges };
  if (g.charges > g.carriedCharges) put(locker, { id: 'charge', count: g.charges - g.carriedCharges });
  const spare = g.carriedPacks[0];
  if (spare !== undefined) kit.slots.belt2 = { id: 'pack', pack: spare };
  const used = new Set([kit.slots.right?.pack, spare]);
  for (const p of g.packs) if (!used.has(p.id)) put(locker, { id: 'pack', pack: p.id });
  const c = o.crew as { left?: unknown; bodies?: unknown } | null;
  if (!c || typeof c !== 'object' || !Number.isInteger(c.left) || (c.left as number) < 0 || !Array.isArray(c.bodies)) return fail();
  const left = c.left as number;
  if (left === 0) for (const s of HAND_SLOTS) {
    const it = kit.slots[s];
    if (it) put(locker, it);
  }
  const crew = new Crew(left > 0 ? [kit, ...Array.from({ length: left - 1 }, () => Equipment.start(() => gear.newPack()))] : []);
  for (const b of c.bodies as { x?: unknown; y?: unknown; z?: unknown; pack?: unknown }[]) {
    if (![b?.x, b?.y, b?.z].every((v) => typeof v === 'number' && Number.isFinite(v))) fail();
    const body = Equipment.dressed();
    body.slots.backpack!.contents = Cargo.fromJSON(b.pack);
    crew.bodies.push({ x: b.x as number, y: b.y as number, z: b.z as number, kit: body, onMule: false });
  }
  return { gear, hold: Cargo.fromJSON(o.hold), locker, mule: Mule.fromJSON(o.mule), crew };
}

/** Every pack an item refers to is owned, and is referred to once. */
function checkPacks(r: Pick<PlayerRecord, 'gear' | 'hold' | 'locker' | 'mule' | 'crew'>): void {
  const owned = new Set(r.gear.packs.map((p) => p.id)), seen = new Set<number>();
  const see = (id: number) => {
    if (seen.has(id) || !owned.has(id)) fail();
    seen.add(id);
  };
  for (const k of [...r.crew.kits, ...r.crew.bodies.map((b) => b.kit)]) k.packIds().forEach(see);
  for (const c of [r.hold, r.locker, r.mule.cargo]) packIdsIn(c).forEach(see);
}

/** Saved drops, checked, the newest maxDrops kept. */
function savedDrops(j: unknown): SavedDrop[] {
  if (!Array.isArray(j)) return fail();
  const fin = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const nat = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
  return (j as Partial<SavedDrop>[]).slice(-T.blockDig.maxDrops).map((d) => {
    if (!d || typeof d !== 'object' || (d.kind !== 'block' && d.kind !== 'ore') || !nat(d.material) || !nat(d.slot)
      || !fin(d.tonnes) || (d.tonnes as number) < 0 || !fin(d.x) || !fin(d.y) || !fin(d.z)) return fail();
    return { kind: d.kind, material: d.material as number, slot: d.slot as number, tonnes: d.tonnes as number, x: d.x as number, y: d.y as number, z: d.z as number };
  });
}

/**
 * Rebuilds a record, checking every field; throws 'Player record is corrupt' on anything wrong. Versions 1 and 2 are
 * converted; `landers` are the planet's landing areas, where a version 1 record's mule is placed.
 */
export function decodePlayer(bytes: Uint8Array, landers?: readonly Vec3[]): PlayerRecord {
  try {
    const o = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown> | null;
    if (!o || typeof o !== 'object' || (o.v !== 1 && o.v !== 2 && o.v !== 3)) return fail();
    const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : fail());
    const bool = (v: unknown): boolean => (typeof v === 'boolean' ? v : fail());
    if (!Number.isInteger(o.pad) || (o.pad as number) < 0) fail();
    if (o.v !== 3) {
      // Fields of the old records that version 3 drops: still checked, as those versions did.
      if (o.tool !== 'laser' && o.tool !== 'charge') fail();
      if (!Number.isInteger(o.tier) || (o.tier as number) < 1 || (o.tier as number) > T.tools.tiers) fail();
    }
    const chargeSize = num(o.chargeSize);
    if (chargeSize < T.blockDig.chargeMin || chargeSize > T.blockDig.chargeMax) fail();
    const x = num(o.x), y = num(o.y), z = num(o.z);
    const own = o.v === 3
      ? { gear: Gear.fromJSON(o.gear), hold: Cargo.fromJSON(o.hold), locker: Cargo.fromJSON(o.locker), mule: Mule.fromJSON(o.mule), crew: Crew.fromJSON(o.crew) }
      : fromV2(o.v === 1 ? v1ToV2(o, landers, { x, y, z }) : o);
    checkPacks(own);
    return {
      v: 3, pad: o.pad as number, x, y, z, yaw: num(o.yaw), pitch: num(o.pitch),
      shoulder: bool(o.shoulder), aboard: bool(o.aboard), jet: num(o.jet), ...own,
      oxygen: Oxygen.fromJSON(o.oxygen), chargeSize,
      shipAir: o.shipAir === undefined ? ShipAir.full() : ShipAir.fromJSON(o.shipAir),
      ...(o.v !== 1 && o.drops !== undefined ? { drops: savedDrops(o.drops) } : {}),
    };
  } catch {
    throw new Error(CORRUPT);
  }
}
```

- [ ] **Step 7: `src/game/kitPlay.ts`**

```ts
import { ITEMS, type ItemId } from '../data/items';
import { BELT, isLaser, type Equipment, type Item } from './equipment';
import type { Kit } from './player';

/**
 * The worn kit in play (equipment design, 2 and 4): the tool the right hand gives the scene, its tier, what the
 * walker gets from the boots and jetpack, what the HUD shows of the hands and belt, and why R or stepping out is
 * refused. Pure, so the session only wires them.
 */

/** One slot as the HUD shows it: the item, a stack's count, a pack's (or a laser's loaded pack's) charge. */
export interface SlotView { id: ItemId; count?: number; charge?: number }
export interface HandsView { right: SlotView | null; left: SlotView | null; belt: (SlotView | null)[] }

export function handTool(it: Item | null): 'laser' | 'charge' | 'fly' {
  if (!it) return 'fly';
  if (isLaser(it.id)) return 'laser';
  return it.id === 'charge' ? 'charge' : 'fly';
}

/** The debug panel's override, else the right hand's laser tier, else 1 (spec 2). */
export function toolTier(kit: Equipment, override: number | null): number {
  return override ?? (kit.stats().toolTier || 1);
}

/** The walker's numbers from the boots and the jetpack, written into `out`. */
export function moveKit(kit: Equipment, out: Kit): Kit {
  const s = kit.stats();
  out.stepUp = s.stepUp;
  out.speed = s.speed;
  out.jetSeconds = s.jetSeconds;
  out.jetLift = s.jetLift;
  return out;
}

export function slotView(it: Item | null, charge: (id: number) => number): SlotView | null {
  if (!it) return null;
  if (it.id === 'charge') return { id: it.id, count: it.count ?? 1 };
  if (it.pack != null) return { id: it.id, charge: charge(it.pack) };
  return { id: it.id };
}

export function handsView(kit: Equipment, charge: (id: number) => number): HandsView {
  return {
    right: slotView(kit.slots.right, charge),
    left: slotView(kit.slots.left, charge),
    belt: BELT.map((s) => slotView(kit.slots[s], charge)),
  };
}

/** Why R loads nothing. */
export function swapRefusal(kit: Equipment, charge: (id: number) => number): string {
  if (!isLaser(kit.slots.right?.id)) return 'No laser in hand';
  return kit.fullestPack(charge) ? 'No pack holds more charge' : 'No battery packs on you';
}

/** Why stepping out is refused (equipment design, 5: the breathing pack and helmet come off only aboard), or null. */
export function stepOutRefusal(kit: Equipment): string | null {
  const s = kit.slots;
  return s.suit && s.helmet && s.breath ? null : 'Put on a suit, a helmet and a breathing pack to step out';
}

/** "Laser 2", "Charge × 4", "Battery pack 63%": a slot's short text until pictures replace it. */
export function slotText(v: SlotView | null): string {
  if (!v) return '';
  const name = ITEMS[v.id].name;
  if (v.count !== undefined) return `${name} × ${v.count}`;
  return v.id === 'pack' && v.charge !== undefined ? `${name} ${Math.round(v.charge * 100)}%` : name;
}
```
(`slotText` is used by the HUD only in this task; Task 5 removes it with its call.)

- [ ] **Step 8: The session, HUD and page**

`src/game/session.ts`:
- Imports: drop `GearKind` and `routePickup`'s old check fields; add `Equipment, BELT, HAND_SLOTS, packIdsIn,
  startLocker` from `./equipment`, `ITEMS` from `../data/items`, `BASE_KIT, type Kit` from `./player`, and
  `handTool, handsView, moveKit, stepOutRefusal, swapRefusal, toolTier, type HandsView` from `./kitPlay`.
- Module constants: `const NO_KIT = new Equipment();` (the kit after the last death), `const NO_BAG = new Cargo(0);`
  (no backpack: nothing goes in), `const BELT_KEYS: readonly Action[] = ['belt1', 'belt2', 'belt3', 'belt4'];`
  replacing `SLOT_KEYS`; delete `GEAR_NAME`, `newPack` and the `EquipState` interface.
- Fields: remove `pack`, `slot`, `tool`, `tier`; `gear = new Gear()`; `crew = new Crew([])` (`begin` always sets the
  real crew; a field initializer must not call `this.gear`, which is declared after it); add
```ts
  /** The debug panel's tool tier; null: the laser in hand sets it (equipment design, 2). Not saved. */
  tierOverride: number | null = null;
  /** The walker's boots and jetpack, refreshed when the kit changes. */
  private readonly walkKit: Kit = { ...BASE_KIT };
  /** Ids of the packs aboard (on the crew member and in the locker), which charge; rebuilt when stale. */
  private readonly packsAboard = new Set<number>();
  private packsStale = true;
  private readonly chargeOf = (id: number): number => this.gear.chargeOf(id);

  /** The kit of the crew member on foot (equipment design, 1). */
  get kit(): Equipment {
    return this.crew.current() ?? NO_KIT;
  }

  get tier(): number {
    return toolTier(this.kit, this.tierOverride);
  }

  /** The worn backpack's contents, or an empty one that takes nothing. */
  private bag(): Cargo {
    return this.kit.backpack() ?? NO_BAG;
  }

  /** The pack loaded in the right hand's laser, or null. */
  private loadedPack(): number | null {
    const r = this.kit.slots.right;
    return r && handTool(r) === 'laser' ? r.pack ?? null : null;
  }

  private laserCharge(): number {
    return this.gear.chargeOf(this.loadedPack());
  }

  /** After any change of kit: the walker's numbers, the tank's size, the load and the tool in hand follow it. */
  private refreshKit(): void {
    moveKit(this.kit, this.walkKit);
    this.oxygen.setCapacity(this.kit.stats().airSeconds);
    this.loadKg = -1;
    this.packsStale = true;
    this.applyHand();
  }

  /** Gives the scene the right hand's tool and its tier. */
  private applyHand(): void {
    this.firing = false;
    this.scene.setFiring(false);
    this.scene.setTool(handTool(this.kit.slots.right));
    this.scene.setTier(this.tier);
  }
```
  and replace `hand()` and `applySlot()` with these (every `this.hand() === 'laser'` becomes
  `handTool(this.kit.slots.right) === 'laser'`).
- `begin`: the saved branch takes `this.lander.locker = r.locker` and drops `pack`, `tool`, `tier`; the new branch is
  `this.gear = new Gear(); this.crew = Crew.start(() => this.gear.newPack()); this.lander.locker = startLocker(() =>
  this.gear.newPack());` (drop `this.pack = newPack()`, `this.gear = Gear.start()`, `this.tool`, `this.tier`). Both set
  `this.tierOverride = null`. The slot lines after them go; `batteryWarned` reads `this.laserCharge()`;
  `this.selected = this.bag().materials()[0] ?? 0`. After `s.open(...)`, `this.applySlot(); s.setTier(this.tier);`
  becomes `this.refreshKit();`.
- `setTier(n: number | null)`: `this.tierOverride = n === null ? null : Math.max(1, Math.min(T.tools.tiers,
  Math.round(n))); this.applyHand();` (no save). Delete `setSlot` and `setSpares`; `toggleKeep` uses `this.bag()`.
- `press`:
```ts
    const n = BELT_KEYS.indexOf(a);
    if (n >= 0) {
      this.kit.beltKey(n);
      this.kitChanged();
      return;
    }
    switch (a) {
      // ...
      case 'hands':
        this.kit.swapHands();
        this.kitChanged();
        break;
      case 'equipment':
        this.onPanel();
        break;
```
  with
```ts
  /** The kit changed: a swap under way stops, everything that follows the kit refreshes, and it is saved. */
  private kitChanged(): void {
    this.swapLeft = 0;
    this.refreshKit();
    this.dirty = true;
  }
```
- `onPanel: () => void = () => {};` (one panel now); `clickCockpit`'s equip line calls `this.onPanel()`.
- `fire`: the laser branch tests `this.laserCharge() <= EMPTY`; the charge branch is
```ts
    } else if (g === 'charge') {
      if (this.scene.useTool(O.chargeReach) && this.kit.useCharge()) {
        this.dirty = true;
        if (!this.kit.slots.right) this.kitChanged(); // the last charge: the hand is empty
      }
    }
```
  where `const g = handTool(this.kit.slots.right);`.
- `startSwap`: `if (!this.kit.canSwapPack(this.chargeOf)) { this.onMessage(swapRefusal(this.kit, this.chargeOf), true); return; }`.
- `pickup`:
```ts
    const kit = this.kit, bag = kit.backpack(), limit = this.suitLimit();
    const route = routePickup({
      kg, suitFreeKg: limit - kit.carriedKg(), suitLimitKg: limit, muleNear: this.muleNear(), muleFreeKg: cargo.free(),
      muleLimitKg: cargo.limitKg, hasPack: !!bag, packFreeKg: kit.backpackFree(),
    });
    if (route === 'pack' || route === 'mule') {
      const into = route === 'pack' ? bag! : cargo;
      // ... as before
    }
    const m = pickupMessage(route, itemName(item, p.meta.geology.commodities), cargo.kg(), cargo.limitKg, kg,
      bag ? { kg: bag.kg(), limitKg: kit.stats().backpackKg } : undefined);
```
  with `private suitLimit(): number { return this.planet ? suitLimitKg(typeOf(this.planet).gravity, this.kit.stats().loadN) : Infinity; }`;
  `suitKg()` returns `this.kit.carriedKg()`; `suitFreeKg()` is `this.suitLimit() - this.suitKg()`; every other
  `suitLimitKg(..., G.suitLoadN)` call becomes `this.suitLimit()`, and `loadEffect(kg, type.gravity, G.suitLoadN)`
  becomes `loadEffect(kg, type.gravity, this.kit.stats().loadN)`.
- `place`, `fixSelected`, `cycleMaterial`, `hud().pack` and `selected` use `this.bag()` for `this.pack`.
- `board`: aboard, `const why = stepOutRefusal(this.kit); if (why) { this.onMessage(why, true); return; }` before
  `this.startFade('leave')`. The body branch takes from the body's backpack:
```ts
    const from = this.crew.bodies[i].kit.backpack();
    if (!from || from.empty()) {
      this.onMessage('The body has nothing left');
      return;
    }
    if (!this.kit.backpack()) {
      this.onMessage('No backpack: nothing can be picked up into it', true);
      return;
    }
    const r = moveUpTo(from, this.bag(), Math.min(this.suitFreeKg(), this.kit.backpackFree()));
    if (!r.moved) this.onMessage('No room on you for it', true);
    else this.onMessage(`Took ${r.moved} items from the body${r.left ? '; no room for the rest' : ''}`);
```
- `enter`: `this.lander.unload(this.bag())`; set `this.packsStale = true`.
- `die`: `const outcome = this.crew.die({ x: this.chest.x, y: this.chest.y, z: this.chest.z });` (no pack); the next
  crew member gets `this.oxygen = new Oxygen(); this.refreshKit(); this.oxygen.refill();` in place of
  `this.oxygen.refill()`.
- `walk`: `pl.step(dt, moveInput(...), env, this.solid, this.load, this.walkKit)`; the step-up eye clamp uses
  `this.walkKit.stepUp` for `O.stepUp`.
- `stepGear`:
```ts
    g.solar(dt);
    if (this.aboard) {
      if (this.packsStale) {
        this.packsStale = false;
        this.packsAboard.clear();
        for (const id of this.kit.packIds()) this.packsAboard.add(id);
        for (const id of packIdsIn(this.lander.locker)) this.packsAboard.add(id);
      }
      g.charge(dt, this.packsAboard);
    }
    if (this.swapLeft > 0) {
      this.swapLeft -= dt;
      if (this.swapLeft <= 0) {
        this.swapLeft = 0;
        if (this.kit.swapPack(this.chargeOf) !== null) {
          this.dirty = true;
          this.onMessage(`Laser pack swapped: ${Math.round(this.laserCharge() * 100)}%`);
        }
        this.batteryWarned = this.laserCharge() <= G.batteryWarn;
      }
    }
    if (this.laserCharge() > G.batteryWarn) this.batteryWarned = false;
    let powered = this.swapLeft <= 0 && this.laserCharge() > EMPTY;
    const s = this.scene, laser = handTool(this.kit.slots.right) === 'laser';
    if (powered && this.firing && laser && this.active() && s.aimed() && s.aimedBlock()?.exists) {
      powered = g.drain(this.loadedPack(), dt, this.tier);
      const c = this.laserCharge();
      if (c <= G.batteryWarn && c > EMPTY && !this.batteryWarned) {
        this.batteryWarned = true;
        this.onMessage(`Laser battery ${Math.round(G.batteryWarn * 100)}%`, true);
      }
    }
    if (this.firing && laser && this.swapLeft <= 0 && this.laserCharge() <= EMPTY) this.emptyNote();
    s.setToolPowered(powered);
```
- `screenState`: `packs` lists the packs aboard or on you other than the loaded one,
  `where: where[onMe.has(k.id) ? 'spare' : 'lander']` with `const onMe = new Set(this.kit.packIds())` and only ids in
  `onMe` or `packIdsIn(this.lander.locker)`; `laserCharge: this.laserCharge()`; `slots: BELT.map((b) => {
  const it = this.kit.slots[b]; return it ? ITEMS[it.id].name : null; })`; `spares: { packs: onMe.size -
  (this.loadedPack() !== null ? 1 : 0), charges: HAND_SLOTS.reduce((n, h) => n + (this.kit.slots[h]?.id === 'charge'
  ? this.kit.slots[h]!.count ?? 0 : 0), 0) }`.
- `HudState`: replace `slots`, `slot` and `chargesCarried` with `hands: HandsView` and drop `equip`; `hud()` sets
  `hands: handsView(this.kit, this.chargeOf)` and `battery: this.laserCharge()`. Delete `equipState`.
- `record()`: `v: 3`, `hold: this.lander.hold, locker: this.lander.locker`, no `pack`, `tool` or `tier`.
- `debugBattery`: sets the charge of `this.loadedPack()`.

`src/game/hud.ts`:
- The slot row becomes six slots labelled `R`, `L`, `1`..`4` (right hand, left hand, belt), built from
  `['R', 'L', '1', '2', '3', '4']`; `update` fills them with `slotText` (import from `./kitPlay`) from
  `[s.hands.right, s.hands.left, ...s.hands.belt]`, toggles `empty`, and marks `R` `chosen`.
- The tool line: `const r = s.hands.right;` then `r && r.id.startsWith('laser') ? \`Laser tier ${s.tier}\` :
  r?.id === 'charge' ? \`Charges (${r.count}) size ${s.chargeSize}, tier ${s.tier}\` : 'Hands free'`.
- Remove the equipment panel: `EquipEls`, `buildEquip`, `syncEquip`, `equipPanel`, `equipButton`, `onSlot`,
  `onSpares`, the `GearKind` import and the `EquipState` import. `togglePanel()` takes no argument and opens the
  backpack list; `isOpen()` and `closePanel()` cover it alone; the boarding close stays. `KEYS.backpack` becomes
  `KEYS.equipment`. The prompt near a body reads `E: take from the backpack`.

`src/main.ts`: `session.onPanel = () => hud.togglePanel();`; delete the `hud.onSlot` and `hud.onSpares` lines; the
debug tier select gets a first option `<option value="">Laser</option>` and
```ts
  tier.onchange = () => session.setTier(tier.value ? Number(tier.value) : null);
  // in onDebug:
    tier.value = session.tierOverride === null ? '' : String(session.tierOverride);
```

- [ ] **Step 9: Run until green**

Run: `npx vitest run tests/game/kitPlay.test.ts tests/game/gear.test.ts tests/game/crew.test.ts tests/game/save.test.ts tests/game/lander.test.ts tests/game/cargo.test.ts tests/game/mass.test.ts tests/game/pickup.test.ts`
Expected: PASS. Then `npx tsc --noEmit`, `npm test` and `npm run build`: PASS.

- [ ] **Step 10: Quick look in the browser** (`npm run dev`, a planet, a pad): keys 1 to 4 and Q change the
  hand, R swaps a pack, the laser digs at tier 1, a saved run from before this task loads with nothing lost.

- [ ] **Step 11: Commit**

```bash
git add src/data/tuning.ts src/data/keys.ts src/game/mass.ts src/game/cargo.ts src/game/pickup.ts src/game/gear.ts src/game/crew.ts src/game/lander.ts src/game/save.ts src/game/kitPlay.ts src/game/input.ts src/game/hud.ts src/game/session.ts src/main.ts tests/game/kitPlay.test.ts tests/game/gear.test.ts tests/game/crew.test.ts tests/game/save.test.ts tests/game/lander.test.ts tests/game/cargo.test.ts tests/game/mass.test.ts tests/game/pickup.test.ts
git commit -m "feat(game): player record version 3; play from the worn kit, hands and belt"
```

---

### Task 4: Item models and the jointed figure

Spec section 6 (all but first person). Ports the approved mockup's `BUILD` builders, `SUITS` styles and `figure()`
into typed code with shared materials, adds the poses, and replaces the capsule astronaut and the capsule body.

**Files:** create `src/game/itemModels.ts`, `src/game/figurePose.ts`, `src/game/figure.ts`, `src/game/astronaut.ts`;
modify `src/data/tuning.ts` (add `figure` from the Tuning section), `src/scene/planetScene.ts` (`detachObject`),
`src/game/landerModel.ts` (delete `buildAstronaut` and `buildBody`), `src/game/session.ts`; tests
`tests/game/figurePose.test.ts`, `tests/game/itemModels.test.ts`, `tests/game/figure.test.ts`,
`tests/game/astronaut.test.ts`.

**Interfaces**

Consumes: `ITEMS`, `ItemId` (Task 1); `Look`, `SlotId`, `SLOT_IDS`, `BELT` (Task 1); `Player.jetting` (Task 2);
`Equipment.look()`, `Crew.bodies` with `kit` (Task 3).

Produces:
```ts
// itemModels.ts
export const COLOURS: { dark: number; metal: number; skin: number; hair: number; flame: number };
export class ModelMaterials {
  get(color: number, o?: { metal?: number; rough?: number; glow?: boolean }): THREE.MeshStandardMaterial;
  size(): number; dispose(): void;
}
export interface SuitLook { suit: number; trim: number; trimMetal: number; joint: number; r: number; bands: boolean; armour: boolean; segments: boolean }
export const SUIT_LOOKS: Readonly<Record<0 | 1 | 2 | 3, SuitLook>>;
export function part(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x?: number, y?: number, z?: number): THREE.Mesh;
export function buildBoot(t: number, m: ModelMaterials): THREE.Group;
export function buildJet(t: number, m: ModelMaterials, k?: number): THREE.Group;   // children named 'flame', hidden
export function buildItem(id: ItemId, m: ModelMaterials, k?: number): THREE.Group | null; // null for suits (the figure is their model)
export function disposeGeometry(o: THREE.Object3D): void;
// figurePose.ts
export interface PoseInput { time: number; phase: number; speed: number; onGround: boolean; jetting: boolean; firing: boolean;
  aim: number; right: boolean; left: boolean; dead: boolean }
export interface ArmJoints { up: number; out: number; fore: number }
export interface LegJoints { hip: number; knee: number }
export interface Joints { lie: number; breathe: number; torso: number; head: number; armR: ArmJoints; armL: ArmJoints;
  legR: LegJoints; legL: LegJoints; flame: number }
export function newJoints(): Joints;
export class Gait { phase: number; step(dt: number, speed: number): number }
export function poseJoints(p: PoseInput, out?: Joints): Joints;
export const DEAD: Readonly<Joints>;
// figure.ts
export interface Limb { pivot: THREE.Group; end: THREE.Group }
export interface Figure { root: THREE.Group; body: THREE.Group; hips: THREE.Group; torso: THREE.Group; head: THREE.Group;
  arms: { right: { up: Limb; low: Limb }; left: { up: Limb; low: Limb } };
  legs: { right: { up: Limb; low: Limb }; left: { up: Limb; low: Limb } };
  anchors: Record<SlotId, { obj: THREE.Object3D; at: THREE.Vector3 }>;
  muzzle: THREE.Object3D | null; flames: THREE.Object3D[]; look: Look }
export function buildFigure(look: Look, m: ModelMaterials): Figure;
export function applyPose(f: Figure, j: Readonly<Joints>): void;
// astronaut.ts
export interface FigureState { x: number; y: number; z: number; yaw: number; speed: number; onGround: boolean;
  jetting: boolean; firing: boolean; aim: number; time: number }
export class Astronaut {
  constructor(add: (o: THREE.Object3D, key: string) => void, detach: (o: THREE.Object3D) => void, mats: ModelMaterials);
  figure: Figure | null; visible: boolean;
  setLook(look: Look): void; update(dt: number, s: Readonly<FigureState>): void;
  muzzle(out: THREE.Vector3): boolean; dispose(): void;
}
export class BodyMarks {
  constructor(add: (o: THREE.Object3D, key: string) => void, detach: (o: THREE.Object3D) => void, mats: ModelMaterials);
  set(bodies: readonly { x: number; y: number; z: number; look: Look }[]): void; dispose(): void;
}
// planetScene.ts
PlanetScene.prototype.detachObject(o: THREE.Object3D): void;   // out of the scene, geometry freed, materials kept
```

- [ ] **Step 1: Write the failing tests**

`tests/game/figurePose.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DEAD, Gait, poseJoints, type PoseInput } from '../../src/game/figurePose';

const F = T.figure, O = T.onFoot;
const base: PoseInput = { time: 0, phase: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, right: false, left: false, dead: false };
const maxHip = (speed: number) => {
  let m = 0;
  for (let k = 0; k < 40; k++) m = Math.max(m, Math.abs(poseJoints({ ...base, speed, phase: k / 40 }).legR.hip));
  return m;
};

describe('figure poses', () => {
  it('stands still breathing', () => {
    const a = poseJoints({ ...base, time: F.breathePeriod / 4 }), b = poseJoints({ ...base, time: (3 * F.breathePeriod) / 4 });
    expect(a.legR.hip).toBe(0);
    expect(a.armR.up).toBe(0);
    expect(a.breathe).toBeCloseTo(F.breathe, 9);
    expect(b.breathe).toBeCloseTo(-F.breathe, 9);
  });

  it('swings the legs against each other, wider running than walking', () => {
    const w = poseJoints({ ...base, speed: O.walk, phase: 0.25 });
    expect(w.legR.hip).toBeCloseTo(F.legSwing, 9);
    expect(w.legL.hip).toBeCloseTo(-F.legSwing, 9);
    expect(w.armR.up).toBeLessThan(0); // the right arm swings back as the right leg comes forward
    expect(maxHip(O.run)).toBeCloseTo(F.runLegSwing, 2);
    expect(maxHip(O.walk / 2)).toBeCloseTo(F.legSwing / 2, 2);
  });

  it('holds items forward and raises the right arm to the aim while firing', () => {
    const h = poseJoints({ ...base, right: true });
    expect(h.armR).toMatchObject({ up: F.holdUpper, fore: F.holdFore });
    const f = poseJoints({ ...base, right: true, firing: true, aim: 0.3 });
    expect(f.armR.up).toBeCloseTo(F.fireArm + 0.3, 9);
    expect(f.armR.fore).toBe(0);
    expect(poseJoints({ ...base, firing: true }).armR.up).toBe(0); // nothing in hand: nothing to raise
  });

  it('tucks the knees in a jump and hangs the legs under the jetpack, with a flame', () => {
    const j = poseJoints({ ...base, onGround: false });
    expect(j.legR.knee).toBeCloseTo(-F.jumpTuck, 9);
    expect(j.flame).toBe(0);
    const p = poseJoints({ ...base, onGround: false, jetting: true });
    expect(p.flame).toBe(1);
    expect(p.legR.hip).toBeLessThan(0);
  });

  it('lies dead on its back', () => {
    expect(poseJoints({ ...base, dead: true, speed: 5 }).lie).toBeCloseTo(Math.PI / 2, 9);
    expect(DEAD.lie).toBeCloseTo(Math.PI / 2, 9);
    expect(DEAD.legR.hip).toBe(0);
  });

  it('keeps one stride per cycle, longer running', () => {
    const g = new Gait();
    for (let i = 0; i < 100; i++) g.step(F.stride / O.walk / 100, O.walk);
    expect(Math.min(g.phase, 1 - g.phase)).toBeLessThan(1e-6);
    const r = new Gait();
    r.step(F.runStride / O.run / 2, O.run);
    expect(r.phase).toBeCloseTo(0.5, 6);
  });
});
```

`tests/game/itemModels.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_IDS } from '../../src/data/items';
import { ModelMaterials, buildItem, disposeGeometry } from '../../src/game/itemModels';

const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((c) => c instanceof THREE.Mesh && out.push(c));
  return out;
};

describe('item models', () => {
  it('builds every item but the suits (the figure draws those)', () => {
    const m = new ModelMaterials();
    for (const id of ITEM_IDS) {
      const g = buildItem(id, m);
      if (ITEMS[id].slot === 'suit') expect(g).toBeNull();
      else expect(meshes(g!).length).toBeGreaterThan(0);
    }
  });

  it('gives a laser a muzzle at its far end and a jetpack hidden flames', () => {
    const m = new ModelMaterials();
    const laser = buildItem('laser3', m)!;
    const tip = laser.getObjectByName('muzzle')!;
    expect(tip.position.z).toBeLessThan(-0.3);
    const jet = buildItem('jet2', m)!;
    const flames: THREE.Object3D[] = [];
    jet.traverse((c) => c.name === 'flame' && flames.push(c));
    expect(flames).toHaveLength(2);
    expect(flames.every((f) => !f.visible)).toBe(true);
  });

  it('shares materials: a second build adds none, and all are flat-shaded standard', () => {
    const m = new ModelMaterials();
    for (const id of ITEM_IDS) buildItem(id, m);
    const n = m.size();
    for (const id of ITEM_IDS) buildItem(id, m);
    expect(m.size()).toBe(n);
    const mats = new Set(meshes(buildItem('helmet3', m)!).map((x) => x.material as THREE.MeshStandardMaterial));
    for (const mat of mats) {
      expect(mat).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(mat.flatShading).toBe(true);
    }
  });

  it('frees geometry without touching shared materials', () => {
    const m = new ModelMaterials();
    const g = buildItem('boots2', m)!;
    let freed = 0;
    for (const x of meshes(g)) x.geometry.addEventListener('dispose', () => freed++);
    const mat = meshes(g)[0].material as THREE.Material;
    let matFreed = false;
    mat.addEventListener('dispose', () => (matFreed = true));
    disposeGeometry(g);
    expect(freed).toBe(meshes(g).length);
    expect(matFreed).toBe(false);
    m.dispose();
    expect(matFreed).toBe(true);
    expect(m.size()).toBe(0);
  });
});
```

`tests/game/figure.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SLOT_IDS, type Look } from '../../src/game/equipment';
import { applyPose, buildFigure } from '../../src/game/figure';
import { DEAD } from '../../src/game/figurePose';
import { ModelMaterials } from '../../src/game/itemModels';

const kit: Look = { suit: 'suit1', helmet: 'helmet1', breath: 'breath1', jet: 'jet1', backpack: 'backpack1', boots: 'boots1', right: 'laser1', belt1: 'charge' };
const size = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());

describe('figure', () => {
  it('stands about 1.8 m in every suit, and with no suit', () => {
    const m = new ModelMaterials();
    for (const suit of [undefined, 'suit1', 'suit2', 'suit3'] as const) {
      const f = buildFigure({ suit }, m);
      f.root.updateMatrixWorld(true);
      const s = size(f.root);
      expect(s.y).toBeGreaterThan(1.75);
      expect(s.y).toBeLessThan(1.95);
    }
  });

  it('has an anchor for every slot, a muzzle with a laser in the right hand, and jet flames', () => {
    const m = new ModelMaterials();
    const f = buildFigure(kit, m);
    expect(Object.keys(f.anchors).sort()).toEqual([...SLOT_IDS].sort());
    expect(f.muzzle).not.toBeNull();
    expect(f.flames).toHaveLength(2);
    expect(buildFigure({ suit: 'suit2' }, m).muzzle).toBeNull();
  });

  it('draws the suits differently: more parts for armour and segments', () => {
    const m = new ModelMaterials();
    const count = (look: Look) => {
      let n = 0;
      buildFigure(look, m).root.traverse((c) => c instanceof THREE.Mesh && n++);
      return n;
    };
    expect(count({ suit: 'suit2' })).toBeGreaterThan(count({ suit: 'suit1' }) - 2);
    expect(count({ suit: 'suit3' })).toBeGreaterThan(count({}));
  });

  it('shares materials between figures and lies flat when dead', () => {
    const m = new ModelMaterials();
    buildFigure(kit, m);
    const n = m.size();
    const f = buildFigure(kit, m);
    expect(m.size()).toBe(n);
    applyPose(f, DEAD);
    f.root.updateMatrixWorld(true);
    expect(size(f.root).y).toBeLessThan(0.7);
  });
});
```

`tests/game/astronaut.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Astronaut, BodyMarks, type FigureState } from '../../src/game/astronaut';
import { ModelMaterials } from '../../src/game/itemModels';

const scene = () => {
  const s = new THREE.Scene();
  return { s, add: (o: THREE.Object3D) => void s.add(o), detach: (o: THREE.Object3D) => void s.remove(o) };
};
const st: FigureState = { x: 5, y: 1, z: -2, yaw: 0.5, speed: 4, onGround: true, jetting: false, firing: false, aim: 0, time: 0 };

describe('astronaut', () => {
  it('rebuilds only when the look changes, keeping its visibility', () => {
    const { s, add, detach } = scene();
    const a = new Astronaut(add, detach, new ModelMaterials());
    a.setLook({ suit: 'suit1' });
    const first = a.figure;
    a.visible = false;
    a.setLook({ suit: 'suit1' });
    expect(a.figure).toBe(first);
    a.setLook({ suit: 'suit2', right: 'laser2' });
    expect(a.figure).not.toBe(first);
    expect(a.figure!.root.visible).toBe(false);
    expect(s.children).toHaveLength(1);
  });

  it('stands where it is told and gives the held laser muzzle', () => {
    const { add, detach } = scene();
    const a = new Astronaut(add, detach, new ModelMaterials());
    a.setLook({ suit: 'suit1', right: 'laser1' });
    a.update(1 / 60, st);
    expect(a.figure!.root.position.toArray()).toEqual([5, 1, -2]);
    const m = new THREE.Vector3();
    expect(a.muzzle(m)).toBe(true);
    expect(m.y).toBeGreaterThan(1.5);
    a.setLook({ suit: 'suit1' });
    expect(a.muzzle(m)).toBe(false);
  });

  it('lays out one mark per body and clears them', () => {
    const { s, add, detach } = scene();
    const b = new BodyMarks(add, detach, new ModelMaterials());
    b.set([{ x: 0, y: 0, z: 0, look: { suit: 'suit3' } }, { x: 4, y: 0, z: 0, look: {} }]);
    expect(s.children).toHaveLength(2);
    b.set([]);
    expect(s.children).toHaveLength(0);
    b.dispose();
  });
});
```

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run tests/game/figurePose.test.ts tests/game/itemModels.test.ts tests/game/figure.test.ts tests/game/astronaut.test.ts`
Expected: FAIL (modules missing).

- [ ] **Step 3: Add the `figure` tuning** from the Tuning section.

- [ ] **Step 4: `src/game/figurePose.ts`**

```ts
import { TUNING as T } from '../data/tuning';

/**
 * The astronaut's poses (equipment design, 6) as joint angles, without Three.js. Angles are radians about each joint's
 * own x axis (positive swings the limb forward, toward the figure's −z front) and, for `out`, about z away from the
 * side. `lie` turns the whole figure onto its back; `breathe` lifts the chest in metres; `flame` is the jet flame's
 * share of its length.
 */
const F = T.figure, O = T.onFoot;
const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export interface PoseInput {
  /** Seconds, for breathing. */
  time: number;
  /** Where in the stride, 0 to 1 (a Gait keeps it). */
  phase: number;
  /** Horizontal speed, m/s. */
  speed: number;
  onGround: boolean;
  jetting: boolean;
  firing: boolean;
  /** The view's pitch, radians up: the firing arm follows it. */
  aim: number;
  /** Something is held in the right or left hand. */
  right: boolean;
  left: boolean;
  dead: boolean;
}

export interface ArmJoints { up: number; out: number; fore: number }
export interface LegJoints { hip: number; knee: number }
export interface Joints {
  lie: number; breathe: number; torso: number; head: number;
  armR: ArmJoints; armL: ArmJoints; legR: LegJoints; legL: LegJoints;
  flame: number;
}

export function newJoints(): Joints {
  return {
    lie: 0, breathe: 0, torso: 0, head: 0, flame: 0,
    armR: { up: 0, out: 0, fore: 0 }, armL: { up: 0, out: 0, fore: 0 }, legR: { hip: 0, knee: 0 }, legL: { hip: 0, knee: 0 },
  };
}

const arm = (a: ArmJoints, up: number, out: number, fore: number) => {
  a.up = up;
  a.out = out;
  a.fore = fore;
};
const leg = (l: LegJoints, hip: number, knee: number) => {
  l.hip = hip;
  l.knee = knee;
};

/** The stride's phase, moved on by the distance walked: one cycle per stride, longer strides when running. */
export class Gait {
  phase = 0;

  step(dt: number, speed: number): number {
    const run = clamp01((speed - O.walk) / (O.run - O.walk));
    const stride = F.stride + (F.runStride - F.stride) * run;
    this.phase = (this.phase + (Math.max(0, speed) * dt) / stride) % 1;
    return this.phase;
  }
}

/** The joint angles for a moment, written into `out` (nothing is allocated when it is given). */
export function poseJoints(p: PoseInput, out: Joints = newJoints()): Joints {
  const j = out;
  j.lie = 0;
  j.torso = 0;
  j.head = 0;
  j.flame = 0;
  if (p.dead) {
    j.lie = Math.PI / 2;
    j.breathe = 0;
    arm(j.armR, 0, F.deadArms, 0);
    arm(j.armL, 0, F.deadArms, 0);
    leg(j.legR, 0, 0);
    leg(j.legL, 0, 0);
    return j;
  }
  j.breathe = F.breathe * Math.sin((TAU * p.time) / F.breathePeriod);
  // The legs' cycle, as wide as the speed: walking, running, and at rest standing still.
  const moving = p.onGround ? clamp01(p.speed / O.walk) : 0;
  const run = clamp01((p.speed - O.walk) / (O.run - O.walk));
  const swing = (F.legSwing + (F.runLegSwing - F.legSwing) * run) * moving;
  const s = Math.sin(TAU * p.phase), c = Math.cos(TAU * p.phase);
  const bend = F.knee * (swing / F.runLegSwing);
  leg(j.legR, swing * s, -bend * Math.max(0, c));
  leg(j.legL, -swing * s, -bend * Math.max(0, -c));
  j.torso = F.runLean * run * moving;
  if (!p.onGround) {
    if (p.jetting) {
      leg(j.legR, -F.jetLegs, -F.jetLegs);
      leg(j.legL, -F.jetLegs * 0.6, -F.jetLegs);
      j.flame = 1;
    } else {
      leg(j.legR, F.jumpTuck / 2, -F.jumpTuck);
      leg(j.legL, F.jumpTuck / 2, -F.jumpTuck);
    }
  }
  // The arms swing against the legs, hold what they carry forward, and the right one aims while firing.
  const sway = F.armSwing * (swing / F.runLegSwing) * s;
  arm(j.armR, -sway + (p.right ? F.holdUpper : 0), F.restArm, p.right ? F.holdFore : F.restFore);
  arm(j.armL, sway + (p.left ? F.holdUpper : 0), F.restArm, p.left ? F.holdFore : F.restFore);
  if (p.firing && p.right) arm(j.armR, F.fireArm + p.aim, F.restArm / 2, 0);
  return j;
}

/** Lying dead (a body never moves, so one pose serves them all). */
export const DEAD: Readonly<Joints> = poseJoints({
  time: 0, phase: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, right: false, left: false, dead: true,
});
```
(The idle test expects `armR.up` 0 with empty hands and `legR.hip` 0 standing still: `moving` is 0, so `swing` and
`sway` are 0.)

- [ ] **Step 5: `src/game/itemModels.ts`** (the mockup's `BUILD` and `SUITS`, typed, one material set)

```ts
import * as THREE from 'three';
import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';

/**
 * The 3D model of every item (equipment design, 2 and 6), as approved in the equipment mockup. Front is −z and the
 * origin is where the item attaches. Shapes and colours live here, as the lander's and the mule's do in their models.
 * Every material comes from one ModelMaterials: flat-shaded MeshStandardMaterial only, so any item drawn later uses a
 * shader program already compiled.
 */
export const COLOURS = { dark: 0x23272c, metal: 0x7d848c, skin: 0xc8946e, hair: 0x3a2a1e, flame: 0xffa040 } as const;

/** Shared materials by colour and finish, made once and freed together. */
export class ModelMaterials {
  private readonly cache = new Map<string, THREE.MeshStandardMaterial>();

  get(color: number, o: { metal?: number; rough?: number; glow?: boolean } = {}): THREE.MeshStandardMaterial {
    const metal = o.metal ?? 0.05, rough = o.rough ?? 0.7, glow = !!o.glow;
    const key = `${color}:${metal}:${rough}:${glow ? 1 : 0}`;
    let mat = this.cache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, flatShading: true });
      if (glow) {
        mat.emissive.setHex(color);
        mat.emissiveIntensity = 1.6;
      }
      this.cache.set(key, mat);
    }
    return mat;
  }

  size(): number {
    return this.cache.size;
  }

  dispose(): void {
    for (const m of this.cache.values()) m.dispose();
    this.cache.clear();
  }
}

/** A suit's look: colours, girth (r) and its marks (spec 6). Index 0 is the dark undersuit with no suit worn. */
export interface SuitLook { suit: number; trim: number; trimMetal: number; joint: number; r: number; bands: boolean; armour: boolean; segments: boolean }
export const SUIT_LOOKS: Readonly<Record<0 | 1 | 2 | 3, SuitLook>> = {
  0: { suit: 0x3b4048, trim: 0x2a2e33, trimMetal: 0.05, joint: 0x2a2e33, r: 0.85, bands: false, armour: false, segments: false },
  1: { suit: 0xc9ccd0, trim: 0xe0702a, trimMetal: 0.05, joint: 0x4a5058, r: 0.9, bands: true, armour: false, segments: false },
  2: { suit: 0xc98a32, trim: 0x4b4f55, trimMetal: 0.5, joint: 0x3a3d42, r: 1.1, bands: false, armour: true, segments: false },
  3: { suit: 0xe9e6dd, trim: 0x9aa0a6, trimMetal: 0.4, joint: 0xcfcac0, r: 1.25, bands: false, armour: false, segments: true },
};

/** A mesh of a shared material, placed in its parent. */
export function part(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Frees the geometry under an object; its materials are shared and stay. */
export function disposeGeometry(o: THREE.Object3D): void {
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) c.geometry.dispose();
  });
}

const metal = (m: ModelMaterials) => m.get(COLOURS.metal, { metal: 0.6, rough: 0.4 });
const dark = (m: ModelMaterials) => m.get(COLOURS.dark);

function buildHelmet(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const r = [0, 0.15, 0.17, 0.19][t];
  const shell = t === 1 ? m.get(0xd5d8dc) : t === 2 ? m.get(0x5a5f66, { metal: 0.3 }) : m.get(0xeeebe4);
  const visor = t === 1 ? m.get(0x1a2430, { metal: 0.6, rough: 0.1 }) : t === 2 ? m.get(0x22303a, { metal: 0.7, rough: 0.15 })
    : m.get(0xc9962e, { metal: 0.9, rough: 0.2 });
  const segs = [0, 16, 7, 16][t];
  part(new THREE.SphereGeometry(r, segs, Math.max(5, segs - 4)), shell, g, 0, 0.02, 0.01);
  part(new THREE.SphereGeometry(r + 0.006, segs, 8, Math.PI * 1.2, Math.PI * 0.6, Math.PI * 0.25, Math.PI * 0.4), visor, g, 0, 0.02, 0.01);
  part(new THREE.TorusGeometry(r * 0.72, 0.02, 6, 16), dark(m), g, 0, -r * 0.62, 0.01).rotation.x = Math.PI / 2;
  if (t >= 2) {
    for (const x of [-0.08, 0.08]) {
      part(new THREE.CylinderGeometry(0.026, 0.026, 0.045, 8), m.get(0xfff2c0, { glow: true }), g, x, r * 0.9, -0.07).rotation.x = Math.PI / 2.3;
    }
  }
  if (t === 3) {
    part(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), metal(m), g, 0.12, r + 0.08, 0.05);
    part(new THREE.BoxGeometry(0.05, 0.08, 0.1), m.get(0x9aa0a6), g, r + 0.01, 0.02, 0);
    part(new THREE.BoxGeometry(0.012, 0.05, 0.07), m.get(0x6fd3ff, { glow: true }), g, r + 0.04, 0.02, 0);
  }
  return g;
}

function buildBreath(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const h = [0, 0.34, 0.4, 0.46][t];
  part(new THREE.BoxGeometry(0.32, h, 0.1), m.get([0, 0xb9bdc2, 0x8c6a3a, 0xdedad2][t]), g, 0, 0, 0.05);
  const xs = t === 1 ? [0] : t === 2 ? [-0.075, 0.075] : [-0.1, 0, 0.1];
  for (const x of xs) {
    part(new THREE.CylinderGeometry(0.048, 0.048, h - 0.04, 10), metal(m), g, x, 0, 0.15);
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), m.get(0x3a7bd5), g, x, h / 2 - 0.005, 0.15);
  }
  part(new THREE.BoxGeometry(0.08, 0.05, 0.02), m.get(t === 3 ? 0x6fd3ff : 0x5fd08a, { glow: true }), g, 0.09, h / 2 - 0.07, 0);
  return g;
}

/** The jetpack; `k` is the suit's girth, so the tanks clear the shoulders. Its flames are hidden until it fires. */
export function buildJet(t: number, m: ModelMaterials, k = 1): THREE.Group {
  const g = new THREE.Group();
  const s = [0, 0.8, 1.0, 1.2][t];
  const x0 = 0.25 * k + 0.03 * s;
  part(new THREE.BoxGeometry(0.42 * k, 0.05, 0.05), dark(m), g, 0, 0.12 * s, 0.03);
  for (const side of [-1, 1]) {
    part(new THREE.BoxGeometry(0.1 * s, 0.32 * s, 0.12 * s), m.get([0, 0xe0702a, 0x6f8aa3, 0xd9dde2][t], { metal: 0.4 }), g, side * x0, 0, 0.03);
    for (const z of t === 3 ? [-0.025, 0.025] : [0]) {
      part(new THREE.CylinderGeometry(0.03 * s, 0.045 * s, 0.07 * s, 8), dark(m), g, side * x0, -0.19 * s, 0.03 + z * s);
    }
    const flame = part(new THREE.ConeGeometry(0.035 * s, T.figure.flame, 8), m.get(COLOURS.flame, { glow: true }), g,
      side * x0, -0.225 * s - T.figure.flame / 2, 0.03);
    flame.rotation.x = Math.PI; // pointing down
    flame.name = 'flame';
    flame.visible = false;
  }
  return g;
}

function buildBackpack(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const s = [0, 1, 1.3, 1.6][t];
  part(new THREE.BoxGeometry(0.32, 0.22 * s, 0.16 * s), m.get([0, 0x5d6650, 0x6a5a40, 0x4a5a6a][t]), g, 0, 0, 0.08 * s);
  part(new THREE.BoxGeometry(0.34, 0.03, 0.17 * s + 0.02), dark(m), g, 0, 0.06 * s, 0.08 * s);
  for (const x of [-0.1, 0.1]) part(new THREE.BoxGeometry(0.03, 0.22 * s + 0.01, 0.01), dark(m), g, x, 0, 0.16 * s + 0.005);
  return g;
}

/** One boot, its origin at the ankle. */
export function buildBoot(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const bm = m.get([0, 0xd5d8dc, 0x4b4f55, 0xeeebe4][t]);
  part(new THREE.BoxGeometry(0.12, 0.1, 0.26), bm, g, 0, -0.04, -0.05);
  part(new THREE.CylinderGeometry(0.068, 0.072, 0.2, 8), bm, g, 0, 0.08, 0.02);
  part(new THREE.CylinderGeometry(0.074, 0.074, 0.025, 8), dark(m), g, 0, 0.17, 0.02);
  part(new THREE.SphereGeometry(0.062, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), bm, g, 0, 0.01, -0.15).scale.set(0.95, 0.8, 1);
  part(new THREE.BoxGeometry(0.13, 0.03, 0.28), dark(m), g, 0, -0.09, -0.05);
  if (t >= 2) for (let i = 0; i < 4; i++) part(new THREE.BoxGeometry(0.135, 0.02, 0.025), m.get(0x15181b), g, 0, -0.11, -0.16 + i * 0.075);
  if (t === 3) {
    part(new THREE.BoxGeometry(0.1, 0.02, 0.2), m.get(0xb33a2a, { metal: 0.6 }), g, 0, -0.125, -0.05);
    part(new THREE.BoxGeometry(0.15, 0.03, 0.03), m.get(0x6fd3ff, { glow: true }), g, 0, 0.14, 0.02);
  }
  return g;
}

/** The laser; its child 'muzzle' is where the beam starts. */
function buildLaser(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const L = 0.2 + 0.05 * t;
  part(new THREE.BoxGeometry(0.06 + 0.01 * t, 0.085, L), dark(m), g, 0, 0, -L / 2 + 0.05);
  part(new THREE.BoxGeometry(0.035, 0.1, 0.04), dark(m), g, 0, -0.07, 0.02).rotation.x = -0.3;
  part(new THREE.CylinderGeometry(0.02, 0.026, 0.12, 8), metal(m), g, 0, 0.01, -L).rotation.x = Math.PI / 2;
  const c = [0, 0x3fb8ff, 0x5fe07a, 0xb26bff][t];
  part(new THREE.BoxGeometry(0.045, 0.045, 0.08), m.get(c, { glow: true }), g, 0, 0.06, -L / 2 + 0.05);
  part(new THREE.SphereGeometry(0.018, 8, 6), m.get(c, { glow: true }), g, 0, 0.01, -L - 0.065);
  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle';
  muzzle.position.set(0, 0.01, -L - 0.085);
  g.add(muzzle);
  return g;
}

function buildCharge(m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z] of [[0, 0], [0.08, 0.02], [-0.08, 0.02], [0.04, -0.07], [-0.04, -0.07]]) {
    part(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 10), m.get(0xb33a2a), g, x, 0, z);
    part(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6), metal(m), g, x, 0.09, z);
    part(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 10), m.get(0xe2b955), g, x, 0.03, z);
  }
  return g;
}

function buildPack(m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  part(new THREE.BoxGeometry(0.1, 0.16, 0.06), m.get(0x2f353c), g);
  part(new THREE.BoxGeometry(0.06, 0.12, 0.005), m.get(0x5fd08a, { glow: true }), g, 0, -0.005, -0.031);
  part(new THREE.BoxGeometry(0.04, 0.02, 0.03), metal(m), g, 0, 0.09, 0);
  return g;
}

/** An item's model; boots come as a pair. Null for a suit: the figure wearing it is its model. */
export function buildItem(id: ItemId, m: ModelMaterials, k = 1): THREE.Group | null {
  const d = ITEMS[id], t = d.tier;
  switch (d.slot) {
    case 'suit': return null;
    case 'helmet': return buildHelmet(t, m);
    case 'breath': return buildBreath(t, m);
    case 'jet': return buildJet(t, m, k);
    case 'backpack': return buildBackpack(t, m);
    case 'boots': {
      const g = new THREE.Group();
      const a = buildBoot(t, m), b = buildBoot(t, m);
      a.position.x = -0.09;
      b.position.x = 0.09;
      g.add(a, b);
      return g;
    }
    case 'hand': return id === 'pack' ? buildPack(m) : id === 'charge' ? buildCharge(m) : buildLaser(t, m);
  }
}
```

- [ ] **Step 6: `src/game/figure.ts`** (the mockup's `figure()`, jointed and posed)

```ts
import * as THREE from 'three';
import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { BELT, type Look, type SlotId } from './equipment';
import type { ArmJoints, Joints, LegJoints } from './figurePose';
import { COLOURS, ModelMaterials, SUIT_LOOKS, buildBoot, buildItem, buildJet, part } from './itemModels';

/** A joint: the pivot turns, the end is where the next part hangs. */
export interface Limb { pivot: THREE.Group; end: THREE.Group }
interface Pair { up: Limb; low: Limb }

export interface Figure {
  /** Placed by the owner: origin at the feet, facing −z. */
  root: THREE.Group;
  /** Everything under the root; turned onto its back to lie dead. */
  body: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: { right: Pair; left: Pair };
  legs: { right: Pair; left: Pair };
  /** Where each slot shows on the figure: an object and a point in its space (the equipment screen puts slots there). */
  anchors: Record<SlotId, { obj: THREE.Object3D; at: THREE.Vector3 }>;
  /** The muzzle of a laser held in the right hand, or null. */
  muzzle: THREE.Object3D | null;
  flames: THREE.Object3D[];
  look: Look;
}

const tierOf = (id: ItemId | undefined): 0 | 1 | 2 | 3 => (id ? ITEMS[id].tier : 0);

function limb(parent: THREE.Object3D, len: number, r0: number, r1: number, mat: THREE.Material, x: number, y: number, z: number,
  joint: THREE.Material, jr: number): Limb {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  part(new THREE.CylinderGeometry(r0, r1, len, 8), mat, pivot, 0, -len / 2, 0);
  part(new THREE.SphereGeometry(jr, 8, 6), joint, pivot);
  const end = new THREE.Group();
  end.position.y = -len;
  pivot.add(end);
  return { pivot, end };
}

/**
 * The astronaut (equipment design, 6): hips, torso, head, upper and lower arms, hands, thighs, shins and feet in the
 * proportions of a 1.8 m person, drawn from what it wears. The suit sets the colours and shape (slim: light grey with
 * orange bands; miner's: ochre with armour on chest, shoulders and shins; hard: bulky white with segmented joints; none:
 * a dark undersuit); every worn and held item is drawn from its own model.
 */
export function buildFigure(look: Look, m: ModelMaterials): Figure {
  const s = SUIT_LOOKS[tierOf(look.suit)], k = s.r;
  const suit = m.get(s.suit), trim = m.get(s.trim, { metal: s.trimMetal }), joint = m.get(s.joint), dark = m.get(COLOURS.dark);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const hips = new THREE.Group();
  hips.position.y = 0.95;
  body.add(hips);
  part(new THREE.CylinderGeometry(0.15 * k, 0.14 * k, 0.16, 10), suit, hips, 0, 0.02, 0);
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);
  part(new THREE.CylinderGeometry(0.19 * k, 0.15 * k, 0.5, 10), suit, torso, 0, 0.26, 0);
  part(new THREE.SphereGeometry(0.19 * k, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), suit, torso, 0, 0.5, 0).scale.y = 0.45;
  part(new THREE.BoxGeometry(0.16 * k, 0.12, 0.06), trim, torso, 0, 0.32, -0.17 * k);
  if (s.bands) for (const y of [0.12, 0.42]) part(new THREE.CylinderGeometry(0.17 * k + 0.004, 0.17 * k + 0.004, 0.03, 12), trim, torso, 0, y, 0);
  if (s.armour) part(new THREE.BoxGeometry(0.34 * k, 0.3, 0.06), trim, torso, 0, 0.3, -0.17 * k);
  part(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 12), trim, torso, 0, 0.56, 0);
  const head = new THREE.Group();
  head.position.y = 0.7;
  torso.add(head);
  part(new THREE.SphereGeometry(0.1, 10, 8), m.get(COLOURS.skin), head);
  part(new THREE.SphereGeometry(0.104, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), m.get(COLOURS.hair), head, 0, 0.01, 0.01);
  if (look.helmet) head.add(buildItem(look.helmet, m)!);
  /** Hard suit: rings either side of a joint. */
  const segment = (pivot: THREE.Object3D, r: number) => {
    if (!s.segments) return;
    for (const y of [-0.03, 0.03]) part(new THREE.TorusGeometry(r, 0.012, 5, 12), joint, pivot, 0, y, 0).rotation.x = Math.PI / 2;
  };

  const anchors = {} as Figure['anchors'];
  const at = (slot: SlotId, obj: THREE.Object3D, x: number, y: number, z: number) => {
    anchors[slot] = { obj, at: new THREE.Vector3(x, y, z) };
  };
  at('helmet', head, 0, 0.02, 0);
  at('suit', torso, 0, 0.3, -0.2 * k);

  // Arms: +x is the figure's right. Held items hang from the hands, pointing forward when the arm is raised.
  let muzzle: THREE.Object3D | null = null;
  const arm = (side: 1 | -1, slot: 'right' | 'left'): Pair => {
    const up = limb(torso, 0.3, 0.06 * k, 0.055 * k, suit, side * 0.22 * k, 0.5, 0, joint, 0.07 * k);
    const low = limb(up.end, 0.28, 0.055 * k, 0.045 * k, suit, 0, 0, 0, joint, 0.058 * k);
    segment(low.pivot, 0.06 * k);
    part(new THREE.SphereGeometry(0.05 * k, 8, 6), trim, low.end, 0, -0.02, 0).scale.set(1, 1.3, 0.8);
    if (s.armour) part(new THREE.SphereGeometry(0.085 * k, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), trim, up.pivot, 0, 0.02, 0);
    const held = look[slot];
    if (held) {
      const item = buildItem(held, m)!;
      item.rotation.x = -(T.figure.holdUpper + T.figure.holdFore); // level when the arm holds it forward
      item.position.y = -0.07;
      low.end.add(item);
      if (slot === 'right') muzzle = item.getObjectByName('muzzle') ?? null;
    }
    at(slot, low.end, 0, -0.05, 0);
    return { up, low };
  };
  const arms = { right: arm(1, 'right'), left: arm(-1, 'left') };

  // Legs and feet: boots when worn, else the suit's own feet.
  const leg = (side: 1 | -1): Pair => {
    const up = limb(hips, 0.42, 0.085 * k, 0.07 * k, suit, side * 0.09 * k, -0.02, 0, joint, 0.08 * k);
    const low = limb(up.end, 0.42, 0.068 * k, 0.055 * k, suit, 0, 0, 0, joint, 0.07 * k);
    segment(low.pivot, 0.075 * k);
    if (s.armour) part(new THREE.BoxGeometry(0.1 * k, 0.24, 0.04), trim, low.pivot, 0, -0.2, -0.065 * k);
    if (look.boots) low.end.add(buildBoot(ITEMS[look.boots].tier, m));
    else part(new THREE.BoxGeometry(0.09 * k, 0.06, 0.2), suit, low.end, 0, -0.03, -0.04);
    return { up, low };
  };
  const legs = { right: leg(1), left: leg(-1) };
  at('boots', root, 0, 0.06, -0.05);

  // The belt with a pouch for each belt slot, filled when it holds something.
  const belt = new THREE.Group();
  belt.position.y = 0.06;
  hips.add(belt);
  part(new THREE.TorusGeometry(0.155 * k, 0.018, 6, 16), dark, belt).rotation.x = Math.PI / 2;
  BELT.forEach((slot, i) => {
    const a = [-1.25, -0.45, 0.45, 1.25][i], x = Math.sin(a) * 0.16 * k, z = -Math.cos(a) * 0.16 * k;
    part(new THREE.BoxGeometry(0.06, 0.07, 0.045), m.get(look[slot] ? 0x6a7058 : 0x2f3430), belt, x, -0.03, z).rotation.y = -a;
    at(slot, belt, x, -0.03, z);
  });

  // The back: breathing pack high, jetpack across it, backpack low on the hips.
  const backZ = 0.19 * k;
  const flames: THREE.Object3D[] = [];
  if (look.breath) {
    const b = buildItem(look.breath, m)!;
    b.position.set(0, 0.32, backZ);
    torso.add(b);
  }
  at('breath', torso, 0, 0.36, backZ + 0.15);
  if (look.jet) {
    const j = buildJet(ITEMS[look.jet].tier, m, k);
    j.position.set(0, 0.28, backZ + 0.02);
    torso.add(j);
    j.traverse((c) => c.name === 'flame' && flames.push(c));
  }
  at('jet', torso, 0.25 * k + 0.05, 0.28, backZ + 0.05);
  if (look.backpack) {
    const p = buildItem(look.backpack, m)!;
    p.position.set(0, -0.08, 0.15 * k);
    hips.add(p);
  }
  at('backpack', hips, 0, -0.08, 0.15 * k + 0.12);

  const f: Figure = { root, body, hips, torso, head, arms, legs, anchors, muzzle, flames, look };
  return f;
}

const setArm = (a: Pair, side: 1 | -1, j: ArmJoints) => {
  a.up.pivot.rotation.set(j.up, 0, side * j.out);
  a.low.pivot.rotation.x = j.fore;
};
const setLeg = (l: Pair, j: LegJoints) => {
  l.up.pivot.rotation.x = j.hip;
  l.low.pivot.rotation.x = j.knee;
};

/** Sets the joints for a pose (no allocation). */
export function applyPose(f: Figure, j: Readonly<Joints>): void {
  f.body.rotation.x = j.lie;
  f.body.position.y = j.lie ? T.figure.lieLift : 0;
  f.torso.position.y = 0.08 + j.breathe;
  f.torso.rotation.x = j.torso;
  f.head.rotation.x = j.head;
  setArm(f.arms.right, 1, j.armR);
  setArm(f.arms.left, -1, j.armL);
  setLeg(f.legs.right, j.legR);
  setLeg(f.legs.left, j.legL);
  for (const fl of f.flames) {
    fl.visible = j.flame > 0;
    fl.scale.y = Math.max(0.01, j.flame);
  }
}
```

- [ ] **Step 7: `src/game/astronaut.ts`**

```ts
import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { Look } from './equipment';
import { applyPose, buildFigure, type Figure } from './figure';
import { DEAD, Gait, newJoints, poseJoints, type PoseInput } from './figurePose';
import { disposeGeometry, type ModelMaterials } from './itemModels';

type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;
/** Every figure goes in under one key, so its shared materials keep one shader program. */
const KEY = 'figure';

/** Where the player's figure stands and what it is doing this frame (the session fills one and reuses it). */
export interface FigureState {
  x: number; y: number; z: number; yaw: number; speed: number; onGround: boolean; jetting: boolean; firing: boolean; aim: number; time: number;
}

/** The player's figure in the shoulder view (equipment design, 6): rebuilt only when what it wears changes. */
export class Astronaut {
  figure: Figure | null = null;
  private key = '';
  private shown = true;
  private readonly gait = new Gait();
  private readonly joints = newJoints();
  private readonly pose: PoseInput = {
    time: 0, phase: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, right: false, left: false, dead: false,
  };

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {}

  get visible(): boolean {
    return this.shown;
  }

  set visible(v: boolean) {
    this.shown = v;
    if (this.figure) this.figure.root.visible = v;
  }

  setLook(look: Look): void {
    const key = JSON.stringify(look);
    if (key === this.key && this.figure) return;
    this.key = key;
    this.drop();
    const f = (this.figure = buildFigure(look, this.mats));
    f.root.traverse((c) => {
      if (c instanceof THREE.Mesh) c.castShadow = true;
    });
    f.root.visible = this.shown;
    this.add(f.root, KEY);
  }

  update(dt: number, s: Readonly<FigureState>): void {
    const f = this.figure;
    if (!f) return;
    const p = this.pose;
    p.time = s.time;
    p.phase = this.gait.step(dt, s.onGround ? s.speed : 0);
    p.speed = s.speed;
    p.onGround = s.onGround;
    p.jetting = s.jetting;
    p.firing = s.firing;
    p.aim = s.aim;
    p.right = !!f.look.right;
    p.left = !!f.look.left;
    applyPose(f, poseJoints(p, this.joints));
    f.root.position.set(s.x, s.y, s.z);
    f.root.rotation.y = s.yaw;
  }

  /** The held laser's muzzle in the world; false with no laser in the right hand. */
  muzzle(out: THREE.Vector3): boolean {
    const m = this.figure?.muzzle;
    if (!m) return false;
    m.getWorldPosition(out);
    return true;
  }

  dispose(): void {
    this.drop();
    this.key = '';
  }

  private drop(): void {
    if (!this.figure) return;
    this.detach(this.figure.root);
    disposeGeometry(this.figure.root);
    this.figure = null;
  }
}

/** Fallen crew (equipment design, 6 and 7): each lying in its kit where it fell, under a glowing column. */
export class BodyMarks {
  private marks: THREE.Group[] = [];
  private readonly column = new THREE.MeshBasicMaterial({ color: 0xff6a3d, transparent: true, opacity: 0.45, depthWrite: false });
  private readonly lamp = new THREE.MeshBasicMaterial({ color: 0xff8a5c });

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {}

  /** Redraws every body; x, y, z are the ground under it. */
  set(bodies: readonly { x: number; y: number; z: number; look: Look }[]): void {
    this.clear();
    const H = T.onFoot.bodyBeacon;
    for (const b of bodies) {
      const g = new THREE.Group();
      const f = buildFigure(b.look, this.mats);
      applyPose(f, DEAD);
      g.add(f.root);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, H, 6, 1, true), this.column);
      col.position.y = H / 2;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), this.lamp);
      lamp.position.y = 0.6;
      g.add(col, lamp);
      g.position.set(b.x, b.y, b.z);
      this.add(g, KEY);
      this.marks.push(g);
    }
  }

  dispose(): void {
    this.clear();
    this.column.dispose();
    this.lamp.dispose();
  }

  private clear(): void {
    for (const g of this.marks) {
      this.detach(g);
      disposeGeometry(g);
    }
    this.marks = [];
  }
}
```

- [ ] **Step 8: The scene, the lander model and the session**

`src/scene/planetScene.ts`, beside `removeObject`:
```ts
  /** Takes an object added with addObject out of the scene, leaving its geometry and shared materials to its owner. */
  detachObject(o: THREE.Object3D): void {
    this.scene.remove(o);
  }
```
`src/game/landerModel.ts`: delete `buildAstronaut` and `buildBody` (and their doc comments).

`src/game/session.ts`:
- Fields: `private mats: ModelMaterials | null = null;`, `private astronaut: Astronaut | null = null;` (type
  changes), `private bodies: BodyMarks | null = null;` replacing `bodyMarks`, and the reused
  `private readonly figureNow: FigureState = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, time: 0 };`.
- `begin`, in place of `buildAstronaut` and the body marks:
```ts
    const mats = (this.mats = new ModelMaterials());
    this.astronaut = new Astronaut((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
    this.astronaut.setLook(this.kit.look());
    this.bodies = new BodyMarks((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
```
- `refreshKit` adds `this.astronaut?.setLook(this.kit.look());`.
- `drawBodies`: `this.bodies?.set(this.crew.bodies.map((b) => ({ x: b.x, y: b.y - CHEST, z: b.z, look: b.kit.look() })));`.
- `stop`: `this.astronaut?.dispose(); this.bodies?.dispose();` before `this.scene.close()`, then
  `this.mats?.dispose(); this.mats = null; this.astronaut = null; this.bodies = null;`.
- `placeCamera`, replacing the astronaut block:
```ts
    const a = this.astronaut;
    if (a) {
      a.visible = shoulder && !this.over;
      if (a.visible) {
        const f = this.figureNow;
        f.x = pl.x;
        f.y = pl.y + this.stepLag;
        f.z = pl.z;
        f.yaw = this.yaw;
        f.speed = Math.hypot(pl.vx, pl.vz);
        f.onGround = pl.onGround;
        f.jetting = pl.jetting;
        f.firing = this.firing && handTool(this.kit.slots.right) === 'laser';
        f.aim = this.pitch;
        f.time = this.clock;
        a.update(dt, f);
      }
    }
```
- `placeMuzzle`'s shoulder branch: `if (!this.astronaut?.muzzle(m)) { ...the laserHand estimate as now... }`.

- [ ] **Step 9: Run until green**

Run: `npx vitest run tests/game/figurePose.test.ts tests/game/itemModels.test.ts tests/game/figure.test.ts tests/game/astronaut.test.ts`
Expected: PASS. Then `npx tsc --noEmit`, `npm test`, `npm run build`: PASS.

- [ ] **Step 10: Look at it** (`npm run dev`, real GPU): V shows the slim-suited figure; walking swings legs and
  arms, running wider, a jump tucks the knees, the jetpack hangs the legs with two flames; firing raises the right
  arm and the beam leaves the laser's muzzle; a lost crew member lies on their back in their kit under the column.

- [ ] **Step 11: Commit**

```bash
git add src/data/tuning.ts src/game/itemModels.ts src/game/figurePose.ts src/game/figure.ts src/game/astronaut.ts src/scene/planetScene.ts src/game/landerModel.ts src/game/session.ts tests/game/figurePose.test.ts tests/game/itemModels.test.ts tests/game/figure.test.ts tests/game/astronaut.test.ts
git commit -m "feat(game): the jointed astronaut drawn from what it wears"
```

---

### Task 5: Item pictures, rendered once at start

Spec sections 1 and 9 (`itemIcons.ts`). An offscreen stage with the mockup's three lights renders every item's
picture once when the page starts; it is kept for the equipment screen's figures (Task 6). The HUD's hand and belt
slots become pictures with the name in a tooltip.

**Files:** create `src/game/itemIcons.ts`; modify `src/game/kitPlay.ts` (`itemTitle` replaces `slotText`),
`src/game/hud.ts`, `src/game/game.css`, `src/main.ts`; tests `tests/game/itemIcons.test.ts`, update
`tests/game/kitPlay.test.ts`.

**Interfaces**

Consumes: `buildItem`, `ModelMaterials`, `disposeGeometry` (Task 4); `buildFigure` (Task 4); `SlotView` (Task 3).

Produces:
```ts
// itemIcons.ts
export type IconView = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots' | 'laser' | 'pack' | 'charge';
export const ICON_VIEW: Readonly<Record<IconView, readonly [number, number, number]>>;
export function iconView(id: ItemId): IconView;
export function fitDistance(size: { x: number; y: number; z: number }, fov: number, aspect: number, pad: number): number;
export type Icons = Readonly<Record<ItemId, string>>;           // data URLs ('' when there is no WebGL)
export const NO_ICONS: Icons;
export class Stage {
  readonly mats: ModelMaterials; readonly camera: THREE.PerspectiveCamera;
  shoot(obj: THREE.Object3D, dir: readonly [number, number, number], w: number, h: number, fov: number, pad: number): void;
  render(obj: THREE.Object3D, w: number, h: number): void;
  canvas(): HTMLCanvasElement; dispose(): void;
}
export function makeIcons(stage: Stage): Icons;
// kitPlay.ts
export function itemTitle(v: SlotView): string;                 // the tooltip: "Laser 2 · pack 63%", "Charge × 4"
// hud.ts
new Hud(root: HTMLElement, icons: Icons);
```

- [ ] **Step 1: Write the failing tests**

`tests/game/itemIcons.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { ITEM_IDS } from '../../src/data/items';
import { ICON_VIEW, fitDistance, iconView } from '../../src/game/itemIcons';

describe('item pictures', () => {
  it('has a view direction for every item', () => {
    for (const id of ITEM_IDS) expect(ICON_VIEW[iconView(id)]).toHaveLength(3);
    expect(iconView('laser2')).toBe('laser');
    expect(iconView('pack')).toBe('pack');
    expect(iconView('boots3')).toBe('boots');
  });

  it('backs the camera off far enough to fit the object, more for a wide fit or a narrow picture', () => {
    const d = fitDistance({ x: 0.2, y: 0.4, z: 0.1 }, 28, 1, 1.3);
    expect(d).toBeCloseTo((0.2 * 1.3) / Math.sin((14 * Math.PI) / 180), 9);
    expect(fitDistance({ x: 0.2, y: 0.4, z: 0.1 }, 28, 1, 2)).toBeGreaterThan(d);
    expect(fitDistance({ x: 0.2, y: 0.4, z: 0.1 }, 28, 0.5, 1.3)).toBeCloseTo(d * 2, 9);
  });
});
```
`tests/game/kitPlay.test.ts`, add (import `itemTitle`):
```ts
  it('names a slot in its tooltip', () => {
    expect(itemTitle({ id: 'laser2', charge: 0.634 })).toBe('Laser 2 · pack 63%');
    expect(itemTitle({ id: 'laser2' })).toBe('Laser 2 · no pack');
    expect(itemTitle({ id: 'charge', count: 4 })).toBe('Charge × 4');
    expect(itemTitle({ id: 'pack', charge: 1 })).toBe('Battery pack · 100%');
    expect(itemTitle({ id: 'boots2' })).toBe('Strider boots');
  });
```

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run tests/game/itemIcons.test.ts tests/game/kitPlay.test.ts`
Expected: FAIL.

- [ ] **Step 3: `src/game/itemIcons.ts`**

```ts
import * as THREE from 'three';
import { ITEMS, ITEM_IDS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { buildFigure } from './figure';
import { ModelMaterials, buildItem, disposeGeometry } from './itemModels';

/**
 * Item pictures (equipment design, 1 and 9): every item rendered once at start from its own model, on an offscreen
 * stage lit as the approved mockup was. The stage is kept for the equipment screen's figures; it is its own WebGL
 * context, so nothing here touches the planet scene's shaders.
 */
export type IconView = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots' | 'laser' | 'pack' | 'charge';

/** The direction each kind of item is pictured from (the mockup's ICON_DIR). */
export const ICON_VIEW: Readonly<Record<IconView, readonly [number, number, number]>> = {
  suit: [0.6, 0.25, -1], helmet: [0.7, 0.3, -1], breath: [0.8, 0.5, 1], jet: [0.9, 0.4, 1], backpack: [0.8, 0.5, 1],
  boots: [0.9, 0.6, -0.8], laser: [1, 0.6, 0.2], pack: [0.6, 0.4, -1], charge: [0.6, 0.9, -1],
};

export function iconView(id: ItemId): IconView {
  const slot = ITEMS[id].slot;
  if (slot !== 'hand') return slot;
  return id === 'pack' || id === 'charge' ? id : 'laser';
}

/** How far a camera of vertical fov (degrees) and aspect sits from a box's centre to fit it, with `pad` to spare. */
export function fitDistance(size: { x: number; y: number; z: number }, fov: number, aspect: number, pad: number): number {
  const r = Math.max(size.x, size.y, size.z) * 0.5 * pad;
  return r / Math.sin((fov * Math.PI) / 360) / Math.min(1, aspect);
}

export type Icons = Readonly<Record<ItemId, string>>;
/** With no WebGL the slots show blank pictures; the tooltips still name every item. */
export const NO_ICONS: Icons = Object.fromEntries(ITEM_IDS.map((id) => [id, ''])) as Record<ItemId, string>;

export class Stage {
  readonly mats = new ModelMaterials();
  readonly camera = new THREE.PerspectiveCamera(28, 1, 0.01, 50);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly box = new THREE.Box3();
  private readonly centre = new THREE.Vector3();
  private readonly size = new THREE.Vector3();

  constructor() {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
    r.setClearColor(0x000000, 0);
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene.add(new THREE.HemisphereLight(0xdfe6f0, 0x2a2622, 1.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(2, 4, -4);
    const rim = new THREE.DirectionalLight(0xbfd0ff, 1.2);
    rim.position.set(-2, 3, 4);
    this.scene.add(key, rim);
  }

  /** Renders an object w × h CSS pixels from a direction, framed to fit with `pad` to spare. */
  shoot(obj: THREE.Object3D, dir: readonly [number, number, number], w: number, h: number, fov: number, pad: number): void {
    const cam = this.camera;
    cam.fov = fov;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    obj.updateMatrixWorld(true);
    this.box.setFromObject(obj).getCenter(this.centre);
    this.box.getSize(this.size);
    const d = fitDistance(this.size, fov, w / h, pad);
    cam.position.set(dir[0], dir[1], dir[2]).normalize().multiplyScalar(d).add(this.centre);
    cam.lookAt(this.centre);
    this.render(obj, w, h);
  }

  /** Renders an object w × h CSS pixels with the camera as it is. */
  render(obj: THREE.Object3D, w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.scene.add(obj);
    this.renderer.render(this.scene, this.camera);
    this.scene.remove(obj);
  }

  canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  dispose(): void {
    this.mats.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** Every item's picture (a suit as a figure wearing only it), as data URLs. */
export function makeIcons(stage: Stage): Icons {
  const px = T.equip.iconPx, out = {} as Record<ItemId, string>;
  for (const id of ITEM_IDS) {
    const suit = ITEMS[id].slot === 'suit';
    const obj = suit ? buildFigure({ suit: id }, stage.mats).root : buildItem(id, stage.mats)!;
    stage.shoot(obj, ICON_VIEW[iconView(id)], px, px, 28, suit ? 1.05 : 1.3);
    out[id] = stage.canvas().toDataURL();
    disposeGeometry(obj);
  }
  return out;
}
```

- [ ] **Step 4: Tooltips, the HUD slots and the page**

`src/game/kitPlay.ts`: replace `slotText` with
```ts
/** A slot's tooltip: the item's name with a stack's count or a pack's charge (names show only in tooltips). */
export function itemTitle(v: SlotView): string {
  const name = ITEMS[v.id].name;
  if (v.count !== undefined) return `${name} × ${v.count}`;
  if (v.id === 'pack') return `${name} · ${Math.round((v.charge ?? 0) * 100)}%`;
  if (v.id.startsWith('laser')) return v.charge === undefined ? `${name} · no pack` : `${name} · pack ${Math.round(v.charge * 100)}%`;
  return name;
}
```

`src/game/hud.ts`: the constructor takes `icons: Icons` (stored as a field). Each of the six slots holds
`<img class="slot-pic">`, `<span class="slot-count">` and `<i class="slot-charge">` (a bar) beside the key label;
`update` sets, per slot view `v`:
```ts
      const src = v ? this.icons[v.id] : '';
      if (t.pic.getAttribute('src') !== src) t.pic.src = src;
      t.pic.hidden = !v;
      t.root.title = v ? itemTitle(v) : '';
      setText(t.count, v?.count !== undefined ? String(v.count) : '');
      t.charge.hidden = v?.charge === undefined;
      if (v?.charge !== undefined) t.charge.style.width = `${pct(v.charge)}%`;
      t.root.classList.toggle('empty', !v);
```
(the `slot-name` span goes).

`src/game/game.css`:
```css
.slot-pic { position: absolute; inset: 2px; width: calc(100% - 4px); height: calc(100% - 4px); object-fit: contain; }
.slot-count { position: absolute; right: 3px; bottom: 1px; font-size: 12px; }
.slot-charge { position: absolute; left: 3px; bottom: 2px; height: 3px; background: #9fe6ff; }
```

`src/main.ts`, before the HUD is made:
```ts
import { NO_ICONS, Stage, makeIcons, type Icons } from './game/itemIcons';
/** Pictures of every item, rendered once; the stage stays for the equipment screen's figures. */
let stage: Stage | null = null;
let icons: Icons = NO_ICONS;
try {
  stage = new Stage();
  icons = makeIcons(stage);
} catch (err) {
  console.warn(`Item pictures could not be drawn: ${errText(err)}`);
}
const hud = new Hud(hudRoot, icons);
```

- [ ] **Step 5: Run until green**

Run: `npx vitest run tests/game/itemIcons.test.ts tests/game/kitPlay.test.ts`
Expected: PASS. Then `npx tsc --noEmit`, `npm test`, `npm run build`: PASS.

- [ ] **Step 6: Look at it** (real GPU): the HUD's R, L and belt slots show the laser, charges and pack pictures;
  hovering names them; the page starts no slower than before by eye (the pictures take a few frames once).

- [ ] **Step 7: Commit**

```bash
git add src/game/itemIcons.ts src/game/kitPlay.ts src/game/hud.ts src/game/game.css src/main.ts tests/game/itemIcons.test.ts tests/game/kitPlay.test.ts
git commit -m "feat(game): item pictures rendered from their models"
```

---

### Task 6: The equipment screen (Tab), layout C

Spec section 5, and the first bullet of section 7 (a body within 2 m is a storage source). Layout C ("Front and
back") as approved: the front figure with helmet, suit, hands, the belt row of four and boots on it; the back figure
with breathing pack, jetpack and backpack; the stats panel; picture tabs and the storage grid. Replaces the backpack
list panel (its keep marks move into the backpack tab).

**Files:** create `src/game/equipView.ts`, `src/game/equipmentScreen.ts`; modify `src/game/itemIcons.ts`
(`Stage.figure`), `src/game/session.ts`, `src/game/hud.ts` (the backpack panel goes), `src/game/game.css`,
`src/main.ts`; tests `tests/game/equipView.test.ts`.

**Interfaces**

Consumes: `move`, `fits`, `peek`, `statsOf`, `ABOARD_ONLY`, `BELT`, `SLOT_IDS`, `Equipment` (Task 1); `slotView`,
`itemTitle` (Tasks 3 and 5); `Stage`, `Icons` (Task 5); `buildFigure` (Task 4); `itemName`, `itemColour`
(`pickup.ts`).

Produces:
```ts
// equipView.ts
export type StoreId = 'locker' | 'backpack' | 'mule' | 'body';
export type SpotRef = { kind: 'slot'; owner: 'me' | 'body'; slot: SlotId } | { kind: 'store'; store: StoreId; stack: number };
export interface EquipContext { me: Equipment; body: Equipment | null; aboard: boolean; gravity: number;
  stores: Partial<Record<'locker' | 'backpack' | 'mule', Cargo>>; charge: (id: number) => number; commodities: readonly string[] }
export const BODY_REACH: readonly SlotId[];                       // right, left, belt 1-4, backpack
export function storeTabs(c: EquipContext): StoreId[];
export function storeCargo(s: StoreId, c: EquipContext): Cargo | null;
export function resolveSpot(r: SpotRef, c: EquipContext): Spot | null;
export function itemAt(r: SpotRef, c: EquipContext): Item | null;
export function previewSlot(it: Item): SlotId;
export function previewLook(look: Look, slot: SlotId, id: ItemId): Look;
export interface StatRow { icon: string; label: string; before: string | null; after: string; change: 'up' | 'down' | '' }
export function statRows(before: Stats, after: Stats, gravity: number): StatRow[];
export interface Tile { ref: SpotRef; view: SlotView; tier: number }
export function storeTiles(s: StoreId, c: EquipContext): Tile[];
export interface LooseLine { stack: number; name: string; colour: number; count: number; kg: number; keep: boolean }
export function looseLines(cargo: Cargo, commodities: readonly string[]): LooseLine[];
export type Px = readonly [number, number];
export const FIG: { frontX: number; backX: number; top: number };
export function slotPositions(front: Readonly<Record<SlotId, Px>>, back: Readonly<Record<SlotId, Px>>): Record<SlotId, Px>;
export function contextKey(c: EquipContext): string;               // changes when anything the screen shows changes
// itemIcons.ts
Stage.prototype.figure(look: Look, yaw: number, back: boolean, w: number, h: number): Record<SlotId, [number, number]>;
// equipmentScreen.ts
export interface EquipSource { view(): EquipContext; move(from: SpotRef, to: SpotRef): MoveResult; toggleKeep(store: StoreId, i: number): void }
export class EquipmentScreen {
  constructor(parent: HTMLElement, stage: Stage | null, icons: Icons, source: EquipSource);
  isOpen(): boolean; open(tab?: StoreId): void; close(): void; toggle(tab?: StoreId): void; refresh(): void; dispose(): void;
}
// session.ts
GameSession.prototype.equipSource(): EquipSource;
GameSession.prototype.onPanel: (tab?: StoreId) => void;
```

- [ ] **Step 1: Write the failing tests**

`tests/game/equipView.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE } from '../../src/geology/materials';
import { Cargo } from '../../src/game/cargo';
import { Equipment, SLOT_IDS, startLocker, statsOf, type SlotId } from '../../src/game/equipment';
import {
  contextKey, itemAt, looseLines, previewLook, previewSlot, resolveSpot, slotPositions, statRows, storeTabs, storeTiles,
  type EquipContext, type Px,
} from '../../src/game/equipView';

const ids = () => {
  let n = 0;
  return () => ++n;
};
const ctx = (o: Partial<EquipContext> = {}): EquipContext => {
  const p = ids();
  const me = Equipment.start(p);
  return { me, body: null, aboard: false, gravity: 1.6, stores: { backpack: me.backpack()! }, charge: () => 1, commodities: [], ...o };
};

describe('equipment screen contents', () => {
  it('opens the locker aboard, the backpack when worn, the mule near and a body in reach', () => {
    expect(storeTabs(ctx())).toEqual(['backpack']);
    const p = ids();
    const c = ctx({ aboard: true, body: Equipment.start(p), stores: { locker: startLocker(p), mule: new Cargo(10000), backpack: new Cargo(Infinity) } });
    expect(storeTabs(c)).toEqual(['locker', 'backpack', 'mule', 'body']);
  });

  it('resolves spots by name, null when out of reach; storage but the locker takes hand items only', () => {
    const c = ctx();
    expect(resolveSpot({ kind: 'slot', owner: 'me', slot: 'suit' }, c)).toMatchObject({ kind: 'slot', slot: 'suit' });
    expect(resolveSpot({ kind: 'slot', owner: 'body', slot: 'right' }, c)).toBeNull();
    expect(resolveSpot({ kind: 'store', store: 'mule', stack: 0 }, c)).toBeNull();
    expect(resolveSpot({ kind: 'store', store: 'backpack', stack: 0 }, c)).toMatchObject({ handsOnly: true });
    const body = Equipment.dressed();
    expect(resolveSpot({ kind: 'store', store: 'body', stack: -1 }, ctx({ body }))).toMatchObject({ cargo: body.backpack(), handsOnly: true });
    const locker = startLocker(ids());
    expect(resolveSpot({ kind: 'store', store: 'locker', stack: 0 }, ctx({ stores: { locker } }))).toMatchObject({ handsOnly: false });
    expect(itemAt({ kind: 'slot', owner: 'me', slot: 'right' }, c)?.id).toBe('laser1');
  });

  it('previews a stored item on its own slot, hand items in the right hand', () => {
    expect(previewSlot({ id: 'jet3' })).toBe('jet');
    expect(previewSlot({ id: 'charge', count: 2 })).toBe('right');
    const look = Equipment.dressed().look();
    expect(previewLook(look, 'jet', 'jet3')).toMatchObject({ jet: 'jet3', suit: 'suit1' });
    expect(look.jet).toBe('jet1');
  });

  it('shows the stats with before → after where they change', () => {
    const me = Equipment.dressed().look();
    const rows = statRows(statsOf(me), statsOf({ ...me, suit: 'suit3', boots: undefined }), 1.6);
    const row = (label: string) => rows.find((r) => r.label === label)!;
    expect(row('Carry limit here')).toMatchObject({ before: '188 kg', after: '344 kg', change: 'up' });
    expect(row('Air')).toMatchObject({ before: null, after: '10 min', change: '' });
    expect(row('Step-up')).toMatchObject({ before: '0.55 m', after: `${T.equip.bare.stepUp} m`, change: 'down' });
    expect(row('Walk speed').after).toBe(`${(T.onFoot.walk * T.equip.bare.speed).toFixed(1)} m/s`);
    expect(row('Lamp').after).toBe('none');
    expect(statRows(statsOf(me), statsOf(me), 0)[0].after).toBe('no limit');
  });

  it('lists a body’s hands, belt and backpack, then what is in its backpack', () => {
    const body = Equipment.start(ids());
    body.backpack()!.add({ kind: 'item', id: 'laser2', pack: null }, 9);
    const t = storeTiles('body', ctx({ body }));
    expect(t.map((x) => x.view.id)).toEqual(['laser1', 'charge', 'pack', 'backpack1', 'laser2']);
    expect(t[0].ref).toEqual({ kind: 'slot', owner: 'body', slot: 'right' });
    expect(t[4].ref).toEqual({ kind: 'store', store: 'body', stack: 0 });
  });

  it('lists stored items with their counts, and blocks and ore apart', () => {
    const locker = startLocker(ids());
    const tiles = storeTiles('locker', ctx({ stores: { locker } }));
    expect(tiles.find((t) => t.view.id === 'charge')?.view.count).toBe(T.equip.start.lockerCharges);
    expect(tiles.find((t) => t.view.id === 'suit3')?.tier).toBe(3);
    const bag = new Cargo(Infinity);
    bag.add({ kind: 'block', material: GRANITE }, 2700);
    bag.add({ kind: 'item', id: 'pack', pack: 3 }, 4);
    expect(looseLines(bag, [])).toEqual([{ stack: 0, name: 'Granite block', colour: expect.any(Number), count: 1, kg: 2700, keep: false }]);
    expect(storeTiles('backpack', ctx({ stores: { backpack: bag } })).map((t) => t.view.id)).toEqual(['pack']);
  });

  it('places the slots of layout C beside the figures', () => {
    const at = (x: number, y: number) => Object.fromEntries(SLOT_IDS.map((s) => [s, [x, y] as Px])) as Record<SlotId, Px>;
    const front = { ...at(150, 300), helmet: [150, 90] as Px, belt1: [120, 280] as Px, belt4: [180, 280] as Px };
    const pos = slotPositions(front, at(150, 250));
    expect(pos.helmet[1]).toBeLessThan(pos.suit[1]);
    expect(pos.belt2[0] - pos.belt1[0]).toBe(82);
    expect(pos.belt4[0] - pos.belt3[0]).toBe(82);
    expect(pos.breath[0]).toBeGreaterThan(pos.suit[0] + 200);
  });

  it('keys the context so the screen redraws only on a change', () => {
    const c = ctx();
    const k = contextKey(c);
    expect(contextKey(c)).toBe(k);
    c.me.beltKey(0);
    expect(contextKey(c)).not.toBe(k);
  });
});
```

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run tests/game/equipView.test.ts`
Expected: FAIL (module missing).

- [ ] **Step 3: `src/game/equipView.ts`**

```ts
import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import type { Cargo } from './cargo';
import { BELT, SLOT_IDS, peek, type Equipment, type Item, type Look, type SlotId, type Spot, type Stats } from './equipment';
import { slotView, type SlotView } from './kitPlay';
import { itemColour, itemName } from './pickup';

/** What the equipment screen shows and how a drag resolves (equipment design, 5), without the page. */
export type StoreId = 'locker' | 'backpack' | 'mule' | 'body';

/** A place an item is dragged from or to, by name: the screen holds these, the session resolves them on a drop. */
export type SpotRef = { kind: 'slot'; owner: 'me' | 'body'; slot: SlotId } | { kind: 'store'; store: StoreId; stack: number };

export interface EquipContext {
  me: Equipment;
  /** A body within bodyReach (its hands, belt and backpack), or null. */
  body: Equipment | null;
  aboard: boolean;
  gravity: number;
  /** The stores open now: the locker aboard, the backpack when worn, the mule within muleReach. */
  stores: Partial<Record<'locker' | 'backpack' | 'mule', Cargo>>;
  charge: (id: number) => number;
  commodities: readonly string[];
}

/** A body's slots that can be taken from on the spot (equipment design, 7). */
export const BODY_REACH: readonly SlotId[] = ['right', 'left', ...BELT, 'backpack'];

export function storeTabs(c: EquipContext): StoreId[] {
  const out: StoreId[] = [];
  if (c.stores.locker) out.push('locker');
  if (c.stores.backpack) out.push('backpack');
  if (c.stores.mule) out.push('mule');
  if (c.body) out.push('body');
  return out;
}

export function storeCargo(s: StoreId, c: EquipContext): Cargo | null {
  return s === 'body' ? c.body?.backpack() ?? null : c.stores[s] ?? null;
}

export function resolveSpot(r: SpotRef, c: EquipContext): Spot | null {
  if (r.kind === 'slot') {
    const kit = r.owner === 'me' ? c.me : c.body;
    return kit ? { kind: 'slot', kit, slot: r.slot } : null;
  }
  const cargo = storeCargo(r.store, c);
  return cargo ? { kind: 'store', cargo, stack: r.stack, handsOnly: r.store !== 'locker' } : null;
}

export function itemAt(r: SpotRef, c: EquipContext): Item | null {
  const s = resolveSpot(r, c);
  if (!s) return null;
  return s.kind === 'slot' ? s.kit.slots[s.slot] : peek(s.cargo, s.stack);
}

/** Where a stored item shows when hovered: its own kind's slot; a hand item in the right hand. */
export function previewSlot(it: Item): SlotId {
  const k = ITEMS[it.id].slot;
  return k === 'hand' ? 'right' : k;
}

export function previewLook(look: Look, slot: SlotId, id: ItemId): Look {
  return { ...look, [slot]: id };
}

export interface StatRow { icon: string; label: string; before: string | null; after: string; change: 'up' | 'down' | '' }

const ROWS: { icon: string; label: string; value: (s: Stats, g: number) => number; text: (v: number) => string }[] = [
  { icon: '🏋', label: 'Carry limit here', value: (s, g) => (g > 0 ? s.loadN / g : Infinity), text: (v) => (Number.isFinite(v) ? `${Math.round(v)} kg` : 'no limit') },
  { icon: '💨', label: 'Air', value: (s) => s.airSeconds / 60, text: (v) => `${Math.round(v)} min` },
  { icon: '🔥', label: 'Jet fuel', value: (s) => s.jetSeconds, text: (v) => (v > 0 ? `${v} s` : 'none') },
  { icon: '🎒', label: 'Backpack', value: (s) => s.backpackKg, text: (v) => (v > 0 ? `${v} kg` : 'none') },
  { icon: '🏃', label: 'Walk speed', value: (s) => T.onFoot.walk * s.speed, text: (v) => `${v.toFixed(1)} m/s` },
  { icon: '💡', label: 'Lamp', value: (s) => s.lampRange, text: (v) => (v > 0 ? `${v} m` : 'none') },
  { icon: '🥾', label: 'Step-up', value: (s) => s.stepUp, text: (v) => `${v} m` },
];

/** The stats panel (spec 5): the carry limit here, air, jet fuel, backpack, walk speed, lamp and step-up. */
export function statRows(before: Stats, after: Stats, gravity: number): StatRow[] {
  return ROWS.map((r) => {
    const a = r.value(before, gravity), b = r.value(after, gravity);
    const same = a === b || Math.abs(a - b) < 1e-9;
    return { icon: r.icon, label: r.label, before: same ? null : r.text(a), after: r.text(b), change: same ? '' : b > a ? 'up' : 'down' };
  });
}

export interface Tile { ref: SpotRef; view: SlotView; tier: number }

/** The pictures of a storage tab: a body's reachable slots first, then the items of the store (blocks and ore apart). */
export function storeTiles(s: StoreId, c: EquipContext): Tile[] {
  const out: Tile[] = [];
  if (s === 'body' && c.body) {
    for (const slot of BODY_REACH) {
      const it = c.body.slots[slot];
      if (it) out.push({ ref: { kind: 'slot', owner: 'body', slot }, view: slotView(it, c.charge)!, tier: ITEMS[it.id].tier });
    }
  }
  const cargo = storeCargo(s, c);
  cargo?.stacks.forEach((st, i) => {
    const it = peek(cargo, i);
    if (!it) return;
    const view = slotView(it, c.charge)!;
    if (it.id !== 'charge' && st.count > 1) view.count = st.count;
    out.push({ ref: { kind: 'store', store: s, stack: i }, view, tier: ITEMS[it.id].tier });
  });
  return out;
}

export interface LooseLine { stack: number; name: string; colour: number; count: number; kg: number; keep: boolean }

/** Blocks and ore in a store, with their keep marks (the backpack's stay with you when the lander unloads). */
export function looseLines(cargo: Cargo, commodities: readonly string[]): LooseLine[] {
  const out: LooseLine[] = [];
  cargo.stacks.forEach((s, i) => {
    if (s.item.kind === 'item') return;
    out.push({ stack: i, name: itemName(s.item, commodities), colour: itemColour(s.item, commodities), count: s.count, kg: s.kg, keep: s.keep });
  });
  return out;
}

export type Px = readonly [number, number];
/** Where the two figures' pictures sit in the screen (layout C as approved). */
export const FIG = { frontX: 70, backX: 400, top: 20 } as const;

/** The slots' top-left corners: beside the front and back figures' projected anchors, the belt as a row under the hands. */
export function slotPositions(front: Readonly<Record<SlotId, Px>>, back: Readonly<Record<SlotId, Px>>): Record<SlotId, Px> {
  const f = (s: SlotId, dx: number, dy: number): Px => [front[s][0] + FIG.frontX + dx, front[s][1] + FIG.top + dy];
  const b = (s: SlotId, dx: number, dy: number): Px => [back[s][0] + FIG.backX + dx, back[s][1] + FIG.top + dy];
  const cx = (front.belt1[0] + front.belt4[0]) / 2 + FIG.frontX, y = Math.max(front.belt1[1], front.belt4[1]) + FIG.top + 85;
  return {
    helmet: f('helmet', -36, -70), suit: f('suit', -36, -36), right: f('right', -90, -36), left: f('left', 20, -36),
    boots: f('boots', -36, -30), belt1: [cx - 162, y], belt2: [cx - 80, y], belt3: [cx + 2, y], belt4: [cx + 84, y],
    breath: b('breath', -36, -60), jet: b('jet', 20, -36), backpack: b('backpack', -36, -10),
  };
}

/** A string that changes whenever anything the screen shows changes (checked at the HUD's rate while it is open). */
export function contextKey(c: EquipContext): string {
  const kit = (k: Equipment | null) => (k ? SLOT_IDS.map((s) => {
    const it = k.slots[s];
    return it ? `${it.id}:${it.count ?? ''}:${it.pack != null ? Math.round(c.charge(it.pack) * 100) : ''}` : '-';
  }).join(',') : 'none');
  const cargo = (x: Cargo | null | undefined) => (x ? x.stacks.map((s) => `${s.count}:${Math.round(s.kg)}:${s.keep ? 1 : 0}`).join(',') : 'none');
  return [kit(c.me), kit(c.body), c.aboard, c.gravity, cargo(c.stores.locker), cargo(c.stores.backpack), cargo(c.stores.mule),
    cargo(c.body?.backpack())].join('|');
}
```
(`contextKey` also covers the backpack's stacks through `c.me` only by kit; the backpack store is keyed by `cargo(...)`.)

- [ ] **Step 4: `Stage.figure`** in `src/game/itemIcons.ts` (imports `buildFigure, type Figure`, `type Look`,
  `SLOT_IDS, type SlotId`):
```ts
  private fig: { key: string; f: Figure } | null = null;
  private readonly at = new THREE.Vector3();

  /**
   * Draws a figure as the equipment screen shows it, w × h CSS pixels: built once per look, turned by yaw (half a
   * turn more for the back view), the camera in front as in the mockup. Returns every slot anchor's pixel.
   */
  figure(look: Look, yaw: number, back: boolean, w: number, h: number): Record<SlotId, [number, number]> {
    const key = JSON.stringify(look);
    if (this.fig?.key !== key) {
      if (this.fig) disposeGeometry(this.fig.f.root);
      this.fig = { key, f: buildFigure(look, this.mats) };
    }
    const f = this.fig.f, cam = this.camera;
    f.root.rotation.y = yaw + (back ? Math.PI : 0);
    f.root.updateMatrixWorld(true);
    cam.fov = 30;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cam.position.set(-0.6, 1.2, -4.7);
    cam.lookAt(0, 0.93, 0);
    cam.updateMatrixWorld(true);
    this.render(f.root, w, h);
    const out = {} as Record<SlotId, [number, number]>;
    for (const s of SLOT_IDS) {
      const a = f.anchors[s];
      this.at.copy(a.at);
      a.obj.localToWorld(this.at).project(cam);
      out[s] = [((this.at.x + 1) / 2) * w, ((1 - this.at.y) / 2) * h];
    }
    return out;
  }
```

- [ ] **Step 5: `src/game/equipmentScreen.ts`**

```ts
import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { ABOARD_ONLY, SLOT_IDS, fits, statsOf, type Look, type MoveResult, type SlotId } from './equipment';
import {
  contextKey, itemAt, looseLines, previewLook, previewSlot, slotPositions, statRows, storeCargo, storeTabs, storeTiles,
  type EquipContext, type Px, type SpotRef, type StoreId,
} from './equipView';
import type { Icons, Stage } from './itemIcons';
import { itemTitle, slotView } from './kitPlay';
import { formatMass } from './pickup';

/** What the screen asks of the session. */
export interface EquipSource {
  view(): EquipContext;
  move(from: SpotRef, to: SpotRef): MoveResult;
  toggleKeep(store: StoreId, i: number): void;
}

const LABEL: Record<SlotId, string> = {
  helmet: 'Helmet', suit: 'Suit', breath: 'Breathing', jet: 'Jetpack', backpack: 'Backpack', boots: 'Boots',
  right: 'Right hand', left: 'Left hand', belt1: '1', belt2: '2', belt3: '3', belt4: '4',
};
/** An empty slot shows the faded picture of a tier 1 item for it. */
const BLANK: Record<SlotId, ItemId> = {
  helmet: 'helmet1', suit: 'suit1', breath: 'breath1', jet: 'jet1', backpack: 'backpack1', boots: 'boots1',
  right: 'laser1', left: 'laser1', belt1: 'charge', belt2: 'charge', belt3: 'charge', belt4: 'charge',
};
const TAB_NAME: Record<StoreId, string> = { locker: 'Lander locker', backpack: 'Backpack', mule: 'Mule', body: 'Body' };
/** Anchor pixels for laying out the slots when there is no stage to project them (no WebGL). */
const FALLBACK: Record<SlotId, Px> = {
  helmet: [155, 95], suit: [155, 200], right: [110, 300], left: [200, 300], boots: [155, 560], belt1: [125, 270],
  belt2: [140, 272], belt3: [170, 272], belt4: [185, 270], breath: [155, 210], jet: [200, 230], backpack: [155, 300],
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

interface SlotEl { root: HTMLElement; img: HTMLImageElement; tier: HTMLElement }

/**
 * The equipment screen (equipment design, 5), layout C: front and back figures with the slots on them, a stats panel
 * and picture tabs of storage. Drag a picture onto a slot (green if it fits, red if not) or back to storage; hover a
 * stored item to see it worn and its stats before → after; drag a figure to turn both. Tab or Esc closes; the game
 * goes on meanwhile.
 */
export class EquipmentScreen {
  private readonly root: HTMLElement;
  private readonly figs: HTMLCanvasElement[];
  private readonly slots = new Map<SlotId, SlotEl>();
  private readonly statsEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly loose: HTMLElement;
  private readonly status: HTMLElement;
  private ctx: EquipContext | null = null;
  private tab: StoreId | null = null;
  private yaw = 0;
  private preview: Look | null = null;
  private drag: SpotRef | null = null;
  private key = '';
  private layoutKey = '';
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly stage: Stage | null, private readonly icons: Icons, private readonly source: EquipSource) {
    const [W, H] = T.equip.figurePx;
    const r = (this.root = el('div', 'equip-screen', parent));
    r.hidden = true;
    el('div', 'eq-title', r, 'EQUIPMENT');
    el('div', 'eq-cap', r, 'Front').style.left = '215px';
    el('div', 'eq-cap', r, 'Back').style.left = '545px';
    this.figs = [70, 400].map((x) => {
      const c = el('canvas', 'eq-fig', r);
      const pr = Math.min(2, window.devicePixelRatio || 1);
      c.width = W * pr;
      c.height = H * pr;
      c.style.cssText = `left:${x}px;top:20px;width:${W}px;height:${H}px`;
      return c;
    });
    for (const s of SLOT_IDS) {
      const root = el('div', 'eq-slot', r);
      const img = el('img', '', root);
      const tier = el('span', 'eq-tier', root);
      el('span', 'eq-lab', root, LABEL[s]);
      this.slots.set(s, { root, img, tier });
      const ref: SpotRef = { kind: 'slot', owner: 'me', slot: s };
      root.ondragstart = (e) => {
        this.drag = ref;
        e.dataTransfer?.setData('text/plain', s);
      };
      root.ondragover = (e) => {
        e.preventDefault();
        const it = this.drag && this.ctx ? itemAt(this.drag, this.ctx) : null;
        root.classList.toggle('ok', fits(it, s, !!this.ctx?.aboard));
        root.classList.toggle('bad', !fits(it, s, !!this.ctx?.aboard));
      };
      root.ondragleave = () => root.classList.remove('ok', 'bad');
      root.ondrop = (e) => {
        e.preventDefault();
        root.classList.remove('ok', 'bad');
        if (this.drag) this.moveTo(this.drag, ref);
      };
    }
    this.statsEl = el('div', 'eq-stats', r);
    const store = el('div', 'eq-store', r);
    this.tabsEl = el('div', 'eq-tabs', store);
    this.grid = el('div', 'eq-grid', store);
    this.loose = el('div', 'eq-loose', store);
    store.ondragover = (e) => e.preventDefault();
    store.ondrop = (e) => {
      e.preventDefault();
      if (this.drag && this.tab && !(this.drag.kind === 'store' && this.drag.store === this.tab)) {
        this.moveTo(this.drag, { kind: 'store', store: this.tab, stack: -1 });
      }
    };
    this.status = el('div', 'eq-status', r);
    el('p', 'eq-hint', r, 'Drag an item onto the body to wear it, back to storage to take it off. Drag a figure to turn it. Tab or Esc closes.');

    // Turning the figures by dragging them.
    let turning: number | null = null;
    for (const c of this.figs) {
      c.onpointerdown = (e) => {
        turning = e.clientX;
        c.setPointerCapture(e.pointerId);
      };
      c.onpointermove = (e) => {
        if (turning === null) return;
        this.yaw += (e.clientX - turning) * T.equip.figureTurn;
        turning = e.clientX;
        this.drawFigures();
      };
      c.onpointerup = () => (turning = null);
    }
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && this.isOpen()) this.close();
    };
    // Clicking the view takes the pointer back: the screen is done with.
    const lock = () => {
      if (document.pointerLockElement) this.close();
    };
    window.addEventListener('keydown', key);
    document.addEventListener('pointerlockchange', lock);
    this.unbind = () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('pointerlockchange', lock);
    };
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Opens on a tab (the first open one by default) and frees the pointer so the screen can be used. */
  open(tab?: StoreId): void {
    this.root.hidden = false;
    if (tab) this.tab = tab;
    this.key = '';
    this.preview = null;
    this.status.textContent = '';
    this.refresh();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  close(): void {
    this.root.hidden = true;
    this.drag = null;
    this.preview = null;
  }

  toggle(tab?: StoreId): void {
    if (this.isOpen()) this.close();
    else this.open(tab);
  }

  /** Redraws when anything shown has changed (the session calls this at the HUD's rate while open). */
  refresh(): void {
    if (!this.isOpen()) return;
    const c = (this.ctx = this.source.view());
    const k = contextKey(c);
    if (k === this.key) return;
    this.key = k;
    const tabs = storeTabs(c);
    if (!this.tab || !tabs.includes(this.tab)) this.tab = tabs[0] ?? null;
    this.layout(c);
    this.drawFigures();
    this.fillSlots(c);
    this.fillStats(null);
    this.fillStore(c, tabs);
  }

  dispose(): void {
    this.unbind();
    this.root.remove();
  }

  private moveTo(from: SpotRef, to: SpotRef): void {
    const r = this.source.move(from, to);
    this.status.textContent = r.ok ? '' : r.why;
    this.status.classList.toggle('warn', !r.ok);
    this.drag = null;
    this.preview = null;
    this.key = '';
    this.refresh();
  }

  /** Slot places follow the figures' anchors, projected once per worn look with the figures unturned. */
  private layout(c: EquipContext): void {
    const look = c.me.look(), k = JSON.stringify(look);
    if (k === this.layoutKey) return;
    this.layoutKey = k;
    const [W, H] = T.equip.figurePx;
    const front = this.stage ? this.stage.figure(look, 0, false, W, H) : FALLBACK;
    const back = this.stage ? this.stage.figure(look, 0, true, W, H) : FALLBACK;
    const pos = slotPositions(front, back);
    for (const [s, e] of this.slots) {
      e.root.style.left = `${Math.round(pos[s][0])}px`;
      e.root.style.top = `${Math.round(pos[s][1])}px`;
    }
  }

  private drawFigures(): void {
    const c = this.ctx;
    if (!c || !this.stage) return;
    const [W, H] = T.equip.figurePx, look = this.preview ?? c.me.look();
    this.figs.forEach((canvas, i) => {
      this.stage!.figure(look, this.yaw, i === 1, W, H);
      const g = canvas.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.drawImage(this.stage!.canvas(), 0, 0, canvas.width, canvas.height);
    });
  }

  private fillSlots(c: EquipContext): void {
    for (const [s, e] of this.slots) {
      const it = c.me.slots[s], locked = !c.aboard && ABOARD_ONLY.has(s);
      const src = this.icons[it?.id ?? BLANK[s]];
      if (e.img.getAttribute('src') !== src) e.img.src = src;
      e.root.classList.toggle('empty', !it);
      e.root.classList.toggle('locked', locked);
      e.tier.textContent = it ? `T${ITEMS[it.id].tier}` : '';
      e.root.title = it ? itemTitle(slotView(it, c.charge)!) : `${LABEL[s]}: empty`;
      e.root.draggable = !!it && !locked;
    }
  }

  /** The stats now, or before → after while a stored item is hovered. */
  private fillStats(after: Look | null): void {
    const c = this.ctx;
    if (!c) return;
    const now = statsOf(c.me.look());
    const rows = statRows(now, after ? statsOf(after) : now, c.gravity);
    this.statsEl.textContent = '';
    el('div', 'eq-world', this.statsEl, `Gravity ${c.gravity.toFixed(2)} m/s²`);
    for (const r of rows) {
      const row = el('div', 'eq-row', this.statsEl);
      el('span', 'eq-ic', row, r.icon);
      el('span', 'eq-name', row, r.label);
      el('em', r.change, row, r.before ? `${r.before} → ${r.after}` : r.after);
    }
  }

  private fillStore(c: EquipContext, tabs: StoreId[]): void {
    this.tabsEl.textContent = '';
    for (const t of tabs) {
      const b = el('button', t === this.tab ? 'eq-tab on' : 'eq-tab', this.tabsEl);
      b.type = 'button';
      b.title = TAB_NAME[t];
      const pic = t === 'backpack' ? c.me.slots.backpack?.id : t === 'body' ? c.body?.slots.suit?.id ?? 'suit1' : null;
      if (pic) el('img', '', b).src = this.icons[pic];
      else b.textContent = t === 'locker' ? '🚀' : '🚜';
      b.onclick = () => {
        this.tab = t;
        this.key = '';
        this.refresh();
      };
    }
    this.grid.textContent = '';
    this.loose.textContent = '';
    if (!this.tab) {
      el('p', 'muted', this.grid, 'Nothing to take from here.');
      return;
    }
    const tab = this.tab;
    for (const tile of storeTiles(tab, c)) {
      const t = el('div', 'eq-tile', this.grid);
      t.draggable = true;
      el('img', '', t).src = this.icons[tile.view.id];
      el('span', 'eq-tier', t, `T${tile.tier}`);
      if (tile.view.count !== undefined) el('span', 'eq-count', t, String(tile.view.count));
      t.title = itemTitle(tile.view);
      t.ondragstart = (e) => {
        this.drag = tile.ref;
        e.dataTransfer?.setData('text/plain', tile.view.id);
      };
      t.onmouseenter = () => {
        const it = itemAt(tile.ref, c);
        if (!it) return;
        this.preview = previewLook(c.me.look(), previewSlot(it), it.id);
        this.drawFigures();
        this.fillStats(this.preview);
      };
      t.onmouseleave = () => {
        this.preview = null;
        this.drawFigures();
        this.fillStats(null);
      };
    }
    const cargo = storeCargo(tab, c);
    if (cargo && tab !== 'locker') {
      for (const l of looseLines(cargo, c.commodities)) {
        const b = el('button', l.keep ? 'eq-line kept' : 'eq-line', this.loose);
        b.type = 'button';
        el('span', 'swatch', b).style.background = `#${l.colour.toString(16).padStart(6, '0')}`;
        el('span', 'eq-line-name', b, `${l.name}${l.count > 1 ? ` × ${l.count}` : ''} · ${formatMass(l.kg)}`);
        if (tab === 'backpack') {
          el('span', 'keep-mark', b, l.keep ? '★ keep' : 'keep?');
          b.title = 'Kept items stay with you when the lander unloads';
          b.onclick = () => {
            this.source.toggleKeep(tab, l.stack);
            this.key = '';
            this.refresh();
          };
        }
      }
    }
  }
}
```

- [ ] **Step 6: CSS** (`src/game/game.css`, the mockup's look; replaces the `.pack-panel` rules)

```css
.equip-screen { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(1400px, 98vw); height: 660px; pointer-events: auto; font: 13px/1.35 'Work Sans', system-ui, sans-serif; text-shadow: none; color: #d8dde3; background: #12161b; border: 1px solid #2a333d; border-radius: 10px; overflow: hidden; }
.eq-title { position: absolute; top: 10px; left: 16px; font-size: 15px; font-weight: 600; letter-spacing: 0.04em; color: #e8edf2; }
.eq-cap { position: absolute; top: 40px; font-size: 11px; color: #7f8b97; text-transform: uppercase; letter-spacing: 0.08em; }
.eq-fig { position: absolute; z-index: 1; cursor: grab; }
.eq-slot { position: absolute; z-index: 2; width: 72px; height: 72px; border: 1px dashed #4a5866; border-radius: 10px; background: #171d24cc; transition: background 0.12s; }
.eq-slot img { width: 100%; height: 100%; display: block; pointer-events: none; }
.eq-slot.empty img { opacity: 0.18; filter: grayscale(1); }
.eq-lab { position: absolute; left: 0; right: 0; top: 100%; margin-top: 2px; text-align: center; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #7f8b97; white-space: nowrap; }
.eq-slot.ok { background: #1e3a2acc; border: 1px solid #4caf78; }
.eq-slot.bad { background: #3a1e1ecc; border-color: #c45050; }
.eq-slot.locked { opacity: 0.4; }
.eq-slot.locked::after { content: '🔒'; position: absolute; right: 3px; top: 1px; font-size: 12px; }
.eq-tier { position: absolute; right: 4px; bottom: 3px; font-size: 10px; font-weight: 700; color: #e2b955; text-shadow: 0 1px 2px #000; }
.eq-count { position: absolute; left: 5px; bottom: 3px; font-size: 11px; font-weight: 700; color: #eef2f5; text-shadow: 0 1px 2px #000; }
.eq-stats { position: absolute; left: 740px; top: 44px; width: 220px; z-index: 3; padding: 10px 12px; background: #151b21; border: 1px solid #26303a; border-radius: 8px; }
.eq-stats .eq-world { color: #7f8b97; font-size: 11px; letter-spacing: 0.06em; }
.eq-stats .eq-row { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 2px 0; }
.eq-stats .eq-ic { width: 22px; font-size: 15px; }
.eq-stats .eq-name { flex: 1; }
.eq-stats em { font-style: normal; font-weight: 600; color: #eef2f5; }
.eq-stats em.up { color: #5fd08a; }
.eq-stats em.down { color: #e06a6a; }
.eq-store { position: absolute; left: 975px; right: 10px; top: 44px; bottom: 40px; z-index: 3; overflow: auto; }
.eq-tabs { display: flex; gap: 6px; margin-bottom: 8px; }
.eq-tab { width: 44px; height: 34px; display: flex; align-items: center; justify-content: center; padding: 0; font-size: 18px; color: inherit; background: #1d242c; border: 1px solid #33404c; border-radius: 7px; cursor: pointer; }
.eq-tab img { width: 30px; height: 30px; }
.eq-tab.on { background: #2c4a63; border-color: #4d7ca3; }
.eq-grid { display: flex; flex-wrap: wrap; gap: 7px; }
.eq-tile { position: relative; width: 72px; height: 72px; border: 1px solid #33404c; border-radius: 10px; background: #1a2028; cursor: grab; }
.eq-tile img { width: 100%; height: 100%; display: block; pointer-events: none; }
.eq-tile:hover { border-color: #5a8fbd; background: #1f2933; }
.eq-loose { display: flex; flex-direction: column; gap: 4px; margin-top: 10px; }
.eq-line { display: flex; align-items: center; gap: 8px; padding: 5px 8px; color: inherit; font: inherit; text-align: left; background: #171b28; border: 1px solid #262c3d; border-radius: 6px; }
.eq-line.kept { border-color: #ffd24f; }
.eq-line .swatch { width: 10px; height: 10px; }
.eq-line-name { flex: 1; }
.eq-line .keep-mark { color: #8f98ac; font-size: 12px; }
.eq-status { position: absolute; left: 16px; bottom: 30px; font-size: 13px; }
.eq-status.warn { color: #ffb36b; }
.eq-hint { position: absolute; left: 16px; bottom: 8px; margin: 0; font-size: 12px; color: #7f889c; }
```

- [ ] **Step 7: The session, HUD and page**

`src/game/session.ts`:
- Import `move as moveItem, type MoveResult` from `./equipment`, and `resolveSpot, type EquipContext, type SpotRef,
  type StoreId` from `./equipView`, `type EquipSource` from `./equipmentScreen`.
- `onPanel: (tab?: StoreId) => void = () => {};` (doc: "Tab: the equipment screen; E at a body opens its tab").
- Add:
```ts
  /** What the equipment screen works on (equipment design, 5). */
  equipSource(): EquipSource {
    return {
      view: () => this.equipContext(),
      move: (from, to) => this.equipMove(from, to),
      toggleKeep: (store, i) => this.toggleKeep(store, i),
    };
  }

  /** The kit of a body within bodyReach, or null; aboard there is none. */
  private reachBody(): Equipment | null {
    if (this.aboard) return null;
    const i = this.crew.nearBody(this.chest, O.bodyReach);
    return i >= 0 ? this.crew.bodies[i].kit : null;
  }

  private equipContext(): EquipContext {
    const p = this.planet, bag = this.kit.backpack();
    return {
      me: this.kit,
      body: this.reachBody(),
      aboard: this.aboard,
      gravity: p ? typeOf(p).gravity : 0,
      stores: {
        ...(this.aboard ? { locker: this.lander.locker } : {}),
        ...(bag ? { backpack: bag } : {}),
        ...(this.muleNear() ? { mule: this.mule.cargo } : {}),
      },
      charge: this.chargeOf,
      commodities: p?.meta.geology.commodities ?? [],
    };
  }

  /** A drop on the equipment screen: the move, then everything that follows the kit, and a save. */
  private equipMove(from: SpotRef, to: SpotRef): MoveResult {
    if (this.over || this.waiting) return { ok: false, why: 'Not now' };
    const c = this.equipContext();
    const a = resolveSpot(from, c), b = resolveSpot(to, c);
    if (!a || !b) return { ok: false, why: 'Out of reach' };
    const r = moveItem(a, b, { me: this.kit, aboard: this.aboard, suitLimitKg: this.suitLimit() });
    if (!r.ok) return r;
    this.kitChanged();
    // Aboard a bigger breathing pack fills from the ship's oxygen (only what it lacks).
    if (this.aboard) this.shipAir.refill(this.oxygen);
    if ((from.kind === 'slot' && from.owner === 'body') || (to.kind === 'slot' && to.owner === 'body')) this.drawBodies();
    this.muleDrawn.kg = -1;
    this.fixSelected();
    this.saveNow();
    return r;
  }
```
- `toggleKeep(store: StoreId, i: number)`: the cargo is `store === 'backpack' ? this.kit.backpack() : null` (only the
  backpack's marks mean anything), then as before.
- `press('equipment')` calls `this.onPanel()`; `clickCockpit`'s equip line `this.onPanel('locker')`.
- `board`'s body branch becomes `if (i >= 0) this.onPanel('body');` (the `moveUpTo` import goes).

`src/game/hud.ts`: remove the backpack panel (`packPanel`, `packList`, `muleList`, `muleHead`, `onKeep`,
`togglePanel`, `closePanel`, `isOpen`, the key and pointer-lock listeners, and the boarding close); the short
backpack list on the side stays. The body prompt reads `E: the body's kit`.

`src/main.ts`:
```ts
import { EquipmentScreen } from './game/equipmentScreen';
const screen = new EquipmentScreen(hudRoot, stage, icons, session.equipSource());
session.onPanel = (tab) => screen.toggle(tab);
session.onHud = (h) => {
  hud.update(h);
  screen.refresh();
};
```
the `hud.onKeep` line goes; `play` calls `screen.close()` beside `hud.reset()`; `onRunOver` calls `screen.close()` in place of `hud.closePanel()`.
(`hudRoot` has `pointer-events: none`; the screen sets `pointer-events: auto` on itself.)

- [ ] **Step 8: Run until green**

Run: `npx vitest run tests/game/equipView.test.ts`
Expected: PASS. Then `npx tsc --noEmit`, `npm test`, `npm run build`: PASS.

- [ ] **Step 9: Look at it** (real GPU): Tab outside shows the backpack (and the mule within 8 m); the suit,
  helmet, breathing pack, jetpack and boots slots are locked and refuse drops; aboard the locker tab opens and every
  slot takes its items: the slot lights green or red under a drag, the old item goes back to the tab it came from,
  hovering a stored jetpack shows it on the back figure and "Jet fuel 3 s → 8 s"; dragging a figure turns both; the
  air keeps draining outside while the screen is open; Tab and Esc close it.

- [ ] **Step 10: Commit**

```bash
git add src/game/equipView.ts src/game/equipmentScreen.ts src/game/itemIcons.ts src/game/session.ts src/game/hud.ts src/game/game.css src/main.ts tests/game/equipView.test.ts
git commit -m "feat(game): the equipment screen with front and back figures"
```

---

### Task 7: First-person arms, the helmet lamp and the survey visor

Spec sections 2 (lamp, survey helmet) and 6 (first person), and the lamp rule of section 9. Replaces the hung laser
barrel (`buildLaserTool`).

**Files:** create `src/game/fpArms.ts`, `src/game/helmetLamp.ts`, `src/game/survey.ts`; modify
`src/data/tuning.ts` (`figure.fpElbow`, `figure.fpHand`), `src/game/figurePose.ts` (`fpSway`),
`src/game/landerModel.ts` (delete `buildLaserTool`), `src/game/session.ts`, `src/game/hud.ts`, `src/game/game.css`;
tests `tests/game/fpArms.test.ts`, `tests/game/helmetLamp.test.ts`, `tests/game/survey.test.ts`, add to
`tests/game/figurePose.test.ts`.

**Interfaces**

Consumes: `ModelMaterials`, `SUIT_LOOKS`, `buildItem`, `part`, `disposeGeometry` (Task 4); `Gait` (Task 4);
`Stats.lampRange`, `Stats.survey` (Task 1); `AimHit` (`src/voxel/aim.ts`), `DigSession.info` (`scene.dig`).

Produces:
```ts
// figurePose.ts
export function fpSway(phase: number, moving: number, out: { x: number; y: number }): { x: number; y: number };
// fpArms.ts
export class FpArms {
  readonly root: THREE.Group;                                   // hung on the camera
  constructor(mats: ModelMaterials);
  setLook(look: Look): void; update(phase: number, moving: number): void;
  muzzle(out: THREE.Vector3): boolean; dispose(): void;
}
// helmetLamp.ts
export class HelmetLamp {
  readonly light: THREE.SpotLight;
  constructor(add: (o: THREE.Object3D, key: string) => void);
  setRange(m: number): void; place(eye: Vec3, dir: Vec3, on: boolean): void;
}
// survey.ts
export const UNKNOWN: number;                                   // -1
export function surveyColumn(block: BlockPos, normal: BlockPos, depth: number,
  info: (b: BlockPos) => { exists: boolean; material: number } | null, out?: number[]): number[];
export function surveyText(ids: readonly number[], name: (id: number) => string): string;
// session.ts: HudState gains visor: string | null
```

Tuning, added to `figure`:
```ts
    fpElbow: [0.3, -0.42, -0.28],   // m in camera space (right, up, back): the right elbow; the left mirrors it
    fpHand: [0.24, -0.24, -0.55],   // m: the right hand
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/figurePose.test.ts` (import `fpSway`):
```ts
  it('sways the first-person arms with the stride, still when standing', () => {
    const o = { x: 1, y: 1 };
    const still = fpSway(0.25, 0, o);
    expect(Math.abs(still.x) + Math.abs(still.y)).toBe(0);
    expect(fpSway(0.25, 1, o).x).toBeCloseTo(F.fpSway, 9);
    expect(fpSway(0, 1, o).y).toBeCloseTo(-F.fpBob, 9);
    expect(fpSway(0.25, 3, o).x).toBeCloseTo(F.fpSway, 9); // no wider than a full stride
  });
```

`tests/game/fpArms.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FpArms } from '../../src/game/fpArms';
import { ModelMaterials } from '../../src/game/itemModels';

describe('first-person arms', () => {
  it('holds the hand items, with the laser muzzle ahead of the view', () => {
    const a = new FpArms(new ModelMaterials());
    a.setLook({ suit: 'suit2', right: 'laser2', left: 'pack' });
    const m = new THREE.Vector3();
    expect(a.muzzle(m)).toBe(true);
    expect(m.z).toBeLessThan(-0.6);
    expect(m.x).toBeGreaterThan(0);
    a.setLook({ suit: 'suit2', left: 'laser2' });
    expect(a.muzzle(m)).toBe(false); // only the right hand's laser fires
  });

  it('rebuilds only when the suit or the hands change', () => {
    const a = new FpArms(new ModelMaterials());
    a.setLook({ suit: 'suit1', right: 'laser1' });
    const first = a.root.children[0].children[0];
    a.setLook({ suit: 'suit1', right: 'laser1', boots: 'boots3' });
    expect(a.root.children[0].children[0]).toBe(first);
    a.setLook({ suit: 'suit3', right: 'laser1' });
    expect(a.root.children[0].children[0]).not.toBe(first);
  });

  it('sways with walking', () => {
    const a = new FpArms(new ModelMaterials());
    a.setLook({ suit: 'suit1' });
    a.update(0.25, 1);
    expect(a.root.children[0].position.x).toBeGreaterThan(0);
    a.update(0.25, 0);
    expect(a.root.children[0].position.x).toBe(0);
  });
});
```

`tests/game/helmetLamp.test.ts`:
```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { HelmetLamp } from '../../src/game/helmetLamp';

describe('helmet lamp', () => {
  it('stays one spotlight in the scene and only dims to nothing', () => {
    const s = new THREE.Scene();
    const l = new HelmetLamp((o) => void s.add(o));
    const lights = () => s.children.filter((c) => c instanceof THREE.Light).length;
    expect(lights()).toBe(1);
    const eye = { x: 1, y: 2, z: 3 }, dir = { x: 0, y: 0, z: -1 };
    l.place(eye, dir, true);
    expect(l.light.intensity).toBe(0); // basic helmet: no lamp
    l.setRange(30);
    l.place(eye, dir, true);
    expect(l.light.intensity).toBe(T.equip.lamp.intensity);
    expect(l.light.distance).toBe(30);
    expect(l.light.target.position.toArray()).toEqual([1, 2, 2]);
    l.place(eye, dir, false);
    expect(l.light.intensity).toBe(0);
    expect(lights()).toBe(1);
    expect(l.light.castShadow).toBe(false);
  });
});
```

`tests/game/survey.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { UNKNOWN, surveyColumn, surveyText } from '../../src/game/survey';

describe('survey visor', () => {
  it('reads the aimed block and what lies behind it, deeper along the aim', () => {
    // Looking along −x at a face whose normal is +x: behind is x − 1, x − 2, x − 3.
    const world = (b: { x: number }) => (b.x === 7 ? null : { exists: b.x !== 8, material: b.x === 10 ? 25 : 27 });
    expect(surveyColumn({ x: 10, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 3, world)).toEqual([25, 27, 0, UNKNOWN]);
    expect(surveyColumn({ x: 10, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 0, world)).toEqual([25]);
  });

  it('words it for the visor', () => {
    const name = (id: number) => (id === 25 ? 'Granite' : 'Iron-nickel');
    expect(surveyText([25, 27, 0, UNKNOWN], name)).toBe('Granite · behind: Iron-nickel, open, ?');
    expect(surveyText([25], name)).toBe('Granite');
  });
});
```

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run tests/game/figurePose.test.ts tests/game/fpArms.test.ts tests/game/helmetLamp.test.ts tests/game/survey.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

`src/game/figurePose.ts`, add:
```ts
/** The first-person arms' sway with walking (spec 6): sideways and a bob, as wide as the stride, into `out`. */
export function fpSway(phase: number, moving: number, out: { x: number; y: number }): { x: number; y: number } {
  const m = clamp01(moving);
  out.x = F.fpSway * m * Math.sin(TAU * phase);
  out.y = -F.fpBob * m * Math.abs(Math.cos(TAU * phase));
  return out;
}
```

`src/game/fpArms.ts`:
```ts
import * as THREE from 'three';
import { ITEMS } from '../data/items';
import { TUNING as T } from '../data/tuning';
import type { Look } from './equipment';
import { fpSway } from './figurePose';
import { SUIT_LOOKS, buildItem, disposeGeometry, part, type ModelMaterials } from './itemModels';

const F = T.figure;
const Z = new THREE.Vector3(0, 0, 1);

/**
 * First-person arms (equipment design, 6): both forearms from the elbows on, in the suit's colours, gloved hands, and
 * the hand items held in them; hung on the camera, swaying with walking. The right hand's laser muzzle is where the
 * beam starts.
 */
export class FpArms {
  /** Hung on the camera by the owner. */
  readonly root = new THREE.Group();
  private readonly arms = new THREE.Group();
  private key = '';
  private tip: THREE.Object3D | null = null;
  private readonly sway = { x: 0, y: 0 };

  constructor(private readonly mats: ModelMaterials) {
    this.root.add(this.arms);
  }

  setLook(look: Look): void {
    const key = `${look.suit ?? ''}|${look.right ?? ''}|${look.left ?? ''}`;
    if (key === this.key) return;
    this.key = key;
    disposeGeometry(this.arms);
    this.arms.clear();
    this.tip = null;
    const s = SUIT_LOOKS[look.suit ? ITEMS[look.suit].tier : 0], k = s.r;
    const suit = this.mats.get(s.suit), glove = this.mats.get(s.trim, { metal: s.trimMetal });
    for (const side of [1, -1] as const) {
      const elbow = new THREE.Group();
      elbow.position.set(side * F.fpElbow[0], F.fpElbow[1], F.fpElbow[2]);
      const hand = new THREE.Vector3(side * F.fpHand[0], F.fpHand[1], F.fpHand[2]);
      const d = hand.clone().sub(elbow.position), len = d.length();
      elbow.quaternion.setFromUnitVectors(Z, d.normalize());
      part(new THREE.CylinderGeometry(0.05 * k, 0.042 * k, len, 8), suit, elbow, 0, 0, len / 2).rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(0.048 * k, 8, 6), glove, elbow, 0, 0, len).scale.set(1, 0.8, 1.3);
      this.arms.add(elbow);
      const held = side === 1 ? look.right : look.left;
      if (!held) continue;
      // Held level along the view, turned in a little.
      const item = buildItem(held, this.mats)!;
      item.position.set(hand.x, hand.y + 0.04, hand.z - 0.02);
      item.rotation.y = side * 0.08;
      this.arms.add(item);
      if (side === 1) this.tip = item.getObjectByName('muzzle') ?? null;
    }
  }

  /** Sways with the stride's phase, as much as the walker is moving (0 to 1). */
  update(phase: number, moving: number): void {
    fpSway(phase, moving, this.sway);
    this.arms.position.set(this.sway.x, this.sway.y, 0);
  }

  /** The right hand's laser muzzle in the world; false with no laser there. */
  muzzle(out: THREE.Vector3): boolean {
    if (!this.tip) return false;
    this.tip.getWorldPosition(out);
    return true;
  }

  dispose(): void {
    disposeGeometry(this.root);
    this.arms.clear();
    this.key = '';
    this.tip = null;
  }
}
```

`src/game/helmetLamp.ts`:
```ts
import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';

const L = T.equip.lamp;

/**
 * The helmet lamp (equipment design, 2 and 9): one spotlight from the helmet lighting where you look, added once at the
 * start of a visit and kept in the scene. With no lamp in the helmet, or aboard, its intensity is 0; it is never
 * removed or added during play, since a change in the scene's lights rebuilds every shader.
 */
export class HelmetLamp {
  readonly light = new THREE.SpotLight(L.color, 0, 0, L.angle, L.penumbra, L.decay);
  private range = 0;

  constructor(add: (o: THREE.Object3D, key: string) => void) {
    this.light.castShadow = false;
    add(this.light, 'helmet-lamp');
    add(this.light.target, 'helmet-lamp-target');
  }

  /** The worn helmet's reach, m; 0 for none. */
  setRange(m: number): void {
    this.range = Math.max(0, m);
  }

  /** At the eye, along the view; lit only when `on` and the helmet has a lamp. */
  place(eye: Vec3, dir: Vec3, on: boolean): void {
    this.light.intensity = on && this.range > 0 ? L.intensity : 0;
    this.light.distance = this.range;
    this.light.position.set(eye.x, eye.y, eye.z);
    this.light.target.position.set(eye.x + dir.x, eye.y + dir.y, eye.z + dir.z);
  }
}
```

`src/game/survey.ts`:
```ts
import type { BlockPos } from '../voxel/tools';

/** Ground not loaded yet. */
export const UNKNOWN = -1;

/**
 * The survey helmet's visor display (equipment design, 2): the aimed block's material, then up to `depth` blocks
 * behind it, deeper along the aim (away from the face the aim entered by). 0 is open space, UNKNOWN unloaded ground.
 */
export function surveyColumn(block: BlockPos, normal: BlockPos, depth: number,
  info: (b: BlockPos) => { exists: boolean; material: number } | null, out: number[] = []): number[] {
  out.length = 0;
  const p = { x: 0, y: 0, z: 0 };
  for (let k = 0; k <= depth; k++) {
    p.x = block.x - normal.x * k;
    p.y = block.y - normal.y * k;
    p.z = block.z - normal.z * k;
    const i = info(p);
    out.push(i ? (i.exists ? i.material : 0) : UNKNOWN);
  }
  return out;
}

/** "Granite · behind: Iron-nickel, open, ?". */
export function surveyText(ids: readonly number[], name: (id: number) => string): string {
  const word = (id: number) => (id === UNKNOWN ? '?' : id === 0 ? 'open' : name(id));
  return ids.length <= 1 ? word(ids[0] ?? UNKNOWN) : `${word(ids[0])} · behind: ${ids.slice(1).map(word).join(', ')}`;
}
```

`src/game/landerModel.ts`: delete `buildLaserTool`.

`src/game/session.ts`:
- Fields: `private fpArms: FpArms | null = null;` replacing `laserTool`; `private lamp: HelmetLamp | null = null;`;
  `private readonly fpGait = new Gait();`; `private sinceSurvey = Infinity;`, `private visor: string | null = null;`,
  `private readonly surveyIds: number[] = [];`.
- `begin`, in place of the laser tool:
```ts
    this.fpArms = new FpArms(mats);
    s.addObject(this.fpArms.root, 'figure');
    s.camera.add(this.fpArms.root);
    this.lamp = new HelmetLamp((o, k) => s.addObject(o, k));
```
  (both before the first frame, so the spotlight is in the scene when shaders first compile).
- `refreshKit` adds `this.fpArms?.setLook(this.kit.look()); this.lamp?.setRange(this.kit.stats().lampRange);`.
- `stop`: `this.fpArms?.root.removeFromParent(); this.fpArms?.dispose(); this.fpArms = null; this.lamp = null;`
  (the camera outlives the visit, so the arms come off it).
- `placeCamera` computes the view direction into `this.dir` for both views (move the three `d.x/d.y/d.z` lines above
  the branch), and after the views:
```ts
    const fp = this.fpArms;
    if (fp) {
      fp.root.visible = !shoulder && !this.aboard && !this.over;
      const speed = pl.onGround ? Math.hypot(pl.vx, pl.vz) : 0;
      fp.update(this.fpGait.step(dt, speed), speed / O.walk);
    }
    this.lamp?.place(eye, this.dir, !this.aboard && !this.over);
```
- `placeMuzzle`: first person `if (!this.fpArms?.muzzle(m)) { this.scene.setMuzzle(null); return; }` (the scene's
  default muzzle then; only a held laser fires anyway).
- `frame`, after `placeCamera`: the visor, at most every `surveyEvery`:
```ts
    this.sinceSurvey += dt;
    if (this.sinceSurvey >= T.equip.surveyEvery) {
      this.sinceSurvey = 0;
      const depth = this.kit.stats().survey, hit = this.scene.aimed(), dig = this.scene.dig;
      this.visor = depth > 0 && hit && dig && !this.aboard
        ? surveyText(surveyColumn(hit.block, hit.normal, depth, (b) => dig.info(b), this.surveyIds), (id) => material(id).name)
        : null;
    }
```
- `HudState` gains `visor: string | null`, set from `this.visor` in `hud()`.

`src/game/hud.ts`: a `visor` element (`el('div', 'visor', b)`), shown with the text when `s.visor` is set.
`src/game/game.css`:
```css
.visor { position: absolute; left: 50%; top: calc(50% - 48px); transform: translateX(-50%); padding: 2px 8px; font-size: 14px; color: #9fe6ff; background: rgba(8, 10, 18, 0.5); border: 1px solid rgba(111, 211, 255, 0.4); border-radius: 4px; white-space: nowrap; }
.hud-layer.aboard .visor { display: none; }
```

- [ ] **Step 4: Run until green**

Run: `npx vitest run tests/game/figurePose.test.ts tests/game/fpArms.test.ts tests/game/helmetLamp.test.ts tests/game/survey.test.ts`
Expected: PASS. Then `npx tsc --noEmit`, `npm test`, `npm run build`: PASS.

- [ ] **Step 5: Look at it** (real GPU): first person shows both forearms in the suit's colours holding the laser and
  whatever the left hand holds, swaying when walking; the beam leaves the held laser's muzzle; with the lamp helmet in
  a dark pit the lamp lights where you look (to 15 m; 30 m with the survey helmet), with the basic helmet nothing;
  the survey helmet's visor reads the aimed block and 3 m behind it. Swapping helmets aboard and stepping out causes
  no hitch (the light count never changes).

- [ ] **Step 6: Commit**

```bash
git add src/data/tuning.ts src/game/figurePose.ts src/game/fpArms.ts src/game/helmetLamp.ts src/game/survey.ts src/game/landerModel.ts src/game/session.ts src/game/hud.ts src/game/game.css tests/game/figurePose.test.ts tests/game/fpArms.test.ts tests/game/helmetLamp.test.ts tests/game/survey.test.ts
git commit -m "feat(game): first-person arms, the helmet lamp and the survey visor"
```

---

### Task 8: Dead crew brought home on the mule

Spec section 7 (the storage source on the spot came in Task 6). F aimed at a body with the mule within 8 m loads it
(about 80 kg plus its kit) and it is drawn lying in the bed; boarding with the mule within 10 m brings it aboard,
everything it wore goes into the locker, and the body is laid to rest.

**Files:** modify `src/game/crew.ts`, `src/game/cargo.ts` (`extraKg`), `src/game/muleModel.ts` (`bed`),
`src/game/astronaut.ts` (bodies in the bed), `src/scene/planetScene.ts` (`detachObject` takes an object from any
parent), `src/game/session.ts`, `src/game/hud.ts`; tests `tests/game/crew.test.ts`, `tests/game/cargo.test.ts`,
`tests/game/muleModel.test.ts`, `tests/game/astronaut.test.ts`.

**Interfaces**

Consumes: `Crew`, `Body` (Task 3); `Equipment.kitKg`, `put`, `SLOT_IDS` (Task 1); `BodyMarks` (Task 4);
`T.equip.bodyKg`, `T.equip.bodyAim`.

Produces:
```ts
// crew.ts
export function aimedBody(bodies: readonly Body[], eye: Vec3, dir: Vec3, reach: number, radius: number): number;
Crew.prototype.nearBody(at: Vec3, reach: number, mule?: Vec3): number;  // a body on the mule is where the mule is
Crew.prototype.bodyKg(i: number): number;                             // bodyKg + everything on its kit
Crew.prototype.loadOnMule(i: number): void;
Crew.prototype.muleKg(): number;                                      // the bodies in the mule's bed
Crew.prototype.bringAboard(locker: Cargo, hold: Cargo): number;       // bodies on the mule laid to rest, kit stowed
// cargo.ts
Cargo.prototype.extraKg: number;                                      // mass that is not a stack; in kg(), never saved
// muleModel.ts
MuleModel.bed: THREE.Group;                                           // the bed floor's centre, for bodies
// astronaut.ts
BodyMarks.prototype.set(bodies: readonly { x: number; y: number; z: number; look: Look; onMule: boolean }[], bed: THREE.Object3D | null): void;
// session.ts: HudState gains bodyAimed: boolean
```

- [ ] **Step 1: Write the failing tests**

Add to `tests/game/crew.test.ts` (import `aimedBody`, `Cargo`, `Equipment`, `ITEMS`, `packIdsIn` as needed):
```ts
  it('aims at the body nearest along the line of sight, not one behind or off it', () => {
    const c = new Crew([Equipment.dressed(), Equipment.dressed(), Equipment.dressed()]);
    c.die({ x: 0, y: 1, z: -5 });
    c.die({ x: 0, y: 1, z: -3 });
    const eye = { x: 0, y: 1.6, z: 0 }, dir = { x: 0, y: -0.12, z: -1 };
    const n = Math.hypot(dir.y, dir.z);
    const d = { x: 0, y: dir.y / n, z: dir.z / n };
    expect(aimedBody(c.bodies, eye, d, 7, 0.8)).toBe(1);
    expect(aimedBody(c.bodies, eye, { x: 1, y: 0, z: 0 }, 7, 0.8)).toBe(-1);
    expect(aimedBody(c.bodies, eye, d, 2, 0.8)).toBe(-1);
    c.bodies[1].onMule = true;
    expect(aimedBody(c.bodies, eye, d, 7, 0.8)).toBe(0);
  });

  it('weighs a body with its kit, loads it onto the mule and finds it there', () => {
    const c = Crew.start(ids());
    c.die({ x: 0, y: 0, z: 0 });
    const kit = c.bodies[0].kit;
    expect(c.bodyKg(0)).toBeCloseTo(T.equip.bodyKg + kit.kitKg(), 9);
    expect(c.muleKg()).toBe(0);
    c.loadOnMule(0);
    expect(c.muleKg()).toBeCloseTo(c.bodyKg(0), 9);
    expect(c.nearBody({ x: 0, y: 0, z: 0 }, 2)).toBe(-1);
    expect(c.nearBody({ x: 50, y: 0, z: 0 }, 2, { x: 51, y: 0, z: 0 })).toBe(0);
  });

  it('brings bodies on the mule aboard: kit into the locker, blocks into the hold, the body laid to rest', () => {
    const c = Crew.start(ids());
    c.current()!.backpack()!.add({ kind: 'block', material: GRANITE }, 2700);
    c.die({ x: 0, y: 0, z: 0 });
    c.die({ x: 9, y: 0, z: 0 });
    c.loadOnMule(0);
    const locker = new Cargo(Infinity), hold = new Cargo(T.gear.holdKg);
    expect(c.bringAboard(locker, hold)).toBe(1);
    expect(c.bodies).toHaveLength(1);
    expect(c.bodies[0].x).toBe(9);
    expect(hold.kg()).toBe(2700);
    const has = (id: string) => locker.stacks.some((s) => s.item.kind === 'item' && s.item.id === id);
    for (const id of ['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1', 'laser1', 'charge', 'pack']) expect(has(id)).toBe(true);
    expect(packIdsIn(locker).sort()).toEqual([1, 2]);
    expect(c.bringAboard(locker, hold)).toBe(0);
  });
```
Add to `tests/game/cargo.test.ts`:
```ts
  it('counts mass that is not a stack, and never saves it', () => {
    const c = new Cargo(1000);
    c.add({ kind: 'block', material: 1 }, 100);
    c.extraKg = 300;
    expect(c.kg()).toBe(400);
    expect(c.free()).toBe(600);
    expect(c.canAdd({ kind: 'block', material: 1 }, 650)).toBe(false);
    expect(Cargo.fromJSON(JSON.parse(JSON.stringify(c.toJSON()))).kg()).toBe(100);
  });
```
Add to `tests/game/muleModel.test.ts`:
```ts
  it('has a bed for a body', () => {
    const m = buildMule();
    expect(m.bed.parent).toBe(m.root);
    expect(m.bed.position.y).toBeGreaterThan(0.5);
  });
```
Add to `tests/game/astronaut.test.ts`:
```ts
  it('lays a body on the mule in its bed, without a beacon', () => {
    const { s, add } = scene();
    const bed = new THREE.Group();
    s.add(bed);
    const b = new BodyMarks(add, (o) => void o.removeFromParent(), new ModelMaterials());
    b.set([{ x: 0, y: 0, z: 0, look: { suit: 'suit1' }, onMule: true }, { x: 4, y: 0, z: 0, look: {}, onMule: false }], bed);
    expect(bed.children).toHaveLength(1);
    expect(s.children).toHaveLength(2); // the bed and the body on the ground
    b.set([], bed);
    expect(bed.children).toHaveLength(0);
    expect(s.children).toHaveLength(1);
  });
```
(and the Task 4 BodyMarks test's entries gain `onMule: false` and pass `null` as the bed.)

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run tests/game/crew.test.ts tests/game/cargo.test.ts tests/game/muleModel.test.ts tests/game/astronaut.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

`src/game/cargo.ts`:
```ts
  /** Mass held that is not a stack: bodies lying in the mule's bed. Counted in kg(); never saved (the crew saves them). */
  extraKg = 0;

  kg(): number {
    return this.stacks.reduce((n, s) => n + s.kg, this.extraKg);
  }
```

`src/game/crew.ts` (imports `Cargo` from `./cargo`, `SLOT_IDS, put` from `./equipment`):
```ts
/**
 * The body nearest along a line of sight (equipment design, 7: F aimed at the body): its chest within `radius` of the
 * ray, ahead and within `reach`; −1 for none. Bodies already on the mule are not aimed at.
 */
export function aimedBody(bodies: readonly Body[], eye: Vec3, dir: Vec3, reach: number, radius: number): number {
  let best = -1, bestT = Infinity;
  bodies.forEach((b, i) => {
    if (b.onMule) return;
    const dx = b.x - eye.x, dy = b.y - eye.y, dz = b.z - eye.z;
    const t = dx * dir.x + dy * dir.y + dz * dir.z;
    if (t <= 0 || t > reach || t >= bestT) return;
    if (Math.hypot(dx - dir.x * t, dy - dir.y * t, dz - dir.z * t) <= radius) {
      best = i;
      bestT = t;
    }
  });
  return best;
}

/** Everything on a kit into the locker; a backpack's blocks and ore into the hold, or the locker past its room. */
function stow(kit: Equipment, locker: Cargo, hold: Cargo): void {
  for (const s of SLOT_IDS) {
    const it = kit.slots[s];
    if (!it) continue;
    const bag = it.contents;
    if (bag) {
      for (let i = bag.stacks.length - 1; i >= 0; i--) {
        const st = bag.stacks[i];
        if (st.item.kind !== 'item') continue;
        for (let k = 0; k < st.count; k++) locker.add(st.item, st.kg / st.count);
        bag.stacks.splice(i, 1);
      }
      bag.moveInto(hold, true);
      bag.moveInto(locker, true); // what the hold has no room for: nothing is lost
      it.contents = undefined;
    }
    put(locker, it);
    kit.slots[s] = null;
  }
}
```
In the class:
```ts
  /** The index of the nearest body within `reach` of a point, or −1; a body on the mule is where the mule is. */
  nearBody(at: Vec3, reach: number, mule?: Vec3): number {
    let best = -1, bestD = reach;
    this.bodies.forEach((b, i) => {
      const p = b.onMule ? mule : b;
      if (!p) return;
      const d = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** A body on the mule weighs about bodyKg plus everything it wears and carries. */
  bodyKg(i: number): number {
    return T.equip.bodyKg + this.bodies[i].kit.kitKg();
  }

  loadOnMule(i: number): void {
    const b = this.bodies[i];
    if (b) b.onMule = true;
  }

  /** The bodies' mass in the mule's bed. */
  muleKg(): number {
    let kg = 0;
    this.bodies.forEach((b, i) => {
      if (b.onMule) kg += this.bodyKg(i);
    });
    return kg;
  }

  /** Boarding with the mule near: each body on it is brought aboard, its kit stowed, and laid to rest. How many. */
  bringAboard(locker: Cargo, hold: Cargo): number {
    let n = 0;
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      if (!this.bodies[i].onMule) continue;
      stow(this.bodies[i].kit, locker, hold);
      this.bodies.splice(i, 1);
      n++;
    }
    return n;
  }
```

`src/game/muleModel.ts`: `MuleModel` gains `/** The bed floor's centre: bodies lie here. */ bed: THREE.Group;`, built
after the bed walls:
```ts
  const bed = new THREE.Group();
  bed.position.set(0, floorY + t / 2, bedZ);
  root.add(bed);
```
and returned in the object.

`src/scene/planetScene.ts` `detachObject`: `o.removeFromParent();` (a body may lie in the mule's bed).

`src/game/astronaut.ts` `BodyMarks.set(bodies, bed)`: entries carry `onMule`; for one on the mule the group gets no
column or lamp, its position is `(0, 0, -0.9)` (the lying figure spans the bed, head toward the back), and after
`this.add(g, KEY)` (which gives its materials the curved-world patch) it is moved with `bed.add(g)`; with `bed` null a
body on the mule is skipped. `clear` uses `this.detach(g)` as before (now `removeFromParent`).

`src/game/session.ts`:
- `begin`, after the record is applied: `this.mule.cargo.extraKg = this.crew.muleKg();`.
- `drawBodies`: `this.bodies?.set(this.crew.bodies.map((b) => ({ x: b.x, y: b.y - CHEST, z: b.z, look: b.kit.look(), onMule: b.onMule })), this.muleModel?.bed ?? null);`
  and, in `begin`, call `drawBodies` after the mule's model is built.
- `reachBody` and every `nearBody` call pass `this.mule` as the third argument.
- `pickup`: with no aimed drop, `this.loadBody()`:
```ts
  /** F at a body with the mule within muleReach: onto the mule (equipment design, 7). */
  private loadBody(): void {
    this.eyeAt(this.eye);
    const dir = this.scene.camera.getWorldDirection(this.ray);
    const i = aimedBody(this.crew.bodies, this.eye, dir, G.reach, T.equip.bodyAim);
    if (i < 0) return;
    if (!this.muleNear()) {
      this.onMessage(`Bring the mule within ${G.muleReach} m to carry the body`, true);
      return;
    }
    const kg = this.crew.bodyKg(i), cargo = this.mule.cargo;
    if (kg > cargo.free()) {
      this.onMessage(`Mule full (${formatMass(cargo.kg())} of ${formatMass(cargo.limitKg)})`, true);
      return;
    }
    this.crew.loadOnMule(i);
    cargo.extraKg = this.crew.muleKg();
    this.muleDrawn.kg = -1;
    this.drawBodies();
    this.onMessage(`Body onto the mule (${formatMass(kg)})`);
    this.saveNow();
  }
```
- `enter`, inside the mule-within-`muleUnload` block, after unloading its cargo:
```ts
      const home = this.crew.bringAboard(this.lander.locker, this.lander.hold);
      if (home) {
        m.cargo.extraKg = this.crew.muleKg();
        this.drawBodies();
        this.packsStale = true;
        this.onMessage(`Brought ${home === 1 ? 'a crew member' : `${home} crew members`} home; their kit is in the locker`);
      }
```
- `hud()` sets `bodyAimed: !this.aboard && this.muleNear() && aimedBody(this.crew.bodies, this.eye, this.scene.camera.getWorldDirection(this.ray), G.reach, T.equip.bodyAim) >= 0`.

`src/game/hud.ts`: the prompt becomes
`s.aboard ? 'E: step out · click a screen' : s.canBoard ? 'E: board' : s.nearBody ? "E: the body's kit" : s.bodyAimed ? 'F: load the body onto the mule' : ''`.

- [ ] **Step 4: Run until green**

Run: `npx vitest run tests/game/crew.test.ts tests/game/cargo.test.ts tests/game/muleModel.test.ts tests/game/astronaut.test.ts`
Expected: PASS. Then `npx tsc --noEmit`, `npm test`, `npm run build`: PASS.

- [ ] **Step 5: Look at it** (real GPU, `game.debugOxygen(5)` to lose a crew member): the body lies in its kit; E
  beside it opens its tab (hands, belt, backpack); with the mule near, F loads it and it lies in the bed, the mule's
  load rising by about 80 kg plus the kit and the mule slowing to match; boarding with the mule within 10 m says the
  crew member is home, the locker has their suit, helmet and the rest, and their blocks are in the hold.

- [ ] **Step 6: Commit**

```bash
git add src/game/crew.ts src/game/cargo.ts src/game/muleModel.ts src/game/astronaut.ts src/scene/planetScene.ts src/game/session.ts src/game/hud.ts tests/game/crew.test.ts tests/game/cargo.test.ts tests/game/muleModel.test.ts tests/game/astronaut.test.ts
git commit -m "feat(game): dead crew brought home on the mule"
```

---

### Task 9: The cockpit's Equip screen shows the worn slots as pictures

Spec section 9 ("The cockpit's Equip screen shows the worn slots as pictures").

**Files:** modify `src/game/screens.ts`, `src/game/cockpitView.ts` (`linesKey`), `src/game/cockpit.ts`,
`src/game/itemIcons.ts` (`iconImages`), `src/game/session.ts`, `src/main.ts`; tests `tests/game/screens.test.ts`,
`tests/game/cockpitView.test.ts`.

**Interfaces**

Consumes: `SLOT_IDS` (Task 1); `Icons` (Task 5).

Produces:
```ts
// screens.ts
export interface ScreenLine { text: string; bar?: number; warn?: boolean; pics?: (ItemId | null)[] } // a row of pictures
ScreenState.worn: (ItemId | null)[];                     // by SLOT_IDS; replaces `slots`
// itemIcons.ts
export function iconImages(icons: Icons): Promise<Record<ItemId, HTMLImageElement>>; // resolves once all are decoded
// cockpit.ts
Cockpit.prototype.setIcons(images: Readonly<Record<ItemId, CanvasImageSource>> | null): void;
// session.ts
GameSession.prototype.setIcons(images: Readonly<Record<ItemId, CanvasImageSource>>): void;
```

- [ ] **Step 1: Write the failing tests**

`tests/game/screens.test.ts`: the sample state's `slots: ['Laser', 'Charge', null, null]` becomes
```ts
  worn: ['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1', 'laser1', null, 'charge', 'pack', null, null],
```
the worst-case test sets `s.worn = Array.from({ length: 12 }, () => 'laser1');`, and the equip test becomes:
```ts
  it('equip: the worn slots as pictures, spares, suit load', () => {
    const l = equipScreen(sample());
    expect(l[0].text).toBe('EQUIPMENT');
    expect(l[1].pics).toEqual(['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1']);
    expect(l[2].pics).toEqual(['laser1', null, 'charge', 'pack', null, null]);
    const t = texts(l);
    expect(t).toContain('Spares: 1 pack, 3 charges');
    expect(t).toContain('Load 41 / 667 kg');
  });
```
`tests/game/cockpitView.test.ts`, in the `linesKey` test:
```ts
    expect(linesKey([{ text: 'a', pics: ['suit1', null] }])).not.toBe(linesKey([{ text: 'a', pics: ['suit2', null] }]));
    expect(linesKey([{ text: 'a', pics: [null] }])).not.toBe(linesKey([{ text: 'a' }]));
```

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run tests/game/screens.test.ts tests/game/cockpitView.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

`src/game/screens.ts` (import `type ItemId`):
```ts
/** One line of a cockpit screen; `bar` (0 to 1) draws a bar under the text, `warn` shows it as a warning, `pics` a row of item pictures (null: an empty slot). */
export interface ScreenLine { text: string; bar?: number; warn?: boolean; pics?: (ItemId | null)[] }
// ScreenState: replace `slots` with
  /** What is on each slot, in SLOT_IDS order: six worn, then the hands and the belt. */
  worn: (ItemId | null)[];

export function equipScreen(s: ScreenState): ScreenLine[] {
  return [
    { text: 'EQUIPMENT' },
    { text: 'Worn', pics: s.worn.slice(0, 6) },
    { text: 'Hands and belt', pics: s.worn.slice(6, 12) },
    { text: `Spares: ${plural(s.spares.packs, 'pack')}, ${plural(s.spares.charges, 'charge')}` },
    { text: Number.isFinite(s.suit.limitKg) ? `Load ${Math.round(finite(s.suit.loadKg))} / ${Math.round(s.suit.limitKg)} kg` : `Load ${Math.round(finite(s.suit.loadKg))} kg` },
  ];
}
```

`src/game/cockpitView.ts` `linesKey`:
```ts
  return lines.map((l) => `${l.text}\u0001${l.bar === undefined ? '' : l.bar.toFixed(3)}\u0001${l.warn ? 1 : 0}\u0001${l.pics ? l.pics.map((p) => p ?? '-').join(',') : ''}`).join('\u0002');
```

`src/game/itemIcons.ts`:
```ts
/** The pictures as images for drawing onto canvases (the cockpit's Equip screen), once every one is decoded. */
export async function iconImages(icons: Icons): Promise<Record<ItemId, HTMLImageElement>> {
  const out = {} as Record<ItemId, HTMLImageElement>;
  await Promise.all(ITEM_IDS.map(async (id) => {
    const img = new Image();
    img.src = icons[id];
    out[id] = img;
    if (icons[id]) await img.decode().catch(() => undefined);
  }));
  return out;
}
```

`src/game/cockpit.ts`:
```ts
  private icons: Readonly<Record<ItemId, CanvasImageSource>> | null = null;

  /** The item pictures the Equip screen draws (none until they are decoded). */
  setIcons(images: Readonly<Record<ItemId, CanvasImageSource>> | null): void {
    this.icons = images;
  }
```
In `draw`, a line with `pics` counts 2.4 rows in `units`, draws its text as a small label, then the row:
```ts
      if (l.pics) {
        const size = Math.min(row * 1.6, width / l.pics.length - 6);
        l.pics.forEach((id, k) => {
          const x = pad + k * (size + 6);
          ctx.fillStyle = INK.track;
          ctx.fillRect(x, y, size, size);
          const img = id && this.icons?.[id];
          if (img) ctx.drawImage(img, x, y, size, size);
          else {
            ctx.strokeStyle = INK.rule;
            ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
          }
        });
        y += size + row * 0.2;
      }
```

`src/game/session.ts`: `private icons: Readonly<Record<ItemId, CanvasImageSource>> | null = null;`,
```ts
  /** The item pictures for the cockpit's Equip screen; redraws it. */
  setIcons(images: Readonly<Record<ItemId, CanvasImageSource>>): void {
    this.icons = images;
    this.cockpit?.setIcons(images);
    this.screenCache.clear();
  }
```
`begin` calls `this.cockpit.setIcons(this.icons)` after making the cockpit; `screenState` sets
`worn: SLOT_IDS.map((s) => this.kit.slots[s]?.id ?? null)` and drops `slots` (and the `BELT`/`ITEMS` naming of Task 3).

`src/main.ts`: `void iconImages(icons).then((images) => session.setIcons(images));`.

- [ ] **Step 4: Run until green**

Run: `npx vitest run tests/game/screens.test.ts tests/game/cockpitView.test.ts`
Expected: PASS. Then `npx tsc --noEmit`, `npm test`, `npm run build`: PASS.

- [ ] **Step 5: Look at it** (real GPU): aboard, the Equip screen shows two rows of pictures (worn; hands and belt),
  empty slots as outlines; changing the suit on the Tab screen changes its picture within a quarter second.

- [ ] **Step 6: Commit**

```bash
git add src/game/screens.ts src/game/cockpitView.ts src/game/cockpit.ts src/game/itemIcons.ts src/game/session.ts src/main.ts tests/game/screens.test.ts tests/game/cockpitView.test.ts
git commit -m "feat(game): the cockpit's equip screen shows the worn items"
```

---

### Task 10 (controller): README, real-GPU check, screenshots

Done by the controller, not a subagent.

- [ ] README: a section "Equipment" under "Playing on foot": the slots, the tiers and what each gives (the spec 2
  table), what changes only aboard, Tab and the screen, keys 1 to 4, Q and R, the lamp and the survey visor, bodies
  and the mule. Commit `docs: README on equipment`.
- [ ] Real GPU (Chrome with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, never swiftshader), on all five
  worlds:
  - dress and undress on the screen: every slot aboard, the locks outside, green and red under a drag, before → after
    on hover, the figures turning;
  - each suit's look (slim, miner's, hard, none) in the shoulder view and its carry limit on the HUD;
  - walk, run, jump and jet in the shoulder view (the legs, arms and flames), firing with the beam from the muzzle;
  - first-person arms holding the laser and a pack, swaying; the beam from the held laser;
  - the lamp helmet and the survey helmet in a dark pit (lamp reach; the visor's reading);
  - a body loaded on the mule and brought aboard; its kit in the locker;
  - a version 2 save from before this work loads with nothing lost;
  - frames hold 60 with vsync on throughout, and no hitch on changing helmets, suits or stepping out.
- [ ] Desktop page `equipment-review.html` (local file, image-heavy: not an artifact) with the screenshots of the
  above, one per world and per check.
- [ ] Push.

---

## Spec coverage

| Spec | Task |
|---|---|
| 1 Decisions: jointed figure from what it wears; nine slot kinds; tiers 1 to 3; three suits | 1, 4 |
| 1 Screen: Tab anywhere, front and back, drag and drop | 6 |
| 1 Outside locks | 1 (rule), 6 (shown locked, refuse drops) |
| 1 Pictures from 3D models, names only in tooltips | 5 (pictures, HUD), 6 (screen), 9 (cockpit) |
| 1 First person arms; dead crew; start kit and the locker | 7; 6 and 8; 1 and 3 |
| 2 Items table, masses, laser tier = tool tier (debug override), jet refill, lamp as a spotlight | 1, 2, 3, 7 |
| 3 Load: worn items free; hands, belt, backpack contents count; backpack's own limit and message; no backpack | 1, 2, 3 |
| 4 Right hand active; left hand; Q; keys 1 to 4; R from hands, belt or backpack | 1 (rules), 3 (keys) |
| 5 Screen: Tab or Esc, game goes on; layout; slot pictures with tier badge, faded tier 1 when empty; storage tabs (locker aboard, backpack, mule within 8 m, body within 2 m); green and red; swap back; drag back to take off; locks; hover before → after (carry limit, air, jet fuel, backpack, walk speed, lamp, step-up); helmet and breathing pack only aboard, cabin air aboard; figures turn | 6 (with 1's `move`) |
| 6 Astronaut: joints, proportions, suit looks, items drawn from the picture models, poses (idle, walk and run scaled by speed, jump, jetpack, firing, dead); shoulder view, bodies, mannequin | 4, 6 |
| 6 First person: forearms in the suit's colours holding hand items, swaying; beam from the muzzle | 7 |
| 7 Dead crew: storage on the spot; F with the mule; drawn in the bed; boarding brings it aboard, kit to the locker, laid to rest | 6, 8 |
| 8 Saving: version 3, worn items per crew member, locker, bodies on the ground or on the mule; version 2 conversion with nothing lost | 3 (bodies' `onMule` saved from 3, used in 8) |
| 9 Code files | `items.ts`, `equipment.ts` (1), `itemModels.ts`, `figure.ts` (4), `itemIcons.ts` (5), `equipmentScreen.ts` (6), `fpArms.ts` (7) |
| 9 Movement from worn items; the lamp kept in the scene; cockpit Equip pictures; numbers in tuning and items | 2 and 3; 7; 9; all |
| 10 Unit tests (slot rules and locks, stats per tier, load, backpack limit, belt keys and hand swap, R, body items, body on the mule and aboard, v2 to v3) | 1, 3, 6, 8 |
| 10 Real GPU on all five worlds; screenshots page | 10 |

## Rulings

Where the spec leaves something open: what was decided, why, and what it costs if wrong.

1. **Plan order: the stat plumbing (Task 2) before the record and the switch (Task 3).** Gear's shape and the
   record's change together, so they share a task and every commit loads and saves. Cost if wrong: none to play; a
   larger Task 3 to review.
2. **Only hand items (lasers, packs, charges) go into the backpack, the mule or a body's backpack; body items live in
   the locker or on a body.** Keeps "Backpack" meaning carried tools and spoil, and the outside locks meaningful. Cost
   if wrong: lift `handsOnly` for those stores; one line in `equipView.resolveSpot`.
3. **A backpack's own empty mass does not count as load; only its contents do** (spec 3 lists "the backpack's
   contents"). Its mass is used for a body on the mule. Cost if wrong: add `itemKg` of the backpack in `carriedKg`.
4. **A backpack taken from the locker takes over the old one's contents (refused if they do not fit its limit); one
   traded with a body keeps its own.** A full backpack cannot go into storage ("Empty the backpack first"). Cost if
   wrong: small changes in `move`.
5. **Moves onto you are refused past the suit's limit unless they lower the load.** Same rule as picking up. Cost if
   wrong: drop the check; over-limit walking already exists.
6. **Each crew member has a kit of their own** (spec 8 "for each crew member the worn items by slot"): a new run
   starts each with the starting kit; the next crew member steps out in their own kit. Cost if wrong: share one kit,
   a change in `Crew`.
7. **Stepping out needs a suit, a helmet and a breathing pack.** The spec allows taking those off only aboard, so
   outside they must be on. Cost if wrong: remove `stepOutRefusal`.
8. **No boots: step-up 0.45 m and speed 0.9; no jetpack: no thrust; no suit: carry limit 0** (`equip.bare`).
   Cost if wrong: tuning only.
9. **Changing breathing packs aboard keeps the air held (up to the new capacity) and then tops up from the ship's
   oxygen.** Free air would bypass the reserve. Cost if wrong: a line in `equipMove`.
10. **The debug panel's tier override is not saved** (version 3 drops `tool` and `tier`); the laser in hand sets the
    tier. Cost if wrong: re-add a field.
11. **Version 2 conversion details:** every owned laser beyond the one in hand, every pack not in the laser or on belt
    2, and the charges not carried go to the locker; a second carried pack goes to the locker too; the crew still
    aboard get new starting kits (with new packs); bodies wear tier 1 with their backpack; a run already over keeps its
    hand items in the locker. Nothing owned is lost. Cost if wrong: only old saves are affected.
12. **Suit masses 10, 14 and 20 kg** (not in the spec): they only weigh a body on the mule. Cost if wrong: tuning in
    `items.ts`.
13. **The helmet lamp is always on outside when the helmet has one, off aboard;** no key. The spec gives no switch.
    Cost if wrong: a key and a flag.
14. **Hovering a hand item previews it in the right hand;** the stats panel shows the carry limit here, air, jet fuel,
    backpack, walk speed (m/s), lamp (m) and step-up (m). Cost if wrong: `previewSlot` and `ROWS`.
15. **A body's storage on the spot is its hands, belt and backpack (and the backpack whole);** "all of it aboard" is
    reached by bringing it home, when it goes into the locker. A body on the mule is within reach where the mule is.
    Cost if wrong: widen `BODY_REACH` aboard.
16. **E beside a body opens its tab on the screen; F aimed at it (chest within 0.8 m of the line of sight, within the
    pickup reach) with the mule within 8 m loads it.** The spec names F only for loading. Cost if wrong: key mapping.
17. **Picture tabs:** the backpack tab shows the worn backpack's picture, a body's tab its suit's, the locker and the
    mule the mockup's 🚀 and 🚜. Blocks and ore in a store are listed under the pictures with their colour (they are
    not equipment), and the backpack's keep marks are set there. Cost if wrong: CSS and DOM only.
18. **Item pictures are drawn on a separate offscreen WebGL context made at page start and kept** for the screen's
    figures (two contexts). It keeps picture work off the planet scene's shaders and frame. Cost if wrong: a few MB
    of GPU memory; if a context limit ever bites, render into the scene's renderer with a render target instead.
19. **The slots sit where the figures' anchors project with the figures unturned;** turning moves the figures, not the
    slots. Cost if wrong: re-project on turn (the stage already returns the pixels).
20. **Model shapes and colours, and the screen's layout offsets, stay in their files** (as the lander's, the mule's
    and the cockpit's do); gameplay numbers are in `tuning.ts` and `items.ts`. Cost if wrong: move constants.
21. **Belt items show on the figure as filled pouches** (the approved mockup), not as models. Cost if wrong: hang
    small models on the belt anchors.
