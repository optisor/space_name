import { describe, expect, it } from 'vitest';
import type { SpecialKind } from '../../src/data/special';
import { BOXES } from '../../src/data/secrets/boxes';
import { CHAPTERS, SIGNALS } from '../../src/data/secrets/signals';
import { PASSENGERS } from '../../src/data/passengers';
import { Base } from '../../src/game/base';
import { Cargo } from '../../src/game/cargo';
import { itemOf } from '../../src/game/contracts';
import { Memory } from '../../src/game/memory';
import { STORE_ORES } from '../../src/game/oreNames';
import type { SpecialJob } from '../../src/game/special';
import type { Act, ActHost, InAir, P3 } from '../../src/ground/act';
import { AsteroidAct, ROCK } from '../../src/ground/asteroid';
import { BoxAct } from '../../src/ground/box';
import { PassengerAct } from '../../src/ground/passenger';
import { RACE, RaceAct } from '../../src/ground/race';
import { ReactorAct, REACTOR } from '../../src/ground/reactor';
import { SignalAct, signalOf } from '../../src/ground/signal';
import { FAULTS, TEST, TestAct } from '../../src/ground/test';
import { TOWN, TownAct, townFact, WANTS } from '../../src/ground/town';

const DT = 0.05;
/** A flat land at 0, everything loaded, rock under it but where it was dug. */
function land() {
  const w = { t: 0, player: { x: 2000, y: 0, z: 2000 }, held: false, aboard: false, ship: { x: 2010, y: 0, z: 2000 } as P3 | null, flight: null as InAir | null, dug: false, said: [] as string[], ended: [] as [boolean, number][], blown: 0, cr: 0, memory: new Memory(), cargo: new Cargo(Infinity), base: new Base() };
  const h: ActHost = {
    planet: { meta: { id: 'moon-1001', size: 4000 } } as never, player: w.player, base: w.base, memory: w.memory, ores: STORE_ORES,
    walking: () => !w.aboard, aboard: () => w.aboard, shuttle: () => w.ship, flight: () => w.flight, ship: () => 1,
    solid: (_x, y) => (y < 0 && !w.dug ? 1 : 0), ground: () => 0, height: () => 0, ready: () => true, env: { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true },
    time: () => w.t, held: () => w.held, here: () => [w.cargo], say: (t) => void w.said.push(t), save: () => {}, hurt: () => {}, blownUp: () => void w.blown++, pay: (cr) => void (w.cr += cr),
    end: (j, won, share = 1) => {
      if (j.end) return;
      j.end = won ? 'won' : 'lost';
      w.ended.push([won, share]);
    },
  };
  return { w, h };
}
const job = (kind: SpecialKind, over: Partial<SpecialJob> = {}): SpecialJob => ({ id: 'b0-1', kind, client: 'rescue', way: 'board', trust: 1, world: 'moon-1001', cr: 1000, time: null, seed: 12345, twist: false, due: null, at: { x: 2000, z: 2000 }, stage: 0, facts: {}, end: null, ...over });
type W = ReturnType<typeof land>['w'];
const run = (a: Act, w: W, s: number) => {
  for (let i = 0; i < s / DT; i++) {
    w.t += DT;
    a.step(DT);
  }
};
const stand = (w: W, p: P3) => Object.assign(w.player, { x: p.x, y: p.y, z: p.z });

describe('breaking the asteroid', () => {
  it('needs its heart dug free, then a clock runs: away in time is all of the pay', () => {
    const { w, h } = land(), j = job('asteroid'), a = new AsteroidAct(h, j);
    stand(w, { x: 2000, y: -ROCK.deep + 1, z: 2000 });
    w.held = true;
    run(a, w, 10);
    expect(j.facts.boom).toBeUndefined();
    expect(a.prompt()).toMatch(/dig it free/);
    w.dug = true;
    run(a, w, ROCK.set + 1);
    expect(j.facts.boom).toBeGreaterThan(w.t + 200);
    a.docked();
    expect(w.ended).toEqual([[true, 1]]);
  });
  it('goes off under one who stays, whenever the game was read again', () => {
    const { w, h } = land(), j = job('asteroid', { facts: { boom: 20 } });
    run(new AsteroidAct(h, j), w, 10);
    expect(w.blown).toBe(0);
    run(new AsteroidAct(h, j), w, 11);
    expect(w.blown).toBeGreaterThan(0);
    expect(w.ended[0][0]).toBe(true);
  });
});

