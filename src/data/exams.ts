import type { Craft } from '../game/licences';
import { makeBodies, posAt } from '../space/system';
import type { WeatherId } from '../weather/weather';
import { EXAM_PLACES, type Spot } from './examPlaces';
import type { Gate, HerFrom, HerSeen, LanderFrom, LanderSeen, LineId } from './lessons';
import type { Circle } from './levels';
import { HULLS, type HullId, type ShipId } from './ships';

/** One thing an exam asks for. A circle is landed in, a gate flown through, a world or the station come to; `climb`: get away. */
export interface Step {
  goal: string;
  at?: Circle; gate?: Gate; to?: string; climb?: true;
  /** On the ground there the hold is filled. */
  loads?: true;
}
/** A mistake as it is seen in the air; `drill`: which of the ship's drills teaches it, from 0; `hold`: s it must last. */
export interface Rule<S> { text: string; drill: number; hold?: number; when(s: S, step: Step): boolean }
/** What is odd about a try, and may change on the way. */
export interface ExamOdds { wind: number; steady: boolean; dead: boolean; coughs: boolean; full: boolean; /** Share of her fuel that is left. */ keeps: number }
export type SurpriseId = 'moved' | 'dials' | 'gust' | 'turned' | 'cough' | 'target' | 'fuel';
export interface Surprise<S> { id: SurpriseId; line: LineId; text: string; when(s: S, n: number): boolean; change(t: Try<S>): void }
/** One go at an exam: another place, hour or wind each time. */
export interface Try<S> {
  craft: Craft;
  opens: LineId;
  steps: Step[];
  rules: readonly Rule<S>[];
  surprise: Surprise<S>;
  /** s there are, or null. */
  time: number | null;
  /** m/s a touchdown may have, where that is less than what the legs take. */
  soft: number | null;
  odds: ExamOdds;
}
export type LanderTry = Try<LanderSeen> & { ship: 'lander'; craft: ShipId; from: LanderFrom; sky: { hour: number; weather: WeatherId | null } };
export type HerTry = Try<HerSeen> & { ship: 'her'; craft: HullId; from: HerFrom };
export type AnyTry = LanderTry | HerTry;

/** So many small mistakes are forgiven; one more is too many. */
export const FORGIVEN = 3;
const MOON = 'moon-1001', STORM = 'storm-1002', GIANT = 'giant-1004', ICE = 'ice-1005', ROCK = 'asteroid-1003', STATION = 'station';
const circle = (p: Spot, r: number): Circle => ({ x: p.x, z: p.z, r });
const across = (r: number) => `${r * 2} m across`;
export type Rnd = () => number;
const one = <T>(rnd: Rnd, of: readonly T[]): T => of[Math.min(of.length - 1, Math.floor(rnd() * of.length))];

// ---------- the shuttles ----------

/** The drill, by ship, that teaches: to brake, to lean, to stop a drift, to touch down, to land where you want. */
interface Teaches { brake: number; lean: number; drift: number; touch: number; aim: number }
const landerRules = (d: Teaches): Rule<LanderSeen>[] => [
  { text: 'Braked too late', drill: d.brake, when: (s) => s.up && s.climb < -5 && s.height < (s.climb ** 2 - 12) / (2 * s.brakes) },
  { text: 'Leaned too far', drill: d.lean, hold: 0.4, when: (s) => s.tilt > 46 },
  { text: 'Drifted near the ground', drill: d.drift, hold: 0.3, when: (s, p) => !!p.at && s.up && s.height < 5 && s.climb < -0.3 && s.side > 3 },
];
/** Going up again although the place to land is just below: the engine was let go too late. */
const roseAgain = (drill: number): Rule<LanderSeen> => ({ text: 'Went up again on the way down', drill, hold: 0.5, when: (s, p) => !!p.at && s.up && s.far < p.at.r * 2 && s.height > 3 && s.height < 60 && s.climb > 2.5 });

