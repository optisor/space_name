import type { WeatherId } from '../weather/weather';
import { LANDER_WARNS, type LanderFrom, type LanderLesson, type LanderSeen, type LineId, type Part, type Warning } from './lessons';
import type { ShipId } from './ships';

/** The four ranks (simulator levels design), the lowest first: what each is called and the colour of its badge. */
export const RANKS = [
  { name: 'Pilot', colour: 0x4fd27a }, { name: 'Skilled', colour: 0x4f9dff }, { name: 'Ace', colour: 0xff9a3c }, { name: 'Expert', colour: 0xe5413a },
] as const;
export type Rank = 0 | 1 | 2 | 3;
export const PER_RANK = 5;

/** A circle to land in: its middle and how far it reaches, m. */
export interface Circle { x: number; z: number; r: number }
/** What is wrong or hard in a level beside the place itself. */
export interface Odds {
  /** Local hour, and the weather held on; null: a world without any. */
  hour: number; weather: WeatherId | null;
  /** m/s² an empty Basic lander is pushed at by the strongest gust; `steady`: it hardly changes. */
  wind: number; steady: boolean;
  /** The speed and tilt dials are dead; the engine cuts out for a moment, again and again. */
  dead: boolean; coughs: boolean;
}
/** A lander level: it has the shape of a lesson of one flight, and is flown as one. */
export type Level = LanderLesson & Odds & { rank: Rank; lander: ShipId; hard: string };
export const isLevel = (l: object): l is Level => 'rank' in l;

/** s from one cut of a coughing engine to the next, and how long each lasts. */
const COUGH = { every: 4.5, lasts: 0.45 } as const;
export const coughAt = (t: number): boolean => t % COUGH.every > COUGH.every - COUGH.lasts;

const NOON = 12, NIGHT = 0;
const inside = (s: LanderSeen, c: Circle) => s.far <= c.r;
/** Down in the circle. Outside it, on a bent leg, dry or away over the edge it begins again. */
export const landIn = (say: LineId, goal: string, at: Circle, help: LineId[] = []): Part<LanderSeen> => ({
  say, help, goal, at, done: (s) => s.touch === 'safe' && inside(s, at), left: (s) => s.far + s.height,
  fails: (s) => (s.touch === 'safe' && inside(s, at) ? null : s.touch === 'hard' ? 'bent' : s.touch === 'safe' ? 'vOutside' : s.away !== null ? 'vAway' : s.fuel <= 0 && !s.up ? 'stranded' : null),
});

interface Spec extends Partial<Odds> { name: string; does: string; hard: string; world: string; at: Circle; /** m over the ground and beside the circle it begins, and from which side, degrees. */ up?: number; out?: number; side?: number; fuel?: number; full?: boolean; lander?: ShipId; then?: Part<LanderSeen>[]; goal?: string }
const MOON = 'moon-1001', STORM = 'storm-1002', ASTEROID = 'asteroid-1003', GIANT = 'giant-1004', ICE = 'ice-1005';
const across = (c: Circle) => `${c.r * 2} m`;

