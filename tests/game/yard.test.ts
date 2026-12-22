import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { SMALL_YARD, Yard, lookAt, yardRoom, type Cell, type YardItem, type YardWorld } from '../../src/game/yard';

/** A flat pad with open sky, its blocks in a map; `solid` is ground that is no block. */
class Pad implements YardWorld {
  blocks = new Map<string, number>();
  solid = new Set<string>();
  someone: Cell | null = null;
  wind = false;
  loaded = true;
  key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  ready = () => this.loaded;
  material = (x: number, y: number, z: number) => this.blocks.get(this.key(x, y, z)) ?? 0;
  open = (x: number, y: number, z: number) => y >= 0 && !this.blocks.has(this.key(x, y, z)) && !this.solid.has(this.key(x, y, z));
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
  hill = 0;
  rim = () => this.hill;
  fill(bay: number, m: number, h: number): void {
    const b = SMALL_YARD.bays[bay];
    for (let y = 0; y < h; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) this.blocks.set(this.key(b.x + x, y, b.z + z), m);
  }
}
const block = (material: number): YardItem => ({ kind: 'block', material });
const ore = (slot: number, tonnes = 1): YardItem => ({ kind: 'ore', slot, material: 0, tonnes });
/** Runs s seconds, giving what `feed` lists as fast as the tray takes it, one a second at most. */
function run(y: Yard, w: Pad, s: number, feed: YardItem[] = [], each?: () => void): void {
  let since = 1;
  for (let t = 0; t < s; t += 0.05) {
    since += 0.05;
    if (feed.length && since >= 1 - 1e-9 && y.accepts(feed[0])) (y.give(feed.shift()!), (since = 0));
    y.step(0.05, w, true, true);
    each?.();
  }
}

describe('the small yard', () => {
  it('has seven places on an 11 m pad and room for 1890 blocks', () => {
    expect(SMALL_YARD.half).toBe(5);
    expect(SMALL_YARD.bays).toHaveLength(7);
    expect(yardRoom(SMALL_YARD)).toBe(1890);
    expect(SMALL_YARD.bays).not.toContainEqual(SMALL_YARD.tray);
  });

  it('makes a 3 × 3 × 3 cube of 27 blocks of one material', () => {
    const w = new Pad(), y = new Yard();
    run(y, w, 90, Array.from({ length: 27 }, () => block(3)));
    expect(w.blocks.size).toBe(27);
    const l = lookAt(SMALL_YARD.bays[0], 30, w);
    expect(l.heights).toEqual(new Array(9).fill(3));
    expect(l.own).toBe(3);
  });

  it('keeps up with a full belt near the ground', () => {
    const w = new Pad(), y = new Yard(), feed = Array.from({ length: 200 }, () => block(3));
    run(y, w, 100, feed);
    // A block a second went in, but for a few at the start.
    expect(200 - feed.length).toBeGreaterThanOrEqual(90);
  });

  it('waits for its mast to grow before the claw climbs past it, as over old tall towers', () => {
    const w = new Pad(), y = new Yard(), feed = Array.from({ length: 9 }, () => block(3));
    w.fill(0, 4, 30);
    run(y, w, 90, feed, () => expect(y.h + T.yard.shoulder).toBeLessThanOrEqual(y.mast + 1e-9));
    expect(w.blocks.size).toBe(279);
    // The towers dug away while the claw is up: it still finishes.
    y.give(block(3));
    run(y, w, 8, []);
    w.blocks.clear();
    run(y, w, 90, []);
    expect(w.blocks.size).toBe(1);
    expect(y.mast).toBeLessThan(9);
  });

  it('gives each material its own tower in one trip, and the last place takes the rest mixed', () => {
    const w = new Pad(), y = new Yard();
    run(y, w, 400, Array.from({ length: 27 }, (_, i) => block(1 + (i % 9))));
    expect(w.blocks.size).toBe(27);
    const kinds = SMALL_YARD.bays.map((b) => [...lookAt(b, 30, w).counts.keys()].sort());
    expect(kinds.filter((k) => k.length === 1)).toHaveLength(6);
    expect(kinds.filter((k) => k.length === 3)).toHaveLength(1);
  });

  it('puts a layer that is not full away once nothing more comes', () => {
    const w = new Pad(), y = new Yard();
    run(y, w, 20, [block(4), block(4)]);
    expect(w.blocks.size).toBe(2);
    expect(y.tray).toHaveLength(0);
  });

  it('fills a hole dug in the top first, and counts blocks you put there', () => {
    const w = new Pad(), y = new Yard(), b = SMALL_YARD.bays[0];
    w.fill(0, 3, 2);
    w.blocks.delete(w.key(b.x, 1, b.z));
    run(y, w, 20, [block(3)]);
    expect(w.material(b.x, 1, b.z)).toBe(3);
    expect(y.blocks).toBe(18);
  });

  it('stops at the height limit and under a roof', () => {
    const w = new Pad(), y = new Yard();
    for (let i = 0; i < 7; i++) w.fill(i, 3, 30);
    run(y, w, 1);
    expect(y.accepts(block(3))).toBe(false);
    expect(y.refused).toEqual({ kind: 'block', material: 3 });
    const r = new Pad(), b = SMALL_YARD.bays[0];
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) r.solid.add(r.key(b.x + x, 5, b.z + z));
    expect(lookAt(b, 30, r).roofs).toEqual(new Array(9).fill(5));
  });

  it('puts ore of every kind in one bin and gives it back by kind', () => {
    const w = new Pad(), y = new Yard();
    run(y, w, 40, [ore(1, 2), ore(2, 1), block(3)]);
    expect(y.bin.kg()).toBeCloseTo(3000);
    expect(w.blocks.size).toBe(1);
    expect(y.ask({ kind: 'ore', slot: 1 }, 5)).toBe(1);
    run(y, w, 30);
    expect(y.leaving()).toMatchObject({ kind: 'ore', slot: 1, tonnes: 2 });
  });
});

