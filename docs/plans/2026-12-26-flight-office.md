# The flight office: implementation plan

**Goal:** One flight office in the bay, a clerk at a counter beside the door to the ship, where everything a flight needs as far as vehicles go is chosen and paid for on one screen: the mothership and the landers (yours, or rented for this trip one by one or as a package), her fuel, the lander tanks, damage owed on the last trip's rentals, and buying outright. You cannot undock until the flight is paid. There is no lender, no lease to own, no debt, no misses, no seizure. A new journey owns nothing and its first flight is paid for it; you are done when no flight can be paid for, even after selling everything you may.

**Architecture:** A pure `Office` (`src/game/office.ts`, no three.js) replaces the `Lender`: what is rented (shuttles of the fleet by number, and her whenever she is not the hull you own), the chosen package, what is owed for damage, the lander fuel aboard, the asks for her fuel and the lander tanks, and whether this flight is paid; it prices the flight as lines from the session's state (`FlightNow`) and is saved in the journey. The clerk's choices and the buying are pure functions over a `Desk` (`src/game/counter.ts`), which the session's `Buyer` satisfies. `trips.ts` keeps the trip boundary: undocking only once paid, and on docking from a trip the rentals are to be paid for again. One `OfficeScreen` replaces the bill screen; every way off the dock (`fly()` in `main.ts`) opens it while the flight is unpaid. The bay gets a counter with a board, a clerk (a guest of the crowd, drawn as the station's real people), and a lit door to the ship beside them; the lender's desk goes.

**Tech stack:** TypeScript, three 0.171, Vite and Vitest (node environment by default; DOM tests use `// @vitest-environment jsdom`).

**Spec:** `docs/design/flight-office.md`, with the user's answers in `docs/storyboards/answers/flight-office.json`. It replaces the money side of `docs/design/leasing.md` (superseded). The SDD ledger of the leasing build, `.superpowers/sdd/2026-12-26-leasing/progress.md`, has the rulings this keeps (a trip's start and end, straight back is no trip, lander fuel from tanks, `landSpare` 1.6, bigger hulls drawn larger, the trade-in capped at what was paid).

## Global constraints

