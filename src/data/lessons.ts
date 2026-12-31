import type { WeatherId } from '../weather/weather';

/**
 * The flight simulator (simulator design): its lessons, and every line its instructor says. A line's sound is
 * `public/sim/<its name>.mp3`, made by `scripts/simVoice.ts` from the words here.
 */
export const LINES = {
  // Both seats.
  hello: "Welcome to the flight simulator. I'm your instructor. You can crash as often as you like in here. Nothing gets damaged.",
  onward: 'Ready? Off you go.',
  passed1: 'Lesson passed. Well flown.',
  passed2: 'Lesson passed. That was a clean flight.',
  passed3: "Lesson passed. You're ready for the next one.",
  diploma: "That's all ten lessons passed. Congratulations, you've earned your flying school diploma. You'll find it on the wall of your room.",

  // The keys, before the first lesson of each seat.
  keys: "Let's start with the controls. The ship won't move yet, so you can try each key as we go.",
  keysEnd: "Press Escape to pause, and I to turn my advice on or off. That's everything. Let's fly.",
  keyLift: 'Space fires the engine. Hold it down to climb, and let go to come down.',
  keyLean: 'Use W, S, A and D to tilt the ship. It flies in the direction you tilt it.',
  keyTurn: 'Q and E turn the ship to the left and right.',
  keySee: 'V switches between the outside view and the cockpit. L turns the lights on and off.',
  keyNose: 'A and D turn the ship left and right. The up and down arrows point the nose up and down.',
  keyPush: 'W fires the main engine, which pushes you forward. S slows you down a little, using the small thrusters.',
  keySlide: 'The left and right arrows move you sideways. Space and C move you up and down. Q and E roll the ship.',
  keyFlip: 'F turns the ship around, so you can use the main engine to brake.',
  keyPick: 'Tab selects your next target. T speeds up time.',
  keyMore: 'V shows the ship from outside. Press H at any time to see all the controls.',

  // The lander.
  freeLander: "This is free flight, so go wherever you like. I'll only speak up if something goes wrong.",
  l1: "Lesson one: taking off and hovering. Hold Space to climb. When you let go, you'll start to come down.",
  l1Lift: 'Keep holding Space. The engine needs a moment before it lifts you off the ground.',
  l1Lift2: 'To take off, press Space and keep it held down.',
  l1Hold: 'Good. Now stay between ten and twenty-five metres for ten seconds. Tap Space to hold your height.',
  l1HoldHelp: 'Tap Space as soon as you start to drop, and let go as soon as you start to climb.',
  l1HoldHelp2: 'Try shorter taps. Small corrections make it much easier to hold your height.',
  l1High: "You're too high. Let go of Space.",
  l1High2: 'Still above twenty-five metres. Let the ship drop a little.',
  l1Low: "You're too low. Give it some engine.",
  l1Low2: 'Climb back above ten metres. Tap Space.',
  l2: "Lesson two: flying to a target. There's a light a hundred and fifty metres away. Start by taking off.",
  l2Lift: 'Hold Space until you are at least twenty metres up.',
  l2Go: 'Now tilt the ship towards the light with W, S, A and D, and keep tapping Space to hold your height.',
  l2GoHelp: 'The yellow arrow points to the light. Tilt the ship that way.',
  l2GoHelp2: 'A small tilt is enough. Hold it, use the engine, and the ship will pick up speed.',
  l2Low: "You're getting low. Climb a little before you go on.",
  l2Low2: 'Watch your height. Use more engine while the ship is tilted.',
  l2Stop: "You're nearly there. Tilt the other way to slow down, and stop at the light.",
  l2StopHelp: "You're still moving. Tilt against the direction you're drifting, and use the engine to stop.",
  l2Past: "You've gone past the light. Turn back, and follow the yellow arrow.",
  l2Near: "You've almost stopped, but the light is still a little further on. Move towards it slowly.",
  l2Settle: "You're at the light. Now level the ship, and hold it still.",
  l3: "Lesson three: landing. You're two hundred metres up. Come down slowly, keep the ship level, and touch down gently.",
  l3Help: 'Let the ship drop, then slow it down with Space. Aim for less than three metres a second when you touch down.',
  l3Low: "You're close to the ground. Keep the ship level, and tap Space to slow down.",
  l3LowHelp: "Let go of Space for a moment. You need to come down to land.",
  l4: 'Lesson four: returning to the mothership. Hold Space, and climb straight up past six hundred metres.',
  l4Help: 'Keep the engine on. You need to be climbing at twenty metres a second when you pass six hundred metres.',
  l4High: 'Good. Keep climbing. The mothership will pick you up at the top.',
  l4Help2: 'Keep the ship level, and hold Space until the mothership picks you up.',
  l5: "Lesson five: wind and strong gravity. We'll start on the storm world. The wind will push you, so tilt into it.",
  l5Help: 'Watch the drift dial. Tilt into the wind until the dot is in the middle, then come down slowly.',
  l5Low: "You're close to the ground. Stay tilted slightly into the wind, and come down gently.",
  l5Giant: 'Now the giant world, with a full load of cargo. Gravity is strong here, so start braking early.',
  l5GiantHelp: "Don't let your speed build up. Hold Space for longer than you normally would.",

  // What goes wrong in the lander.
  sink: "You're coming down too fast. Hold Space.",
  sink2: 'Slow down! More engine.',
  side: "You're drifting sideways. Tilt the other way to stop.",
  side2: "You're still drifting. Stop moving sideways before you land.",
  tilt: "You're about to land at an angle. Level the ship.",
  tilt2: 'Level the ship before you touch down.',
  over: "You're tilting too far. Level the ship.",
  over2: "That's too much tilt. The engine can't hold you up like this.",
  steep: "The ground is too steep here. Find somewhere flatter.",
  steep2: "Don't land on this slope. Move to level ground.",
  tankLow: "You're low on fuel. Land soon, or head back to the mothership.",
  tankOut: "You're out of fuel.",
  crashDown: "You hit the ground too fast. Next time, start braking earlier.",
  crashSide: 'You were moving sideways when you touched down. Next time, stop your drift first.',
  crashTilt: "The ship wasn't level when you touched down. Next time, straighten up first.",
  crashSteep: 'The ground was too steep there. Next time, look for a flatter spot.',
  bent: "That landing was too hard, and it bent a leg. Let's try again.",
  bentFree: 'That was a hard landing, and it bent a leg. On a real flight, you would have to repair it.',
  landed: 'Good landing.',
  edge: "You flew out of the area. Climb straight up this time. Let's try again.",
  awayFree: "The mothership has picked you up. Let's go again from the top.",
  stranded: "You don't have enough fuel left to finish. Let's try again.",

  // The levels.
  vHelp: "Follow the yellow arrow to the circle. Stop above it, then come down slowly.",
  vOutside: "You landed outside the circle. Let's try again.",
  vAway: "You flew away from the landing area. Let's try again.",
  vStars1: 'Level passed. You landed inside the circle.',
  vStars2: 'Level passed, with two stars. Nice flying.',
  vStars3: 'Level passed, with all three stars. That was a perfect landing.',
  vBadge: "That's all five levels of this rank. You've earned a new badge. You'll be wearing it on your suit.",
  v1: 'Level one. Land inside the circle. For all three stars, touch down softly, near the middle.',
  v2: "Level two. There's almost no gravity here, so be patient. Land in the first circle, then fly to the second.",
  v2Next: 'Good. Now take off again, and land in the second circle.',
  v3: 'Level three. The safe ground is small, and there are cracks around it. Stay inside the circle.',
  v4: "Level four. It's dark, so use your lights. They show you the ground just before you touch down.",
  v5: 'Level five. The wind will push you the whole way down. Tilt into it, and keep the drift dial in the middle.',
  v6: "Level six. You're carrying thirty-six tons of ore. The ship is slow to stop, so brake early.",
  v7: "Level seven. Land on top of the peak. If you miss it, it's a long way down.",
  v8: "Level eight. You have enough fuel for one good try. Don't waste any of it.",
  v9: 'Level nine. Everything falls fast on this world. Start braking much earlier than you normally would.',
  v10: 'Level ten. Come down between the walls of the canyon, and stay away from the sides.',
  v11: "Level eleven. It's dark, and the wind keeps changing. From here on, I won't speak while you fly.",
  v12: "Level twelve. Your speed and tilt dials don't work. Look outside, and trust your eyes.",
  v13: "Level thirteen. This is the Hauler. It's heavy, and slow to turn. Plan every move early.",
  v14: "Level fourteen. You won't see the ground until you're just above it. Trust your instruments.",
  v15: 'Level fifteen. The engine keeps cutting out for a moment. Come down slowly, and leave yourself some room.',
  v16: 'Level sixteen. Land, pick up thirty-six tons of ore, and climb home before the fuel runs out.',
  v16Up: "The ore is on board. Now climb home, and don't waste any fuel.",
  v17: "Level seventeen. Land on the ledge beside the cliff. The wind won't make it easy.",
  v18: 'Level eighteen. There are walls on both sides, dust everywhere, and strong gusts. Good luck.',
  v19: "Level nineteen. The engine is failing, the dials are dead, and you're low on fuel. Land on the peak.",
  v20: 'Level twenty. This is the expert exam. Land a fully loaded Hauler, at night, in strong wind. Show me what you can do.',

  // The mothership.
  freeHer: "This is free flight, and you've left the dock. Press Tab to choose where to go. I'll only speak up if something goes wrong.",
  h1: 'Lesson one: steering. The station is your target. Use A, D and the arrow keys to put your crosshair on the circle.',
  h1TurnHelp: 'Follow the arrow next to your crosshair. It shows you which way to turn.',
  h1TurnHelp2: 'A and D turn you left and right. The up and down arrows point the nose up and down.',
  h1Push: "Good. Now hold W until you're approaching the station at two hundred metres a second.",
  h1PushHelp: 'Keep your crosshair on the circle, and hold W.',
  h1Turn: "You've turned away from the circle. Line up your crosshair again.",
  h2: 'Lesson two: choosing a target. Press Tab until the Calm moon is selected.',
  h2Help: 'Each press of Tab selects the next world. Its name is shown on the right.',
  h2Help2: 'Keep pressing Tab until you see the name Calm moon.',
  h2Push: "That's the one. Now put your crosshair on the circle, and hold W until you're on course for the moon.",
  h2Turn: 'First, turn the ship until your crosshair is on the circle. Use A, D, and the up and down arrows.',
  h2PushHelp: "You're lined up. Hold W until the circle turns green. That means you're on course.",
  h3: "Lesson three: braking. You're heading for the moon, but you're going too fast to enter orbit. Press F to turn the ship around.",
  h3TurnHelp: 'Press F once, and wait for the ship to turn. The orange cross will move to the middle.',
  h3Brake: "Good, you're facing backwards. When you're told to brake, hold W. You need to be slower than two hundred and sixty metres a second to enter orbit.",
  h3BrakeHelp: 'The countdown on the right shows when to brake. Press T to speed up time until then.',
  h4: "Lesson four: docking. There's no tug to help you this time. Put your crosshair on the circle, and hold W for a few seconds.",
  h4GoHelp: 'Turn until your crosshair is on the circle, then hold W for a few seconds.',
  h4Brake: "You're on your way. Let go of W, and press F to turn around. Brake to less than one hundred metres a second before you reach the station.",
  h4BrakeHelp: 'If you miss the station, put your crosshair back on the circle, and hold W again.',
  h5: 'Lesson five: saving fuel. Fly from the station to the moon using less than a hundred and twenty tonnes. Use the engine briefly, then coast.',
  h5GoHelp: 'Put your crosshair on the circle, and hold W until it turns green. Then let go.',
  h5Drift: "You're on course. Leave the engine off and coast. Press T to speed up time.",
  h5DriftHelp: "Coasting uses no fuel. Remember to press F and turn around before it's time to brake.",
  h5Spent: "That took more than a hundred and twenty tonnes of fuel. Use the engine for less time. Let's try again.",

  // The drills of each ship, and its exam.
  kTaught: "That's it, you've got it. Try the next drill, or take the exam whenever you like.",
  kWon: "You've passed the exam, and the licence is yours. You'll find it on the wall of your room.",
  kFour: "That's four mistakes, and three is the limit. Have a look at your flight, and see where they happened.",
  kNot: "That's not a pass this time. Have a look at your flight, and see what went wrong.",
  xDry: "You're out of fuel, and you can't finish the job. Have a look at your flight.",
  kScout: "This is the Scout. When you let go of a key, it goes on tilting. Try it now. Tilt the ship with W, S, A or D.",
  kScoutHelp: 'Tap one of the tilt keys, and watch. The ship keeps tilting after you let go.',
  kScoutBack: "Now tap the opposite key, and let go a little early. The ship tilts the rest of the way. Bring it level, and keep it steady.",
  kScoutBackHelp: 'Use very short taps, always against the tilt.',
  kScoutStop: "The Scout is fast. Fly to the light at full speed, and stop right above it. Start slowing down before you think you need to.",
  kScoutStopHelp: 'Tilt back in short taps, and let the ship finish the movement for you.',
  kGates: 'Now fly through the ring in front of you. Look at where it is, not at the ground.',
  kGates2: 'Good. There are two more, and they are not in a straight line. Start turning before you reach the first one.',
  kGates3: "One more. You're nearly there.",
  kGateHelp: 'Follow the yellow arrow. The ring is as high above the ground as your goal says.',
  kNeedle: 'This is the Needle. The engine starts slowly, and keeps burning after you let go. Slow down, and stay between twenty and sixty metres.',
  kNeedleHelp: 'Think a second ahead. Press Space before you need it, and let go before you stop falling.',
  kNeedleUp: "Take off, and stop climbing between eighty and a hundred and ten metres. Let go long before you're there, because the engine burns on.",
  kNeedleUpHelp: "You need to let go of Space sooner than that. The ship keeps rising for a while on its own.",
  kNeedleWalls: 'There are walls on both sides of you now. Go down between them, and hover between twenty and fifty metres.',
  kNeedleWallsHelp: 'Stay over the light, in the middle. Keep the ship level, and use short bursts.',
  kCrew: 'This is the crew ship. It never tilts far, and it levels itself when you let go. Hold a key down until it stops tilting.',
  kCrewHelp: 'Hold one of the tilt keys. Keep holding it, even when the ship tilts no further.',
  kCrewLet: "Now let go, and don't touch anything. Watch the ship level itself.",
  kCrewLetHelp: 'Take your hands off the tilt keys. The ship does the rest.',
  kCrewGo: 'There are passengers on board, and a light in front of you. Fly to it, and think about stopping as soon as you set off.',
  kCrewStop: "Letting go won't stop you. Hold the opposite key now, and stop above the light.",
  kCrewStopHelp: 'Keep holding against the direction you are moving. This ship needs a long way to stop.',
  kCrewWind: 'The wind is pushing you now, and this ship can hardly tilt against it. Hold the key against the wind, and land gently in the circle.',
  kCrewWindHelp: 'Hold the key against the wind the whole way down, not just at the end.',
  kBulldog: "This is the Bulldog. The engine gives everything, or nothing. Tap Space, and come down at less than five metres a second.",
  kBulldogHelp: 'Use one short tap after another. Each tap should only slow you down, not lift you.',
  kBulldogGo: 'The Bulldog takes its time to tilt. Fly to the light, and level the ship well before you get there.',
  kBulldogGoHelp: 'Start tilting early, and start levelling early. Everything takes a second longer than you expect.',
  kBulldogStop: 'Tilt back now, and stop above the light.',
  kBulldogSlope: "This ground isn't flat, and it doesn't have to be. The Bulldog has strong legs. Land in the circle on the slope.",
  kBulldogSlopeHelp: 'Keep the ship upright, and let the legs find the ground. Come straight down.',
  kHauler: "This is the Hauler, and it's empty. Fly to the light and stop above it. Remember how that feels.",
  kHaulerFull: "It's the same flight again, but now you're carrying a hundred and twenty tons. The load swings, and it pulls the ship along.",
  kHaulerHelp: 'A small tilt is enough. The faster you go, the more the load will swing.',
  kHaulerStop: 'Now stop above the light. Start early, and wait until the load hangs still.',
  kHaulerStopHelp: 'Make small, slow corrections. Level the ship, and give the load time to settle.',
  kHaulerLand: "You're high up with a full load. Let it hang still, then land in the circle without waking it up again.",
  kHaulerLandHelp: 'Only tilt a little, and wait after every move. If the load starts to swing, stop and let it settle.',
  kPush: "Good. Now hold W until you're approaching the moon at four hundred metres a second.",
  kFlip: "That's fast enough. Let go of W, and press F to turn the ship around.",
  kOx: "This is the Ox. It can brake without turning around. You're coming in too fast. Keep facing the moon, and hold S.",
  kOxHelp: "Don't turn the ship around. Hold S, and the engine pushes you backwards. Slow down to less than two hundred metres a second.",
  kOxIn: "That's slow enough. Now let the ship drift into orbit.",
  kOxInHelp: 'Keep your crosshair on the circle, and press T to speed up time.',
  kOxLate: "Your hold is full now, so braking takes much longer. You're heading for the moon. Decide for yourself when to hold S, and arrive slowly enough for orbit.",
  kOxLateHelp: 'The countdown shows when you have to brake. With a full hold, begin a little before it runs out.',
  kOxDock: 'Now dock at the station, without turning around once. Aim at the circle, and push for a few seconds.',
  kOxDockIn: 'Keep facing the station, and hold S. You need to be slower than a hundred metres a second when you get there.',
  kClipper: 'This is the Clipper. The engine is strong, but it gets hot and shuts off. First, turn until your crosshair is on the circle.',
  kClipperPush: 'Now hold W, but only for five seconds at a time. Let the engine cool, and push again, until you reach four hundred metres a second.',
  kClipperHelp: 'Watch the ring of heat around the tunnel. Let go of W before it closes, and wait until it fades.',
  kClipperHot: "The engine got too hot, and it shut off. Let go of W sooner next time. Let's try again.",
  kClipperCool: "You're going very fast, and the engine is still warm. Turn the ship around now. While you turn, the engine cools down.",
  kClipperCoolHelp: 'Press F, and leave the engine alone until the ring of heat has gone.',
  kClipperBrake: "Now brake with short bursts. Begin early, because you can't burn all the way.",
  kClipperBrakeHelp: 'Hold W for four or five seconds, let the engine cool, and do it again.',
  kFreighter: 'This is the Freighter. After a turn, the tail keeps swinging, and it pulls the nose away. Put your crosshair on the circle, and hold it there.',
  kFreighterHelp: 'Turn slowly, and let go early. Then wait for the tail to settle before you correct.',
  kFreighterPush: 'Turn to the circle, and wait. Only push when the tail hangs still. If you push while it swings, you start again.',
  kFreighterPushHelp: 'Watch the line of the tail. When it stops moving, hold W.',
  kFreighterSwung: "The tail was still swinging when you pushed. Wait a little longer next time. Let's try again.",
  kFreighterDock: 'You have eight hundred tons on board. Set off for the station gently, because you have to stop all of that again.',
  kFreighterDockIn: 'Let go, and turn around with F. Wait for the tail, then brake to less than one hundred metres a second.',
  kCarrier: 'This is the Carrier. It slides sideways whenever it turns. Turn until your crosshair is on the circle.',
  kCarrierSlide: "You're on the circle, but you're sliding. Stop the slide with the left and right arrow keys.",
  kCarrierHelp: "Hold one of the arrow keys for a moment. If the slide gets faster, use the other one.",
  kCarrierPush: 'Now set out for the moon, and watch the slide. When you are fast enough, you should be flying straight at it.',
  kCarrierPushHelp: 'Hold W with your crosshair on the circle, and take out the slide with the arrow keys.',
  kCarrierStraight: "You're fast enough. Now take out what is left of the slide.",
  kCarrierBrake: 'Turning around makes the ship slide again. Press F, stop the slide, and then brake into orbit.',

  // The exams: the job, and what may change on the way.
  xBasic: 'This is your exam. Take off, land inside the circle, and climb home again. You may make three small mistakes. Good luck.',
  xScout: 'This is your exam. Fly through the three rings, then land in the circle before the time is up. Good luck.',
  xNeedle: "This is your exam. There's a canyon below you. Land at the bottom, then climb out and fly home. Good luck.",
  xCrew: "This is your exam. You have four passengers. Cross the wind, and land so softly that nobody falls over. Good luck.",
  xBulldog: "This is your exam. You're over a rough slope on the giant. Land in the circle. Good luck.",
  xHauler: 'This is your exam. Land in the first circle and pick up the load. Then take it to the second one. Good luck.',
  xStandard: 'This is your exam. Fly to the Calm moon, and from there to the Ice moon. You may make three small mistakes. Good luck.',
  xOx: "This is your exam. Your hold is full, and you're coming in too fast. Brake for the moon, then take the load to the station. Good luck.",
  xClipper: "This is your exam. Somebody on the Asteroid needs help, and you have ten minutes. Don't let the engine shut off. Good luck.",
  xFreighter: "This is your exam. You're carrying eight hundred tons. Take it to the station, and mind the tail. Good luck.",
  xCarrier: 'This is your exam. Fly to the Ice moon, then to the Calm moon, and never arrive sliding. Good luck.',
  sMoved: "Change of plan. Something is blocking that place. Land in the new circle instead.",
  sDials: "You've just lost your speed and tilt dials. Look outside, and carry on.",
  sGust: "There's a strong wind coming up. Watch your drift.",
  sTurned: 'The wind has turned. It now blows the other way.',
  sCough: "Your engine is cutting out. Leave yourself some room.",
  sTarget: "Change of plan. You're needed somewhere else. Look at your new target.",
  sFuel: "You're losing fuel. You'll have to make do with what is left.",

  // What goes wrong in the mothership.
  hit: "You're on a collision course. Turn away, and hold W.",
  hit2: "You're still going to hit that world. Change course now.",
  brake: 'Time to brake. Put your crosshair on the orange cross, and hold W.',
  brake2: "You're still too fast. Point at the orange cross, and hold W.",
  pastIt: "You're moving away from your target. Put your crosshair on the circle, and hold W.",
  pastIt2: "You're still getting further away. Turn back towards the circle.",
  herTankLow: "You're low on fuel. Save what's left for braking.",
  herTankOut: "You're out of fuel.",
  fell: "You crashed into a world. Next time, change course or brake earlier.",
  there: "You've arrived. Nicely done. Choose your next target.",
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
  /** m a swinging load hangs off its middle. */
  load: number;
  /** How it came down since this flight began, and how high it was when it left. */
  touch: 'safe' | 'hard' | null; away: number | null;
  /** Where it is, m, and the height of what lies below. */
  pos: { x: number; y: number; z: number; ground: number };
}
/** What the instructor sees of the mothership. Distances in km, speeds in km/s, angles in degrees. */
export interface HerSeen {
  target: string;
  /** Her nose off the push she needs, and off the way to brake; and how big that push is. */
  aim: number; cross: number; lacks: number;
  far: number; closing: number; brake: number; capV: number; onCourse: boolean;
  /** s until her way ends on a world she is not bound for, or on the target too fast to stop. */
  hitIn: number;
  /** km/s she moves across the way to her target; and her engine is shut off, too hot. */
  slide: number; hot: boolean;
  fuel: number; burnt: number;
  /** km/s against her target however she moves; km near enough to be caught; still beside the world she left. */
  speed: number; cap: number; leaves: boolean;
  /** Her engine burns; how far her tail hangs out, rad; how hot it is, 0 to 1. */
  burning: boolean; tail: number; heat: number;
  pos: { x: number; y: number; z: number; ground: number };
  /** Where she arrived since this flight began. */
  at: string | null;
}
/** A ring to fly through: its middle `up` m over the ground, `r` m to its rim, square to the way `yaw` looks. */
export interface Gate { x: number; z: number; up: number; r: number; yaw: number }

