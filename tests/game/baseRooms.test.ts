import { describe, expect, it } from 'vitest';
import { STARTER_KIT } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { Base, beyond, faceCentre, front, sideKey, type Hatch } from '../../src/game/base';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { EMPTY } from '../../src/game/rooms';
import { BRICK, GRANITE, REGOLITH } from '../../src/geology/materials';
import { Fake, hatched, room } from './roomWorld';

const R = T.base.room;

/** The shared 3 × 3 × 2 brick room, with a hatch in its z = −1 wall at x = 1 facing in (+z) and the base's own hatch cells. */
const built = (): { base: Base; w: Fake; h: Hatch } => hatched(0);

describe('hatches', () => {
  it('fill two stacked cells and face one of four grid directions', () => {
    const { base, h } = built();
    expect([base.hatchAt(1, 0, -1), base.hatchAt(1, 1, -1), base.hatchAt(1, 2, -1), base.hatchAt(1, 0, 0)]).toEqual([true, true, false, false]);
    expect(front(h, 0)).toEqual({ x: 1, y: 0, z: 0 });
    expect(front(h, 1)).toEqual({ x: 1, y: 0, z: -2 });
    expect(faceCentre(h, 0)).toEqual({ x: 1.5, y: 1, z: 0 });
    expect(faceCentre({ ...h, dir: 1 }, 1)).toEqual({ x: 1, y: 1, z: -0.5 });
    expect(base.removeHatch(h.id)?.id).toBe(h.id);
    expect(base.hatchAt(1, 0, -1)).toBe(false);
  });

  it('are kept whole and so is the builder; the hatch and builder are solid', () => {
    const { base } = built();
    expect(base.protects({ x: 1, y: 1, z: -1 })).toBe(true);
    expect(base.protects({ x: 0, y: 0, z: -1 })).toBe(false);
    base.setBuilder(new BuilderUnit(20.5, 0, 20.5, 0));
    expect(base.protects({ x: 20, y: -1, z: 20 })).toBe(true);
    expect(base.protects({ x: 30, y: 0, z: 30 })).toBe(false);
    const s = base.shape();
    expect(s.solid(1.5, 1.5, -0.5)).toBe(true);
    expect(s.solid(1.5, 2.5, -0.5)).toBe(false);
    expect(s.solid(20.5, 1, 20.5)).toBe(true);
    expect(s.solid(20.5, 1.7, 20.5)).toBe(false);
  });

  it('puts you 1.5 m out from the far face, at the hatch floor', () => {
    const { h } = built();
    expect(beyond(h, 0)).toEqual({ x: 1.5, y: 0, z: 1.5 });
    expect(beyond(h, 1)).toEqual({ x: 1.5, y: 0, z: -2.5 });
    expect(beyond({ ...h, dir: 3 }, 0)).toEqual({ x: -0.5, y: 0, z: -0.5 });
  });
});

