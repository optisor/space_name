/**
 * The flight simulator (simulator design): its lessons, and every line its instructor says. A line's sound is
 * `public/sim/<its name>.mp3`, made by `scripts/simVoice.mjs` from the words here.
 */
export const LINES = {
  // Both seats.
  hello: 'Flight simulator ready. I am your instructor. A crash in here has no effect.',
  again: 'Again, from the start of this part.',
  onward: 'Continuing.',
  passed1: 'Passed. Well flown.',
  passed2: 'Passed. That was clean.',
  passed3: 'Passed. Ready for the next one.',
  licence: 'All ten lessons passed. You have your pilot\'s licence. It hangs in your room.',

  // The keys, before the first lesson of each seat.
  keys: 'First, the keys. Nothing moves yet, so try each one as I name it.',
  keysEnd: 'Escape stops the flight and opens the menu. I switches my advice off and on. Now you fly.',
  keyLift: 'Space is the engine. Hold it, and she pushes up, the way her top points.',
  keyLean: 'W, S, A and D lean her: forward, back, left and right. She goes where she leans.',
  keyTurn: 'Q and E turn her round, to the left and to the right.',
  keySee: 'V changes the view: from outside, or from the seat. L switches the lights.',
  keyNose: 'A and D turn her nose left and right. The up and down arrows turn it up and down.',
  keyPush: 'W is the main engine. It pushes her the way her nose points. S brakes a little, with the small jets.',
  keySlide: 'The left and right arrows slide her sideways. Space and C slide her up and down. Q and E roll her.',
  keyFlip: 'F turns her tail first, to brake with the main engine.',
  keyPick: 'Tab picks the next target. T makes time run faster.',
  keyMore: 'V shows her from outside. H shows all the keys, at any time.',

  // The lander.
  freeLander: 'Free flight. Go where you like. I speak only when something goes wrong.',
  l1: 'Lesson one. Rise, and hold still. Space is the engine. Hold it to climb, let go to sink.',
  l1Lift: 'The ship lifts a moment after the engine starts. Keep Space down.',
  l1Hold: 'Now stay between ten and twenty-five metres for ten seconds. Short taps on Space.',
  l1HoldHelp: 'Tap Space when you begin to sink. Let go when you begin to rise.',
  l1High: 'Too high. Let go of Space.',
  l1Low: 'Too low. A little engine.',
  l2: 'Lesson two. Move, and stop. Fly to the light, one hundred and fifty metres away. First, take off.',
  l2Lift: 'Hold Space until you are well clear of the ground.',
  l2Go: 'Lean towards the light with W, S, A and D, and use the engine. The ship goes where it leans.',
  l2GoHelp: 'The yellow arrow points to the light. Lean that way, then burn. Lean back to slow down.',
  l2Stop: 'Close. Lean the other way and burn, until you stand still.',
  l2StopHelp: 'You are still moving. Lean against your movement, and burn briefly.',
  l3: 'Lesson three. Land. You are two hundred metres up. Come down slowly, upright, and set her on her feet.',
  l3Help: 'Let her fall a little, then brake with Space. Under three metres a second at the ground.',
  l3Low: 'Near the ground now. Level the ship, and tap Space all the way down.',
  l3LowHelp: 'Let go of Space for a moment. You have to sink to land.',
  l4: 'Lesson four. Home to the mothership. Hold Space, and climb straight up, past six hundred metres.',
  l4Help: 'Keep the engine on. You need twenty metres a second upward when you pass six hundred metres.',
  l4High: 'Good. Keep climbing. She picks you up at the top.',
  l5: 'Lesson five. Wind, and heavy ground. First the storm world. The wind pushes you: lean into it.',
  l5Help: 'Watch the sideways dial. Lean against the wind until the dot is in the middle, and come down.',
  l5Low: 'Near the ground. Keep leaning into the wind a little, and sink slowly.',
  l5Giant: 'Now the heavy giant, with a full hold. Brake early. She is slow to stop.',
  l5GiantHelp: 'Do not let her fall fast here. Use long burns, not taps.',

  // What goes wrong in the lander.
  sink: 'Too fast. Hold Space.',
  side: 'You drift sideways. Lean against it.',
  tilt: 'You are leaning. Straighten up.',
  over: 'She leans too far. Straighten up, now.',
  steep: 'The ground here is too steep. Find a flatter place.',
  tankLow: 'Little fuel left. Land soon, or go home.',
  tankOut: 'The tank is empty.',
  crashDown: 'Crash. You came down too fast. No effect. Starting again.',
  crashSide: 'Crash. You were moving sideways. No effect. Starting again.',
  crashTilt: 'Crash. The ship was tilted. No effect. Starting again.',
  crashSteep: 'Crash. The ground was too steep. No effect. Starting again.',
  bent: 'A leg is bent. That was a little too hard. Once more.',
  bentFree: 'A leg is bent. Outside, you would have to mend it.',
  landed: 'Landed. Good.',
  edge: 'You left the land sideways. Go up, not across. Once more.',
  awayFree: 'The mothership has you. Down again, from the top.',
  stranded: 'There is not enough fuel left for this. Once more.',

  // The mothership.
  freeHer: 'Free flight. You are off the dock. Tab picks where to. I speak only when something goes wrong.',
  h1: 'Lesson one. Turn, and push. The station is your target. Turn with A, D and the arrow keys until your crosshair is on the circle.',
  h1TurnHelp: 'Follow the arrow beside your crosshair. It shows which way to turn.',
  h1Push: 'Good. Now hold W, until you come closer at two hundred metres a second.',
  h1PushHelp: 'Keep the crosshair on the circle, and hold W.',
  h2: 'Lesson two. Pick a target. Press Tab until the moon is chosen.',
  h2Help: 'Tab goes on to the next world. The name is on the right: calm moon.',
  h2Push: 'The moon. Turn to the circle and push, until your way meets the moon.',
  h2PushHelp: 'Crosshair on the circle, then W. When both turn green, your way is right.',
  h3: 'Lesson three. Turn round, and brake. You are on the way to the moon, and too fast to be caught. Press F to turn tail first.',
  h3TurnHelp: 'Press F, and wait until she has turned. The orange cross comes to the middle.',
  h3Brake: 'Tail first. When the line says brake, hold W. Slower than two hundred and sixty metres a second, and the moon catches you.',
  h3BrakeHelp: 'Look at Brake in, on the right. T lets time run faster until then.',
  h4: 'Lesson four. Dock at the station. No tug this time. Turn to the circle, and push gently.',
  h4GoHelp: 'Crosshair on the circle, then hold W for a few seconds.',
  h4Brake: 'You are on the way. Let go of W, turn round with F, and brake in time. The dock wants less than one hundred metres a second.',
  h4BrakeHelp: 'If you pass the station, pick a new way: crosshair on the circle, and push again.',
  h5: 'Lesson five. Save fuel. From the station to the moon, on less than one hundred and twenty tonnes. Push for a short time, then drift.',
  h5GoHelp: 'Turn to the circle, and push until it turns green. Then let go of W.',
  h5Drift: 'You are on your way. Engine off. Let her drift, and let time run with T.',
  h5DriftHelp: 'Drifting costs nothing. Turn round with F before you have to brake.',
  h5Spent: 'More than one hundred and twenty tonnes burnt. Push for a shorter time. Once more.',

  // What goes wrong in the mothership.
  hit: 'This way ends on a world. Turn away from it, and push.',
  brake: 'Brake now. Crosshair on the orange cross, and hold W.',
  tooFast: 'Too fast to be caught. Keep braking.',
  pastIt: 'You are flying away from your target. Crosshair on the circle, and push.',
  herTankLow: 'Little fuel left. Save it for braking.',
  herTankOut: 'The tank is empty.',
  fell: 'Crash. She fell onto a world. No effect. Starting again.',
  there: 'You are there. Good. Pick the next target.',
} as const;
export type LineId = keyof typeof LINES;

