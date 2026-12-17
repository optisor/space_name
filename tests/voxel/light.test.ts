import { describe, expect, it } from 'vitest';
import { LightGrid, type LightWorld } from '../../src/voxel/light';

const CFG = { dayFall: 1 / 12, window: { x: 32, y: 32, z: 32, below: 16 }, recentre: { side: 4, up: 4 }, lampColor: 0, normalOffset: 0.5 };
const GROUND = 10; // flat ground: cells with iy < 10 are underground

function world() {
  const dug = new Set<string>(), placed = new Set<string>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const w: LightWorld & { dig(x: number, y: number, z: number): void; place(x: number, y: number, z: number): void } = {
    open: (x, y, z) => !placed.has(k(x, y, z)) && (y >= GROUND || dug.has(k(x, y, z))),
    ground: () => GROUND,
    dig: (x, y, z) => { dug.add(k(x, y, z)); placed.delete(k(x, y, z)); },
    place: (x, y, z) => { placed.add(k(x, y, z)); },
  };
  return w;
}
const lv = (d: number) => Math.round(255 * Math.max(0, 1 - d / 12)) / 255;

describe('LightGrid', () => {
  it('gives full daylight above the ground, none in solid ground, and 1 outside the window', () => {
    const w = world(), g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(5.5, 12.5, 5.5)).toBe(1);
    expect(g.day(5.5, 5.5, 5.5)).toBe(0);
    expect(g.day(500, 5, 500)).toBe(1);
    expect(g.lamp(5.5, 5.5, 5.5)).toBe(0);
  });

  it('fades down a shaft one twelfth a metre, to nothing 12 m in', () => {
    const w = world();
    for (let y = -4; y < GROUND; y++) w.dig(5, y, 5);
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    for (let d = 1; d <= 13; d++) expect(g.day(5.5, GROUND - d + 0.5, 5.5)).toBeCloseTo(lv(d), 5);
  });

  it('keeps fading along a tunnel from the shaft bottom, and takes the brighter of two ways', () => {
    const w = world();
    for (let y = 4; y < GROUND; y++) w.dig(5, y, 5);   // shaft 1: cells 9..4
    for (let x = 6; x <= 12; x++) w.dig(x, 4, 5);      // tunnel along x at y 4
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(9.5, 4.5, 5.5)).toBeCloseTo(lv(6 + 4), 5); // 6 down, 4 along
    for (let y = 4; y < GROUND; y++) w.dig(12, y, 5);  // shaft 2 over the tunnel's far end
    g.changed(12, 4, 5, 12, 9, 5);
    expect(g.day(11.5, 4.5, 5.5)).toBeCloseTo(lv(7), 5);  // now 6 down shaft 2, 1 along
    expect(g.day(7.5, 4.5, 5.5)).toBeCloseTo(lv(8), 5);   // shaft 1 is still the shorter way here
  });

  it('darkens what lies behind a block placed in the shaft mouth', () => {
    const w = world();
    for (let y = 2; y < GROUND; y++) w.dig(5, y, 5);
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(5.5, 6.5, 5.5)).toBeCloseTo(lv(4), 5);
    w.place(5, 9, 5);
    g.changed(5, 9, 5, 5, 9, 5);
    expect(g.day(5.5, 6.5, 5.5)).toBe(0);
    expect(g.day(5.5, 8.5, 5.5)).toBe(0);
  });

  it('lights cells near a new opening', () => {
    const w = world();
    for (let x = 3; x <= 9; x++) w.dig(x, 8, 5);       // a closed tunnel, 2 m down
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(6.5, 8.5, 5.5)).toBe(0);
    w.dig(6, 9, 5);
    g.changed(6, 9, 5, 6, 9, 5);
    expect(g.day(6.5, 8.5, 5.5)).toBeCloseTo(lv(2), 5);
    expect(g.day(9.5, 8.5, 5.5)).toBeCloseTo(lv(5), 5);
  });

  it('moves its window in steps and then matches a grid worked out fresh there', () => {
    const w = world();
    for (let y = 0; y < GROUND; y++) { w.dig(10, y, 5); w.dig(-3, y, 2); }
    for (let x = -3; x <= 14; x++) w.dig(x, 3, 5);
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.follow(5 + 3, 10, 5)).toBe(false);
    expect(g.follow(5 + 5, 10, 5)).toBe(true);           // past 4 m: one 4 m step along x
    expect(g.ox).toBe(5 - 16 + 4);
    expect(g.follow(9, 10 - 6, 5 - 7)).toBe(true);        // one axis per call
    expect(g.follow(9, 10 - 6, 5 - 7)).toBe(true);
    expect(g.follow(9, 10 - 6, 5 - 7)).toBe(false);
    const fresh = new LightGrid(w, CFG);
    fresh.reset(g.ox + 16, g.oy + 16, g.oz + 16);
    expect([fresh.ox, fresh.oy, fresh.oz]).toEqual([g.ox, g.oy, g.oz]);
    expect(Buffer.from(g.data).equals(Buffer.from(fresh.data))).toBe(true);
  });

  /** Daylight as the shader reads it: the texture's trilinear blend of cell centres, 0..1. */
  const filtered = (g: LightGrid, x: number, y: number, z: number) => {
    const u = x - g.ox - 0.5, v = y - g.oy - 0.5, t = z - g.oz - 0.5;
    const i = Math.floor(u), j = Math.floor(v), k = Math.floor(t), fx = u - i, fy = v - j, fz = t - k;
    const at = (a: number, b: number, c: number) => {
      const ca = Math.max(0, Math.min(g.sx - 1, a)), cb = Math.max(0, Math.min(g.sy - 1, b)), cc = Math.max(0, Math.min(g.sz - 1, c));
      return g.data[(ca + g.sx * (cb + g.sy * cc)) * 2] / 255;
    };
    let sum = 0;
    for (let n = 0; n < 8; n++) {
      const a = n & 1, b = (n >> 1) & 1, c = (n >> 2) & 1;
      sum += (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (c ? fz : 1 - fz) * at(i + a, j + b, k + c);
    }
    return sum;
  };

  it('reads full daylight on open ground through the texture blend, wherever the ground sits in its cell', () => {
    for (const ground of [9.7, 9.95, 10.3, 10.5]) {
      const w: LightWorld = { open: (_x, y) => y + 0.5 >= ground, ground: () => ground };
      const g = new LightGrid(w, CFG);
      g.reset(5, 10, 5);
      // The surface, read half a metre out along its upward normal, at points across a cell.
      for (const x of [5.1, 5.5, 5.9]) expect(filtered(g, x, ground + 0.5, 5.3)).toBeCloseTo(1, 5);
    }
  });

  it('keeps the unlit inside of a dark tunnel dark, and its closed walls next to it too', () => {
    const w = world();
    for (let x = 3; x <= 9; x++) w.dig(x, 6, 5);        // a closed tunnel, 4 m down
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(filtered(g, 6.5, 6.5, 5.5)).toBe(0);
    expect(filtered(g, 6.2, 6.1, 5.4)).toBe(0);
    expect(g.day(6.5, 7.5, 5.5)).toBe(0);               // the rock over it
  });

  it('gives a closed cell beside a lit one that lit level, the same after a change as fresh', () => {
    const w = world();
    for (let y = 4; y < GROUND; y++) w.dig(5, y, 5);
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(6.5, 9.5, 5.5)).toBeCloseTo(1, 5);      // under open sky
    expect(g.day(6.5, 6.5, 5.5)).toBeCloseTo(lv(4), 5);  // the shaft wall takes the shaft's level
    expect(g.day(5.5, 3.5, 5.5)).toBeCloseTo(lv(6), 5);  // the shaft floor
    w.place(5, 9, 5);
    g.changed(5, 9, 5, 5, 9, 5);
    expect(g.day(6.5, 6.5, 5.5)).toBe(0);
    const f = new LightGrid(w, CFG);
    f.reset(5, 10, 5);
    expect(Buffer.from(g.data).equals(Buffer.from(f.data))).toBe(true);
  });

  it('bumps its version on every change', () => {
    const w = world(), g = new LightGrid(w, CFG);
    g.reset(0, 10, 0);
    const v = g.version;
    g.changed(0, 5, 0, 0, 5, 0);
    expect(g.version).toBeGreaterThan(v);
  });

  function rough() {
    // Cliffy ground: height steps with x and z; tunnels cross the window edge.
    const dug = new Set<string>(), k = (x: number, y: number, z: number) => `${x},${y},${z}`;
    const h = (x: number, z: number) => 10 + 3 * Math.sin(Math.floor(x / 5) * 1.7 + Math.floor(z / 7) * 0.9);
    const w = {
      open: (x: number, y: number, z: number) => y + 0.5 >= h(x + 0.5, z + 0.5) || dug.has(k(x, y, z)),
      ground: h,
      dig: (x: number, y: number, z: number) => { dug.add(k(x, y, z)); },
    };
    for (let x = -40; x <= 60; x++) w.dig(x, 6, 3);
    for (let z = -40; z <= 60; z++) w.dig(2, 7, z);
    for (let y = 0; y < 14; y++) for (const [x, z] of [[-8, 3], [14, 3], [2, -9], [2, 20], [30, 3], [2, 40]]) w.dig(x, y, z);
    return w;
  }
  const same = (g: LightGrid, w: LightWorld) => {
    const f = new LightGrid(w, CFG);
    f.reset(g.ox + 16, g.oy + 16, g.oz + 16);
    expect([f.ox, f.oy, f.oz]).toEqual([g.ox, g.oy, g.oz]);
    expect(Buffer.from(g.data).equals(Buffer.from(f.data))).toBe(true);
  };

  it.each([
    [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0],
  ])('matches a fresh grid after window steps along (%i, %i, %i) from several starts', (ax, ay, az) => {
    for (const [sx, sy, sz] of [[2, 10, 3], [-5, 8, 12], [14, 12, -3], [20, 9, 25]]) {
      const w = rough(), g = new LightGrid(w, CFG);
      g.reset(sx, sy, sz);
      let x = sx, y = sy, z = sz;
      for (let n = 0; n < 4; n++) {
        x += ax * 6; y += ay * 6; z += az * 6;
        while (g.follow(x, y, z));
        same(g, w);
      }
    }
  });

  it('equals a fresh grid after digs, places and a change box straddling the window edge', () => {
    const w = rough(), g = new LightGrid(w, CFG);
    g.reset(2, 10, 3);
    const dig = (x: number, y: number, z: number) => { w.dig(x, y, z); g.changed(x, y, z, x, y, z); };
    dig(2, 5, 3); dig(2, 4, 3); dig(9, 6, 5);
    dig(2 - 16, 6, 3);                 // on the window's edge
    dig(2 + 15, 7, 3);                 // ~11 m from the shaft at x 14
    for (let y = 0; y < 10; y++) w.dig(2 - 17, y, 3 + 4);
    g.changed(2 - 18, 0, 3, 2 - 15, 9, 3 + 6); // box straddling the edge
    same(g, w);
  });
});
