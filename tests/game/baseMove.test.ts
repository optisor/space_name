import { describe, expect, it } from 'vitest';
import { STARTER_KIT, type ModuleKind } from '../../src/data/modules';
import {
  Base, MOVE_ABOVE_FIRST, NEW_NODE, moveRefusal, pieceId, planPole, type NewModule, type Piece, type Placement, type PowerEnv,
} from '../../src/game/base';
import { GRANITE, REGOLITH } from '../../src/geology/materials';
import { BeltNet, letGoRider } from '../../src/game/belts';
import { NO_OWNER, Drops } from '../../src/voxel/drops';
import { DEFAULTS } from '../../src/game/pieceSettings';

const block = { kind: 'block' as const, material: REGOLITH };
const mod = (kind: ModuleKind, x: number, z: number, fromKit = true): NewModule => ({ kind, x, y: 0.2, z, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit });
const FAR = { x: -200, y: 0, z: -200 };
const world: PowerEnv = { open: (_x, y) => y >= 0, short: () => null };
const placeAt = (kind: ModuleKind, x: number, z: number): Placement => ({ kind, x, y: 0.2, z, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], why: null });

/** A base with one of every piece kind, wired, a storage unit holding a block and a battery with charge. */
function full(): { base: Base; pieces: Piece[] } {
  const base = new Base();
  const gen = base.add(mod('generator', 0, 0));
  const store = base.add(mod('storage', 10, 0, false));
  base.stores.get(store.id)!.put.add(block, 1500);
  const bat = base.add(mod('battery', 20, 0));
  base.charge.set(bat.id, 3.5);
  const solar = base.add(mod('solar', 30, 0));
  const hatch = base.addHatch({ x: 40, y: 0, z: 0, dir: 1, fromKit: true });
  const belt = base.addBelt({ x: 50, y: 0, z: 0, dir: 0, fromKit: true });
  const up = base.addBelt({ x: 52, y: 0, z: 0, dir: 0, fromKit: false, up: true });
  const pole = base.addPole({ x: 24, y: 0, z: 0, bracket: false, fromKit: true });
  const bracket = base.addPole({ x: 26, y: 2, z: 0, bracket: true, fromKit: true, face: 3 });
  const lamp = base.addLamp({ kind: 'lamp', x: 60, y: 0, z: 0, fromKit: true, face: 1 });
  const polelamp = base.addLamp({ kind: 'polelamp', x: 62, y: 0, z: 0, fromKit: false });
  const lift = base.addLift({ x: 70, z: 0, y0: 0, y1: 4, fromKit: true, cage: 2 });
  const big = base.addLift({ x: 80, z: 0, y0: 0, y1: 4, fromKit: false, cage: 1, size: 2 });
  base.addWire(bat.id, pole.id);
  base.addWire(pole.id, bracket.id);
  base.addWire(bracket.id, solar.id);
  // The lifts are wire ends at their towers' sockets (lift power tower).
  const liftPole = base.addPole({ x: 72, y: 0, z: 0, bracket: false, fromKit: true });
  base.addWire(lift.id, liftPole.id);
  base.addWire(big.id, lift.id);
  const pieces: Piece[] = [
    { kind: 'module', module: gen }, { kind: 'module', module: store }, { kind: 'module', module: bat }, { kind: 'module', module: solar },
    { kind: 'hatch', hatch }, { kind: 'belt', belt }, { kind: 'belt', belt: up }, { kind: 'pole', pole }, { kind: 'pole', pole: bracket },
    { kind: 'lamp', lamp }, { kind: 'lamp', lamp: polelamp }, { kind: 'lift', lift }, { kind: 'lift', lift: big },
  ];
  return { base, pieces };
}