describe('asking a yard for blocks', () => {
  it('brings the number asked for from the top, a layer at a time', () => {
    const w = new Pad(), y = new Yard();
    w.fill(0, 3, 3);
    run(y, w, 0.1);
    expect(y.ask({ kind: 'block', material: 3 }, 12)).toBe(12);
    let out = 0;
    run(y, w, 60, [], () => { if (y.leaving()) (y.sent(), out++); });
    expect(out).toBe(12);
    expect(w.blocks.size).toBe(15);
    expect(lookAt(SMALL_YARD.bays[0], 30, w).top).toBe(2);
    expect(y.request).toBeNull();
  });

  it('takes nothing in while it sends, and what waited on the tray is put away first', () => {
    const w = new Pad(), y = new Yard();
    w.fill(0, 3, 1);
    run(y, w, 0.1);
    y.give(block(4));
    y.ask({ kind: 'block', material: 3 }, 9);
    expect(y.accepts(block(3))).toBe(false);
    run(y, w, 40);
    expect(y.tray.map((t) => t.out)).toEqual(new Array(9).fill(true));
    expect([...w.blocks.values()]).toEqual([4]);
  });

  it('asks a mixed tower only for its top layer', () => {
    const w = new Pad(), y = new Yard(), b = SMALL_YARD.bays[0];
    w.fill(0, 3, 2);
    w.blocks.set(w.key(b.x, 2, b.z), 5);
    run(y, w, 0.1);
    expect(y.holds()).toEqual([{ item: { kind: 'block', material: 3 }, count: 18, ready: 0 }, { item: { kind: 'block', material: 5 }, count: 1, ready: 1 }]);
    expect(y.ask({ kind: 'block', material: 3 }, 9)).toBe(0);
  });

  it('stops after the layer in the claw when cancelled', () => {
    const w = new Pad(), y = new Yard();
    w.fill(0, 3, 4);
    run(y, w, 0.1);
    y.ask({ kind: 'block', material: 3 }, 36);
    while (!y.claw.length) y.step(0.05, w, true, true);
    y.cancel();
    let out = 0;
    run(y, w, 60, [], () => { if (y.leaving()) (y.sent(), out++); });
    expect(out).toBe(9);
    expect(w.blocks.size).toBe(27);
  });
});