const near = (far: number) => (s: LanderSeen) => s.up && s.far < far;
/** The place the step at hand lands in is another one now. */
const moved = (step: number, to: Circle, when: (s: LanderSeen) => boolean): Surprise<LanderSeen> => ({
  id: 'moved', line: 'sMoved', text: 'That place is blocked. Land in the new circle', when: (s, n) => n === step && when(s), change: (t) => void (t.steps[step] = { ...t.steps[step], at: to }),
});
const dials = (step: number, when: (s: LanderSeen) => boolean = () => true): Surprise<LanderSeen> => ({ id: 'dials', line: 'sDials', text: 'Your speed and tilt dials are dead', when: (s, n) => n === step && when(s), change: (t) => void (t.odds.dead = true) });
const gust = (step: number, push: number, when: (s: LanderSeen) => boolean): Surprise<LanderSeen> => ({
  id: 'gust', line: 'sGust', text: 'A strong wind has come up', when: (s, n) => n === step && when(s), change: (t) => void Object.assign(t.odds, { wind: push, steady: false }),
});
const turned = (when: (s: LanderSeen) => boolean): Surprise<LanderSeen> => ({ id: 'turned', line: 'sTurned', text: 'The wind has turned round', when, change: (t) => void (t.odds.wind = -t.odds.wind) });
const cough = (step: number, when: (s: LanderSeen) => boolean): Surprise<LanderSeen> => ({ id: 'cough', line: 'sCough', text: 'Your engine keeps cutting out', when: (s, n) => n === step && when(s), change: (t) => void (t.odds.coughs = true) });

