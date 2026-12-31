import type { Craft } from '../game/licences';
import { EXAM_PLACES } from './examPlaces';
import { dry, HER_LESSONS, LANDER_LESSONS, type HerFrom, type HerLesson, type HerSeen, type LanderFrom, type LanderLesson, type LanderSeen, type Lesson, type LineId, type Part } from './lessons';
import { landIn } from './levels';
import type { HullId, ShipId } from './ships';

/** A drill of one ship (ship exams design): it has the shape of a lesson, and is flown as one. The first two ships' are the ten lessons. */
export type Drill = (LanderLesson & { craft: ShipId }) | (HerLesson & { craft: HullId });
export const isDrill = (l: object): l is Drill => 'craft' in l && !('exam' in l);

const MOON = 'moon-1001', STORM = 'storm-1002', GIANT = 'giant-1004', ICE = 'ice-1005', ROCK = 'asteroid-1003', STATION = 'station';

// ---------- the shuttles ----------

const bent = (s: LanderSeen): LineId | null => (s.touch === 'hard' ? 'bent' : s.away !== null ? 'vAway' : dry(s));
/** To a light, and to a stand over it. */
const go = (say: LineId, help: readonly LineId[]): Part<LanderSeen> => ({ say, help, goal: 'Fly to the light', done: (s) => s.far < 45, left: (s) => s.far, quiet: ['side'] });
const stop = (say: LineId, help: LineId, goal = 'Stop above the light, slower than 1 m/s', still: (s: LanderSeen) => boolean = () => true, hold = 0): Part<LanderSeen> => ({
  say, goal, hold, quiet: ['side'], help: [{ line: 'l2Past', when: (s) => s.far > 45 }, { line: help, when: (s) => s.far <= 45 }],
  done: (s) => s.up && s.far < 15 && s.side < 1.2 && still(s), left: (s) => Math.max(0, s.far - 12) + s.side,
});
/** Between two heights for a while. */
const between = (say: LineId, help: LineId, lo: number, hi: number, hold: number, more: Partial<Part<LanderSeen>> = {}): Part<LanderSeen> => ({
  say, help: [help], goal: `Stay between ${lo} and ${hi} m for ${hold} seconds`, hold, done: (s) => s.up && s.height >= lo && s.height <= hi, left: (s) => Math.max(0, s.height - hi, lo - s.height), ...more,
});

const [ICE_TO, , ICE_FROM] = EXAM_PLACES.ice[1], [STORM_AT] = EXAM_PLACES.storm[1], [SLOPE_AT] = EXAM_PLACES.slope[1], [CANYON_AT] = EXAM_PLACES.canyon[0], [HAULER_AT] = EXAM_PLACES.moon[3];
/** A ring a share `k` of the way over the ice, `off` m to its side. */
const ring = (say: LineId, k: number, off: number, up: number): Part<LanderSeen> => {
  const dx = ICE_TO.x - ICE_FROM.x, dz = ICE_TO.z - ICE_FROM.z, l = Math.hypot(dx, dz), r = 13;
  const gate = { x: ICE_FROM.x + dx * k - (dz / l) * off, z: ICE_FROM.z + dz * k + (dx / l) * off, up, r, yaw: Math.atan2(-dx, -dz) };
  return { say, help: ['kGateHelp'], goal: `Fly through the ring, ${up} m up`, gate, quiet: ['side'], done: (s) => s.up && Math.hypot(s.far, s.height - up) < r, left: (s) => s.far };
};
const CLEAR = { hour: 12, weather: 'clear' as const };

