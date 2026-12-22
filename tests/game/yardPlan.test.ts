import { describe, expect, it } from 'vitest';
import { STARTER_KIT } from '../../src/data/modules';
import { Base, EMPTY_BIN, YARD_ARM, YARD_TOWER, blockRefusal, digRefusal, moveRefusal, pickPiece, plan, planBelt, planPole, removeRefusal, type BeltEnv, type PowerEnv } from '../../src/game/base';
import { EMPTY } from '../../src/game/rooms';
import { SMALL_YARD } from '../../src/game/yard';
import { padPart, postAt, toWorld, toYard, trayAt, yardSocket } from '../../src/game/yardPlace';
import { PAD_DIG, PAD_FILL, PAD_HIGH, notLevel, planYard, type PadCell, type YardEnv } from '../../src/game/yardPlan';
import { BASALT } from '../../src/geology/materials';

const LANDER = { x: -30, y: 0, z: 0 };
/** Full ground under y 0, with the cells in `odd` read as they say. */
const env = (odd: Record<string, PadCell> = {}, o: Partial<YardEnv> = {}): YardEnv => ({
  world: (_x, y) => -y, lander: LANDER, bodies: [], short: () => null,
  cell: (x, y, z) => odd[`${x},${y},${z}`] ?? (y < 0 ? 'full' : 'open'), ...o,
});
const AIM = { x: 0.4, y: 0, z: 0.7 };
const put = (b: Base, yaw = 0) => {
  const p = planYard(b, AIM, yaw, env());
  expect(p.why).toBeNull();
  b.build(p, true);
  return b.modules[b.modules.length - 1];
};
const belt = (o: Partial<BeltEnv> = {}): BeltEnv => ({ world: (_x, y) => (y < 0 ? BASALT : EMPTY), lander: LANDER, bodies: [], short: () => null, ...o });
const power: PowerEnv = { open: (_x, y) => y >= 0, short: () => null, bodies: [] };