interface Job { world: string; up: number | null; from: Spot; steps: Step[]; surprises: readonly Surprise<LanderSeen>[]; rules: Rule<LanderSeen>[]; opens: LineId; time?: number; soft?: number; wind?: number; weather?: WeatherId | null }
const HOME: Step = { goal: 'Climb home: past 600 m at 20 m/s or more', climb: true };
/** `far` m from a place, on a side of its own each time. */
const beside = (p: Spot, far: number, rnd: Rnd): Spot => {
  const a = rnd() * Math.PI * 2;
  return { x: p.x + Math.cos(a) * far, z: p.z + Math.sin(a) * far };
};
const SCHOOL: Teaches = { brake: 2, lean: 1, drift: 1, touch: 2, aim: 1 };
const JOBS: Readonly<Record<ShipId, (rnd: Rnd) => Job>> = {
  basic: (rnd) => {
    const [b, c, a] = one(rnd, EXAM_PLACES.moon), r = 9;
    return {
      world: MOON, up: null, from: a, opens: 'xBasic', steps: [{ goal: `Take off, and land in the circle, ${across(r)}`, at: circle(b, r) }, HOME],
      surprises: [moved(0, circle(c, r), near(70)), dials(0, near(80))], rules: landerRules(SCHOOL),
    };
  },
  scout: (rnd) => {
    const [b, , a] = one(rnd, EXAM_PLACES.ice), r = 9, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), side = rnd() < 0.5 ? 1 : -1, yaw = Math.atan2(-dx, -dz);
    const gate = (k: number, off: number, up: number): Step => ({ goal: `Fly through gate ${Math.round(k * 4)} of 3`, gate: { x: a.x + dx * k + (-dz / l) * off * side, z: a.z + dz * k + (dx / l) * off * side, up, r: 14, yaw } });
    return {
      world: ICE, up: 60, from: a, opens: 'xScout', time: 150, steps: [gate(0.25, 12, 60), gate(0.5, -12, 48), gate(0.75, 8, 60), { goal: `Land in the circle, ${across(r)}`, at: circle(b, r) }],
      surprises: [dials(2), gust(2, 0.35, () => true)],
      rules: [...landerRules({ brake: 1, lean: 0, drift: 1, touch: 1, aim: 1 })],
    };
  },
  needle: (rnd) => {
    const [b] = one(rnd, EXAM_PLACES.canyon), r = 8;
    return {
      world: STORM, up: 170, from: beside(b, 25, rnd), opens: 'xNeedle', steps: [{ goal: `Go down between the walls, and land in the circle, ${across(r)}`, at: circle(b, r) }, HOME],
      surprises: [gust(0, 0.45, (s) => s.height < 80), cough(0, (s) => s.height < 90)], rules: [...landerRules({ brake: 0, lean: 2, drift: 2, touch: 0, aim: 2 }), roseAgain(1)],
    };
  },
  crew: (rnd) => {
    const [b, c, a] = one(rnd, EXAM_PLACES.storm), r = 10, wind = 0.35 + rnd() * 0.15;
    return {
      world: STORM, up: 90, from: a, opens: 'xCrew', soft: 2.4, wind: rnd() < 0.5 ? wind : -wind, weather: 'breezy', steps: [{ goal: `Land in the circle, slower than 2.4 m/s: you have passengers`, at: circle(b, r) }],
      surprises: [turned(near(90)), moved(0, circle(c, r), near(80))], rules: landerRules({ brake: 1, lean: 0, drift: 2, touch: 2, aim: 1 }),
    };
  },
  bulldog: (rnd) => {
    const [b, c] = one(rnd, EXAM_PLACES.slope), r = 7;
    return {
      world: GIANT, up: 150, from: beside(b, 60, rnd), opens: 'xBulldog', steps: [{ goal: `Land on the slope, in the circle, ${across(r)}`, at: circle(b, r) }],
      surprises: [moved(0, circle(c, r), (s) => s.far < 45), dials(0, (s) => s.height < 100)], rules: [...landerRules({ brake: 0, lean: 1, drift: 1, touch: 0, aim: 2 }), roseAgain(0)],
    };
  },
  hauler: (rnd) => {
    const [b, c, a] = one(rnd, EXAM_PLACES.moon), r = 10;
    return {
      world: MOON, up: 110, from: beside(a, 40, rnd), opens: 'xHauler',
      steps: [{ goal: `Land in the first circle, and pick up 120 t`, at: circle(a, r), loads: true }, { goal: `Bring the load to the second circle, ${across(r)}`, at: circle(b, r) }],
      surprises: [moved(1, circle(c, r), near(80)), gust(1, 0.25, near(110))],
      rules: [...landerRules({ brake: 0, lean: 1, drift: 2, touch: 2, aim: 2 }), { text: 'The load swung too much', drill: 1, hold: 0.3, when: (s) => s.up && s.load > 1.5 }],
    };
  },
};
/** What each ship's touchdown and aim are taught by: for the mistakes made on the ground. */
export const GROUND: Readonly<Record<ShipId, { touch: number; aim: number }>> = { basic: { touch: 2, aim: 1 }, scout: { touch: 1, aim: 1 }, needle: { touch: 0, aim: 2 }, crew: { touch: 2, aim: 1 }, bulldog: { touch: 0, aim: 2 }, hauler: { touch: 2, aim: 2 } };

export function landerTry(craft: ShipId, rnd: Rnd, which?: number): LanderTry {
  const j = JOBS[craft](rnd), first = j.steps[0].at ?? j.steps[0].gate!, storm = j.world === STORM || j.world === GIANT;
  return {
    ship: 'lander', craft, opens: j.opens, steps: j.steps, rules: j.rules, surprise: which === undefined ? one(rnd, j.surprises) : j.surprises[which % j.surprises.length], time: j.time ?? null, soft: j.soft ?? null,
    from: { world: j.world, up: j.up, aside: 0, mark: null, full: false, fuel: 1, at: { x: j.from.x, z: j.from.z }, face: { x: first.x, z: first.z } },
    sky: { hour: 8 + rnd() * 8, weather: j.weather ?? (storm ? (j.world === GIANT ? 'hazy' : 'clear') : null) },
    odds: { wind: j.wind ?? 0, steady: true, dead: false, coughs: false, full: false, keeps: 1 },
  };
}

// ---------- the motherships ----------