describe('the reactor', () => {
  it('starts by its four wheels in their order, and shuts down at a wrong one; the crew walks to the shuttle', () => {
    for (const twist of [false, true]) {
      const { w, h } = land(), j = job('reactor', { twist, seed: 777 }), a = new ReactorAct(h, j), turn = (i: number) => {
        stand(w, a.valve(i));
        w.held = true;
        run(a, w, REACTOR.turn + 0.2);
        w.held = false;
        run(a, w, 0.2);
      };
      expect(a.dose()).toBe(1);
      turn(a.order[0]);
      expect(j.facts.on).toBe(1);
      turn(a.order[2]);
      expect(j.facts.on).toBe(0);
      for (const i of a.order) turn(i);
      expect(j.facts.on).toBe(4);
      expect(a.dose()).toBe(0);
      while (a.walkers().length) {
        const c = a.walkers()[0];
        stand(w, { x: c.f.x + 1, y: 0, z: c.f.z });
        expect(a.prompt()).toMatch(/come with you/);
        a.use();
        w.ship = { x: c.f.x + 20, y: 0, z: c.f.z };
        stand(w, { x: c.f.x + 21, y: 0, z: c.f.z });
        const n = a.walkers().length;
        run(a, w, 25);
        expect(a.walkers().length).toBeLessThan(n);
      }
      a.docked();
      expect(w.ended[0]).toEqual([true, 1]);
    }
  });
});

describe('the race', () => {
  /** Flies from gate to gate at a pace. */
  const fly = (a: RaceAct, w: W, pace: number) => {
    const g = a.gates;
    let p = { x: g[0].x - Math.sin(g[0].yaw) * 5, y: g[0].y - 3, z: g[0].z - Math.cos(g[0].yaw) * 5 };
    for (const [i, to] of [...g, { x: g[8].x + Math.sin(g[8].yaw) * 5, y: g[8].y, z: g[8].z + Math.cos(g[8].yaw) * 5, yaw: 0 }].entries()) for (let n = 0; n < 5000 && !a.sheet; n++) {
      const t = { x: to.x, y: to.y - 3, z: to.z }, d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z);
      if (d < 0.01 && i) break;
      const k = Math.min(1, (pace * DT) / Math.max(1e-6, d));
      p = { x: p.x + (t.x - p.x) * k, y: p.y + (t.y - p.y) * k, z: p.z + (t.z - p.z) * k };
      w.flight = { ...p, vx: 0, vy: 0, vz: 0, tilt: 0 };
      w.t += DT;
      a.step(DT);
      if (d < 0.01) break;
    }
  };
  it('is won by the fastest, lost by the slowest, and can be flown again before it is handed in', () => {
    const { w, h } = land(), j = job('race'), a = new RaceAct(h, j);
    expect(a.gates).toHaveLength(RACE.gates);
    fly(a, w, 11);
    expect(a.sheet!.title).toBe('Last');
    a.choose(1);
    expect(j.end).toBeNull();
    fly(a, w, 24);
    expect(a.sheet!.title).toBe('First!');
    a.choose(0);
    expect(w.ended).toEqual([[true, 1.5]]);
  });
  it('keeps every gate on the world and in reach of the one before', () => {
    for (let s = 0; s < 60; s++) {
      const { h } = land(), a = new RaceAct(h, job('race', { seed: s * 991, at: { x: s % 2 ? 150 : 3850, z: s % 3 ? 200 : 3800 } }));
      a.gates.forEach((g, i) => {
        expect(Math.min(g.x, g.z), String(s)).toBeGreaterThan(60);
        expect(Math.max(g.x, g.z), String(s)).toBeLessThan(3940);
        if (i) expect(Math.abs(g.y - a.gates[i - 1].y)).toBeLessThan(40);
      });
    }
  });
});