export type SimShip = 'lander' | 'her';
/** What the instructor sees of a lander. */
export interface LanderSeen {
  /** In the air; and s since it last was not. */
  up: boolean;
  /** m over the ground; m/s up, sideways, and the most it can still brake each second, m/s². */
  height: number; climb: number; side: number; brakes: number;
  /** Degrees. */
  tilt: number; slope: number;
  /** Shares of the tank: left, and what getting away takes. */
  fuel: number; leave: number;
  /** m to the light; Infinity without one. */
  far: number;
  /** How it came down since this flight began, and how high it was when it left. */
  touch: 'safe' | 'hard' | null; away: number | null;
}
/** What the instructor sees of the mothership. Distances in km, speeds in km/s, angles in degrees. */
export interface HerSeen {
  target: string;
  /** Her nose off the push she needs, and off the way to brake; and how big that push is. */
  aim: number; cross: number; lacks: number;
  far: number; closing: number; brake: number; capV: number; onCourse: boolean;
  /** s until her way ends on a world she is not bound for, or on the target too fast to stop. */
  hitIn: number;
  fuel: number; burnt: number;
  /** Where she arrived since this flight began. */
  at: string | null;
}

/** One step of a flight: what is said as it begins, and when 20 s bring it no further; `left`: how much there is still to do. */
export interface Part<S> {
  say: LineId; help: LineId;
  /** The goal in a line, for those who fly without advice. */
  goal: string;
  done(s: S): boolean;
  /** It must stay done this long, s. */
  hold?: number;
  left(s: S): number;
  /** Said in this part only. */
  warns?: readonly Warning<S>[];
}
export interface Warning<S> { line: LineId; when(s: S): boolean }
/** Where a flight begins. `up`: m over the ground, or null on it; `aside`: m beside the landing zone; `mark`: m to the light. */
export interface LanderFrom { world: string; up: number | null; aside: number; mark: number | null; full: boolean; fuel: number }
/** `free`: km from `by`, still against it but for `closing` km/s towards it; else at the dock. */
export interface HerFrom { by: string; free: { km: number; closing: number } | null; target: string }
export interface Leg<S, F> { from: F; parts: readonly Part<S>[]; /** It has to be begun again, and what is said then. */ fails(s: S): LineId | null }
interface Base { id: string; n: number; name: string; does: string }
export type LanderLesson = Base & { ship: 'lander'; legs: readonly Leg<LanderSeen, LanderFrom>[] };
export type HerLesson = Base & { ship: 'her'; legs: readonly Leg<HerSeen, HerFrom>[] };
export type Lesson = LanderLesson | HerLesson;

