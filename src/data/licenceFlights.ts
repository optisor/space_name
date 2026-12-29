import { CRAFT, craftName, isShuttle, lessonFact, licenceFact, type Craft } from '../game/licences';
import { dry, HER_WARNS, LANDER_WARNS, type HerFrom, type HerLesson, type HerSeen, type LanderLesson, type LanderSeen, type LineId, type Part, type Warning } from './lessons';
import { landIn, type Circle } from './levels';
import type { HullId, ShipId } from './ships';

/** A flight towards a licence (ship looks design, "The licences"): it has the shape of a lesson, and is flown as one. */
export type LicenceFlight = ((LanderLesson & { craft: ShipId }) | (HerLesson & { craft: HullId })) & { exam: boolean };
export const isLicence = (l: object): l is LicenceFlight => 'exam' in l;

const MOON = 'moon-1001';
/** The exam's circle: even ground on the Calm moon, away from the landing zone. */
export const EXAM_CIRCLE: Circle = { x: 3529, z: 1697, r: 8 };
/** The exam begins this high and this far beside it, m. */
const EXAM = { up: 200, out: 60 } as const;

// ---------- the shuttles ----------

const bent = (s: LanderSeen): LineId | null => (s.touch === 'hard' ? 'bent' : s.away !== null ? 'vAway' : dry(s));
const lies = (s: LanderSeen) => !s.up && s.touch === 'safe';
/** Every shuttle's lesson ends with her down on her feet. */
const LAND: Part<LanderSeen>[] = [
  { say: 'kLand', help: ['l3Help'], goal: 'Now land: under 3.5 m/s down, upright', done: (s) => lies(s) || s.height < 30, left: (s) => s.height },
  { say: 'l3Low', help: [{ line: 'l3LowHelp', when: (s) => s.up && s.climb > -0.5 }], goal: 'Land softly: under 3.5 m/s down, upright', done: lies, left: (s) => s.height },
];
/** To a light and to a stand over it; both ways of a ship that is slow to do either. */
const go = (say: LineId, help: readonly LineId[]): Part<LanderSeen> => ({ say, help, goal: 'Fly to the light', done: (s) => s.far < 45, left: (s) => s.far, quiet: ['side'] });
const stop = (say: LineId, help: LineId, still: (s: LanderSeen) => boolean, goal: string, hold = 0): Part<LanderSeen> => ({
  say, goal, hold, quiet: ['side'], help: [{ line: 'l2Past', when: (s) => s.far > 45 }, { line: help, when: (s) => s.far <= 45 }],
  done: (s) => s.up && s.far < 15 && s.side < 1.2 && still(s), left: (s) => Math.max(0, s.far - 12) + s.side,
});