describe('the passenger', () => {
  const ride = (a: PassengerAct, w: W, s: number, jerk: number) => {
    w.ship = null;
    w.aboard = true;
    for (let i = 0; i < s / DT; i++) {
      w.flight = { x: 2000, y: 100, z: 2000, vx: i % 2 ? jerk * DT : 0, vy: 0, vz: 0, tilt: 0.1 };
      run(a, w, DT);
    }
    w.flight = null;
    w.aboard = false;
    w.ship = { x: 2012, y: 0, z: 2000 };
  };
  it('goes there and back whatever is chosen, in every story; a gentle flight pays more than a wild one', () => {
    for (let n = 0; n < PASSENGERS.length; n++) for (const twist of [false, true]) for (const pick of [0, 1]) {
      const paid = [2, 14].map((jerk) => {
        const { w, h } = land(), j = job('passenger', { twist, facts: { tale: n }, at: { x: 2025, z: 2000 } }), a = new PassengerAct(h, j);
        ride(a, w, 40, jerk);
        expect(a.mood).toBe(jerk > 5 ? 'sick' : 'glad');
        stand(w, { x: 2014, y: 0, z: 2000 });
        expect(a.prompt()).toMatch(/help/);
        a.use();
        stand(w, { x: 2026, y: 0, z: 2000 });
        run(a, w, 20);
        expect(a.sheet).not.toBeNull();
        a.choose(pick);
        stand(w, { x: 2012, y: 0, z: 2000 });
        run(a, w, 20);
        a.docked();
        expect(w.ended, `${n} ${twist} ${pick}`).toHaveLength(1);
        return w.ended[0][1];
      });
      expect(paid[0]).toBeGreaterThan(paid[1] + 0.2);
      expect(paid[0]).toBeLessThanOrEqual(2);
    }
  });
  it('is lost with a shuttle that breaks up under them', () => {
    const { w, h } = land(), a = new PassengerAct(h, job('passenger'));
    a.crashed();
    expect(w.ended).toEqual([[false, 1]]);
  });
});

describe('the test pilot', () => {
  it('has something wrong with her that is among the answers; the right one pays in full', () => {
    for (let s = 0; s < 40; s++) for (const right of [true, false]) {
      const { w, h } = land(), a = new TestAct(h, job('test', { seed: s * 313, twist: s % 4 === 0 }));
      expect(Object.keys(a.fault()!).length).toBeGreaterThan(0);
      expect(a.offered).toContain(a.wrong);
      w.flight = { x: 0, y: 50, z: 0, vx: 0, vy: 0, vz: 0, tilt: 0 };
      run(a, w, TEST.air + 1);
      w.flight = null;
      a.landed();
      a.choose(a.offered.findIndex((i) => (i === a.wrong || i === a.also) === right));
      expect(a.fault()).toBeNull();
      a.docked();
      expect(w.ended[0][1]).toBe(right ? (a.also === null ? 1 : 1.3) : 0.4);
    }
    expect(new Set(FAULTS.map((f) => f.id)).size).toBe(FAULTS.length);
  });
});