/** A hint; `when`: only while this is so. */
export type Hint<S> = LineId | { line: LineId; when(s: S): boolean };
/** One step of a flight: what is said as it begins, and what may be said when it gets no further; `left`: how much there is still to do. */
export interface Part<S> {
  say: LineId; help: readonly Hint<S>[];
  /** The goal in a line, for those who fly without advice. */
  goal: string;
  done(s: S): boolean;
  /** It must stay done this long, s. */
  hold?: number;
  left(s: S): number;
  /** Said in this part only. */
  warns?: readonly Warning<S>[];
  /** What is wrong elsewhere, and right in this part. */
  quiet?: readonly LineId[];
  /** In a level: the circle to land in (null: none), a full hold from here on, and what ends the flight in this part. */
  at?: { x: number; z: number; r: number } | null; full?: boolean;
  gate?: Gate;
  fails?(s: S): LineId | null;
}
/** `or`: the other way to say it, for the next time; without one it is said once. */
export interface Warning<S> { line: LineId; or?: LineId; when(s: S): boolean }
/** Where a flight begins. `up`: m over the ground, or null on it; `aside`: m beside the landing zone; `mark`: m to the light; `at`: this very place instead. */
export interface LanderFrom { world: string; up: number | null; aside: number; mark: number | null; full: boolean; fuel: number; at?: { x: number; z: number }; /** What it looks at as it begins. */ face?: { x: number; z: number }; /** m/s² of steady wind on an empty Pioneer, and the weather and hour held on. */ wind?: number; sky?: { hour: number; weather: WeatherId | null } }
/** `free`: km from `by`, still against it but for `closing` km/s towards it; else at the dock. */
export interface HerFrom { by: string; free: { km: number; closing: number } | null; target: string; /** t in her hold; and the journey's clock, which says where the worlds are. */ cargo?: number; time?: number }
export interface Leg<S, F> { from: F; parts: readonly Part<S>[]; /** It has to be begun again, and what is said then. */ fails(s: S): LineId | null }
interface Base { id: string; n: number; name: string; does: string }
export type LanderLesson = Base & { ship: 'lander'; legs: readonly Leg<LanderSeen, LanderFrom>[] };
export type HerLesson = Base & { ship: 'her'; legs: readonly Leg<HerSeen, HerFrom>[] };
export type Lesson = LanderLesson | HerLesson;