const MOON = 'moon-1001', HERE: LanderFrom = { world: MOON, up: null, aside: 0, mark: null, full: false, fuel: 1 };
const lift = (say: LineId, help: LineId, goal: string): Part<LanderSeen> => ({ say, help, goal, done: (s) => s.up && s.height > 10, left: (s) => 10 - s.height });
const down = (s: LanderSeen) => s.touch !== null;
/** Down on its feet, in two steps: high up, then near the ground. */
const land = (say: LineId, help: LineId, low: LineId, lowHelp: LineId, goal: string): Part<LanderSeen>[] => [
  { say, help, goal, done: (s) => down(s) || s.height < 30, left: (s) => s.height },
  { say: low, help: lowHelp, goal, done: down, left: (s) => s.height },
];
const dry = (s: LanderSeen): LineId | null => (s.fuel <= 0 && !s.up ? 'stranded' : null);

export const LANDER_LESSONS: readonly LanderLesson[] = [
  {
    ship: 'lander', id: 'l1', n: 1, name: 'Up and hold still', does: 'Ten seconds between 10 and 25 m over the moon',
    legs: [{
      from: HERE, fails: dry, parts: [
        lift('l1', 'l1Lift', 'Rise over 10 m: Space'),
        {
          say: 'l1Hold', help: 'l1HoldHelp', goal: 'Stay between 10 and 25 m for 10 seconds', done: (s) => s.up && s.height >= 10 && s.height <= 25, hold: 10, left: () => 0,
          warns: [{ line: 'l1High', when: (s) => s.height > 25 && s.climb > -0.5 }, { line: 'l1Low', when: (s) => s.height < 10 && s.climb < 0.5 }],
        },
      ],
    }],
  },
  {
    ship: 'lander', id: 'l2', n: 2, name: 'Move and stop', does: 'To the light 150 m away, and stand still there',
    legs: [{
      from: { ...HERE, mark: 150 }, fails: dry, parts: [
        lift('l2', 'l2Lift', 'Take off: Space'),
        { say: 'l2Go', help: 'l2GoHelp', goal: 'Fly to the light: lean with W S A D', done: (s) => s.far < 45, left: (s) => s.far },
        { say: 'l2Stop', help: 'l2StopHelp', goal: 'Within 10 m of the light, slower than 1 m/s', done: (s) => s.far < 10 && s.side < 1 && Math.abs(s.climb) < 1.5, left: (s) => Math.max(0, s.far - 8) + s.side },
      ],
    }],
  },
  {
    ship: 'lander', id: 'l3', n: 3, name: 'Land', does: 'From 200 m down onto the moon, no leg bent',
    legs: [{ from: { ...HERE, up: 200, aside: 25 }, fails: (s) => (s.touch === 'hard' ? 'bent' : null), parts: land('l3', 'l3Help', 'l3Low', 'l3LowHelp', 'Land softly: under 3.5 m/s down, upright') }],
  },
  {
    ship: 'lander', id: 'l4', n: 4, name: 'Home to the mothership', does: 'Up and away from the moon with fuel left',
    legs: [{
      from: { ...HERE, fuel: 0.6 }, fails: (s) => (s.away !== null && s.away < 500 ? 'edge' : dry(s)), parts: [
        { say: 'l4', help: 'l4Help', goal: 'Climb past 600 m at 20 m/s or more', done: (s) => s.away !== null || (s.up && s.height > 300), left: (s) => 600 - s.height },
        { say: 'l4High', help: 'l4Help', goal: 'Climb past 600 m at 20 m/s or more', done: (s) => s.away !== null, left: (s) => 600 - s.height },
      ],
    }],
  },
  {
    ship: 'lander', id: 'l5', n: 5, name: 'Wind and heavy ground', does: 'Down on the storm world, then on the giant with a full hold',
    legs: [
      { from: { ...HERE, world: 'storm-1002', up: 200, aside: 25 }, fails: () => null, parts: land('l5', 'l5Help', 'l5Low', 'l3LowHelp', 'Land on the storm world: lean into the wind') },
      { from: { ...HERE, world: 'giant-1004', up: 250, aside: 15, full: true }, fails: () => null, parts: land('l5Giant', 'l5GiantHelp', 'l3Low', 'l3LowHelp', 'Land on the heavy giant with a full hold: brake early') },
    ],
  },
];