interface One { name: string; does: string; from: Partial<LanderFrom>; parts: readonly Part<LanderSeen>[] }
const SHUTTLES: Readonly<Record<Exclude<ShipId, 'basic'>, readonly One[]>> = {
  scout: [
    {
      name: 'Let go early', does: 'Tilt the ship, and bring it level again', from: { world: ICE, up: 120 },
      parts: [
        { say: 'kScout', help: ['kScoutHelp'], goal: 'Tilt more than 12°: W S A D', done: (s) => s.up && s.tilt > 12, left: (s) => 12 - s.tilt, quiet: ['side'] },
        { say: 'kScoutBack', help: ['kScoutBackHelp'], goal: 'Bring the ship level, and keep it level for 3 seconds', done: (s) => s.up && s.tilt < 4, hold: 3, left: (s) => s.tilt, quiet: ['side'] },
      ],
    },
    { name: 'Stop from full speed', does: 'Race to a light 200 m away, and stop there', from: { world: MOON, up: 70, mark: 200 }, parts: [go('kScoutStop', ['l2GoHelp', 'l2GoHelp2']), stop('l2Stop', 'kScoutStopHelp')] },
    { name: 'Through the rings', does: 'Fly through one ring, then two more', from: { world: ICE, up: 50, at: { ...ICE_FROM }, face: { ...ICE_TO } }, parts: [ring('kGates', 0.25, 0, 50), ring('kGates2', 0.5, 16, 40), ring('kGates3', 0.75, -14, 60)] },
  ],
  needle: [
    { name: 'Press before you need it', does: 'Slow down, and hold a height with a late engine', from: { world: MOON, up: 120 }, parts: [between('kNeedle', 'kNeedleHelp', 20, 60, 6)] },
    {
      name: 'Let go before it is enough', does: 'Take off, and stop climbing in time', from: { world: ICE },
      parts: [between('kNeedleUp', 'kNeedleUpHelp', 80, 110, 5, { fails: (s) => (s.height > 160 ? 'kNeedleUpHelp' : null) })],
    },
    {
      name: 'Between two walls', does: 'Hover low in a canyon', from: { world: STORM, up: 150, at: { x: CANYON_AT.x + 6, z: CANYON_AT.z }, sky: CLEAR },
      parts: [between('kNeedleWalls', 'kNeedleWallsHelp', 20, 50, 6, { goal: 'Hover between 20 and 50 m, over the light, for 6 seconds', at: { ...CANYON_AT, r: 8 }, done: (s) => s.up && s.height >= 20 && s.height <= 50 && s.far < 14 })],
    },
  ],
  crew: [
    {
      name: 'Hold, let go, watch', does: 'Learn how far it tilts, and how it levels itself', from: { world: MOON, up: 110 },
      parts: [
        { say: 'kCrew', help: ['kCrewHelp'], goal: 'Hold a tilt key: tilt 15°', done: (s) => s.up && s.tilt > 15, hold: 0.5, left: (s) => 15 - s.tilt, quiet: ['side'] },
        { say: 'kCrewLet', help: ['kCrewLetHelp'], goal: 'Let go, and wait until the ship is level', done: (s) => s.up && s.tilt < 3, hold: 2, left: (s) => s.tilt, quiet: ['side'] },
      ],
    },
    { name: 'Begin to stop early', does: 'Fly to a light, and stop in time', from: { world: ICE, up: 60, mark: 160 }, parts: [go('kCrewGo', ['l2GoHelp']), stop('kCrewStop', 'kCrewStopHelp')] },
    {
      name: 'Lean into the wind', does: 'Land on the storm world in steady wind', from: { world: STORM, up: 110, at: { x: STORM_AT.x + 40, z: STORM_AT.z + 20 }, wind: 0.4, sky: { hour: 12, weather: 'breezy' } },
      parts: [landIn('kCrewWind', 'Land in the circle, 24 m across', { ...STORM_AT, r: 12 }, ['kCrewWindHelp', 'vHelp'])],
    },
  ],
  bulldog: [
    { name: 'Short taps', does: 'Come down slowly with an engine that is all or nothing', from: { world: MOON, up: 110 }, parts: [{ say: 'kBulldog', help: ['kBulldogHelp'], goal: 'Come down at 1 to 5 m/s for 5 seconds: tap Space', done: (s) => s.up && s.climb < -1 && s.climb > -5, hold: 5, left: () => 0 }] },
    { name: 'Lean early, level early', does: 'Fly to a light with a ship that is slow to tilt', from: { world: ICE, up: 70, mark: 150 }, parts: [go('kBulldogGo', ['kBulldogGoHelp', 'l2GoHelp']), stop('kBulldogStop', 'kBulldogGoHelp')] },
    {
      name: 'Down on a slope', does: 'Land on the side of a hill on the giant', from: { world: GIANT, up: 120, at: { x: SLOPE_AT.x + 30, z: SLOPE_AT.z }, sky: { hour: 12, weather: 'hazy' } },
      parts: [{ ...landIn('kBulldogSlope', 'Land in the circle, on the slope', { ...SLOPE_AT, r: 9 }, ['kBulldogSlopeHelp', 'vHelp']), quiet: ['steep'] }],
    },
  ],
  hauler: [
    { name: 'Empty', does: 'Fly to a light, and stop there', from: { world: ICE, up: 60, mark: 120 }, parts: [go('kHauler', ['l2GoHelp', 'l2GoHelp2']), stop('l2Stop', 'kHaulerStopHelp')] },
    { name: 'The same, with 120 t', does: 'Stop with a load that swings', from: { world: ICE, up: 60, mark: 120, full: true }, parts: [go('kHaulerFull', ['kHaulerHelp', 'l2GoHelp']), stop('kHaulerStop', 'kHaulerStopHelp', 'Stop above the light, and let the load hang still', (s) => s.load < 0.25, 1)] },
    {
      name: 'Land the load', does: 'Land a full ship in a circle', from: { world: MOON, up: 120, full: true, at: { x: HAULER_AT.x + 45, z: HAULER_AT.z + 20 } },
      parts: [landIn('kHaulerLand', 'Land in the circle, 24 m across', { ...HAULER_AT, r: 12 }, ['kHaulerLandHelp', 'vHelp'])],
    },
  ],
};