The spec has no section called "Global constraints". These are its binding words and rulings in its own wording (the package list and the user's quotation shortened), followed by the project's own constraints.

From the spec:

- A clerk stands at a counter in the bay, beside the door to the ship. E at the clerk opens the office's screen.
- **Ruling:** the lender's desk goes. Its place by the bay door is taken by the counter and the clerk. The bay door to the ship stands beside the counter.
- The screen holds everything a flight needs: the mothership and the landers (yours, or rented for this trip, one by one or as a package), her fuel, the lander tanks, and what is owed for damage to craft rented on the last trip. Buying a craft outright is also done here. **Ruling:** the bay's ship plates and the hull plinths stay, as pictures of what is on offer, with their prices; choosing and paying is done at the counter.
- The bottom line says what the flight costs. Paying takes money first, then offers to sell cargo at the day's price for the rest, as the bill screen does now.
- **You cannot undock until the flight is paid.** The bay door, "Undock and fly" in the station list and E aboard open the office's screen while anything is unpaid. There is no "go without paying".
- What has to be paid for the flight: the rent for this trip of every rented craft that will fly (the mothership, unless she is yours, and the landers that are not yours); her fuel: the station fills her tank, and you can ask for less; lander tanks, topped up to 3, and you can ask for fewer (more for cash at any time); what is owed for damage to craft rented on the last trip.
- **Ruling:** a flight needs a mothership and at least one lander, each owned or rented. With none of either, the office offers the cheapest package.
- **Ruling:** rent is for one trip. On docking, rented craft go back to the office and stand in the bay to be rented again; the next flight's screen starts with the same choice as last time, so renting again is one key.
- Every craft has a rent per trip and a price. Rented craft cannot be fitted with parts or steps.
- **Packages:** Mothership + basic lander (the start); Mothership + hauler; Freighter + 2 haulers; Carrier + crew ship + 2 haulers. **Ruling:** a package is 10% under its parts' rents. A package with a craft you own leaves that craft out and is not offered as a package.
- Each craft can also be rented on its own. A bigger mothership (freighter, carrier) can be rented for a trip while yours stays at the station.
- Buying costs the full price. There is no lease to own and no buy-out. **Ruling:** buying another mothership while you own one trades yours in for half its price, never more than you paid into her (as now). Her steps stay yours on any hull.
- A bent leg is billed at 5% of the craft's price; a wreck at a third of its price, and the wreck goes back. It is paid at the office before the next flight, with the rest.
- A new journey owns no ships. **Ruling:** its first flight (the start package, her fuel and 3 lander tanks) is paid for it; from the second flight you pay. Start money is as now.
- **You are done when you cannot pay for the cheapest flight**, even after selling the cargo in her hold, the lander's load and the storehouse. The cheapest flight is: the cheapest way to have a mothership and a lander (your own, or the cheapest rents), plus the fuel for a round trip to the nearest world, plus one lander tank. The journey ends with "Out of money: no flight can be paid for". **Ruling:** this is checked at the office, and on docking.
- A wreck with no other lander and no money for a rebuild or a rent ends the journey as now.
- **The mothership is not cheaper:** 40,000 cr, and her steps as they were before leasing. **Ruling:** the freighter is 90,000 cr and the carrier 140,000 cr.
- Landers keep their prices: basic 2,000, scout 3,300, crew ship 5,300, hauler 8,000.
- **Ruling:** rents are set from measured earnings per trip (the balance test stays). The start package's rent plus a trip's fuel and tanks leaves at least half of what a basic trip brings, so buying the basic lander takes a handful of trips and the mothership a long effort. The other rents scale with each craft's price.
- **Ruling:** journeys saved with the lender (the leasing build): leases to own become owned, debt and misses are cleared, rentals end. Older journeys own their ships as before.
- What a save keeps: rented craft and their package for the next flight's choice, damage owed, her fuel and the lander tanks.
- What goes: the lender, the bill drawn on docking, debt, interest, misses, seizure, the loss by the lender, lease to own, buy-out, the lender's desk and the corner line about the next bill. **Ruling:** the corner line becomes "Flight paid" or "Pay for the flight at the office" in the bay, and nothing on the planet.

Kept from the leasing build (the brief, and the ledger's rulings):

- Lander fuel comes from tanks aboard her (`topUp`; a crash empties the shuttle's tank; `descentRefusal` guards a way down with `fuelToLand`, `landSpare` 1.6).
- Her fuel is bought, never filled free on docking.
- Bigger hulls are drawn larger (`sizeHer`, `berthOf`, `noseOf`); nothing here changes them.
- A trip runs from `undock()` to the next docking; turning straight back before leaving the station's space is no trip.
- Parts are refused on rented craft.

Project constraints:

- Work only in `c:\Projects\Game-lease` on branch `lease`. Never read or write anything in `c:\Projects\Game`: the user's game on port 5173 serves it. Never start a server on 5173.
- No AI attribution anywhere: not in commits, files or comments. No Co-Authored-By lines.
- Stage files by name. Never use `git add -A` or `git add .`.
- `node_modules` is a link into `c:\Projects\Game`: run Vitest with `--cache=false` (`npx vitest run --cache=false <files>`), as the leasing build did.
- Names follow the codebase's plain-English style: short names, and doc comments that say what a thing is for.
- After each task, run its focused tests plus `npx tsc --noEmit` (which also checks `tests/`). No full-suite run inside a task: it runs once, in task 12.
- Signs, names and prices in the 3D bay are fixed to their surface, never turned to face the player.
- Choosable things are shown as pictures, not text cards: every package, mothership, lander and line on the office's screen has a picture.

## Words used in the code

| Word | Meaning |
|---|---|
| `Office` | The flight office's book: `own` (the hull you own, or null), `herPaid`, `rented` (numbers of rented shuttles in the fleet), `pack`, `owed`, `landerKg`, the asks (`full`, `fuel`, `tanks`), `paid`, `away`, `near` |
| Rented her | She is rented whenever the hull she is (`session.hull`) is not `office.own` |
| `FlightNow` | `{ hull, fleet, her: { fuel, tank } }`: what the office prices a flight from |
| `Line` | One line of the flight's price: `kind` is `'pack' \| 'her' \| 'lander' \| 'fuel' \| 'tanks' \| 'damage'` |
| `PackId` | `'start' \| 'hauler' \| 'freighter' \| 'carrier'`: the ready-made flights |
| `Desk` | What the clerk's choices and the buying work on: `market`, `fleet`, `office`, `her`, `hull` (read and set), `shed(holdKg)`; the session's `Buyer` is one |
| A trip | From `session.undock()` (`office.undock()`) to the next `dockFromTrip()`: `office.away` is true in between; `office.near` until she leaves the station's space |
| A flight | What is chosen and paid at the office before a trip; `office.paid` from paying to the next docking from a trip |
| Lander fuel | `office.landerKg`, sold in tanks of `T.fuelMaker.tankKg` (400 kg, a basic lander's full tank) |

## Order

Tasks 1 to 5 build the new pieces beside the old ones, each tested on its own (`lender.ts` still runs the game). Task 6 takes the corner lines and the three terms out of the bay. Task 7 switches the session, the saves and the screens over and deletes the lender. Task 8 puts the counter, the clerk and the door in the bay. Task 9 changes what happens to a wreck far from home. Task 10 sets the prices. Tasks 11 and 12 are the controller's: the real-GPU check, then the full suite and the README.

---

## Part 1: The office's book

### Task 1: Rents, packages and what a flight costs (pure)

**Files:**
- Modify `src/data/tuning.ts`: add the `office` block after the `lease` block (which stays until task 10).
- Create `src/game/office.ts`.
- Create `tests/game/office.test.ts`.

**Consumes:** `SHIPS[id].rent`, `HULLS[id].rent` (the leasing build's numbers until task 10), `T.fuelMaker.tankKg`, `Fleet.list`, `Market.pay(cr): boolean`.

**Produces:**
```ts
export type PackId = 'start' | 'hauler' | 'freighter' | 'carrier';
export interface Pack { name: string; her: HullId; landers: readonly ShipId[] }
export const PACKS: Readonly<Record<PackId, Pack>>;
export const PACK_IDS: PackId[];
export const packRent: (id: PackId) => number;
export type LineKind = 'pack' | 'her' | 'lander' | 'fuel' | 'tanks' | 'damage';
export interface Line { kind: LineKind; text: string; cr: number }
export const TANK_KG: number;
export const wholeTanks: (kg: number) => number;
export const LEAST_T: number;
export interface FlightNow { hull: HullId; fleet: Fleet; her: { fuel: number; tank: number } }
export class Office {
  own: HullId | null; herPaid: number; rented: number[]; pack: PackId | null; owed: Line[]; landerKg: number;
  full: boolean; fuel: number; tanks: number; paid: boolean; away: boolean; near: boolean;
  isRented(n: number): boolean;
  rentIn(n: number): void;
  goBack(n: number): void;
  rentedKinds(fleet: Fleet): ShipId[];
  packIn(hull: HullId, fleet: Fleet): PackId | null;
  lines(f: FlightNow): Line[];
  total(f: FlightNow): number;
  fuelT(f: FlightNow): number;
  setFuel(t: number, f: FlightNow): number;
  get mostTanks(): number;
  setTanks(n: number): number;
  pay(market: Market, f: FlightNow): { cr: number; fuel: number } | null;
}
```

- [ ] **Step 1: Write the failing tests** in `tests/game/office.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { HULLS, SHIPS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { Office, PACK_IDS, PACKS, packRent, TANK_KG, type FlightNow } from '../../src/game/office';

const O = T.office;
const money = (cr: number) => {
  const m = new Market(0);
  m.money = cr;
  return m;
};
/** The start as a new journey has it: her and basic lander 1 rented as the start's package, the usual tanks aboard, her tank `fuel` of 700 t. */
const start = (fuel = 700) => {
  const o = new Office(), fleet = Fleet.start();
  o.rentIn(1);
  o.pack = 'start';
  o.landerKg = O.keepTanks * TANK_KG;
  const f: FlightNow = { hull: 'standard', fleet, her: { fuel, tank: 700 } };
  return { o, f, fleet };
};

describe('the flight office’s packages (flight office design, "Renting")', () => {
  it('rents four, each a tenth under its parts', () => {
    expect(PACK_IDS).toEqual(['start', 'hauler', 'freighter', 'carrier']);
    expect(PACKS.start).toEqual({ name: 'The start', her: 'standard', landers: ['basic'] });
    expect(PACKS.carrier).toEqual({ name: 'Carrier, crew ship and two haulers', her: 'carrier', landers: ['crew', 'hauler', 'hauler'] });
    expect(O.packOff).toBe(0.1);
    for (const id of PACK_IDS) {
      const parts = HULLS[PACKS[id].her].rent + PACKS[id].landers.reduce((s, l) => s + SHIPS[l].rent, 0);
      expect(packRent(id), id).toBe(Math.round(parts * (1 - O.packOff)));
    }
  });
});

describe('what a flight costs', () => {
  it('the start: its package, and nothing more with her tank full and the usual tanks aboard', () => {
    const { o, f } = start();
    expect(o.lines(f)).toEqual([{ kind: 'pack', text: 'The start, rented for this trip', cr: packRent('start') }]);
    expect(o.total(f)).toBe(packRent('start'));
  });

  it('a lander rented beside the package is a line of its own', () => {
    const { o, f, fleet } = start();
    o.rentIn(fleet.take('scout', 9)!.n);
    expect(o.lines(f).map((l) => [l.kind, l.cr])).toEqual([['pack', packRent('start')], ['lander', SHIPS.scout.rent]]);
  });

  it('prices each craft on its own once the package is not whole: another hull, its lander yours, or her yours', () => {
    const { o, f } = start();
    expect(o.lines({ ...f, hull: 'freighter' }).map((l) => [l.kind, l.text, l.cr])).toEqual([
      ['her', 'Freighter, rented for this trip', HULLS.freighter.rent], ['lander', 'Basic lander, rented for this trip', SHIPS.basic.rent],
    ]);
    o.goBack(1);
    expect(o.lines(f)).toEqual([{ kind: 'her', text: 'Mothership, rented for this trip', cr: HULLS.standard.rent }]);
    o.own = 'standard';
    expect(o.lines(f)).toEqual([]);
    expect(o.packIn(f.hull, f.fleet)).toBeNull();
  });

  it('leaves a wrecked rental out of the rent', () => {
    const { o, f, fleet } = start();
    const h = fleet.take('hauler', 9)!;
    o.rentIn(h.n);
    h.wrecked = true;
    expect(o.rentedKinds(fleet)).toEqual(['basic']);
    expect(o.total(f)).toBe(packRent('start'));
  });

  it('fills her tank unless asked for less; asked full, a bigger tank is filled too', () => {
    const { o, f } = start(300);
    expect(o.fuelT(f)).toBe(400);
    expect(o.lines(f)).toContainEqual({ kind: 'fuel', text: '400 t of fuel for her tank', cr: Math.round(400 * O.fuel) });
    expect([o.setFuel(100, f), o.setFuel(900, f), o.setFuel(-5, f)]).toEqual([100, 400, 0]);
    expect(o.lines(f).some((l) => l.kind === 'fuel')).toBe(false);
    o.setFuel(400, f);
    expect(o.fuelT({ ...f, her: { fuel: 300, tank: 900 } })).toBe(600);
    o.setFuel(200, f);
    expect(o.fuelT({ ...f, her: { fuel: 300, tank: 900 } })).toBe(200);
    expect(o.fuelT({ ...f, her: { fuel: 300, tank: 450 } })).toBe(150);
  });

  it('tops the lander tanks up to the usual number, or fewer', () => {
    const { o, f } = start();
    o.landerKg = TANK_KG;
    expect(o.mostTanks).toBe(O.keepTanks - 1);
    expect([o.setTanks(9), o.setTanks(-1), o.setTanks(1)]).toEqual([O.keepTanks - 1, 0, 1]);
    expect(o.lines(f)).toContainEqual({ kind: 'tanks', text: '1 lander tank', cr: O.tank });
    o.setTanks(2);
    expect(o.lines(f)).toContainEqual({ kind: 'tanks', text: '2 lander tanks', cr: 2 * O.tank });
  });

  it('is paid all at once from money, or not at all; the tanks go aboard, the fuel is handed over, and what was owed is cleared', () => {
    const { o, f } = start(300);
    o.landerKg = 0;
    o.setTanks(2);
    o.owed.push({ kind: 'damage', text: 'Hauler: a bent leg', cr: 400 });
    const cr = o.total(f);
    expect(cr).toBe(packRent('start') + Math.round(400 * O.fuel) + 2 * O.tank + 400);
    const m = money(cr - 1);
    expect(o.pay(m, f)).toBeNull();
    expect([m.money, o.paid, o.landerKg, o.owed.length]).toEqual([cr - 1, false, 0, 1]);
    m.money = cr + 5;
    expect(o.pay(m, f)).toEqual({ cr, fuel: 400 });
    expect([m.money, o.paid, o.landerKg, o.tanks, o.owed]).toEqual([5, true, 2 * TANK_KG, 0, []]);
    expect(o.pay(m, f)).toEqual({ cr: 0, fuel: 0 });
    expect(m.money).toBe(5);
  });
});
```

- [ ] **Step 2: Run them and see them fail:** `npx vitest run --cache=false tests/game/office.test.ts` (no `office.ts` yet).

- [ ] **Step 3: Add the tuning block** in `src/data/tuning.ts`, right after the `lease` block's closing `},`:

```ts
  // The flight office (flight office design): cr, t and shares. Each craft's rent is in ships.ts, set from measured
  // earnings per trip (tests/game/officeBalance.test.ts).
  office: {
    fuel: 0.45,              // cr a tonne of her fuel at the station: a trip's 369 t are 166 cr, about 15% of what it brings
    tank: 19,                // cr a lander tank (T.fuelMaker.tankKg of fuel): a trip's 1.8 are 34 cr, about 3% of what it brings
    keepTanks: 3,            // lander tanks a flight tops you up to, unless you ask for fewer
    startTanks: 3,           // lander tanks aboard a new journey, and an older one when it first reads
    legMend: 0.05,           // share of a rented craft's price a bent leg costs
    tradeIn: 0.5,            // share of its price your mothership counts for when you buy another, never more than was paid into her
    packOff: 0.1,            // a package rents for this share under its parts
    leastFuel: 150,          // t of her fuel the cheapest flight is reckoned to need: no more than the shortest round trip (balance)
  },
```

- [ ] **Step 4: Write `src/game/office.ts`:**

```ts
import { HULLS, SHIPS, type HullId, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import type { Fleet } from './fleet';
import type { Market } from './market';

const O = T.office;

/** The ready-made flights the office rents (flight office design, "Renting"). */
export type PackId = 'start' | 'hauler' | 'freighter' | 'carrier';
/** A package: the mothership she is, and the landers that come with her. */
export interface Pack { name: string; her: HullId; landers: readonly ShipId[] }
export const PACKS: Readonly<Record<PackId, Pack>> = {
  start: { name: 'The start', her: 'standard', landers: ['basic'] },
  hauler: { name: 'Mothership and hauler', her: 'standard', landers: ['hauler'] },
  freighter: { name: 'Freighter and two haulers', her: 'freighter', landers: ['hauler', 'hauler'] },
  carrier: { name: 'Carrier, crew ship and two haulers', her: 'carrier', landers: ['crew', 'hauler', 'hauler'] },
};
export const PACK_IDS = Object.keys(PACKS) as PackId[];
/** cr a package rents for a trip: its parts' rents, a tenth less. */
export const packRent = (id: PackId): number =>
  Math.round((1 - O.packOff) * (HULLS[PACKS[id].her].rent + PACKS[id].landers.reduce((s, l) => s + SHIPS[l].rent, 0)));

export type LineKind = 'pack' | 'her' | 'lander' | 'fuel' | 'tanks' | 'damage';
/** One line of what a flight costs. */
export interface Line { kind: LineKind; text: string; cr: number }

/** kg of fuel in a lander tank: a basic lander's full tank. */
export const TANK_KG = T.fuelMaker.tankKg;
/** Whole lander tanks in `kg`; one short only by rounding counts. */
export const wholeTanks = (kg: number): number => Math.floor(kg / TANK_KG + 1e-6);
/** t: less than this of room in her tank is a full tank. */
export const LEAST_T = 0.5;

/** What a flight is priced from, as the session has it now: the hull she is, your shuttles, her tank. */
export interface FlightNow { hull: HullId; fleet: Fleet; her: { fuel: number; tank: number } }

/** Whether `have` holds every one of `want`, each as many times as it is there. */
const holdsAll = (have: readonly ShipId[], want: readonly ShipId[]): boolean => {
  const left = [...have];
  return want.every((id) => {
    const i = left.indexOf(id);
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
};

/**
 * The flight office's book (flight office design): what is rented and owed, the choice for the next flight, the lander
 * fuel aboard her, and whether the flight is paid. It owns nothing of the game's: the session asks it and does what it says.
 */
export class Office {
  /** The mothership that is yours, or null: whenever she is another, she is rented. */
  own: HullId | null = null;
  /** cr paid into the mothership that is yours: she trades in for no more. */
  herPaid = 0;
  /** The shuttles of the fleet that are rented, by number: they go back after each trip and are the next flight's choice. */
  rented: number[] = [];
  /** The package chosen; it is priced as one while all of it is chosen. */
  pack: PackId | null = null;
  /** Damage to rented craft, paid with the next flight. */
  owed: Line[] = [];
  /** kg of lander fuel in tanks aboard her. */
  landerKg = 0;
  /** The flight fills her tank to the brim; else `fuel` t. */
  full = true;
  fuel = 0;
  /** Lander tanks asked for the flight. */
  tanks = 0;
  /** This flight is paid: she may undock. */
  paid = false;
  /** Undocked and not back yet: a trip is under way. */
  away = false;
  /** Undocked and not yet out of the station's space: docking again from there is no trip. */
  near = false;

  isRented(n: number): boolean {
    return this.rented.includes(n);
  }
  /** Shuttle `n` of the fleet is rented from now on. */
  rentIn(n: number): void {
    if (!this.isRented(n)) this.rented.push(n);
  }
  /** Shuttle `n` is no longer rented: given back, or bought. */
  goBack(n: number): void {
    this.rented = this.rented.filter((x) => x !== n);
  }
  /** What kinds the rented shuttles that fly are. */
  rentedKinds(fleet: Fleet): ShipId[] {
    return fleet.list.filter((s) => !s.wrecked && this.isRented(s.n)).map((s) => s.id);
  }
  /** The package that is chosen and whole now: she is its hull and rented, and all its landers are rented. */
  packIn(hull: HullId, fleet: Fleet): PackId | null {
    const p = this.pack;
    if (!p || this.own === hull || PACKS[p].her !== hull) return null;
    return holdsAll(this.rentedKinds(fleet), PACKS[p].landers) ? p : null;
  }

  /** t of fuel the flight puts in her tank: up to the room there is. */
  fuelT(f: FlightNow): number {
    const room = Math.max(0, f.her.tank - f.her.fuel);
    if (room < LEAST_T) return 0;
    return this.full ? room : Math.min(this.fuel, room);
  }
  /** Asks for `t` of fuel in her tank, no more than there is room for; returns t asked. */
  setFuel(t: number, f: FlightNow): number {
    const room = Math.max(0, f.her.tank - f.her.fuel);
    t = Math.max(0, Math.min(room, t));
    this.full = t >= room - LEAST_T;
    this.fuel = t;
    return t;
  }
  /** The most lander tanks a flight asks for: up to `keepTanks` whole ones aboard. */
  get mostTanks(): number {
    return Math.max(0, O.keepTanks - wholeTanks(this.landerKg));
  }
  /** Asks for `n` lander tanks, no more than `mostTanks`; returns how many. More are bought for cash. */
  setTanks(n: number): number {
    this.tanks = Math.max(0, Math.min(Math.round(n), this.mostTanks));
    return this.tanks;
  }

  /** What the flight costs, line by line: the rents, her fuel, the lander tanks, what is owed. */
  lines(f: FlightNow): Line[] {
    const out: Line[] = [], singles = this.rentedKinds(f.fleet), p = this.packIn(f.hull, f.fleet);
    const rent = (kind: LineKind, name: string, cr: number) => out.push({ kind, text: `${name}, rented for this trip`, cr });
    if (p) {
      rent('pack', PACKS[p].name, packRent(p));
      for (const id of PACKS[p].landers) singles.splice(singles.indexOf(id), 1);
    } else if (this.own !== f.hull) rent('her', HULLS[f.hull].name, HULLS[f.hull].rent);
    for (const id of singles) rent('lander', SHIPS[id].name, SHIPS[id].rent);
    const t = this.fuelT(f), fuel = Math.round(t * O.fuel);
    if (fuel > 0) out.push({ kind: 'fuel', text: `${Math.round(t)} t of fuel for her tank`, cr: fuel });
    if (this.tanks > 0) out.push({ kind: 'tanks', text: `${this.tanks} lander tank${this.tanks === 1 ? '' : 's'}`, cr: this.tanks * O.tank });
    out.push(...this.owed);
    return out;
  }
  total(f: FlightNow): number {
    return this.lines(f).reduce((s, l) => s + l.cr, 0);
  }

  /**
   * Pays for the flight from money, all of it or nothing: the tanks go aboard and what was owed is cleared. Returns what
   * was paid and the t of fuel to put in her tank, or null when the money is short. Paid already, nothing more.
   */
  pay(market: Market, f: FlightNow): { cr: number; fuel: number } | null {
    if (this.paid) return { cr: 0, fuel: 0 };
    const cr = this.total(f), fuel = this.fuelT(f);
    if (cr > 0 && !market.pay(cr)) return null;
    this.landerKg += this.tanks * TANK_KG;
    this.tanks = 0;
    this.owed = [];
    this.paid = true;
    return { cr, fuel };
  }
}
```

- [ ] **Step 5: Run:** `npx vitest run --cache=false tests/game/office.test.ts`, then `npx tsc --noEmit`.

- [ ] **Step 6: Commit:**
```
git add src/data/tuning.ts src/game/office.ts tests/game/office.test.ts
git commit -m "feat(office): the flight office's book: rents, packages, what a flight costs and paying for it"
```

### Task 2: Damage, lander fuel, the trip's ends, and saving the book (pure)

**Files:**
- Modify `src/game/office.ts`.
- Modify `tests/game/office.test.ts`.

**Consumes:** task 1's `Office`; `Fleet`, `HullId`, `isHullId`.

**Produces:**
```ts
class Office {
  damaged(n: number, text: string, cr: number): boolean;   // only for a rented shuttle: a line owed
  fill(share: number, tankKg: number): number;            // as Lender.fill
  drain(share: number, tankKg: number): void;             // as Lender.drain
  undock(): void;                                         // away = near = true
  backFromTrip(): void;                                   // paid = false; asks back to full and the usual tanks; away = near = false
  toJSON(): unknown;
  static fromJSON(j: unknown): Office;                    // throws 'Office is corrupt'
  static start(n: number): Office;                        // a new journey: the start package rented with shuttle n, paid, startTanks aboard
  static owner(own: HullId, away: boolean): Office;       // a journey from before leasing: she and its shuttles are yours
  static fromLender(j: unknown, hull: HullId, fleetNs: readonly number[], away: boolean): Office; // a journey from the leasing build
}
```

- [ ] **Step 1: Add the failing tests** to `tests/game/office.test.ts` (extend the import with nothing new; `Office`, `TANK_KG` and `Fleet` are there):

```ts
describe('the office between trips', () => {
  it('owes damage only for rented shuttles, paid with the next flight', () => {
    const { o, f, fleet } = start();
    const mine = fleet.buy('scout', 9, money(9000))!;
    expect(o.damaged(mine.n, 'Scout: a bent leg', 165)).toBe(false);
    expect(o.damaged(1, 'Basic lander: a bent leg', 100)).toBe(true);
    expect(o.owed).toEqual([{ kind: 'damage', text: 'Basic lander: a bent leg', cr: 100 }]);
    expect(o.total(f)).toBe(packRent('start') + 100);
  });

  it('fills a shuttle from the tanks aboard and takes back what is left in it', () => {
    const o = new Office();
    o.landerKg = 500;
    expect(o.fill(0.5, 400)).toBe(1);
    expect(o.landerKg).toBe(300);
    expect(o.fill(0, 1000)).toBeCloseTo(0.3);
    expect(o.landerKg).toBe(0);
    o.drain(0.25, 400);
    expect(o.landerKg).toBe(100);
  });

  it('a trip begins on undocking and, back, the flight is to be paid again with the same choice', () => {
    const { o, f } = start();
    o.paid = true;
    o.setFuel(0, f);
    o.undock();
    expect([o.away, o.near]).toEqual([true, true]);
    o.landerKg = 0.4 * TANK_KG;
    o.backFromTrip();
    expect([o.away, o.near, o.paid, o.full, o.tanks]).toEqual([false, false, false, true, T.office.keepTanks]);
    expect([o.rented, o.pack]).toEqual([[1], 'start']);
  });
});

describe('the office in a save', () => {
  it('keeps all it holds', () => {
    const o = Office.start(1);
    o.own = 'freighter';
    o.herPaid = 12_000;
    o.rentIn(3);
    o.owed.push({ kind: 'damage', text: 'Hauler: wrecked', cr: 2667 });
    o.full = false;
    o.fuel = 120;
    o.tanks = 2;
    o.undock();
    const back = Office.fromJSON(JSON.parse(JSON.stringify(o.toJSON())));
    expect(back).toEqual(o);
  });

  it('refuses what it cannot be', () => {
    const good = Office.start(1).toJSON() as Record<string, unknown>;
    for (const bad of [null, 3, { ...good, own: 'barge' }, { ...good, rented: [1.5] }, { ...good, pack: 'all' }, { ...good, landerKg: -1 }, { ...good, owed: [{ kind: 'fee', text: 'x', cr: 1 }] }, { ...good, paid: 'yes' }]) {
      expect(() => Office.fromJSON(bad), JSON.stringify(bad)).toThrow('Office is corrupt');
    }
  });

  it('a new journey: the start rented and its first flight paid, with tanks aboard', () => {
    const o = Office.start(4);
    expect([o.own, o.rented, o.pack, o.paid, o.landerKg]).toEqual([null, [4], 'start', true, T.office.startTanks * TANK_KG]);
  });

  it('a journey from before leasing: she is yours, so are its shuttles, and its flight is to be paid unless she is away', () => {
    const o = Office.owner('standard', false);
    expect([o.own, o.herPaid, o.rented, o.paid, o.away, o.landerKg]).toEqual(['standard', 0, [], false, false, T.office.startTanks * TANK_KG]);
    expect([Office.owner('standard', true).paid, Office.owner('standard', true).away]).toEqual([true, true]);
  });

  it('a journey from the leasing build: leases to own become yours, rentals end as the next choice, debt and misses go', () => {
    const lender = {
      contracts: [
        { id: 1, how: 'leaseToOwn', left: 4, of: 6, parts: [{ craft: { kind: 'her' }, name: 'The mothership', fee: 392 }, { craft: { kind: 'shuttle', n: 1 }, name: 'Basic lander', fee: 98 }] },
        { id: 2, how: 'rented', left: 0, of: 0, parts: [{ craft: { kind: 'shuttle', n: 2 }, name: 'Hauler', fee: 610 }] },
      ],
      debt: 900, misses: 2, bill: null, away: false, near: false, signed: true, seizeNext: false, charges: [], landerKg: 650, herPaid: 784, herOwed: 0, next: 3,
    };
    const o = Office.fromLender(lender, 'standard', [1, 2], false);
    expect([o.own, o.herPaid, o.rented, o.pack, o.landerKg, o.paid, o.owed]).toEqual(['standard', 784, [2], null, 650, false, []]);
    const rentedHer = { ...lender, contracts: [{ id: 3, how: 'rented', left: 0, of: 0, parts: [{ craft: { kind: 'her' }, name: 'Freighter', fee: 4120 }] }], away: true };
    const away = Office.fromLender(rentedHer, 'freighter', [1, 2], true);
    expect([away.own, away.rented, away.paid, away.away, away.near]).toEqual([null, [], true, true, false]);
    // Unsigned (a journey from before leasing that never docked in the leasing build): yours, as older ones are.
    expect(Office.fromLender({ ...lender, contracts: [], signed: false }, 'standard', [1], false).own).toBe('standard');
    // A shuttle no longer in the fleet is not rented.
    expect(Office.fromLender(lender, 'standard', [1], false).rented).toEqual([]);
  });
});
```

- [ ] **Step 2: Run and see them fail:** `npx vitest run --cache=false tests/game/office.test.ts`.

- [ ] **Step 3: Add to `Office`** in `src/game/office.ts` (import `isHullId` from `'../data/ships'` beside `HULLS`):

```ts
  /** Damage to shuttle `n` is owed if it is rented: true when it is. Yours is yours to mend. */
  damaged(n: number, text: string, cr: number): boolean {
    if (!this.isRented(n)) return false;
    this.owed.push({ kind: 'damage', text, cr: Math.round(cr) });
    return true;
  }
  /** Fills a shuttle's tank, `share` full now, from the lander tanks aboard; `tankKg`: kg its full tank takes. Returns its share. */
  fill(share: number, tankKg: number): number {
    const kg = Math.min(this.landerKg, Math.max(0, (1 - share) * tankKg));
    this.landerKg -= kg;
    return Math.min(1, share + kg / tankKg);
  }
  /** What is in a shuttle's tank goes back into the tanks aboard: it is put away, or another flies. */
  drain(share: number, tankKg: number): void {
    this.landerKg += Math.max(0, share) * tankKg;
  }
  /** She undocks: a trip begins, near the station until she leaves its space. */
  undock(): void {
    this.away = this.near = true;
  }
  /** Docked from a trip: the rentals went back and stand as the next flight's choice, to be paid for again. */
  backFromTrip(): void {
    this.away = this.near = false;
    this.paid = false;
    this.full = true;
    this.fuel = 0;
    this.tanks = this.mostTanks;
  }

  toJSON(): unknown {
    const { own, herPaid, rented, pack, owed, landerKg, full, fuel, tanks, paid, away, near } = this;
    return { own, herPaid, rented, pack, owed, landerKg, full, fuel, tanks, paid, away, near };
  }

  static fromJSON(j: unknown): Office {
    const bad = () => new Error('Office is corrupt'), o = j as Record<string, unknown> | null;
    const cr = (v: unknown): number => {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw bad();
      return v;
    };
    const whole = (v: unknown): number => {
      const n = cr(v);
      if (!Number.isInteger(n)) throw bad();
      return n;
    };
    const yes = (v: unknown): boolean => {
      if (typeof v !== 'boolean') throw bad();
      return v;
    };
    const list = (v: unknown): unknown[] => {
      if (!Array.isArray(v)) throw bad();
      return v;
    };
    if (!o || typeof o !== 'object') throw bad();
    const f = new Office();
    if (o.own !== null && !isHullId(o.own)) throw bad();
    f.own = o.own as HullId | null;
    if (o.pack !== null && !PACK_IDS.includes(o.pack as PackId)) throw bad();
    f.pack = o.pack as PackId | null;
    f.herPaid = cr(o.herPaid);
    f.rented = list(o.rented).map(whole);
    f.owed = list(o.owed).map((v) => {
      const x = v as { kind?: unknown; text?: unknown; cr?: unknown } | null;
      if (x?.kind !== 'damage' || typeof x.text !== 'string') throw bad();
      return { kind: 'damage' as const, text: x.text, cr: cr(x.cr) };
    });
    f.landerKg = cr(o.landerKg);
    f.full = yes(o.full);
    f.fuel = cr(o.fuel);
    f.tanks = whole(o.tanks);
    f.paid = yes(o.paid);
    f.away = yes(o.away);
    f.near = yes(o.near);
    return f;
  }

  /** A new journey: the start package rented, `n` its basic lander, and its first flight paid for it (flight office design). */
  static start(n: number): Office {
    const o = new Office();
    o.rentIn(n);
    o.pack = 'start';
    o.landerKg = O.startTanks * TANK_KG;
    o.paid = true;
    return o;
  }
  /** A journey from before leasing: she (`own`) and its shuttles are yours. `away`: it is on a trip, which went paid. */
  static owner(own: HullId, away: boolean): Office {
    const o = new Office();
    o.own = own;
    o.landerKg = O.startTanks * TANK_KG;
    o.away = o.paid = away;
    o.tanks = away ? 0 : o.mostTanks;
    return o;
  }
  /**
   * A journey from the leasing build, from its lender's JSON (flight office design, "Saves"): leases to own are yours,
   * debt and misses go, the bill goes. Rented shuttles still in the fleet (`fleetNs`) stay rented as the next flight's
   * choice; she is yours unless rented. `away`: on a trip, which went paid.
   */
  static fromLender(j: unknown, hull: HullId, fleetNs: readonly number[], away: boolean): Office {
    const bad = () => new Error('Office is corrupt'), l = j as { contracts?: unknown; landerKg?: unknown; herPaid?: unknown } | null;
    if (!l || !Array.isArray(l.contracts)) throw bad();
    const o = Office.owner(hull, away);
    o.landerKg = typeof l.landerKg === 'number' && l.landerKg >= 0 ? l.landerKg : o.landerKg;
    o.herPaid = typeof l.herPaid === 'number' && l.herPaid >= 0 ? l.herPaid : 0;
    for (const k of l.contracts as { how?: unknown; parts?: { craft?: { kind?: unknown; n?: unknown } }[] }[]) {
      if (k?.how !== 'rented' || !Array.isArray(k.parts)) continue;
      for (const p of k.parts) {
        if (p.craft?.kind === 'her') o.own = null;
        else if (p.craft?.kind === 'shuttle' && typeof p.craft.n === 'number' && fleetNs.includes(p.craft.n)) o.rentIn(p.craft.n);
      }
    }
    if (o.own === null) o.herPaid = 0;
    o.tanks = away ? 0 : o.mostTanks;
    return o;
  }
```

- [ ] **Step 4: Run:** `npx vitest run --cache=false tests/game/office.test.ts`, then `npx tsc --noEmit`.

- [ ] **Step 5: Commit:**
```
git add src/game/office.ts tests/game/office.test.ts
git commit -m "feat(office): damage owed on rentals, lander fuel, the trip's two ends and the book in a save"
```

### Task 3: The cheapest flight, the end, the rescue rent and the corner line (pure)

**Files:**
- Modify `src/game/office.ts`.
- Modify `tests/game/office.test.ts`.

**Consumes:** tasks 1 and 2; `HULL_IDS`, `SHIPS`, `HULLS`, `Fleet.take`, `T.office.leastFuel`.

**Produces:**
```ts
export const OUT_OF_MONEY: string;           // 'Out of money: no flight can be paid for.'
export const cheapestFlight: (o: Office, f: FlightNow) => number;
export const cannotFly: (o: Office, f: FlightNow, money: number, worth: number) => boolean;
export const cheapestLander: () => ShipId;
export const rescue: (o: Office, fleet: Fleet) => { n: number; cr: number } | null;
export interface FlightLine { text: string; paid: boolean }
export const flightLine: (o: Office, due: number) => FlightLine;
```

- [ ] **Step 1: Add the failing tests** to `tests/game/office.test.ts`, extending the office import with `cannotFly, cheapestFlight, cheapestLander, flightLine, OUT_OF_MONEY, rescue`:

```ts
describe('the end: no flight can be paid for (flight office design, "The end")', () => {
  const cheapRent = () => Math.min(packRent('start'), Math.min(...Object.values(HULLS).map((h) => h.rent)) + Math.min(...Object.values(SHIPS).map((s) => s.rent)));

  it('the cheapest flight: the cheapest way to her and a lander, fuel for the nearest world, one lander tank, what is owed', () => {
    const { o, f } = start(0);
    o.landerKg = 0;
    expect(cheapestFlight(o, f)).toBe(cheapRent() + Math.round(O.leastFuel * O.fuel) + O.tank);
    o.landerKg = TANK_KG;
    expect(cheapestFlight(o, { ...f, her: { fuel: 2000, tank: 2000 } })).toBe(cheapRent());
    o.owed.push({ kind: 'damage', text: 'Basic lander: wrecked', cr: 667 });
    expect(cheapestFlight(o, { ...f, her: { fuel: 2000, tank: 2000 } })).toBe(cheapRent() + 667);
  });

  it('what is yours costs nothing: your mothership, and a whole lander that is not rented', () => {
    const { o, f, fleet } = start(2000);
    o.landerKg = TANK_KG;
    o.own = 'standard';
    expect(cheapestFlight(o, { ...f, her: { fuel: 2000, tank: 2000 } })).toBe(Math.min(...Object.values(SHIPS).map((s) => s.rent)));
    fleet.buy('scout', 9, money(9000));
    expect(cheapestFlight(o, { ...f, her: { fuel: 2000, tank: 2000 } })).toBe(0);
  });

  it('is the end when money and all you may sell fall short of it', () => {
    const { o, f } = start(0);
    o.landerKg = 0;
    const need = cheapestFlight(o, f);
    expect(OUT_OF_MONEY).toBe('Out of money: no flight can be paid for.');
    expect(cannotFly(o, f, need - 10, 9)).toBe(true);
    expect(cannotFly(o, f, need - 10, 10)).toBe(false);
  });
});

describe('a wreck far from home', () => {
  it('rents the cheapest lander for the rest of the trip, when no other flies', () => {
    const { o, fleet } = start();
    fleet.wreck();
    const got = rescue(o, fleet)!;
    expect(fleet.get(got.n)!.id).toBe(cheapestLander());
    expect(got.cr).toBe(SHIPS[cheapestLander()].rent);
    expect([o.isRented(got.n), fleet.flying.n]).toEqual([true, got.n]);
  });
});

describe('the corner line in the bay', () => {
  it('says whether the flight is paid', () => {
    const o = new Office();
    expect(flightLine(o, 400)).toEqual({ text: 'Pay for the flight at the office', paid: false });
    o.paid = true;
    expect(flightLine(o, 0)).toEqual({ text: 'Flight paid', paid: true });
  });
});
```

- [ ] **Step 2: Run and see them fail.**

- [ ] **Step 3: Add to `src/game/office.ts`** (after the class):

```ts
/** Why a journey ends at the office or on docking (flight office design, "The end"). */
export const OUT_OF_MONEY = 'Out of money: no flight can be paid for.';

/** The lander that rents for least. */
export const cheapestLander = (): ShipId => (Object.keys(SHIPS) as ShipId[]).reduce((a, b) => (SHIPS[b].rent < SHIPS[a].rent ? b : a));

/**
 * cr of the cheapest flight there is from here: her and a lander, each yours or the cheapest to rent (the start package
 * when both are rented), fuel for a round trip to the nearest world over what is in her tank, a lander tank unless one is
 * aboard, and what is owed.
 */
export const cheapestFlight = (o: Office, f: FlightNow): number => {
  const herRent = o.own !== null ? 0 : Math.min(...HULL_IDS.map((h) => HULLS[h].rent));
  const landerRent = f.fleet.whole.some((s) => !o.isRented(s.n)) ? 0 : SHIPS[cheapestLander()].rent;
  const craft = herRent > 0 && landerRent > 0 ? Math.min(herRent + landerRent, packRent('start')) : herRent + landerRent;
  const fuel = Math.round(Math.max(0, O.leastFuel - f.her.fuel) * O.fuel), tank = wholeTanks(o.landerKg) >= 1 ? 0 : O.tank;
  return craft + fuel + tank + o.owed.reduce((s, l) => s + l.cr, 0);
};
/** Whether the journey is over: money and all you may sell (`worth`) do not pay for the cheapest flight. */
export const cannotFly = (o: Office, f: FlightNow, money: number, worth: number): boolean => money + worth + 1e-6 < cheapestFlight(o, f);

/**
 * The only shuttle that flew is wrecked far from home: the office sends the cheapest lander, rented for the rest of the
 * trip (its rent is paid now, by the caller). Null when her bay has no place.
 */
export const rescue = (o: Office, fleet: Fleet): { n: number; cr: number } | null => {
  const id = cheapestLander(), s = fleet.take(id, Infinity);
  if (!s) return null;
  fleet.active = s.n;
  o.rentIn(s.n);
  return { n: s.n, cr: SHIPS[id].rent };
};

/** The corner line in the bay (flight office design): whether the next flight is paid. Nothing on the planet. */
export interface FlightLine { text: string; paid: boolean }
export const flightLine = (o: Office, due: number): FlightLine =>
  o.paid || due <= 0 ? { text: 'Flight paid', paid: true } : { text: 'Pay for the flight at the office', paid: false };
```

Add `HULL_IDS` to the `'../data/ships'` import.

- [ ] **Step 4: Run** `npx vitest run --cache=false tests/game/office.test.ts` and `npx tsc --noEmit`.

- [ ] **Step 5: Commit:**
```
git add src/game/office.ts tests/game/office.test.ts
git commit -m "feat(office): the cheapest flight, the end when none can be paid for, the rescue rent and the corner line"
```

---

## Part 2: The counter and its screen

### Task 4: The clerk's choices and buying outright (pure)

**Files:**
- Create `src/game/counter.ts`.
- Modify `src/game/shop.ts`: `places` and `shipOffer` take only what they use.
- Create `tests/game/counter.test.ts`.

**Consumes:** `Office`, `PACKS`, `packRent`, `Offer`, `herFrame`, `shipSpec`, `NO_PARTS`.

**Produces:**
```ts
// shop.ts
export const places: (b: Pick<Buyer, 'her' | 'hull'>) => number;
export function shipOffer(b: Pick<Buyer, 'fleet' | 'market' | 'her' | 'hull'>, id: ShipId): Offer;
// counter.ts
export interface Desk { market: Market; fleet: Fleet; office: Office; her: HerSteps; hull: HullId; shed(holdKg: number): boolean }
export const PAID: string;
export const packsOffered: (d: Desk) => PackId[];
export function takePack(d: Desk, id: PackId): Offer;
export function rentLander(d: Desk, id: ShipId): Offer;
export function giveBack(d: Desk, n: number): Offer;
export function chooseHull(d: Desk, id: HullId): Offer;
export const tradeIn: (hull: HullId, paid: number) => number;
export function buyHullOffer(d: Desk, id: HullId): Offer;
export function buyRentedOffer(d: Desk, n: number): Offer;
```

All choices are made before paying: once the flight is paid each refuses with `PAID` until she is back. A choice's `cost` is its rent for the trip, paid with the flight, and `buy()` takes no money; buying outright pays at once.

- [ ] **Step 1: Write the failing tests** in `tests/game/counter.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { NO_STEPS } from '../../src/data/prices';
import { HULLS, SHIPS, type HullId } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { buyHullOffer, buyRentedOffer, chooseHull, giveBack, packsOffered, PAID, rentLander, takePack, tradeIn, type Desk } from '../../src/game/counter';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { Office, packRent } from '../../src/game/office';

/** A desk as a new journey has it after its first trip: the start rented, not yet paid. */
const desk = (cr = 0): Desk & { shedTo: number[] } => {
  const m = new Market(0), office = Office.start(1), shedTo: number[] = [];
  m.money = cr;
  office.backFromTrip();
  return { market: m, fleet: Fleet.start(), office, her: NO_STEPS(), hull: 'standard' as HullId, shed: (kg) => (shedTo.push(kg), true), shedTo };
};
const now = (d: Desk) => ({ hull: d.hull, fleet: d.fleet, her: { fuel: 1, tank: 1 } });

describe('the clerk: packages (flight office design, "Renting")', () => {
  it('offers them while she is not yours and you own none of their landers', () => {
    const d = desk(99_000);
    expect(packsOffered(d)).toEqual(['start', 'hauler', 'freighter', 'carrier']);
    d.fleet.buy('hauler', 9, d.market);
    expect(packsOffered(d)).toEqual(['start']);
    d.office.own = 'standard';
    expect(packsOffered(d)).toEqual([]);
  });

  it('a package puts her hull and its landers in place of the rented ones, priced as one', () => {
    const d = desk();
    const o = takePack(d, 'freighter');
    expect([o.cost, o.why]).toEqual([packRent('freighter'), null]);
    expect(o.buy()).toBe(true);
    expect(d.hull).toBe('freighter');
    expect(d.fleet.list.map((s) => s.id)).toEqual(['hauler', 'hauler']);
    expect(d.office.rented).toEqual(d.fleet.list.map((s) => s.n));
    expect(d.office.packIn(d.hull, d.fleet)).toBe('freighter');
    expect(d.office.lines(now(d))).toEqual([{ kind: 'pack', text: 'Freighter and two haulers, rented for this trip', cr: packRent('freighter') }]);
    // What the flying lander held goes to her stores if the hauler's hold is too small for it (it is not).
    expect(d.shedTo).toEqual([expect.any(Number)]);
  });

  it('keeps your own landers beside a package, if her bay has places', () => {
    const d = desk(99_000);
    d.fleet.buy('scout', 9, d.market);
    expect(takePack(d, 'hauler').buy()).toBe(true);
    expect(d.fleet.list.map((s) => s.id).sort()).toEqual(['hauler', 'scout']);
    d.fleet.buy('crew', 9, d.market);
    expect(takePack(d, 'start').why).toBe('Her bay would be too small for your own landers');
  });
});

describe('the clerk: craft one by one', () => {
  it('rents a lander for the trip, into a free place, and gives a rented one back', () => {
    const d = desk();
    const r = rentLander(d, 'scout');
    expect([r.cost, r.why, r.buy()]).toEqual([SHIPS.scout.rent, null, true]);
    expect(rentLander(d, 'basic').why).toBe('No place left in her bay');
    const scout = d.fleet.list.find((s) => s.id === 'scout')!.n;
    expect(giveBack(d, scout).buy()).toBe(true);
    expect(d.fleet.get(scout)).toBeUndefined();
    expect(d.office.isRented(scout)).toBe(false);
    expect(giveBack(d, 1).why).toBe('You need a lander for the flight: rent another first');
  });

  it('rents another mothership while yours stays at the station, and she is yours again for nothing', () => {
    const d = desk();
    d.office.own = 'standard';
    const c = chooseHull(d, 'carrier');
    expect([c.cost, c.why, c.buy()]).toEqual([HULLS.carrier.rent, null, true]);
    expect([d.hull, d.office.own]).toEqual(['carrier', 'standard']);
    const back = chooseHull(d, 'standard');
    expect([back.cost, back.name, back.buy()]).toEqual([0, 'Your Mothership', true]);
    expect(chooseHull(d, 'standard').why).toBe('She is this one');
  });

  it('refuses every choice once the flight is paid, until she is back', () => {
    const d = desk(1e6);
    d.office.paid = true;
    for (const o of [takePack(d, 'hauler'), rentLander(d, 'scout'), giveBack(d, 1), chooseHull(d, 'freighter'), buyHullOffer(d, 'freighter'), buyRentedOffer(d, 1)]) expect(o.why).toBe(PAID);
  });
});

describe('buying outright', () => {
  it('buys a mothership at the full price; yours trades in for half of hers, never more than you paid', () => {
    expect(tradeIn('standard', 99_999)).toBe(Math.round(HULLS.standard.price * T.office.tradeIn));
    expect(tradeIn('standard', 3000)).toBe(3000);
    const d = desk(HULLS.freighter.price);
    const b = buyHullOffer(d, 'standard');
    expect([b.cost, b.buy()]).toEqual([HULLS.standard.price, true]);
    expect([d.office.own, d.office.herPaid, d.market.money]).toEqual(['standard', HULLS.standard.price, HULLS.freighter.price - HULLS.standard.price]);
    d.market.money = HULLS.freighter.price;
    const up = buyHullOffer(d, 'freighter'), worth = tradeIn('standard', HULLS.standard.price);
    expect([up.cost, up.buy()]).toEqual([HULLS.freighter.price - worth, true]);
    expect([d.hull, d.office.own, d.office.herPaid, d.market.money]).toEqual(['freighter', 'freighter', HULLS.freighter.price, worth]);
    expect(buyHullOffer(d, 'freighter').why).toBe('She is yours');
  });

  it('a rented lander can be bought at its full price, and is yours from then on', () => {
    const d = desk(SHIPS.basic.price);
    const b = buyRentedOffer(d, 1);
    expect([b.cost, b.buy(), d.market.money, d.office.isRented(1)]).toEqual([SHIPS.basic.price, true, 0, false]);
    expect(buyRentedOffer(d, 1).why).toBe('It is yours');
  });
});
```

- [ ] **Step 2: Run and see them fail:** `npx vitest run --cache=false tests/game/counter.test.ts`.

- [ ] **Step 3: Narrow two shop helpers** in `src/game/shop.ts`:

```ts
export const places = (b: Pick<Buyer, 'her' | 'hull'>): number => herFrame(b.her, b.hull).places;

export function shipOffer(b: Pick<Buyer, 'fleet' | 'market' | 'her' | 'hull'>, id: ShipId): Offer {
```

(The body of `shipOffer` is unchanged.)

- [ ] **Step 4: Write `src/game/counter.ts`:**

```ts
import { herFrame, type HerSteps } from '../data/prices';
import { HULLS, NO_PARTS, SHIPS, shipSpec, type HullId, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import type { Fleet } from './fleet';
import type { Market } from './market';
import { PACK_IDS, PACKS, packRent, type Office, type PackId } from './office';
import type { Offer } from './shop';
import { credits } from './trade';

/** What the flight office's clerk works with: the session's `Buyer` is one. */
export interface Desk {
  market: Market;
  fleet: Fleet;
  office: Office;
  her: HerSteps;
  /** Which mothership she is: yours, or rented. */
  hull: HullId;
  /** Puts what the lander holds over `holdKg` into her stores; false when they have no room for all of it. */
  shed(holdKg: number): boolean;
}

/** Why nothing is chosen once the flight is paid. */
export const PAID = 'The flight is paid: the choice is made until you are back';
const MUST_SHED = 'The next lander’s hold is too small for what is loaded, and her hold is full';
const placesOf = (d: Desk, hull: HullId): number => herFrame(d.her, hull).places;
/** Your own shuttles that fly. */
const ownWhole = (d: Desk) => d.fleet.whole.filter((s) => !d.office.isRented(s.n));

/** The packages the clerk offers: none while she is yours, nor one with a lander of a kind you own. */
export const packsOffered = (d: Desk): PackId[] => {
  if (d.office.own !== null) return [];
  const mine = new Set(ownWhole(d).map((s) => s.id));
  return PACK_IDS.filter((id) => !PACKS[id].landers.some((l) => mine.has(l)));
};

/**
 * Before the flying lander goes back: what it holds over the next one's hold goes to her stores. `next` is the kind
 * that flies next. False (and nothing changed) when her stores have no room.
 */
const makeRoom = (d: Desk, going: readonly number[], next: ShipId): boolean => !going.includes(d.fleet.flying.n) || d.shed(shipSpec(next, NO_PARTS()).holdKg);

/** A package for the next flight: her hull and its landers, in place of the rented ones. Paid with the flight. */
export function takePack(d: Desk, id: PackId): Offer {
  const P = PACKS[id], o = d.office, mine = ownWhole(d).length;
  const why = o.paid ? PAID : o.own !== null ? 'Your mothership flies: rent landers on their own'
    : !packsOffered(d).includes(id) ? 'You have one of its landers: rent the rest on their own'
    : o.pack === id && o.packIn(d.hull, d.fleet) === id ? 'It is your choice already'
    : mine + P.landers.length > placesOf(d, P.her) ? 'Her bay would be too small for your own landers' : null;
  const r: Offer = {
    name: P.name, about: `${HULLS[P.her].name} and ${P.landers.map((l) => SHIPS[l].name.toLowerCase()).join(', ')}, a tenth under their rents`, cost: packRent(id), why,
    done: `${P.name}: ${credits(packRent(id))} for the trip, paid with the flight`,
    buy() {
      if (r.why !== null) return false;
      const going = d.fleet.list.filter((s) => o.isRented(s.n)).map((s) => s.n);
      if (!makeRoom(d, going, P.landers[0])) {
        r.why = MUST_SHED;
        return false;
      }
      const came = P.landers.map((l) => d.fleet.take(l, Infinity)!);
      for (const s of came) o.rentIn(s.n);
      for (const n of going) {
        d.fleet.remove(n);
        o.goBack(n);
      }
      if (going.length && !ownWhole(d).some((s) => s.n === d.fleet.flying.n)) d.fleet.active = came[0].n;
      o.pack = id;
      d.hull = P.her;
      return true;
    },
  };
  return r;
}

/** A lander rented for the next flight, into a free place in her bay. */
export function rentLander(d: Desk, id: ShipId): Offer {
  const S = SHIPS[id], why = d.office.paid ? PAID : d.fleet.whole.length >= placesOf(d, d.hull) ? 'No place left in her bay' : null;
  return {
    name: `${S.name}, rented`, about: `${S.about}. For one trip; damage to it is yours to pay`, cost: S.rent, why,
    done: `${S.name} rented: ${credits(S.rent)} for the trip, paid with the flight`,
    buy() {
      const s = why === null ? d.fleet.take(id, placesOf(d, d.hull)) : null;
      if (s) d.office.rentIn(s.n);
      return !!s;
    },
  };
}

/** A rented lander goes back before the flight; another must fly. */
export function giveBack(d: Desk, n: number): Offer {
  const s = d.fleet.get(n), o = d.office, other = d.fleet.whole.find((x) => x.n !== n);
  const why = o.paid ? PAID : !s || !o.isRented(n) ? 'It is yours' : !other ? 'You need a lander for the flight: rent another first' : null;
  const r: Offer = {
    name: `${s ? SHIPS[s.id].name : 'Lander'}: give it back`, about: 'No rent for it this trip', cost: 0, why, done: `${s ? SHIPS[s.id].name : 'Lander'} given back`,
    buy() {
      if (r.why !== null) return false;
      if (!makeRoom(d, [n], other!.id)) {
        r.why = MUST_SHED;
        return false;
      }
      if (!d.fleet.remove(n)) return false;
      o.goBack(n);
      return true;
    },
  };
  return r;
}

/** Her for the next flight: another mothership rented, or yours again. Yours stays at the station meanwhile. */
export function chooseHull(d: Desk, id: HullId): Offer {
  const H = HULLS[id], o = d.office, yours = o.own === id;
  const why = o.paid ? PAID : id === d.hull ? 'She is this one' : d.fleet.whole.length > placesOf(d, id) ? 'Her bay would be too small for your landers' : null;
  return {
    name: yours ? `Your ${H.name}` : `${H.name}, rented`, about: H.about, cost: yours ? 0 : H.rent, why,
    done: yours ? `Your ${H.name} flies` : `${H.name} rented: ${credits(H.rent)} for the trip, paid with the flight`,
    buy() {
      if (why !== null) return false;
      d.hull = id;
      return true;
    },
  };
}

/** cr your mothership counts for when you buy another: a share of her price, never more than was paid into her. */
export const tradeIn = (hull: HullId, paid: number): number => Math.min(Math.round(HULLS[hull].price * T.office.tradeIn), Math.round(paid));

/** A mothership bought outright at her price; yours, if any, trades in (`tradeIn`), and what is over the price is paid back. */
export function buyHullOffer(d: Desk, id: HullId): Offer {
  const H = HULLS[id], o = d.office, worth = o.own === null ? 0 : tradeIn(o.own, o.herPaid);
  const cost = Math.max(0, H.price - worth), back = Math.max(0, worth - H.price);
  const why = o.paid ? PAID : o.own === id ? 'She is yours' : d.fleet.whole.length > placesOf(d, id) ? 'Her bay would be too small for your landers'
    : d.market.money + 1e-6 < cost ? 'Not enough money' : null;
  return {
    name: `${H.name}: buy her`, about: H.about, cost, why,
    done: `${H.name} bought${worth ? `, yours counted for ${credits(worth)}` : ''}${back ? `, ${credits(back)} of it paid back to you` : ''}`,
    buy() {
      if (why !== null || !d.market.pay(cost)) return false;
      d.market.money += back;
      o.own = id;
      // The credit used counts as paid too: it was never more than was paid into the old one.
      o.herPaid = cost + Math.min(worth, H.price);
      d.hull = id;
      return true;
    },
  };
}

/** A rented lander bought outright at its full price. */
export function buyRentedOffer(d: Desk, n: number): Offer {
  const s = d.fleet.get(n), o = d.office, price = s ? SHIPS[s.id].price : 0;
  const why = o.paid ? PAID : !s || !o.isRented(n) ? 'It is yours' : s.wrecked ? 'It lies wrecked' : d.market.money + 1e-6 < price ? 'Not enough money' : null;
  return {
    name: `${s ? SHIPS[s.id].name : 'Lander'}: buy it`, about: 'The full price; it is yours from now on', cost: price, why,
    buy() {
      if (why !== null || !d.market.pay(price)) return false;
      o.goBack(n);
      return true;
    },
  };
}
```

- [ ] **Step 5: Run** `npx vitest run --cache=false tests/game/counter.test.ts tests/game/shop.test.ts` and `npx tsc --noEmit`.

- [ ] **Step 6: Commit:**
```
git add src/game/counter.ts src/game/shop.ts tests/game/counter.test.ts
git commit -m "feat(office): the clerk's choices: packages, landers and motherships for the trip, and buying outright"
```

### Task 5: The office's screen, with a picture of every craft

**Files:**
- Create `src/game/officeScreen.ts`.
- Modify `src/game/itemIcons.ts`: add `herPicture`.
- Modify `src/style.css`: the office's rules, after the `.bill` rules (which go in task 7).
- Create `tests/game/officeScreen.test.ts`.

**Consumes:** task 4's `Desk` and choices; `shipOffer`; `Office.lines`, `Office.total`, `mostTanks`; `buildMothership`, `sizeHer` (`src/space/models.ts`); `Stage.shoot`.

**Produces:**
```ts
// itemIcons.ts
export function herPicture(stage: Stage, size: number, px: number): string;
// officeScreen.ts
export const LINE_PICTURES: Readonly<Record<LineKind, string>>;
export interface OfficeHost {
  desk(): Desk;
  her(): { fuel: number; tank: number };
  worth(): number;
  pay(sell: boolean): string;
  fuel(t: number): void;
  buyFuel(t: number): string;
  tanks(n: number): void;
  buyTanks(n: number): string;
  changed(): void;
  ship(id: ShipId, wrecked: boolean): string;
  hull(id: HullId): string;
}
export class OfficeScreen { onGo: () => void; onBack: () => void; constructor(root: HTMLElement, host: OfficeHost); draw(): void }
```

The screen, top to bottom: the packages offered (each card the pictures of her and its landers side by side); the three motherships (yours, the one chosen, the others: rent for the trip, or buy); your landers (yours or rented, wrecked ones too) and the landers to rent or buy; her fuel and the lander tanks (− and +: what the flight asks, or, once it is paid, more for cash); what the flight costs, line by line, each with its picture; the total; Pay from money, Sell cargo for the rest; Go aboard; Back. Every button that chooses carries `data-do="<what>:<arg>"`, and one click handler on the panel does them all.

- [ ] **Step 1: Write the failing test** `tests/game/officeScreen.test.ts`:

```ts
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { NO_STEPS } from '../../src/data/prices';
import { SHIPS, type HullId } from '../../src/data/ships';
import type { Desk } from '../../src/game/counter';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { Office, packRent } from '../../src/game/office';
import { OfficeScreen, type OfficeHost } from '../../src/game/officeScreen';
import { credits } from '../../src/game/trade';

const open = (cr = 0) => {
  const m = new Market(0), office = Office.start(1);
  m.money = cr;
  office.backFromTrip();
  const d: Desk = { market: m, fleet: Fleet.start(), office, her: NO_STEPS(), hull: 'standard' as HullId, shed: () => true };
  const her = { fuel: 700, tank: 700 };
  const host: OfficeHost = {
    desk: () => d, her: () => her, worth: () => 0, fuel: vi.fn(), buyFuel: vi.fn(() => ''), tanks: vi.fn(), buyTanks: vi.fn(() => ''), changed: vi.fn(),
    pay: vi.fn(() => {
      office.pay(m, { hull: d.hull, fleet: d.fleet, her });
      return 'Paid';
    }),
    ship: (id) => `data:image/png;base64,${id}`, hull: (id) => `data:image/png;base64,${id}`,
  };
  const root = document.createElement('div');
  const s = new OfficeScreen(root, host);
  return { root, s, host, d };
};
const press = (root: HTMLElement, sel: string) => root.querySelector<HTMLButtonElement>(sel)!.click();

describe('the flight office’s screen (flight office design, "The office’s screen")', () => {
  it('shows every package, mothership and lander as a picture', () => {
    const { root } = open();
    expect(root.querySelectorAll('[data-pack] img').length).toBeGreaterThanOrEqual(4 + 5);
    expect(root.querySelectorAll('[data-hull] img').length).toBe(3);
    expect(root.querySelectorAll('[data-lander] img').length).toBe(1 + Object.keys(SHIPS).length);
    expect(root.querySelectorAll('.office-lines li svg').length).toBe(1);
  });

  it('rents a lander from its card and tells the session', () => {
    const { root, host, d } = open();
    press(root, '[data-do="rent:scout"]');
    expect(d.fleet.list.map((s) => s.id)).toEqual(['basic', 'scout']);
    expect(host.changed).toHaveBeenCalled();
    expect(root.querySelector('.office-sum')!.textContent).toContain(credits(packRent('start') + SHIPS.scout.rent));
  });

  it('lets you go only once the flight is paid', () => {
    const { root, s, host } = open(1e5);
    const go = vi.fn();
    s.onGo = go;
    const btn = root.querySelector<HTMLButtonElement>('[data-go]')!;
    expect(btn.disabled).toBe(true);
    expect(btn.textContent).toBe('Pay for the flight first');
    press(root, '[data-pay]');
    expect(host.pay).toHaveBeenCalledWith(false);
    expect(btn.disabled).toBe(false);
    btn.click();
    expect(go).toHaveBeenCalled();
  });

  it('has no way to go without paying', () => {
    const { root } = open();
    expect(root.textContent).not.toMatch(/without paying|debt/i);
  });
});
```

- [ ] **Step 2: Run and see it fail:** `npx vitest run --cache=false tests/game/officeScreen.test.ts`.

- [ ] **Step 3: Add `herPicture`** to `src/game/itemIcons.ts` (import `buildMothership, sizeHer` from `'../space/models'` and `HULLS` from `'../data/ships'`):

```ts
/**
 * The mothership as a hull of `size`, for the office's cards: framed so that the carrier fills the picture and the
 * smaller ones stand smaller in it, so the three read as bigger and smaller.
 */
export function herPicture(stage: Stage, size: number, px: number): string {
  const m = buildMothership(), most = Math.max(...Object.values(HULLS).map((h) => h.size));
  sizeHer(m, size);
  m.flame.visible = false;
  stage.shoot(m.root, [0.8, 0.35, 0.6], Math.round(px * 1.6), px, 28, 1.1 * (most / size));
  const src = stage.canvas().toDataURL();
  m.root.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
  });
  disposeGeometry(m.root);
  return src;
}
```

- [ ] **Step 4: Write `src/game/officeScreen.ts`:**

```ts
import { HULL_IDS, HULLS, SHIP_IDS, SHIPS, type HullId, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import { buyHullOffer, buyRentedOffer, chooseHull, giveBack, packsOffered, rentLander, takePack, type Desk } from './counter';
import { PACKS, wholeTanks, LEAST_T, TANK_KG, type FlightNow, type LineKind, type PackId } from './office';
import { shipOffer, type Offer } from './shop';
import { credits } from './trade';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const LANDER = '<path d="M20 3l7 13H13z" fill="#c3c8cf"/><rect x="13" y="16" width="14" height="14" fill="#c3c8cf"/><path d="M10 37l5-7h10l5 7" stroke="#8a929c" stroke-width="3" fill="none"/>';
const HER = '<rect x="4" y="16" width="32" height="9" rx="4" fill="#c3c8cf"/><rect x="8" y="10" width="10" height="21" rx="3" fill="#dfe3e8"/><rect x="22" y="10" width="10" height="21" rx="3" fill="#dfe3e8"/>';

/** What each kind of line is for, drawn: a package, her, a lander, her fuel, lander tanks, a wrench. */
export const LINE_PICTURES: Readonly<Record<LineKind, string>> = {
  pack: `<svg viewBox="0 0 40 40"><g transform="translate(-4 4) scale(.7)">${HER}</g><g transform="translate(18 10) scale(.55)">${LANDER}</g></svg>`,
  her: `<svg viewBox="0 0 40 40">${HER}</svg>`,
  lander: `<svg viewBox="0 0 40 40">${LANDER}</svg>`,
  fuel: '<svg viewBox="0 0 40 40"><rect x="9" y="6" width="22" height="30" rx="5" fill="#dfe3e8"/><rect x="9" y="19" width="22" height="17" rx="5" fill="#4fa3ff"/></svg>',
  tanks: '<svg viewBox="0 0 40 40"><rect x="6" y="11" width="12" height="24" rx="4" fill="#4fa3ff"/><rect x="22" y="11" width="12" height="24" rx="4" fill="#4fa3ff"/><rect x="9" y="6" width="6" height="5" fill="#c8ccd4"/><rect x="25" y="6" width="6" height="5" fill="#c8ccd4"/></svg>',
  damage: '<svg viewBox="0 0 40 40"><path d="M7 33l15-15" stroke="#ffb066" stroke-width="5" stroke-linecap="round"/><circle cx="26" cy="14" r="8" fill="none" stroke="#ffb066" stroke-width="4"/></svg>',
};

/** What the office's screen works with. */
export interface OfficeHost {
  /** The clerk's desk: money, your craft, the office's book, which mothership she is. */
  desk(): Desk;
  /** t in her tank now, and t it takes. */
  her(): { fuel: number; tank: number };
  /** cr all the cargo you may sell would bring now. */
  worth(): number;
  /** Pays for the flight from money and then (`sell`) from cargo at the day's price; says what came of it. */
  pay(sell: boolean): string;
  /** Asks for `t` of fuel in her tank with the flight. */
  fuel(t: number): void;
  /** Buys `t` of fuel for cash once the flight is paid; says what came of it. */
  buyFuel(t: number): string;
  /** Asks for `n` lander tanks with the flight. */
  tanks(n: number): void;
  /** Buys `n` lander tanks for cash; says what came of it. */
  buyTanks(n: number): string;
  /** A choice was made or something bought: the session redraws and saves. */
  changed(): void;
  /** Pictures: a lander, whole or wrecked, and a mothership. */
  ship(id: ShipId, wrecked: boolean): string;
  hull(id: HullId): string;
}

/** The flight office (flight office design): all a flight needs, chosen and paid for on one screen; no undocking unpaid. */
export class OfficeScreen {
  onGo: () => void = () => {};
  onBack: () => void = () => {};

  constructor(private readonly root: HTMLElement, private readonly host: OfficeHost) {
    root.innerHTML = `<div class="panel office">
      <div class="ship-top"><h1>The flight office</h1><b class="money" data-is="money"></b><p class="muted" data-note></p></div>
      <div data-craft></div>
      <div class="bill-asks"><div class="bill-ask">${LINE_PICTURES.fuel}<span><em data-is="how"></em><small data-is="buys"></small></span><button type="button" data-do="fuel:-1">−</button><b data-is="fuel"></b><button type="button" data-do="fuel:1">+</button></div>
      <div class="bill-ask">${LINE_PICTURES.tanks}<span><em data-is="tank-how"></em><small data-is="tank-buys"></small></span><button type="button" data-do="tanks:-1">−</button><b data-is="tanks"></b><button type="button" data-do="tanks:1">+</button></div></div>
      <ul class="office-lines" data-lines></ul>
      <p class="office-sum"><b data-is="due"></b></p>
      <button type="button" class="go" data-pay>Pay from your money</button>
      <button type="button" class="her-does" data-sell>Sell cargo to pay the rest<small data-is="worth"></small></button>
      <button type="button" class="her-does away" data-go></button>
      <button type="button" class="link" data-back>Back</button></div>`;
    root.hidden = false;
    root.classList.add('clear');
    root.onclick = (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-do]');
      if (btn && !btn.disabled) this.act(btn.dataset.do!);
    };
    this.q('[data-pay]').onclick = () => this.said(host.pay(false));
    this.q('[data-sell]').onclick = () => this.said(host.pay(true));
    this.q('[data-go]').onclick = () => {
      if (this.canGo) this.onGo();
    };
    this.q('[data-back]').onclick = () => this.onBack();
    this.draw();
  }

  private q<E extends HTMLElement = HTMLElement>(s: string): E {
    return this.root.querySelector<E>(s)!;
  }
  private said(text: string): void {
    this.q('[data-note]').textContent = text;
    this.draw();
  }
  private now(): FlightNow {
    const d = this.host.desk();
    return { hull: d.hull, fleet: d.fleet, her: this.host.her() };
  }
  /** Paid, or nothing to pay, and a lander that flies. */
  private get canGo(): boolean {
    const d = this.host.desk();
    return (d.office.paid || d.office.total(this.now()) <= 0) && d.fleet.whole.length > 0;
  }

  /** One of the screen's buttons: `what:arg`. */
  private act(key: string): void {
    const [what, arg] = key.split(':'), d = this.host.desk(), o = d.office, n = Number(arg);
    const offer = (x: Offer) => {
      if (!x.buy()) return this.said(x.why ?? 'That could not be done');
      this.host.changed();
      this.said(x.done ?? `${x.name} bought for ${credits(x.cost ?? 0)}`);
    };
    switch (what) {
      case 'pack': return offer(takePack(d, arg as PackId));
      case 'hull': return offer(chooseHull(d, arg as HullId));
      case 'buyHull': return offer(buyHullOffer(d, arg as HullId));
      case 'rent': return offer(rentLander(d, arg as ShipId));
      case 'buy': return offer(shipOffer(d, arg as ShipId));
      case 'back': return offer(giveBack(d, n));
      case 'own': return offer(buyRentedOffer(d, n));
      case 'fuel': {
        if (o.paid) return this.said(this.host.buyFuel(this.cashFuel()));
        // In tenths of her tank; the office keeps it between none and the room there is.
        this.host.fuel(Math.round(o.fuelT(this.now()) + n * 0.1 * this.host.her().tank));
        return this.draw();
      }
      case 'tanks': {
        if (o.paid) return this.said(this.host.buyTanks(1));
        this.host.tanks(o.tanks + n);
        return this.draw();
      }
    }
  }

  /** t the next cash buy brings once the flight is paid: a tenth of her tank, less for the room or the money there is. */
  private cashFuel(): number {
    const { fuel, tank } = this.host.her(), t = Math.min(0.1 * tank, tank - fuel, this.host.desk().market.money / T.office.fuel);
    return t >= LEAST_T ? t : 0;
  }

  private card(attr: string, pictures: string, name: string, says: string, buttons: [string, string, string | null][], on = false): string {
    const btns = buttons.map(([key, label, why]) => `<button type="button" data-do="${key}"${why ? ` disabled title="${esc(why)}"` : ''}>${esc(label)}</button>`).join('');
    return `<div class="office-card${on ? ' on' : ''}" ${attr}><div class="office-pics">${pictures}</div><b>${esc(name)}</b><small>${esc(says)}</small>${btns}</div>`;
  }

  /** The craft there are to choose: packages, motherships, landers. */
  private drawCraft(): string {
    const d = this.host.desk(), o = d.office, img = (src: string) => `<img alt="" src="${src}">`;
    const packs = packsOffered(d).map((id) => {
      const x = takePack(d, id), P = PACKS[id], on = o.packIn(d.hull, d.fleet) === id;
      return this.card(`data-pack="${id}"`, img(this.host.hull(P.her)) + P.landers.map((l) => img(this.host.ship(l, false))).join(''), P.name, `${credits(x.cost!)} for the trip`, on ? [] : [[`pack:${id}`, 'Rent this', x.why]], on);
    });
    const hulls = HULL_IDS.map((id) => {
      const c = chooseHull(d, id), b = buyHullOffer(d, id), here = id === d.hull, yours = o.own === id;
      const says = yours ? (here ? 'Yours: flies' : 'Yours: stays at the station') : here ? `Rented: ${credits(HULLS[id].rent)} for the trip` : `Rent ${credits(HULLS[id].rent)} a trip · buy ${credits(b.cost!)}`;
      const btns: [string, string, string | null][] = [];
      if (!here) btns.push([`hull:${id}`, yours ? 'Fly yours' : 'Rent for this trip', c.why]);
      if (!yours) btns.push([`buyHull:${id}`, `Buy: ${credits(b.cost!)}`, b.why]);
      return this.card(`data-hull="${id}"`, img(this.host.hull(id)), HULLS[id].name, says, btns, here);
    });
    const mine = d.fleet.list.map((s) => {
      const rented = o.isRented(s.n), btns: [string, string, string | null][] = [];
      if (rented && !s.wrecked) btns.push([`back:${s.n}`, 'Give back', giveBack(d, s.n).why], [`own:${s.n}`, `Buy: ${credits(SHIPS[s.id].price)}`, buyRentedOffer(d, s.n).why]);
      const says = s.wrecked ? (rented ? 'Wrecked: it goes back to the office' : 'Wrecked: the workshop brings it back') : rented ? `Rented: ${credits(SHIPS[s.id].rent)} for the trip` : 'Yours';
      return this.card(`data-lander="${s.n}"`, img(this.host.ship(s.id, s.wrecked)), SHIPS[s.id].name, says, btns, !s.wrecked);
    });
    const more = SHIP_IDS.map((id) => {
      const r = rentLander(d, id), b = shipOffer(d, id);
      return this.card(`data-lander="${id}"`, img(this.host.ship(id, false)), SHIPS[id].name, `Rent ${credits(SHIPS[id].rent)} a trip · buy ${credits(SHIPS[id].price)}`, [[`rent:${id}`, 'Rent for this trip', r.why], [`buy:${id}`, 'Buy', b.why]]);
    });
    const row = (title: string, cards: string[]) => (cards.length ? `<h2>${title}</h2><div class="office-row">${cards.join('')}</div>` : '');
    return row('Packages', packs) + row('The mothership', hulls) + row('Your landers for the flight', mine) + row('More landers', more);
  }

  /** Draws it as it stands now. */
  draw(): void {
    const d = this.host.desk(), o = d.office, m = d.market, f = this.now(), lines = o.lines(f), due = o.paid ? 0 : o.total(f), worth = this.host.worth();
    this.q('[data-craft]').innerHTML = this.drawCraft();
    this.q('[data-lines]').innerHTML = o.paid ? '<li class="muted">The flight is paid</li>' : lines.map((x) => `<li>${LINE_PICTURES[x.kind]}<span>${esc(x.text)}</span><b>${credits(x.cr)}</b></li>`).join('') || '<li class="muted">Nothing to pay</li>';
    this.q('[data-is="money"]').textContent = credits(m.money);
    this.q('[data-is="due"]').textContent = o.paid ? 'Flight paid' : `The flight: ${credits(due)}`;
    this.q('[data-is="worth"]').textContent = worth > 0 ? `Your cargo would bring ${credits(worth)}` : 'No cargo the station buys';
    // Her fuel: what the flight asks, or once it is paid more for cash.
    const her = f.her, cash = o.paid ? this.cashFuel() : 0, [fLess, fMore] = this.root.querySelectorAll<HTMLButtonElement>('[data-do^="fuel"]');
    const room = Math.max(0, her.tank - her.fuel);
    this.q('[data-is="how"]').textContent = o.paid ? 'Buy her fuel, paid now' : 'Her fuel, with the flight';
    this.q('[data-is="buys"]').textContent = cash > 0 ? `+${Math.round(cash)} t: ${credits(Math.round(cash * T.office.fuel))}` : '';
    this.q('[data-is="fuel"]').textContent = o.paid ? `${Math.round(her.fuel)} t of ${Math.round(her.tank)}` : `${Math.round(o.fuelT(f))} t of ${Math.round(room)}`;
    fLess.hidden = o.paid;
    fLess.disabled = room < LEAST_T;
    fMore.disabled = o.paid ? !(cash > 0) : room < LEAST_T;
    // Lander tanks: up to the usual number with the flight; more for cash at any time once it is paid.
    const [tLess, tMore] = this.root.querySelectorAll<HTMLButtonElement>('[data-do^="tanks"]'), aboard = wholeTanks(o.landerKg);
    this.q('[data-is="tank-how"]').textContent = o.paid ? 'Buy lander tanks, paid now' : 'Lander tanks, with the flight';
    this.q('[data-is="tank-buys"]').textContent = o.paid && m.money >= T.office.tank ? `+1 tank: ${credits(T.office.tank)}` : '';
    this.q('[data-is="tanks"]').textContent = o.paid ? `${Math.floor((o.landerKg / TANK_KG) * 10 + 1e-6) / 10} aboard` : `${o.tanks} bought · ${aboard} aboard`;
    tLess.hidden = o.paid;
    tLess.disabled = o.tanks === 0;
    tMore.disabled = o.paid ? m.money < T.office.tank : o.tanks >= o.mostTanks;
    this.q<HTMLButtonElement>('[data-pay]').disabled = !(due > 0 && m.money > 0);
    this.q<HTMLButtonElement>('[data-sell]').disabled = !(due > 0 && worth > 0);
    const go = this.q<HTMLButtonElement>('[data-go]');
    go.disabled = !this.canGo;
    go.textContent = this.canGo ? 'Go aboard and undock' : d.fleet.whole.length ? 'Pay for the flight first' : 'Choose a lander first';
  }
}
```

- [ ] **Step 5: Add the styles** to `src/style.css` after `#menu .bill .her-does.warn`:

```css
#menu .panel.office { width: min(860px, 96vw); max-height: 92vh; overflow-y: auto; background: rgba(13, 16, 26, 0.94); }
#menu .office h2 { margin: 14px 0 6px; font-size: 14px; color: #9aa3b5; font-weight: 600; }
#menu .office-row { display: flex; flex-wrap: wrap; gap: 10px; }
#menu .office-card { display: flex; flex-direction: column; gap: 4px; width: 180px; padding: 8px; border: 1px solid #2b3244; border-radius: 6px; font-size: 13px; }
#menu .office-card.on { border-color: #4fd27a; }
#menu .office-card small { color: #ffd27a; min-height: 2.4em; }
#menu .office-card button { margin: 2px 0 0; padding: 4px 6px; font-size: 12px; }
#menu .office-pics { display: flex; align-items: flex-end; justify-content: center; height: 84px; }
#menu .office-pics img { max-height: 84px; max-width: 100%; min-width: 0; }
#menu .office-lines { margin: 12px 0; padding: 0; list-style: none; }
#menu .office-lines li { display: flex; align-items: center; gap: 12px; padding: 6px 0; font-size: 14px; border-bottom: 1px solid #262c3d; }
#menu .office-lines svg { flex: none; width: 40px; height: 40px; }
#menu .office-lines span { flex: 1; }
#menu .office-lines b { white-space: nowrap; text-align: right; }
#menu .office-sum { font-size: 18px; }
#menu .office .her-does small { display: block; }
```

- [ ] **Step 6: Run** `npx vitest run --cache=false tests/game/officeScreen.test.ts tests/game/counter.test.ts` and `npx tsc --noEmit`.

- [ ] **Step 7: Commit:**
```
git add src/game/officeScreen.ts src/game/itemIcons.ts src/style.css tests/game/officeScreen.test.ts
git commit -m "feat(office): the office's screen: every craft as a picture, her fuel, lander tanks, the flight's lines and paying"
```

### Task 6: No money line on the planet or in her cockpit; the bay's words for craft

**Files:**
- Modify `src/game/hud.ts`, `src/space/cockpit.ts`, `src/space/spaceGame.ts`, `src/game/session.ts` (the `bill` field of the HUD state and the line that fills it), `src/main.ts` (the `bill:` line of the `SpaceGame` host).
- Modify `src/game/bay.ts`: `shuttleSign`, and two words for the plates.
- Modify the stylesheet that holds `.bill-line` and `.cockpit-bill` (`grep -rn "bill-line\|cockpit-bill" src`).
- Modify `tests/game/hud.test.ts`, `tests/space/spaceKeys.test.ts`, `tests/game/bay.test.ts`.

**Consumes:** nothing new.

**Produces:**
```ts
// bay.ts
export function shuttleSign(wrecked: boolean, flies: boolean, rented: boolean): string;
export const AT_OFFICE: string;      // 'Rent or buy it at the flight office, by the door to the ship'
export const priceLine: (rent: number, price: number) => string;   // 'Rent 70 cr a trip · buy 2,000 cr'
```

- [ ] **Step 1: Change the tests first.**

In `tests/game/hud.test.ts`, replace the test "shows the lender’s line in the corner, red after a miss, and nothing without one" with:

```ts
  it('has no line about money on the planet (flight office design)', () => {
    const { root, hud } = make(null);
    hud.update(base);
    expect(root.querySelector('.bill-line')).toBeNull();
  });
```

In `tests/space/spaceKeys.test.ts`, delete the `let bill …` declaration (line 99) and `bill = null;` (line 107); delete `bill: () => bill,` (line 111) and `bill: () => null,` (lines 191 and 411); replace the test "shows the lender’s line in her cockpit" with:

```ts
  it('has no line about money in her cockpit (flight office design)', () => {
    frame();
    expect(g.cockpit.root.querySelector('.cockpit-bill')).toBeNull();
  });
```

In `tests/game/bay.test.ts`, import `AT_OFFICE, priceLine` beside `shuttleSign`, and replace the six `shuttleSign` lines (120–125) with:

```ts
    expect(shuttleSign(false, true, true)).toBe('Flies next · Rented');
    expect(shuttleSign(false, true, false)).toBe('Flies next');
    expect(shuttleSign(false, false, true)).toBe('Rented');
    expect(shuttleSign(false, false, false)).toBe('Yours');
    expect(shuttleSign(true, true, true)).toBe('Wrecked');
    expect(AT_OFFICE).toBe('Rent or buy it at the flight office, by the door to the ship');
    expect(priceLine(70, 2000)).toBe('Rent 70 cr a trip · buy 2,000 cr');
```

(`credits` writes `2,000 cr`: `toLocaleString('en-US')`.)

- [ ] **Step 2: Run them and see them fail:** `npx vitest run --cache=false tests/game/hud.test.ts tests/space/spaceKeys.test.ts tests/game/bay.test.ts`.

- [ ] **Step 3: Take the lines out.**
  - `src/game/hud.ts`: delete the `billEl` field and its doc comment, the two lines that make it (`this.billEl = el('div', 'bill-line', side); this.billEl.hidden = true;`) and the block in `update` that fills it (`this.billEl.hidden = !s.bill; if (s.bill) { … }`).
  - `src/space/cockpit.ts`: delete the `billEl` field, the two lines that make it, and `setBill`.
  - `src/space/spaceGame.ts`: delete `bill()` and its comment from the host interface, the `billIn` field, `this.billIn = 0;`, and the `if ((this.billIn -= dt) <= 0) { … }` block in the frame.
  - `src/game/session.ts`: delete the HUD state's `bill?:` field and its comment (lines 181–182), and `bill: billLine(this.lender, false),` where the HUD state is made (line 6556).
  - `src/main.ts`: delete `bill: () => billLine(session.lender, false),` from the `SpaceGame` host.
  - The stylesheet: delete the `.bill-line` and `.cockpit-bill` rules.

- [ ] **Step 4: The bay's words** in `src/game/bay.ts`. Replace `shuttleSign` and add the two words after it:

```ts
/** What the sign over one of your shuttles says: wrecked, or whether it flies next, and whether it is rented. */
export function shuttleSign(wrecked: boolean, flies: boolean, rented: boolean): string {
  if (wrecked) return 'Wrecked';
  return flies ? (rented ? 'Flies next · Rented' : 'Flies next') : rented ? 'Rented' : 'Yours';
}
/** What E at a craft for sale or a mothership's plinth says: choosing and paying is done at the counter. */
export const AT_OFFICE = 'Rent or buy it at the flight office, by the door to the ship';
/** A craft's two prices, on its plate. */
export const priceLine = (rent: number, price: number): string => `Rent ${credits(rent)} a trip · buy ${credits(price)}`;
```

and at its one call (the ship sign loop) pass `b.lender.holding({ kind: 'shuttle', n: s.n }) !== 'owned'` as the third argument: a lease to own reads as rented for this one task, until task 7 puts the office in.

- [ ] **Step 5: Run** the three test files and `npx tsc --noEmit`.

- [ ] **Step 6: Commit:**
```
git add src/game/hud.ts src/space/cockpit.ts src/space/spaceGame.ts src/game/session.ts src/main.ts src/game/bay.ts src/style.css tests/game/hud.test.ts tests/space/spaceKeys.test.ts tests/game/bay.test.ts
git commit -m "feat(office): no money line on the planet or in her cockpit; the bay's signs say rented or yours"
```
(Add the stylesheet by its own name if the rules were in another file.)

---

## Part 3: The switch

### Task 7: The office in place of the lender

The one task that cannot be split: `Buyer.lender`, `JourneyRecord.lender` and the bill screen are used across the session, the shop, the bay and `main.ts`, and `tsc` must pass at its end. The counter in 3D comes in task 8; until then the lender's desk model stays where it is and opens the office's screen.

**Files:**
- Modify `src/game/trips.ts`, `src/game/session.ts`, `src/game/shop.ts`, `src/game/journey.ts`, `src/game/joinGames.ts`, `src/game/saving.ts`, `src/game/contracts.ts`, `src/game/mothership.ts`, `src/game/bay.ts`, `src/main.ts`, `src/style.css` (the `.bill` rules go).
- Delete `src/game/lender.ts`, `src/game/billScreen.ts`, `tests/game/lender.test.ts`, `tests/game/billScreen.test.ts`, `tests/game/leaseBalance.test.ts` (its rewrite is task 10's `officeBalance.test.ts`).
- Rewrite `tests/game/trips.test.ts`.
- Modify `tests/game/shop.test.ts`, `tests/game/contracts.test.ts`, `tests/game/tales.test.ts`, `tests/game/journey.test.ts`, `tests/game/saving.test.ts`, `tests/game/shuttleCard.test.ts`, and any test of the station screen's lender row (`grep -rln "data-bill\|bill-row" tests`).

**Consumes:** tasks 1 to 6.

**Produces:**
```ts
// trips.ts
export interface TripWorld { office: Office; fleet: Fleet }
export interface Docked { notes: string[] }
export const legCharge: (id: ShipId) => number;          // T.office.legMend of the price
export const wreckCharge: (id: ShipId, parts: Readonly<Parts>) => number;
export function dockFromTrip(w: TripWorld): Docked | null;
// shop.ts
export interface Buyer { market; fleet; office: Office; stock; her; hull; jets; arms; locker; newPack(); shed() }   // `lender` goes
// session.ts
office: Office;
flightNow(): FlightNow;
flightDue(): number;
flightWorth(): number;
undock(): boolean;                     // only paid, or free and then paid at once; and a lander that flies
docked(): string;                      // what to say on arrival; '' for no trip's end
payFlight(sell: boolean): string;
officeFuel(t: number): void;
officeTanks(n: number): void;
buyFuel(t: number): string;            // once the flight is paid
buyTanks(n: number): string;           // at the dock, any time
stranded(): boolean;                   // the end: no flight can be paid for
// journey.ts
JourneyRecord.office: Office;          // `lender` goes
export const beforeOffice: (bytes: Uint8Array) => boolean;   // `beforeLease` goes
// mothership.ts
StationHost.flight(): FlightLine;      // `bill()` goes
StationScreen.onOffice: () => void;    // `onBill` goes
// bay.ts
BayHost.flight(): FlightLine;          // `bill()` goes
ListKind: 'bill' becomes 'office'
```

- [ ] **Step 1: Rewrite `tests/game/trips.test.ts`** (its harness made a session with `Object.create(GameSession.prototype)`; it keeps that way, with `office` in place of `lender`):

```ts
import { describe, expect, it, vi } from 'vitest';
import { NO_PARTS, rebuildCost, SHIPS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { Fleet } from '../../src/game/fleet';
import { Laws } from '../../src/game/laws';
import { Market } from '../../src/game/market';
import { Memory } from '../../src/game/memory';
import { Office, OUT_OF_MONEY, packRent, TANK_KG } from '../../src/game/office';
import { GameSession } from '../../src/game/session';
import { ShipState } from '../../src/game/shipState';
import { credits } from '../../src/game/trade';
import { dockFromTrip, legCharge, wreckCharge } from '../../src/game/trips';
import { NO_HANDS, Voyage } from '../../src/space/voyage';

const world = () => {
  const office = Office.start(1), fleet = Fleet.start();
  return { office, fleet };
};

describe('a trip and its end (flight office design)', () => {
  it('only a trip that left the station’s space ends in one', () => {
    const w = world();
    expect(dockFromTrip(w)).toBeNull();
    w.office.undock();
    expect(dockFromTrip(w)).toBeNull();
    expect([w.office.away, w.office.paid]).toEqual([false, true]);
  });

  it('back from a trip: the rentals stand as the next choice, the flight is to be paid again', () => {
    const w = world();
    w.office.undock();
    w.office.near = false;
    const d = dockFromTrip(w)!;
    expect(d.notes).toEqual(['Pay for the next flight at the flight office']);
    expect([w.office.paid, w.office.rented, w.office.pack, w.office.away]).toEqual([false, [1], 'start', false]);
    expect(w.office.total({ hull: 'standard', fleet: w.fleet, her: { fuel: 700, tank: 700 } })).toBe(packRent('start'));
  });

  it('a wrecked rental goes back; what it cost is owed with the next flight', () => {
    const w = world();
    const h = w.fleet.take('hauler', 9)!;
    w.office.rentIn(h.n);
    w.office.undock();
    w.office.near = false;
    w.fleet.active = h.n;
    w.fleet.wreck();
    w.office.damaged(h.n, 'Hauler: wrecked', wreckCharge('hauler', h.parts));
    const d = dockFromTrip(w)!;
    expect(w.fleet.get(h.n)).toBeUndefined();
    expect(w.office.isRented(h.n)).toBe(false);
    expect(d.notes).toEqual(['The wrecked Hauler went back to the flight office', `Owed for damage to rented craft: ${credits(rebuildCost('hauler', NO_PARTS()))}`, 'Pay for the next flight at the flight office']);
  });

  it('a bent leg costs a share of the price; a wreck a third of it, parts and all', () => {
    expect(legCharge('hauler')).toBe(Math.round(SHIPS.hauler.price * T.office.legMend));
    expect(wreckCharge('basic', NO_PARTS())).toBe(rebuildCost('basic', NO_PARTS()));
  });
});
```

Below them the file keeps its session harness, `session()` (lines 215–243), with `lender: Lender.start(1)` replaced by `office: Office.start(1), hull: 'standard'`, and the imports above are all the file needs (add `herFrame`, `HULLS` or `journeyOf` back only if a kept test uses them). Its session tests change as follows; a test not named here is deleted with the lender's rule it tested (signing, misses, seizure, the bill drawn on docking, fuel filled on docking).

| Old test (line) | Becomes |
|---|---|
| "does not undock while money and cargo cover the bill…" (246) | the first test below, "will not undock unpaid; pays a free flight itself" |
| "undocks with nothing due…" (265) | "undocks once the flight is paid, whatever her tank or the lander tanks": `s.office.paid = true` and `s.undock()` is true |
| "bills nothing when she goes straight back…" (272), "…the tug has her before she left…" (284) | "asks for no new flight when she goes straight back": after `off()` and docking again, `s.docked()` is `''` and `s.office.paid` is still true |
| "bills the trip once she was out of the station’s space…" (293) | "a trip out of the station’s space ends in a flight to pay": after `off()`, `farOff()` and `tugHome()`, `s.docked()` ends with 'Pay for the next flight at the flight office' and `s.office.paid` is false |
| "leaves her tank as it is when she goes straight back…" (355) | "docking puts no fuel in her tank": `s.mothership.fuel` is the same before and after `s.docked()` |
| "sells fuel for cash with no bill…" (365), "sells no more than your money pays for…" (379), "sells for cash once anything is paid…" (392) | one test, "sells fuel for cash only once the flight is paid, no more than her tank takes or the money pays": `s.buyFuel(100)` is `''` while `s.office.paid` is false; with it true, it buys and the message reads `100 t of fuel bought for ${credits(Math.round(100 * T.office.fuel))}` |
| "takes money first, then sells only what the rest needs…" (418) | the payFlight test below, plus: with too little money and `sell`, cargo in `s.stores` is sold for the rest and the message names it |
| "asks the open bill for tanks…" (451) | "asks for tanks with the flight": `s.officeTanks(2)` sets `s.office.tanks` to 2 when two are missing |
| "sells tanks for cash with no bill or a paid one…" (465), "sells none away from the dock" (485) | kept, with `s.office.landerKg` in place of `s.lender.landerKg` and no bill set up |
| "fills the shuttle from the tanks on undocking…" (493), "keeps the fuel with the tanks when another shuttle flies…" (503) | kept, with `s.office` in place of `s.lender` and `s.office.paid = true` before undocking |
| the describe "the shuttle’s fuel on a planet" (521–605) | kept, with `s.office` in place of `s.lender`; the refusal's text ends ': buy lander tanks at the flight office' |
| the describe "handing back the shuttle that flies" (607–633) | kept, done with `giveBack(s.buyer(), n).buy()` from `counter.ts` in place of `handBackOffer`, after `s.office.rentIn(n)`; the refusal reads 'The next lander’s hold is too small for what is loaded, and her hold is full' |
| "counts no rented or leased one…" (636) | "counts no rented one, however often it is taken and given back", with `rentLander` and `giveBack` |
| "counts a leased one once its last trip is billed" (651) | deleted |
| the describe "the session’s damage to a rented ship" (683–) | kept: a bent leg and a wreck of a rented ship are lines in `s.office.owed`; your own costs nothing; a wrecked rental goes back at the dock (`dockFromTrip`) with no fuel lost or made |

The three new session tests:

```ts
describe('the session at the dock', () => {
  it('will not undock unpaid; pays a free flight itself', () => {
    const { s } = session();
    s.office.paid = false;
    expect(s.undock()).toBe(false);
    s.office.own = 'standard';
    s.office.goBack(1);
    s.office.landerKg = T.office.keepTanks * TANK_KG;
    s.office.setTanks(0);
    s.mothership.fuel = s.mothership.frame.tank;
    expect(s.undock()).toBe(true);
    expect([s.office.paid, s.office.away]).toEqual([true, true]);
  });

  it('pays from money; asked fuel goes in her tank', () => {
    const { s } = session();
    s.office.paid = false;
    s.mothership.fuel = s.mothership.frame.tank - 100;
    const due = s.office.total(s.flightNow());
    s.market.money = due;
    expect(s.payFlight(false)).toBe(`The flight is paid: ${credits(due)}`);
    expect([s.office.paid, s.mothership.fuel, s.market.money]).toEqual([true, s.mothership.frame.tank, 0]);
  });

  it('ends the journey on docking when no flight can be paid for', () => {
    const { s } = session();
    s.end = vi.fn();
    s.market.money = 0;
    s.office.undock();
    s.office.near = false;
    expect(s.docked()).toBe('');
    expect(s.end).toHaveBeenCalledWith(OUT_OF_MONEY);
  });
});
```

- [ ] **Step 2: Rewrite `src/game/trips.ts`:**

```ts
import { rebuildCost, SHIPS, type Parts, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import type { Fleet } from './fleet';
import type { Office } from './office';
import { credits } from './trade';

/** What the end of a trip touches (flight office design). */
export interface TripWorld { office: Office; fleet: Fleet }
/** What docking from a trip did: what to say. */
export interface Docked { notes: string[] }

/** cr a bent leg of a rented ship costs to mend. */
export const legCharge = (id: ShipId): number => Math.round(SHIPS[id].price * T.office.legMend);
/** cr a wrecked rented ship costs: what bringing it back would, a third of its price, parts and all. */
export const wreckCharge = (id: ShipId, parts: Readonly<Parts>): number => rebuildCost(id, parts);

/**
 * Docked from a trip, once per trip (null otherwise, and for going straight back without leaving the station's space):
 * wrecked rentals go back, the rest stand as the next flight's choice, and the next flight is to be paid.
 */
export function dockFromTrip(w: TripWorld): Docked | null {
  const o = w.office;
  if (!o.away) return null;
  if (o.near) {
    o.away = o.near = false;
    return null;
  }
  const notes: string[] = [];
  for (const s of w.fleet.list.filter((x) => x.wrecked && o.isRented(x.n))) {
    if (!w.fleet.remove(s.n)) continue;
    o.goBack(s.n);
    notes.push(`The wrecked ${SHIPS[s.id].name} went back to the flight office`);
  }
  o.backFromTrip();
  const owed = o.owed.reduce((s, l) => s + l.cr, 0);
  if (owed > 0) notes.push(`Owed for damage to rented craft: ${credits(owed)}`);
  notes.push('Pay for the next flight at the flight office');
  return { notes };
}
```

- [ ] **Step 3: The session** (`src/game/session.ts`). Imports: drop `billLine, cover, Lender, TANK_KG` from `./lender` and `LENDER_TOOK` from `./trips`; add `import { cannotFly, OUT_OF_MONEY, Office, TANK_KG, type FlightNow } from './office';` (`credits` and `raise` are imported from `./trade` already).
  - The field: `office = new Office();` with the doc comment `/** The flight office's book (flight office design). */` in place of `lender`.
  - `takeJourney`: `this.ships = j.fleet.list.filter((s) => !j.office.isRented(s.n)).length;` and `this.office = j.office;`.
  - `syncClock`: `if (this.office.near && !this.voyage.isAt(this.voyage.station)) this.office.near = false;`.
  - `refit`: `this.office.drain(…)`; `topUp`: `this.ship.fuel = this.office.fill(this.ship.fuel, shipTankKg(this.ship.spec));`.
  - `countShips`: `const n = this.fleet.list.filter((s) => !this.office.isRented(s.n)).length;` and the same in `nextShuttle` (task 9 rewrites it): `const own = (s: Shuttle) => !this.office.isRented(s.n);` and `this.ships = f.list.filter((s) => !this.office.isRented(s.n)).length;`.
  - `buyer()`: `office: this.office` in place of `lender: this.lender`.
  - `bought()`: delete the block on the open bill (`const b = this.lender.bill; if (b && b.paid === 0) { … }`): the office prices her tank as it is.
  - `landed`: `if (t.verdict === 'hard' && this.office.damaged(s.n, \`${SHIPS[s.id].name}: a bent leg\`, legCharge(s.id))) this.onMessage(\`The ${SHIPS[s.id].name} is rented: mending its leg is paid with the next flight\`, true);`
  - `crash`: `this.office.damaged(lost.n, \`${SHIPS[lost.id].name}: wrecked\`, wreckCharge(lost.id, lost.parts));`
  - `descentRefusal`: the message ends `: buy lander tanks at the flight office`.
  - The save record: `office: this.office` in place of `lender: this.lender`.
  - Replace everything from `undock()` to the end of `buyTanks()` (lines 1016–1102) with:

```ts
  /** What the office prices the flight from, now. */
  flightNow(): FlightNow {
    return { hull: this.hull, fleet: this.fleet, her: { fuel: this.voyage.fuel, tank: this.voyage.frame.tank } };
  }
  /** cr the next flight still costs: none once it is paid. */
  flightDue(): number {
    return this.office.paid ? 0 : this.office.total(this.flightNow());
  }
  /** cr all the cargo a flight may be paid with would bring now. */
  flightWorth(): number {
    return this.market.worthOf([this.station, this.stores, this.lander.hold], this.mothership.time, STORE_ORES);
  }
  /**
   * She undocks: a trip begins. Only from the dock, with a lander that flies, and once the flight is paid; a flight that
   * costs nothing is paid here (flight office design). Returns whether she went.
   */
  undock(): boolean {
    const o = this.office;
    if (this.mothership.mode !== 'dock' || !this.fleet.whole.length) return false;
    if (!o.paid && (this.flightDue() > 0 || !o.pay(this.market, this.flightNow()))) return false;
    o.undock();
    // Tanks bought with the flight go into the shuttle before the trip.
    this.topUp();
    this.saveNow();
    return true;
  }
  /** Docked from a trip: the rentals go back; what to say on arrival ('' when this was no trip's end). The end, if no flight can be paid for. */
  docked(): string {
    if (this.mothership.mode !== 'dock') return '';
    const d = dockFromTrip({ office: this.office, fleet: this.fleet });
    if (!d) return '';
    this.countShips();
    if (this.stranded()) return '';
    this.saveNow();
    return d.notes.join(' · ');
  }
  /** The end (flight office design): money and all you may sell do not pay for the cheapest flight. Ends the journey then. */
  stranded(): boolean {
    if (this.over || !cannotFly(this.office, this.flightNow(), this.market.money, this.flightWorth())) return false;
    this.end(OUT_OF_MONEY);
    return true;
  }
  /** Pays for the flight from money, then (`sell`) from cargo at the day's price; all of it or nothing. Says what came of it. */
  payFlight(sell: boolean): string {
    const o = this.office, m = this.market, f = this.flightNow();
    if (o.paid) return 'The flight is paid';
    if (!this.fleet.whole.length) return 'Choose a lander first';
    const cr = o.total(f);
    let sold = 0;
    if (sell && m.money + 1e-6 < cr) {
      const got = raise(cr, [this.station, this.stores, this.lander.hold], m, this.mothership.time);
      if (got === null) return this.stranded() ? OUT_OF_MONEY : `Your money and cargo do not cover ${credits(cr)}: choose a cheaper flight`;
      sold = got;
      this.sold(sold);
    }
    const paid = o.pay(m, f);
    if (!paid) return `The flight costs ${credits(cr)}, and you have ${credits(m.money)}${sell ? '' : ': sell cargo for the rest'}`;
    this.voyage.fuel = Math.min(this.voyage.frame.tank, this.voyage.fuel + paid.fuel);
    this.saveNow();
    return `The flight is paid: ${credits(paid.cr)}${sold ? `, ${credits(sold)} of it from cargo sold` : ''}`;
  }
  /** Asks for `t` of fuel in her tank with the flight. */
  officeFuel(t: number): void {
    this.office.setFuel(t, this.flightNow());
    this.saveNow();
  }
  /** Asks for `n` lander tanks with the flight. */
  officeTanks(n: number): void {
    this.office.setTanks(n);
    this.saveNow();
  }
  /** Buys `t` of fuel for cash at the dock once the flight is paid, no more than her tank takes and your money pays. */
  buyFuel(t: number): string {
    const y = this.mothership, m = this.market, F = T.office.fuel;
    if (y.mode !== 'dock' || !this.office.paid) return '';
    const got = Math.min(t, y.frame.tank - y.fuel, m.money / F);
    if (!(got > 0)) return '';
    const cr = Math.min(m.money, Math.round(got * F));
    if (!m.pay(cr)) return '';
    y.fuel = Math.min(y.frame.tank, y.fuel + got);
    this.saveNow();
    return `${Math.round(got)} t of fuel bought for ${credits(cr)}`;
  }
  /** Buys `n` lander tanks for cash at the dock, as many as your money pays for. */
  buyTanks(n: number): string {
    const m = this.market, each = T.office.tank;
    if (this.mothership.mode !== 'dock') return '';
    const got = Math.min(Math.floor(n), Math.floor(m.money / each));
    if (!(got > 0) || !m.pay(got * each)) return '';
    this.office.landerKg += got * TANK_KG;
    this.saveNow();
    return `${got} lander tank${got === 1 ? '' : 's'} bought for ${credits(got * each)}`;
  }
```

(`this.over` is the session's flag that `end(why)` sets: the check keeps `end` from running twice.)

- [ ] **Step 4: The shop** (`src/game/shop.ts`).
  - Imports: drop `Thing`, `Craft, Holding, Lender`, `T` (if nothing else uses it), `HULLS` (if nothing else uses it); add `import type { Office } from './office';`.
  - `Buyer`: `/** The flight office: what is rented (flight office design). */ office: Office;` in place of `lender`.
  - Delete `shuttle`, `noPlace`, `rentOffer`, `leaseOffer`, `handBackOffer`, `buyOutOffer`, `SIGN_FIRST`, `tradeIn`, `hullOffer`, `buyOutHerOffer` and `termsOf`.
  - `GOES_BACK = 'It goes back to the flight office at the dock'`.
  - `partOffer`: the refusal reads `b.office.isRented(n) ? 'Not on a rented ship' : null`; `rebuildOffer`: `b.office.isRented(n) ? GOES_BACK : …`.
  - `herOffer` refuses on a rented mothership:

```ts
export function herOffer(b: Buyer, part: HerPart): Offer {
  const p = HER_PARTS[part], l = b.her[part];
  return offer(b, p.cost.length === 1 || p.cost[l] === undefined ? p.name : `${p.name} ${l + 1}`, p.about, p.cost[l] ?? null, () => b.her[part]++, b.office.own === b.hull ? null : 'Not on a rented mothership');
}
```

- [ ] **Step 5: Saves.**
  - `src/game/journey.ts`: `import { Office } from './office';` in place of `Lender`. The record field becomes `/** The flight office's book (flight office design). */ office: Office;`; `encodeJourney` writes `office: r.office.toJSON()`. `beforeLease` becomes

```ts
/** Whether a journey was saved before the flight office (flight office design): it is copied aside once. */
export const beforeOffice = (bytes: Uint8Array): boolean => read(bytes).office === undefined;
```

  In `decodeJourney`, read the fleet and the hull before the record, and the office from them:

```ts
    const fleet = o.fleet === undefined ? Fleet.start() : Fleet.fromJSON(o.fleet);
    const hull: HullId = o.hull === undefined ? 'standard' : isHullId(o.hull) ? o.hull : (() => { throw new Error('hull'); })();
    const away = o.voyage == null ? o.planet !== null : (o.voyage as { mode?: unknown }).mode !== 'dock';
    // A journey of the leasing build converts; an older one owns its ships (flight office design, "Saves").
    const office = o.office !== undefined ? Office.fromJSON(o.office) : o.lender !== undefined ? Office.fromLender(o.lender, hull, fleet.list.map((s) => s.n), away) : Office.owner(hull, away);
```

  and in the record `office, fleet, hull,` in place of the three inline reads and `lender: …`. The last check becomes:

```ts
    // Every shuttle the office rents is one of yours.
    for (const n of r.office.rented) if (!r.fleet.get(n)) throw new Error('office');
```

  - `src/game/joinGames.ts`: `office: Office.start(fleet.flying.n)` in `newJourney`; for a game from before journeys, `j.office = Office.owner('standard', true);` with the comment `// A game from before the office owns its ships, and it is out on a world now.`
  - `src/game/saving.ts`: `if (beforeOffice(bytes)) await ds.keepCopy('before-office');` in place of the `before-lease` line (import `beforeOffice`).

- [ ] **Step 6: Contracts and her screens.**
  - `src/game/contracts.ts` line 371: `if (s.wrecked || b.office.isRented(s.n) || cost === null || cost > worth * 1.5) return false;` and the comment `// Nor onto a rented one: it would go back to the office with it.`
  - `src/game/mothership.ts`: `shuttleLine`'s rented wreck says `'Goes back to the flight office at the dock'` (and the `ShuttleCard.rented` comment says "from the flight office"). `StationHost.bill()` becomes `/** Whether the next flight is paid (flight office design). */ flight(): FlightLine` (import the type from `./office`). In the station screen, the top row becomes

```ts
      <div class="bill-top"><p class="bill-row" data-flight></p><button type="button" class="her-does" data-office-open>The flight office<small>Choose and pay for the flight</small></button></div>
```

  `onBill` becomes `onOffice`, its button `[data-office-open]`, and the row is drawn with

```ts
    const line = this.host.flight(), row = this.q('[data-flight]');
    row.textContent = line.text;
    row.classList.toggle('warn', !line.paid);
```

- [ ] **Step 7: The bay** (`src/game/bay.ts`).
  - Imports: drop `hullOffer`, `shipOffer`, `termsOf`, `tradeIn` from `./shop` and the whole `./lender` import; add `import { tradeIn } from './counter';` and `import type { FlightLine } from './office';`.
  - `ListKind`: `'office'` in place of `'bill'`. `BayHost.bill()` becomes `/** Whether the next flight is paid. */ flight(): FlightLine;`.
  - The ship sign loop: `shuttleSign(s.wrecked, s === b.fleet.flying, b.office.isRented(s.n))`.
  - The hull signs: `this.sign(H.name, !here ? credits(H.price) : b.office.own === id ? 'Yours' : 'Rented', …)`.
  - `showBill` becomes `showFlight`:

```ts
  /** Whether the next flight is paid, in the corner and on the counter's board. */
  private showFlight(): void {
    const line = this.host.flight(), el = this.hud.querySelector<HTMLElement>('.bay-bill')!;
    el.textContent = line.text;
    el.classList.toggle('warn', !line.paid);
    this.lender.show(line.text, !line.paid);
  }
```

  - `offerAt`: delete the `'sale'` and `'hull'` cases (they fall to `default: return null`).
  - `use()`: `case 'lender': return this.list('office');`, and before `const o = this.offerAt(t);`:

```ts
    if (t.kind === 'sale' || t.kind === 'hull') return this.say(AT_OFFICE, false);
```

  - Delete `term()` and, in `input.onPress`, the `belt1`/`belt2`/`belt3` branch.
  - The plate's key: `(this.host.flight().text)` in place of `(this.host.bill()?.text ?? '')`.
  - `plateOf`: the lender case becomes

```ts
      case 'lender': return `<b>The flight office</b><p>${esc(this.host.flight().text)}</p><u>E: choose and pay for the flight</u>`;
```

  the `'sale'` branch becomes

```ts
    if (t.kind === 'sale') return `<b>${esc(SHIPS[t.id].name)}</b><p>${esc(SHIPS[t.id].about)}</p>${bars(SHIPS[t.id])}<p>${priceLine(SHIPS[t.id].rent, SHIPS[t.id].price)}</p><u>${AT_OFFICE}</u>`;
```

  and the shuttle branch (no part) becomes

```ts
      if (!t.part) {
        const held = b.office.isRented(s.n) ? `<p>Rented: ${credits(SHIPS[s.id].rent)} a trip</p>` : '';
        return `<b>${esc(o?.name ?? SHIPS[s.id].name)}</b>${held}${o ? `<p>${esc(o.about)}</p>` : bars(shipSpec(s.id, s.parts))}${does}`;
      }
```

  (`does` is computed before as now; `o` is null for a whole shuttle.) Delete `keyRows`. `hullPlate` ends with the prices and the way to the office:

```ts
function hullPlate(b: Buyer, id: HullId): string {
  const H = HULLS[id], all = HULL_IDS.map((k) => herFrame(b.her, k)), f = herFrame(b.her, id), here = id === b.hull, own = b.office.own;
  const row = (name: string, of: 'hold' | 'tank' | 'places', text: string) => `<label>${name}<i><i style="width:${(100 * f[of]) / Math.max(...all.map((x) => x[of]))}%"></i></i><small>${text}</small></label>`;
  const trade = own !== null && own !== id ? tradeIn(own, b.office.herPaid) : 0;
  const worth = trade ? `<p>Yours counts ${credits(trade)}${trade > H.price ? `; buying, ${credits(trade - H.price)} back` : ''}</p>` : '';
  const strong = `<div class="strong">${row('Hold', 'hold', `${Math.round(f.hold / 1000)} t`)}${row('Tank', 'tank', `${Math.round(f.tank)} t`)}${row('Places', 'places', String(f.places))}</div>`;
  const held = own === id ? (here ? 'Yours: she flies' : 'Yours: she stays at the station') : here ? `Rented for this trip: ${credits(H.rent)}` : priceLine(H.rent, H.price);
  return `<b>${esc(H.name)}</b><p>${esc(H.about)}</p>${strong}<p>${held}</p>${worth}<u>${AT_OFFICE}</u>`;
}
```

  - In `refresh`, `this.showBill()` becomes `this.showFlight()`.

- [ ] **Step 8: `src/main.ts`.**
  - Imports: drop `billFirst, BillScreen` and `billLine`; add `import { OfficeScreen } from './game/officeScreen';`, `import { flightLine } from './game/office';`, `herPicture` beside `shipPicture` from `./game/itemIcons`, and `HULLS, type HullId, type ShipId` beside `NO_PARTS, shipSpec` from `./data/ships`.
  - `shuttleCards`: `rented: session.office.isRented(s.n)`.
  - Two picture helpers beside `pictureOfShip`:

```ts
/** A lander as the office shows it: as bought, whole or wrecked. */
const pictureOfKind = (id: ShipId, wrecked: boolean): string => pictureOfShip({ n: 0, id, parts: NO_PARTS(), wrecked });
const hullPictures = new Map<HullId, string>();
/** A mothership as the office shows it, bigger for a bigger hull; drawn once. */
function pictureOfHull(id: HullId): string {
  let src = hullPictures.get(id);
  if (src === undefined) {
    try {
      src = stage ? herPicture(stage, HULLS[id].size, 120) : '';
    } catch (err) {
      console.warn(`A mothership could not be drawn: ${errText(err)}`);
      src = '';
    }
    hullPictures.set(id, src);
  }
  return src;
}
```

  - `station()`: `const said = session.docked();` and `note = [said, note, …]`; the bay host's `bill:` becomes `flight: () => flightLine(session.office, session.flightDue()),`; `bay.enter('ship', note, false)`.
  - `quickList`: the host's `bill:` becomes `flight: () => flightLine(session.office, session.flightDue())`; `if (what === 'office') { const resume = walkOn; return openOffice(() => (resume ? resume() : quickList('all'))); }`; `s.onOffice = () => quickList('office');` in place of `s.onBill`.
  - `fly()` and `openBill` become:

```ts
/** The keys fly her. From the dock only once the flight is paid: else the flight office's screen (flight office design). */
async function fly(): Promise<void> {
  if (space && session.mothership.mode === 'dock' && !session.undock()) return openOffice(() => (bay ? bay.enter('ship') : quickList('all')));
  await flyOff();
}

/** The flight office over the station; `back`: where Back goes. Go undocks, once the flight is paid. */
function openOffice(back: () => void): void {
  // The end is checked at the office too.
  if (session.stranded()) return;
  behind();
  menu.hidden = false;
  const s = new OfficeScreen(menu, {
    desk: () => session.buyer(), her: () => ({ fuel: session.mothership.fuel, tank: session.mothership.frame.tank }), worth: () => session.flightWorth(),
    pay: (sell) => session.payFlight(sell), fuel: (t) => session.officeFuel(t), buyFuel: (t) => session.buyFuel(t), tanks: (n) => session.officeTanks(n), buyTanks: (n) => session.buyTanks(n),
    changed: () => session.bought(), ship: pictureOfKind, hull: pictureOfHull,
  });
  walkOn = s.onBack = () => {
    walkOn = null;
    menu.hidden = true;
    menu.classList.remove('clear');
    // In the bay her picture goes again, as it does on docking: left up, it would cover the bay.
    if (bay) {
      space?.hide();
      session.scene.covered = true;
    }
    back();
  };
  s.onGo = () => {
    if (!session.undock()) return s.draw();
    walkOn = null;
    bay?.close();
    void flyOff();
  };
}
```

  (If `session.stranded()` ends the journey, the session's own end screen shows; nothing more to do here.)

- [ ] **Step 9: Delete the old pieces and their tests:**
```
git rm src/game/lender.ts src/game/billScreen.ts tests/game/lender.test.ts tests/game/billScreen.test.ts tests/game/leaseBalance.test.ts
```
and in `src/style.css` delete the `#menu .panel.bill`, `.bill-lines …` and `#menu .bill .her-does` rules (keep `.bill-ask`, `.bill-asks`, `.bill-top` and `.bill-row`: the office's screen and the station screen use them).

- [ ] **Step 10: The other tests.**
  - `tests/game/shop.test.ts`: the import loses `buyOutOffer, handBackOffer, hullOffer, leaseOffer, rentOffer, termsOf`; the `buyer(cr)` helper (line 23) gives `office: Office.owner('standard', false)` in place of `lender: Lender.start(1)`. Delete the describe "rent, lease to own or buy (leasing design)" (lines 201–507) and put in its place:

```ts
describe('rented craft at the shop (flight office design)', () => {
  it('fits no parts on a rented shuttle, and a rented wreck goes back rather than being brought back', () => {
    const b = buyer(1e6);
    b.office.rentIn(b.fleet.flying.n);
    expect(partOffer(b, b.fleet.flying.n, 'engine').why).toBe('Not on a rented ship');
    b.fleet.wreck();
    expect(rebuildOffer(b, b.fleet.flying.n).why).toBe('It goes back to the flight office at the dock');
  });

  it('fits no steps on a rented mothership; on yours, on any hull', () => {
    const b = buyer(1e6);
    expect(herOffer(b, 'hold').why).toBeNull();
    b.office.own = null;
    expect(herOffer(b, 'hold').why).toBe('Not on a rented mothership');
    b.office.own = b.hull = 'carrier';
    expect(herOffer(b, 'hold').why).toBeNull();
  });
});
```

  - `tests/game/contracts.test.ts`: `buyerOf` gives `office: Office.owner(j.hull, false)` (import `Office`); in the test "pays money for a part when the shuttle that flies is rented", the two `b.lender…` lines become `b.office.rentIn(b.fleet.flying.n);`.
  - `tests/game/tales.test.ts` line 199: `office: Office.owner(j.hull, false)` in place of `lender: j.lender`.
  - `tests/game/journey.test.ts`: the describe "the lender in the journey" (lines 247–268) becomes:

```ts
describe('the flight office in the journey', () => {
  it('a new journey rents the start, its first flight paid; the book comes back as saved', () => {
    const j = newJourney(0.3);
    expect([j.office.own, j.office.rented, j.office.pack, j.office.paid]).toEqual([null, [j.fleet.flying.n], 'start', true]);
    j.office.owed.push({ kind: 'damage', text: 'Basic lander: a bent leg', cr: 100 });
    const back = decodeJourney(encodeJourney(j));
    expect(back.office).toEqual(j.office);
  });

  it('a journey of the leasing build converts, and one from before owns its ships', () => {
    const j = newJourney(0.3), raw = JSON.parse(new TextDecoder().decode(encodeJourney(j)));
    delete raw.office;
    raw.lender = { contracts: [{ id: 1, how: 'leaseToOwn', left: 3, of: 6, parts: [{ craft: { kind: 'her' }, name: 'The mothership', fee: 392 }] }], debt: 500, misses: 1, bill: null, away: false, near: false, signed: true, seizeNext: false, charges: [], landerKg: 0, herPaid: 1176, herOwed: 0, next: 2 };
    const lease = decodeJourney(new TextEncoder().encode(JSON.stringify(raw)));
    expect([lease.office.own, lease.office.herPaid, lease.office.rented]).toEqual(['standard', 1176, []]);
    delete raw.lender;
    const old = decodeJourney(new TextEncoder().encode(JSON.stringify(raw)));
    expect([old.office.own, old.office.rented]).toEqual(['standard', []]);
  });

  it('refuses a rented shuttle that is not in the fleet', () => {
    const j = newJourney(0.3);
    j.office.rentIn(99);
    expect(() => decodeJourney(encodeJourney(j))).toThrow('Journey is corrupt: office');
  });
});
```

  The joinGames test at lines 215–219 asserts `j.office.own` is `'standard'` and `j.office.paid` is true in place of the lender's state.
  - `tests/game/saving.test.ts`: the test "keeps one copy of a journey from before leasing" (lines 67–78) becomes "keeps one copy of a journey from before the flight office": the saved journey is written without `office`, and the copy asked for is `'before-office'`.
  - `tests/game/shuttleCard.test.ts`: "says a rented wreck goes back to the flight office at the dock", expecting `'Goes back to the flight office at the dock'`.
  - Any station screen test of `data-bill`: it reads `[data-flight]` and `[data-office-open]`, with `flight: () => ({ text: 'Flight paid', paid: true })` in its host.

- [ ] **Step 11: Nothing of the lender is left:** `grep -rn "lender\|Lender\|billLine\|BillScreen\|billFirst\|termsOf\|leaseOffer\|rentOffer\|handBackOffer\|buyOutOffer\|hullOffer\|LENDER_TOOK\|beforeLease\|T\.lease" src tests` prints only `lenderDesk` lines (`src/game/lenderDesk.ts`, its test, its import and use in `bay.ts`, `LENDER_AT` and the `'lender'` thing in `bayPlan.ts`), the `lease` field of `src/data/ships.ts` and the `lease` block of `src/data/tuning.ts` (tasks 8 and 10 take those), and `Office.fromLender` with its tests.

- [ ] **Step 12: Run** `npx vitest run --cache=false tests/game/office.test.ts tests/game/counter.test.ts tests/game/officeScreen.test.ts tests/game/trips.test.ts tests/game/shop.test.ts tests/game/contracts.test.ts tests/game/tales.test.ts tests/game/journey.test.ts tests/game/saving.test.ts tests/game/shuttleCard.test.ts tests/game/bay.test.ts tests/game/fleet.test.ts` and `npx tsc --noEmit`.

- [ ] **Step 13: Commit:**
```
git add src/game/trips.ts src/game/session.ts src/game/shop.ts src/game/journey.ts src/game/joinGames.ts src/game/saving.ts src/game/contracts.ts src/game/mothership.ts src/game/bay.ts src/main.ts src/style.css tests/game/trips.test.ts tests/game/shop.test.ts tests/game/contracts.test.ts tests/game/tales.test.ts tests/game/journey.test.ts tests/game/saving.test.ts tests/game/shuttleCard.test.ts
git commit -m "feat(office): the flight office in place of the lender: no undocking unpaid, rent per trip, the end when no flight can be paid for"
```
(The `git rm` of step 9 is already staged; add any station screen test changed in step 10 by name.)

## Part 4: The office in the bay

### Task 8: The counter, the clerk and the door to the ship

**Files:**
- Create `src/game/officeCounter.ts` (from `src/game/lenderDesk.ts`, which is deleted with its test).
- Create `tests/game/officeCounter.test.ts`.
- Modify `src/game/bayPlan.ts`, `src/game/bay.ts`, `src/data/people.ts`, `src/game/talkHost.ts`.
- Modify `tests/game/bay.test.ts`, `tests/game/hands.test.ts`.

**Consumes:** task 7's `BayHost.flight()`, `ListKind 'office'`.

**Produces:**
```ts
// bayPlan.ts
Thing: { kind: 'office' } | { kind: 'gate' }    // in place of { kind: 'lender' }
export const OFFICE_AT: { x: 16; z: 12.5 };      // in place of LENDER_AT
export const GATE_AT: { x: 18.8; z: 12.5 };
// officeCounter.ts
export function boardPicture(text: string, paid: boolean): HTMLCanvasElement | null;
export function officeCounter(): { root: THREE.Group; show(text: string, paid: boolean): void; dispose(): void };
// people.ts
export const CLERK: Named;                        // 'Ada Kerr', 'Flight office', at 'office-counter' all day
```

The counter stands where the lender's desk stood, the clerk behind it facing the hall's door, and the door to the ship 2.8 m along from it: a lit frame with a closed door, "TO YOUR SHIP" over it. E at the clerk, the counter or the door: the counter and the clerk open the office's screen, the door goes aboard as the steps up to your ship do (both go through `fly()`, so while the flight is unpaid both open the office's screen).

- [ ] **Step 1: Write the failing tests.** `tests/game/officeCounter.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { boardPicture, officeCounter } from '../../src/game/officeCounter';

const facing = (o: THREE.Object3D) => new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));

describe('the flight office’s counter', () => {
  it('is a counter with a board facing the hall, and the same words on its back, fixed to it', () => {
    const c = officeCounter(), screen = c.root.getObjectByName('screen')!, back = c.root.getObjectByName('screen-back') as THREE.Mesh;
    c.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c.root.getObjectByName('counter')!);
    expect(box.max.y).toBeGreaterThan(0.9);
    expect(box.max.y).toBeLessThan(1.3);
    expect(facing(screen).z).toBeGreaterThan(0.9);
    expect(facing(back).z).toBeLessThan(-0.9);
    expect(back.material).toBe((screen as THREE.Mesh).material);
    const q = screen.quaternion.clone();
    c.show('Pay for the flight at the office', false);
    expect(screen.quaternion.equals(q)).toBe(true);
    c.dispose();
  });

  it('has the door to the ship beside it, as tall as a door, with its sign facing the hall', () => {
    const c = officeCounter(), gate = c.root.getObjectByName('gate')!, sign = c.root.getObjectByName('gate-sign')!;
    c.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gate);
    expect(box.max.y).toBeGreaterThan(2.2);
    expect(gate.getWorldPosition(new THREE.Vector3()).x).toBeCloseTo(2.8, 5);
    expect(facing(sign).z).toBeGreaterThan(0.9);
    c.dispose();
  });

  it('draws nothing without a page', () => {
    expect(boardPicture('Flight paid', true)).toBeNull();
  });
});
```

In `tests/game/bay.test.ts`: import `GATE_AT, OFFICE_AT` in place of `LENDER_AT`; the test "has the lender’s desk by the door…" becomes

```ts
  it('has the flight office’s counter by the door, the door to the ship beside it, both clear of the ships', () => {
    const plan = planBay(fleetOfAll().list);
    for (const [kind, at] of [['office', OFFICE_AT], ['gate', GATE_AT]] as const) {
      const ts = plan.targets.filter((t) => t.thing.kind === kind);
      expect(ts, kind).toHaveLength(1);
      const [t] = ts, mid = (i: number) => (t.lo[i] + t.hi[i]) / 2;
      expect(Math.hypot(mid(0) - at.x, mid(2) - at.z)).toBeLessThan(0.5);
      expect(Math.hypot(mid(0) - DOOR.x, mid(2) - DOOR.z)).toBeLessThan(20);
      for (const p of plan.posts) expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeGreaterThan(p.r + 1.2);
    }
    expect(Math.hypot(GATE_AT.x - OFFICE_AT.x, GATE_AT.z - OFFICE_AT.z)).toBeLessThan(3.5);
  });
```

and in the next test's list of kinds `'lender'` becomes `'office', 'gate'`.

In `tests/game/hands.test.ts`, add to the describe "at the station" (its `gameOf()` makes the world):

```ts
  it('the flight office’s clerk is always at the counter', () => {
    const g = gameOf();
    expect(guestsNow(g).list.find((x) => x.who.id === CLERK.id)?.day).toEqual([[0, 'office-counter']]);
    expect(SPOTS.find((s) => s.id === 'office-counter')).toMatchObject({ zone: 'bay', u: 16, v: 5.8, own: 'clerk' });
  });
```

(importing `CLERK, SPOTS` from `../../src/data/people`).

- [ ] **Step 2: Run them and see them fail:** `npx vitest run --cache=false tests/game/officeCounter.test.ts tests/game/bay.test.ts tests/game/hands.test.ts`.

- [ ] **Step 3: Write `src/game/officeCounter.ts`** (`git mv src/game/lenderDesk.ts src/game/officeCounter.ts`, then change it to this; `wrap` stays as it was):

```ts
import * as THREE from 'three';

const W = 560, H = 320;

/** The words of `text` on as few lines as keep each no wider than `max`. */
function wrap(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.length - 1, joined = last < 0 ? word : `${lines[last]} ${word}`;
    if (last >= 0 && g.measureText(joined).width <= max) lines[last] = joined;
    else lines.push(word);
  }
  return lines;
}

/** A sign of `w`×`h` px: `title` over `text`, the border green when `ok` and amber when not. Null without a page to draw on. */
function signPicture(title: string, text: string, ok: boolean, w = W, h = H): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w;
  c.height = h;
  if (!g) return null;
  g.fillStyle = '#141a26';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = ok ? '#4fd27a' : '#ffb36b';
  g.lineWidth = 8;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd27a';
  g.font = "700 52px 'Work Sans', system-ui, sans-serif";
  g.fillText(title, w / 2, text ? 58 : h / 2, w - 40);
  if (!text) return c;
  g.fillStyle = '#e6edf3';
  let size = 40, lines: string[];
  do {
    g.font = `600 ${size}px 'Work Sans', system-ui, sans-serif`;
    lines = wrap(g, text, w - 48);
  } while (lines.length * size * 1.25 > h - 130 && (size -= 4) >= 20);
  lines.forEach((l, i) => g.fillText(l, w / 2, 205 + (i - (lines.length - 1) / 2) * size * 1.25, w - 48));
  return c;
}
/** What the counter's board shows: whose it is, and whether the flight is paid. */
export const boardPicture = (text: string, paid: boolean): HTMLCanvasElement | null => signPicture('FLIGHT OFFICE', text, paid);

/**
 * The flight office (flight office design): a counter with a board on a post, facing +z where you come in, the same
 * words on the board's back towards the ships; and 2.8 m along +x the door to the ship, a lit frame with a closed door
 * and its sign. The clerk is one of the crowd, standing behind the counter. Signs stand as they were built.
 */
export function officeCounter(): { root: THREE.Group; show(text: string, paid: boolean): void; dispose(): void } {
  const root = new THREE.Group(), made: { dispose(): void }[] = [];
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root): THREE.Mesh => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    made.push(geometry, material);
    return m;
  };
  const paint = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const texture = (c: HTMLCanvasElement | null) => {
    const t = c && new THREE.CanvasTexture(c);
    if (t) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      made.push(t);
    }
    return t;
  };
  // The counter: a top you lean on, and its front panel.
  put(new THREE.BoxGeometry(2.6, 1.05, 0.9), paint(0x5a6470), 0, 0.525, 0).name = 'counter';
  put(new THREE.BoxGeometry(2.7, 0.06, 1.0), paint(0xc3c8cf), 0, 1.08, 0);
  // The board on its post, over the counter's back edge.
  put(new THREE.BoxGeometry(0.12, 0.9, 0.08), paint(0x3a414c), 0, 1.5, -0.4);
  put(new THREE.BoxGeometry(1.5, 0.9, 0.08), paint(0x3a414c), 0, 2.3, -0.4).name = 'board';
  const map = texture(boardPicture('', false));
  const face = new THREE.MeshBasicMaterial(map ? { map, toneMapped: false } : { color: 0x141a26 });
  put(new THREE.PlaneGeometry(1.4, 0.8), face, 0, 2.3, -0.356).name = 'screen';
  const back = put(new THREE.PlaneGeometry(1.4, 0.8), face, 0, 2.3, -0.444);
  back.name = 'screen-back';
  back.rotation.y = Math.PI;
  // The door to the ship: a frame with a lit edge and a closed door, its sign over it.
  const gate = new THREE.Group();
  gate.name = 'gate';
  gate.position.set(2.8, 0, 0);
  root.add(gate);
  const frame = paint(0x474e5a), lit = new THREE.MeshBasicMaterial({ color: 0x4fd27a });
  made.push(frame, lit);
  for (const x of [-0.75, 0.75]) put(new THREE.BoxGeometry(0.14, 2.5, 0.3), frame, x, 1.25, 0, gate);
  put(new THREE.BoxGeometry(1.64, 0.14, 0.3), frame, 0, 2.43, 0, gate);
  put(new THREE.BoxGeometry(1.36, 2.36, 0.08), paint(0xa8b0ba), 0, 1.18, 0, gate);
  put(new THREE.BoxGeometry(1.36, 0.04, 0.1), lit, 0, 0.02, 0.05, gate);
  const signMap = texture(signPicture('TO YOUR SHIP', '', true, 560, 140));
  const sign = put(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial(signMap ? { map: signMap, toneMapped: false } : { color: 0x141a26 }), 0, 2.75, 0.02, gate);
  sign.name = 'gate-sign';
  let shown = '';
  return {
    root,
    show(text, paid) {
      const key = `${paid}${text}`;
      if (!map || key === shown) return;
      const picture = boardPicture(text, paid);
      if (!picture) return;
      shown = key;
      map.image = picture;
      map.needsUpdate = true;
    },
    dispose() {
      for (const d of made) d.dispose();
    },
  };
}
```

Then `git rm tests/game/lenderDesk.test.ts`.

- [ ] **Step 4: The plan of the bay** (`src/game/bayPlan.ts`): in `Thing`, `/** The flight office's counter, and its clerk's place (flight office design). */ | { kind: 'office' }` and `/** The door to the ship, beside the counter. */ | { kind: 'gate' }` in place of `'lender'`. Replace `LENDER_AT` and its two lines in `planBay`:

```ts
/** The flight office's counter, by the hall's door: you pass it on the way to your ship (flight office design). */
export const OFFICE_AT = { x: 16, z: 12.5 } as const;
/** The door to the ship, beside the counter. */
export const GATE_AT = { x: OFFICE_AT.x + 2.8, z: OFFICE_AT.z } as const;
```

```ts
  targets.push({ thing: { kind: 'office' }, ...box(OFFICE_AT.x, 1.1, OFFICE_AT.z, 1.3, 1.1, 0.5), reach: 6 });
  rects.push({ x0: OFFICE_AT.x - 1.35, x1: OFFICE_AT.x + 1.35, z0: OFFICE_AT.z - 0.5, z1: OFFICE_AT.z + 0.5 });
  targets.push({ thing: { kind: 'gate' }, ...box(GATE_AT.x, 1.25, GATE_AT.z, 0.8, 1.25, 0.2), reach: 6 });
  rects.push({ x0: GATE_AT.x - 0.85, x1: GATE_AT.x + 0.85, z0: GATE_AT.z - 0.2, z1: GATE_AT.z + 0.2 });
```

- [ ] **Step 5: The clerk** in `src/data/people.ts`: the spot, beside the bay's others,

```ts
  // Behind the flight office's counter, facing the hall's door (flight office design).
  { id: 'office-counter', zone: 'bay', u: 16, v: 5.8, to: [16, 0], doing: 'lean', own: 'clerk' },
```

and after `DEALER`:

```ts
/** Behind the flight office's counter, all day and all night: flights go at any hour. */
export const CLERK: Named = {
  id: 'clerk', name: 'Ada Kerr', role: 'Flight office', hello: 'Where to? Choose what flies, and we will have her ready.', home: 'homes1', day: [[0, 'office-counter']],
  looks: { body: 'woman', cloth: 0x2a5a8a, trim: 0xd8d8d8, skin: S.brown, hair: H.black, style: 'bun', tall: 0.97, age: 0.35, parts: { head: 'w:Suit:Head', top: 'w:Suit:Body', legs: 'w:Suit:Legs', feet: 'w:Suit:Feet' } },
};
```

In `src/game/talkHost.ts` `guestsNow`, the list ends `…PUPILS.map((who) => ({ who, day: who.day })), { who: CLERK, day: CLERK.day },` (import `CLERK`).

- [ ] **Step 6: The bay** (`src/game/bay.ts`):
  - `import { officeCounter } from './officeCounter';` in place of `lenderDesk`; `GATE_AT, OFFICE_AT` in place of `LENDER_AT` from `./bayPlan`; `CLERK` from `../data/people`.
  - The field: `/** The flight office's counter and the door to the ship. */ private readonly counter = officeCounter();`; it is placed with `this.counter.root.position.set(OFFICE_AT.x, 0, OFFICE_AT.z); this.scene.add(this.counter.root);` and `showFlight` calls `this.counter.show(line.text, line.paid)`. Wherever the bay disposes what it built, add `this.counter.dispose();`.
  - `PLAIN`: `'office', 'gate'` in place of `'lender'`.
  - `use()`: `case 'office': return this.list('office');`, `case 'gate':` beside `case 'aboard':` (both `this.close(); return this.onAway();`), and the person case:

```ts
      case 'person': {
        const p = this.crowd.people[t.id];
        // The clerk is the office: E at her opens its screen.
        return p.who?.id === CLERK.id ? this.list('office') : this.greet(p);
      }
```

  - `plateOf`: the `'lender'` case becomes

```ts
      case 'office': return `<b>The flight office</b><p>${esc(this.host.flight().text)}</p><u>E: choose and pay for the flight</u>`;
      case 'gate': return `<b>To your ship</b><p>${esc(this.host.flight().text)}</p><u>E: go aboard and undock</u>`;
```

  and in the person case, for the clerk, `<u>E: the flight office</u>` in place of `<u>E: talk</u>`.

- [ ] **Step 7: Nothing of the lender's desk is left:** `grep -rn "lender\|LENDER" src tests` prints only the `lease` fields and block of task 10 and `Office.fromLender` with its tests.

- [ ] **Step 8: Run** `npx vitest run --cache=false tests/game/officeCounter.test.ts tests/game/bay.test.ts tests/game/hands.test.ts tests/game/crowd.test.ts tests/game/stationLife.test.ts tests/data/people.test.ts tests/people/crowdPeople.test.ts` and `npx tsc --noEmit`.

- [ ] **Step 9: Commit:**
```
git add src/game/officeCounter.ts src/game/bayPlan.ts src/game/bay.ts src/data/people.ts src/game/talkHost.ts tests/game/officeCounter.test.ts tests/game/bay.test.ts tests/game/hands.test.ts
git commit -m "feat(office): the counter and its clerk in the bay, the door to the ship beside them"
```
(The `git mv` and `git rm` are already staged.)

### Task 9: A wreck far from home: the office rents the next lander

**Files:**
- Modify `src/game/session.ts` (`nextShuttle`, `NO_SHUTTLE`).
- Modify `src/game/fleet.ts`: delete `cheapest` and `replace`.
- Modify `tests/game/fleet.test.ts` (delete the five tests of lines 40–90 on them), `tests/game/trips.test.ts`.

**Consumes:** task 3's `rescue`, `cheapestLander`; `raise`.

**Produces:** `nextShuttle()` flies another whole lander of yours or rented, else rents the cheapest lander for the rest of the trip, its rent paid at once from money and then from ore at the station and in her stores; null (the end, `NO_SHUTTLE`) when that cannot be paid.

- [ ] **Step 1: Write the failing tests** in `tests/game/trips.test.ts`, in the describe "the shuttle’s fuel on a planet", using the same set-up as its test "loses the fuel of a wrecked shuttle…":

```ts
  /** What a crash on a planet touches, with `money`. */
  const crashing = (money: number) => {
    const { s } = session();
    Object.assign(s, {
      flying: { flight: { x: 0, y: 0, z: 0, yaw: 0 }, callNext: () => {} }, flyGround: () => 0, lander: { hold: new Cargo(Infinity), locker: new Cargo(Infinity) },
      groundWork: { thrownOut: () => {} }, base: { setWrecks: () => {}, setLander: () => {}, setPort: () => {} }, crew: { left: 2 },
      showAboard: () => {}, followShape: () => {}, end: vi.fn(),
    });
    s.market.money = money;
    return s;
  };

  it('with no other lander, the office rents the cheapest for the rest of the trip, its rent paid now', () => {
    const s = crashing(1000), rent = SHIPS[cheapestLander()].rent;
    (s as unknown as { crash(deadly: boolean): void }).crash(false);
    expect(s.end).not.toHaveBeenCalled();
    const now = s.fleet.flying;
    expect([now.id, now.wrecked, s.office.isRented(now.n), s.market.money]).toEqual([cheapestLander(), false, true, 1000 - rent]);
  });

  it('flies another lander that is there, for nothing', () => {
    const s = crashing(0);
    s.fleet.buy('scout', 9, Object.assign(new Market(0), { money: 1e6 }));
    (s as unknown as { crash(deadly: boolean): void }).crash(false);
    expect([s.fleet.flying.id, s.fleet.list.length]).toEqual(['scout', 2]);
    expect(s.end).not.toHaveBeenCalled();
  });

  it('with no money and nothing to sell for the rent, the journey ends', () => {
    const s = crashing(0);
    (s as unknown as { crash(deadly: boolean): void }).crash(false);
    expect(s.end).toHaveBeenCalledWith('No lander is left, and there is not the money to rent one.');
  });
```

(import `cheapestLander` from `office`.)

- [ ] **Step 2: Run and see the first and last fail:** `npx vitest run --cache=false tests/game/trips.test.ts`.

- [ ] **Step 3: Rewrite `nextShuttle`** in `src/game/session.ts` (import `cheapestLander, rescue` from `./office`):

```ts
  /**
   * The ship is lost: the next one is another that is whole, yours or rented, or the flight office rents the cheapest
   * lander for the rest of the trip, paid now with money and then with ore to sell (flight office design). Returns what
   * to say, or null when there is no other and no paying for one.
   */
  private nextShuttle(): string | null {
    const f = this.fleet, m = this.market;
    f.wreck();
    const other = f.whole[0];
    if (other) {
      f.active = other.n;
      this.refit(true);
      return `${this.office.isRented(other.n) ? 'The rented' : 'Your'} ${SHIPS[other.id].name}`;
    }
    const rent = SHIPS[cheapestLander()].rent, sold = raise(rent, [this.station, this.stores], m, this.mothership.time);
    if (sold === null || !m.pay(rent)) return null;
    if (sold) this.sold(sold);
    if (!rescue(this.office, f)) return null;
    this.refit(true);
    return `${SHIPS[cheapestLander()].name}, rented from the flight office for ${credits(rent)}${sold ? `, ${credits(sold)} of it from ore sold` : ''}`;
  }
```

and `const NO_SHUTTLE = 'No lander is left, and there is not the money to rent one.';`.

- [ ] **Step 4: Delete `Fleet.cheapest` and `Fleet.replace`** from `src/game/fleet.ts`, and their five tests from `tests/game/fleet.test.ts` ("a lost one is followed by another of yours for nothing", "with none whole the cheapest way back is paid for…", "a new basic one when that is cheaper…", "never brings a rented wreck back…", "buys a new one rather than bring back a rented wreck…"). `grep -rn "\.cheapest(\|\.replace(1" src tests` prints nothing of the fleet's.

- [ ] **Step 5: Run** `npx vitest run --cache=false tests/game/trips.test.ts tests/game/fleet.test.ts tests/game/office.test.ts` and `npx tsc --noEmit`.

- [ ] **Step 6: Commit:**
```
git add src/game/session.ts src/game/fleet.ts tests/game/fleet.test.ts tests/game/trips.test.ts
git commit -m "feat(office): a wreck with no other lander: the office rents the cheapest for the rest of the trip"
```

## Part 5: Prices

### Task 10: Prices from earnings, and the balance test

**Files:**
- Modify `src/data/ships.ts`: rents and prices; `lease` goes from `ShipSpec` and `HullSpec`.
- Modify `src/data/prices.ts`: her steps as before leasing.
- Modify `src/data/tuning.ts`: the `lease` block goes; `play` moves into `office`.
- Create `tests/game/officeBalance.test.ts`.

**Consumes:** `T.office`, `trip` from `tests/space/pilot`, `makeBodies`, `bodyOf`, `Market.quote`.

**Produces:** the prices:

| Craft | Price (cr) | Rent a trip (cr) |
|---|---|---|
| Basic lander | 2,000 | 70 |
| Scout | 3,300 | 120 |
| Crew ship | 5,300 | 190 |
| Hauler | 8,000 | 280 |
| Mothership | 40,000 | 290 |
| Freighter | 90,000 | 650 |
| Carrier | 140,000 | 1,020 |

Landers rent at 3.5% of their price and motherships at 0.725%, each to the ten. Packages, a tenth under their parts: the start 324, mothership and hauler 513, freighter and two haulers 1,089, carrier, crew ship and two haulers 1,593. Her steps: hold 2,500 / 6,000 / 12,000; tank 2,000 / 5,000 / 10,000; engine 2,000 / 5,000 / 10,000; bay 1,000 / 2,500 / 5,000; autopilot 12,000.

With the trip the leasing build measured (52.4 min, 1,067 cr, 369 t of fuel, 1.8 lander tanks): fuel and tanks 200 cr, the start 324 cr, left 543 cr, at least half of 1,067 (533.5). A basic lander bought outright is 3.7 such trips; the mothership 74 (about 65 hours).

- [ ] **Step 1: Write the failing test** `tests/game/officeBalance.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { HER_PART_IDS, HER_PARTS } from '../../src/data/prices';
import { RESOURCES } from '../../src/data/resources';
import { HULL_IDS, HULLS, SHIP_IDS, SHIPS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Market } from '../../src/game/market';
import { packRent } from '../../src/game/office';
import { STORE_ORES } from '../../src/game/oreNames';
import { bodyOf, makeBodies } from '../../src/space/system';
import { trip } from '../space/pilot';

const O = T.office, P = O.play, B = makeBodies(), S = bodyOf(B, 'station')!;
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const loadKg = (holdKg: number) => P.loads * holdKg;
const WORLDS = ['moon-1001', 'asteroid-1003', 'ice-1005'];

/** Her round trips to the near worlds, out empty and home with the loads: minutes and t of fuel of each. */
function rounds(): { min: number; fuel: number }[] {
  const out: { min: number; fuel: number }[] = [];
  for (const id of WORLDS) for (let i = 0; i < 4; i++) {
    const w = bodyOf(B, id)!, go = trip(B, S, w, 0, i * 2300, T.voyage.cruise[0]);
    const home = trip(B, w, S, loadKg(SHIPS.basic.holdKg) / 1000, i * 2300 + 1500, T.voyage.cruise[0], T.voyage.fuel - go.burnt);
    expect([go.why, home.why]).toEqual(['there', 'there']);
    out.push({ min: go.min + home.min, fuel: go.burnt + home.burnt });
  }
  return out;
}

/** cr `kg` of ore in the play's mix brings, sold at once: for each tier the median over its ores (no exotic one), the median over the months. */
function worth(kg: number): number {
  const tiers = [0, 1, 2].map((t) => STORE_ORES.flatMap((id, i) => (RESOURCES[id]?.tier === t && !RESOURCES[id].exotic ? [i + 1] : []))), out: number[] = [];
  for (let month = 0; month < 1; month += 0.05) {
    const m = Market.begin(month);
    out.push(tiers.reduce((sum, slots, t) => sum + median(slots.map((slot) => m.quote({ kind: 'ore', slot }, Math.round((kg * P.mix[t]) / 1000) * 1000, 0, STORE_ORES))), 0));
  }
  return median(out);
}

describe('the flight office’s prices against earnings per trip (flight office design, "Prices")', () => {
  const r = rounds(), f = { min: median(r.map((x) => x.min)), fuel: median(r.map((x) => x.fuel)) }, tripMin = f.min + P.loads * P.loadMinutes + P.stationMinutes;
  const earn = worth(loadKg(SHIPS.basic.holdKg)), costs = f.fuel * O.fuel + P.loads * P.tanksPerLoad * O.tank, left = earn - costs - packRent('start');
  console.log(`a trip: ${tripMin.toFixed(1)} min, ${f.fuel.toFixed(0)} t of fuel (shortest ${Math.min(...r.map((x) => x.fuel)).toFixed(0)} t); brings ${earn.toFixed(0)} cr, fuel and tanks ${costs.toFixed(0)} cr, the start ${packRent('start')} cr, left ${left.toFixed(0)} cr`);

  it('the start, her fuel and the tanks leave at least half of what a basic trip brings', () => {
    expect(left).toBeGreaterThanOrEqual(P.keep * earn);
  });
  it('a basic lander bought outright takes a handful of trips', () => {
    const trips = SHIPS.basic.price / left;
    expect(trips).toBeGreaterThan(3);
    expect(trips).toBeLessThan(8);
  });
  it('the mothership is a long effort: forty trips and more', () => {
    expect(HULLS.standard.price).toBe(40_000);
    expect(HULLS.standard.price / left).toBeGreaterThan(40);
    expect([HULLS.freighter.price, HULLS.carrier.price]).toEqual([90_000, 140_000]);
  });
  it('the landers keep their prices', () => {
    expect(SHIP_IDS.map((id) => SHIPS[id].price)).toEqual([2000, 3300, 5300, 8000]);
  });
  it('every rent scales with its craft’s price: the landers at one share, the motherships at another', () => {
    for (const id of SHIP_IDS) expect(SHIPS[id].rent, id).toBe(Math.round((SHIPS[id].price * 0.035) / 10) * 10);
    for (const id of HULL_IDS) expect(HULLS[id].rent, id).toBe(Math.round((HULLS[id].price * 0.00725) / 10) * 10);
  });
  it('her steps are as before leasing, rise within each kind, and no kind costs more than a mothership', () => {
    expect(Object.fromEntries(HER_PART_IDS.map((id) => [id, HER_PARTS[id].cost]))).toEqual({
      hold: [2500, 6000, 12000], tank: [2000, 5000, 10000], engine: [2000, 5000, 10000], bay: [1000, 2500, 5000], autopilot: [12000],
    });
    for (const id of HER_PART_IDS) {
      const c = HER_PARTS[id].cost;
      for (let i = 1; i < c.length; i++) expect(c[i], id).toBeGreaterThan(c[i - 1]);
      expect(c.reduce((s, x) => s + x, 0), id).toBeLessThanOrEqual(Math.min(...HULL_IDS.map((h) => HULLS[h].price)));
    }
  });
  it('a hauler rented beside the start pays for itself on half a haul', () => {
    expect(SHIPS.hauler.rent).toBeLessThan(worth(loadKg(SHIPS.hauler.holdKg / 2)) - earn);
  });
  it('the cheapest flight reckons with no more fuel than the shortest round trip takes', () => {
    expect(O.leastFuel).toBeLessThanOrEqual(Math.min(...r.map((x) => x.fuel)));
  });
});
```

- [ ] **Step 2: Run and see it fail:** `npx vitest run --cache=false tests/game/officeBalance.test.ts`.

- [ ] **Step 3: The prices.**
  - `src/data/ships.ts`: delete `lease` and its comment from `ShipSpec` and `HullSpec` (the rent's comment becomes `/** cr a trip rented from the flight office. */`) and every `lease: […]` in `SHIPS` and `HULLS`. Rents: basic 70, scout 120, crew 190, hauler 280. `HULLS`: standard `price: 40_000, rent: 290`, freighter `price: 90_000, rent: 650`, carrier `price: 140_000, rent: 1020`. The comment over `SHIPS` becomes:

```ts
/**
 * Prices (balance, 2026-12-26; tests/game/officeBalance.test.ts), from a trip that brings 1,067 cr: the basic lander is
 * about 4 trips' profit, the others keep their ratios to it (5/3, 8/3, 4). Rents are a trip's, at the flight office:
 * every lander at 3.5% of its price, to the ten, so that the start with her fuel and tanks leaves at least half a trip.
 */
```

  and the one over `HULLS`:

```ts
/** Prices (balance, 2026-12-26): the mothership is 20 basic landers, the freighter 2.25 and the carrier 3.5 of her. Each rents at 0.725% of her price, to the ten. */
```

  - `src/data/prices.ts`: `hold` cost `[2500, 6000, 12000]`, `tank` `[2000, 5000, 10000]`, `engine` `[2000, 5000, 10000]`, `bay` `[1000, 2500, 5000]`, `autopilot` `[12000]`.
  - `src/data/tuning.ts`: delete the `lease` block; in `office`, add after `leastFuel`:

```ts
    // What a trip of play is, for the balance test: three loads of 12 min with 0.6 lander tanks each, the ore in this
    // mix of tiers, 4 min at the station; the start must leave this share of what a basic trip brings.
    play: { loads: 3, loadMinutes: 12, tanksPerLoad: 0.6, mix: [0.7, 0.25, 0.05], stationMinutes: 4, keep: 0.5 },
```

- [ ] **Step 4: Run** `npx vitest run --cache=false tests/game/officeBalance.test.ts tests/game/office.test.ts tests/game/counter.test.ts tests/game/shop.test.ts tests/game/fleet.test.ts tests/game/contracts.test.ts` and `npx tsc --noEmit`. If the first test fails on numbers the build measures differently from the ledger, lower the motherships' share from 0.725% in steps of 0.025% (in the test and in `HULLS` together) until the start leaves half: the ruling is "at least half", the share is how it is met. Say which share was used in the report. If the last test fails, set `leastFuel` to the shortest round trip's fuel the test logs, rounded down to the ten.

- [ ] **Step 5: Nothing of the lease is left:** `grep -rn "lease\b\|T\.lease\|\.lease\[" src tests` prints nothing but words in comments that mean leasing's history (none should be left in `src/data`).

- [ ] **Step 6: Commit:**
```
git add src/data/ships.ts src/data/prices.ts src/data/tuning.ts tests/game/officeBalance.test.ts
git commit -m "feat(office): prices from earnings: rents per trip, the mothership at 40,000 and her steps as before leasing"
```

## Part 6: The controller's tasks

### Task 11 (controller): Real-GPU check

Do not start a server on 5173 and do not touch `c:\Projects\Game`. `vite.lease.config.ts` is in the worktree already (untracked, in `.git/info/exclude`): run `npx vite --config vite.lease.config.ts` in the background (port 5181, cacheDir `node_modules/.vite-lease`). Check in real Chrome (Playwright with `channel: 'chrome'` and `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`), with pointer lock blocked in the check page (`Element.prototype.requestPointerLock = () => Promise.resolve()` in an init script) so the user's cursor is never taken:

- A new journey: in the bay, the counter by the hall's door with Ada Kerr behind it facing you, the board reading "Flight paid", the door to the ship beside it with "TO YOUR SHIP" over it; the corner line "Flight paid"; no money line on the planet or in her cockpit.
- E at the door to the ship: she undocks at once (the first flight is paid for the journey). Fly a trip to the calm moon and back.
- Docked: the note says "Pay for the next flight at the flight office"; the board and the corner say "Pay for the flight at the office". The bay's door, "Undock and fly" in the station list and E at the steps up to the ship each open the office's screen; none undocks.
- The office's screen: every package, mothership and lander has a picture (the carrier drawn biggest); the start is chosen; her fuel and the tanks rows work; ask for less fuel; rent a scout beside it, give it back; take the freighter package, then the start again. Pay from money, then (after spending money down) sell cargo for the rest. Go aboard: she undocks.
- A hard landing in the rented basic lander: back at the dock, the office's lines have "Basic lander: a bent leg".
- The end: a journey with no money and nothing to sell, docked: "Out of money: no flight can be paid for".
- A save from the leasing build (made on `a93d8b4` or from a copy of one) reads: her lease to own is yours, rented craft are the next choice, nothing is owed.
- 0 page errors; frame time at the station as before (16.7 ms at vsync, bay work about 2.6 ms).

Put the screenshots in a local `reviews/2026-12-26-flight-office.html` (git-ignored; image-heavy reviews go there, not into an artifact), and stop the server.

### Task 12 (controller): The full suite and the README

- [ ] **Step 1:** `npx vitest run --cache=false` (the whole suite). Every failure is a task's to fix before going on. Record the count of files and tests in the ledger and reset the full-suite count to 0 of 10.
- [ ] **Step 2:** In `README.md`, replace the leasing section (the lender, the bill, lease to own) with the flight office: the clerk and the counter by the door to the ship; one screen for the craft (yours, rented for the trip one by one or as a package, or bought), her fuel, lander tanks and damage owed; no undocking until the flight is paid; rent per trip, the next screen starting with the last choice; the first flight paid for a new journey; the end when no flight can be paid for; the prices table of task 10.
- [ ] **Step 3:** `npx tsc --noEmit`, then commit:
```
git add README.md
git commit -m "docs: the flight office in place of the lender"
```

---

## Rulings this plan makes

1. Rented landers stay in the fleet after a trip, marked rented, as the next flight's choice; the flight is unpaid until paid again. Only wrecked rentals leave the fleet at the dock.
2. Once the flight is paid, the choice is locked until she is back (every counter choice and buying outright refuse with "The flight is paid: the choice is made until you are back"); her fuel and lander tanks can still be bought for cash.
3. Paying is all or nothing: money, then (asked) cargo sold for exactly the rest; never part of a flight.
4. A flight that costs nothing (all yours, her tank full, the usual tanks aboard, nothing owed) is paid by undocking itself, without the screen.
5. Packages are offered only while she is not yours and you own no lander of a kind in the package; a package is priced as one only while its hull is the one chosen and all its landers are rented; otherwise each craft is a line of its own.
6. Her fuel is asked in tenths of her tank; asked full, a bigger tank bought before paying is filled too.
7. Lander tanks with the flight top up to 3 aboard; more are bought for cash at the dock at any time (the screen offers it once the flight is paid).
8. Her steps can be bought only while the mothership she is is yours ("Not on a rented mothership"); bought steps stay yours on any hull.
9. Owned whole landers always fly with her; giving back is only for rented ones, and a rented lander cannot be given back while it is the only one that flies.
10. The cheapest flight is her (yours, or the cheapest hull's rent), a lander (a whole one of yours, or the cheapest lander's rent), the start package if cheaper than both rents, fuel to `leastFuel` (150 t) over what is in her tank, one lander tank unless one is aboard, and damage owed.
11. The end is checked when the office's screen opens, when paying fails with cargo sold, and on docking from a trip.
12. A wreck with no other whole lander: the office rents the cheapest lander for the rest of the trip, its rent paid at once from money and then ore at the station and in her stores; the journey ends only when that cannot be paid. Your own wreck stays to be brought back at the workshop. `Fleet.cheapest` and `Fleet.replace` go.
13. The clerk is a new guest, Ada Kerr ("Flight office"), at a new bay spot `office-counter` all day and all night; she is not added to `NAMED` (whose count is tested), and E at her opens the office instead of a talk.
14. The door to the ship is a free-standing gate 2.8 m along from the counter; the steps up to your ship stay as a second way aboard; both go through `fly()`.
15. E at a craft for sale or a mothership's plinth says "Rent or buy it at the flight office, by the door to the ship"; their plates show "Rent X a trip · buy Y". Keys 1 to 3 at craft go.
16. The corner line in the bay reads "Flight paid" (green) or "Pay for the flight at the office" (amber); the station list's row says the same and its button opens the office. Nothing on the planet or in her cockpit.
17. Rents: landers at 3.5% of their price and motherships at 0.725%, each to the ten; the hauler beside the start pays for itself on half a haul (the leasing build's "only on a big haul" no longer holds with rents this low).
18. Saves: a journey of the leasing build keeps her as yours unless she was rented, keeps `herPaid` and the lander fuel, and its rented shuttles become the next flight's (unpaid) choice; on a trip, that trip counts as paid. A journey from before leasing owns all, `herPaid` 0, with 3 lander tanks. One copy of any journey without the office is kept aside as `before-office` (in place of `before-lease`).
19. Pay is refused with no whole lander ("Choose a lander first"); Go needs a whole lander as well as a paid flight.
20. Damage owed counts in the cheapest flight, so a debt of damage can end a journey.
21. A new journey's first flight is paid by `Office.start`: the start package rented, paid, 3 lander tanks aboard; her tank as a new journey has it.
22. The office's screen reuses the bill screen's `.bill-ask` rows; the bill screen's own rules go.
23. Hull pictures for the office are the mothership model framed so that the carrier fills the picture and the smaller hulls stand smaller in it.
24. In task 6 only, a lease to own reads "Rented" on the bay's signs, until task 7 converts it.
25. With neither a mothership nor a lander of your own, the office's screen leads with the packages, the start (the cheapest) first and chosen for a new journey; the spec's "offers the cheapest package" is met by that order, not by choosing for you after the first flight.

## Spec coverage

| Spec says | Task |
|---|---|
| A clerk at a counter in the bay, beside the door to the ship; E at the clerk opens the screen | 8 |
| The lender's desk goes; the counter and clerk take its place; the bay door to the ship beside it | 8 |
| One screen: craft owned or rented, one by one or as a package, with pictures | 4, 5 |
| Her fuel (ask for less), lander tanks (up to 3, fewer; more for cash), damage owed | 1, 2, 5, 7 |
| Buying outright on the screen; plates and plinths stay as pictures with prices | 4, 5, 6, 7 |
| The bottom line; Pay takes money first, then sells cargo for the rest | 1, 5, 7 |
| No undocking until the flight is paid; bay door, "Undock and fly" and E aboard open the screen | 7, 8 |
| A flight needs her and a lander; with neither, the cheapest package is offered | 2 (`Office.start`), 4, 5 (packages first, the start first) |
| Rent per trip; rented craft go back on docking and the next screen starts with the same choice | 2, 7 |
| Every craft has a rent and a price; rented craft take no parts or steps | 7, 10 |
| Packages: the four, a tenth under their parts; one with a craft you own not offered | 1, 4 |
| A bigger mothership rented while yours stays | 4 |
| Buying at full price; no lease to own or buy-out; the trade-in half her price, capped at what was paid; steps stay yours | 4, 7 |
| A bent leg 5%, a wreck a third and it goes back, paid before the next flight | 2, 7 |
| A new journey owns nothing; its first flight is paid for it | 2, 7 |
| The end when the cheapest flight cannot be paid even after selling; checked at the office and on docking | 3, 7 |
| A wreck with no other lander and no money for a rent ends the journey | 9 |
| The mothership 40,000 and her steps as before; freighter 90,000, carrier 140,000; landers as now | 10 |
| Rents from measured earnings; the start leaves at least half a basic trip; the balance test stays | 10 |
| Saves: leasing-build journeys convert; older ones own their ships; a save keeps rentals, the choice, damage, fuel, tanks | 2, 7 |
| What goes: lender, bill on docking, debt, interest, misses, seizure, lease to own, buy-out, the desk, the bill corner line | 6, 7, 8, 10 |
| The corner line: "Flight paid" / "Pay for the flight at the office" in the bay, nothing on the planet | 3, 6, 7 |
| Kept from leasing: lander fuel from tanks, bought fuel, bigger hulls drawn larger, a trip's start and end, parts refused on rented craft | 2, 7 (`topUp`, `descentRefusal`, `dockFromTrip`, `partOffer` unchanged in kind) |
| Seen working on a real GPU | 11 |
| README | 12 |