const never = () => null;
/** Tail first, or slow enough already. */
const turned = (s: HerSeen) => s.at !== null || s.cross < 10 || s.closing < s.capV;
export const HER_LESSONS: readonly HerLesson[] = [
  {
    ship: 'her', id: 'h1', n: 1, name: 'Turn and push', does: '200 m/s towards the station',
    legs: [{
      from: { by: 'station', free: { km: 150, closing: 0 }, target: 'station' }, fails: never, parts: [
        { say: 'h1', help: 'h1TurnHelp', goal: 'Turn until your crosshair is on the circle: A D and the arrows', done: (s) => s.aim < 10, left: (s) => s.aim },
        { say: 'h1Push', help: 'h1PushHelp', goal: 'Hold W until you come closer at 200 m/s', done: (s) => s.closing >= 0.2, left: (s) => 0.2 - s.closing },
      ],
    }],
  },
  {
    ship: 'her', id: 'h2', n: 2, name: 'Pick a target', does: 'A way that meets the moon',
    legs: [{
      from: { by: 'station', free: null, target: 'ice-1005' }, fails: never, parts: [
        { say: 'h2', help: 'h2Help', goal: 'Pick the Calm moon: Tab', done: (s) => s.target === MOON, left: () => 1 },
        { say: 'h2Push', help: 'h2PushHelp', goal: 'Turn to the circle and hold W until your way meets the Calm moon', done: (s) => s.target === MOON && s.onCourse, hold: 1, left: (s) => s.aim / 90 + s.lacks },
      ],
    }],
  },
  {
    ship: 'her', id: 'h3', n: 3, name: 'Turn round and brake', does: 'Slow enough to go into orbit round the moon',
    legs: [{
      from: { by: MOON, free: { km: 190, closing: 0.6 }, target: MOON }, fails: never, parts: [
        { say: 'h3', help: 'h3TurnHelp', goal: 'Turn tail-first: F', done: turned, left: (s) => s.cross },
        { say: 'h3Brake', help: 'h3BrakeHelp', goal: 'Brake under 260 m/s near the Calm moon: hold W', done: (s) => s.at === MOON, left: (s) => s.far },
      ],
    }],
  },
  {
    ship: 'her', id: 'h4', n: 4, name: 'Dock at the station', does: 'Under 100 m/s at the dock, without the tug',
    legs: [{
      from: { by: 'station', free: { km: 60, closing: 0 }, target: 'station' }, fails: never, parts: [
        { say: 'h4', help: 'h4GoHelp', goal: 'Turn to the circle and push gently towards the station', done: (s) => s.at !== null || s.closing > 0.12, left: (s) => s.aim / 90 + 0.12 - s.closing },
        { say: 'h4Brake', help: 'h4BrakeHelp', goal: 'Reach the station slower than 100 m/s', done: (s) => s.at === 'station', left: (s) => s.far },
      ],
    }],
  },
  {
    ship: 'her', id: 'h5', n: 5, name: 'Save fuel', does: 'From the station to the moon on less than 120 t',
    legs: [{
      from: { by: 'station', free: null, target: MOON }, fails: (s) => (s.burnt >= 120 ? 'h5Spent' : null), parts: [
        { say: 'h5', help: 'h5GoHelp', goal: 'Set a way to the Calm moon on less than 120 t', done: (s) => s.at !== null || (s.onCourse && s.closing > 0.4), left: (s) => s.aim / 90 + s.lacks },
        { say: 'h5Drift', help: 'h5DriftHelp', goal: 'Reach the Calm moon on less than 120 t', done: (s) => s.at === MOON, left: (s) => s.far },
      ],
    }],
  },
];
export const LESSONS: readonly Lesson[] = [...LANDER_LESSONS, ...HER_LESSONS];

