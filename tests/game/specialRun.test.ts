import { describe, expect, it } from 'vitest';
import { WRECK_TALES } from '../../src/data/secrets/derelicts';
import { WORLDS } from '../../src/data/worlds';
import { Contracts } from '../../src/game/contracts';
import { Market } from '../../src/game/market';
import { Memory } from '../../src/game/memory';
import { Specials, type SpecialOffer } from '../../src/game/special';
import { SpecialRun, type RunHost } from '../../src/game/specialRun';
import { Vector3 } from 'three';
import { bodyOf, isRock, MEET, posAt } from '../../src/space/system';
import { Voyage } from '../../src/space/voyage';

const offer = (over: Partial<SpecialOffer> = {}): SpecialOffer => ({ id: 'b0-1', kind: 'spin', client: 'rescue', way: 'board', trust: 0, world: null, cr: 1000, time: 7200, seed: 12345, twist: false, ...over });
function world() {
  const h = { special: new Specials(['spin', 'derelict']), contracts: new Contracts(), memory: new Memory(), market: new Market(0.3), voyage: new Voyage([], () => 0), died: 0, gifts: [] as string[], back: [] as number[] };
  h.market.money = 0;
  const host: RunHost = { ...h, time: () => h.voyage.time, worlds: () => WORLDS, loseYou: () => (h.died++, 'Dov'), gift: (c, n) => (h.gifts.push(`${c}${n}`), 'A gift'), lend: () => 7, giveBack: (n) => void h.back.push(n), hurtOne: () => 'Dov', keepLicence: () => '', save: () => {} };
  return { ...h, h, run: new SpecialRun(host) };
}

describe('special work in the journey', () => {
  it('has its place in space while it lasts, clear of the worlds, and is met by coming close and slow', () => {
    const w = world(), j = w.special.take(offer(), 0)!;
    expect(w.voyage.meet(w.run.meetings())).toBe(true);
    const b = bodyOf(w.voyage.bodies, MEET + j.id)!, a = { x: 0, y: 0, z: 0 }, c = { x: 0, y: 0, z: 0 };
    for (let t = 0; t < 7200; t += 200) for (const o of w.voyage.bodies) if (o !== b) {
      posAt(b, t, a);
      posAt(o, t, c);
      expect(Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z), o.id).toBeGreaterThan(o.cap + 5);
    }
    w.voyage.leave();
    w.voyage.p.copy(posAt(b, 0, w.voyage.p)).x += 10;
    w.voyage.beside(b, 0);
    w.voyage.meet([]);
    expect(w.voyage.bodies.includes(b)).toBe(false);
  });
  it('tells once that she is there, and again when asked', () => {
    const w = world(), j = w.special.take(offer(), 0)!, y = w.voyage;
    y.meet(w.run.meetings());
    const b = bodyOf(y.bodies, MEET + j.id)!;
    y.setTarget(b);
    y.leave();
    posAt(b, y.time, y.p);
    y.p.x += 10;
    y.v.set(0, 0, 0);
    y.beside(b, 0);
    // As one who just came: not yet known to be there.
    (y as unknown as { left: Set<unknown> }).left.clear();
    const none = { engine: false, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };
    expect(y.step(0.05, none)).toEqual({ kind: 'met', at: b });
    expect(y.step(0.05, none)?.kind).not.toBe('met');
    expect(y.home).toBe(b);
    expect(y.goBack()).toBe(false);
  });
  it('pays once, by the share that was earned, and counts for trust and for the next star', () => {
    const w = world(), j = w.special.take(offer(), 0)!;
    expect(w.run.collect(j.id)).toBeNull();
    w.run.over(MEET + j.id, { end: 'won', share: 0.5, facts: {}, say: '' });
    expect(w.run.meetings()).toEqual([]);
    expect(w.run.collect(j.id)).toEqual({ cr: 500, level: 1, star: false, gift: '' });
    expect(w.run.collect(j.id)).toBeNull();
    expect(w.market.money).toBe(500);
    expect(w.contracts.parts).toBe(1);
  });
  it('a death takes the one who went, and leaves the job; a gift comes with the second step', () => {
    const w = world(), j = w.special.take(offer(), 0)!;
    w.run.over(MEET + j.id, { end: 'dead', share: 0, facts: {}, say: '' });
    expect(w.h.died).toBe(1);
    expect(j.end).toBeNull();
    for (let i = 2; i < 5; i++) {
      w.special.drop(j.id);
      const k = w.special.take(offer({ id: `b0-${i}` }), 0)!;
      w.run.end(k, true);
      w.run.collect(k.id);
    }
    expect(w.h.gifts).toEqual(['rescue2']);
  });
  it('a call comes at most once a flight, waits half a minute, and makes her the target', () => {
    let asked = 0;
    for (let i = 0; i < 40; i++) {
      const w = world();
      w.memory.set('did.flights', i, 0);
      w.run.undocked();
      w.voyage.leave();
      let calls = 0, was = false;
      for (let t = 0; t < 400; t++) {
        const c = w.run.radio(1);
        if (c && !was) calls++;
        was = !!c;
        if (c && c.left < 25 && i % 2) {
          expect(w.run.answer(true)).toContain('target');
          expect(w.voyage.target.id).toBe(MEET + w.special.jobs[0].id);
        }
      }
      expect(calls).toBeLessThanOrEqual(1);
      asked += calls;
      if (i % 2 === 0) expect(w.special.jobs).toHaveLength(0);
    }
    expect(asked).toBeGreaterThan(8);
    expect(asked).toBeLessThan(30);
  });
});