describe('moving a piece', () => {
  it('picks every kind of piece up and puts it back exactly: ids, wires, contents, charge and fromKit', () => {
    const { base, pieces } = full();
    const before = JSON.stringify(base.toJSON());
    for (const p of pieces) {
      const id = pieceId(p), rev = base.revision;
      const mv = base.pickUp(p);
      expect(base.moving).toBe(mv);
      expect(base.revision).toBeGreaterThan(rev);
      // A lift is a wire end like a pole: its wires are kept to put back.
      if (p.kind === 'lift') expect(mv.wires.length).toBeGreaterThan(0);
      // Out of the world: no record, no wires, no store or charge under its id.
      const j = JSON.stringify({ m: base.modules, h: base.hatches, b: base.belts, p: base.poles, l: base.lamps, f: base.lifts });
      expect(j).not.toMatch(new RegExp(`"id":${id}[,}]`));
      expect(base.wires.some((w) => w.a === id || w.b === id)).toBe(false);
      expect(base.stores.has(id) || base.charge.has(id)).toBe(false);
      const rev2 = base.revision;
      base.putBack();
      expect(base.moving).toBeNull();
      expect(base.revision).toBeGreaterThan(rev2);
      expect(JSON.stringify(base.toJSON())).toBe(before);
    }
    expect(base.stores.values().next().value!.put.count(REGOLITH)).toBe(1);
  });

  it('takes it out of collisions, cells taken and the power graph while it moves', () => {
    const { base, pieces } = full();
    const pole = pieces.find((p) => p.kind === 'pole')!;
    const shapes = base.shape();
    base.pickUp(pole);
    expect(base.shape()).not.toBe(shapes);
    expect(base.powerPieceAt(24, 0, 0)).toBeNull();
    expect(base.protects({ x: 24, y: 0, z: 0 })).toBe(false);
    base.putBack();
    expect(base.powerPieceAt(24, 0, 0)).not.toBeNull();
    base.pickUp(pieces.find((p) => p.kind === 'lift')!);
    expect(base.liftAt(70, 1, 0)).toBeNull();
  });

  it('sets a storage unit down at a new place with its contents, the kit and fromKit unchanged', () => {
    const { base, pieces } = full();
    const p = pieces[1] as Extract<Piece, { kind: 'module' }>, old = p.module.id, store = base.stores.get(old)!;
    const kit = { ...base.kit };
    base.pickUp(p);
    base.setDown(placeAt('storage', 100, 50));
    expect(base.moving).toBeNull();
    const moved = base.modules.find((m) => m.kind === 'storage')!;
    expect(moved).toMatchObject({ x: 100, z: 50, fromKit: false });
    expect(base.get(old)).toBeUndefined();
    expect(base.stores.get(moved.id)).toBe(store);
    expect(store.put.count(REGOLITH)).toBe(1);
    expect(base.stores.has(old)).toBe(false);
    expect(base.kit).toEqual(kit);
  });

  it('moves a battery charge and order lines to the new id', () => {
    const { base, pieces } = full();
    const st = pieces[1] as Extract<Piece, { kind: 'module' }>;
    const ctx = { held: 1, kg: 1500, freeKg: 1e6, canSend: true, unitName: 'Storage 1' };
    expect(base.orders.add(st.module.id, block, 1, ctx)).toBeNull();
    base.pickUp(st);
    expect(base.orders.lines[0]).toMatchObject({ unit: st.module.id });
    expect(base.orders.lines[0].gone).toBeUndefined();
    base.setDown(placeAt('storage', 100, 50));
    expect(base.orders.lines[0].unit).toBe(base.modules.find((m) => m.kind === 'storage')!.id);
    const bat = pieces[2] as Extract<Piece, { kind: 'module' }>;
    base.pickUp(bat);
    base.setDown(placeAt('battery', 100, 50));
    const moved = base.modules.find((m) => m.kind === 'battery')!;
    expect(base.charge.get(moved.id)).toBe(3.5);
    expect(base.charge.has(bat.module.id)).toBe(false);
  });

  it('sets a pole down with the wires planned at its new place', () => {
    const base = new Base();
    const a = base.addPole({ x: 0, y: 0, z: 0, bracket: false, fromKit: true });
    const b = base.addPole({ x: 3, y: 0, z: 0, bracket: false, fromKit: true });
    const far = base.addPole({ x: 40, y: 0, z: 0, bracket: false, fromKit: true });
    base.addWire(a.id, b.id);
    base.pickUp({ kind: 'pole', pole: b });
    expect(base.wires).toEqual([]);
    const at = planPole(base, { x: 38, y: 0, z: 0 }, world);
    expect(at.why).toBeNull();
    expect(at.wires).toEqual([{ a: NEW_NODE, b: far.id }]);
    base.setDown(at);
    const moved = base.poles.find((p) => p.x === 38)!;
    expect(moved.fromKit).toBe(true);
    expect(base.wires).toEqual([{ a: moved.id, b: far.id }]);
    expect(base.kit.pole).toBe(STARTER_KIT.pole);
  });

  it('keeps a lift\'s power want while it moves and puts it back with it', () => {
    const { base, pieces } = full();
    const big = pieces.find((p) => p.kind === 'lift' && p.lift.size === 2)!;
    const id = pieceId(big);
    base.liftWants.set(id, true);
    base.pickUp(big);
    expect(base.liftWants.has(id)).toBe(false);
    base.putBack();
    expect(base.liftWants.get(id)).toBe(true);
    expect(base.liftAt(81, 1, 1)).not.toBeNull();
  });

  it('sets a big lift down only as a big lift, from no kit, laid again at its new place', () => {
    const { base, pieces } = full();
    const big = pieces.find((p) => p.kind === 'lift' && p.lift.size === 2)!;
    const kit = { ...base.kit };
    base.pickUp(big);
    expect(() => base.setDown({ kind: 'lift', x: 100, z: 0, y0: -5, y1: 0, size: 1, wires: [], why: null })).toThrow();
    // Its old wires were let go; the placement's are made at the new place.
    const pole = base.poles[0];
    base.setDown({ kind: 'lift', x: 100, z: 0, y0: -5, y1: 0, size: 2, wires: [{ a: NEW_NODE, b: pole.id }], why: null });
    const laid = base.lifts.find((l) => l.x === 100)!;
    expect(laid).toMatchObject({ size: 2, y0: -5, y1: 0, fromKit: false });
    expect(base.wires.filter((w) => w.a === laid.id || w.b === laid.id)).toEqual([{ a: laid.id, b: pole.id }]);
    expect(base.wires.some((w) => w.a === pieceId(big) || w.b === pieceId(big))).toBe(false);
    expect(base.kit).toEqual(kit);
  });

  it('refuses a placement of another kind, and setting down with nothing moving', () => {
    const { base, pieces } = full();
    expect(() => base.setDown(placeAt('storage', 100, 50))).toThrow();
    base.pickUp(pieces[1]);
    expect(() => base.setDown(placeAt('battery', 100, 50))).toThrow();
    expect(() => base.pickUp(pieces[0])).toThrow();
    base.putBack();
  });

  it('saves the moving piece at its old place without changing the live base', () => {
    const { base, pieces } = full();
    const before = base.toJSON();
    for (const p of pieces) {
      base.pickUp(p);
      const rev = base.revision, live = JSON.stringify({ m: base.modules, w: base.wires, s: [...base.stores.keys()] });
      expect(base.toJSON()).toEqual(before);
      expect(base.revision).toBe(rev);
      expect(JSON.stringify({ m: base.modules, w: base.wires, s: [...base.stores.keys()] })).toBe(live);
      expect(Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON()))).toJSON()).toEqual(before);
      base.putBack();
    }
  });
});

