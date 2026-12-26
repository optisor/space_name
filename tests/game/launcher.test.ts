import { describe, expect, it } from 'vitest';
import { density } from '../../src/data/densities';
import { MODULES } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { BaseArms } from '../../src/game/arms';
import { Base, plan, type Dir, type PlaceEnv } from '../../src/game/base';
import { Cargo } from '../../src/game/cargo';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { newJourney } from '../../src/game/joinGames';
import { gather, gatherWords, launcherBelts, launcherFed, launcherLine, NO_BELT_IN, NO_SKY, stepLaunchers } from '../../src/game/launcher';
import { podHeight } from '../../src/game/launcherModel';
import { pieceStatus } from '../../src/game/pieceStatus';
import { GRANITE } from '../../src/geology/materials';
import { Drops } from '../../src/voxel/drops';

const DT = 0.05, LEGS = [0.2, 0.2, 0.2, 0.2], KG = density(GRANITE) * 1000;

/** A launcher at (0, 0) with `kw` of reactor beside it, a belt of 6 m into it, and every block counted. */
function rig({ yaw = 0, power = true } = {}) {
  const base = new Base(), drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6), arms = new BaseArms(['water']), up: { material: number; n: number; kg: number }[] = [];
  drops.setLife(Infinity);
  const m = base.add({ kind: 'launcher', x: 0.5, y: 0.2, z: 0.5, yaw, legs: LEGS });
  if (power) {
    const r = base.add({ kind: 'smr', x: 4, y: 0.2, z: -9, yaw: 0, legs: LEGS });
    base.reactors.get(r.id)!.fuel = 5;
    expect(base.addWire(r.id, base.addPole({ x: 3, y: 0, z: -3, bracket: false, face: 0, fromKit: true }).id)).toBe(true);
  }
  const belt = (x: number, z: number, dir: Dir, n: number, fork = false) => {
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir];
    for (let i = 0; i < n; i++) base.addBelt({ x: x + dx * i, y: 0, z: z + dz * i, dir, fromKit: true, ...(fork ? { fork: true } : {}) });
    return base.belts.length - 1;
  };
  const l = () => base.launchers.get(m.id)!;
  let fed = 0, had = -1;
  const run = (s: number, feed = 0) => {
    if (had < 0) had = l().pod.count(GRANITE);
    for (let t = 0; t < s; t += DT) {
      base.step(DT, 0, () => 0);
      arms.step(DT, base, drops, () => false, () => 0, null);
      const net = arms.net;
      if (feed > 0 && !net.taken(0)) {
        const d = drops.putHeld('block', GRANITE, 0, 0, net.top(0, { x: 0, y: 0, z: 0 }), 77);
        expect(net.accept(d, 0, 77)).toBe(true);
        feed--;
        fed++;
      }
      stepLaunchers(DT, base, net, drops, (pod) => up.push({ material: GRANITE, n: pod.count(GRANITE), kg: pod.kg() }));
      const stored = [...base.stores.values()].reduce((n, s) => n + s.put.count(GRANITE), 0);
      expect(l().pod.count(GRANITE) + up.reduce((n, p) => n + p.n, 0) + drops.items.length + stored).toBe(had + fed);
    }
  };
  return { base, m, l, belt, run, up, arms, drops, fed: () => fed };
}