describe('rooms in the base', () => {
  it('finds the closed room inside and fills it from the oxygen store at 4 m³ a second', () => {
    const { base, w, h } = built();
    expect(base.recheck(w)).toBe(0);
    expect(base.rooms).toHaveLength(1);
    expect(base.rooms[0]).toMatchObject({ key: sideKey(h.id, 0), volume: 18, fill: 0 });
    expect(base.leaks).toEqual([]);
    expect(base.status(h)).toEqual({ kind: 'empty', share: 0 });
    base.oxygen = 100;
    base.step(1, 0, () => 0);
    expect(base.rooms[0].fill).toBeCloseTo(4, 9);
    expect(base.status(h)).toEqual({ kind: 'filling', share: 4 / 18 });
    base.step(4, 0, () => 0);
    expect(base.status(h)).toEqual({ kind: 'sealed' });
    expect(base.oxygen).toBeCloseTo(100 - 18 * R.o2PerM3, 9);
  });

  it('cannot fill with an empty store', () => {
    const { base, w } = built();
    base.recheck(w);
    base.step(10, 0, () => 0);
    expect(base.rooms[0].fill).toBe(0);
  });

  it('lets you breathe in a full room, and refill near the inside face', () => {
    const { base, w } = built();
    base.recheck(w);
    expect(base.roomAir({ x: 1.5, y: 1, z: 0.5 })).toMatchObject({ breathable: false, refill: false });
    base.rooms[0].fill = 18;
    expect(base.roomAir({ x: 1.5, y: 1, z: 0.5 })).toMatchObject({ breathable: true, refill: true });
    expect(base.roomAir({ x: 1.5, y: 1, z: 2.9 })).toMatchObject({ breathable: true, refill: false });
    expect(base.roomAir({ x: 1.5, y: 1, z: -3 }).room).toBeNull();
  });

  it('is base air in a full room whatever the store holds, and the suit is not drained', () => {
    const { base, w } = built();
    base.recheck(w);
    base.rooms[0].fill = 18;
    base.oxygen = 0;
    expect(base.roomAir({ x: 1.5, y: 1, z: 2.9 })).toMatchObject({ breathable: true });
    expect(base.breathe(10, true)).toBe(true);
    expect(base.oxygen).toBe(0);
    expect(base.breathe(10)).toBe(false);
    base.oxygen = 1;
    expect(base.breathe(10, true)).toBe(true);
    expect(base.oxygen).toBeLessThan(1);
  });

  it('depressurises when a wall block is dug, and shows where it leaks', () => {
    const { base, w, h } = built();
    base.recheck(w);
    base.rooms[0].fill = 18;
    expect(base.bordersRoom({ x: 3, y: 1, z: 1 })).toBe(base.rooms[0]);
    expect(base.bordersRoom({ x: 5, y: 1, z: 1 })).toBeNull();
    w.set(3, 1, 1, EMPTY);
    expect(base.recheck(w)).toBe(1);
    expect(base.rooms).toEqual([]);
    expect(base.leakOf(h)).toEqual({ x: 3, y: 1, z: 1 });
    expect(base.status(h)).toEqual({ kind: 'leaks', cell: { x: 3, y: 1, z: 1 } });
  });

  it('finds the leak of a fill that escaped only when asked, and keeps it until the next recheck', () => {
    const { base, w, h } = built();
    w.set(3, 1, 1, EMPTY);
    w.set(3, 0, 1, EMPTY);
    w.set(3, 1, 0, EMPTY);
    base.recheck(w);
    expect(base.rooms).toEqual([]);
    expect(base.leaks).toEqual([]);
    const first = base.leakOf(h);
    expect(first).not.toBeNull();
    expect(base.leakOf(h)).toBe(first);
    expect(base.status(h)).toEqual({ kind: 'leaks', cell: first });
    base.recheck(w);
    expect(base.leakOf(h)).not.toBe(first);
  });

  it('shows the gap in the wall for a hatch facing out, not the ground in front of it', () => {
    const { base, w, h } = hatched(2);
    expect(front(h, 0)).toEqual({ x: 1, y: 0, z: -2 });
    w.set(3, 1, 1, EMPTY);
    base.recheck(w);
    expect(base.rooms).toEqual([]);
    expect(base.leakOf(h)).toEqual({ x: 3, y: 1, z: 1 });
  });

  it('shows the regolith floor for a hatch facing out, known at once', () => {
    const { base, w, h } = hatched(2);
    w.ground = REGOLITH;
    base.recheck(w);
    const leak = base.leakOf(h)!;
    expect(base.leaks).toEqual([{ hatch: h.id, cell: leak }]);
    expect(leak.y).toBe(-1);
    expect([leak.x, leak.z].every((v) => v >= 0 && v <= 2)).toBe(true);
  });

  it('shows a hole in the roof, whichever way the hatch faces', () => {
    for (const dir of [0, 2] as const) {
      const { base, w, h } = hatched(dir);
      w.set(1, 2, 1, EMPTY);
      base.recheck(w);
      expect(base.leakOf(h)).toEqual({ x: 1, y: 2, z: 1 });
    }
  });

  it('refuses a loose block at the leak shown and beside a closed room, and nowhere else', () => {
    const { base, w } = hatched(2);
    w.set(3, 1, 1, EMPTY);
    base.recheck(w);
    expect(base.refusesLeaky({ x: 3, y: 1, z: 1 }, true)).toBe(true);
    // While the rooms wait to be checked again the leak is not trusted.
    expect(base.refusesLeaky({ x: 3, y: 1, z: 1 }, false)).toBe(false);
    expect(base.refusesLeaky({ x: 4, y: 1, z: 1 }, true)).toBe(false);
    w.set(3, 1, 1, BRICK);
    base.recheck(w);
    expect(base.rooms).toHaveLength(1);
    expect(base.refusesLeaky({ x: 4, y: 1, z: 1 }, false)).toBe(false);
    expect(base.refusesLeaky({ x: 3, y: 1, z: 1 }, false)).toBe(true);
  });

  it('pours two rooms together when the wall between them is dug, with no air lost', () => {
    const { base, w, h } = built();
    // A second room x 4..6 beside the first, sharing its x = 3 wall, with its own hatch at x = 5.
    for (let x = 3; x <= 7; x++)
      for (let z = -1; z <= 3; z++) {
        w.set(x, 2, z, BRICK);
        for (let y = 0; y <= 1; y++) if (x === 7 || z === -1 || z === 3) w.set(x, y, z, BRICK);
      }
    const h2 = base.addHatch({ x: 5, y: 0, z: -1, dir: 0, fromKit: true });
    base.recheck(w);
    expect(base.rooms.map((r) => r.volume)).toEqual([18, 18]);
    base.rooms[0].fill = 10;
    base.rooms[1].fill = 12;
    w.set(3, 0, 1, EMPTY);
    w.set(3, 1, 1, EMPTY);
    expect(base.recheck(w)).toBe(0);
    expect(base.rooms).toHaveLength(1);
    expect(base.rooms[0]).toMatchObject({ key: sideKey(h.id, 0), volume: 38, fill: 22 });
    expect(base.rooms[0].sides).toEqual([{ id: h.id, side: 0 }, { id: h2.id, side: 0 }]);
    // Two full rooms make one held to its volume.
    base.rooms[0].fill = 38;
    w.set(3, 0, 1, BRICK);
    w.set(3, 1, 1, BRICK);
    base.recheck(w);
    for (const r of base.rooms) r.fill = r.volume;
    w.set(3, 0, 1, EMPTY);
    expect(base.recheck(w)).toBe(0);
    expect(base.rooms[0]).toMatchObject({ volume: 37, fill: 36 });
  });

  it('keeps the fill of a room that stays closed, held to its new volume', () => {
    const { base, w } = built();
    base.recheck(w);
    base.rooms[0].fill = 18;
    w.set(2, 1, 2, BRICK);
    expect(base.recheck(w)).toBe(0);
    expect(base.rooms[0]).toMatchObject({ volume: 17, fill: 17 });
  });

  it('makes one room of two hatches into it', () => {
    const { base, w, h } = built();
    const h2 = base.addHatch({ x: 3, y: 0, z: 1, dir: 1, fromKit: true });
    base.recheck(w);
    expect(base.rooms).toHaveLength(1);
    expect(base.rooms[0].sides).toEqual([{ id: h.id, side: 0 }, { id: h2.id, side: 1 }]);
    expect(base.leaks).toEqual([]);
  });

  it('keeps its rooms while the ground is not loaded', () => {
    const { base, w } = built();
    base.recheck(w);
    base.rooms[0].fill = 9;
    w.unknownBeyond = -1;
    expect(base.recheck(w)).toBe(0);
    expect(base.rooms[0].fill).toBe(9);
  });

  it('splits a room in two: the first half keeps the key and the fill, the other starts empty', () => {
    const { base, w, h } = built();
    const h2 = base.addHatch({ x: 1, y: 0, z: 3, dir: 2, fromKit: true });
    base.recheck(w);
    base.rooms[0].fill = 18;
    for (let y = 0; y <= 1; y++) for (let x = 0; x <= 2; x++) w.set(x, y, 1, BRICK);
    expect(base.recheck(w)).toBe(0);
    expect(base.rooms.map((r) => [r.key, r.volume, r.fill])).toEqual([[sideKey(h.id, 0), 6, 6], [sideKey(h2.id, 0), 6, 0]]);
    expect(new Set(base.rooms.map((r) => r.key)).size).toBe(2);
  });

  it('finds the nearest hatch and the face E works from', () => {
    const { base, h } = built();
    expect(base.nearestHatch({ x: 1.5, y: 1, z: 5 }, 24)?.id).toBe(h.id);
    expect(base.nearestHatch({ x: 1.5, y: 1, z: 50 }, 24)).toBeNull();
    expect(base.hatchNear({ x: 1.5, y: 1, z: 1.2 })).toEqual({ id: h.id, side: 0 });
    expect(base.hatchNear({ x: 1.5, y: 1, z: -2 })).toEqual({ id: h.id, side: 1 });
    expect(base.hatchNear({ x: 1.5, y: 1, z: 4 })).toBeNull();
  });
});

