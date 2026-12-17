import { describe, expect, it } from 'vitest';
import { LightGrid, type LightWorld } from '../../src/voxel/light';

const CFG = { dayFall: 1 / 12, window: { x: 32, y: 32, z: 32, below: 16 }, recentre: { side: 4, up: 4 }, lampColor: 0, normalOffset: 0.5, lampReach: 6 };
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

  /** Daylight (or, with ch 1, lamp light) as the shader reads it: the texture's trilinear blend of cell centres, 0..1. */
  const filtered = (g: LightGrid, x: number, y: number, z: number, ch = 0) => {
    const u = x - g.ox - 0.5, v = y - g.oy - 0.5, t = z - g.oz - 0.5;
    const i = Math.floor(u), j = Math.floor(v), k = Math.floor(t), fx = u - i, fy = v - j, fz = t - k;
    const at = (a: number, b: number, c: number) => {
      const ca = Math.max(0, Math.min(g.sx - 1, a)), cb = Math.max(0, Math.min(g.sy - 1, b)), cc = Math.max(0, Math.min(g.sz - 1, c));
      return g.data[(ca + g.sx * (cb + g.sy * cc)) * 2 + ch] / 255;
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

  it('gives a closed cell the least level of its open neighbours, or full daylight under open sky, the same after a change as fresh', () => {
    const w = world();
    for (let y = 4; y < GROUND; y++) w.dig(5, y, 5);
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(8.5, 9.5, 5.5)).toBeCloseTo(1, 5);      // under open sky only
    expect(g.day(6.5, 9.5, 5.5)).toBeCloseTo(1, 5);      // under open sky, beside the shaft's first metre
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
  const same = (g: LightGrid, w: LightWorld, lamps: readonly { x: number; y: number; z: number }[] = []) => {
    const f = new LightGrid(w, CFG);
    f.setLamps(lamps);
    f.reset(g.ox + 16, g.oy + 16, g.oz + 16);
    expect([f.ox, f.oy, f.oz]).toEqual([g.ox, g.oy, g.oz]);
    expect(Buffer.from(g.data).equals(Buffer.from(f.data))).toBe(true);
  };

  /** Lamps in the rough world's tunnels and shafts, one beyond the window's starting edge, and one shut in rock. */
  const LAMPS = [
    { x: 5, y: 6, z: 3 }, { x: 2, y: 7, z: 10 }, { x: -6, y: 6, z: 3 }, { x: 2, y: 7, z: -12 },
    { x: 14, y: 4, z: 3 }, { x: 2, y: 7, z: 24 }, { x: 9, y: 2, z: 9 }, { x: 30, y: 6, z: 3 },
  ];

  it.each([
    [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0],
  ])('matches a fresh grid after window steps along (%i, %i, %i) from several starts', (ax, ay, az) => {
    for (const [sx, sy, sz] of [[2, 10, 3], [-5, 8, 12], [14, 12, -3], [20, 9, 25]]) {
      const w = rough(), g = new LightGrid(w, CFG);
      g.reset(sx, sy, sz);
      g.setLamps(LAMPS);
      let x = sx, y = sy, z = sz;
      for (let n = 0; n < 4; n++) {
        x += ax * 6; y += ay * 6; z += az * 6;
        while (g.follow(x, y, z));
        same(g, w, LAMPS);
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

  it('equals a fresh grid with lamps after digs and changes near them', () => {
    const w = rough(), g = new LightGrid(w, CFG);
    g.reset(2, 10, 3);
    g.setLamps(LAMPS);
    const dig = (x: number, y: number, z: number) => { w.dig(x, y, z); g.changed(x, y, z, x, y, z); };
    dig(5, 5, 3); dig(5, 4, 3); dig(6, 4, 3); dig(3, 7, 9); dig(4, 7, 9); dig(4, 6, 9);
    dig(9, 3, 9); dig(9, 4, 9); dig(9, 5, 9); dig(9, 6, 8);
    dig(2 - 16, 6, 4);
    for (let x = -6; x <= -2; x++) w.dig(x, 5, 2);
    g.changed(-6, 5, 2, -2, 5, 2);
    expect(g.lamp(5.5, 4.5, 3.5)).toBeGreaterThan(0);  // lamp light reached the new digs
    same(g, w, LAMPS);
    g.setLamps(LAMPS.slice(2));
    same(g, w, LAMPS.slice(2));
  });

  describe('lamp light', () => {
    const room = () => {
      const w = world();
      for (let x = 5; x <= 12; x++) w.dig(x, 5, 5);      // a closed tunnel along x, 5 m down
      for (let x = 4; x <= 6; x++) w.dig(x, 5, 7);       // a closed tunnel beside it, behind a 1 m wall at z 6
      return w;
    };
    const near = (v: number, want: number) => expect(Math.abs(v - want)).toBeLessThanOrEqual(1 / 255 + 1e-9);

    it('lights its cell fully and fades along the tunnel, stopping at a 1 m wall', () => {
      const w = room(), g = new LightGrid(w, CFG);
      g.reset(5, 10, 5);
      g.setLamps([{ x: 5, y: 5, z: 5 }]);
      expect(g.lamp(5.5, 5.5, 5.5)).toBe(1);
      near(g.lamp(8.5, 5.5, 5.5), 1 - 3 / 6);
      expect(g.lamp(11.5, 5.5, 5.5)).toBe(0);
      expect(g.lamp(5.5, 5.5, 7.5)).toBe(0);
      expect(g.lamp(5.5, 5.5, 6.5)).toBe(0);              // the wall itself: its dark side is open and unlit
      for (const z of [6.9, 7.05, 7.3]) expect(filtered(g, 5.5, 5.5, z, 1)).toBe(0);
      expect(g.day(5.5, 5.5, 5.5)).toBe(0);               // daylight is not touched
    });

    it('lets no light through a blocked corner', () => {
      const w = world();
      w.dig(5, 5, 5); w.dig(6, 5, 6); w.dig(6, 6, 6);     // a diagonal and a corner off the lamp, faces closed
      const g = new LightGrid(w, CFG);
      g.reset(5, 10, 5);
      g.setLamps([{ x: 5, y: 5, z: 5 }]);
      expect(g.lamp(5.5, 5.5, 5.5)).toBe(1);
      expect(g.lamp(6.5, 5.5, 6.5)).toBe(0);
      expect(g.lamp(6.5, 6.5, 6.5)).toBe(0);
      w.dig(6, 5, 5); g.changed(6, 5, 5, 6, 5, 5);        // one face of the edge: still blocked
      near(g.lamp(6.5, 5.5, 6.5), 1 - 2 / 6);              // round the corner, 2 m
      w.dig(5, 5, 6); g.changed(5, 5, 6, 5, 5, 6);
      near(g.lamp(6.5, 5.5, 6.5), 1 - Math.SQRT2 / 6);
    });

    it('lets no light through a corner step with its face cells open but an edge cell closed', () => {
      const w = world();
      for (const [x, y, z] of [[5, 5, 5], [6, 5, 5], [5, 6, 5], [5, 5, 6], [6, 6, 5], [6, 5, 6], [6, 6, 6]]) w.dig(x, y, z);
      // (5, 6, 6), an edge cell of the corner step from (5, 5, 5) to (6, 6, 6), stays closed.
      const g = new LightGrid(w, CFG);
      g.reset(5, 10, 5);
      g.setLamps([{ x: 5, y: 5, z: 5 }]);
      near(g.lamp(6.5, 6.5, 6.5), 1 - (Math.SQRT2 + 1) / 6); // an edge step and a face step, not the corner step
      w.dig(5, 6, 6); g.changed(5, 6, 6, 5, 6, 6);
      near(g.lamp(6.5, 6.5, 6.5), 1 - Math.sqrt(3) / 6);
    });

    it('goes dark behind a block placed in its way, the same as fresh', () => {
      const w = room(), g = new LightGrid(w, CFG);
      g.reset(5, 10, 5);
      const lamps = [{ x: 5, y: 5, z: 5 }, { x: 12, y: 5, z: 5 }];
      g.setLamps(lamps);
      w.place(7, 5, 5);
      g.changed(7, 5, 5, 7, 5, 5);
      near(g.lamp(8.5, 5.5, 5.5), 1 - 4 / 6);              // only the far lamp now
      near(g.lamp(7.5, 5.5, 5.5), 1 - 4 / 6);              // the block: the darker of its open sides
      same(g, w, lamps);
    });

    it('adds lamps, held at 1', () => {
      const w = room(), g = new LightGrid(w, CFG);
      g.reset(5, 10, 5);
      g.setLamps([{ x: 5, y: 5, z: 5 }, { x: 12, y: 5, z: 5 }]);
      near(g.lamp(8.5, 5.5, 5.5), (1 - 3 / 6) + (1 - 4 / 6));
      g.setLamps([{ x: 5, y: 5, z: 5 }, { x: 6, y: 5, z: 5 }]);
      expect(g.lamp(5.5, 5.5, 5.5)).toBe(1);
      expect(g.lamp(6.5, 5.5, 5.5)).toBe(1);
      near(g.lamp(9.5, 5.5, 5.5), (1 - 4 / 6) + (1 - 3 / 6));
    });

    it('goes dark when the lamps are taken away', () => {
      const w = room(), g = new LightGrid(w, CFG);
      g.reset(5, 10, 5);
      g.setLamps([{ x: 5, y: 5, z: 5 }, { x: 12, y: 5, z: 5 }]);
      g.setLamps([]);
      for (let i = 1; i < g.data.length; i += 2) if (g.data[i] !== 0) throw new Error(`lamp byte ${i} is ${g.data[i]}`);
    });

    it('gets through a hole dug in the wall', () => {
      const w = room(), g = new LightGrid(w, CFG);
      g.reset(5, 10, 5);
      g.setLamps([{ x: 5, y: 5, z: 5 }]);
      w.dig(5, 5, 6);
      g.changed(5, 5, 6, 5, 5, 6);
      near(g.lamp(5.5, 5.5, 7.5), 1 - 2 / 6);
      near(g.lamp(4.5, 5.5, 7.5), 1 - 3 / 6);              // round the corner: the diagonal would cut the closed (4, 5, 6)
    });
  });

  it('reads full daylight on open ground over a shallow tunnel, sealed or open', () => {
    const ground = 9.7, dug = new Set<string>(), k = (x: number, y: number, z: number) => `${x},${y},${z}`;
    const w: LightWorld = { open: (x, y, z) => y + 0.5 >= ground || dug.has(k(x, y, z)), ground: () => ground };
    for (let x = 0; x <= 12; x++) { dug.add(k(x, 8, 3)); dug.add(k(x, 8, 8)); } // two tunnels under a 1 m roof
    dug.add(k(0, 9, 8));                                // the second opens to the sky at one end
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(5.5, 8.5, 8.5)).toBeGreaterThan(0);    // the open tunnel is lit
    for (const x of [3.1, 5.5, 8.9]) for (const z of [2.6, 3.5, 3.9, 7.6, 8.5, 8.9]) expect(filtered(g, x, ground + 0.5, z)).toBeCloseTo(1, 5);
  });

  it('leaves no glow on the dark side of a 1 m wall beside a lit shaft', () => {
    const w = world();
    for (let y = 4; y < GROUND; y++) w.dig(5, y, 5);   // a lit shaft, 6 m deep
    for (let z = 2; z <= 8; z++) w.dig(7, 4, z);       // a closed tunnel beside its bottom, behind the wall at x 6
    const g = new LightGrid(w, CFG);
    g.reset(5, 10, 5);
    expect(g.day(5.5, 4.5, 5.5)).toBeCloseTo(lv(6), 5);
    // The tunnel floor, read half a metre up, across its cell nearest the wall.
    for (const x of [7.02, 7.1, 7.3]) for (const z of [5.2, 5.5, 5.8]) expect(filtered(g, x, 4.5, z)).toBeLessThanOrEqual(1 / 255);
  });
});