describe('a yard loses nothing', () => {
  it('has every block somewhere at every step, through saves, power cuts, requests and cancels', () => {
    const w = new Pad();
    let y = new Yard(), given = 0, out = 0, seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 24000; i++) {
      const it: YardItem = rnd() < 0.15 ? ore(1 + Math.floor(rnd() * 3), 0.5) : block(1 + Math.floor(rnd() * 10));
      if (rnd() < 0.05 && y.accepts(it)) (y.give(it), given++);
      if (rnd() < 0.05 && y.leaving()) (y.sent(), out++);
      if (rnd() < 0.001) { const h = y.holds(); if (h.length) y.ask(h[Math.floor(rnd() * h.length)].item, 1 + Math.floor(rnd() * 30)); }
      if (rnd() < 0.0005) y.cancel();
      if (rnd() < 0.001) y = Yard.fromJSON(JSON.parse(JSON.stringify(y.toJSON(1))));
      y.step(0.05, w, rnd() > 0.05, i % 3000 > 200);
      const bin = y.bin.stacks.reduce((n, s) => n + s.count, 0);
      if (w.blocks.size + bin + y.inHand().length + out !== given) throw new Error(`step ${i}: ${w.blocks.size} + ${bin} + ${y.inHand().length} + ${out} != ${given}`);
    }
    expect(given).toBeGreaterThan(200);
    expect(out).toBeGreaterThan(20);
  });

  it('refuses a corrupt record', () => {
    const j = new Yard().toJSON(1);
    expect(() => Yard.fromJSON({ ...j, binBay: 9 })).toThrow();
    expect(() => Yard.fromJSON({ ...j, tray: [{ item: { kind: 'block', material: -1 }, out: false }] })).toThrow();
  });
});

describe("the arm's way", () => {
  it('never carries its load through a tower, however tall', () => {
    const w = new Pad(), y = new Yard();
    for (let i = 0; i < 6; i++) w.fill(i, 3 + i, [29, 3, 17, 0, 24, 9][i]);
    const inTower = (): boolean => {
      const x = Math.sin(y.a) * y.r, z = Math.cos(y.a) * y.r;
      return SMALL_YARD.bays.some((b, i) => Math.abs(b.x - x) < 3 - 1e-6 && Math.abs(b.z - z) < 3 - 1e-6 && y.h - 1 < y.looks[i].top - (y.claw.length ? 1 : 0) - 1e-6 && y.h < y.looks[i].top);
    };
    let bad = 0;
    run(y, w, 200, Array.from({ length: 40 }, (_, i) => block(3 + (i % 6))), () => { if (y.known && inTower()) bad++; });
    expect(bad).toBe(0);
    expect(y.mast).toBeGreaterThan(29);
  });

  it('waits for you to step out from under it, and in a storm starts nothing', () => {
    const w = new Pad(), y = new Yard(), b = SMALL_YARD.bays[0];
    w.someone = { x: b.x + 0.5, y: 0, z: b.z + 0.5 };
    run(y, w, 30, [block(3)]);
    expect(w.blocks.size).toBe(0);
    expect(y.doing).toBe('body');
    w.someone = null;
    run(y, w, 10);
    expect(w.blocks.size).toBe(1);
    w.wind = true;
    y.give(block(3));
    run(y, w, 20);
    expect(w.blocks.size).toBe(1);
    expect(y.doing).toBe('storm');
  });

  it('turns over a hill beside its pad, and folds in over its foot in a storm', () => {
    const w = new Pad(), y = new Yard();
    w.hill = 12;
    let turned = Infinity, was = 0;
    run(y, w, 30, [block(3)], () => { if (y.a !== was) (turned = Math.min(turned, y.h), was = y.a); });
    expect(turned).toBeGreaterThan(13);
    w.wind = true;
    run(y, w, 10);
    expect(y.doing).toBe('storm');
    expect(y.r).toBe(2);
    w.wind = false;
    run(y, w, 10);
    expect(y.r).toBe(4);
    expect(y.doing).toBe('idle');
  });

  it('stands still without power, and while its ground is not loaded', () => {
    const w = new Pad(), y = new Yard();
    y.give(block(3));
    for (let i = 0; i < 400; i++) y.step(0.05, w, true, false);
    expect(y.doing).toBe('noPower');
    expect(y.wants).toBe(true);
    expect(y.h).toBe(T.yard.rest);
    w.loaded = false;
    y.step(0.05, w, true, true);
    expect(y.doing).toBe('far');
  });
});
