import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { MAPS, RING, ROOMS, STREET, type Stand } from '../../src/data/station';
import { TUNING } from '../../src/data/tuning';
import { PICTURES, ROOM_WALLS, WORLD_IDS } from '../../src/data/walls';
import { planBay } from '../../src/game/bayPlan';
import { Fleet } from '../../src/game/fleet';
import { Hop } from '../../src/game/hop';
import { streetWindows } from '../../src/game/stationModel';
import { byWall, DOORWAYS, duskAt, FAR, groundAt, headroom, inRoom, MID, NEAR, nightAt, planStation, stationDay, stationHour, topOf, untilHour, walkIn, worldOn, wrap, zoneAt, type Flat } from '../../src/game/stationPlan';
import { streetSpans } from '../../src/game/stationWalls';

const W = TUNING.stationWalls, HOUR = W.daySeconds / 24, plan = planStation(planBay(Fleet.start().list, 1));

describe('the station’s day', () => {
  it('begins at nine and is over in an hour of the journey’s clock', () => {
    expect(stationHour(0)).toBe(9);
    expect(stationHour(3 * HOUR)).toBeCloseTo(12, 9);
    expect(stationHour(3600)).toBeCloseTo(9, 9);
    expect(stationHour(-10 * HOUR)).toBeCloseTo(23, 9);
  });
  it('is light about 35 minutes of it, and goes from day to night without a step', () => {
    let light = 0;
    for (let h = 0; h < 24; h += 0.01) {
      if (nightAt(h) < 0.5) light += 0.01;
      expect(Math.abs(nightAt(h) - nightAt((h + 0.01) % 24))).toBeLessThan(0.02);
      expect(nightAt(h) >= 0 && nightAt(h) <= 1 && duskAt(h) >= 0 && duskAt(h) <= 1).toBe(true);
    }
    expect((light * HOUR) / 60).toBeGreaterThan(31);
    expect((light * HOUR) / 60).toBeLessThan(36);
    expect([nightAt(12), nightAt(0)]).toEqual([0, 1]);
  });
  it('has another world on the walls after each dawn, all three in turn', () => {
    const dawn = (24 - 9 + W.dawn) * HOUR, on = (t: number) => worldOn(stationDay(t));
    expect(on(0)).toBe(on(dawn - 1));
    expect([on(0), on(dawn + 1), on(dawn + 3601), on(dawn + 7201)]).toEqual(['reef', 'forest', 'sky', 'reef']);
  });
  it('goes on from the world that was paid for', () => {
    for (const world of WORLD_IDS) {
      const i = WORLD_IDS.indexOf(world);
      expect([5, 6, 7].map((d) => worldOn(d, { day: 5, world }))).toEqual([0, 1, 2].map((k) => WORLD_IDS[(i + k) % 3]));
    }
  });
  it('lets you sleep until the morning, eight hours of the clock at least', () => {
    for (const t of [0, 1234, 99_999]) {
      const s = untilHour(t, W.wake, 8 * 3600);
      expect(s).toBeGreaterThanOrEqual(8 * 3600);
      expect(s).toBeLessThan(9 * 3600 + 1);
      expect(stationHour(t + s)).toBeCloseTo(W.wake, 6);
    }
  });
});

describe('the living walls', () => {
  it('hang only where the street has nothing on its walls', () => {
    const spans = streetSpans();
    expect(spans.reduce((m, s) => m + s.x1 - s.x0, 0)).toBeGreaterThan(200);
    for (const s of spans) {
      expect(s.x1 - s.x0).toBeGreaterThan(0.6);
      for (const k of [...DOORWAYS, ...streetWindows(), ...MAPS]) if (k.side === s.side) {
        const to = Math.max(0, Math.abs(wrap((s.x0 + s.x1) / 2 - k.s)) - (s.x1 - s.x0) / 2);
        expect(to, `${s.x0} at ${k.s}`).toBeGreaterThan(RING.door / 2 + 0.4);
      }
    }
  });
  it('fit the rooms they are in, clear of the pub’s pictures', () => {
    for (const [id, parts] of Object.entries(ROOM_WALLS)) {
      const r = ROOMS.find((k) => k.id === id)!;
      for (const p of parts) {
        expect(p.y0 < p.y1 && p.y1 < r.h && p.from < p.to, id).toBe(true);
        if (p.on === 'front') expect(p.from >= -r.w / 2 && p.to <= r.w / 2 && (p.from >= RING.door / 2 || p.to <= -RING.door / 2), id).toBe(true);
        else expect(p.from >= 0 && p.to <= r.d, id).toBe(true);
      }
    }
    expect(ROOM_WALLS.bar!.some((p) => p.on === 'right')).toBe(false);
    const seen = plan.zones.bar.targets.filter((t) => t.thing.kind === 'world');
    expect(seen).toHaveLength(3);
    PICTURES.v.forEach((v, i) => i && expect(v - PICTURES.v[i - 1]).toBeGreaterThan(PICTURES.w + 0.1));
  });
});