describe('moveRefusal', () => {
  it('lets a storage unit with contents move, and refuses from inside a machine', () => {
    const base = new Base(), s = base.add(mod('storage', 30, 0));
    base.stores.get(s.id)!.put.add(block, 1500);
    expect(moveRefusal(base, { kind: 'module', module: s }, FAR)).toBeNull();
    expect(moveRefusal(base, { kind: 'module', module: s }, { x: 30, y: 1, z: 0 })).toBe('You are inside it');
  });

  it('refuses an upright metre with one above it, and refuses from inside a lift', () => {
    const base = new Base();
    const low = base.addBelt({ x: 0, y: 0, z: 0, dir: 0, fromKit: true, up: true });
    const high = base.addBelt({ x: 0, y: 1, z: 0, dir: 0, fromKit: true, up: true });
    expect(MOVE_ABOVE_FIRST).toBe('Move the metres above it first');
    expect(moveRefusal(base, { kind: 'belt', belt: low }, FAR)).toBe('Move the metres above it first');
    expect(moveRefusal(base, { kind: 'belt', belt: high }, FAR)).toBeNull();
    const lift = base.addLift({ x: 10, z: 0, y0: 0, y1: 3, fromKit: true });
    expect(moveRefusal(base, { kind: 'lift', lift }, { x: 10.5, y: 1, z: 0.5 })).toBe('You are in the lift');
  });
});

