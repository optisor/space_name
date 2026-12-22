import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Base } from '../../src/game/base';
import { promptText } from '../../src/game/hud';
import { whatE, type EState } from '../../src/game/loadingPort';
import { Mule } from '../../src/game/mule';
import { dustyLooked, screenOverDust } from '../../src/game/panelDust';
import { screenLooked, screenPoint } from '../../src/game/screenMounts';
import { pieceStatus } from '../../src/game/pieceStatus';

const W = T.weather, DT = 1 / 60;
const none = () => 0;
/** A base with a row of two panels and one far off; their ids. */
function panels(): { b: Base; ids: number[] } {
  const b = new Base(), legs = [0.85, 0.85, 0.85, 0.85];
  const at = [[0, 0], [4, 0], [40, 0]].map(([x, z]) => b.add({ kind: 'solar', x, y: 0, z, yaw: 0, legs, fromKit: true }).id);
  return { b, ids: at };
}

describe('dust on the panels (day and night design, 7)', () => {
  it('takes up to 60% of a panel, and wiping one cleans its row only', () => {
    const { b, ids } = panels();
    b.step(5, 1, none);
    const clean = b.network.solarKW;
    b.settleDust(1);
    b.step(5, 1, none);
    expect(b.network.solarKW).toBeCloseTo(clean * (1 - W.dustLoss), 5);
    expect(b.rowDust(ids[0])).toBe(1);
    b.wipeRow(ids[1]);
    expect(ids.map((i) => b.dustOf(i))).toEqual(b.rows().rows.get(b.rowHead(ids[0]))!.length === 2 ? [0, 0, 1] : [1, 0, 1]);
  });
  it('a devil blows it off the panels it passes over', () => {
    const { b, ids } = panels();
    b.settleDust(0.8);
    b.blowDust(40, 0, W.devils.radius, 0.5);
    expect(b.dustOf(ids[2])).toBeCloseTo(0.3);
    expect(b.dustOf(ids[0])).toBeCloseTo(0.8);
  });
  it('is saved, left out when clean, and a bad entry never loses the base', () => {
    const { b, ids } = panels();
    expect(b.toJSON().dust).toBeUndefined();
    b.settleDust(0.4);
    const j = JSON.parse(JSON.stringify(b.toJSON()));
    expect(Base.fromJSON(j).dustOf(ids[1])).toBeCloseTo(0.4);
    j.dust = [{ id: ids[0], share: 'x' }, { id: 999, share: 1 }, null, { id: ids[1], share: 7 }];
    const c = Base.fromJSON(j);
    expect([c.dustOf(ids[0]), c.dustOf(ids[1])]).toEqual([0, 1]);
    b.remove(ids[0]);
    expect(b.toJSON().dust!.some((d) => d.id === ids[0])).toBe(false);
  });
  it('goes with a panel that is moved', () => {
    const { b, ids } = panels(), far = b.get(ids[2])!;
    b.settleDust(0.8);
    b.pickUp({ kind: 'module', module: far });
    b.setDown({ kind: 'solar', x: 60, y: 0, z: 0, yaw: 0, legs: far.legs, wires: [] } as never);
    const now = b.modules.find((m) => m.x === 60)!;
    expect(b.dustOf(now.id)).toBeCloseTo(0.8);
    expect(b.toJSON().dust!.map((d) => d.id).sort()).toEqual(b.modules.map((m) => m.id).sort());
  });
  it('is on the row screen, a warning past dustWarn', () => {
    const { b, ids } = panels(), head = b.rowHead(ids[0]);
    const w = { sun: 0.8, holdIce: 0, nameOf: () => '', armDoing: () => 'off' as never, lift: () => ({ y: 0, target: null, stops: [] }) };
    expect(pieceStatus(b, head, w)!.world[1].text).toBe('Sun 80%');
    b.settleDust(0.5);
    const s = pieceStatus(b, head, w)!;
    expect(s.world[1]).toMatchObject({ text: 'Sun 80% · dust 50%', warn: true });
    expect(s.full.some((l) => l.text === 'Dust 50% · takes 30% of its power')).toBe(true);
  });
  it('is wiped by E looking at the row, near, once there is enough of it', () => {
    const { b, ids } = panels(), eye = { x: 0, y: 1.7, z: 4 }, dir = { x: 0, y: 0.1, z: -1 };
    expect(dustyLooked(b, eye, dir, Infinity)).toBeNull();
    b.settleDust(0.5);
    expect(dustyLooked(b, eye, dir, Infinity)).toBe(b.rowHead(ids[0]));
    expect(dustyLooked(b, eye, { x: 0, y: 0.1, z: 1 }, Infinity)).toBeNull();
    expect(dustyLooked(b, { ...eye, z: 9 }, dir, Infinity)).toBeNull();
    expect(dustyLooked(b, eye, dir, 1)).toBeNull();
  });
  it('looking at a dusty array wipes it, but looking at its screen opens the screen', () => {
    const { b, ids } = panels(), head = b.rowHead(ids[0]), m = b.get(head)!, eye = { x: m.x, y: 1.7, z: m.z - 3 };
    const at = screenPoint(b, head, { x: 0, y: 0, z: 0 })!, to = { x: at.x - eye.x, y: at.y - eye.y, z: at.z - eye.z }, l = Math.hypot(to.x, to.y, to.z);
    const screen = { x: to.x / l, y: to.y / l, z: to.z / l }, up = { x: 0, y: 0.3, z: 0.95 };
    const e = (dir: typeof up) => {
      const dusty = dustyLooked(b, eye, dir, Infinity);
      return [screenOverDust(b, screenLooked(b, eye, dir, T.screens.reach, Infinity), dusty, eye, dir), dusty];
    };
    expect(e(up)).toEqual([head, null]); // clean: anywhere on it opens the screen, as ever
    b.settleDust(0.5);
    expect(e(up)).toEqual([null, head]);
    expect(e(screen)).toEqual([head, head]);
  });
  it('E and the prompt agree: a tipped mule and dusty panels come before boarding, a screen before both', () => {
    const e: EState = {
      builderOpen: false, portOpen: false, hatch: false, inRoom: false, canBoard: true, portLooked: false, screenOpen: false,
      screenLooked: false, builderLooked: false, nearBuilder: false, nearBody: false,
    };
    expect(whatE({ ...e, dusty: true })).toBe('wipe');
    expect(whatE({ ...e, dusty: true, muleTipped: true })).toBe('right');
    expect(whatE({ ...e, dusty: true, screenLooked: true })).toBe('screen');
    expect(whatE(e)).toBe('board');
    const h = { aboard: false, canBoard: true, nearBody: false, bodyAimed: false, wreck: false, hatch: false, inRoom: false, builder: false, port: false, screen: null };
    expect(promptText({ ...h, dusty: true })).toMatch(/wipe/);
    expect(promptText({ ...h, dusty: true, muleTipped: true })).toMatch(/right the mule/);
  });
});