describe('the cargo launcher', () => {
  it('fills a pod from a belt and shoots it when nothing more fits, with all that came', () => {
    const r = rig();
    r.belt(-7, 0, 1, 5);
    expect(launcherFed(r.base, 4)).toBe(r.m.id);
    r.run(150, 8);
    expect(r.up.length).toBeGreaterThanOrEqual(2);
    expect(r.up.reduce((n, p) => n + p.n, 0)).toBe(8);
    expect(r.up[0].kg).toBeGreaterThanOrEqual(T.launcher.podKg);
    expect(r.up[0].kg).toBeLessThan(T.launcher.podKg + KG);
    expect(r.l().shots).toBe(r.up.length);
  });

  it('sends a pod that is not full a while after the last thing came', () => {
    const r = rig();
    r.belt(-7, 0, 1, 5);
    r.run(15, 1);
    expect(r.l().pod.count(GRANITE)).toBe(1);
    expect(r.up).toHaveLength(0);
    r.run(T.launcher.idle + 5);
    expect(r.up).toEqual([{ material: GRANITE, n: 1, kg: KG }]);
    expect(r.l().charge).toBe(0);
  });

  it('takes about as long as its power says, and waits with none', () => {
    const r = rig(), dry = rig({ power: false });
    for (const q of [r, dry]) for (let i = 0; i < 4; i++) q.l().pod.add({ kind: 'block', material: GRANITE }, KG);
    const s = ((4 * KG) / 1000) * T.launcher.kWhPerT * 3600 / MODULES.launcher.kw / T.base.timeScale;
    r.run(s - 2);
    expect(r.up).toHaveLength(0);
    r.run(4);
    expect(r.up).toHaveLength(1);
    dry.run(s + 60);
    expect(dry.up).toHaveLength(0);
    expect(dry.l().pod.count(GRANITE)).toBe(4);
    expect(launcherLine(dry.base, dry.m.id)).toEqual({ text: 'No power', warn: true });
  });

  it('is fed from any side on any quarter, and not by a belt that passes or stops short', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const r = rig({ yaw });
      const ends = [r.belt(-5, 0, 1, 3), r.belt(5, 0, 3, 3), r.belt(2, -5, 0, 3), r.belt(-2, 5, 2, 3)];
      for (const e of ends) expect(launcherFed(r.base, e), `yaw ${yaw}`).toBe(r.m.id);
      const pass = r.belt(-8, 6, 1, 16), short = r.belt(-6, 1, 1, 3);
      expect([launcherFed(r.base, pass), launcherFed(r.base, short)]).toEqual([-1, -1]);
      expect(launcherBelts(r.base)).toHaveLength(4);
    }
  });

  it('gets from a fork what a store before it has no room for, and first at High priority', () => {
    for (const high of [false, true]) {
      const r = rig();
      // The way on leads to the launcher; the side way ends at a storage unit's arm, nearer by belt.
      r.belt(-12, 0, 1, 3);
      r.base.addBelt({ x: -9, y: 0, z: 0, dir: 1, fromKit: true, fork: true });
      r.belt(-8, 0, 1, 6);
      r.belt(-9, 1, 0, 1);
      const s = r.base.add({ kind: 'storage', x: -12, y: 0.2, z: 1.5, yaw: 0, legs: LEGS }), store = r.base.stores.get(s.id)!;
      if (high) r.base.setSetting(r.m.id, 'priority', 'high');
      r.run(90, 4);
      const kept = store.put.count(GRANITE), shot = r.up.reduce((n, p) => n + p.n, 0) + r.l().pod.count(GRANITE);
      expect(kept + shot).toBe(4);
      // The unit is nearer, and holds three.
      expect([kept, shot]).toEqual(high ? [0, 4] : [3, 1]);
    }
  });

  it('switched off it takes nothing and shoots nothing', () => {
    const r = rig();
    r.belt(-7, 0, 1, 5);
    r.l().pod.add({ kind: 'block', material: GRANITE }, KG);
    r.base.setSetting(r.m.id, 'on', false);
    r.run(60, 3);
    expect(r.up).toHaveLength(0);
    expect(r.l().pod.count(GRANITE)).toBe(1);
    expect(launcherLine(r.base, r.m.id).text).toBe('Switched off');
  });

  it('needs open sky, and says when no belt comes to it', () => {
    const env = (roof: number): PlaceEnv => ({ world: (_x, y) => (y < 0 || (y > roof && y < roof + 1.5) ? 1 : -1), lander: { x: 20, y: 0, z: 0 }, bodies: [], short: () => null });
    const at = (roof: number) => plan(new Base(), 'launcher', { x: 0, y: 0, z: 0 }, 0, env(roof)).why;
    expect(at(1e9)).toBeNull();
    expect(at(60)).toBe(NO_SKY);
    // On the cells, whatever way it is aimed.
    const p = plan(new Base(), 'launcher', { x: 7.9, y: 0, z: -3.2 }, 0.9, env(1e9));
    expect([p.x, p.z, p.yaw]).toEqual([7.5, -3.5, Math.PI / 2]);
    const r = rig();
    r.run(1);
    expect(launcherLine(r.base, r.m.id)).toEqual({ text: NO_BELT_IN, warn: true });
  });

  it('keeps its pod through a save, a move and a move put back', () => {
    const r = rig();
    r.l().pod.add({ kind: 'block', material: GRANITE }, KG);
    r.l().pod.add({ kind: 'ore', slot: 1 }, 500);
    r.l().charge = 1.5;
    const same = (b: Base, id: number) => {
      const l = b.launchers.get(id)!;
      expect([l.pod.count(GRANITE), l.pod.kg(), l.charge]).toEqual([1, KG + 500, 1.5]);
    };
    same(Base.fromJSON(JSON.parse(JSON.stringify(r.base.toJSON()))), r.m.id);
    r.base.pickUp({ kind: 'module', module: r.m });
    expect(r.base.launchers.size).toBe(0);
    same(Base.fromJSON(JSON.parse(JSON.stringify(r.base.toJSON()))), r.m.id);
    r.base.putBack();
    same(r.base, r.m.id);
    r.base.pickUp({ kind: 'module', module: r.m });
    r.base.setDown({ kind: 'launcher', x: 5, y: 0.2, z: 5, yaw: 0, legs: LEGS, why: null });
    same(r.base, [...r.base.launchers.keys()][0]);
    const j = JSON.parse(JSON.stringify(r.base.toJSON()));
    j.launchers[0].charge = -1;
    expect(() => Base.fromJSON(j)).toThrow('Base is corrupt');
  });

  it('shows its pod, its charge and what waits in orbit on its screen', () => {
    const r = rig();
    r.belt(-7, 0, 1, 5);
    r.l().pod.add({ kind: 'block', material: GRANITE }, KG);
    r.run(2);
    const s = pieceStatus(r.base, r.m.id, { sun: 0, holdIce: 0, nameOf: () => 'Granite', armDoing: () => 'idle', lift: () => ({ y: 0, target: null, stops: [] }), inOrbit: () => 30_000 })!;
    expect(s.name).toBe('Cargo launcher 1');
    expect(s.world[1].text).toBe('Filling the pod');
    expect(s.full.some((l) => l.text.includes('wait in orbit') && l.warn)).toBe(true);
  });
});