/** Well inside its reach and still too fast: she goes by. */
const fast = (drill: number): Rule<HerSeen> => ({ text: 'Came in too fast to be caught', drill, when: (s) => s.at === null && s.far < s.cap * 0.55 && s.speed > s.capV });
const late = (drill: number): Rule<HerSeen> => ({ text: 'Braked too late', drill, hold: 1, when: (s) => s.at === null && s.far > s.cap && s.closing > s.capV && s.brake < -25 });
const past = (drill: number): Rule<HerSeen> => ({ text: 'Flew past', drill, hold: 2, when: (s) => s.at === null && s.closing < -0.1 && s.far > s.cap && s.far < s.cap * 3 && !s.leaves });
const NAMES: Readonly<Record<string, string>> = { [MOON]: 'the Calm moon', [ICE]: 'the Ice moon', [ROCK]: 'the Asteroid', [STATION]: 'the station', [STORM]: 'the Storm world' };
const speeds: Readonly<Record<string, number>> = { [MOON]: 260, [ICE]: 240, [ROCK]: 150, [STATION]: 100, [STORM]: 400 };
const come = (to: string): Step => ({ goal: to === STATION ? 'Dock at the station, slower than 100 m/s' : `Enter orbit around ${NAMES[to]}, slower than ${speeds[to]} m/s`, to });

const lostFuel = (keeps: number, n = 0): Surprise<HerSeen> => ({ id: 'fuel', line: 'sFuel', text: 'You have lost fuel. Burn less', when: (s, k) => k === n && s.closing > 0.15 && !s.leaves, change: (t) => void (t.odds.keeps = keeps) });
/** Another target for the step at hand, told while there is still time to turn. */
const elsewhere = (n: number, to: string): Surprise<HerSeen> => ({ id: 'target', line: 'sTarget', text: `Change of plan: go to ${NAMES[to]}`, when: (s, k) => k === n && s.at === null && s.closing > 0.12, change: (t) => void (t.steps[n] = come(to)) });

interface Trip { from: HerFrom; steps: Step[]; surprises: readonly Surprise<HerSeen>[]; rules: Rule<HerSeen>[]; opens: LineId; time?: number; /** Ways that must be open, and km they may be long. */ ways: readonly (readonly [string, string])[]; most: number }
const TRIPS: Readonly<Record<HullId, Trip>> = {
  standard: {
    opens: 'xStandard', from: { by: STATION, free: null, target: MOON }, steps: [come(MOON), come(ICE)], ways: [[STATION, MOON], [MOON, ICE], [MOON, ROCK]], most: 520,
    surprises: [elsewhere(1, ROCK), lostFuel(0.55)], rules: [fast(3), late(2), past(2)],
  },
  ox: {
    opens: 'xOx', from: { by: MOON, free: { km: 170, closing: 0.75 }, target: MOON, cargo: 600 }, steps: [come(MOON), come(STATION)], ways: [[MOON, STATION]], most: 480,
    surprises: [lostFuel(0.6, 1), lostFuel(0.6, 0)],
    rules: [fast(1), late(1), past(1), { text: 'Turned the ship round to brake', drill: 0, hold: 2, when: (s, p) => p.to === MOON && s.at === null && s.burning && s.closing > s.capV && s.cross < 35 }],
  },
  clipper: {
    opens: 'xClipper', from: { by: STATION, free: null, target: ROCK }, steps: [come(ROCK)], ways: [[STATION, ROCK], [STATION, ICE]], most: 420, time: 600,
    surprises: [elsewhere(0, ICE), lostFuel(0.5)], rules: [fast(2), late(2), past(2), { text: 'The engine got too hot, and shut off', drill: 0, when: (s) => s.hot }],
  },
  freighter: {
    opens: 'xFreighter', from: { by: MOON, free: null, target: STATION, cargo: 800 }, steps: [come(STATION)], ways: [[MOON, STATION]], most: 480,
    surprises: [lostFuel(0.6)], rules: [fast(2), late(2), past(2), { text: 'Pushed while the tail was swinging', drill: 1, hold: 0.8, when: (s) => s.burning && Math.abs(s.tail) > 0.12 }],
  },
  carrier: {
    opens: 'xCarrier', from: { by: STATION, free: null, target: ICE }, steps: [come(ICE), come(MOON)], ways: [[STATION, ICE], [ICE, MOON], [ICE, ROCK]], most: 520,
    surprises: [elsewhere(1, ROCK), lostFuel(0.6)], rules: [fast(2), late(2), past(2), { text: 'Arrived sliding sideways', drill: 2, when: (s) => s.at === null && s.far < s.cap * 1.05 && s.slide > Math.max(0.09, s.capV * 0.55) }],
  },
};
/** When the ways are open: no world lies in them, and none is too long. */
export function openTime(rnd: Rnd, ways: Trip['ways'], most: number): number {
  const all = makeBodies([]), of = (id: string) => all.find((b) => b.id === id)!, p = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0 }, c = { x: 0, y: 0, z: 0 };
  let best = 0, least = Infinity;
  for (let i = 0; i < 400; i++) {
    const t = rnd() * 400_000;
    let bad = 0;
    for (const [a, b] of ways) {
      posAt(of(a), t, p);
      posAt(of(b), t, q);
      const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
      bad += Math.max(0, l - most) + Math.max(0, 150 - l);
      for (const o of all) {
        if (!o.R || o.id === a || o.id === b) continue;
        posAt(o, t, c);
        const k = Math.max(0, Math.min(1, ((c.x - p.x) * dx + (c.z - p.z) * dz) / (l * l))), off = Math.hypot(p.x + dx * k - c.x, p.z + dz * k - c.z);
        bad += Math.max(0, o.R * 1.6 + 35 - off);
      }
    }
    if (bad <= 0) return t;
    if (bad < least) [least, best] = [bad, t];
  }
  return best;
}
export function herTry(craft: HullId, rnd: Rnd, which?: number): HerTry {
  const j = TRIPS[craft];
  return {
    ship: 'her', craft, opens: j.opens, steps: j.steps.map((s) => ({ ...s })), rules: j.rules, surprise: which === undefined ? one(rnd, j.surprises) : j.surprises[which % j.surprises.length], time: j.time ?? null, soft: null,
    from: { ...j.from, time: openTime(rnd, j.ways, j.most) }, odds: { wind: 0, steady: true, dead: false, coughs: false, full: !!j.from.cargo, keeps: 1 },
  };
}