// ---------- the motherships ----------

/** km/s she sets out with. */
const OUT = 0.4;
const start = (more: Partial<HerFrom> = {}): HerFrom => ({ by: MOON, free: { km: 200, closing: 0 }, target: MOON, ...more });
const spent = (s: HerSeen): LineId | null => (s.fuel <= 0 && s.at === null ? 'herTankOut' : null);
const off = (s: HerSeen) => s.aim >= 12;
const aim = (say: LineId, help: readonly LineId[], more: Partial<Part<HerSeen>> = {}): Part<HerSeen> => ({ say, help, goal: 'Put your crosshair on the circle: A D and the arrows', done: (s) => s.aim < 8, left: (s) => s.aim, ...more });
const setOut = (say: LineId, help: LineId, more: Partial<Part<HerSeen>> = {}, to = OUT): Part<HerSeen> => ({
  say, help: [{ line: 'h1Turn', when: off }, { line: help, when: (s) => !off(s) }], goal: `Hold W until you approach at ${to * 1000} m/s`, done: (s) => s.closing >= to, left: (s) => to - s.closing, ...more,
});
const orbit = (say: LineId, help: readonly LineId[], more: Partial<Part<HerSeen>> = {}): Part<HerSeen> => ({ say, help, goal: 'Reach the Calm moon slower than 260 m/s', done: (s) => s.at === MOON, left: (s) => s.far, ...more });
const dock = (say: LineId, help: readonly LineId[], more: Partial<Part<HerSeen>> = {}): Part<HerSeen> => ({ say, help, goal: 'Reach the station slower than 100 m/s', done: (s) => s.at === STATION, left: (s) => s.far, ...more });
const slides = (say: LineId, most = 0.004): Part<HerSeen> => ({ say, help: ['kCarrierHelp'], goal: `Slide sideways slower than ${most * 1000} m/s: the left and right arrows`, done: (s) => s.slide < most, hold: 1, left: (s) => s.slide * 100 });
const hot = (s: HerSeen): LineId | null => (s.hot ? 'kClipperHot' : null);

