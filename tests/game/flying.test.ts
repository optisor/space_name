import { describe, expect, it } from 'vitest';
import { REGOLITH } from '../../src/geology/materials';
import { TUNING as T } from '../../src/data/tuning';
import { itemKg } from '../../src/game/mass';
import { Cargo } from '../../src/game/cargo';
import { Flying, type FlyingHost } from '../../src/game/flying';
import { ShipState } from '../../src/game/shipState';
import { fuelToLand, type Touch } from '../../src/game/flight';
import { TestPilot } from './testPilot';

const DT = 1 / 60, SIZE = 4000;
interface Host extends FlyingHost { log: string[]; said: string[]; kg: number }
const make = (o: { state?: ShipState; ground?: (x: number, z: number) => number; clear?: FlyingHost['clear']; g?: number } = {}) => {
  const state = o.state ?? new ShipState({ x: 2000, y: 0, z: 2000 }), ground = o.ground ?? (() => 0);
  const host: Host = {
    log: [], said: [], kg: 0, gravity: o.g ?? 1.6, air: false, wind: { x: 0, z: 0 }, size: SIZE,
    solid: (x, y, z) => ground(x, z) - y, ground: (x, z) => ground(x, z), cargoKg: () => host.kg, clear: o.clear ?? (() => true),
    say: (t) => host.said.push(t), tookOff: () => host.log.push('off'), landed: (t: Touch, m, bends) => host.log.push(`${t.verdict}${m ? ' mark' : ''}${bends ? ' bends' : ''}`),
    wrecked: () => {
      host.log.push('wreck');
      fly.callNext(fly.flight.x, fly.flight.z);
    },
    away: () => host.log.push('away'), arrived: () => host.log.push('arrived'),
  };
  const fly: Flying = new Flying(state, host, [{ name: 'Ridge', x: 2300, z: 2000 }]);
  const run = (s: number, keys: Partial<{ engine: boolean; forward: number; right: number; left: number }> = {}, seated = true) => {
    for (let i = 0; i < Math.round(s / DT); i++) fly.step(DT, { engine: false, forward: 0, right: 0, left: 0, ...keys }, seated);
  };
  const pilot = (mode: 'up' | 'down', x: number, z: number, most = 200) => {
    const p = new TestPilot({ x, z });
    for (let i = 0; i < most / DT && fly.mode === 'up'; i++) fly.step(DT, mode === 'up' ? p.up(fly.flight, host, fly.view.height) : p.down(fly.flight, host, fly.view.height, 0), true);
  };
  return { state, host, fly, run, pilot };
};