describe('the silent ship in the journey', () => {
  it('has a scenario you have not had, while there is one, and keeps it when you leave her and come back', () => {
    const w = world(), had = new Set<number>();
    for (let i = 0; i < WRECK_TALES.length; i++) {
      const j = w.special.take(offer({ id: `b0-${i}`, kind: 'derelict', seed: 99 + i * 1301 }), 0)!, n = w.run.tale(j, WRECK_TALES.length);
      w.run.over(MEET + j.id, { end: 'left', share: 1, facts: { fuse: 1 }, say: '' });
      expect(w.run.tale(j, WRECK_TALES.length)).toBe(n);
      expect(j.end).toBeNull();
      had.add(n);
      w.special.drop(j.id);
    }
    expect(had.size).toBe(WRECK_TALES.length);
  });
});

describe('the asteroid', () => {
  const taken = () => {
    const w = world(), s = new Specials(['asteroid']);
    Object.assign(w, { special: s });
    const run = new SpecialRun({ ...w.h, special: s, time: () => w.voyage.time, worlds: () => WORLDS, loseYou: () => 'Dov', gift: () => '', lend: () => 7, giveBack: () => {}, hurtOne: () => 'Dov', keepLicence: () => '', save: () => {} } as RunHost);
    return { ...w, run, j: run.take(offer({ kind: 'asteroid', time: 100 }))! };
  };
  it('is a world to circle and to land on, until it is broken and left', () => {
    const { voyage: y, run, j } = taken(), b = bodyOf(y.bodies, j.world)!;
    expect(isRock(j.world!)).toBe(true);
    expect(b.R).toBeGreaterThan(0);
    for (let t = 0; t < 7200; t += 200) for (const o of y.bodies) if (o !== b) expect(posAt(b, t, new Vector3()).distanceTo(posAt(o, t, new Vector3())), o.id).toBeGreaterThan(o.cap + b.cap);
    y.place(b.id);
    expect(y.mode).toBe('orbit');
    run.end(j, true);
    expect(b.broken).toBe(true);
    y.meet(run.meetings());
    expect(y.bodies).toContain(b);
    y.leave();
    y.meet(run.meetings());
    expect(y.bodies).not.toContain(b);
  });
  it('hits the station when nobody breaks it: a room is shut for six hours, and it is said', () => {
    const { voyage: y, run } = taken();
    y.wait(101);
    expect(run.news()).toMatch(/hit the station/);
    expect(run.shut()!.left).toBeCloseTo(6 * 3600, -1);
    y.wait(101 + 6 * 3600 + 5);
    expect(run.shut()).toBeNull();
  });
  it('a ship that was lent goes back, whatever became of it', () => {
    const w = world(), s = new Specials(['test']), run = new SpecialRun({ ...w.h, special: s, time: () => 0, worlds: () => WORLDS, loseYou: () => '', gift: () => '', lend: () => 7, giveBack: (n) => void w.h.back.push(n), hurtOne: () => '', keepLicence: () => '', save: () => {} } as RunHost);
    const j = run.take(offer({ kind: 'test' }))!;
    expect(j.facts.ship).toBe(7);
    run.drop(j.id);
    expect(w.h.back).toEqual([7]);
  });
});