interface Shuttle { does: string; up: number | null; mark: number | null; full?: boolean; parts: readonly Part<LanderSeen>[] }
const SHUTTLES: Readonly<Record<ShipId, Shuttle>> = {
  basic: {
    does: 'Take off, fly to a light, and land', up: null, mark: 100,
    parts: [
      { say: 'kBasic', help: ['l1Lift', 'l1Lift2'], goal: 'Climb above 20 m: hold Space', done: (s) => s.up && s.height > 20, left: (s) => 20 - s.height },
      go('l2Go', ['l2GoHelp', 'l2GoHelp2']), stop('l2Stop', 'l2StopHelp', () => true, 'Stop above the light, slower than 1 m/s'), ...LAND,
    ],
  },
  scout: {
    does: 'Lean her, and let go in time', up: 120, mark: null,
    parts: [
      { say: 'kScout', help: ['kScoutHelp'], goal: 'Tilt more than 12°: W S A D', done: (s) => s.up && s.tilt > 12, left: (s) => 12 - s.tilt, quiet: ['side'] },
      { say: 'kScoutBack', help: ['kScoutBackHelp'], goal: 'Bring her level, and keep her level for 3 seconds', done: (s) => s.up && s.tilt < 4, hold: 3, left: (s) => s.tilt, quiet: ['side'] },
      ...LAND,
    ],
  },
  needle: {
    does: 'Hold her height with an engine that is always late', up: 120, mark: null,
    parts: [
      { say: 'kNeedle', help: ['kNeedleHelp'], goal: 'Stay between 20 and 60 m for 6 seconds', done: (s) => s.up && s.height >= 20 && s.height <= 60, hold: 6, left: (s) => (s.height > 60 ? s.height - 60 : 0) },
      ...LAND,
    ],
  },
  crew: { does: 'Fly to a light, and stop in time', up: 60, mark: 140, parts: [go('kCrew', ['kCrewHelp']), stop('kCrewStop', 'kCrewStopHelp', () => true, 'Stop above the light, slower than 1 m/s'), ...LAND] },
  bulldog: {
    does: 'Come down on short taps of a hard engine', up: 90, mark: null,
    parts: [
      { say: 'kBulldog', help: ['kBulldogHelp'], goal: 'Come down at 1 to 5 m/s for 5 seconds: tap Space', done: (s) => s.up && s.climb < -1 && s.climb > -5, hold: 5, left: () => 0 },
      ...LAND,
    ],
  },
  hauler: {
    does: 'Stop with a load that swings', up: 60, mark: 110, full: true,
    parts: [go('kHauler', ['l2GoHelp', 'kHaulerHelp']), stop('kHaulerStop', 'kHaulerStopHelp', (s) => s.load < 0.25, 'Stop above the light, and let the load hang still', 1), ...LAND],
  },
};

const lander = (id: ShipId): LicenceFlight[] => {
  const S = SHUTTLES[id], name = craftName(id), a = 2.4, c = EXAM_CIRCLE;
  return [
    {
      ship: 'lander', craft: id, exam: false, id: lessonFact(id), n: 1, name: `${name}: the lesson`, does: S.does,
      legs: [{ from: { world: MOON, up: S.up, aside: 0, mark: S.mark, full: !!S.full, fuel: 1 }, fails: bent, parts: S.parts }],
    },
    {
      ship: 'lander', craft: id, exam: true, id: licenceFact(id), n: 2, name: `${name}: the exam`, does: `Land in a ${c.r * 2} m circle from ${EXAM.up} m, without help`,
      legs: [{ from: { world: MOON, up: EXAM.up, aside: 0, mark: null, full: !!S.full, fuel: 1, at: { x: c.x + Math.cos(a) * EXAM.out, z: c.z + Math.sin(a) * EXAM.out } }, fails: () => null, parts: [landIn('kExam', `Land inside the circle, ${c.r * 2} m across`, c)] }],
    },
  ];
};

// ---------- the motherships ----------