interface OneHer { name: string; does: string; from: HerFrom; parts: readonly Part<HerSeen>[] }
const HULL: Readonly<Record<Exclude<HullId, 'standard'>, readonly OneHer[]>> = {
  ox: [
    {
      name: 'Brake with S', does: 'Slow down without turning round', from: start({ free: { km: 105, closing: 0.55 } }),
      parts: [
        { say: 'kOx', help: ['kOxHelp'], goal: 'Keep facing the moon, and hold S until you are slower than 200 m/s', done: (s) => s.closing < 0.2 && s.cross > 90, left: (s) => s.closing, quiet: ['brake'] },
        { say: 'kOxIn', help: ['kOxInHelp'], goal: 'Drift into orbit around the Calm moon', done: (s) => s.at === MOON, left: (s) => s.far },
      ],
    },
    { name: 'Judge how long it takes', does: 'Brake a full hold in time', from: start({ free: { km: 210, closing: 0.7 }, cargo: 600 }), parts: [orbit('kOxLate', ['kOxLateHelp'], { quiet: ['brake'] })] },
    { name: 'Dock without turning', does: 'Aim, push, and brake with your nose to the station', from: { by: STATION, free: { km: 60, closing: 0 }, target: STATION, cargo: 200 }, parts: [setOut('kOxDock', 'h1PushHelp', {}, 0.15), dock('kOxDockIn', ['h4BrakeHelp'], { quiet: ['brake'] })] },
  ],
  clipper: [
    { name: 'Short bursts', does: 'Get up to speed without a hot engine', from: start(), parts: [aim('kClipper', ['h1TurnHelp', 'h1TurnHelp2']), setOut('kClipperPush', 'kClipperHelp', { goal: 'Reach 400 m/s in short burns: never let the engine shut off', fails: hot })] },
    { name: 'Cool down while you turn', does: 'Turn round, and let the engine rest', from: start({ by: ROCK, target: ROCK, free: { km: 260, closing: 0.6 } }), parts: [{ say: 'kClipperCool', help: ['kClipperCoolHelp'], goal: 'Turn the ship around with F, and let the engine get cold', done: (s) => s.cross < 10 && s.heat < 0.1, hold: 2, left: (s) => s.cross + s.heat * 50, fails: hot, quiet: ['brake'] }] },
    { name: 'Brake in bursts', does: 'Come into orbit and never let the engine shut off', from: start({ free: { km: 230, closing: 0.8 } }), parts: [orbit('kClipperBrake', ['kClipperBrakeHelp', 'h3TurnHelp'], { fails: hot })] },
  ],
  freighter: [
    { name: 'Turn, and wait', does: 'Hold the nose still while the tail swings', from: start(), parts: [aim('kFreighter', ['kFreighterHelp', 'h1TurnHelp'], { goal: 'Put your crosshair on the circle, and hold it there for 4 seconds', hold: 4 })] },
    {
      name: 'Push with a still tail', does: 'Set out only when nothing swings', from: start({ by: ICE, target: ICE }),
      parts: [setOut('kFreighterPush', 'kFreighterPushHelp', { goal: 'Reach 400 m/s, and never push while the tail swings', fails: (s) => (s.burning && Math.abs(s.tail) > 0.12 ? 'kFreighterSwung' : null) })],
    },
    { name: 'Dock with a full hold', does: 'Bring 800 t to a stop at the station', from: { by: STATION, free: { km: 75, closing: 0 }, target: STATION, cargo: 800 }, parts: [setOut('kFreighterDock', 'h1PushHelp', {}, 0.16), dock('kFreighterDockIn', ['h4BrakeHelp', 'h3TurnHelp'])] },
  ],
  carrier: [
    { name: 'Turn, then stop the slide', does: 'Take out what a turn leaves', from: start(), parts: [aim('kCarrier', ['h1TurnHelp', 'h1TurnHelp2']), slides('kCarrierSlide', 0.003)] },
    { name: 'Set out straight', does: 'Get up to speed with no slide left', from: start({ by: ICE, target: ICE }), parts: [setOut('kCarrierPush', 'kCarrierPushHelp'), slides('kCarrierStraight')] },
    { name: 'Arrive without a slide', does: 'Turn round, stop the slide, and brake', from: start({ free: { km: 230, closing: 0.55 } }), parts: [orbit('kCarrierBrake', ['h3TurnHelp', 'kCarrierHelp', 'h3BrakeHelp'])] },
  ],
};

const BASE: LanderFrom = { world: MOON, up: null, aside: 0, mark: null, full: false, fuel: 1 };
const idOf = (c: Craft, n: number) => `fly.${c}.d${n}`;
const lander = (c: Exclude<ShipId, 'basic'>): Drill[] => SHUTTLES[c].map((d, i) => ({ ship: 'lander', craft: c, id: idOf(c, i + 1), n: i + 1, name: d.name, does: d.does, legs: [{ from: { ...BASE, ...d.from }, fails: bent, parts: d.parts }] }));
const her = (c: Exclude<HullId, 'standard'>): Drill[] => HULL[c].map((d, i) => ({ ship: 'her', craft: c, id: idOf(c, i + 1), n: i + 1, name: d.name, does: d.does, legs: [{ from: d.from, fails: spent, parts: d.parts }] }));

/** By ship, in the order they are best flown. */
export const DRILLS: Readonly<Record<Craft, readonly Lesson[]>> = {
  basic: LANDER_LESSONS, scout: lander('scout'), needle: lander('needle'), crew: lander('crew'), bulldog: lander('bulldog'), hauler: lander('hauler'),
  standard: HER_LESSONS, ox: her('ox'), clipper: her('clipper'), freighter: her('freighter'), carrier: her('carrier'),
};
/** Whose drill a lesson is. */
export const craftOf = (l: Lesson): Craft => (isDrill(l) ? l.craft : l.ship === 'lander' ? 'basic' : 'standard');
/** What an older journey passed that is this drill now: the one lesson each ship had. */
export const formerly = (l: Lesson): string | null => {
  const c = craftOf(l);
  if (c === 'basic') return l.n <= 3 ? 'fly.basic.lesson' : null;
  if (c === 'standard') return l.n === 1 || l.n === 3 ? 'fly.standard.lesson' : null;
  return l.n === 1 ? `fly.${c}.lesson` : null;
};