const MOON = 'moon-1001', HERE: LanderFrom = { world: MOON, up: null, aside: 0, mark: null, full: false, fuel: 1 };
const lift = (say: LineId, help: readonly LineId[], goal: string, to = 10): Part<LanderSeen> => ({ say, help, goal, done: (s) => s.up && s.height > to, left: (s) => to - s.height });
/** On the way to a light it has to move sideways, but not low. */
const ACROSS: Pick<Part<LanderSeen>, 'warns' | 'quiet'> = { quiet: ['side'], warns: [{ line: 'l2Low', or: 'l2Low2', when: (s) => s.up && s.height < 12 && s.climb < -0.5 && s.far > 10 }] };
const down = (s: LanderSeen) => s.touch !== null;
/** Down on its feet, in two steps: high up, then near the ground. */
const land = (say: LineId, help: LineId, low: LineId, lowHelp: LineId, goal: string): Part<LanderSeen>[] => [
  { say, help: [help], goal, done: (s) => down(s) || s.height < 30, left: (s) => s.height },
  { say: low, help: [{ line: lowHelp, when: (s) => s.up && s.climb > -0.5 }], goal, done: down, left: (s) => s.height },
];
export const dry = (s: LanderSeen): LineId | null => (s.fuel <= 0 && !s.up ? 'stranded' : null);

