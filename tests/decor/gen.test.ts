import { describe, expect, it } from 'vitest';
import { GLASSY, GeoOut, LOOKS, LOOK_OF, SPHERES, detailOf, genPiece } from '../../src/decor/gen';
import { BOX, COLUMN, CONE, KIND, KINDS } from '../../src/decor/kinds';
import { BOX_W } from '../../src/decor/shape';
import { THEMES } from '../../src/decor/themes';

const outs = () => Array.from({ length: LOOKS }, () => new GeoOut());
const draw = (seed: number, kind: number, theme = 0, size = 1.5, side = 0, ax = { y: 0.5, z: 0.8 }) => {
  const o = outs();
  genPiece(seed, kind, theme, side, size, ax, false, o);
  return o;
};
/** Every vertex of every look. */
const verts = (o: GeoOut[]) => o.flatMap((g) => Array.from({ length: g.nv }, (_, v) => [g.pos[v * 3], g.pos[v * 3 + 1], g.pos[v * 3 + 2]]));
/** Whether a unit-space point is inside a unit solid shape, with a tolerance. */
function inside(prim: number, [x, y, z]: number[], tol = 0.02): boolean {
  const r = Math.hypot(x, z);
  if (y > 1 + tol) return false;
  if (prim === BOX) return Math.abs(x) <= 1 + tol && Math.abs(z) <= BOX_W + tol;
  if (prim === COLUMN || y < 0) return r <= 1 + tol;
  if (prim === CONE) return r <= 1 - y + tol;
  return Math.hypot(r, y) <= 1 + tol;
}
const PLAIN = KINDS.filter((k) => !k.rockLook).map((k) => k.id);
const ROCKS = KINDS.filter((k) => k.rockLook).map((k) => k.id);