describe('the ship at work', () => {
  it('takes off only with somebody at the controls, and is not here while it is up', () => {
    const { fly, host, run } = make();
    run(2, { engine: true }, false);
    expect(fly.mode).toBe('ground');
    run(2, { engine: true });
    expect(fly).toMatchObject({ mode: 'up', up: true, here: false });
    expect(host.log).toEqual(['off']);
  });

  it('gets away, comes back with the fuel it had, and lands', () => {
    const { fly, host, state, run, pilot } = make();
    run(2, { engine: true });
    pilot('up', 0, 0);
    expect(host.log).toEqual(['off', 'away']);
    expect(state.leg).toEqual({ kind: 'away' });
    // What the flight left in the tank, not what it took off with.
    expect(state.fuel).toBe(fly.flight.fuel);
    expect(state.fuel).toBeLessThan(1);
    fly.descend(1500, 2400);
    expect(fly.flight.y).toBeCloseTo(T.flight.start.up, 3);
    pilot('down', 1500, 2400);
    expect(host.log.at(-1)).toBe('safe');
    expect(Math.hypot(state.at.x - 1500, state.at.z - 2400)).toBeLessThan(5);
    expect(state.leg.kind).toBe('ground');
    expect(state.fuel).toBeLessThan(1);
    expect(fly.here).toBe(true);
  });

  it('lands a careful way down on no more than a landing needs', () => {
    for (const g of [0.6, 1.2, 1.6, 3.8, 7]) {
      const { fly, host, state, pilot } = make({ g });
      const need = fuelToLand(state.spec, g, 0);
      expect(need).toBeGreaterThan(0);
      expect(need).toBeLessThan(1);
      state.leg = { kind: 'away' };
      state.fuel = need;
      fly.descend(1500, 2400);
      pilot('down', 1500, 2400);
      expect([g, host.log.at(-1)]).toEqual([g, 'safe']);
    }
  });

  it('renewing mends the ship but does not fill its tank: the lander tanks do that', () => {
    const s = new ShipState({ x: 0, y: 0, z: 0 });
    s.fuel = 0.3;
    s.bent = 2;
    s.renew();
    expect([s.fuel, s.bent]).toEqual([0.3, -1]);
  });

  it('stands exactly on a mark it came down near, the way the first one faced', () => {
    const { fly, host, state, run, pilot } = make();
    state.marks.push({ x: 2000, y: 0, z: 2000, yaw: 0.5 });
    run(2, { engine: true });
    pilot('down', 2001.5, 2001);
    expect(host.log.at(-1)).toBe('safe mark');
    expect(state.at).toMatchObject({ x: 2000, z: 2000 });
    expect(Math.cos(state.yaw - 0.5)).toBeCloseTo(1, 6);
    run(1);
    expect(fly.pose).toMatchObject({ x: 2000, z: 2000 });
  });

  it('bends a leg in a hard landing, and will not rise until it is mended', () => {
    const { fly, host, state, run } = make();
    run(1, { engine: true });
    fly.flight.y = 0.5;
    fly.flight.vy = -5;
    run(1);
    expect(host.log.at(-1)).toBe('hard bends');
    expect(state.bent).toBeGreaterThanOrEqual(0);
    run(2, { engine: true });
    expect(fly.mode).toBe('ground');
    expect(host.said.at(-1)).toContain('leg is bent');
    const foot = { ...fly.foot(state.bent, { x: 0, y: 0, z: 0 }) };
    expect(fly.atLeg(foot)).toBe(true);
    expect(fly.atLeg({ ...foot, x: foot.x + 5 })).toBe(false);
    let s = 0;
    while (!fly.mend(DT)) s += DT;
    expect(s).toBeCloseTo(T.flight.mend[0], 0);
    expect(state).toMatchObject({ bent: -1, kits: T.flight.kits - 1 });
    state.bent = 1;
    state.kits = 0;
    expect(fly.mendSeconds()).toBe(T.flight.mend[1]);
    state.bent = -1;
    run(2, { engine: true });
    expect(fly.mode).toBe('up');
  });

  it('says a hard landing bent no leg when one was bent already', () => {
    const { fly, host, state, run } = make();
    run(1, { engine: true });
    state.bent = 2;
    fly.flight.y = 0.5;
    fly.flight.vy = -5;
    run(1);
    expect(host.log.at(-1)).toBe('hard');
    expect(state.bent).toBeGreaterThanOrEqual(0);
  });

  it('sends another lander down after a wreck, onto a free mark near by', () => {
    const { fly, host, state, run } = make({ clear: (x, z) => Math.hypot(x - 2000, z - 2000) > 9 });
    state.marks.push({ x: 2000, y: 0, z: 2000, yaw: 0 }, { x: 2100, y: 0, z: 2000, yaw: 1 });
    run(1, { engine: true });
    fly.flight.y = 0.5;
    fly.flight.vy = -9;
    run(0.5);
    expect(host.log).toEqual(['off', 'wreck']);
    expect(fly.mode).toBe('next');
    expect(state.at).toMatchObject({ x: 2100, z: 2000 });
    expect(fly.pose.y).toBeGreaterThan(100);
    run(T.flight.next, {}, false);
    expect(host.log.at(-1)).toBe('arrived');
    expect(fly.here).toBe(true);
  });

  it('finds the flattest clear ground when no mark is near', () => {
    // Steep everywhere but round one place.
    const { fly, state } = make({ ground: (x, z) => (Math.hypot(x - 2040, z - 2000) < 12 ? 0 : 0.6 * Math.abs(x - 2040)), clear: (x, z) => Math.hypot(x - 2000, z - 2000) > 9 });
    fly.callNext(2000, 2000);
    expect(Math.hypot(state.at.x - 2040, state.at.z - 2000)).toBeLessThan(14);
    expect(fly.view.slope).toBeLessThan(T.landing.maxSlope);
  });

  it('warns before the edge of the surveyed land, and past it is away', () => {
    const { fly, host, run } = make();
    run(2, { engine: true });
    fly.flight.x = 100;
    fly.flight.y = 300;
    fly.flight.vx = -20;
    run(0.1);
    expect(host.said.at(-1)).toContain('land ends');
    run(7);
    expect(host.log.at(-1)).toBe('away');
  });

  it('calls for fuel only when it has too little to leave; it comes down near by, and is enough once it is poured in', () => {
    const { fly, host, state, run } = make();
    run(1);
    fly.callFuel();
    expect(state.relief).toBeNull();
    state.fuel = fly.flight.fuel = 0.01;
    host.kg = 40000;
    run(1);
    expect(fly.short).toBe(true);
    fly.callFuel();
    expect(host.said.at(-1)).toContain('20 minutes');
    for (let i = 0; i < T.flight.relief - 1; i++) fly.step(1, { engine: false, forward: 0, right: 0, left: 0 }, false);
    expect(state.pod).toBeNull();
    run(3);
    const d = Math.hypot(state.pod!.x - 2000, state.pod!.z - 2000);
    expect(d).toBeGreaterThan(20);
    expect(d).toBeLessThanOrEqual(100);
    expect(ShipState.fromJSON(JSON.parse(JSON.stringify(state))).pod).toEqual(state.pod);
    state.pod = null;
    state.carried = true;
    fly.pour();
    expect([state.carried, fly.short]).toEqual([false, false]);
    expect(state.fuel).toBeCloseTo(fly.view.leave * 1.2, 6);
  });
  it('gets away on the fuel that was sent, with a full hold', () => {
    const { fly, host, state, run, pilot } = make({ g: 7 });
    host.kg = 40000;
    state.fuel = fly.flight.fuel = 0;
    run(0.5);
    state.carried = true;
    fly.pour();
    run(1, { engine: true });
    pilot('up', 0, 0);
    expect(host.log.at(-1)).toBe('away');
  });

  it('left in the air, comes back on the ground it rose from or at the start of its way down', () => {
    const { fly, state, run } = make();
    run(4, { engine: true });
    const back = new Flying(ShipState.fromJSON(JSON.parse(JSON.stringify(state))), make().host, []);
    expect(back.mode).toBe('ground');
    expect(back.flight).toMatchObject({ x: 2000, y: 0, z: 2000, fuel: state.fuel });
    expect(state.fuel).toBeGreaterThan(0.99);
    fly.descend(700, 800);
    run(5);
    expect(ShipState.fromJSON(JSON.parse(JSON.stringify(state))).leg).toEqual({ kind: 'descent', x: 700, z: 800 });
  });
});

