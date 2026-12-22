import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField, type DecorHit } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { BIG, ID_SPAN, SMALL, WRECK_BASE, scatterSquare, squareOf, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, LIFT, R, STRIDE, X, Y, Z } from '../../src/decor/shape';
import { DecorState } from '../../src/decor/state';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const world = (over: Partial<DecorWorld> = {}): DecorWorld => ({
  seed: 11, typeId: 'storm', size: 4000, style: WORLD_LOOKS.storm.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [], ...over,
});

/** The field round (1010, 1010), and its tallest piece there. */
function setup(): { f: DecorField; id: number } {
  const f = new DecorField(world());
  f.want(1010, 1010, 0);
  const sq = squareOf(f.world, 50, 50), { data, ids } = f.liveSquare(50, 50, BIG);
  let best = 0;
  for (let i = 1; i < ids.length; i++) if (data[i * STRIDE + H] > data[best * STRIDE + H]) best = i;
  expect(Math.floor(ids[best] / ID_SPAN)).toBe(sq);
  return { f, id: ids[best] };
}
const mid = (f: DecorField, id: number) => {
  f.locate(id);
  const a = f.arr, o = f.off;
  return { x: a[o + X], y: a[o + Y] + a[o + LIFT] + a[o + H] / 2, z: a[o + Z], top: a[o + Y] + a[o + LIFT] + a[o + H], r: a[o + R] };
};