export const LANDER_LESSONS: readonly LanderLesson[] = [
  {
    ship: 'lander', id: 'l1', n: 1, name: 'Take off and hover', does: 'Stay between 10 and 25 m for ten seconds',
    legs: [{
      from: HERE, fails: dry, parts: [
        lift('l1', ['l1Lift', 'l1Lift2'], 'Climb above 10 m: hold Space'),
        {
          say: 'l1Hold', help: ['l1HoldHelp', 'l1HoldHelp2'], goal: 'Stay between 10 and 25 m for 10 seconds', done: (s) => s.up && s.height >= 10 && s.height <= 25, hold: 10, left: () => 0,
          warns: [{ line: 'l1High', or: 'l1High2', when: (s) => s.height > 25 && s.climb > -0.5 }, { line: 'l1Low', or: 'l1Low2', when: (s) => s.height < 10 && s.climb < 0.5 }],
        },
      ],
    }],
  },
  {
    ship: 'lander', id: 'l2', n: 2, name: 'Fly to a target', does: 'Fly to a light 150 m away, and stop there',
    legs: [{
      from: { ...HERE, mark: 150 }, fails: dry, parts: [
        { ...lift('l2', ['l2Lift', 'l1Lift2'], 'Climb above 20 m: hold Space', 20), quiet: ['side'] },
        { say: 'l2Go', help: ['l2GoHelp', 'l2GoHelp2'], goal: 'Fly to the light: tilt with W S A D', done: (s) => s.far < 45, left: (s) => s.far, ...ACROSS },
        { say: 'l2Stop', goal: 'Stop within 10 m of the light, slower than 1 m/s', ...ACROSS,
          help: [
            { line: 'l2Past', when: (s) => s.far > 45 }, { line: 'l2StopHelp', when: (s) => s.far <= 45 && s.side >= 2 },
            { line: 'l2Near', when: (s) => s.far >= 10 && s.far <= 45 && s.side < 2 }, { line: 'l2Settle', when: (s) => s.far < 10 },
          ],
          done: (s) => s.far < 10 && s.side < 1 && Math.abs(s.climb) < 1.5, left: (s) => Math.max(0, s.far - 8) + s.side },
      ],
    }],
  },
  {
    ship: 'lander', id: 'l3', n: 3, name: 'Land', does: 'Come down from 200 m without bending a leg',
    legs: [{ from: { ...HERE, up: 200, aside: 25 }, fails: (s) => (s.touch === 'hard' ? 'bent' : null), parts: land('l3', 'l3Help', 'l3Low', 'l3LowHelp', 'Land softly: under 3.5 m/s down, upright') }],
  },
  {
    ship: 'lander', id: 'l4', n: 4, name: 'Return to the mothership', does: 'Climb away from the moon before the fuel runs out',
    legs: [{
      from: { ...HERE, fuel: 0.6 }, fails: (s) => (s.away !== null && s.away < 500 ? 'edge' : dry(s)), parts: [
        { say: 'l4', help: ['l4Help', 'l4Help2'], goal: 'Climb past 600 m at 20 m/s or more', done: (s) => s.away !== null || (s.up && s.height > 300), left: (s) => 600 - s.height },
        { say: 'l4High', help: ['l4Help2', 'l4Help'], goal: 'Climb past 600 m at 20 m/s or more', done: (s) => s.away !== null, left: (s) => 600 - s.height },
      ],
    }],
  },
  {
    ship: 'lander', id: 'l5', n: 5, name: 'Wind and strong gravity', does: 'Land on the storm world, then on the giant with a full hold',
    legs: [
      { from: { ...HERE, world: 'storm-1002', up: 200, aside: 25 }, fails: () => null, parts: land('l5', 'l5Help', 'l5Low', 'l3LowHelp', 'Land on the storm world: tilt into the wind') },
      { from: { ...HERE, world: 'giant-1004', up: 250, aside: 15, full: true }, fails: () => null, parts: land('l5Giant', 'l5GiantHelp', 'l3Low', 'l3LowHelp', 'Land on the giant with a full hold: brake early') },
    ],
  },
];