describe('the signal', () => {
  it('grows as you come near, and every one of them can be finished whatever is chosen', () => {
    SIGNALS.forEach((t, n) => t.choices.forEach((_, pick) => {
      const { w, h } = land(), j = job('signal', { facts: { tale: n } }), a = new SignalAct(h, j), p = a.place;
      const far = a.heard;
      stand(w, { x: p.x, y: 0, z: p.z });
      expect(a.heard).toBeGreaterThan(far);
      stand(w, { x: p.x, y: p.y, z: p.z });
      a.use();
      expect(a.sheet).toBeNull();
      w.dug = true;
      a.use();
      expect(a.sheet!.text.length).toBeGreaterThan(20);
      a.choose(pick);
      expect(w.ended[0][0]).toBe(true);
      expect(a.sheet!.choices).toEqual([]);
      a.choose(0);
      expect(a.sheet).toBeNull();
    }));
  });
  it('tells the long story in its order, others between, and none twice while there is another', () => {
    const had = new Set<number>(), told: number[] = [];
    let chapter = 0;
    for (let i = 0; i < SIGNALS.length; i++) {
      const n = signalOf(chapter, i, i * 7919, (k) => had.has(k));
      expect(had.has(n)).toBe(false);
      had.add(n);
      if (n < CHAPTERS) {
        told.push(n);
        chapter = n + 1;
      }
    }
    expect(told).toEqual(Array.from({ length: CHAPTERS }, (_, i) => i));
  });
});

describe('the sealed box', () => {
  it('can be set down unopened, or opened, and every choice ends it', () => {
    BOXES.forEach((t, n) => {
      const { w, h } = land(), a = new BoxAct(h, job('box', { facts: { tale: n } }));
      a.use();
      a.choose(0);
      expect(w.ended).toEqual([[true, 1]]);
      t.choices.forEach((c, pick) => {
        const o = land(), b = new BoxAct(o.h, job('box', { facts: { tale: n } }));
        b.use();
        b.choose(1);
        b.choose(pick);
        expect(o.w.ended).toEqual([[!c.betrays, c.share ?? 1]]);
        expect(o.w.cr).toBe(c.cr ?? 0);
      });
    });
  });
});

describe('the town', () => {
  const base = (w: W) => {
    const b = w.base as unknown as Record<string, unknown[]>;
    b.modules.push({ id: 1, kind: 'solar', x: 2003, y: 0, z: 2003 }, { id: 2, kind: 'solar', x: 2006, y: 0, z: 2003 }, { id: 3, kind: 'battery', x: 2003, y: 0, z: 2006 });
    b.hatches.push({ id: 4, x: 2000, z: 2005 });
    b.lamps.push({ id: 5, x: 2002, z: 2002 });
  };
  it('says what is missing for the shelter', () => {
    const { h, w } = land(), a = new TownAct(h, job('town'));
    expect(a.line().text).toMatch(/0 of 2 panels, a battery, a lit lamp, a hatch/);
    base(w);
    run(a, w, 0.2);
    expect(a.line().text).not.toMatch(/panels|hatch/);
  });
  it('grows from what is brought, also while you are away, pays once, and then has work of its own', () => {
    const { w, h } = land(), j = job('town'), m = w.memory, f = (k: string) => m.get(townFact('moon-1001', k));
    m.set(townFact('moon-1001'), 1, 0);
    m.set(townFact('moon-1001', 'x'), 2000, 0);
    m.set(townFact('moon-1001', 'z'), 2000, 0);
    const a = new TownAct(h, j);
    for (let i = 0; i < TOWN.done; i++) {
      const g = WANTS[i];
      expect(a.prompt()).toBeNull();
      w.cargo.add(itemOf(g.good), g.kg);
      expect(a.prompt()).toMatch(/give them/);
      a.use();
      expect(w.cargo.kg()).toBeLessThan(1);
    }
    expect(f('stock')).toBe(TOWN.done);
    // A long time away.
    w.t += TOWN.builds * 10;
    run(a, w, 1.1);
    expect(a.houses).toBe(TOWN.done);
    expect(w.ended).toEqual([[true, 1]]);
    const old = new TownAct(h, { ...job('town'), id: 'old' });
    w.cargo.add(itemOf(WANTS[4].good), WANTS[4].kg);
    old.use();
    expect(w.cr).toBeGreaterThan(0);
    w.cargo.add(itemOf(WANTS[5].good), WANTS[5].kg);
    expect(old.prompt()).toBeNull();
    w.t += TOWN.pause + 1;
    expect(old.prompt()).toMatch(/give them/);
  });
});