describe('DecorField (surface decor design, 1, 4 and 11)', () => {
  it('grows a broken vent back after a day on the planet, its spot stopped meanwhile (procedural decor design, 6)', () => {
    const w = world({ typeId: 'giant', style: WORLD_LOOKS.giant.rocks, pads: [{ x: 1000, z: 1000, radius: 6 }] });
    const f = new DecorField(w), out: number[] = [], back: number[] = [];
    for (let x = 860; x <= 1140; x += 20) for (let z = 860; z <= 1140; z += 20) f.liveSquare(Math.floor(x / 20), Math.floor(z / 20), BIG);
    const id = f.ventsNear(1000, 1000, 300, out)[0];
    f.locate(id);
    const x = f.arr[f.off + X], y = f.arr[f.off + Y], z = f.arr[f.off + Z];
    f.want(x, z, 0);
    f.onReturn = (x0, z0, x1, z1) => back.push(x0, z0, x1, z1);
    f.breakGroup(id);
    expect(f.live(id)).toBe(false);
    expect(f.state.ventStopped(x + 1, z, T.decor.vent.snap)).toBe(true);
    f.tick(T.decor.vent.regrow - 1);
    expect(f.live(id)).toBe(false);
    f.tick(2);
    expect(f.live(id)).toBe(true);
    expect(f.solidAt(x, y + 0.1, z)).toBe(true);
    expect(f.state.ventStopped(x, z, T.decor.vent.snap)).toBe(false);
    expect(back).toHaveLength(4);
  });

  it('keeps a due vent broken while someone stands in it, and looks at nothing before it is due (procedural decor design, 6)', () => {
    const w = world({ typeId: 'giant', style: WORLD_LOOKS.giant.rocks, pads: [{ x: 1000, z: 1000, radius: 6 }] });
    const f = new DecorField(w), out: number[] = [];
    for (let x = 860; x <= 1140; x += 20) for (let z = 860; z <= 1140; z += 20) f.liveSquare(Math.floor(x / 20), Math.floor(z / 20), BIG);
    const id = f.ventsNear(1000, 1000, 300, out)[0];
    f.locate(id);
    f.want(f.arr[f.off + X], f.arr[f.off + Z], 0);
    f.breakGroup(id);
    let asked = 0, standing = true;
    const blocked = () => { asked++; return standing; };
    f.tick(T.decor.vent.regrow - 5, blocked);
    f.tick(1, blocked);
    expect(asked).toBe(0);
    f.tick(10, blocked);
    expect(asked).toBe(1);
    expect(f.live(id)).toBe(false);
    f.tick(1, blocked);
    expect(asked).toBe(1);
    standing = false;
    f.tick(T.decor.vent.retry, blocked);
    expect(f.live(id)).toBe(true);
  });

  it('finds the groups a box or a blast reaches, and how tall each stands (procedural decor design, 5)', () => {
    const { f, id } = setup(), m = mid(f, id), g = f.groupOf(id), out: number[] = [];
    expect(f.touching(m.x - 0.1, m.y, m.z - 0.1, m.x + 0.1, m.y + 0.1, m.z + 0.1, out)).toContain(g);
    expect(f.touching(m.x - 0.1, m.top + 2, m.z - 0.1, m.x + 0.1, m.top + 3, m.z + 0.1, out)).not.toContain(g);
    expect(f.blast(m.x + m.r + 1, m.y, m.z, 1.5, out)).toContain(g);
    expect(f.blast(m.x + m.r + 3, m.y, m.z, 1.5, out)).not.toContain(g);
    f.locate(id);
    expect(f.tallest(id)).toBeGreaterThanOrEqual(f.arr[f.off + LIFT] + f.arr[f.off + H] - 1e-6);
  });

  it('is solid inside a built piece and open well above it', () => {
    const { f, id } = setup(), m = mid(f, id);
    expect(f.solidAt(m.x, m.y, m.z)).toBe(true);
    expect(f.solidAt(m.x, m.top + 0.5, m.z)).toBe(false);
  });

  it('builds the 3 × 3 squares round a point at once and the rest within its time', () => {
    const f = new DecorField(world());
    f.want(1010, 1010, 60);
    expect((f as unknown as { squares: Map<number, unknown> }).squares.size).toBe(9);
    f.work(1000);
    expect((f as unknown as { squares: Map<number, unknown> }).squares.size).toBeGreaterThan(9);
  });

  it('forgets a broken group, saved by its first piece', () => {
    const { f, id } = setup(), m = mid(f, id);
    const parts = f.breakGroup(id);
    expect(parts.length % STRIDE).toBe(0);
    expect(f.state.gone.has(f.groupOf(id))).toBe(true);
    expect(f.solidAt(m.x, m.y, m.z)).toBe(false);
    expect(f.live(id)).toBe(false);
  });

  it('moves a piece: solid at its new place, open at its old', () => {
    const { f, id } = setup(), m = mid(f, id);
    f.move(id, m.x + 6, m.z, [0, 0, 0, 1]);
    expect(f.solidAt(m.x, m.y, m.z)).toBe(false);
    expect(f.solidAt(m.x + 6, m.y, m.z)).toBe(true);
    expect(f.state.moved.get(id)).toEqual({ x: m.x + 6, z: m.z, q: [0, 0, 0, 1] });
    expect([...f.movedIds()]).toEqual([id]);
  });

  it('hides decor its ground no longer holds or a base piece covers, and shows it again', () => {
    const { f, id } = setup(), m = mid(f, id);
    f.setGround({ holds: () => true, covered: (x, _y, z) => Math.hypot(x - m.x, z - m.z) < 0.5 });
    expect(f.solidAt(m.x, m.y, m.z)).toBe(false);
    f.setGround({ holds: () => true, covered: () => false });
    expect(f.solidAt(m.x, m.y, m.z)).toBe(true);
  });

  it('aims at the nearest piece along a ray', () => {
    const { f, id } = setup(), m = mid(f, id), out: DecorHit = { id: -1, dist: 0, x: 0, y: 0, z: 0 };
    const hit = f.aim(m.x - m.r - 3, m.y, m.z, 1, 0, 0, T.decor.reach, out);
    // It starts 3 m short of the piece's widest point, so it meets that piece (or one nearer) within 3 m plus its radius.
    expect(hit?.dist).toBeLessThan(3 + m.r);
    expect(hit && f.live(hit.id)).toBe(true);
  });

  it('counts a piece sunk into a slope by what stands over its middle, for stepping over', () => {
    const t = Math.tan((40 * Math.PI) / 180), g = (x: number) => -t * x, pads = [{ x: 2000, z: 2000, radius: 6 }];
    const f = new DecorField(world({ typeId: 'giant', style: WORLD_LOOKS.giant.rocks, site: (x) => ({ material: REGOLITH, slope: 40, height: g(x) }), height: g, pads }));
    let seen = 0;
    for (let si = 93; si < 107; si++) for (let sk = 93; sk < 107; sk++) {
      const a = scatterSquare(f.world, si, sk, BIG);
      for (let o = 0; o < a.length; o += STRIDE) {
        if (a[o + KIND_AT] !== KIND.vent || !(a[o + LIFT] < 0)) continue;
        const id = squareOf(f.world, si, sk) * ID_SPAN + o / STRIDE, x = a[o + X], z = a[o + Z], stand = a[o + H] + a[o + LIFT];
        f.want(x, z, 0);
        seen++;
        // Taller than `over` by its standing part it blocks; lower than `over` by it, though its sunk height is not, it is passed.
        expect(f.closer(NaN, NaN, x, z, 0.01, -1, stand - 0.01)).toBeGreaterThanOrEqual(0);
        expect(f.closer(NaN, NaN, x, z, 0.01, -1, stand + 0.01)).not.toBe(id);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('finds big decor under a footprint, and leaves small decor to be hidden', () => {
    const { f, id } = setup(), m = mid(f, id);
    f.locate(id);
    const big = f.arr[f.off + H] > T.decor.knee;
    const got = f.under(m.x - 0.2, m.z - 0.2, m.x + 0.2, m.z + 0.2, 0, 3, false);
    expect(got >= 0).toBe(big);
  });

  it('puts the wrecks in from the start', () => {
    const pads = [{ x: 1000, z: 1000, radius: 6 }];
    const f = new DecorField(world({ pads }));
    expect(f.wreckIds()).toEqual([WRECK_BASE, WRECK_BASE + 1, WRECK_BASE + 2]);
    f.locate(WRECK_BASE);
    const x = f.arr[f.off + X], z = f.arr[f.off + Z];
    expect(f.arr[f.off + KIND_AT]).toBe(KIND.wreck);
    expect(f.solidAt(x, 0.5, z)).toBe(true);
  });

  it('takes a saved state: gone pieces stay gone, moved ones where they stopped', () => {
    const { f, id } = setup(), m = mid(f, id), s = new DecorState();
    s.moved.set(id, { x: m.x + 5, z: m.z, q: [0, 0, 0, 1] });
    const g = new DecorField(world(), s);
    g.want(1010, 1010, 0);
    expect(g.solidAt(m.x + 5, m.y, m.z)).toBe(true);
    expect(g.solidAt(m.x, m.y, m.z)).toBe(false);
  });

  it('sees a tall piece across an index cell edge within its margin', () => {
    const { f, id } = setup(), m = mid(f, id), c = T.decor.game.index;
    const edge = (Math.floor((m.x + m.r) / c) + 1) * c, px = edge + 0.1, margin = px - (m.x + m.r) + 0.1;
    expect(Math.floor(px / c)).not.toBe(Math.floor((m.x + m.r) / c));
    expect(f.tallAt(px, m.z, margin, m.top - m.y - 0.01)).toBe(true);
    expect(f.tallAt(px, m.z, 0, 100)).toBe(false);
  });

  it('drops a moved piece and a wreck from the index when the ground under them no longer holds, and takes them back', () => {
    const pads = [{ x: 1000, z: 1000, radius: 6 }];
    const f = new DecorField(world({ pads }));
    f.want(1010, 1010, 0);
    const { data, ids } = f.liveSquare(50, 50, BIG);
    let best = 0;
    for (let i = 1; i < ids.length; i++) if (data[i * STRIDE + H] > data[best * STRIDE + H]) best = i;
    const id = ids[best], m = mid(f, id);
    f.move(id, m.x + 6, m.z, [0, 0, 0, 1]);
    f.locate(WRECK_BASE);
    const wx = f.arr[f.off + X], wz = f.arr[f.off + Z];
    let dug = true;
    f.setGround({ holds: (x, _y, z) => !dug || (Math.hypot(x - m.x - 6, z - m.z) > 0.5 && Math.hypot(x - wx, z - wz) > 0.5), covered: () => false });
    expect(f.solidAt(m.x + 6, m.y, m.z)).toBe(false);
    expect(f.solidAt(wx, 0.5, wz)).toBe(false);
    dug = false;
    f.groundChanged(m.x + 5, m.z - 1, m.x + 7, m.z + 1);
    expect(f.solidAt(m.x + 6, m.y, m.z)).toBe(true);
    expect(f.solidAt(wx, 0.5, wz)).toBe(false); // outside the changed box: not looked at again
    f.groundChanged(wx - 1, wz - 1, wx + 1, wz + 1);
    expect(f.solidAt(wx, 0.5, wz)).toBe(true);
    dug = true;
    f.groundChanged(m.x + 5, m.z - 1, m.x + 7, m.z + 1);
    expect(f.solidAt(m.x + 6, m.y, m.z)).toBe(false);
    // Loading a saved roll onto ground that no longer holds leaves it out too.
    const g = new DecorField(world({ pads }), f.state);
    g.setGround({ holds: (x, _y, z) => Math.hypot(x - m.x - 6, z - m.z) > 0.5, covered: () => false });
    g.want(1010, 1010, 0);
    expect(g.solidAt(m.x + 6, m.y, m.z)).toBe(false);
  });

  it('takes a new state for a visit, searches wrecks, and gives the same field after a save and load', () => {
    const pads = [{ x: 1000, z: 1000, radius: 6 }];
    const f = new DecorField(world({ pads }));
    f.want(1010, 1010, 0);
    const { data, ids } = f.liveSquare(50, 50, BIG);
    const order = [...ids.keys()].sort((i, j) => data[j * STRIDE + H] - data[i * STRIDE + H]);
    const a = ids[order[0]], b = ids[order[1]], ma = mid(f, a), mb = mid(f, b);
    f.breakGroup(a);
    f.move(b, mb.x + 7, mb.z, [0, 0.6, 0, 0.8]);
    const rev = f.state.revision;
    f.search(WRECK_BASE + 1);
    expect(f.state.searched.has(WRECK_BASE + 1)).toBe(true);
    expect(f.state.revision).toBe(rev + 1);
    // Round trip through the save.
    const back = DecorState.fromJSON(JSON.parse(JSON.stringify(f.state.toJSON())));
    const g = new DecorField(world({ pads }));
    g.want(1010, 1010, 0);
    expect(g.solidAt(ma.x, ma.y, ma.z)).toBe(true);
    g.useState(back);
    expect(g.solidAt(ma.x, ma.y, ma.z)).toBe(false);
    expect(g.solidAt(mb.x + 7, mb.y, mb.z)).toBe(true);
    expect(g.turnOf(b)).toEqual([0, 0.6, 0, 0.8]);
    expect(g.state.searched.has(WRECK_BASE + 1)).toBe(true);
    // A fresh state (another visit) puts everything back.
    g.useState(new DecorState());
    expect(g.solidAt(ma.x, ma.y, ma.z)).toBe(true);
    expect(g.solidAt(mb.x + 7, mb.y, mb.z)).toBe(false);
  });

  it('lists the live vents of its built squares within a radius, from their own lists', () => {
    const w = world({ typeId: 'giant', style: WORLD_LOOKS.giant.rocks, pads: [{ x: 1000, z: 1000, radius: 6 }] });
    const f = new DecorField(w), out: number[] = [];
    for (let x = 900; x <= 1100; x += 20) for (let z = 900; z <= 1100; z += 20) f.liveSquare(Math.floor(x / 20), Math.floor(z / 20), BIG);
    f.ventsNear(1000, 1000, 300, out);
    // Every landing area has 2 vents 40 to 130 m off (design, 8).
    expect(out.length).toBeGreaterThanOrEqual(2);
    for (const id of out) {
      f.locate(id);
      expect(f.arr[f.off + KIND_AT]).toBe(KIND.vent);
    }
    const n = out.length;
    f.breakGroup(out[0]);
    expect(f.ventsNear(1000, 1000, 300, out).length).toBe(n - 1);
    expect(f.ventsNear(5000, 5000, 10, out)).toEqual([]);
  });

  it('keeps no more than its squares', () => {
    const f = new DecorField(world());
    const squares = () => (f as unknown as { squares: Map<number, unknown> }).squares.size;
    let most = 0;
    for (let i = 0; i < 60; i++) {
      f.want(200 + i * 60, 200, 0);
      most = Math.max(most, squares());
      f.work(0);
    }
    // It built more than it may keep, then dropped the oldest.
    expect(most).toBeGreaterThan(T.decor.game.keep);
    expect(squares()).toBeLessThanOrEqual(T.decor.game.keep);
  });

  it('wears a group down to its health, worked out once (procedural decor design, 5)', () => {
    const { f, id } = setup(), hp = f.healthOf(id);
    expect(hp).toBeGreaterThan(0);
    expect(f.wear(id, hp / 2)).toBe(false);
    expect(f.wear(id, hp / 2)).toBe(true);
  });

  it('builds the square a rolling piece asks for first, and says which squares are indexed (mountain decor design, 1)', () => {
    const f = new DecorField(world());
    // The outer ring round (1010, 1010) queued, then a far square asked for.
    f.want(1010, 1010, 48);
    expect(f.indexedAt(1010, 1010)).toBe(true);
    expect(f.indexedAt(1060, 1010)).toBe(false);
    expect(f.indexedAt(1510, 1510)).toBe(false);
    expect(f.indexedAt(-5, 10)).toBe(false);
    expect(f.request(1510, 1510)).toBe(true);
    expect(f.request(-5, 10)).toBe(false);
    expect(f.request(10, 4005)).toBe(false);
    // A budget of one build: the asked-for square first, the ring still waiting.
    let t = 0;
    f.work(2, () => t++);
    expect(f.indexedAt(1510, 1510)).toBe(true);
    expect(f.indexedAt(1060, 1010)).toBe(false);
    const { data, ids } = f.liveSquare(75, 75, BIG);
    expect(ids.length).toBeGreaterThan(0);
    expect(f.near(data[X], data[Z], 0.01, []).includes(ids[0])).toBe(true);
  });

  it('finds a piece moved through many index cells only where it is now', () => {
    const { f, id } = setup();
    f.locate(id);
    const x0 = f.arr[f.off + X], z0 = f.arr[f.off + Z], q = f.turnOf(id);
    for (let k = 1; k <= 200; k++) f.move(id, x0 + k * 0.5, z0, q, true);
    expect(f.near(x0, z0, 0.01, []).includes(id)).toBe(false);
    expect(f.near(x0 + 50, z0, 0.01, []).includes(id)).toBe(false);
    expect(f.near(x0 + 100, z0, 0.01, []).includes(id)).toBe(true);
    const m = mid(f, id);
    expect(m.x).toBeCloseTo(x0 + 100, 3);
    expect(f.solidAt(m.x, m.y, m.z)).toBe(true);
  });
});