// ---------- what is told of them before ----------

/** An exam as it stands in the list. */
export interface Exam { exam: true; craft: Craft; ship: 'lander' | 'her'; name: string; does: string }
const E = (craft: ShipId | HullId, name: string, does: string): Exam => ({ exam: true, craft, ship: Object.hasOwn(HULLS, craft) ? 'her' : 'lander', name, does });
export const EXAMS: Readonly<Record<Craft, Exam>> = {
  basic: E('basic', 'First delivery', 'Take off, land in the circle, and climb home'),
  scout: E('scout', 'Three gates', 'Fly through three gates, then land before the time is up'),
  needle: E('needle', 'Down the canyon', 'Go down between the walls, land, and climb out again'),
  crew: E('crew', 'Four passengers', 'Cross in the wind, and land so softly that nobody falls'),
  bulldog: E('bulldog', 'The rough slope', 'Land in a small circle on a slope of the giant'),
  hauler: E('hauler', 'Pick up and deliver', 'Land empty, take 120 t, and land again with a load that swings'),
  standard: E('standard', 'First round trip', 'From the station to the Calm moon, then on to the Ice moon'),
  ox: E('ox', 'Too fast with a full hold', 'Brake for the moon without turning round, then dock at the station'),
  clipper: E('clipper', 'The urgent call', 'Reach the Asteroid in ten minutes, and never let the engine shut off'),
  freighter: E('freighter', '800 t to the station', 'Bring a full hold home, and keep the tail still while you push'),
  carrier: E('carrier', 'The shuttle round', 'To the Ice moon, then to the Calm moon, and arrive without a slide'),
};
export const isExam = (l: object): l is Exam => 'exam' in l;
export const tryOf = (e: Exam, rnd: Rnd = Math.random): AnyTry => (e.ship === 'lander' ? landerTry(e.craft as ShipId, rnd) : herTry(e.craft as HullId, rnd));