const never = () => null;
/** Her nose is off the circle, or on it. */
const off = (s: HerSeen) => s.aim >= 12, lined = (s: HerSeen) => s.aim < 12;
/** Tail first, or slow enough already. */
const turned = (s: HerSeen) => s.at !== null || s.cross < 10 || s.closing < s.capV;
export const HER_LESSONS: readonly HerLesson[] = [
  {
    ship: 'her', id: 'h1', n: 1, name: 'Steer and speed up', does: 'Head for the station at 200 m/s',
    legs: [{
      from: { by: 'station', free: { km: 150, closing: 0 }, target: 'station' }, fails: never, parts: [
        { say: 'h1', help: ['h1TurnHelp', 'h1TurnHelp2'], goal: 'Put your crosshair on the circle: A D and the arrows', done: (s) => s.aim < 10, left: (s) => s.aim },
        { say: 'h1Push', help: [{ line: 'h1Turn', when: off }, { line: 'h1PushHelp', when: lined }], goal: 'Hold W until you approach at 200 m/s', done: (s) => s.closing >= 0.2, left: (s) => 0.2 - s.closing },
      ],
    }],
  },
  {
    ship: 'her', id: 'h2', n: 2, name: 'Choose a target', does: 'Set a course for the moon',
    legs: [{
      from: { by: 'station', free: null, target: 'ice-1005' }, fails: never, parts: [
        { say: 'h2', help: ['h2Help', 'h2Help2'], goal: 'Select the Calm moon: Tab', quiet: ['pastIt', 'brake'], done: (s) => s.target === MOON, left: () => 1 },
        { say: 'h2Push', help: [{ line: 'h2Turn', when: off }, { line: 'h1TurnHelp', when: off }, { line: 'h2PushHelp', when: lined }], goal: 'Crosshair on the circle, then hold W until you are on course', done: (s) => s.target === MOON && s.onCourse, hold: 1, left: (s) => s.aim / 90 + s.lacks },
      ],
    }],
  },
  {
    ship: 'her', id: 'h3', n: 3, name: 'Turn around and brake', does: 'Slow down enough to enter orbit around the moon',
    legs: [{
      from: { by: MOON, free: { km: 190, closing: 0.6 }, target: MOON }, fails: never, parts: [
        { say: 'h3', help: ['h3TurnHelp'], goal: 'Turn the ship around: F', done: turned, left: (s) => s.cross },
        { say: 'h3Brake', help: ['h3BrakeHelp'], goal: 'Reach the Calm moon slower than 260 m/s: hold W to brake', done: (s) => s.at === MOON, left: (s) => s.far },
      ],
    }],
  },
  {
    ship: 'her', id: 'h4', n: 4, name: 'Dock at the station', does: 'Arrive slower than 100 m/s, without a tug',
    legs: [{
      from: { by: 'station', free: { km: 60, closing: 0 }, target: 'station' }, fails: never, parts: [
        { say: 'h4', help: ['h4GoHelp'], goal: 'Crosshair on the circle, then hold W for a few seconds', done: (s) => s.at !== null || s.closing > 0.12, left: (s) => s.aim / 90 + 0.12 - s.closing },
        { say: 'h4Brake', help: ['h4BrakeHelp'], goal: 'Reach the station slower than 100 m/s', done: (s) => s.at === 'station', left: (s) => s.far },
      ],
    }],
  },
  {
    ship: 'her', id: 'h5', n: 5, name: 'Save fuel', does: 'Fly to the moon on less than 120 t of fuel',
    legs: [{
      from: { by: 'station', free: null, target: MOON }, fails: (s) => (s.burnt >= 120 ? 'h5Spent' : null), parts: [
        { say: 'h5', help: ['h5GoHelp'], goal: 'Set a course for the Calm moon on less than 120 t', done: (s) => s.at !== null || (s.onCourse && s.closing > 0.4), left: (s) => s.aim / 90 + s.lacks },
        { say: 'h5Drift', help: ['h5DriftHelp'], goal: 'Reach the Calm moon on less than 120 t', done: (s) => s.at === MOON, left: (s) => s.far },
      ],
    }],
  },
];
export const LESSONS: readonly Lesson[] = [...LANDER_LESSONS, ...HER_LESSONS];