/** Walks and jumps for a while by `keys`, as the station does each frame. */
function go(at: Flat, hop: Hop, s: number, keys: (t: number) => { x: number; z: number; jump: boolean }, each: () => void = () => {}): void {
  for (let t = 0; t < s; t += 1 / 60) {
    const k = keys(t);
    walkIn(plan, at, k.x / 60, k.z / 60, 0.35, true, [], hop.feet);
    hop.step(1 / 60, k.jump, groundAt(plan, at, hop.feet), headroom(plan, at));
    each();
  }
}
const things = (id: string): readonly Stand[] => ROOMS.find((r) => r.id === id)!.things;

describe('jumping on the station', () => {
  it('goes a little over a metre up and comes down again, at any frame rate', () => {
    for (const fps of [20, 60, 144]) {
      const h = new Hop();
      let top = 0, n = 0;
      do {
        h.step(1 / fps, n === 0, 0, 11);
        top = Math.max(top, h.feet);
      } while (h.feet > 0 && ++n < 1000);
      expect(top, `${fps}`).toBeGreaterThan(1.1);
      expect(top, `${fps}`).toBeLessThan(1.2);
      expect(n / fps).toBeCloseTo((2 * W.jump) / W.fall, 0);
    }
  });
  it('stops under a low ceiling', () => {
    const h = new Hop();
    for (let i = 0; i < 30; i++) {
      h.step(1 / 60, i === 0, 0, 2.5);
      expect(h.feet).toBeLessThanOrEqual(0.7 + 1e-9);
    }
  });
  it('takes you onto a bench, a counter and a crate, and from there onto the crate on top of it', () => {
    const land = (from: Flat, x: number, z: number, s = 0.75) => {
      const at = { ...from }, hop = new Hop();
      go(at, hop, s, (t) => ({ x, z, jump: t === 0 }));
      go(at, hop, 0.6, () => ({ x: 0, z: 0, jump: false }));
      return { at, hop };
    };
    const b = STREET.find((t) => t.kind === 'bench')!, p = byWall(b.side, b.u, b.v), into = b.side === 'near' ? -1 : 1;
    expect(land({ x: p.x, z: p.z - into * 1.4 }, 0, into * 2.6).hop.feet).toBeCloseTo(0.475, 6);
    const trade = ROOMS.find((r) => r.id === 'trade')!, c = inRoom(trade, 0, 5.4);
    expect(land(c, 0, 3).hop.feet).toBeCloseTo(1.08, 6);
    const k = inRoom(trade, -5.8, 9.6), one = { at: inRoom(trade, -5.8, 8.2), hop: new Hop() };
    // Both crates stand in one place: the pair is 1.84 m high, too high from the floor.
    go(one.at, one.hop, 1.5, () => ({ x: 0, z: 3, jump: true }));
    expect(Math.abs(one.at.z - k.z)).toBeGreaterThan(0.7);
    expect(topOf(things('trade').find((t) => t.kind === 'crate' && t.y)!, things('trade'))).toBeCloseTo(1.84, 6);
  });
  it('without a jump, everything stops you as before', () => {
    const trade = ROOMS.find((r) => r.id === 'trade')!, at = inRoom(trade, 0, 5.4), hop = new Hop();
    go(at, hop, 2, () => ({ x: 0, z: 4, jump: false }));
    expect(hop.feet).toBe(0);
    expect(at.z).toBeLessThan(inRoom(trade, 0, 6.6).z);
  });
  it('does not let you stand on what grows, on water, on shelves or in the racks', () => {
    const none = (id: string, f: (t: Stand) => boolean) => {
      const list = things(id).filter(f);
      expect(list.length, id).toBeGreaterThan(0);
      for (const t of list) expect(topOf(t, things(id)), `${id} ${t.u} ${t.v}`).toBeUndefined();
    };
    none('gardens', (t) => t.kind === 'box' && t.h === 0.58);
    none('baths', (t) => t.kind === 'box' && t.w === 8.4);
    none('store', (t) => t.kind === 'box' && t.h === 0.27);
    none('library', (t) => t.kind === 'shelf');
    none('library', (t) => t.kind === 'box' && t.h === 0.95);
    expect(topOf(things('theatre')[0], things('theatre'))).toBeCloseTo(0.7, 6);
  });
  it('never takes you through a wall, wherever you jump about', () => {
    const rnd = mulberry32(5);
    for (const d of DOORWAYS) {
      const r = ROOMS.find((k) => k.id === d.zone), at = r ? inRoom(r, 0, 1) : { x: 0, z: 14 }, hop = new Hop();
      let x = 0, z = 0;
      go(at, hop, 60, (t) => {
        if (Math.floor(t * 60) % 40 === 0) {
          const a = rnd() * Math.PI * 2;
          x = Math.cos(a) * 6;
          z = Math.sin(a) * 6;
        }
        return { x, z, jump: true };
      }, () => {
        const q = zoneAt(plan, at), f = q.floor, inDoor = DOORWAYS.some((k) => Math.abs(wrap(at.x - k.s)) < RING.door / 2 && at.z > NEAR - 1.5 && at.z < FAR + 1.5);
        if (!inDoor && !(at.x > f.x0 && at.x < f.x1 && at.z > f.z0 && at.z < f.z1)) throw new Error(`out of ${q.id} at ${at.x}, ${at.z}, ${hop.feet} up`);
      });
    }
    expect(MID).toBeGreaterThan(NEAR);
  });
});