/** What goes wrong in a lander, the worst first. */
export const LANDER_WARNS: readonly Warning<LanderSeen>[] = [
  { line: 'over', when: (s) => s.tilt > 48 },
  // Later than this it will not stop in time.
  { line: 'sink', when: (s) => s.climb < -4 && s.height < (s.climb ** 2 - 9) / (2 * s.brakes * 0.8) - s.climb * 0.6 },
  { line: 'steep', when: (s) => s.height > 2 && s.height < 25 && s.climb < 0 && s.side < 4 && s.slope > 20 },
  { line: 'side', when: (s) => s.height < 14 && s.climb < 0 && s.side > 3 },
  { line: 'tilt', when: (s) => s.height < 8 && s.climb < 0 && s.tilt > 14 },
  { line: 'tankOut', when: (s) => s.fuel <= 0 },
  { line: 'tankLow', when: (s) => s.fuel < 0.12 },
];
export const HER_WARNS: readonly Warning<HerSeen>[] = [
  { line: 'hit', when: (s) => s.hitIn < 60 },
  { line: 'brake', when: (s) => s.closing > s.capV * 1.3 && s.brake < -9 && s.cross > 15 },
  { line: 'pastIt', when: (s) => s.closing < -0.08 && s.aim > 30 },
  { line: 'herTankOut', when: (s) => s.fuel <= 0 },
  { line: 'herTankLow', when: (s) => s.fuel < 70 },
];
export const LICENCE_CR = 300;

/** Keys that belong together: what is written on them, what they do, their codes, and what is said of them. */
export interface KeyRow { say: LineId; caps: readonly string[]; what: string; codes: readonly string[] }
const END: KeyRow = { say: 'keysEnd', caps: ['Esc', 'I'], what: 'Menu · advice off or on', codes: ['Escape', 'KeyI'] };
/** What the instructor goes through before the first lesson of each seat, while the ship stands still. */
export const KEY_ROWS: Record<SimShip, readonly KeyRow[]> = {
  lander: [
    { say: 'keyLift', caps: ['Space'], what: 'Engine: hold to climb', codes: ['Space'] },
    { say: 'keyLean', caps: ['W', 'S', 'A', 'D'], what: 'Lean forward, back, left, right', codes: ['KeyW', 'KeyS', 'KeyA', 'KeyD'] },
    { say: 'keyTurn', caps: ['Q', 'E'], what: 'Turn left, right', codes: ['KeyQ', 'KeyE'] },
    { say: 'keySee', caps: ['V', 'L'], what: 'View · lights', codes: ['KeyV', 'KeyL'] },
    END,
  ],
  her: [
    { say: 'keyNose', caps: ['A', 'D', '↑', '↓'], what: 'Turn the nose left, right, up, down', codes: ['KeyA', 'KeyD', 'ArrowUp', 'ArrowDown'] },
    { say: 'keyPush', caps: ['W', 'S'], what: 'Main engine · brake a little', codes: ['KeyW', 'KeyS'] },
    { say: 'keySlide', caps: ['←', '→', 'Space', 'C', 'Q', 'E'], what: 'Slide left, right, up, down · roll', codes: ['ArrowLeft', 'ArrowRight', 'Space', 'KeyC', 'KeyQ', 'KeyE'] },
    { say: 'keyFlip', caps: ['F'], what: 'Turn tail first, to brake', codes: ['KeyF'] },
    { say: 'keyPick', caps: ['Tab', 'T'], what: 'Next target · faster time', codes: ['Tab', 'KeyT'] },
    { say: 'keyMore', caps: ['V', 'H'], what: 'Outside view · all keys', codes: ['KeyV', 'KeyH'] },
    END,
  ],
};