describe('the saved ship', () => {
  it('comes back as it was, wrecks and marks and all', () => {
    const s = new ShipState({ x: 1, y: 2, z: 3 }), cargo = new Cargo(Infinity), it0 = { kind: 'block', material: REGOLITH } as const;
    cargo.add(it0, itemKg(it0));
    Object.assign(s, { fuel: 0.4, bent: 2, mended: 3, kits: 1, yaw: 9, tiltF: 0.1, relief: 12, next: null });
    s.marks.push({ x: 5, y: 6, z: 7, yaw: 8 });
    s.wrecks.push({ x: 1, y: 1, z: 1, yaw: 0, ship: 'hauler', cargo });
    const j = JSON.parse(JSON.stringify(s)), b = ShipState.fromJSON(j);
    expect(JSON.parse(JSON.stringify(b))).toEqual(j);
    expect(b.wrecks[0].cargo.kg()).toBe(cargo.kg());
  });
  it('is refused when it makes no sense', () => {
    const j = () => JSON.parse(JSON.stringify(new ShipState({ x: 1, y: 2, z: 3 })));
    for (const wrong of [{ id: 'none' }, { fuel: 2 }, { fuel: null }, { bent: 4 }, { bent: 0.5 }, { kits: -1 }, { leg: null }, { leg: { kind: 'descent' } }, { at: null }, { marks: [{}] }, { wrecks: [{ x: 1, y: 1, z: 1, yaw: 0 }] }]) {
      expect(() => ShipState.fromJSON({ ...j(), ...wrong }), JSON.stringify(wrong)).toThrow('corrupt');
    }
  });
});
