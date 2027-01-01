import { existsSync, readFileSync } from 'node:fs';
import { blobToPlanet } from '../../src/blob/planetBlob';
import { herTry, landerTry, type LanderTry, type Rnd } from '../../src/data/exams';
import type { HerSeen, LineId } from '../../src/data/lessons';
import { coughAt } from '../../src/data/levels';
import { PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { herFrame, NO_STEPS } from '../../src/data/prices';
import { NO_PARTS, type HullId, type ShipId } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { ExamRun } from '../../src/game/examRun';
import type { FlightInput, Touch } from '../../src/game/flight';
import { Flying, type FlyingHost } from '../../src/game/flying';
import { newHerSeen, newLanderSeen, placeHer, seeHer, seeLander } from '../../src/game/instructor';
import { ShipState } from '../../src/game/shipState';
import { ShuttlePilot } from '../../src/game/shuttlePilot';
import type { PlanetData } from '../../src/planetgen/generate';
import { bodyOf } from '../../src/space/system';
import { NO_HANDS, Voyage, type Hands } from '../../src/space/voyage';
import { gustAt } from '../../src/weather/weather';

export const DT = 1 / 60;
const file = (w: string) => `planets/${w}.planet`;
export const there = existsSync(file('moon-1001'));
const worlds = new Map<string, Promise<PlanetData>>();
export const world = (w: string) => worlds.get(w) ?? worlds.set(w, blobToPlanet(new Uint8Array(readFileSync(file(w))))).get(w)!;
const IDLE: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };
/** Numbers that come out the same every time. */
export const seeded = (n: number): Rnd => {
  const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
  // Small numbers begin alike.
  for (let i = 0; i < 5; i++) next();
  return next;
};

type Spot = { x: number; z: number };
/** Keys that hold a height and go to a place at up to `v` m/s: for rings and lights, where the autopilot would land. */
export function across(f: Flying, w: FlyingHost, to: Spot, high: number, v: number, through: boolean): FlightInput {
  const g = f.flight, S = g.spec, dx = to.x - g.x, dz = to.z - g.z, d = Math.hypot(dx, dz) || 1, most = Math.min(through ? 0.7 : 0.35, (S.habit.most ?? 1) * 0.95);
  const fast = through ? v : Math.min(v, Math.sqrt(2 * 0.11 * w.gravity * d) * 0.9, d * 0.2), blow = (T.flight.wind * S.mass) / (S.mass + w.cargoKg());
  let ax = ((dx / d) * fast - g.vx) * 0.5 - w.wind.x * blow, az = ((dz / d) * fast - g.vz) * 0.5 - w.wind.z * blow;
  const sy = Math.sin(g.yaw), cy = Math.cos(g.yaw);
  ax -= -sy * g.load.pullF + cy * g.load.pullR;
  az -= -cy * g.load.pullF - sy * g.load.pullR;
  const a = Math.hypot(ax, az), k = a > 1e-6 ? Math.min(most, Math.atan(a / w.gravity)) / a : 0, key = (e: number, spin: number) => Math.max(-1, Math.min(1, ((e - spin * S.turnEase) * 3) / S.tiltRate));
  const up = f.view.height, want = Math.max(-5, Math.min(5, (high - up) * 0.4)), H = S.habit, push = Math.max(S.engine.min, S.engine.perG * w.gravity), over = g.throttle - w.gravity / push;
  const vy = H.up + H.down < 0.9 ? g.vy : g.vy + ((over > 0 ? H.down : -H.up) * push * over * over) / 2;
  return { engine: vy < want, forward: key((-sy * ax - cy * az) * k - g.tiltF, g.spinF), right: key((cy * ax - sy * az) * k - g.tiltR, g.spinR), left: 0 };
}

/** A lander over the real ground of a world, and what flies it to where it should go. */
export async function craftOver(worldId: string, id: ShipId, on: { landed(t: Touch): void; crashed(t: Touch): void; away(): void; full(): boolean }) {
  const p = await world(worldId), t = PLANET_TYPES[p.meta.typeId as PlanetTypeId], h = (x: number, z: number) => p.heights.height(x, z), state = new ShipState({ x: 2000, y: 0, z: 2000 });
  state.become(id, NO_PARTS());
  const host: FlyingHost = {
    gravity: t.gravity, air: t.wind > 0, wind: { x: 0, z: 0 }, size: p.meta.size, solid: (x, y, z) => h(x, z) - y,
    // As in the game: looked for from y down, and from inside the rock it is not found.
    ground: (x, z, y) => Math.min(h(x, z), y + 0.5), cargoKg: () => (on.full() ? state.spec.holdKg : 0), clear: () => true, say: () => {},
    tookOff: () => {}, landed: (q) => on.landed(q), wrecked: (q) => on.crashed(q), away: () => on.away(), arrived: () => {},
  };
  const f = new Flying(state, host, []);
  let pilot: ShuttlePilot | null = null, key = '';
  /** Down in a circle: where it is flattest, the nearer to the middle the better; null: up and away. */
  const pilotTo = (c: (Spot & { r: number }) | null): FlightInput => {
    const now = c ? `${c.x} ${c.z}` : 'up';
    if (now !== key) {
      key = now;
      state.leg = { kind: 'ground' };
      pilot = new ShuttlePilot('save', state, host);
      if (c) {
        let best: Spot = c, least = Infinity;
        for (let r = 0; r <= c.r * 0.6; r += 0.5) for (let a = 0; a < 6.28; a += 0.4) {
          const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, o = state.spec.footOut * 0.71, q = [h(x + o, z + o), h(x - o, z + o), h(x - o, z - o), h(x + o, z - o)], rough = Math.max(...q) - Math.min(...q) + r * 0.05;
          if (rough < least) [least, best] = [rough, { x, z }];
        }
        pilot.goal = best;
        (pilot as unknown as { looked: boolean }).looked = true;
      }
    }
    return { ...pilot!.fly(f.flight, state, host) };
  };
  const blow = (wind: number, steady: boolean, s: number) => {
    const g = (wind / T.flight.wind) * (steady ? 0.85 + 0.15 * gustAt(s) : gustAt(s));
    host.wind.x = t.windDir[0] * g;
    host.wind.z = t.windDir[1] * g;
  };
  return { f, host, h, pilotTo, blow };
}