describe('the wind and the mule (day and night design, 7)', () => {
  // The mule's work is held to a time budget: a still clock keeps a busy computer out of it.
  const realClock = Mule.clock;
  beforeEach(() => {
    Mule.clock = () => 0;
  });
  afterEach(() => {
    Mule.clock = realClock;
  });
  /** Ground rising toward +x at `rise` m per m. */
  const hill = (rise: number) => (x: number, y: number) => (y < x * rise ? 1 : -1);
  const plan = (rise: number) => ({ height: (x: number) => x * rise });
  const run = (m: Mule, s: number, rise: number, g = 3.8, to = { x: 0, y: 0, z: -60 }) => {
    for (let t = 0; t < s; t += DT) m.step(DT, to, hill(rise), plan(rise), g);
  };
  it('waits out a gust and goes on after it', () => {
    const m = new Mule(0, 0, 0);
    m.wind.x = 2.4;
    run(m, 2, 0);
    expect(m.gusted).toBe(true);
    expect(Math.hypot(m.x, m.z)).toBeLessThan(0.01);
    m.wind.x = 1.9; // between the two: it still waits
    run(m, 0.5, 0);
    expect(m.gusted).toBe(true);
    m.wind.x = 0.5;
    run(m, 5, 0);
    expect(m.gusted).toBe(false);
    expect(m.z).toBeLessThan(-1.5);
  });
  it('a gust does not clear a stuck mule, so it is said once', () => {
    const m = new Mule(0, 0, 0), walls = (x: number, y: number, z: number) => (y < 0 || (y < 6 && Math.max(Math.abs(x), Math.abs(z)) > 2) ? 1 : -1);
    // Its planner is told the way is flat, so it keeps trying the walls: stuck, not waiting.
    const ground = { height: () => 0 };
    m.jets.tier = 0;
    let rises = 0, was = false, gusts = 0;
    for (let i = 0; i < 90 / DT; i++) {
      m.wind.x = i * DT > 20 && (i * DT) % 24 < 4 ? 2.4 : 0;
      m.step(DT, { x: 0, y: 0, z: -40 }, walls, ground, 3.8);
      if (m.gusted) gusts++;
      if (m.stuck && !was) rises++;
      was = m.stuck;
    }
    expect(gusts).toBeGreaterThan(100);
    expect(rises).toBe(1);
  });
  it('goes slower into the wind', () => {
    const calm = new Mule(0, 0, 0), into = new Mule(0, 0, 0);
    into.wind.z = 1.6; // it drives toward −z
    run(calm, 5, 0);
    run(into, 5, 0);
    expect(into.z).toBeLessThan(-2);
    expect(-into.z).toBeLessThan(-calm.z * 0.9);
  });
  it('is tipped by a strong gust down a side slope, not on the flat, up the slope or in calm air', () => {
    const tips = (rise: number, wind: number) => {
      const m = new Mule(0, 0, 0);
      m.mode = 'stay';
      m.wind.x = wind;
      run(m, 4, rise);
      return m.tipped;
    };
    expect(tips(0.6, -2.4)).toBe(-1); // facing −z the ground falls to its left (−x), and so does the gust
    expect(tips(-0.6, 2.4)).toBe(1);
    expect(tips(0, -2.6)).toBe(0);
    expect(tips(0.6, 2.4)).toBe(0);
    expect(tips(0.6, 0)).toBe(0);
  });
  it('on its side it stays put and does not jump; righted it holds a while; saved', () => {
    const m = new Mule(0, 0, 0);
    m.jets.tier = 2;
    m.wind.x = -2.4;
    run(m, 4, 0.6);
    expect(m.tipped).toBe(-1);
    m.wind.x = 0;
    const at = [m.x, m.z];
    run(m, 3, 0.6);
    expect([m.x, m.z]).toEqual(at);
    expect(m.jump({ x: 0, y: 0, z: -20 })).toMatch(/on its side/);
    const back = Mule.fromJSON(JSON.parse(JSON.stringify(m.toJSON())));
    expect(back.tipped).toBe(-1);
    m.right();
    expect(m.toJSON().tipped).toBeUndefined();
    m.wind.x = -2.4;
    run(m, W.muleRighted - 2, 0.6);
    expect(m.tipped).toBe(0);
    run(m, 6, 0.6);
    expect(m.tipped).toBe(-1);
  });
});