describe('the shape generator (procedural decor design, 1 to 4)', () => {
  it('draws a crag as stacked layers of rock, each no wider than the one under it, its foot under the ground (mountain decor design, 4)', () => {
    for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 6; seed++) {
      const g = draw(seed, KIND.crag, t, 4)[LOOK_OF[KIND.crag]], n = g.nv / 8, bands = THEMES[KIND.crag][t].bands;
      expect(n === bands || n === bands + 1, `theme ${t} seed ${seed}: ${n} layers`).toBe(true);
      let wx = Infinity, wz = Infinity, top = -Infinity;
      for (let k = 0; k < n; k++) {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let v = k * 8; v < k * 8 + 8; v++) {
          x0 = Math.min(x0, g.pos[v * 3]);
          x1 = Math.max(x1, g.pos[v * 3]);
          y0 = Math.min(y0, g.pos[v * 3 + 1]);
          y1 = Math.max(y1, g.pos[v * 3 + 1]);
          z0 = Math.min(z0, g.pos[v * 3 + 2]);
          z1 = Math.max(z1, g.pos[v * 3 + 2]);
        }
        expect(x1 - x0).toBeLessThanOrEqual(wx + 1e-6);
        expect(z1 - z0).toBeLessThanOrEqual(wz + 1e-6);
        expect(y0).toBeCloseTo(k === 0 ? -0.3 : top, 5);
        wx = x1 - x0;
        wz = z1 - z0;
        top = y1;
      }
      expect(top).toBeCloseTo(1, 5);
    }
  });

  it('splits its unit spheres into 12, 42 and 162 vertices, every face outward', () => {
    expect(SPHERES.map((s) => [s.v.length / 3, s.t.length / 3])).toEqual([[12, 20], [42, 80], [162, 320]]);
    for (const s of SPHERES) for (let i = 0; i < s.t.length; i += 3) {
      const [a, b, c] = [s.t[i], s.t[i + 1], s.t[i + 2]].map((k) => [s.v[k * 3], s.v[k * 3 + 1], s.v[k * 3 + 2]]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      expect(n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2])).toBeGreaterThan(0);
    }
  });

  it('draws rocks with more detail as they grow: under 1 m, 1 to 3 m, 3 m and more', () => {
    expect([0.5, 2, 4].map(detailOf)).toEqual([0, 1, 2]);
    expect([0.5, 2, 4].map((s) => draw(1, KIND.rock, 1, s)[LOOK_OF[KIND.rock]].nv)).toEqual([12, 42, 162]);
  });

  it('grows the same piece from the same seed, and another from another seed', () => {
    for (const kind of [...ROCKS, ...PLAIN]) {
      const a = verts(draw(5, kind)), b = verts(draw(5, kind)), c = verts(draw(6, kind));
      expect(a).toEqual(b);
      expect(c).not.toEqual(a);
    }
  });

  it('keeps a rock look\'s extents within 65 to 125% of the axes its solid dome was set from', () => {
    for (const kind of ROCKS) for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 8; seed++) for (const size of [0.5, 2, 4]) {
      const ax = { y: 0.3 + 0.03 * seed, z: 0.6 + 0.03 * seed }, p = verts(draw(seed, kind, t, size, 0, ax)), want = [1, ax.y, ax.z];
      for (let i = 0; i < 3; i++) {
        const half = (Math.max(...p.map((q) => q[i])) - Math.min(...p.map((q) => q[i]))) / 2;
        expect(half, `kind ${kind} theme ${t} seed ${seed} size ${size} axis ${i}`).toBeGreaterThanOrEqual(0.65 * want[i]);
        expect(half, `kind ${kind} theme ${t} seed ${seed} size ${size} axis ${i}`).toBeLessThanOrEqual(1.25 * want[i]);
      }
    }
  });

  it('draws every plain kind inside its solid shape, its top near the solid\'s', () => {
    for (const kind of PLAIN) for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 8; seed++) {
      for (const side of kind === KIND.geode ? [0, 1] : [0]) for (const size of [0.5, 2, 4]) {
        const p = verts(draw(seed, kind, t, size, side));
        expect(p.every((q) => inside(KINDS[kind].prim, q)), `kind ${kind} theme ${t} seed ${seed} side ${side}`).toBe(true);
        expect(Math.max(...p.map((q) => q[1]))).toBeGreaterThanOrEqual(0.85);
      }
    }
  });

  it('keeps every concretion ball inside its solid over many seeds', () => {
    for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 1500; seed++) {
      const p = verts(draw(seed, KIND.concretion, t));
      expect(p.every((q) => inside(KINDS[KIND.concretion].prim, q)), `theme ${t} seed ${seed}`).toBe(true);
    }
  });

  it('builds the make-up from the theme: blades, crystals, balls', () => {
    for (let t = 0; t < 4; t++) for (let seed = 1; seed <= 10; seed++) {
      const ts = THEMES[KIND.iceSpike][t], blades = (draw(seed, KIND.iceSpike, t)[LOOK_OF[KIND.iceSpike]].nv - 17) / 5;
      expect(blades).toBeGreaterThanOrEqual(ts.parts[0]);
      expect(blades).toBeLessThanOrEqual(ts.parts[1]);
      const tg = THEMES[KIND.geode][t], gems = draw(seed, KIND.geode, t)[GLASSY].nv / 13;
      expect(gems).toBeGreaterThanOrEqual(tg.parts[0]);
      expect(gems).toBeLessThanOrEqual(tg.parts[1]);
      const tc = THEMES[KIND.concretion][t], balls = (draw(seed, KIND.concretion, t)[LOOK_OF[KIND.concretion]].nv - 17) / 12;
      expect(balls).toBeGreaterThanOrEqual(tc.parts[0]);
      expect(balls).toBeLessThanOrEqual(tc.parts[1]);
    }
  });

  it('gives some probes a solar wing and some an antenna, from their seed', () => {
    const wings = new Set<number>(), bodies = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const o = draw(seed, KIND.wreck);
      wings.add(o[GLASSY].nv);
      bodies.add(o[LOOK_OF[KIND.wreck]].nv);
    }
    expect([...wings].sort((a, b) => a - b)).toEqual([0, 8]);
    expect([...bodies].sort((a, b) => a - b)).toEqual([8, 24]);
  });

  it('paints surface detail into tone and accent: frost on ice tops, strata on pillars', () => {
    const ice = draw(3, KIND.iceBoulder, 2, 2)[LOOK_OF[KIND.iceBoulder]];
    let top = 0, low = 0;
    for (let v = 0; v < ice.nv; v++) {
      const y = ice.pos[v * 3 + 1];
      if (y > 0.3) top = Math.max(top, ice.acc[v]);
      if (y < 0) low = Math.max(low, ice.acc[v]);
    }
    expect(top).toBeGreaterThan(0.5);
    expect(low).toBeLessThan(0.2);
    const p = draw(3, KIND.pillar, 1, 5)[LOOK_OF[KIND.pillar]];
    expect(new Set(Array.from(p.tone.subarray(0, p.nv)).map((x) => x.toFixed(2))).size).toBeGreaterThan(1);
  });

  it('reuses its buffers once they have grown', () => {
    const o = outs();
    genPiece(1, KIND.rock, 0, 0, 4, { y: 0.5, z: 0.8 }, false, o);
    const buf = o[0].pos;
    for (const g of o) g.reset();
    genPiece(2, KIND.rock, 0, 0, 4, { y: 0.5, z: 0.8 }, false, o);
    expect(o[0].pos).toBe(buf);
  });

  const SIZES = [0.5, 2, 4];

  it('fills its solid near the ground: the widest vertex below y 0.3 reaches 0.8 (no walking into air)', () => {
    for (const kind of [...ROCKS, ...PLAIN]) for (let t = 0; t < 4; t++) for (const size of SIZES) for (let seed = 1; seed <= 6; seed++) {
      const p = verts(draw(seed, kind, t, size, 0, { y: 0.5, z: 1 })).filter((q) => q[1] < 0.3);
      const w = Math.max(...p.map((q) => Math.hypot(q[0], q[2])));
      expect(w, `kind ${kind} theme ${t} seed ${seed} size ${size}`).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('never makes a NaN or an infinite position or normal', () => {
    for (const kind of [...ROCKS, ...PLAIN]) for (let t = 0; t < 4; t++) for (const size of [0.1, ...SIZES]) for (let seed = 1; seed <= 5; seed++) {
      for (const g of draw(seed, kind, t, size)) {
        for (let i = 0; i < g.nv * 3; i++) {
          expect(Number.isFinite(g.pos[i]) && Number.isFinite(g.nrm[i]), `kind ${kind} theme ${t} seed ${seed}`).toBe(true);
        }
      }
    }
  });

  it('draws two seeds of one kind and theme visibly different: 5% of the unit size, RMS over the vertices', () => {
    for (const kind of [...ROCKS, ...PLAIN]) for (let t = 0; t < 4; t++) {
      let sum = 0;
      for (let seed = 1; seed <= 8; seed++) {
        const a = verts(draw(seed, kind, t, 2)), b = verts(draw(seed + 1000, kind, t, 2)), n = Math.min(a.length, b.length);
        let s2 = 0;
        for (let i = 0; i < n; i++) s2 += (a[i][0] - b[i][0]) ** 2 + (a[i][1] - b[i][1]) ** 2 + (a[i][2] - b[i][2]) ** 2;
        sum += Math.sqrt(s2 / n);
      }
      expect(sum / 8, `kind ${kind} theme ${t}`).toBeGreaterThanOrEqual(0.05);
    }
  });
});
