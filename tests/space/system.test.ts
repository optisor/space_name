import { describe, expect, it } from 'vitest';
import { ahead, coast, newAhead, pull } from '../../src/space/orbit';
import { bodyOf, makeBodies, orbitR, posAt, SUN, velAt, type P3 } from '../../src/space/system';
import { makeSystem } from '../../src/sky/system';

const v3 = (): P3 => ({ x: 0, y: 0, z: 0 }), B = makeBodies();
const apart = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('the first system', () => {
  it('holds the seven worlds and a station, with names that tell them apart', () => {
    expect(B.map((b) => b.id).sort()).toEqual(['asteroid-1003', 'giant-1004', 'giant-7', 'ice-1005', 'moon-1001', 'station', 'storm-1002', 'storm-8']);
    expect(new Set(B.map((b) => b.name)).size).toBe(8);
  });
  it('gives every other planet file a place of its own, always the same', () => {
    const a = makeBodies(['moon-55', 'ice-9', 'moon-1001', 'bad-1']), b = makeBodies(['ice-9', 'moon-55']);
    expect(a.map((k) => [k.id, k.r])).toEqual(b.map((k) => [k.id, k.r]));
    expect(a.length).toBe(10);
  });
  it('never lets two worlds, or a world and the station, come near each other', () => {
    const p = v3(), q = v3();
    for (let t = 0; t < 200000; t += 370) for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) {
      expect(apart(posAt(B[i], t, p), posAt(B[j], t, q))).toBeGreaterThan(B[i].R + B[j].R + 20);
    }
  });
  it('moves each at the speed it says', () => {
    const p = v3(), q = v3(), v = v3();
    for (const b of B) {
      posAt(b, 1000, p);
      posAt(b, 1000.01, q);
      velAt(b, 1000.005, v);
      expect(apart({ x: (q.x - p.x) / 0.01, y: (q.y - p.y) / 0.01, z: (q.z - p.z) / 0.01 }, v)).toBeLessThan(1e-6);
    }
  });
  it('turns the calm moon round once in its own day, so its parent stands still in its sky', () => {
    const m = bodyOf(B, 'moon-1001')!;
    expect(Math.abs((2 * Math.PI) / m.w / makeSystem(1001, 'moon').dayLength - 1)).toBeLessThan(2e-3);
  });
  it('has the sun one unit away in direction', () => expect(Math.hypot(SUN.x, SUN.y, SUN.z)).toBeCloseTo(1, 9));
});

describe('flying free', () => {
  it('stays on its circle round every world for ten minutes with the engine off', () => {
    for (const b of B) {
      if (!b.R) continue;
      const r = b.R * 1.55, p = posAt(b, 0, v3()), v = velAt(b, 0, v3()), g = v3();
      p.x += r;
      v.z += Math.sqrt(b.mu / r);
      // The asteroid holds on so weakly, and the storm world of the second giant is so near it, that she is drawn away.
      if (b.type === 'asteroid' || b.id === 'storm-8') continue;
      for (let t = 0; t < 600; t += 0.25) coast(B, p, v, t, 0.25);
      const d = apart(p, posAt(b, 600, g));
      expect(d, b.id).toBeGreaterThan(b.R);
      expect(d, b.id).toBeLessThan(b.R * 2.6);
    }
    expect(orbitR(bodyOf(B, 'moon-1001')!)).toBeGreaterThan(17);
  });
  it('pulls towards the nearest world', () => {
    const m = bodyOf(B, 'giant-7')!, p = posAt(m, 0, v3());
    p.x += 60;
    expect(pull(B, p, 0, v3()).x).toBeLessThan(-0.002);
  });
  it('goes the way the map draws', () => {
    const s = bodyOf(B, 'station')!, m = bodyOf(B, 'moon-1001')!, p = posAt(s, 500, v3()), v = velAt(s, 500, v3());
    p.x += 20;
    v.x += 0.9;
    v.z += 0.4;
    const w = ahead(B, p, v, 500, m, 1500, newAhead());
    expect(w.hit).toBeNull();
    let t = 0;
    for (; t < w.at - 1e-6; t += 0.25) coast(B, p, v, 500 + t, 0.25);
    expect(apart(p, w.ship)).toBeLessThan(1.5);
  });
  it('sees a world the way ends on', () => {
    const g = bodyOf(B, 'giant-1004')!, s = bodyOf(B, 'station')!, p = posAt(s, 0, v3());
    const w = ahead(B, p, { x: -0.5, y: 0, z: 0 }, 0, g, 1500, newAhead());
    expect(w.hit).toBe(g);
    expect(w.hitIn).toBeLessThan(300);
  });
});