const SPECS: readonly Spec[] = [
  { name: 'Soft touch', does: 'Land inside a 20 m circle', hard: 'Calm moon', world: MOON, at: { x: 3529, z: 1697, r: 10 } },
  {
    name: 'Two stops', does: 'Land at one light, take off, and land at the next', hard: 'Asteroid · almost no gravity', world: ASTEROID, at: { x: 2883, z: 2637, r: 9 }, goal: 'Land in the first circle',
    then: [landIn('v2Next', 'Take off, and land in the second circle', { x: 3000, z: 2772, r: 9 }, ['vHelp'])],
  },
  { name: 'Thin ice', does: 'Land in a 14 m circle between the cracks', hard: 'Ice moon', world: ICE, at: { x: 1352, z: 2400, r: 7 } },
  { name: 'First night', does: 'Land in the dark, by your own lights', hard: 'Night', world: MOON, at: { x: 1735, z: 2155, r: 9 }, hour: NIGHT },
  { name: 'First wind', does: 'Land in a 16 m circle in steady wind', hard: 'Wind', world: STORM, at: { x: 1850, z: 3495, r: 8 }, wind: 0.4, steady: true, weather: 'breezy' },

  { name: 'Full hold', does: 'Land with 36 t of ore. The ship is slow to stop', hard: 'Full load', world: MOON, at: { x: 1400, z: 1375, r: 8 }, full: true },
  { name: 'On the summit', does: 'Land on the top of a peak, in a 12 m circle', hard: 'Peak', world: ASTEROID, at: { x: 2928, z: 2900, r: 6 }, up: 170 },
  { name: 'Last drops', does: 'Land with fuel for one good try', hard: 'Little fuel', world: ICE, at: { x: 3195, z: 1140, r: 7 }, fuel: 0.21 },
  { name: 'Heavy world', does: 'Land on the giant, where everything falls fast', hard: 'Strong gravity', world: GIANT, at: { x: 2493, z: 2332, r: 7 } },
  { name: 'Into the canyon', does: 'Come down between two walls', hard: 'Canyon', world: STORM, at: { x: 2564, z: 804, r: 7 } },

  { name: 'Night wind', does: 'Dark and wind at the same time', hard: 'Night · Wind', world: STORM, at: { x: 1278, z: 3304, r: 7 }, hour: NIGHT, wind: 0.7, weather: 'breezy' },
  { name: 'Broken dials', does: 'The speed and tilt dials are dead. Use your eyes', hard: 'No dials', world: ICE, at: { x: 2590, z: 635, r: 6 }, dead: true },
  { name: 'The Hauler', does: 'Land the big ship. It is slow to turn and to stop', hard: 'Hauler', world: GIANT, at: { x: 1835, z: 1044, r: 9 }, lander: 'hauler' },
  { name: 'Dust storm', does: 'You see nothing until just above the ground', hard: 'Blind · Wind', world: STORM, at: { x: 967, z: 1213, r: 7 }, wind: 0.6, weather: 'duststorm' },
  { name: 'Coughing engine', does: 'The engine cuts out for a moment, again and again', hard: 'Bad engine · Night', world: MOON, at: { x: 2215, z: 3370, r: 7 }, hour: NIGHT, coughs: true },

  {
    name: 'Pick up and go', does: 'Land, load 36 t, and climb home before the fuel runs out', hard: 'Little fuel · Full load · Night', world: ICE, at: { x: 1345, z: 615, r: 6 }, hour: NIGHT, fuel: 0.54, goal: 'Land in the circle and pick up the ore',
    then: [{
      say: 'v16Up', help: [], goal: 'Climb home: past 600 m at 20 m/s or more', at: null, full: true, done: (s) => s.away !== null && s.away >= 500, left: (s) => 600 - s.height,
      fails: (s) => (s.away !== null && s.away < 500 ? 'edge' : s.touch === 'hard' ? 'bent' : s.fuel <= 0 && !s.up ? 'stranded' : null),
    }],
  },
  { name: 'One wall, one ledge', does: 'Land on a ledge beside a cliff, in wind', hard: 'Ledge · Wind', world: GIANT, at: { x: 3275, z: 2445, r: 5 }, wind: 0.7, weather: 'hazy' },
  { name: 'Storm in the canyon', does: 'Walls on both sides, dust, and gusts', hard: 'Canyon · Blind · Wind', world: STORM, at: { x: 1490, z: 835, r: 5.5 }, wind: 0.8, weather: 'duststorm' },
  { name: 'Everything fails', does: 'Bad engine, dead dials and little fuel, on a peak', hard: 'Bad engine · No dials · Little fuel · Peak', world: GIANT, at: { x: 1256, z: 2480, r: 6 }, coughs: true, dead: true, fuel: 0.13 },
  { name: 'Expert exam', does: 'Land a full Hauler on the giant, at night and in gusts, in a 9 m circle', hard: 'Hauler · Full load · Night · Wind', world: GIANT, at: { x: 2948, z: 2196, r: 4.5 }, lander: 'hauler', full: true, hour: NIGHT, wind: 0.7, weather: 'hazy' },
];

/** The twenty lander levels, the easiest first. */
export const LEVELS: readonly Level[] = SPECS.map((s, i) => {
  const n = i + 1, rank = Math.floor(i / PER_RANK) as Rank, a = ((s.side ?? n * 137) * Math.PI) / 180, out = s.out ?? 60, air = s.world === STORM ? 'clear' : s.world === GIANT ? 'hazy' : null;
  const from: LanderFrom = { world: s.world, up: s.up ?? 150, aside: 0, mark: null, full: !!s.full, fuel: s.fuel ?? 1, at: { x: s.at.x + Math.cos(a) * out, z: s.at.z + Math.sin(a) * out } };
  const first = landIn(`v${n}` as LineId, s.goal ?? `Land inside the circle, ${across(s.at)} across`, s.at, rank ? [] : ['vHelp']);
  return {
    ship: 'lander', id: `v${n}`, n, rank, name: s.name, does: s.does, hard: s.hard, lander: s.lander ?? 'basic',
    hour: s.hour ?? NOON, weather: s.weather ?? air, wind: s.wind ?? 0, steady: !!s.steady, dead: !!s.dead, coughs: !!s.coughs,
    legs: [{ from, fails: () => null, parts: [first, ...(s.then ?? [])] }],
  };
});

/** The instructor helps less and less: every warning, then the two worst, then none. */
export const warnsOf = (rank: Rank): readonly Warning<LanderSeen>[] => (rank === 0 ? LANDER_WARNS : rank === 1 ? LANDER_WARNS.filter((w) => w.line === 'sink' || w.line === 'over') : []);
