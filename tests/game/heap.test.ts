import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { chuteSpots, heapAt, heapHeight, heapLooked, heapNear, heapRadius, heapRocks, HeapRocks, heapsOf, outOfHeap, type Heap } from '../../src/game/heap';
import { decodeGround, encodeGround } from '../../src/game/journey';
import { throwToSpace } from '../../src/game/mothership';
import { groundOf, siteAt } from './journeyWorld';

const H = T.gear.heap;
function heap(x = 0, z = 0, tonnes = 6): Heap {
  const cargo = new Cargo(Infinity);
  for (let i = 0; i < tonnes; i++) cargo.add(i % 3 ? { kind: 'block', material: 4 } : { kind: 'ore', slot: 2 }, 1000);
  return { x, y: 10, z, cargo };
}

describe('a heap of thrown-out things', () => {
  it('grows with its mass, up to the widest drawn', () => {
    const r = [0, 100, 5000, 20000, 1e6].map(heapRadius);
    expect([...r].sort((a, b) => a - b)).toEqual(r);
    expect([r[0], r[4]]).toEqual(H.radius);
    expect(heapRocks(heap().cargo).length).toBeLessThan(heapRocks(heap(0, 0, 14).cargo).length);
  });

  it('is joined by what lands near its middle, not on another floor', () => {
    const a = heap(0, 0), b = heap(3, 0);
    expect(heapAt([a, b], 2, 10, 0)).toBe(b);
    expect(heapAt([a, b], 9, 10, 0)).toBeNull();
    expect(heapAt([a, b], 0, 20, 0)).toBeNull();
  });

  it('is at hand from its foot and opened by looking at it', () => {
    const h = heap(), r = heapRadius(6000), eye = { x: r + 1, y: 11.65, z: 0 };
    expect(heapNear([h], { x: r + 1, y: 10, z: 0 }, H.reach)).toBe(h);
    expect(heapNear([h], { x: r + 2, y: 10, z: 0 }, H.reach)).toBeNull();
    expect(heapLooked(h, eye, { x: -0.8, y: -0.6, z: 0 })).toBe(true);
    expect(heapLooked(h, eye, { x: 1, y: 0, z: 0 })).toBe(false);
  });

  it('puts somebody inside it out at its side, and leaves one on or beside it', () => {
    const h = heap(), r = heapRadius(6000) * H.firm;
    expect(outOfHeap(h, 0.2, 10, 0)!.x).toBeCloseTo(r);
    expect(outOfHeap(h, 0, 10, 0)).not.toBeNull();
    expect(outOfHeap(h, r + 0.1, 10, 0)).toBeNull();
    expect(outOfHeap(h, 0.2, 10 + heapHeight(6000), 0)).toBeNull();
  });

  it('lies first straight away from the loading port, clear of the ship', () => {
    const [s, ...more] = chuteSpots({ x: 100, z: 50, yaw: 0 }, 2);
    expect([s.x, s.z]).toEqual([100 - 2 - H.out, 50]);
    // A quarter turn: the port's side (+x) points to −z, so the chute's to +z.
    const t = chuteSpots({ x: 0, z: 0, yaw: Math.PI / 2 }, 2)[0];
    expect(t.x).toBeCloseTo(0);
    expect(t.z).toBeCloseTo(2 + H.out);
    for (const p of more) expect(Math.hypot(p.x - 100, p.z - 50)).toBeGreaterThan(2 + heapRadius(1e6) + 0.5);
  });

  it('shows the last rocks flying there, then lying still', () => {
    const h = heap(), v = new HeapRocks();
    expect(v.step(0.1, [])).toBe(false);
    expect(v.step(0.1, [h])).toBe(true);
    expect(v.step(0.1, [h])).toBe(false);
    const all = v.list.length;
    v.thrown(h, { x: 5, y: 12, z: 0 }, 6);
    expect(v.step(0.01, [h])).toBe(true);
    expect(v.list.length).toBeLessThan(all);
    for (let i = 0; i < 60; i++) v.step(0.05, [h]);
    expect(v.list.length).toBe(all);
    expect(v.step(0.1, [h])).toBe(false);
    // Gone when it is emptied.
    expect(v.step(0.1, [])).toBe(true);
    expect(v.list).toEqual([]);
  });

  it('is saved with its planet, and a ground without any still reads', () => {
    const g = { ...groundOf([siteAt(0, 0)]), heaps: [heap(7, 8)] }, back = decodeGround(encodeGround(g));
    expect(back.heaps).toHaveLength(1);
    expect(back.heaps![0]).toMatchObject({ x: 7, y: 10, z: 8 });
    expect(back.heaps![0].cargo.kg()).toBe(6000);
    expect(decodeGround(encodeGround(groundOf([siteAt(0, 0)]))).heaps).toBeUndefined();
    expect(() => heapsOf([{ x: 1, y: 2, z: NaN, cargo: new Cargo(1).toJSON() }])).toThrow();
  });
});

describe('throwing out in space', () => {
  const note = () => {
    const kids: { onclick: (() => void) | null }[] = [];
    return { kids, el: { textContent: '', append: (b: never) => kids.push(b), ownerDocument: { createElement: () => ({}) } } as unknown as HTMLElement };
  };
  it('takes all of it, and gives it back', () => {
    const c = new Cargo(5000), n = note();
    for (let i = 0; i < 4; i++) c.add({ kind: 'ore', slot: 1 }, 1000);
    throwToSpace(c, 0, n.el, () => {});
    expect(c.empty()).toBe(true);
    n.kids[0].onclick!();
    expect(c.kg()).toBe(4000);
    // Once only.
    n.kids[0].onclick!();
    expect(c.kg()).toBe(4000);
  });
  it('leaves equipment aboard', () => {
    const c = new Cargo(5000), n = note();
    c.add({ kind: 'item', id: 'charge' }, 2);
    throwToSpace(c, 0, n.el, () => {});
    expect([c.empty(), n.el.textContent]).toEqual([false, 'Equipment stays aboard.']);
  });
});