describe('the base record', () => {
  it('round-trips machines, hatches, the kit, the builder, the rooms, the stores and what is owed', () => {
    const { base, w, h } = built();
    base.add({ kind: 'solar', x: 30, y: 0.2, z: 40, yaw: 0.5, legs: [0.2, 0.3, 0.4, 0.5], fromKit: true });
    base.kit.hatch = 1;
    const u = new BuilderUnit(5, 0, 6, Math.PI);
    u.enqueue('brick', 2);
    base.setBuilder(u);
    base.recheck(w);
    base.rooms[0].fill = 7;
    base.water = 12;
    base.oxygen = 3;
    base.owed.add({ kind: 'block', material: GRANITE }, 2700);
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    expect(j.v).toBe(2);
    expect(j.rooms).toEqual([{ key: sideKey(h.id, 0), fill: 7 }]);
    const back = Base.fromJSON(j);
    expect(back.toJSON()).toEqual(base.toJSON());
    expect(back.rooms).toEqual([]);
    back.recheck(new Fake());
    // The fake has no walls: the saved room is gone, so is its air.
    expect(back.rooms).toEqual([]);
    const again = Base.fromJSON(j), w2 = new Fake();
    w2.hatch = (x, y, z) => again.hatchAt(x, y, z);
    for (const [k, v] of w.put) w2.put.set(k, v);
    again.recheck(w2);
    expect(again.rooms[0].fill).toBe(7);
    expect(again.addHatch({ x: 9, y: 0, z: 9, dir: 2, fromKit: false }).id).toBe(base.toJSON().nextId);
  });

  it('keeps a saved fill through a check on unloaded ground, and gives it back once loaded', () => {
    const { base, w, h } = built();
    base.recheck(w);
    base.rooms[0].fill = 7;
    const back = Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON())));
    const w2 = room();
    w2.hatch = (x, y, z) => back.hatchAt(x, y, z);
    const dark = new Fake();
    dark.unknownBeyond = -1;
    back.recheck(dark);
    expect(back.toJSON().rooms).toEqual([{ key: sideKey(h.id, 0), fill: 7 }]);
    back.recheck(w2);
    expect(back.rooms[0].fill).toBe(7);
    expect(back.toJSON().rooms).toEqual([{ key: sideKey(h.id, 0), fill: 7 }]);
  });

  it('converts a base part 1 save: modules out with their cost owed to the hold, machines kept', () => {
    const paid = (kg: number) => ({ v: 1, limitKg: null, stacks: [{ item: { kind: 'block', material: GRANITE }, count: 1, kg, keep: false }] });
    const v1 = {
      v: 1, nextId: 4, water: 5, oxygen: 1, hopper: 0,
      modules: [
        { id: 1, kind: 'habitat', x: 20, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], paid: paid(2700) },
        { id: 2, kind: 'airlock', x: 20, y: 0.2, z: 6, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], paid: paid(2700), lock: 'in' },
        { id: 3, kind: 'solar', x: 40, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], paid: paid(2700) },
      ],
    };
    const b = Base.fromJSON(v1);
    expect(b.modules.map((m) => [m.kind, m.fromKit])).toEqual([['solar', true]]);
    expect(b.owed.kg()).toBe(5400);
    expect(b.kit).toEqual({ ...STARTER_KIT, solar: 0 });
    expect(b.hatches).toEqual([]);
    expect(b.builder).toBeNull();
    const hold = new Cargo(4000);
    expect(b.payOwed(hold)).toBe(2700);
    expect(b.owed.kg()).toBe(2700);
    expect(hold.kg()).toBe(2700);
  });

  it('loads a save made under looser tuning: stores cut to their maxima, long legs kept', () => {
    const base = new Base();
    base.add({ kind: 'solar', x: 30, y: 0.2, z: 40, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    const good = base.toJSON();
    const legs = [0.2, 0.2, 0.2, T.base.legMax + 1];
    const back = Base.fromJSON(JSON.parse(JSON.stringify({
      ...good, water: T.base.waterMaxKg + 500, oxygen: T.base.oxygenMaxKg + 5, modules: [{ ...good.modules[0], legs }],
    })));
    expect(back.water).toBe(T.base.waterMaxKg);
    expect(back.oxygen).toBe(T.base.oxygenMaxKg);
    expect(back.modules[0].legs).toEqual(legs);
  });

  it('starts with the starter kit and rejects anything wrong', () => {
    expect(new Base().kit).toEqual(STARTER_KIT);
    const good = built().base.toJSON();
    const bad = (o: unknown) => () => Base.fromJSON(JSON.parse(JSON.stringify(o)));
    expect(bad({ ...good, v: 3 })).toThrow('Base is corrupt');
    expect(bad({ ...good, water: -1 })).toThrow('Base is corrupt');
    expect(bad({ ...good, water: NaN })).toThrow('Base is corrupt');
    expect(bad({ ...good, oxygen: -1 })).toThrow('Base is corrupt');
    expect(bad({ ...good, hatches: [{ ...good.hatches[0], dir: 4 }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, hatches: [{ ...good.hatches[0], x: 1.5 }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, kit: { ...good.kit, hatch: -1 } })).toThrow('Base is corrupt');
    expect(bad({ ...good, rooms: [{ key: 'x', fill: 1 }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, builder: { v: 9 } })).toThrow('Base is corrupt');
    expect(bad({ ...good, modules: [{ id: 2, kind: 'habitat', x: 0, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true }] })).toThrow('Base is corrupt');
    const m = { id: 5, kind: 'solar', x: 0, y: 0, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true };
    const wide = { ...good, nextId: 9 };
    expect(bad({ ...wide, modules: [m, m] })).toThrow('Base is corrupt');
    expect(bad({ ...wide, modules: [{ ...m, id: good.hatches[0].id }] })).toThrow('Base is corrupt');
    expect(bad({ ...wide, modules: [{ ...m, id: 9 }] })).toThrow('Base is corrupt');
    expect(bad({ ...wide, nextId: good.hatches[0].id })).toThrow('Base is corrupt');
    expect(bad({ ...wide, modules: [{ ...m, legs: [0.2, 0.2, 0.2] }] })).toThrow('Base is corrupt');
    expect(bad({ ...wide, modules: [{ ...m, legs: [0.2, 0.2, 0.2, -0.1] }] })).toThrow('Base is corrupt');
    expect(bad({ ...wide, modules: [{ ...m, legs: [0.2, 0.2, 0.2, 11] }] })).toThrow('Base is corrupt');
    expect(bad({ ...wide, modules: [m], hatches: [{ ...good.hatches[0], id: 5 }] })).toThrow('Base is corrupt');
    expect(bad({ ...good, owed: { v: 9 } })).toThrow('Base is corrupt');
  });
});