const START: HerFrom = { by: MOON, free: { km: 200, closing: 0 }, target: MOON }, COMING: HerFrom = { by: MOON, free: { km: 105, closing: 0.55 }, target: MOON };
/** km/s she sets out with. */
const OUT = 0.4;
const spent = (s: HerSeen): LineId | null => (s.fuel <= 0 && s.at === null ? 'herTankOut' : null);
const off = (s: HerSeen) => s.aim >= 12;
const aim = (say: LineId, help: readonly LineId[], goal = 'Put your crosshair on the circle: A D and the arrows'): Part<HerSeen> => ({ say, help, goal, done: (s) => s.aim < 8, left: (s) => s.aim });
const setOut = (say: LineId = 'kPush', help: LineId = 'h1PushHelp', more: Partial<Part<HerSeen>> = {}): Part<HerSeen> => ({
  say, help: [{ line: 'h1Turn', when: off }, { line: help, when: (s) => !off(s) }], goal: 'Hold W until you approach at 400 m/s', done: (s) => s.closing >= OUT, left: (s) => OUT - s.closing, ...more,
});
/** Round, braked and caught by the moon. */
const HOME: Part<HerSeen>[] = [
  { say: 'kFlip', help: ['h3TurnHelp'], goal: 'Turn the ship around: F', done: (s) => s.at !== null || s.cross < 10 || s.closing < s.capV, left: (s) => s.cross },
  { say: 'h3Brake', help: ['h3BrakeHelp'], goal: 'Reach the Calm moon slower than 260 m/s: hold W to brake', done: (s) => s.at === MOON, left: (s) => s.far },
];
interface Hull { does: string; from: HerFrom; parts: readonly Part<HerSeen>[] }
const HULL: Readonly<Record<HullId, Hull>> = {
  standard: { does: 'Turn, set out, turn round, and brake', from: START, parts: [aim('kHer', ['h1TurnHelp', 'h1TurnHelp2']), setOut(), ...HOME] },
  ox: {
    does: 'Brake without turning round', from: COMING,
    parts: [
      { say: 'kOx', help: ['kOxHelp'], goal: 'Keep facing the moon, and hold S until you are slower than 200 m/s', done: (s) => s.closing < 0.2 && s.cross > 90, left: (s) => s.closing, quiet: ['brake'] },
      { say: 'kOxIn', help: ['kOxInHelp'], goal: 'Drift into orbit around the Calm moon', done: (s) => s.at === MOON, left: (s) => s.far },
    ],
  },
  clipper: {
    does: 'Burn in short pushes, and never too hot', from: START,
    parts: [aim('kClipper', ['h1TurnHelp', 'h1TurnHelp2']), setOut('kClipperPush', 'kClipperHelp', { goal: 'Reach 400 m/s in short burns: never let the engine shut off', fails: (s) => (s.hot ? 'kClipperHot' : null) }), ...HOME],
  },
  freighter: {
    does: 'Hold her nose still while her tail swings', from: START,
    parts: [{ ...aim('kFreighter', ['kFreighterHelp', 'h1TurnHelp'], 'Put your crosshair on the circle, and hold it there for 4 seconds'), hold: 4 }, setOut(), ...HOME],
  },
  carrier: {
    does: 'Stop the slide that every turn leaves', from: START,
    parts: [
      aim('kCarrier', ['h1TurnHelp', 'h1TurnHelp2']),
      { say: 'kCarrierSlide', help: ['kCarrierHelp'], goal: 'Stop sliding sideways: slower than 3 m/s, with the left and right arrows', done: (s) => s.slide < 0.003, hold: 1, left: (s) => s.slide * 100 },
      setOut(), ...HOME,
    ],
  },
};
const her = (id: HullId): LicenceFlight[] => {
  const H = HULL[id], name = craftName(id);
  return [
    { ship: 'her', craft: id, exam: false, id: lessonFact(id), n: 1, name: `${name}: the lesson`, does: H.does, legs: [{ from: H.from, fails: spent, parts: H.parts }] },
    {
      ship: 'her', craft: id, exam: true, id: licenceFact(id), n: 2, name: `${name}: the exam`, does: 'Turn, set out, brake, and enter orbit around the moon, without help',
      legs: [{ from: START, fails: spent, parts: [{ say: 'kHerExam', help: [], goal: 'Enter orbit around the Calm moon, slower than 260 m/s', done: (s) => s.at === MOON, left: (s) => s.far }] }],
    },
  ];
};

/** By ship: her lesson, then her exam. */
export const LICENCE_FLIGHTS = Object.fromEntries(CRAFT.map((id) => [id, isShuttle(id) ? lander(id) : her(id)])) as unknown as Readonly<Record<Craft, readonly [LicenceFlight, LicenceFlight]>>;

/** What the instructor warns of: nothing in an exam. */
export const landerWarns = (l: LicenceFlight): readonly Warning<LanderSeen>[] => (l.exam ? [] : LANDER_WARNS);
export const herWarns = (l: LicenceFlight): readonly Warning<HerSeen>[] => (l.exam ? [] : HER_WARNS);