export interface Flown { passed: boolean; why: string; mistakes: string[]; said: LineId[]; s: number; surprised: boolean }
/** Flies a try at a shuttle's exam; `flies`: by a good pilot, else nobody does. */
export async function flyTry(t: LanderTry, flies = true, most = 500): Promise<Flown> {
  const run = new ExamRun(t), seen = newLanderSeen(), said: LineId[] = [];
  let mark: Spot | null = null;
  const c = await craftOver(t.from.world, t.craft, {
    full: () => t.odds.full, crashed: () => run.crashed('crashDown', 'crash', seen),
    landed: (q) => {
      seeLander(c.f, c.host, mark, seen);
      if (run.touched(q, seen)) c.f.state.bent = -1;
    },
    away: () => run.away(c.f.view.height, seen),
  });
  const { x, z } = t.from.at!;
  c.f.put(x, z, 0, t.from.up, t.from.fuel);
  let s = 0;
  for (; s < most && !run.over; s += DT) {
    const step = run.step!;
    mark = step.at ?? step.gate ?? null;
    c.blow(t.odds.wind, t.odds.steady, s);
    const k = !flies ? IDLE : step.gate ? across(c.f, c.host, step.gate, step.gate.up, 9, true) : c.pilotTo(step.at ?? null);
    if (t.odds.coughs && c.f.up && coughAt(s)) k.engine = false;
    c.f.step(DT, k, true);
    if (c.f.mode === 'up' || c.f.mode === 'ground') run.see(DT, seeLander(c.f, c.host, mark, seen));
    said.push(...run.take());
  }
  return { passed: !!run.over?.passed, why: run.over?.text ?? 'never ended', mistakes: run.mistakes.map((m) => `${m.text} (${m.t.toFixed(0)} s)`), said, s: Math.round(s), surprised: run.surprised };
}

/** The same for a mothership; `hands` flies her. */
export function flyHerTry(craft: HullId, rnd: Rnd, which: number, hands: (y: Voyage, seen: HerSeen) => Hands, most = 4000): Flown {
  const t = herTry(craft, rnd, which), y = new Voyage([], () => t.from.cargo ?? 0, 0, herFrame(NO_STEPS(), craft)), run = new ExamRun(t), seen = newHerSeen(), said: LineId[] = [];
  placeHer(y, t.from);
  let s = 0;
  for (; s < most && !run.over; s += 0.2) {
    y.setTarget(bodyOf(y.bodies, run.step!.to!)!);
    const k = hands(y, seen), before = y.time;
    // Time is made to run while she drifts, as a player does; it slows by itself.
    if (y.mode === 'fly' && y.warp === 1 && !k.engine && !k.back && !k.yaw && !k.pitch && seen.brake > 60 && s > 5) y.warp = 4;
    const e = y.step(0.2, k);
    if (e?.kind === 'hit') run.crashed('fell', 'fell', null);
    seeHer(y, seen);
    if (e?.kind === 'arrived') {
      run.arrived(e.at.id, seen);
      if (!run.over) {
        y.setTarget(bodyOf(y.bodies, run.step!.to!)!);
        y.leave();
      }
      run.changed = false;
      continue;
    }
    if (y.mode !== 'fly') continue;
    run.see(y.time - before, seen);
    if (run.changed && t.odds.keeps < 1) {
      y.fuel *= t.odds.keeps;
      t.odds.keeps = 1;
    }
    run.changed = false;
    if (y.fuel <= 0) run.dry();
    said.push(...run.take());
  }
  return { passed: !!run.over?.passed, why: run.over?.text ?? 'never ended', mistakes: run.mistakes.map((m) => `${m.text} (${m.t.toFixed(0)} s)`), said, s: Math.round(s), surprised: run.surprised };
}
export { landerTry, NO_HANDS };
