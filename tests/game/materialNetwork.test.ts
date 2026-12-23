import { describe, expect, it } from 'vitest';
import { BaseArms } from '../../src/game/arms';
import { Base, linkBelts, type Dir } from '../../src/game/base';
import { BeltNet } from '../../src/game/belts';
import { builderScreenState, statusText } from '../../src/game/builderScreen';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { itemKg } from '../../src/game/mass';
import { YardWork, yardBelts, yardLine, type YardGround } from '../../src/game/yardWork';
import { planYard } from '../../src/game/yardPlan';
import { toWorld } from '../../src/game/yardPlace';
import { BRICK, GLASS, GRANITE, REGOLITH, SAND } from '../../src/geology/materials';
import { PLACED } from '../../src/voxel/blocks';
import { Drops } from '../../src/voxel/drops';

const DT = 0.05, far = { x: 500, y: 500, z: 500 };
const rock = (material: number) => ({ kind: 'block', material }) as const;

/** A base on flat ground at y 0, run as the game does, with every block counted at every step (a made block as the two it took). */
class World {
  base = new Base();
  drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
  arms = new BaseArms([]);
  work = new YardWork();
  readonly grid = new Map<string, number>();
  put = 0;
  /** Its builder is kept at a job that never ends, so what it is sent stays in its input. */
  busy = false;
  private readonly key = (p: { x: number; y: number; z: number }) => `${p.x},${p.y},${p.z}`;
  readonly ground: YardGround = {
    blocks: { state: (x, y, z) => this.grid.get(`${x},${y},${z}`) ?? 0 }, natural: (_x, y) => y < 0, ready: () => true, surface: () => 0, bodies: [], wind: 0,
    setLayer: (at, mat) => (at.some((c) => this.grid.has(this.key(c))) ? false : (at.forEach((c, i) => this.grid.set(this.key(c), mat[i] + PLACED)), true)),
    takeLayer: (at) => (at.every((c) => this.grid.has(this.key(c))) ? (at.forEach((c) => this.grid.delete(this.key(c))), true) : false),
  };
  constructor() {
    this.drops.setLife(Infinity);
  }
  belt(x: number, z: number, dir: Dir, n = 1, fork = false): number {
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir];
    let id = -1;
    for (let i = 0; i < n; i++) id = this.base.addBelt({ x: x + dx * i, y: 0, z: z + dz * i, dir, fromKit: true, ...(fork ? { fork: true } : {}) }).id;
    return id;
  }
  /** A storage unit whose arm takes from an end at (x, z), holding n blocks. */
  store(x: number, z: number, material = GRANITE, n = 0) {
    const m = this.base.add({ kind: 'storage', x: x - 3, y: 0.3, z: z - 2, yaw: 0, legs: [0.3, 0.3, 0.3, 0.3] });
    for (let i = 0; i < n; i++) this.base.stores.get(m.id)!.put.add(rock(material), itemKg(rock(material)));
    this.put += n;
    return m.id;
  }
  held(id: number, material = GRANITE): number {
    return this.base.stores.get(id)!.put.count(material);
  }
  /** Leaves room in a unit for n more granite. */
  leave(id: number, n: number): void {
    const s = this.base.stores.get(id)!, kg = itemKg(rock(GRANITE));
    while (s.put.limitKg - s.inKg() >= (n + 1) * kg) (s.put.add(rock(GRANITE), kg), this.put++);
  }
  builder(...queue: ('brick' | 'glass')[]): BuilderUnit {
    const u = new BuilderUnit(0, 0, 0, Math.PI);
    for (const r of queue) u.enqueue(r, 1);
    this.base.setBuilder(u);
    return u;
  }
  /** A powered yard whose tray is cells x −21..−19, z −1..1, with towers of the materials, 18 blocks each. */
  yard(...towers: number[]) {
    const p = planYard(this.base, { x: -19.5, y: 0, z: -3.5 }, 0, { world: (_x, y) => -y, lander: { x: 60, y: 0, z: 0 }, bodies: [], short: () => null, cell: (_x, y) => (y < 0 ? 'full' : 'open') });
    expect(p.why).toBeNull();
    this.base.build(p, true);
    const m = this.base.modules.find((o) => o.kind === 'yardarm')!, y = this.base.yards.get(m.id)!;
    towers.forEach((mat, t) => {
      const b = y.spec.bays[t];
      for (let i = 0; i < 18; i++) this.grid.set(this.key(toWorld(m, b.x - 1 + (i % 3), Math.floor(i / 9), b.z - 1 + (Math.floor(i / 3) % 3))), mat + PLACED);
      this.put += 18;
    });
    const bat = this.base.add({ kind: 'battery', x: -40, y: 0.2, z: 30, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    this.base.charge.set(bat.id, 20);
    this.base.addWire(m.id, bat.id);
    return { id: m.id, y, bat: bat.id };
  }
  /** Puts a block on metre 0's start if it is free. */
  feed(material = GRANITE): boolean {
    const net = this.arms.net;
    if (!net.length || net.taken(0)) return false;
    const d = this.drops.putHeld('block', material, 0, 0, net.top(0, { x: 0, y: 0, z: 0 }), 77);
    expect(net.accept(d, 0, 77)).toBe(true);
    this.put++;
    return true;
  }
  count(): number {
    const b = this.base, u = b.builder;
    let n = this.grid.size + this.drops.items.length;
    for (const y of b.yards.values()) n += y.inHand().length;
    // A block in a claw is a drop, counted there.
    for (const s of b.stores.values()) for (const st of s.put.stacks) n += st.count * (st.item.kind === 'block' && st.item.material === BRICK ? 2 : 1);
    if (u) {
      for (const st of u.input.put.stacks) n += st.count;
      for (const st of u.outbox.put.stacks) n += st.count * 2;
      n += (u.job && !this.busy ? 2 : 0) + 2 * (u.tray.brick + u.tray.glass);
    }
    for (const d of this.drops.items) if (d.kind === 'block' && (d.material === BRICK || d.material === GLASS)) n++;
    for (const y of b.yards.values()) for (const i of y.inHand()) if (i.kind === 'block' && i.material === BRICK) n++;
    for (const s of this.grid.values()) if (s === BRICK + PLACED) n++;
    return n;
  }
  run(seconds: number, each?: () => void): void {
    for (let t = 0; t < seconds; t += DT) {
      this.base.step(DT, 0, () => 0);
      this.arms.step(DT, this.base, this.drops, null, () => 0, null);
      this.work.step(DT, this.base, this.arms.net, this.drops, this.ground);
      const u = this.base.builder;
      if (u) u.step(DT, [u.input.put]);
      this.drops.step(DT, far);
      each?.();
      expect(this.count()).toBe(this.put);
    }
  }
  /** Saves and loads into new drops, as leaving the game and coming back does. */
  reload(): void {
    this.arms.keepRiders(this.base);
    this.base = Base.fromJSON(JSON.parse(JSON.stringify(this.base.toJSON())));
    const loose = this.drops.items.filter((d) => !d.held);
    expect(loose).toEqual([]);
    this.drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
    this.arms = new BaseArms([]);
    this.work = new YardWork();
    if (this.busy) this.hold();
  }
  hold(): void {
    this.busy = true;
    this.base.builder!.job = { recipe: 'glass', left: 1000 };
  }
}

/** A line along +x at z 20 to a fork at x 5: a store 6 m on (aside), and another 15 m on (ahead). */
function forked() {
  const w = new World();
  w.belt(0, 20, 1, 5);
  const fork = w.belt(5, 20, 1, 1, true);
  w.belt(5, 21, 0, 6);
  w.belt(6, 20, 1, 15);
  return { w, fork, near: w.store(5, 26), away: w.store(20, 20) };
}
const feeding = (w: World, n: number, material = GRANITE) => () => { if (n > 0 && w.feed(material)) n--; };

describe('the fork (material network)', () => {
  it('links to every belt that leads away from it, and is fed from any side', () => {
    const w = new World();
    w.belt(0, 0, 1, 2);
    w.belt(2, 0, 1, 1, true);
    w.belt(3, 0, 1);
    w.belt(2, 1, 0);
    w.belt(2, -1, 0);
    const l = linkBelts(w.base.belts);
    expect([l.next[1], l.next[2], l.next[5]]).toEqual([2, -1, 2]);
    expect([...l.exits.get(2)!].sort()).toEqual([3, 4]);
    const net = new BeltNet();
    net.rebuild(w.base.belts);
    expect([net.isEnd(2), net.isStart(3), net.isStart(5), net.isFork(2)]).toEqual([false, false, true, true]);
  });

  it('sends to a belt that starts beside it and leads off to a side, not to one another belt feeds', () => {
    const w = new World();
    w.belt(0, 0, 1, 1, true);
    w.belt(0, 1, 1, 2);
    w.belt(-1, -1, 1, 3);
    expect(linkBelts(w.base.belts).exits.get(0)).toEqual([1]);
  });

  it('stands level with a step up or down beside it', () => {
    const w = new World(), b = w.base;
    b.addBelt({ x: 0, y: 0, z: 0, dir: 1, fromKit: true });
    b.addBelt({ x: 1, y: 0, z: 0, dir: 1, fromKit: true, fork: true });
    b.addBelt({ x: 2, y: 1, z: 0, dir: 1, fromKit: true });
    b.addBelt({ x: 1, y: 0, z: 1, dir: 0, fromKit: true });
    const l = linkBelts(b.belts);
    expect(l.exits.get(1)).toEqual([3, 2]);
    expect([l.e1[0], l.e0[1], l.e1[1], l.e0[2], l.e0[3], l.e1[3]]).toEqual([1, 1, 1, 1, 1, 0]);
  });

  it('fills the store with the least belt to it, without a stop at the fork', () => {
    const { w, near, away } = forked();
    let stood = 0;
    w.run(40, () => {
      if (w.put < 3) w.feed();
      stood = Math.max(stood, w.arms.net.stillAt(5));
    });
    expect([w.held(near), w.held(away)]).toEqual([3, 0]);
    expect(stood).toBe(0);
  });

  it('skips a full store, and two blocks do not race for the last place', () => {
    const { w, near, away } = forked();
    w.leave(near, 1);
    const was = w.held(near);
    w.run(50, feeding(w, 4));
    expect([w.held(near) - was, w.held(away)]).toEqual([1, 3]);
  });

  it('waits with every store full, the belt behind it stopped, and goes on once there is room', () => {
    const { w, near, away } = forked();
    w.leave(near, 0);
    w.leave(away, 0);
    const was = w.held(near);
    w.run(20, feeding(w, 50));
    expect(w.arms.net.riders().map((r) => w.base.belts.findIndex((b) => b.id === r.id))).toEqual([0, 1, 2, 3, 4, 5]);
    w.base.stores.get(near)!.put.take(GRANITE);
    w.put--;
    w.run(15);
    expect(w.held(near)).toBe(was);
    expect(w.arms.net.taken(5)).toBe(true);
    expect(w.held(away)).toBeGreaterThan(0);
  });

  it('goes by mode, kind and priority before distance', () => {
    for (const [key, value, to] of [['mode', 'give', 'away'], ['mode', 'off', 'away'], ['takesIn', 'ore', 'away'], ['priority', 'low', 'away'], ['mode', 'take', 'near']] as const) {
      const f = forked();
      f.w.base.setSetting(f.near, key, value);
      f.w.run(30, feeding(f.w, 2));
      expect(f.w.held(f[to]), `${key} ${value}`).toBe(2);
    }
    const f = forked();
    f.w.base.setSetting(f.away, 'priority', 'high');
    f.w.run(30, feeding(f.w, 2));
    expect(f.w.held(f.away)).toBe(2);
  });

  it('looks through the forks after it, and round a loop once', () => {
    const w = new World();
    // Fork at x 5; ahead a second fork at x 9, whose side exit runs back into the line, and whose way ahead has the store.
    w.belt(0, 20, 1, 5);
    w.belt(5, 20, 1, 1, true);
    w.belt(6, 20, 1, 3);
    w.belt(9, 20, 1, 1, true);
    w.belt(9, 21, 0, 2);
    w.belt(9, 23, 3, 6);
    w.belt(3, 23, 2, 3);
    w.belt(10, 20, 1, 8);
    // A dead end aside of the first fork.
    w.belt(5, 19, 2, 4);
    const id = w.store(17, 20);
    w.run(40, feeding(w, 3));
    expect(w.held(id)).toBe(3);
  });

  it('gives an end nothing takes from only what has no store that way', () => {
    const w = new World();
    w.belt(0, 20, 1, 5);
    w.belt(5, 20, 1, 1, true);
    w.belt(6, 20, 1, 3);
    w.run(15, feeding(w, 2));
    expect(w.arms.net.taken(w.base.belts.length - 1)).toBe(true);
  });

  it('keeps every block when it is taken away, and through a save in the middle', () => {
    const { w, fork, near } = forked();
    w.run(7, feeding(w, 6));
    w.reload();
    w.run(1);
    const i = w.arms.net.indexOf(fork);
    if (i >= 0) w.arms.net.drop(i, w.drops);
    w.base.removeBelt(fork);
    w.run(10);
    expect(w.held(near)).toBeGreaterThan(0);
  });
});

describe('stores feed the builder (material network)', () => {
  /** The user's own layout: a yard's belt to the builder, and the builder's back to the yard. */
  function joined(...towers: number[]) {
    const w = new World(), yard = w.yard(...towers);
    w.belt(-18, 0, 1, 15);
    w.belt(-3, 2, 3, 18);
    return { w, ...yard };
  }

  it('sends four regolith for two bricks and no more', () => {
    const { w, y } = joined(REGOLITH), u = w.builder('brick', 'brick');
    w.hold();
    w.run(60);
    expect([u.input.put.count(REGOLITH), w.grid.size, y.inHand().length]).toEqual([4, 14, 0]);
    expect(yardLine(w.base, w.base.modules[0].id, () => '')).toEqual({ text: 'Waiting for blocks', warn: false });
  });

  it('builds from the towers and stacks the bricks back, through a save in the middle', () => {
    const { w, y, id } = joined(REGOLITH);
    w.builder();
    w.run(1);
    expect(w.arms.returns).toBe(true);
    w.base.builder!.enqueue('brick', 3, 'belt');
    w.run(22);
    w.reload();
    w.run(90);
    const bricks = [...w.grid.values()].filter((s) => s === BRICK + PLACED).length;
    expect([bricks, w.grid.size, w.base.yards.get(id)!.inHand().length]).toEqual([3, 15, 0]);
    expect(y).toBeDefined();
  });

  const stacked = (w: World): number => [...w.grid.values()].filter((s) => s === BRICK + PLACED).length;

  it('stacks back what was queued, and made, before there was a belt back', () => {
    const w = new World(), { id } = w.yard(REGOLITH);
    w.belt(-18, 0, 1, 15);
    const u = w.builder('brick', 'brick');
    w.run(60);
    expect([u.tray.brick, stacked(w)]).toEqual([2, 0]);
    u.enqueue('brick', 2);
    w.belt(-3, 2, 3, 18);
    w.run(90);
    expect([u.tray.brick, stacked(w), w.base.yards.get(id)!.inHand().length]).toEqual([0, 4, 0]);
  });

  it('keeps in the tray what you chose the tray for, through a save', () => {
    const { w } = joined(REGOLITH);
    w.builder().enqueue('brick', 1, 'keep');
    w.base.builder!.enqueue('brick', 1);
    w.run(60);
    w.reload();
    w.run(30);
    expect([w.base.builder!.tray.brick, stacked(w)]).toEqual([1, 1]);
    expect(w.base.builder!.takeAll(() => true)).toBe(1);
    expect([w.base.builder!.tray.brick, w.base.builder!.kept.brick]).toEqual([0, 0]);
  });

  it('sends blocks back while it still fetches, so a long queue does not pile them up', () => {
    const { w } = joined(REGOLITH), u = w.builder();
    u.enqueue('brick', 9);
    let most = 0;
    w.run(120, () => (most = Math.max(most, u.outbox.put.count(BRICK))));
    expect(most).toBeLessThanOrEqual(2);
  });

  it('sends the material it has most of among those the job takes', () => {
    const { w } = joined(SAND, REGOLITH), u = w.builder('brick');
    w.grid.forEach((v, k) => { if (v === SAND + PLACED && w.grid.size > 30 && k.includes(',1,')) (w.grid.delete(k), w.put--); });
    w.hold();
    w.run(45);
    expect([u.input.put.count(REGOLITH), u.input.put.count(SAND)]).toEqual([2, 0]);
  });

  it('stops when the queue is cleared, and lets your own request go first', () => {
    const { w, y } = joined(REGOLITH, GRANITE), u = w.builder('brick', 'brick', 'brick');
    w.hold();
    w.run(1);
    expect(y.request).toMatchObject({ builder: true, left: 6 });
    expect(y.ask({ kind: 'block', material: GRANITE }, 2)).toBe(2);
    expect(y.request).toEqual({ item: { kind: 'block', material: GRANITE }, left: 2 });
    w.run(25);
    expect(y.request === null || y.request.builder).toBe(true);
    u.clear();
    w.run(60);
    expect(y.request).toBeNull();
    expect(w.grid.size + u.input.put.count(REGOLITH)).toBe(34);
  });

  it('shares the job between a yard and a unit, with never a block too many, the nearer first', () => {
    const { w } = joined(REGOLITH), u = w.builder('brick', 'brick');
    w.hold();
    // Hand to hand: no belt at all, so before the yard.
    const near = w.store(-2, 7, REGOLITH, 3);
    w.run(80);
    expect(u.input.put.count(REGOLITH)).toBe(4);
    expect(w.held(near, REGOLITH)).toBe(0);
    expect(w.grid.size).toBe(17);
  });

  it('has a High store give before a nearer one, and an Only take or Off one give nothing', () => {
    const { w, id } = joined(REGOLITH), u = w.builder('brick');
    w.hold();
    const near = w.store(-2, 7, REGOLITH, 3);
    w.base.setSetting(id, 'priority', 'high');
    // Once the yard has read its towers.
    u.clear();
    w.run(2);
    u.enqueue('brick', 1);
    w.run(50);
    expect([u.input.put.count(REGOLITH), w.held(near, REGOLITH)]).toEqual([2, 3]);
    for (const mode of ['take', 'off']) {
      const o = joined(REGOLITH), v = o.w.builder('brick');
      o.w.base.setSetting(o.id, 'mode', mode);
      o.w.run(40);
      expect([v.input.put.count(REGOLITH), o.w.grid.size]).toEqual([0, 18]);
    }
  });

  it('is not held up by a store before it that has no power', () => {
    const { w, id, bat } = joined(REGOLITH), u = w.builder('brick');
    w.hold();
    const near = w.store(-2, 7, REGOLITH, 3);
    w.base.setSetting(id, 'priority', 'high');
    w.base.charge.set(bat, 0);
    w.run(30);
    expect([u.input.put.count(REGOLITH), w.held(near, REGOLITH)]).toEqual([2, 1]);
  });

  it('says what no store has', () => {
    const { w } = joined(GRANITE), u = w.builder('brick');
    w.run(10);
    expect(w.arms.missing()).not.toBeNull();
    const s = builderScreenState(u, [u.input.put], [], w.arms.fetching(), {}, w.arms.missing());
    expect(statusText(s)).toBe('No regolith, sand, talus or river gravel in any store · 1 queued');
    const none = new World();
    none.builder('brick');
    none.run(1);
    expect(none.arms.missing()).toBeNull();
  });

  it('takes a belt that starts alongside the tray and runs off as one out, and one that comes back as one in', () => {
    const w = new World(), { id } = w.yard();
    w.belt(-18, 1, 2, 12);
    expect(yardBelts(w.base)).toMatchObject({ ins: [], outs: [{ i: 0, id }] });
    const v = new World(), o = v.yard();
    v.belt(-18, 1, 2, 2);
    expect(yardBelts(v.base)).toMatchObject({ ins: [{ i: 1, id: o.id }], outs: [] });
  });

  it('sends on by a fork: the builder gets just what it lacks, the store the rest', () => {
    const w = new World(), u = w.builder('brick');
    w.hold();
    w.belt(-20, 0, 1, 8);
    w.belt(-12, 0, 1, 1, true);
    w.belt(-11, 0, 1, 8);
    w.belt(-12, 1, 0, 6);
    const id = w.store(-12, 6);
    w.run(50, feeding(w, 7, REGOLITH));
    expect([u.input.put.count(REGOLITH), w.held(id, REGOLITH)]).toEqual([2, 5]);
  });

  it('never puts a block sent for the builder into a store, through a save too', () => {
    const w = new World(), u = w.builder('brick', 'brick');
    w.hold();
    // The giving unit's arm reaches the line's start; the fork's near exit is another store.
    const from = w.store(-20, 0, REGOLITH, 6);
    w.belt(-20, 0, 1, 8);
    w.belt(-12, 0, 1, 1, true);
    w.belt(-11, 0, 1, 8);
    w.belt(-12, 1, 0, 6);
    const id = w.store(-12, 6);
    w.run(8);
    expect(w.arms.net.riders()[0]?.to).toBe(0);
    w.reload();
    w.run(50);
    expect([w.base.builder!.input.put.count(REGOLITH), w.held(from, REGOLITH), w.held(id, REGOLITH)]).toEqual([4, 2, 0]);
  });

  it('sends to the hold only with no store left, and an ordered item nowhere else', () => {
    const base = new Base(), hold = new Cargo(1e6), arms = new BaseArms([]), drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
    base.setPort({ kind: 'port', x: 0, y: 0, z: 0, yaw: 0 });
    const add = (x: number, z: number, dir: Dir, n: number, fork = false) => {
      for (let i = 0; i < n; i++) base.addBelt({ x: x + (dir === 1 ? i : 0), y: 0, z: z + (dir === 0 ? i : 0), dir, fromKit: true, ...(fork ? { fork } : {}) });
    };
    add(-16, 0, 1, 8);
    add(-8, 0, 1, 1, true);
    add(-7, 0, 1, 5);
    add(-8, 1, 0, 8);
    const at = { x: -11, y: 0.3, z: 6.5, yaw: 0, legs: [0.3, 0.3, 0.3, 0.3] };
    const store = base.stores.get(base.add({ kind: 'storage', ...at }).id)!.put;
    const from = base.add({ kind: 'storage', ...at, x: -18, z: 0 });
    base.stores.get(from.id)!.put.add(rock(REGOLITH), itemKg(rock(REGOLITH)));
    let n = 0;
    const run = (s: number, feed: number) => {
      for (let t = 0; t < s; t += DT) {
        arms.step(DT, base, drops, null, () => 0, hold);
        if (n < feed && !arms.net.taken(0)) (n++, arms.net.accept(drops.putHeld('block', GRANITE, 0, 0, { x: -15, y: 1, z: 0.5 }, 77), 0, 77));
      }
    };
    run(60, 5);
    expect([store.count(GRANITE), hold.count(GRANITE)]).toEqual([3, 2]);
    store.take(GRANITE);
    const ctx = { held: 1, kg: itemKg(rock(REGOLITH)), freeKg: 1e6, canSend: arms.canSend(from.id), unitName: 'Storage 2' };
    expect(base.orders.add(from.id, rock(REGOLITH), 1, ctx)).toBeNull();
    run(40, 5);
    expect([store.count(REGOLITH), hold.count(REGOLITH), base.orders.lines[0].aboard]).toEqual([0, 1, 1]);
  });
});
