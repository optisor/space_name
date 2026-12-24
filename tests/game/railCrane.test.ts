import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STARTER_KIT } from '../../src/data/modules';
import { NO_KIT, SMALL_KIT } from '../../src/data/prices';
import { TUNING as T } from '../../src/data/tuning';
import { placementBox } from '../../src/decor/build';
import { BaseArms } from '../../src/game/arms';
import {
  Base, EMPTY_BIN, END_FIRST, RAIL_MOVE, TOWERS_THERE, YARD_CRANE, YARD_TOWER, blockRefusal, digRefusal, moveRefusal, pickPiece, pieceBox, pieceKind, planBelt, planPole, takeBackRefusal,
  type BeltEnv, type Module, type Piece, type PowerEnv,
} from '../../src/game/base';
import { padAhead } from '../../src/game/buildMode';
import { ModelMaterials } from '../../src/game/itemModels';
import { buildModule } from '../../src/game/moduleModels';
import { EMPTY } from '../../src/game/rooms';
import { Yard, specOf, yardRoom, type Cell, type YardItem, type YardWorld } from '../../src/game/yard';
import { poseYard, type CraneModel } from '../../src/game/yardModel';
import { padPart, postAt, toWorld } from '../../src/game/yardPlace';
import { LONGEST, NO_CRANE, PAD_HIGH, planRail, planYard, type PadCell, type YardEnv } from '../../src/game/yardPlan';
import { yardView } from '../../src/game/yardScreen';
import { YardWork, type YardGround } from '../../src/game/yardWork';
import { BASALT } from '../../src/geology/materials';
import { PLACED } from '../../src/voxel/blocks';
import { Drops } from '../../src/voxel/drops';

const crane = (n = 0) => specOf({ kind: 'railcrane', rails: new Array<boolean>(n).fill(true) });
const LANDER = { x: -28, y: 0, z: -28 }, FAR = { x: 60, y: 1, z: 60 };
const env = (odd: Record<string, PadCell> = {}, o: Partial<YardEnv> = {}): YardEnv => ({
  world: (_x, y) => -y, lander: LANDER, bodies: [], short: () => null, cell: (x, y, z) => odd[`${x},${y},${z}`] ?? (y < 0 ? 'full' : 'open'), ...o,
});
const AIM = { x: 0.4, y: 0, z: 0.7 };
const stand = (b: Base, yaw = 0): Module => {
  const p = planYard(b, AIM, yaw, env(), 'railcrane');
  expect(p.why).toBeNull();
  b.build(p, true);
  return b.modules[b.modules.length - 1];
};
/** Aims at the middle of where the next section goes. */
const beyond = (m: Module) => { const c = toWorld(m, 0, 0, specOf(m).z0 - 2); return { x: c.x + 0.5, y: 0, z: c.z + 0.5 }; };
const lay = (b: Base, m: Module) => {
  const p = planRail(b, beyond(m), 0, env());
  expect(p.why).toBeNull();
  b.build(p, true);
};
const section = (m: Module, k: number): Piece => ({ kind: 'module', module: m, section: k });
/** As once the crane has read its towers. */
const known = (y: Yard, w: YardWorld = new Pad()) => { for (let i = 0; i <= y.looks.length; i++) y.step(0.01, w, false, false); };