/** What goes wrong in a lander, the worst first. */
export const LANDER_WARNS: readonly Warning<LanderSeen>[] = [
  { line: 'over', or: 'over2', when: (s) => s.tilt > 48 },
  // Later than this it will not stop in time.
  { line: 'sink', or: 'sink2', when: (s) => s.climb < -4 && s.height < (s.climb ** 2 - 9) / (2 * s.brakes * 0.8) - s.climb * 0.6 },
  { line: 'steep', or: 'steep2', when: (s) => s.height > 2 && s.height < 25 && s.climb < 0 && s.side < 4 && s.slope > 20 },
  { line: 'side', or: 'side2', when: (s) => s.height < 14 && s.climb < 0 && s.side > 3 },
  { line: 'tilt', or: 'tilt2', when: (s) => s.height < 8 && s.climb < 0 && s.tilt > 14 },
  { line: 'tankOut', when: (s) => s.fuel <= 0 },
  { line: 'tankLow', when: (s) => s.fuel < 0.12 },
];
export const HER_WARNS: readonly Warning<HerSeen>[] = [
  { line: 'hit', or: 'hit2', when: (s) => s.hitIn < 60 },
  { line: 'brake', or: 'brake2', when: (s) => s.closing > s.capV * 1.3 && s.brake < -9 && s.cross > 15 },
  { line: 'pastIt', or: 'pastIt2', when: (s) => s.closing < -0.08 && s.aim > 30 },
  { line: 'herTankOut', when: (s) => s.fuel <= 0 },
  { line: 'herTankLow', when: (s) => s.fuel < 70 },
];
export const LICENCE_CR = 300;