describe('pods in orbit', () => {
  const cargo = (n: number, limit = Infinity) => {
    const c = new Cargo(limit);
    for (let i = 0; i < n; i++) c.add({ kind: 'block', material: GRANITE }, KG);
    return c;
  };
  it('go aboard as her hold has room, and the rest waits', () => {
    const o = new Map([['a-1', cargo(10)], ['b-1', cargo(3)]]), hold = new Cargo(4 * KG);
    const g = gather(o, 'a-1', hold);
    expect([g.kg, g.left].map(Math.round)).toEqual([4 * KG, 6 * KG].map(Math.round));
    expect(hold.count(GRANITE)).toBe(4);
    expect(gatherWords(g)).toMatch(/came aboard\. Her hold is full: .* wait in orbit/);
    hold.stacks.length = 0;
    hold.limitKg = Infinity;
    expect(gather(o, 'a-1', hold).left).toBe(0);
    expect([o.has('a-1'), o.has('b-1'), hold.count(GRANITE)]).toEqual([false, true, 6]);
    expect(gatherWords(gather(o, 'a-1', hold))).toBe('');
  });

  it('are kept in the journey, and an older journey has none', () => {
    const j = newJourney(0.3);
    j.orbits.set('mars-1', cargo(5));
    const bytes = encodeJourney(j);
    expect(decodeJourney(bytes).orbits.get('mars-1')!.count(GRANITE)).toBe(5);
    const o = JSON.parse(new TextDecoder().decode(bytes));
    delete o.orbits;
    expect(decodeJourney(new TextEncoder().encode(JSON.stringify(o))).orbits.size).toBe(0);
  });
});

it('a pod leaves the tower ever faster, without a jump', () => {
  let was = podHeight(0), v = 0;
  for (let t = 0.02; t < 5; t += 0.02) {
    const h = podHeight(t), now = (h - was) / 0.02;
    expect(now).toBeGreaterThanOrEqual(v - 0.7);
    [was, v] = [h, now];
  }
  expect(was).toBeGreaterThan(600);
});