class Pad implements YardWorld {
  blocks = new Map<string, number>();
  someone: Cell | null = null;
  wind = false;
  key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  ready = () => true;
  material = (x: number, y: number, z: number) => this.blocks.get(this.key(x, y, z)) ?? 0;
  open = (x: number, y: number, z: number) => y >= 0 && !this.blocks.has(this.key(x, y, z));
  put(at: readonly Cell[], m: readonly number[]): boolean {
    if (!at.every((c) => this.open(c.x, c.y, c.z))) return false;
    at.forEach((c, i) => this.blocks.set(this.key(c.x, c.y, c.z), m[i]));
    return true;
  }
  take(at: readonly Cell[]): boolean {
    if (!at.every((c) => this.material(c.x, c.y, c.z))) return false;
    for (const c of at) this.blocks.delete(this.key(c.x, c.y, c.z));
    return true;
  }
  body(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    const s = this.someone;
    return !!s && s.x >= x0 && s.x <= x1 && s.y + 1.8 >= y0 && s.y <= y1 && s.z >= z0 && s.z <= z1;
  }
  windy = () => this.wind;
  rim = () => 50;
  /** Whether the claw is in a block, or, off the middle of a place, the load under it: over one it lowers between and lifts off its own layer. */
  hits(y: Yard): boolean {
    const e = 1e-3, over = [...y.spec.bays, y.spec.tray].some((b) => b.x === y.a && b.z === y.r), lo = y.claw.length && !over ? y.h - 1 : y.h;
    for (let cy = Math.floor(lo + e); cy < y.h + 0.5; cy++) for (let x = Math.floor(y.a - 1 + e); x <= Math.ceil(y.a + 1 - e); x++) for (let z = Math.floor(y.r - 1 + e); z <= Math.ceil(y.r + 1 - e); z++)
      if (this.material(x, cy, z)) return true;
    return false;
  }
}
const block = (material: number): YardItem => ({ kind: 'block', material });
const ore: YardItem = { kind: 'ore', slot: 1, material: 0, tonnes: 1 };
function run(y: Yard, w: Pad, s: number, feed: YardItem[] = [], each?: () => void): void {
  for (let t = 0, since = 1; t < s; t += 0.05) {
    since += 0.05;
    if (feed.length && since >= 1 - 1e-9 && y.accepts(feed[0])) (y.give(feed.shift()!), (since = 0));
    y.step(0.05, w, true, true);
    each?.();
  }
}

describe("a rail crane's measures", () => {
  it('is 11 × 16 m with 6 towers, and each section adds 4 m and 2 towers up to 64 m', () => {
    for (let n = 0; n <= 12; n++) {
      const s = crane(n);
      expect([2 * s.half + 1, s.z1 - s.z0 + 1, s.bays.length, yardRoom(s)]).toEqual([11, 16 + 4 * n, 6 + 2 * n, 648 + 216 * n]);
      // What a section adds comes last: the other places keep their numbers.
      if (n) expect(s.bays.slice(0, -2)).toEqual(crane(n - 1).bays);
    }
  });

  it('has a part for every cell: rails outside, two rows of towers, a lane down the middle', () => {
    const s = crane(), n: Record<string, number> = {};
    for (let x = -5; x <= 5; x++) for (let z = s.z0; z <= s.z1; z++) { const p = padPart(x, z, s)!; n[p] = (n[p] ?? 0) + 1; }
    expect(n).toEqual({ rail: 32, tray: 9, bay: 54, post: 1, lane: 80 });
    for (let z = s.z0; z < -1; z++) expect(padPart(0, z, s)).toBe('lane');
    expect(padPart(0, s.z0 - 1, s)).toBeNull();
  });
});

