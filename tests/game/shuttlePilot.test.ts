import { describe, expect, it } from 'vitest';
import { PLANET_TYPE_IDS, PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { NO_PARTS, SHIP_IDS, SHIPS } from '../../src/data/ships';
import { fuelToLand } from '../../src/game/flight';
import { Flying, type FlyingHost } from '../../src/game/flying';
import { ShipState } from '../../src/game/shipState';
import { ShuttlePilot, type PilotMode } from '../../src/game/shuttlePilot';

const SIZE = 4000, X = 2000, Z = 2000;
type Ground = (x: number, z: number) => number;
const flat: Ground = () => 0;
/** Hills 90 m high with a ridge across the way down, and a tower beside the place. */
const hills: Ground = (x, z) => 45 * Math.sin(x / 90) * Math.cos(z / 110) + 150 * Math.exp(-(((Math.hypot(x - X, z - Z) - 250) / 60) ** 2));

function rig(o: { ship?: keyof typeof SHIPS; world?: PlanetTypeId; full?: boolean; gust?: number; ground?: Ground; dt?: number; clear?: FlyingHost['clear'] } = {}) {
  const t = PLANET_TYPES[o.world ?? 'moon'], ground = o.ground ?? flat, dt = o.dt ?? 1 / 60, state = new ShipState({ x: X, y: ground(X, Z), z: Z }), log: string[] = [];
  state.become(o.ship ?? 'basic', { ...NO_PARTS(), autopilot: 1 });
  const host: FlyingHost = {
    gravity: t.gravity, air: t.wind > 0, wind: { x: 0, z: 0 }, size: SIZE, solid: (x, y, z) => ground(x, z) - y, ground: (x, z) => ground(x, z),
    cargoKg: () => (o.full ? state.spec.holdKg : 0), clear: o.clear ?? (() => true), say: () => {}, tookOff: () => log.push('off'),
    landed: (touch, m) => log.push(`${touch.verdict}${m ? ' mark' : ''}`), wrecked: () => log.push('wreck'), away: () => log.push('away'), arrived: () => {},
  };
  const fly = new Flying(state, host, []);
  /** Flies until it is down or away; what it took. */
  const go = (mode: PilotMode, most = 500) => {
    const p = new ShuttlePilot(mode, state, host), was = fly.flight.fuel;
    let s = 0;
    for (; s < most && (s < 8 || fly.mode === 'up'); s += dt) {
      if (fly.black > 0.9 && log.at(-1) === 'away') break;
      // Gusts come and go, as the game's do.
      const k = (o.gust ?? 0) * (0.6 + 0.4 * Math.sin(s * 0.7) * Math.sin(s * 0.23));
      host.wind.x = t.wind * t.windDir[0] * k;
      host.wind.z = t.wind * t.windDir[1] * k;
      fly.step(dt, p.fly(fly.flight, state, host), true);
      if (fly.mode === 'up') last = fly.flight.fuel;
      if (fly.mode === 'ground' && s > 8) break;
    }
    return { s, used: was - last, news: log.at(-1), off: p.goal ? Math.hypot(state.at.x - p.goal.x, state.at.z - p.goal.z) : 0, goal: p.goal };
  };
  let last = 1;
  return { fly, state, host, log, go };
}

describe('the lander\'s autopilot', () => {
  for (const ship of SHIP_IDS) it(`flies the ${SHIPS[ship].name} down and up on every world, empty and full, in still air and in a storm, both ways`, () => {
    for (const world of PLANET_TYPE_IDS) for (const full of [false, true]) for (const gust of [0, 1]) for (const mode of ['fast', 'save'] as const) for (const ground of [flat, hills]) {
      const at = `${ship} ${world} ${full ? 'full' : 'empty'} gust ${gust} ${mode} ${ground === flat ? 'flat' : 'hills'}`;
      const r = rig({ ship, world, full, gust, ground });
      r.fly.descend(X, Z);
      const down = r.go(mode);
      expect(down.news, `${at} ${JSON.stringify(down)}`).toBe('safe');
      expect(down.off, at).toBeLessThan(2.5);
      const up = r.go(mode);
      expect(up.news, `${at} down ${down.used.toFixed(2)} in ${down.s.toFixed(0)} s, up ${JSON.stringify(up)}`).toBe('away');
    }
  });

  it('lands from no more fuel than a way down must start with, either way, every ship on every world, empty and full', () => {
    // A hard landing will do; a wreck, or a tank run dry before it is down, will not.
    for (const ship of SHIP_IDS) for (const world of PLANET_TYPE_IDS) for (const full of [false, true]) for (const mode of ['fast', 'save'] as const) for (const ground of [flat, hills]) for (const gust of [0, 1]) {
      const at = `${ship} ${world} ${full ? 'full' : 'empty'} ${mode} ${ground === flat ? 'flat' : 'hills'} gust ${gust}`;
      const r = rig({ ship, world, full, ground, gust });
      r.state.fuel = fuelToLand(r.state.spec, PLANET_TYPES[world].gravity, full ? r.state.spec.holdKg : 0);
      r.fly.descend(X, Z);
      const down = r.go(mode);
      expect(['safe', 'hard'], `${at} ${JSON.stringify(down)}`).toContain(down.news);
      expect(r.fly.flight.fuel, `${at}: ran dry`).toBeGreaterThan(0);
    }
  });

  it('saves fuel one way and time the other', () => {
    for (const world of PLANET_TYPE_IDS) {
      const [f, s] = (['fast', 'save'] as const).map((mode) => {
        const r = rig({ world });
        r.fly.descend(X, Z);
        const down = r.go(mode), up = r.go(mode);
        return { down: [down.s, down.used], up: [up.s, up.used] };
      });
      if (process.env.SHOW) console.log(world, JSON.stringify([f, s], (_k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
      expect(f.down[0] + f.up[0], world).toBeLessThan(s.down[0] + s.up[0]);
      expect(s.down[1] + s.up[1], world).toBeLessThan(f.down[1] + f.up[1]);
      expect(s.up[1], world).toBeLessThan(f.up[1]);
    }
  });

  it('lands with a slow picture too', () => {
    for (const ship of SHIP_IDS) for (const world of PLANET_TYPE_IDS) {
      const r = rig({ ship, world, gust: 1, ground: hills, dt: 1 / 20 });
      r.fly.descend(X, Z);
      expect(r.go('fast').news, `${ship} ${world}`).toBe('safe');
    }
  });

  it('sets it down on the base\'s mark, the way the first one faced', () => {
    const r = rig();
    r.state.marks.push({ x: X + 12, y: 0, z: Z - 9, yaw: 2 });
    r.fly.descend(X, Z);
    expect(r.go('fast').news).toBe('safe mark');
    expect(r.state.at).toMatchObject({ x: X + 12, z: Z - 9 });
  });

  it('looks for flat clear ground by a place that is steep or taken', () => {
    const slope = rig({ ground: (x, z) => Math.max(0, 14 - Math.hypot(x - X, z - Z)) * 1.5 });
    slope.fly.descend(X, Z);
    const a = slope.go('save');
    expect(a.news).toBe('safe');
    expect(Math.hypot(a.goal!.x - X, a.goal!.z - Z)).toBeGreaterThan(14);
    const taken = rig({ clear: (x, z) => Math.hypot(x - X, z - Z) > 20 });
    taken.fly.descend(X, Z);
    const b = taken.go('fast');
    expect(b.news).toBe('safe');
    expect(Math.hypot(taken.state.at.x - X, taken.state.at.z - Z)).toBeGreaterThan(18);
  });

  it('comes straight down beside a tower, from well over it', () => {
    const r = rig({ ground: (x, z) => (Math.hypot(x - X - 7, z - Z) < 2.5 ? 20 : 0) });
    r.fly.descend(X, Z);
    expect(r.go('fast').news).toBe('safe');
    expect(r.go('fast').news).toBe('away');
  });
});