describe('a belt metre with a rider picked up (final review)', () => {
  const rider = { item: { kind: 'ore', slot: 3, material: GRANITE, tonnes: 0.4 }, progress: 0.5 };

  it('lets the net rider go and saves no rider while moving', () => {
    const base = new Base(), drops = new Drops((_x, y) => (y < -5 ? 1 : -1), 1.6), net = new BeltNet();
    const belt = base.addBelt({ x: 0, y: 0, z: 0, dir: 1, fromKit: true });
    belt.rider = { ...rider };
    net.load(base.belts, drops);
    letGoRider(belt, net, drops);
    base.pickUp({ kind: 'belt', belt });
    const saved = base.toJSON().belts ?? [];
    expect(saved).toHaveLength(1);
    expect(saved[0].rider).toBeUndefined();
    expect(drops.items).toHaveLength(1);
    expect(drops.owner(drops.items[0].id)).toBe(NO_OWNER);
  });

  it('spills the saved rider once when the metre is not in the net', () => {
    const base = new Base(), drops = new Drops((_x, y) => (y < -5 ? 1 : -1), 1.6);
    const belt = base.addBelt({ x: 0, y: 0, z: 0, dir: 1, fromKit: true });
    belt.rider = { ...rider };
    letGoRider(belt, new BeltNet(), drops);
    base.pickUp({ kind: 'belt', belt });
    const saved = base.toJSON().belts ?? [];
    expect(saved).toHaveLength(1);
    expect(saved[0].rider).toBeUndefined();
    expect(drops.items).toHaveLength(1);
  });

  describe('piece settings', () => {
    it('puts a picked-up piece back with its settings at its old id', () => {
      const { base, pieces } = full();
      const st = pieces[1], id = pieceId(st);
      base.setSetting(id, 'takesIn', 'ore');
      base.pickUp(st);
      expect(base.settingsOf(id)).toBeNull();
      base.putBack();
      expect(base.setting(id, 'storage').takesIn).toBe('ore');
    });

    it('sets a piece down with its settings under the new id', () => {
      const { base, pieces } = full();
      const st = pieces[1], old = pieceId(st);
      base.setSetting(old, 'takesIn', 'ore');
      base.pickUp(st);
      base.setDown(placeAt('storage', 100, 50));
      const moved = base.modules.find((m) => m.kind === 'storage')!;
      expect(moved.id).not.toBe(old);
      expect(base.setting(moved.id, 'storage').takesIn).toBe('ore');
      expect(base.settingsOf(old)).toBeNull();
    });

    it('keeps a lift\'s setting through a set-down', () => {
      const { base, pieces } = full();
      const big = pieces.find((p) => p.kind === 'lift' && p.lift.size === 2)!;
      base.setSetting(pieceId(big), 'waitsAt', 'surface');
      base.pickUp(big);
      const pole = base.poles[0];
      base.setDown({ kind: 'lift', x: 100, z: 0, y0: -5, y1: 0, size: 2, wires: [{ a: NEW_NODE, b: pole.id }], why: null });
      const laid = base.lifts.find((l) => l.x === 100)!;
      expect(base.setting(laid.id, 'lift').waitsAt).toBe('surface');
    });

    it('saves a moving piece\'s settings at its old id', () => {
      const { base, pieces } = full();
      const bat = pieces[2], id = pieceId(bat);
      base.setSetting(id, 'mode', 'give');
      base.pickUp(bat);
      expect(base.toJSON().settings).toEqual([{ id, s: { mode: 'give' } }]);
    });

    it('forgets the settings of a piece taken back', () => {
      const { base, pieces } = full();
      const bat = pieces[2];
      base.setSetting(pieceId(bat), 'mode', 'give');
      base.pickUp(bat);
      base.putBack();
      base.takeBack(bat);
      const fresh = base.add(mod('battery', 300, 0));
      expect(base.settingsOf(fresh.id)).toBe(DEFAULTS.battery);
      expect('settings' in base.toJSON()).toBe(false);
    });
  });
});