describe("a rail crane's pad", () => {
  it('lies ahead of the aimed cell, its tray nearest, whichever way you look', () => {
    const s = crane();
    for (const [q, dir] of [[0, { x: 0, z: -1 }], [1, { x: -1, z: 0 }], [2, { x: 0, z: 1 }], [3, { x: 1, z: 0 }]] as const) {
      const at = { ...padAhead({ x: 0, y: 0, z: 0 }, { ...dir, y: -0.1 }, s, (q * Math.PI) / 2), yaw: (q * Math.PI) / 2 };
      const near = toWorld(at, 0, 0, s.z1);
      expect([near.x + 0, near.z + 0]).toEqual([0, 0]);
    }
  });

  it('counts what to dig and fill, and wants its rails, its tray and its bridge clear', () => {
    const at = (odd: Record<string, PadCell>) => planYard(new Base(), AIM, 0, env(odd), 'railcrane').why;
    expect(at({})).toBeNull();
    expect(at({ '-5,0,-13': 'part', '1,0,2': 'full', '3,-1,0': 'open' })).toBe('Not level: dig 2, fill 1');
    expect(at({ '2,0,-4': 'block', '2,1,-4': 'block' })).toBeNull();
    expect(at({ '5,9,-6': 'full' })).toBe(PAD_HIGH);
    expect(at({ '0,15,-6': 'full' })).toBe(PAD_HIGH);
    expect(at({ '2,14,-4': 'block' })).toBe(PAD_HIGH);
    expect(at({ '0,8,-6': 'full' })).toBeNull();
  });

  it('keeps its rails and the way of its bridge open, and lets belts and poles into its lanes only', () => {
    const b = new Base(), m = stand(b), belt: BeltEnv = { world: (_x, y) => (y < 0 ? BASALT : EMPTY), lander: LANDER, bodies: [], short: () => null };
    const power: PowerEnv = { open: (_x, y) => y >= 0, short: () => null, bodies: [] };
    expect(planBelt(b, { x: 0, y: 0, z: -6 }, 0, belt).why).toBeNull();
    expect(planBelt(b, { x: 5, y: 0, z: -6 }, 0, belt).why).toBe(YARD_CRANE);
    expect(planBelt(b, { x: 2, y: 0, z: -4 }, 0, belt).why).toBe(YARD_TOWER);
    expect(planPole(b, { x: 5, y: 0, z: 0 }, power).why).toBe(YARD_CRANE);
    expect(blockRefusal(b, { x: 2, y: 11, z: -4 })).toBeNull();
    expect(blockRefusal(b, { x: 2, y: 12, z: -4 })).toBe(YARD_CRANE);
    expect(blockRefusal(b, { x: -5, y: 3, z: -12 })).toBe(YARD_CRANE);
    expect(digRefusal(b, { x: 0, y: -1, z: -13 })).toBe('The storage yard stands on it');
    expect(b.protects({ x: 0, y: -1, z: -14 })).toBe(false);
    lay(b, m);
    expect(b.protects({ x: 0, y: -1, z: -14 })).toBe(true);
  });

  it('is solid at its rails, its post and the legs of its bridge, wherever that is', () => {
    for (let q = 0; q < 4; q++) {
      const b = new Base(), m = stand(b, (q * Math.PI) / 2), s = b.shape();
      const solid = (x: number, y: number, z: number) => { const c = toWorld(m, x, 0, z); return s.solid(c.x + 0.5, y, c.z + 0.5); };
      expect([solid(5, 0.1, -13), solid(-5, 0.1, 2), solid(5, 0.5, -13), solid(5, 5, 0), solid(-5, 5, 0), solid(2, 1, -4)]).toEqual([true, true, false, true, true, false]);
      s.setBridge(m.id, -12);
      expect([solid(5, 5, 0), solid(5, 5, -12), solid(-5, 5, -12)]).toEqual([false, true, true]);
      const p = postAt(m);
      expect(s.solid(p.x, 1, p.z)).toBe(true);
    }
  });

  it('is wired at its post', () => {
    const b = new Base(), m = stand(b), bat = b.add({ kind: 'battery', x: 4, y: 0.2, z: 10, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    b.charge.set(bat.id, 10);
    b.build(planPole(b, { x: 4, y: 0, z: 6 }, { open: (_x, y) => y >= 0, short: () => null, bodies: [] }), true);
    expect(b.wires.some((w) => w.a === m.id || w.b === m.id)).toBe(true);
    b.step(1, 0, () => 0);
    expect(b.yardPowered(m.id)).toBe(true);
  });
});

describe("a rail crane's work", () => {
  it('stacks each material on its own tower, never through one, keeping up with a belt', () => {
    const w = new Pad(), y = new Yard(crane()), feed = Array.from({ length: 200 }, (_, i) => block(1 + (Math.floor(i / 20) % 3)));
    run(y, w, 230, feed, () => expect(w.hits(y)).toBe(false));
    expect(feed.length).toBeLessThanOrEqual(5);
    run(y, w, 40, feed, () => expect(w.hits(y)).toBe(false));
    expect(w.blocks.size).toBe(200);
    expect(y.looks.filter((l) => l.blocks).every((l) => l.counts.size === 1)).toBe(true);
    expect([y.a, y.r]).toEqual([0, 0]);
  });

  it('fills to 12 m and no higher, passing over full towers', () => {
    const w = new Pad(), s = crane(1), y = new Yard(s);
    s.bays.forEach((b, i) => { for (let h = 0; h < (i === 7 ? 11 : 12); h++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) w.blocks.set(w.key(b.x + x, h, b.z + z), 3); });
    const feed = Array.from({ length: 12 }, () => block(3));
    run(y, w, 120, feed, () => { expect(w.hits(y)).toBe(false); expect(y.h).toBeLessThanOrEqual(12 + T.yard.clear + 1 + 1e-9); });
    expect(w.blocks.size).toBe(yardRoom(s));
    expect(feed).toHaveLength(3);
    expect(y.refused).toEqual({ kind: 'block', material: 3 });
  });

  it('brings blocks and ore back to the tray', () => {
    const w = new Pad(), y = new Yard(crane());
    run(y, w, 90, [...Array.from({ length: 18 }, () => block(3)), ore, ore]);
    expect(y.binBay).toBeGreaterThanOrEqual(0);
    expect(y.ask({ kind: 'block', material: 3 }, 10)).toBe(10);
    let out = 0;
    run(y, w, 60, [], () => { expect(w.hits(y)).toBe(false); while (y.leaving()) (y.sent(), out++); });
    expect(out).toBe(10);
    expect(y.ask({ kind: 'ore', slot: 1 }, 2)).toBe(2);
    run(y, w, 60, [], () => { while (y.leaving()) (y.sent(), out++); });
    expect([out, y.binBay]).toEqual([12, -1]);
  });

  it('waits for someone on its rails, and stands over its tray in a storm', () => {
    const w = new Pad(), y = new Yard(crane());
    run(y, w, 1);
    for (let i = 0; i < 9; i++) y.give(block(3));
    // In cell (5, −3): on the rail, just ahead of the legs.
    w.someone = { x: 5.5, y: 0, z: -1.5 };
    run(y, w, 20);
    expect(y.doing).toBe('body');
    expect(y.r).toBe(0);
    w.someone = null;
    run(y, w, 20);
    expect(w.blocks.size).toBe(9);
    w.wind = true;
    for (let i = 0; i < 9; i++) y.give(block(3));
    run(y, w, 20);
    expect([y.doing, w.blocks.size, y.a, y.r]).toEqual(['storm', 9, 0, 0]);
    w.wind = false;
    run(y, w, 20);
    expect(w.blocks.size).toBe(18);
  });

  it('loses nothing through power cuts, saves, requests, cancels, longer and shorter', () => {
    for (let seed = 1; seed <= 4; seed++) {
      let r = seed * 7919;
      const rnd = (n: number) => { r = (r * 1103515245 + 12345) % 2147483648; return Math.floor((r / 2147483648) * n); };
      const w = new Pad();
      let n = 0, y = new Yard(crane()), given = 0, out = 0, power = true;
      for (let i = 0; i < 9000; i++) {
        const item = block(1 + rnd(3));
        if (i % 20 === 0 && i < 6000 && y.accepts(item)) (y.give(item), given++);
        if (rnd(200) === 0) power = !power;
        if (rnd(400) === 0) y = Yard.fromJSON(JSON.parse(JSON.stringify(y.toJSON(1))), crane(n));
        if (rnd(300) === 0) y.ask({ kind: 'block', material: 1 + rnd(3) }, 1 + rnd(20));
        if (rnd(500) === 0) y.cancel();
        if (rnd(300) === 0 && n < 3) y.resize(crane(++n));
        if (rnd(200) === 0 && n > 0 && y.emptyFrom(y.looks.length - 2, w)) y.resize(crane(--n));
        if (y.leaving() && rnd(10) === 0) (y.sent(), out++);
        y.step(0.05, w, true, power);
        expect(w.hits(y)).toBe(false);
        expect(w.blocks.size + y.inHand().length + out).toBe(given);
      }
      expect(given).toBeGreaterThan(60);
    }
  });

  it('puts a load on its way to a place that goes back on the tray', () => {
    const w = new Pad(), s = crane(1), y = new Yard(s);
    s.bays.slice(0, 6).forEach((b, i) => w.blocks.set(w.key(b.x, 0, b.z), 10 + i));
    run(y, w, 1);
    for (let i = 0; i < 9; i++) y.give(block(3));
    run(y, w, 60, [], () => { if (y.claw.length && y.r < -13 && y.looks.length === 8) { expect(y.emptyFrom(6, w)).toBe(true); y.resize(crane()); expect([y.claw.length, y.tray.length, y.r]).toEqual([0, 9, -12]); expect(w.hits(y)).toBe(false); } });
    expect(y.looks).toHaveLength(6);
    expect(w.blocks.size + y.inHand().length).toBe(15);
  });
});

describe('rail sections', () => {
  for (let q = 0; q < 4; q++) it(`lie against the far end up to 64 m, turned ${q} quarters`, () => {
    const b = new Base(), m = stand(b, (q * Math.PI) / 2);
    b.kit.rail = 13;
    for (let k = 0; k < 12; k++) lay(b, m);
    expect(b.kit.rail).toBe(1);
    expect([m.rails!.length, b.yards.get(m.id)!.looks.length]).toEqual([12, 30]);
    expect(planRail(b, beyond(m), 0, env()).why).toBe(LONGEST);
    expect(LONGEST).toContain('64 m');
  });

  it('are refused away from a crane, on ground that is not level, or with something in the way', () => {
    const b = new Base();
    expect(planRail(b, AIM, 0, env()).why).toBe(NO_CRANE);
    const m = stand(b);
    expect(planRail(b, { x: 0.5, y: 0, z: 10 }, 0, env()).why).toBe(NO_CRANE);
    expect(planRail(b, beyond(m), 0, env({ '0,-1,-15': 'part', '5,0,-17': 'full' })).why).toBe('Not level: dig 1, fill 1');
    expect(planRail(b, beyond(m), 0, env({ '2,0,-16': 'block' })).why).toBeNull();
    expect(planRail(b, beyond(m), 0, env({ '5,10,-16': 'full' })).why).toBe(PAD_HIGH);
    expect(planRail(b, beyond(m), 0, env({}, { short: () => 'None left' })).why).toBe('None left');
    b.add({ kind: 'storage', x: 0, y: 0.2, z: -16, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    expect(planRail(b, beyond(m), 0, env()).why).toBe('Blocked');
  });

  it('come off from the end once their two places are empty, back into the kit', () => {
    const b = new Base(), m = stand(b), had = b.kit.rail;
    lay(b, m);
    lay(b, m);
    expect(b.kit.rail).toBe(had - 2);
    const y = b.yards.get(m.id)!, w = new Pad();
    known(y, w);
    expect(takeBackRefusal(b, section(m, 0), FAR)).toBe(END_FIRST);
    expect(moveRefusal(b, section(m, 1), FAR)).toBe(RAIL_MOVE);
    w.blocks.set(w.key(-2, 0, -20), 3);
    y.emptyFrom(8, w);
    expect(takeBackRefusal(b, section(m, 1), FAR)).toBe(TOWERS_THERE);
    w.blocks.clear();
    y.emptyFrom(8, w);
    expect(takeBackRefusal(b, section(m, 1), FAR)).toBeNull();
    expect(b.takeBack(section(m, 1))).toEqual({ kind: 'rail', fromKit: true });
    expect([m.rails!.length, y.looks.length, b.kit.rail]).toEqual([1, 8, had - 1]);
    expect(b.modules).toContain(m);
  });

  it('are aimed at by their rails, each on its own', () => {
    const b = new Base(), m = stand(b);
    lay(b, m);
    lay(b, m);
    const at = (z: number) => pickPiece(b, { x: 5.5, y: 1.6, z: z + 0.5 }, { x: 0, y: -1, z: 0 }, 5);
    expect(at(-10)).toBeNull();
    expect([at(-15), at(-19)]).toMatchObject([{ section: 0 }, { section: 1 }]);
    expect(pieceKind(at(-19)!)).toBe('rail');
    const box = pieceBox(b, at(-19)!);
    expect([box.min.x, box.max.x, box.min.z, box.max.z]).toEqual([-5, 6, -21, -17]);
    // The tray and the post are the crane itself.
    const tray = pickPiece(b, { x: 0.5, y: 1.6, z: 0.5 }, { x: 0, y: -1, z: 0 }, 5)!;
    expect(tray).toMatchObject({ kind: 'module', module: { id: m.id } });
    expect(pieceKind(tray)).toBe('railcrane');
  });
});

describe('a rail crane in the base', () => {
  it('goes back into the kit with its sections, unless ore is in its bin', () => {
    const b = new Base(), m = stand(b), whole: Piece = { kind: 'module', module: m };
    lay(b, m);
    lay(b, m);
    const y = b.yards.get(m.id)!;
    y.bin.add({ kind: 'ore', slot: 1 }, 500);
    y.binBay = 0;
    expect(takeBackRefusal(b, whole, FAR)).toBe(EMPTY_BIN);
    y.bin.takeAt(0, 1);
    expect(takeBackRefusal(b, whole, FAR)).toBeNull();
    b.takeBack(whole);
    expect(b.kit).toEqual(STARTER_KIT);
    expect(b.yards.size).toBe(0);
  });

  it('moves at the length it has', () => {
    const b = new Base(), m = stand(b);
    lay(b, m);
    const kit = { ...b.kit }, was = JSON.stringify(b.toJSON());
    b.pickUp({ kind: 'module', module: m });
    expect(JSON.stringify(b.toJSON())).toBe(was);
    const p = planYard(b, { x: 30.5, y: 0, z: 0.5 }, Math.PI / 2, env(), 'railcrane', m.rails);
    expect(p.pad).toHaveLength(11 * 20);
    b.setDown(p);
    expect(b.modules[0]).toMatchObject({ kind: 'railcrane', x: 30.5, rails: [true] });
    expect([...b.yards.values()][0].looks).toHaveLength(8);
    expect(b.kit).toEqual(kit);
  });

  it('is saved with its sections and its load; older records have none, and a journey that buys its machines gets none free', () => {
    const b = new Base(), m = stand(b);
    lay(b, m);
    const y = b.yards.get(m.id)!;
    y.tray.push({ item: { kind: 'block', material: 3 }, out: false });
    y.bin.add({ kind: 'ore', slot: 2 }, 900);
    y.binBay = 7;
    const j = JSON.parse(JSON.stringify(b.toJSON())), c = Base.fromJSON(j);
    expect(c.toJSON()).toEqual(b.toJSON());
    expect(c.yards.get(m.id)!.spec).toBe(crane(1));
    expect(c.yards.get(m.id)!.binBay).toBe(7);
    for (const rails of [[], [1], new Array(13).fill(true), 2]) expect(() => Base.fromJSON({ ...j, modules: [{ ...j.modules[0], rails }] })).toThrow('Base is corrupt');
    const old = JSON.parse(JSON.stringify(new Base().toJSON()));
    delete old.kit.railcrane;
    delete old.kit.rail;
    expect([Base.fromJSON(old).kit.railcrane, Base.fromJSON(old).kit.rail]).toEqual([1, 6]);
    expect([Base.fromJSON({ ...old, gifts: false }).kit.railcrane, Base.fromJSON({ ...old, gifts: false }).kit.rail]).toEqual([0, 0]);
    expect([SMALL_KIT().railcrane, SMALL_KIT().rail, NO_KIT().rail]).toEqual([0, 0, 0]);
  });

  it('leaves the save of a tower arm as it was', () => {
    const b = new Base();
    b.build(planYard(b, AIM, 0, env()), true);
    expect(Object.keys(b.toJSON().modules[0])).toEqual(['id', 'kind', 'x', 'y', 'z', 'yaw', 'legs', 'fromKit']);
  });

  it('keeps decor off all of its pad', () => {
    expect(placementBox(planYard(new Base(), AIM, 0, env(), 'railcrane'))).toEqual({ x0: -5, x1: 6, z0: -13, z1: 3, y0: 0, y1: 19 });
    const b = new Base(), m = stand(b);
    expect(placementBox(planRail(b, beyond(m), 0, env()))).toEqual({ x0: -5, x1: 6, z0: -17, z1: -13, y0: 0, y1: 19 });
  });

  it('shows its two rows on its computer', () => {
    const b = new Base(), m = stand(b), v = yardView(b.yards.get(m.id)!, false, () => '', () => 0);
    expect(v.crane).toBe(true);
    expect(v.places).toHaveLength(6);
  });
});

describe('a rail crane on its belts', () => {
  for (const q of [0, 1, 2, 3]) it(`fills from a belt, is made longer, and sends back what is asked for, turned ${q} quarters`, () => {
    const base = new Base(), drops = new Drops((_x, y) => -y, 1.6), arms = new BaseArms([]), work = new YardWork(), grid = new Map<string, number>();
    const key = (p: Cell) => `${p.x},${p.y},${p.z}`, m = stand(base, (q * Math.PI) / 2), y = base.yards.get(m.id)!;
    const put = (x: number, z: number, dir: number) => { const c = toWorld(m, x, 0, z); base.addBelt({ x: c.x, y: 0, z: c.z, dir: ((dir + q) % 4) as 0, fromKit: true }); };
    for (let z = 8; z >= 2; z--) put(0, z, 2);
    for (let x = 2; x <= 3; x++) put(x, 0, 1);
    const bat = base.add({ kind: 'battery', x: 40, y: 0.2, z: 40, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    base.charge.set(bat.id, 20);
    base.addWire(m.id, bat.id);
    const g: YardGround = {
      blocks: { state: (x, cy, z) => grid.get(`${x},${cy},${z}`) ?? 0 }, natural: (_x, cy) => cy < 0, ready: () => true, surface: () => 0, bodies: [], wind: 0,
      setLayer: (at, mat) => (at.some((c) => grid.has(key(c))) ? false : (at.forEach((c, i) => grid.set(key(c), mat[i] + PLACED)), true)),
      takeLayer: (at) => (at.every((c) => grid.has(key(c))) ? (at.forEach((c) => grid.delete(key(c))), true) : false),
    };
    let fed = 0, off = 0;
    const go = (s: number, feed: number, material: number) => {
      for (let t = 0; t < s; t += 0.05) {
        base.step(0.05, 0, () => 0);
        arms.step(0.05, base, drops, () => false, () => 0, null);
        if (feed && !arms.net.taken(0)) {
          expect(arms.net.accept(drops.putHeld('block', material, 0, 0, arms.net.top(0, { x: 0, y: 0, z: 0 }), 77), 0, 77)).toBe(true);
          feed--;
          fed++;
        }
        work.step(0.05, base, arms.net, drops, g);
        const d = arms.net.endRider(8);
        if (d && arms.net.release(d, 78)) (drops.take(d.id), off++);
        expect(grid.size + y.inHand().length + drops.items.length + off).toBe(fed);
      }
    };
    go(60, 27, 3);
    expect(grid.size).toBe(27);
    lay(base, m);
    for (let i = 1; i <= 6; i++) go(25, 2, 10 + i);
    expect(y.looks[6].blocks).toBeGreaterThan(0);
    expect(grid.size).toBe(39);
    expect(work.hasOut(base, m.id)).toBe(true);
    expect(y.ask({ kind: 'block', material: 3 }, 9)).toBe(9);
    go(40, 0, 0);
    expect([off, grid.size]).toEqual([9, 30]);
  });
});

describe("a rail crane's model", () => {
  it('has its claw, its bridge and its rails where the crane has them, over every tower', () => {
    for (const n of [0, 3, 12]) {
      const mats = new ModelMaterials(), m = buildModule('railcrane', mats, undefined, n), v = m.yard as CraneModel, s = crane(n), y = new Yard(s);
      for (const b of [...s.bays, s.tray]) for (const h of [1.15, 6, 15.2]) {
        [y.a, y.r, y.h] = [b.x, b.z, h];
        poseYard(v, y, 0.1, () => 0x808080, mats);
        m.root.updateMatrixWorld(true);
        expect(v.claw.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(b.x, h, b.z))).toBeLessThan(1e-6);
        const box = new THREE.Box3().setFromObject(v.bridge);
        expect(box.min.z).toBeGreaterThanOrEqual(s.z0 - 0.5);
        expect(box.max.z).toBeLessThanOrEqual(s.z1 + 0.5);
        expect(box.max.y).toBeLessThanOrEqual(T.yard.crane.top);
      }
      // The beams pass over a full claw at its highest.
      const all = new THREE.Box3().setFromObject(m.root);
      expect(all.max.x).toBeLessThanOrEqual(5.6);
      expect(Math.abs(all.min.z - (s.z0 - 0.5))).toBeLessThan(0.15);
      m.root.traverse((c) => { if (c instanceof THREE.Mesh) expect(c.material).toBeInstanceOf(THREE.MeshStandardMaterial); });
    }
  });
});