describe("a storage yard's pad", () => {
  it('turns cells to the world and back in every quarter', () => {
    for (let q = 0; q < 4; q++) {
      const m = { x: 3.5, y: 2, z: -7.5, yaw: (q * Math.PI) / 2 };
      for (const [x, z] of [[2, 5], [-4, 4], [0, 4]]) {
        const w = toWorld(m, x, 1, z);
        expect(toYard(m, w.x, w.y, w.z)).toEqual({ x, y: 1, z });
      }
    }
    // Turned a quarter, the tray (+z) is on +x, as a model turned about y.
    expect(trayAt({ x: 0.5, y: 0, z: 0.5, yaw: Math.PI / 2 })).toEqual({ x: 4.5, y: 0, z: 0.5 });
  });

  it('has 63 tower cells, a tray, a foot, a post and lanes', () => {
    const n: Record<string, number> = {};
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) { const p = padPart(x, z)!; n[p] = (n[p] ?? 0) + 1; }
    expect(n).toEqual({ bay: 63, tray: 9, foot: 9, post: 1, lane: 39 });
    expect(padPart(6, 0)).toBeNull();
  });

  it('stands on a level pad, on the aimed cell, turned in quarters', () => {
    expect(planYard(new Base(), AIM, 0.3, env())).toMatchObject({ kind: 'yardarm', x: 0.5, y: 0, z: 0.5, yaw: 0, legs: [0, 0, 0, 0], why: null });
  });

  it('counts and colours what to dig and what to fill', () => {
    const p = planYard(new Base(), AIM, 0, env({ '-5,0,-5': 'part', '1,0,5': 'full', '3,-1,0': 'open', '5,-1,5': 'part' }));
    expect(p.why).toBe('Not level: dig 2, fill 2');
    expect([...p.pad].filter((v) => v === PAD_DIG)).toHaveLength(2);
    expect(p.pad[0]).toBe(PAD_DIG);
    expect(p.pad[120]).toBe(PAD_FILL);
    expect(notLevel(0, 3)).toBe('Not level: fill 3');
  });

  it("takes over towers that stand in its places, but no block in a lane or over the tray", () => {
    expect(planYard(new Base(), AIM, 0, env({ '4,0,0': 'block', '4,1,0': 'block' })).why).toBeNull();
    expect(planYard(new Base(), AIM, 0, env({ '2,0,0': 'block' })).why).toBe('Not level: dig 1');
    expect(planYard(new Base(), AIM, 0, env({ '0,9,4': 'full' })).why).toBe(PAD_HIGH);
  });

  it('keeps clear of other pieces, but a belt in a lane may stay', () => {
    const b = new Base();
    b.addBelt({ x: 2, y: 0, z: -3, dir: 0, fromKit: true });
    expect(planYard(b, AIM, 0, env()).why).toBeNull();
    b.addBelt({ x: 4, y: 0, z: 0, dir: 0, fromKit: true });
    expect(planYard(b, AIM, 0, env()).why).toBe('Blocked');
    const c = new Base();
    c.add({ kind: 'storage', x: 5, y: 0.2, z: 5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    expect(planYard(c, AIM, 0, env()).why).toBe('Blocked');
    expect(planYard(new Base(), AIM, 0, env({}, { bodies: [{ x: 0.5, y: 0, z: 4.5 }] })).why).toBe('Blocked');
    expect(planYard(new Base(), AIM, 0, env({}, { bodies: [{ x: 4.5, y: 0, z: 0.5 }] })).why).toBeNull();
  });
});

describe('a storage yard in the base', () => {
  it('comes from the kit and goes back; its pad is kept whole and its towers are not', () => {
    const b = new Base(), m = put(b);
    expect(b.kit.yardarm).toBe(STARTER_KIT.yardarm - 1);
    expect(b.protects({ x: -5, y: -1, z: 5 })).toBe(true);
    expect(digRefusal(b, { x: -5, y: -1, z: 5 })).toBe('The storage yard stands on it');
    expect(b.protects({ x: 3, y: 0, z: 0 })).toBe(false);
    expect(blockRefusal(b, { x: 4, y: 3, z: 0 })).toBeNull();
    expect(blockRefusal(b, { x: 0, y: 3, z: 4 })).toBe(YARD_ARM);
    b.takeBack({ kind: 'module', module: m });
    expect(b.kit.yardarm).toBe(STARTER_KIT.yardarm);
    expect(b.yards.size).toBe(0);
  });

  it('lets a belt and a pole into its lanes only, and no machine on its pad', () => {
    const b = new Base();
    put(b);
    expect(planBelt(b, { x: 2, y: 0, z: 3 }, 3, belt()).why).toBeNull();
    expect(planBelt(b, { x: 0, y: 0, z: 6 }, 2, belt()).why).toBeNull();
    expect(planBelt(b, { x: 4, y: 0, z: 0 }, 0, belt()).why).toBe(YARD_TOWER);
    expect(planBelt(b, { x: 0, y: 0, z: 4 }, 0, belt()).why).toBe(YARD_ARM);
    expect(planPole(b, { x: 4, y: 0, z: 0 }, power).why).toBe(YARD_TOWER);
    expect(plan(b, 'battery', { x: 2.5, y: 0, z: -4.5 }, 0, env()).why).toBe('Blocked');
  });

  it('is solid where its foot, mast, tray and post are, the mast as tall as it stands now', () => {
    const b = new Base(), m = put(b), s = b.shape();
    expect(s.solid(0.5, 5, 0.5)).toBe(true);
    expect(s.solid(0.5, 9, 0.5)).toBe(false);
    s.setMast(m.id, 20);
    expect(s.solid(0.5, 9, 0.5)).toBe(true);
    expect(s.solid(0.5, 0.1, 4.5)).toBe(true);
    expect(s.solid(0.5, 0.5, 4.5)).toBe(false);
    const p = postAt(m);
    expect(s.solid(p.x, 1, p.z)).toBe(true);
    expect(s.solid(4.5, 1, 0.5)).toBe(false);
  });

  it('is wired at its post by a pole near it, and runs on a battery', () => {
    const b = new Base(), m = put(b);
    const bat = b.add({ kind: 'battery', x: 3, y: 0.2, z: 12, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    b.charge.set(bat.id, 10);
    const pole = planPole(b, { x: 2, y: 0, z: 8 }, power);
    expect(pole.why).toBeNull();
    b.build(pole, true);
    expect(b.wires.some((w) => w.a === m.id || w.b === m.id)).toBe(true);
    b.step(1, 0, () => 0);
    expect(b.yardPowered(m.id)).toBe(true);
    expect(b.charge.get(bat.id)).toBe(10);
    b.yardWants.set(m.id, true);
    b.step(1, 0, () => 0);
    expect(b.yardPowered(m.id)).toBe(true);
    expect(b.charge.get(bat.id)).toBeLessThan(10);
    b.charge.set(bat.id, 0);
    b.step(1, 0, () => 0);
    expect(b.yardPowered(m.id)).toBe(false);
  });

  it('is aimed at by its post, and stays with ore in its bin', () => {
    const b = new Base(), m = put(b), p = yardSocket(m);
    expect(pickPiece(b, { x: p.x, y: 1.6, z: p.z + 3 }, { x: 0, y: 0, z: -1 }, 6)).toMatchObject({ module: { id: m.id } });
    const far = { x: 30, y: 1, z: 30 };
    expect(removeRefusal(b, m.id, far)).toBeNull();
    const y = b.yards.get(m.id)!;
    y.bin.add({ kind: 'ore', slot: 1 }, 500);
    y.binBay = 0;
    expect(removeRefusal(b, m.id, far)).toBe(EMPTY_BIN);
    expect(moveRefusal(b, { kind: 'module', module: m }, far)).toBe(EMPTY_BIN);
  });

  it('is saved with its load, and an older record has none', () => {
    const b = new Base(), m = put(b), y = b.yards.get(m.id)!;
    y.tray.push({ item: { kind: 'block', material: 3 }, out: false });
    y.request = { item: { kind: 'block', material: 3 }, left: 4 };
    b.setSetting(m.id, 'mode', 'off');
    const j = JSON.parse(JSON.stringify(b.toJSON())), c = Base.fromJSON(j);
    expect(c.toJSON()).toEqual(b.toJSON());
    expect(c.yards.get(m.id)!.tray).toHaveLength(1);
    expect(c.setting(m.id, 'yard').mode).toBe('off');
    const old = JSON.parse(JSON.stringify(new Base().toJSON()));
    delete old.kit.yardarm;
    expect(Base.fromJSON(old).kit.yardarm).toBe(STARTER_KIT.yardarm);
    expect(() => Base.fromJSON({ ...j, yards: [{ id: 99 }] })).toThrow('Base is corrupt');
  });

  it('keeps its working through a move put back', () => {
    const b = new Base(), m = put(b), y = b.yards.get(m.id)!, was = JSON.stringify(b.toJSON());
    b.pickUp({ kind: 'module', module: m });
    expect(b.yards.size).toBe(0);
    expect(JSON.stringify(b.toJSON())).toBe(was);
    b.putBack();
    expect(b.yards.get(m.id)).toBe(y);
    b.pickUp({ kind: 'module', module: m });
    b.setDown(planYard(b, { x: 40.5, y: 0, z: 0.5 }, 0, env()));
    expect(b.yards.size).toBe(1);
    expect(b.modules[0]).toMatchObject({ kind: 'yardarm', x: 40.5 });
    expect(SMALL_YARD.high).toBe(30);
  });
});