/** Keys that belong together: what is written on them, what they do, their codes, and what is said of them. */
export interface KeyRow { say: LineId; caps: readonly string[]; what: string; codes: readonly string[] }
const END: KeyRow = { say: 'keysEnd', caps: ['Esc', 'I'], what: 'Pause · advice on or off', codes: ['Escape', 'KeyI'] };
/** What the instructor goes through before the first lesson of each seat, while the ship stands still. */
export const KEY_ROWS: Record<SimShip, readonly KeyRow[]> = {
  lander: [
    { say: 'keyLift', caps: ['Space'], what: 'Engine: hold to climb', codes: ['Space'] },
    { say: 'keyLean', caps: ['W', 'S', 'A', 'D'], what: 'Tilt forward, back, left, right', codes: ['KeyW', 'KeyS', 'KeyA', 'KeyD'] },
    { say: 'keyTurn', caps: ['Q', 'E'], what: 'Turn left, right', codes: ['KeyQ', 'KeyE'] },
    { say: 'keySee', caps: ['V', 'L'], what: 'View · lights', codes: ['KeyV', 'KeyL'] },
    END,
  ],
  her: [
    { say: 'keyNose', caps: ['A', 'D', '↑', '↓'], what: 'Turn left, right, up, down', codes: ['KeyA', 'KeyD', 'ArrowUp', 'ArrowDown'] },
    { say: 'keyPush', caps: ['W', 'S'], what: 'Main engine · slow down a little', codes: ['KeyW', 'KeyS'] },
    { say: 'keySlide', caps: ['←', '→', 'Space', 'C', 'Q', 'E'], what: 'Move left, right, up, down · roll', codes: ['ArrowLeft', 'ArrowRight', 'Space', 'KeyC', 'KeyQ', 'KeyE'] },
    { say: 'keyFlip', caps: ['F'], what: 'Turn around, to brake', codes: ['KeyF'] },
    { say: 'keyPick', caps: ['Tab', 'T'], what: 'Next target · speed up time', codes: ['Tab', 'KeyT'] },
    { say: 'keyMore', caps: ['V', 'H'], what: 'Outside view · all controls', codes: ['KeyV', 'KeyH'] },
    END,
  ],
};
