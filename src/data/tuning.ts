/** Every gameplay and generation number lives here, so balancing never means editing logic. */
export const TUNING = {
  planet: {
    size: 4000,          // m, square
    spacing: 2,          // m between height samples
    edgeMargin: 150,     // m, no landing area closer to the edge
    padSpacing: 400,     // m, minimum distance between landing areas
    padBlend: 14,        // m, blend from a flat pad into the terrain
    plainEase: 100,      // m over which the terrain eases into the plain past the edge
    nearbyRadius: 150,   // m, ore counted as "near" a landing area
  },
  geology: {
    cell: 4,                // m, size of one voxel cell
    depth: 500,             // m below the lowest surface point
    basementOreBand: 30,    // m below the bottom of the layer stack holding basement-hosted layered ore
    tile: 64,               // columns per tile side
    weathered: 6,           // m below the surface marked weathered
    faultDamage: 8,         // m either side of a fault marked fractured
    veinHalfWidth: 2.5,     // m, half width of the vein zone along a fault
    aureole: 12,            // m around an intrusion marked altered
    skarn: 12,              // m from an intrusion where altered limestone holds rare ore
    gasColumn: 8,           // m of gas under a cap rock
    gasFaultClearance: 16,  // m, no gas this close to a fault (gas escapes along faults)
    gasIntrusionClearance: 40, // m, no gas this close to an intrusion
    highPressureDepth: 150, // m, fluids deeper than this are under high pressure
    brineDepth: 200,        // m, water deeper than this is brine
    tonnesPerGrade: 11.5,   // t of ore per grade point in one 4 m cell
    maxTiles: 32,           // decoded tiles kept in memory by default
  },
  detail: {
    repose: 35,          // degrees, slope of talus aprons (dry scree rests at 33 to 37)
    reposeNoise: 2,      // degrees, aprons vary this much either way across the ground
    cliff: 45,           // degrees, ground steeper than this sheds scree
    minDrop: 8,          // m, cliffs lower than this above their toe shed none
    talusReach: 0.4,     // share of a cliff's height its apron climbs
    toeWindow: 64,       // m, a cliff's toe is the lowest ground within this distance
    reliefAllowance: 16, // m, the relief fit aims this far above a type's lowest relief, as talus can fill low ground
    slipFace: 32,        // degrees, dune lee faces (dry sand avalanches at 30 to 34)
  },
  // Touching down (flight design): up to max* it lands, up to hard* a leg bends, past that or on ground over maxSlope it
  // is a wreck, and the pilot dies. m/s, m/s, degrees, degrees.
  landing: { maxDown: 3.5, maxSide: 2.5, maxTilt: 14, maxSlope: 22, hardDown: 6.5, hardSide: 4.5, hardTilt: 25 },
  // Flying the lander (flight design, part 1); the ships themselves are in ships.ts.
  flight: {
    step: 1 / 60,            // s, longest step of the flight sums
    reach: 0.3,              // m, farthest it moves between looks for something hit
    wall: 0.9,               // m of solid over a foot that make it a wall, not ground
    spool: 0.3,              // s the engine takes to come up, so a touch of the key does not lift it
    maxTilt: 1.05,           // rad, as far as it leans
    sway: { lag: 0.4, back: 2.6, still: 0.3 }, // a hauler's swinging load: how far a push leaves it behind, 1/s² it swings back at, 1/s it comes to rest
    steady: 1.6,             // 1/s a ship with steering help rights itself at
    wind: 0.22,              // share of the wind's push on a person that an empty ship feels
    // The bought autopilot: how flat a place it looks for and how far off, m from it to look again, m off it may start
    // straight down at, m it stays over everything on the way, m/s it falls and goes across (fast, saving) at most, m/s
    // it touches down at, and the share of the engine's spare push it counts on to brake.
    auto: { slope: 10, search: 60, look: 80, over: 1.5, clear: 30, fall: 45, across: [32, 15], touch: 1.2, brake: 0.55 },
    // The lander's lights (lights design): by themselves under `dark` of full daylight, off again over `bright` (the
    // helmet's lamp too); m they reach in the air and standing.
    lights: { color: 0xf2f6ff, off: 0x59606b, dark: 0.05, bright: 0.08, penumbra: 0.45, decay: 0.35, reach: 160, standing: 40, down: { angle: 0.95, intensity: 16 }, ahead: { angle: 0.5, intensity: 26 } },
    drag: 0.02,              // 1/s the air of a world with air slows it by
    descentSeconds: 80,      // s a careful way down takes, for the size of the tank
    upCare: 1.25,            // engine a person uses going up, over the least it takes
    tripShare: 0.6,          // share of the tank a careful trip down and up takes with a half-full hold
    leaveSpare: 1.3,         // engine kept for getting away, over the least it takes
    landSpare: 1.6,          // fuel a way down must start with, over a careful one's: the autopilot's on an asteroid takes 1.06 x 1.4 of it
    start: { up: 600, aside: 500, down: 6, side: 8 }, // m over the place chosen and m from it, m/s down and towards it, where a way down starts
    edge: 150,               // m from the edge of the surveyed land where the ship warns
    mark: 3,                 // m from a base's mark within which a ship set down is drawn onto it
    settle: 0.7,             // s it takes to settle onto its feet or onto the mark
    kits: 2,                 // repair kits in a new lander
    mend: [20, 60],          // s of holding E that mend a bent leg, with a repair kit and without
    mendReach: 1.7,          // m from a bent leg's foot, along the ground
    relief: 1200,            // s after a call the mothership's fuel is down, enough to leave
    podOut: [35, 95],        // m from the ship it comes down
    podReach: 3,             // m within which E takes it
    next: 30,                // s the next lander takes to come down by itself
    chase: { back: 15, up: 5, look: 2.2, min: 1.2 }, // m behind and over the ship the outside view stands, m over its feet it looks at, m it keeps over the ground
    wreckReach: 4,           // m from a wreck's middle within which E searches it
  },
  // The fuel maker (flight design, part 4): splits water into fuel, keeps some, and fills a ship its hose reaches.
  fuelMaker: {
    tankKg: 400,             // kg of fuel in a Pioneer's full tank, and in the base's own
    kWhPerKg: 0.25,          // kWh to make 1 kg from 1 kg of water: at 5 kW a full tank takes 25 minutes of play
    reach: 15,               // m from the maker to the ship's middle
    kgPerS: 4,               // it pumps
  },
  // The cargo launcher (cargo launcher design): shoots pods of what belts bring it into orbit.
  launcher: {
    podKg: 10_000,           // kg a pod takes
    kWhPerT: 1,              // kWh a launch takes for each t in the pod: a full one 37 s at full power
    idle: 20,                // s without anything new after which a pod goes as it is
    up: 1.5,                 // m a belt's end may lie over or under its floor
    sky: 120,                // m over its top looked through for something in the way
  },
  // A base while nobody is at it (flight design, part 3).
  away: {
    most: 8 * 3600,          // s of its time alone that are run through at most
    step: 0.05,              // s, a step of its belts and arms
    window: 60,              // s after which it is asked whether anything of it still moves
    quiet: 600,              // s only its power, water and air run on when nothing did, before its arms look again
    msAir: 5,                // ms of a picture it may take while you fly
    msGround: 9,             // and while you stand
  },
  // Flying the mothership (space flight design): km, km/s, s and t.
  voyage: {
    dry: 700, fuel: 700,     // t, empty, and in her full tank
    hold: 400_000,           // kg her hold takes
    push: 14,                // t·km/s² her engine gives: 10 m/s² with a full tank and no cargo
    exhaust: 22,             // km/s: a full tank is good for 15 km/s empty, 11 with a full hold
    side: 0.0006,            // km/s² of the small pushes (they burn too)
    retro: 0.0025,           // km/s² the nose jets brake her with (S): a quarter of a full engine
    flipDone: 0.035,         // rad from the orange cross at which F's turn is done
    turn: [0.36, 0.5],       // rad/s she turns and rolls at while a key is held
    turnEase: 2.2,           // 1/s she comes to that, and stops again
    orbit: 1.55,             // world radii from its middle she circles at
    warps: [1, 4, 16] as number[],      // times as fast the clock may run while she drifts
    warpOut: 12,             // s before braking, times the speed of time, from which it is normal again
    step: 0.25,              // s, longest step of the sums
    ahead: 1500,             // s of the way ahead drawn on the map
    lookEvery: 0.15,         // s between looks ahead
    arrive: [9, 7],          // s that going into orbit and docking take
    tug: 1200,               // s the station's tug takes to bring her home
    saveEvery: 5,            // s between saves on the way
    saveOrbit: 30,           // s between saves while she circles and nobody flies her
    sunLift: 0.21,           // rad the sun stands over the plane of the orbits
    cruise: [1.6, 0.7] as number[],     // km/s the guide closes on the target at, at most: any world, and the giant
    saveShare: 0.5,          // share of that the autopilot keeps to when saving fuel
    onCourse: 0.05,          // km/s of push still needed, under which she is on course
    guard: { floor: 1.25, turning: 10 },  // the guide keeps her able to stop this many world radii from its middle, and allows s to turn round
    danger: 120,             // s: a way that ends on a world sooner than this has the guide push her off it
    // What the autopilot wants in the tank besides her speed against the target, fitted to flights to every kind of world:
    reserve: [3.1, 3.9] as number[],   // times its cruise: fast, saving
    reservePerKm: 0.0035,              // km/s for each km there is to the target: the giant's pull and the long way round
    reserveMost: [10, 7] as number[],  // km/s in all, never more than this: fast, saving
    stepSeen: 0.1,           // s of a picture at most
  },
  // The lander's loading port (logistics design, 1): a chute on a short post beside the lander, part of it.
  loadingPort: {
    offset: 2.8,            // m from the lander's middle along +x to the port's middle: clear of the door and ladder (+z), the feet (2 m out on the diagonals) and the builder unit (6 m out on +z)
    size: [0.8, 1.2, 0.8],  // m (along x, up, along z): the post and chute box, standing on the lander's ground; what E aims at
    reach: 2.5,             // m along the ground from where you stand to the port, within which looking at it and E opens the Hold
    close: 4,               // m along the ground from the port's middle beyond which its screen closes
    // The cargo screen on top of the box (outside cargo screen).
    screen: {
      size: [0.86, 0.573],  // m, 3 by 2
      at: [0.33, 1.5],      // m from the port's middle outward, and over its foot: the front edge, clear of where the arm lets go
      tilt: 0.45,           // rad it leans back
      near: 6,              // m from the port within which it shows the pictures; farther off, one big number
      far: 120,             // m past which it is not drawn again
      sharp: 1.6,           // canvas pixels to one of the screen's own units
      margin: 1.1,          // the height or width of the view, over the screen's, when it is brought close
    },
  },
  escape: { altitude: 600, minClimb: 20 }, // m over the ground and m/s climbing at which the ship is away (flight design)
  // On foot (on-foot design, section 4).
  onFoot: {
    height: 1.8,            // m, the capsule
    radius: 0.35,           // m
    eye: 1.65,              // m above the feet
    walk: 4,                // m/s
    run: 7,                 // m/s
    accel: 12,              // 1/s, how fast speed follows the keys on the ground
    airControl: 0.3,        // share of accel in the air
    jumpSpeed: 3,           // m/s take-off speed on every world
    stepUp: 0.55,           // m, edges climbed without jumping
    stepDown: 0.55,         // m, drops a walker follows without falling (descending slopes)
    jetHold: 0.3,           // s Space held in the air before the jetpack fires (a tap is a plain jump)
    jetExtra: 5,            // m/s², jetpack lift above the planet's gravity
    jetSeconds: 3,          // s of thrust when full
    jetRecharge: 4,         // s from empty to full, on the ground
    windShare: 0.25,        // share of a world's gust acceleration that pushes a walker under open sky
    unstickMax: 3,          // m a stuck player is moved up at most, else back to the lander
    look: 0.0022,           // radians per pixel
    pitchMax: 1.5,          // radians the view looks up or down at most
    shoulder: { back: 2.6, right: 0.6, up: 0.25, near: 0.3, step: 0.1, gap: 0.2 }, // m: shoulder camera offset; closest it pulls in to; march step and gap kept from a wall
    laserHand: { up: 1.25, right: 0.3, forward: 0.3 }, // m: the laser's muzzle in the shoulder view, above the feet and right of and ahead of the body along the view
    eyeEase: 0.1,          // s, the drawn eye eases over a step-up or step-down this fast
    roofCheck: 0.25,        // s between checks for rock over the head (no wind under a roof)
    gust: [0.7, 0.23],      // rad/s of the two waves whose product makes the slow wind gusts
    blastLift: 1.5,         // m/s, the least upward part of a blast's push
    fullNoteEvery: 3,       // s, "Laser battery empty: press R" shows at most this often while firing
    hudEvery: 0.1,          // s between HUD updates
    bodyBeacon: 25,         // m, the glowing column over a fallen crew member
    chest: 1.0,             // m above the feet: where bodies are reached from and a fallen crew member's body lies
    roofRay: { min: 4, above: 2, step: 0.5 }, // m: the roof check looks up at least min, or to above the old ground; probe step
    unstickNear: 3,         // m, block changes this close to the player check it is not shut in rock
    stepEaseMin: 0.1,       // m, a rise of the feet in one frame on the ground above this is a step-up the eye eases over
    breath: { minGain: 0.3, maxGain: 1, slowPeriod: 3, fastPeriod: 1, volume: 0.35, inhale: 0.35, exhale: 0.45 }, // suffocation breathing: loudness and seconds per breath from the start to the end of suffocation; master volume; shares of a breath spent breathing in and out
    boardDistance: 5,       // m from the lander
    bodyReach: 2,           // m from a body to take its backpack
    spawnDistance: 3,       // m from the lander a crew member steps out
    o2Seconds: 600,         // s of oxygen in a full suit tank
    o2Warn: [0.2, 0.1],     // shares of a tank that warn
    suffocateSeconds: 30,   // s from an empty tank to death
    crew: 2,
    chargeReach: 15,        // m, how far a charge is thrown
    blastPush: 4,           // m/s, push from a charge going off near you
    blastPushRange: 2,      // m beyond the blast sphere that still pushes
    saveEvery: 2,           // s, the player record is written at most this often while it changes
    messageSeconds: 4,      // s a HUD message shows before it fades out
    messageMax: 4,          // HUD messages shown at once; the oldest goes first
    vignette: { clearFrom: 0.6, clearTo: 0.2, dimBelow: 0.1, dimMax: 0.3 }, // suffocation view: clear share of the radius at 0 and at full suffocation; oxygen share under which the view dims, and the dimming at an empty tank
    lowOxygen: 0.2,         // share of a tank under which the oxygen bar turns red
  },
  // The helmet from inside (helmet design): its window, breath on the glass, dust, frost and the sun's glare.
  helmet: {
    // The glass by helmet tier: half its width and height as shares of the screen, how square it is, its middle from the top.
    glass: [
      { a: 0.487, b: 0.478, n: 5.2, y: 0.482 }, // basic: an edge all round
      { a: 0.535, b: 0.54, n: 4.2, y: 0.49 },   // lamp: only the corners
      { a: 0.565, b: 0.57, n: 4.6, y: 0.5 },    // survey: hardly anything
    ],
    breath: { calm: 4.2, work: 1.8, gain: [0.07, 0.24] as [number, number] }, // s a breath takes at rest and hard at work, and how loud it is
    // How hard each thing is, 0 to 1; s to get out of breath, and to come back to rest.
    effort: { walk: 0.12, run: 0.75, jet: 0.35, dig: 0.45, load: 0.2, hurt: 0.2, thin: 0.6, up: 6, down: 11 },
    fog: { calm: 0.4, work: 0.5, cold: 0.12, feed: 1.9, dry: 1.1, dryCold: 1.8 }, // how much a breath leaves on the glass at rest and at work, more of it in the cold; s it takes to clear, warm and cold
    cold: { from: -20, to: -120, sun: [70, 12] as [number, number] }, // °C at which the glass begins to freeze, and is as cold as counts; °C the sun warms by at noon and its want cools by at night, without air and with it
    frost: { grow: 75, melt: 14 },   // s for the frost to creep in, and to go
    dust: { block: 0.012, reach: 7, storm: 0.02, wash: 0.05, inside: 1.5 }, // for each block broken within reach m; a second in a full dust storm; a second of rain; s it takes to be gone once inside
    // The glove on the glass: how much dust brings it by itself, and s before it may again; m before the eye the palm is, s to bring the hand there or back, and for a stroke; the most dust a lane leaves, and how strong its smear is.
    wipe: { at: 0.4, gap: 60, glass: 0.33, raise: 0.55, stroke: 0.8, leaves: 0.45, smudge: 0.5 },
    glare: { ease: 0.25, reach: 9000, step: 20, every: 0.12 }, // s the glare takes to come and go; m along which the ground may hide the sun (as far as it is drawn) and the longest step along it; s between looks
    sway: { turn: 0.045, most: 14, back: 7 }, // px at 1080 lines the readings lag for each degree a second of turning, at most; 1/s they come back
  },
  scan: { radius: 60, pulseSeconds: 1.3, revealSeconds: 15, cooldown: 3 },
  terrain: { loadRadius: 120, unloadRadius: 160, updateDistance: 6, horizonSize: 1200, horizonStep: 8, horizonSnap: 24, horizonHole: 72 },
  dock: { duration: 7.5 },
  save: { intervalSeconds: 30 },
  ui: { toastCooldown: 2.5 },
  voxel: {
    chunk: 32,              // m, side of a carvable chunk, sampled every 1 m
    surfaceRamp: 2,         // m over which solidity goes from +1 to −1 across the surface (at least 1 m, so the surface stays exact)
    roughness: 0.5,         // wall roughness beside open cells, solidity units (tune by eye)
    fracturedRoughness: 0.8, // the same on fractured rock (tune by eye)
    wallBias: 0.6,          // how far open space eats into the rock beside it, solidity units (tune by eye)
    blendReach: 1.5,        // cells, open cells within this many cell widths of a sample shape its wall (tent weight)
    wallMaxEat: 1.1,        // m, how far open space may eat into a solid cell; stays below cell/2 − 0.5 − coreRough·fracturedRoughness
    wallMinEat: 0.2,        // m, the least of that limit, where the slow wall wave is lowest
    coreRough: 0.4,         // m of wobble of that solid core's face per unit of roughness, so the core face is never a plane
    coreRamp: 0.5,          // m over which the core goes from open to solid
    wallWave: 0.45,         // solidity units, slow inward-only undulation of cave walls (tune by eye)
    wallWaveScale: 0.09,    // 1/m, its frequency (about 11 m across)
    roughScale: 0.55,       // 1/m, frequency of the wall roughness noise (tune by eye)
    oreScale: 0.7,          // 1/m, frequency of the ore texture noise (tune by eye)
    oreBase: 0.25,          // share of an ore cell's voxels that carry ore before grade counts
    orePerGrade: 0.04,      // extra share per grade point
    oreSoft: 0.15,          // noise width over which a voxel goes from no ore to full
    buildRadius: 100,       // m, carvable chunks are meshed within this distance, nearest first
    undergroundRadius: 64,  // m, chunks fully below the surface are only meshed within this distance
    dropRadius: 130,        // m, chunks are dropped beyond this distance
    dugRadius: 300,         // m, surface chunks of dug columns stay carvable within this distance, so digs show from afar
    dugKeepMargin: 30,      // m past dugRadius before a dug column's surface chunks are dropped
    caveDepth: 1.5,         // m below the surface where a natural wall counts as a cave wall
    seamSkirt: 3,           // m, depth of the skirt where the height-grid tiles meet the carvable chunks
    seamSkirtTop: 0.3,      // m under the ground where that skirt starts (the tiles cover the seam at the surface)
    holeWindow: 32,         // chunk columns per side of the height-grid hole mask around the camera
    holeInset: 0.5,         // m the height-grid tiles reach into ready columns, under the carvable mesh's zigzag edge
    tileDepthOffset: 1,     // polygon offset (factor and units) pushing height-grid tiles behind carvable chunks where both draw
    retryMs: 2000,          // ms before a carvable chunk whose first build failed is asked once more
    watchMs: 1000,          // ms, longest interval between checks that the worker is still answering
    roofCheck: 0.1,         // s between solidity checks for a roof while the camera is in open space underground
    workerTimeoutMs: 8000,  // ms of worker silence, with requests waiting, before meshing falls back to the main thread
    workerInitTimeoutMs: 60000, // ms the worker may take to decode the planet before meshing falls back to the main thread
    remeshMs: 5,            // ms, budget for re-meshing one chunk after a carve
    sampleCache: 128,       // chunks whose natural samples are kept for fast re-meshing (about 0.3 MB each)
    editMarker: 18,         // m, radius of a dug-column marker in the map's Player edits layer
    saveMaxWaitMs: 5000,    // ms, the longest a changed dig grid waits for a write while cuts keep coming
    idbOpenTimeoutMs: 4000, // ms to wait for IndexedDB to open before digging goes on without saving
    saveDelayMs: 600,       // ms of quiet after a cut before changed dig grids are written to IndexedDB
    raymarchStep: 0.25,     // m between solidity probes when aiming a tool
    rockWarp: 1.5,          // m, largest shift of the bare-rock look's warp (keeps a cell's look within about 2.3 m of the cell)
    rockWarpScale: 1 / 14,  // 1/m, frequency of the warp that bends the boundaries of the bare-rock look (as the tiles' material warp)
    lookCache: 200000,      // height nodes and cells whose ground and rock look are kept before the caches start over
  },
  tools: {
    tiers: 5,                          // hardness tiers a tool can have
    charge: { reach: 60 },             // m, how far away a charge can be set
    // m: how far the borer can be aimed; how deep a shaft may go. retries: frames in a row the borer waits for its
    // layer's underground to load before it stops.
    borer: { reach: 60, maxDepth: 500, retries: 16 },
  },
  blockDig: {
    reach: 7,                               // m, the hand tool targets the first block a ray from the camera hits within this
    breakTime: [0, 0.3, 0.8, 1.5, 2.5, 4.0], // s a tool of a block's own tier takes to break it, by hardness 1 to 5 (index 0 unused)
    // Damage points per second a laser, borer or vehicle deals, by tool tier 1 to 5: 100 / 0.7^(tier − 1). A block's
    // health is breakTime[hardness] × tierDamage[hardness]; every tier damages every block.
    tierDamage: [0, 100, 100 / 0.7, 100 / 0.7 ** 2, 100 / 0.7 ** 3, 100 / 0.7 ** 4],
    fracturedSpeedup: 0.7,                  // health multiplier on fractured rock
    crackStages: 5,                         // stages of the crack overlay as a block's damage builds up
    chargeFuse: 2,                          // s from placing a charge to its blast
    chargeMin: 2,                           // blocks, smallest charge sphere diameter
    chargeMax: 4,                           // blocks, largest charge sphere diameter
    chargeDropShare: 0.5,                   // share of a charge blast's drops that are lost
    blastFlash: 0.15,                       // s, the blast's light pulse
    blastFlashIntensity: 600,               // candela at the start of that pulse (tune by eye)
    runningReport: 0.1,                     // s, longest a borer's or vehicle's report waits to show damage progress
    blastRing: 0.4,                         // s, the blast's shock sphere grows and fades over this
    borerSize: 3,                           // blocks, side of the borer's square column
    vehicleSize: 4,                         // blocks, width and height of the vehicle's tunnel
    vehicleAhead: 3,                        // slices ahead of the camera the vehicle looks for blocks to break
    dropLife: 300,                          // s a drop lies before it vanishes (the viewer; in the game drops last)
    maxDrops: 1024,                         // drops alive at once; past it the oldest vanish (one instanced mesh draws them all)
    dropSize: 0.25,                         // m, side of a dropped block item
    dropPop: 1.5,                           // m/s, upward speed a drop pops out of its block with
    dropSpin: 0.8,                          // rad/s, how fast a resting drop turns
    pickupRadius: 2,                        // m, drops this close to the camera fly to it
    dropAimRadius: 0.35,                    // m, a drop within this of the line of sight is aimed at
    dropOutline: { scale: 1.15, colour: 0xffe680 }, // the aimed drop's outline: its size against the drop's, and its colour
    oreDropScale: 0.7,                      // an ore lump's size against a block drop's
    pickupTime: 0.2,                        // s a picked-up drop takes to reach the camera
    faceStep: 0.25,                         // m, longest step of a cut face's rim along the natural surface
    cameraRadius: 0.4,                      // m, a placed block may not overlap this sphere round the camera
  },
  carvedLook: {
    glintScale: 9,       // ore glint candidate points per metre: one speck may sit in each cell of this grid
    glintSize: 0.008,    // m: radius of an ore glint speck (about 1.5 cm across, 2 to 3 pixels at 5 m)
    glintDensity: 0.4,   // share of grid cells that hold a speck at the richest grade; it falls in proportion to grade
    edgeWidth: 0.03,     // m, width of the darkened line along each block edge on cut and placed faces (tune by eye)
    edgeDark: 0.35,      // how much that line darkens the face, 0 to 1 (tune by eye)
  },
  // Mass, carrying, equipment and batteries (gear design).
  gear: {
    loadFree: 0.6,           // share of the limit carried with no effect
    loadAtLimit: 0.5,        // movement factor at 100% of the limit
    overLimitWalk: 0.3,      // walk factor past the limit (no jump, no jetpack)
    reach: 7,                // m, aiming at a drop to pick it up
    muleReach: 8,            // m, the mule takes a pickup or gives a block to place within this
    muleKg: 10000,           // mule cargo limit
    muleFollow: 4,           // m it keeps behind you
    muleRimWait: 0.5,        // m farther than muleFollow, in 3D, it may rest from you and still say "following": past it, with a step it cannot drive on the way to you (on a rim over you in a pit), it says it is waiting (mule path design, 4)
    muleSpeed: 4.5, muleSpeedLoaded: 2.25, // m/s empty and at the limit: empty, a little faster than you walk
    muleStep: 0.5,           // m it climbs
    muleSlope: 45,           // degrees it climbs and comes down: the plane through its footprint's ground samples, so small bumps do not count
    muleStuck: 10,           // s without closing on you before "Mule stuck"
    muleUphillMin: 0.4,      // speed factor at its steepest climbs, from about 31° up (speed × max(this, 1 − gradient / tan muleSlope))
    muleLength: 2, muleWidth: 1.4, // m, footprint
    muleHeight: 1.3,         // m, its body: the roof check over it, and how it lies when tipped
    muleShape: { body: 0.65, rim: 0.94, bedZ: 0.2, bedL: 1.5, bedW: 1.3, wall: 0.2, ride: 0.05 }, // m, its solid shape (muleModel): tracks and chassis up to the bed floor, the bed's walls up to the rim, the bed's middle back along its length, its length and width, a wall's solid thickness, and how near its top feet ride with it
    muleNudge: 1,            // m/s you slide off its nose sideways while it pushes you from the front
    muleBody: [0.65, 1.2],   // m above the ground checked for the body's clearance
    muleTurns: [20, 40, 60, 90], // degrees either side of the direct heading it tries when blocked
    muleBackOff: [135, 180], // degrees either side it tries last, to back out of a corner it is wedged in
    muleFall: 3,             // m/s², fall acceleration when no gravity is given
    muleGain: 0.25,          // m closed on you that counts as progress
    muleFlip: 4,             // s without progress before steering tries the other side; each sweep after is twice as long
    muleRetry: 0.25,         // s between steering sweeps once every heading was blocked
    muleCell: 0.2,           // m, ground scan spacing (the surface is then found by halving within a cell, to 1 mm)
    muleGrid: 0.1,           // m, ground samples are taken on this grid and remembered until the ground changes
    muleDown: 3,             // m below the body the ground is searched while driving (deeper than the footprint spans)
    muleKeep: 135,           // degrees from the direct heading a steering heading is kept within
    muleUnstickMax: 3,       // m a buried mule is moved up at most
    muleEscape: 6,           // m it looks for firm ground when the ground under its middle is dug away
    muleEscapeRing: 0.5,     // m between the rings of spots it tries, nearest first
    muleEscapeArc: 1,        // m between the spots round a ring
    muleEscapeRingMin: 8,    // spots a ring at least
    muleEscapeTime: 5,       // s it may take to get there, holding its height (at least muleEscape / muleSpeedLoaded + 2 s)
    muleEscapeSamples: 300,  // spots tried at most for one change of the ground
    muleEscapeBudget: 25,    // spots tried a frame, so the search spreads over frames (it holds its height meanwhile)
    muleCallBudget: 1500,    // solidity calls a step at most; work left over carries to the next frame, holding still
    muleMsBudget: 2.5,       // ms a step at most (at 4.5 m/s it reads about twice the ground a step it did at 2), checked with the call budget; work left over carries to the next frame
    muleCatchUp: 0.25,       // s of steps cut short by the budgets made up at most on the next whole step
    muleUnload: 10,          // m from the lander for boarding to unload it
    muleStart: 3,            // m along x from the lander's spawn point where a new mule starts
    muleBoxes: 12,           // block shapes in the drawn mule's bed at a full load
    mulePathCell: 0.5,       // m, the route planner's ground cells (mule path design, 2), centred between whole metres so a block's face never lies under one
    mulePathRange: 40,       // m round the mule the planner looks
    mulePathUphill: 2,       // m a route's cost grows per metre it climbs, so it takes the gentler way when that is not much longer
    mulePathClimbCost: 4,    // m a one-block climb up or down counts as in a route's cost
    mulePathMoved: 2,        // m you move from the goal it planned for before it plans again
    mulePathBlocked: 2,      // s blocked on its route before it plans again
    mulePathEvery: 5,        // s between plans at most while it follows
    mulePathNear: 3,         // m from it or its route within which a dug or placed block has it plan again (a climb goes on: muleClimbMargin)
    mulePathReach: 0.5,      // m from a waypoint that counts as there
    mulePathAlign: 0.1,      // m from a climb's start it drives to before it lines up
    mulePathExpand: 500,     // cells a plan looks at a step at most: the whole 40 m (20 081 cells) in 41 steps by this cap; reading every height afresh, mulePathMs cuts it to about 70 steps (measured 69 to 73, about 1.2 s at 60 fps)
    mulePathMs: 0.5,         // ms of a step the plan may use, on top of the driving's muleMsBudget (it makes no solidity calls)
    mulePathAvoid: 1.5,      // m across the ground just ahead that a plan leaves out once its tracks were blocked there on a route mulePathBlocked s (the map read it drivable); kept until the ground there changes, mulePathRefused at most
    mulePathRefused: 8,      // climbs refused on the spot that the planner leaves out until the ground changes
    mulePathEdge: 1,         // m a route's cost grows per cell it enters beside one the footprint cannot stand on, so it keeps off walls and rims where there is room
    mulePathAbove: 4,        // blocks over the natural ground the planner looks at in a dug or built column: higher is a wall
    mulePathBelow: 12,       // blocks under it: a deeper pit is a hole it never drives into
    muleClimbMax: 1.05,      // m it climbs or descends as a climb on its front arms (one block)
    muleClimbUp: 3, muleClimbDown: 2.5, // s a climb takes, up and down
    muleClimbPitch: 30,      // degrees the body tips at most on a climb
    muleClimbArms: 0.25,     // share of a climb by which the arms rest on the step (it drives to the edge meanwhile)
    muleClimbTip: 0.7,       // share by which the nose is fully up (or down)
    muleClimbAlongArms: 0.25, muleClimbAlongTip: 0.5, // share of the climb's way covered by those two points
    // m past the 1.4 m width on either side of a climb's ground (its corridor: the climb's way, and a half length past
    // each end for the footing it leaves and lands on): a change there stops the climb or its lining up, elsewhere not.
    // About twice the 0.14 m its ground samples reach past the footprint (the muleGrid rounding and push out), so a block
    // under any sample is in it, while one 2 m to the side of its path (1.5 m off at its near face) is not.
    muleClimbMargin: 0.3,
    muleClimbEase: 0.4,      // s a stopped climb's pitch and arms ease back to rest while it settles onto the ground
    muleTurnRate: 45,        // degrees a second it turns, on the spot or driving, empty (mule tracks design, 2): a half turn in 4 s
    muleTurnRateLoaded: 25,  // degrees a second at the cargo limit: a half turn in about 7 s
    muleTurnPivot: 45,       // degrees off its heading the way may be for it to turn while driving; farther, it stops and turns on the spot
    muleTurnFull: 30,        // degrees off at which, driving, it turns at the full rate (nearer, in proportion)
    muleCurveSlow: 0.5,      // share of its speed it gives up turning at the full rate while driving (a full-rate turn at half speed)
    muleAccel: 1, muleAccelLoaded: 2, // s from rest to full speed (and from full speed to rest), empty and at the limit
    muleReverse: 3,          // m at most to a point behind it that it must stop on exactly (a climb's start, an escape spot) that it reverses to rather than turning round; you behind it, it turns on the spot to face
    muleReverseHold: 0.5,    // m past muleReverse its point may move once it reverses before it stops reversing, so a point about 3 m off does not swap it each step
    muleReverseSpeed: 0.5,   // share of its speed it reverses at
    muleGauge: 1.06,         // m between the middles of its two tracks: turning at w rad/s runs them w × this apart
    muleBackUp: 1,           // m at most it backs straight up to make room when the turn toward its way is refused where it stands (or half, or a quarter of it, when that is all the room behind)
    muleBackUps: 3,          // back-ups at most between two moments of progress: past that the spot counts as blocked, so it waits, plans again and turns to the other side
    muleSteerHold: 1,        // m it keeps a side way the steering picked at a refusal before trying the direct way again
    muleArmLength: 0.85,     // m, each front flipper arm
    muleArmPivot: 0.19,      // m, the arms' pivot (the front road wheel's axle) over the ground
    muleArmFold: 14,         // degrees up from forward the folded arms point while driving
    muleArmPress: -15,       // degrees from the body the arms press to as the nose comes up (mirrored going down)
    // Mule jets (mule jets design): per tier m across at most, m the landing may be higher, m it may be lower.
    muleJets: {
      tiers: [{ across: 5, up: 3, down: 6 }, { across: 10, up: 5.5, down: 10 }, { across: 15, up: 8, down: 15 }],
      cooldown: 60,  // s after a take-off before the next jump
      grid: 1,       // m between the landing spots it looks at
      min: 2,        // m across a jump goes at least (nearer spots are not tried)
      keep: 2.5,     // m from the target (you) a landing spot keeps at least
      slack: 0.5,    // m a spot's map height may pass the tier's reach up or down and still be checked
      flat: 0.3,     // m the ground under a landing footprint may lie off the plane through it (bumps, steps)
      landSlope: 25, // degrees that plane may slope at most: hillsides well within what it drives on (muleSlope 45)
      over: 1,       // m over the higher end the path crosses
      step: 0.5,     // m between the clearance checks along the path
      time: 1, perM: 0.08, // s a jump takes: this, plus this per m of path
      spots: 80,     // landing spots tried at most in one look
      perStep: 12,   // landing checks a frame at most
      waitAuto: 10,  // s waiting where it cannot reach you before it jumps by itself (as muleStuck)
      latchClose: 2, // m nearer you than where that jump landed the mule must get to jump by itself again
      latchMove: 5,  // m you must move, or the mule must make progress, before it jumps by itself again after a jump by itself
      retry: 10,     // s after finding nowhere to land before it looks again by itself
      flameIn: 0.15, // s its flames take to grow at take-off
      margin: 0.3,   // m past the footprint's half diagonal a landing keeps off the base, tall decor and lifts
      lookMs: 2.5,   // ms of a step a look for a landing spot may use (looks are rare), instead of muleMsBudget
      lookCalls: 3000, // solidity calls a step of a look may make, instead of muleCallBudget
    },
    packLines: 6,            // backpack stacks listed on the HUD before "and n more"
    holdKg: 40000,
    // Setting things down (hold design, 2): m between the things of a pile; m ahead of you the pile is centred; m a
    // thing set down is lifted above the ground it is aimed at; m over a lying item's lowest point that it is aimed at;
    // m kept clear round a machine's, a hatch's or the builder's footprint, and from the lander's middle (its feet
    // stand 2 m out); m from the point a pile may spread to get round them.
    setDown: { gap: 0.6, ahead: 0.8, lift: 0.5, aimUp: 0.1, clear: 0.3, landerClear: 2.4, reach: 6 },
    // What is thrown out of an inventory (throwing away design): one heap of rock.
    heap: {
      density: 1500,          // kg/m³ of loose rock
      slope: 0.55,            // its height for each m from its middle to its foot
      radius: [0.35, 2.4],    // m from middle to foot, the least and the most drawn
      join: 2.6,              // m from a heap's middle within which what is thrown lands on it
      level: 2.5,             // m up or down past which a heap is another floor's
      firm: 0.75,             // share of its radius that cannot be walked through
      reach: 1.6,             // m from its foot within which it is at hand
      look: 4,                // m from its middle within which E opens it when it is looked at
      out: 3,                 // m past the ship's feet the chute throws
      ring: 2.5,              // m farther out when there is no room there
      turns: [0, 0.5, -0.5, 1, -1, 1.5, -1.5], // rad round the ship from straight away from the loading port, tried in turn
      ahead: 0.7,             // m from your feet to the foot of a new heap
      rocks: [4, 70],         // the fewest and the most rocks one is drawn with
      perRock: 260,           // kg for each rock past the fewest
      drawn: 420,             // rocks drawn of all heaps together
      falling: 24, fallSeconds: 0.55, apart: 0.05, // the most rocks seen flying to it, s each takes, s between them
    },
    packSeconds: 300,        // s of firing at tier 1 on a full pack
    packKWh: 0.5,
    swapSeconds: 2,
    chargeSeconds: 60,       // s to charge one empty pack aboard
    reserveKWh: 50,          // ship's power reserve when full
    solarKW: 2,              // reserve refill while landed
    batteryWarn: 0.2,
  },
  // Equipment: worn and carried items, the figure and the screens (equipment design).
  equip: {
    bare: { stepUp: 0.45, speed: 0.9 }, // no boots worn: m climbed without jumping; factor on walk and run
    start: { charges: 5, lockerPacks: 2, lockerCharges: 10 }, // charges on each crew member's belt; spare packs and charges in the locker
    bodyKg: 80,              // a crew member's body, kit aside
    bodyAim: 0.8,            // m from the line of sight within which F aims at a body
    figureTurn: 0.01,        // radians the screen's figures turn per pixel dragged
    iconPx: 128,             // side of an item picture
    figurePx: [310, 590],    // a figure's picture on the equipment screen
    lamp: { color: 0xfff2dd, intensity: 10, angle: 0.42, penumbra: 0.5, decay: 0.2 }, // the helmet lamp (tuned by eye: a wall at 1 m is not washed white, the far end of its reach still lit); its reach is the helmet's lampRange
    surveyEvery: 0.25,       // s between visor display updates
  },
  // The astronaut's poses (equipment design, 6).
  figure: {
    stride: 1.5,             // m walked per full leg cycle at walking speed (longer when running)
    runStride: 2.4,          // m per cycle at running speed
    legSwing: 0.5,           // radians of thigh swing walking
    runLegSwing: 0.9,        // radians running
    knee: 1.0,               // radians of knee bend at the back of a step, at a full swing
    armSwing: 0.45,          // radians of arm swing at a full leg swing
    breathe: 0.015,          // m the chest rises and falls standing
    breathePeriod: 3.2,      // s per breath
    jumpTuck: 0.5,           // radians the knees bend in a jump
    jetLegs: 0.2,            // radians the legs hang back under the jetpack
    flame: 0.35,             // m, length of a jet flame
    runLean: 0.12,           // radians the torso leans forward at a run
    fireArm: 1.3,            // radians the right arm is raised firing, so the held laser points level (plus the view's pitch)
    holdUpper: 0.45,         // radians the upper arm comes forward holding an item
    holdFore: 0.85,          // radians the forearm bends holding an item
    restArm: 0.14,           // radians an arm hangs out from the side
    restFore: 0.15,          // radians an empty forearm bends
    deadArms: 0.6,           // radians a body's arms lie out from its sides
    lieLift: 0.3,            // m a lying figure is raised so its back rests on the ground (tune by eye)
    fpSway: 0.012,           // m the first-person arms sway at a full stride
    fpBob: 0.008,            // m they bob
    fpElbow: [0.3, -0.42, -0.28],   // m in camera space (right, up, back): the right elbow; the left mirrors it
    fpHand: [0.24, -0.24, -0.55],   // m: the right hand
    fpDepth: 0.01,           // share of the depth range the first-person arms are drawn in, in front of everything, so they never pass into a wall
  },
  // The ship's cockpit: the view from the pilot's seat, its screens and the oxygen reserve.
  cockpit: {
    fade: 0.35,              // s of black when boarding or stepping out
    yaw: 110, pitchDown: 60, pitchUp: 40, // degrees the head turns from straight ahead
    focusEase: 0.25,         // s to ease toward a clicked screen
    screenHz: 4,             // screen redraws per second at most
    basePages: [10, 6],      // s a hatch screen shows the base, then the forecast, by turns
    screenPx: [512, 320],    // canvas size of a screen
    o2Refills: 20,           // ship's oxygen in suit-tank refills when full
    o2Warn: 0.25,            // share of the reserve that warns
    refusedFlash: 0.8,       // s a refused picture on the Base stores panel stays red
    seat: [0, 3.2, 0.15],    // m from the lander's pad point to the seated eye (x, up, z); the cabin faces −z, away from the hatch
  },
  // The base (base design): machines on legs round the lander, its air, water and power.
  base: {
    range: 150,              // m from the lander a machine may stand (and is on the network)
    reach: 12,               // m, the ghost stands where you aim, up to this far
    turnStep: 15,            // degrees the wheel turns the ghost
    legMin: 0.2,             // m, shortest leg
    legMax: 1.6,             // m, longest leg
    groundDepth: 6,          // m below the probe's top that ground under a leg is looked for
    probe: 1,                // m between the probes that check a machine's room is clear of ground
    probeFloor: 0.05,        // m over the floor the lowest layer of those probes runs
    probeFine: 0.5,          // m between the probes of that lowest layer
    landerClear: 5,          // m round the lander's pad point kept free of machines
    landerFoot: 2.4,         // m round the lander's pad point its footprint takes: the feet stand 2 m out on the diagonals and their pads reach 0.38 m past that; a hand-off spot keeps spotMargin past it
    unfold: 1,               // s a new machine takes to unfold
    cycle: 2,                // s a hatch crossing takes
    solar: { mast: 0.2, panelLow: 2, panelHigh: 3.2 }, // m: half width of the mast; the panel's lowest and highest points
    // Solar rows (solar rows design): a solar array aimed within `snap` m of a free slot past a row's end stands in it;
    // two panels turned alike, touching in line (within `tol`, m and radians) and at most `step` m up or down (more and a mast would show through its neighbour) are one
    // row. Its cables lie `cableLift` m over the ground; at most `maxCables` are drawn.
    solarRow: { snap: 3, step: 0.7, tol: 0.001, cableLift: 0.03, maxCables: 256 },
    protect: { margin: 0.5, below: 2, above: 1 }, // m round a footprint, below the lowest leg's foot and above the roof: blocks there are kept whole
    timeScale: 48,           // machines run this many times their real rate (a 10-minute tank stands for an 8-hour suit)
    breathKgPerDay: 0.84,    // kg of oxygen a person breathes in a real day
    o2PerWaterKg: 0.889,     // kg of oxygen from 1 kg of water split
    splitKWhPerKg: 5.5,      // kWh to split 1 kg of water
    meltKWhPerKg: 0.25,      // kWh to extract 1 kg of water from ice
    waterMaxKg: 2000,
    oxygenMaxKg: 200,
    tick: 1,                 // s between network steps
    screenPx: [512, 320],    // canvas size of a hatch's status screen
    ghostOpacity: 0.4,
    ghostOk: 0x5dff8f,       // the ghost when it can be built
    ghostBad: 0xff5a4a,      // and when it cannot
    aimGlow: 0x3ff4ff,       // the outline round the built piece aimed at in build mode (edit and big lift, 1)
    aimMove: 0.02,           // m the eye moves before the aimed piece is looked for again
    aimTurn: 0.25,           // degrees the view turns before the aimed piece is looked for again
    recheck: 0.1,            // s between placement checks while the ghost keeps still
    builder: { size: [2, 1.6, 1.4], reach: 3, fromLander: 6, search: 2, maxSlope: 20, landerReach: 30, queueMax: 99, queueShown: 20 }, // m (w, h, d), m, m, m, degrees, m, jobs, queued jobs pictured on its screen
    hatch: { size: [1, 2, 1], reach: 2, out: 1.5, screenSize: [0.5, 0.32], fitProbes: [0.2, 0.9, 1.6] }, // m: the hatch, E reach from a face, where you stand after crossing, its face screen, heights over the feet checked clear there
    room: { maxCells: 1500, leakSteps: 24, sky: 40, searchMax: 40000, o2PerM3: 0.3, fillM3PerS: 4, near: 24, leakShow: 20, refillReach: 2 },
    leak: { color: 0xff3b30, low: 0.25, high: 0.9, hz: 1.5, bar: 0.05 }, // the marker: opacity range, pulses a second, bar thickness m
    // Machine arms (logistics design, 2): a jointed arm on a post beside the builder unit and each water extractor.
    arm: {
      reach: 5,              // m from its post, along the ground, that it takes drops from
      reachSeconds: 1,       // s from where it is to over a drop
      gripSeconds: 0.3,      // s to grip it
      swingSeconds: 1.2,     // s to lift it, swing round and lower it into the hopper: 2.5 s a drop in all
      foldSeconds: 1,        // s to fold back over its post with nothing to take, or going back empty
      linger: 1.5,           // s an arm that goes straight to the next thing waits where it let go before it folds (arm upgrades)
      nearReach: 0.5,        // least share of reachSeconds such an arm's reach takes, for a thing close by; the full time from `reach` m away
      scanEvery: 0.25,       // s between looks for a drop while it waits
      link: 2.8,             // m, the upper arm and the forearm each: 5.6 m from the shoulder at full stretch
      shoulder: 1.2,         // m from the post's foot up to the shoulder joint
      lift: 0.4,             // m the claw lifts over the higher end of a reach or swing before it swings across (at least to clear its machine)
      rise: 0.2,             // share of a reach, swing or fold spent lifting straight up, and as much lowering straight down at its end; between, it swings across
      clearance: 0.15,       // m a drop in the claw passes over its machine's top while it swings across
      over: 0.35,            // m over a drop's middle the wrist stops, so the fingers close round it
      rest: [0, 0.6],        // m, the folded wrist: out from the post toward its machine (0: straight over the post, clear of every hull and the builder's panel), and over the shoulder
      below: 1.5,            // m under its post's foot a drop may lie and still be taken: not down a shaft or over a drop
      iceHopper: 4,          // ice-bearing items the extractor's hopper takes from its arms, besides the one melting
      post: { builder: [1.3, -0.4], extractor: [1.55, -0.95], storage: [1.15, -0.55], port: [0.9, -0.6], enricher: [1.25, -0.6] }, // m in the machine's frame (x, z): each post, in the protected margin, off its front
      postWidth: 0.3,        // m across each post: a collision piece from its foot up to the shoulder, which walkers, the mule and set-down things keep off
      into: { builder: [-0.45, 1.85, -0.2], extractor: [0, 2.65, 0], storage: [0, 2.75, 0], port: [0, 1.3, 0], enricher: [0, 2.75, 0] }, // m in the machine's frame (x, up from its floor, z): where the claw lets go, over the hopper
      solid: { upper: 0.12, fore: 0.1, claw: 0.2, clawDrop: 0.3, maxPush: 0.3, skin: 0.01 }, // m, solid things: the beams' radii as capsules (at least 0.1, so 0.2 thick), the claw's, how far under the wrist it reaches; the most a push moves you in a frame, and how far past touching it takes you
    },
    // Storage units (logistics design, 3).
    storage: {
      kg: 10000,          // most a unit holds, blocks and ore: about 4 to 6 rock blocks; bigger models later
      fullBelowKg: 1500,  // room under which its light turns amber: no room for a light block
      closeReach: 4,      // m past which its screen closes
      spotStep: 0.5,      // m between the points tried for a hand-off spot
      spotSide: 1,        // m either side of the line between the posts that points are tried
      spotMargin: 0.5,    // m a hand-off spot keeps from every machine, hatch, post, the builder and the lander's footprint, and inside both reaches
    },
  },
  // Storage yards (storage yard design).
  yard: {
    tray: 9,            // blocks and lumps the tray and the claw take: one layer of a tower
    waitLayer: 5,       // s with nothing new on the tray before the arm takes a layer that is not full
    rise: 4,            // m/s the claw goes up and down, and in and out
    slew: 1.1,          // rad/s the arm turns
    grip: 0.4,          // s the claw takes to grip or let go
    clear: 2.2,         // m the claw's load passes over the tallest tower: over your head if you stand on it
    rest: 2.6,          // m over the pad the claw waits at, over the tray
    shoulder: 3,        // m the arm's shoulder rides over the claw, up and down the mast
    link: 4.2,          // m, each of the arm's two beams
    mastLeast: 6.5,     // m, the mast's height with no towers
    mastGrows: 1,       // m/s the mast grows and shrinks
    binKg: 100000,      // most ore a yard's steel bin holds
    jam: 4,             // s a block waits to leave before the screen says the belt out is full
    defer: 15,          // s a store leaves the builder's blocks to one that comes before it, before it sends them itself (material network)
    scanEvery: 0.25,    // s between looks at a tower's blocks, one tower at a time
    foldWind: 0.7,      // share of the world's strongest wind at which it starts nothing new
    crane: {            // the rail crane
      high: 12,         // m its towers may rise to
      top: 19,          // m over the pad kept clear for its bridge and trolley
      sections: 12,     // most rail sections laid to it: 64 m in all
      bridge: 6,        // m/s the bridge rolls
      trolley: 4,       // m/s the trolley runs along the bridge
      hoist: 4,         // m/s the claw goes up and down
      look: 3,          // m ahead of its legs the bridge waits for someone
      snap: 4,          // m from its far end within which an aimed rail section snaps to it
    },
  },
  // Conveyor belts (logistics design, 4).
  belts: {
    speed: 1,        // m/s things ride: one per metre, so 1 m apart
    height: 0.2,     // m, the belt's frame: a low step you, the mule and drops pass over
    ride: 0.1,       // m over a belt's top a body's feet may be and still be carried (solid things)
    putWait: 3,      // s an arm holding a block over an occupied start waits before putting it back
    maxFloor: 0.8,   // share of a cell partial ground may fill and still take a belt on top; fuller ground takes it one higher
    maxStep: 1.2,    // m, the most a link between two metres may rise or fall, floors counted
    upKit: 30,       // upright belt metres in the starter kit (mines stage 3)
    forkKit: 10,     // belt forks in the starter kit (material network)
    forkLook: 0.25,  // s between a fork's looks for a way on for the block waiting on it
    forkStuck: 30,   // s a block stands on the belt past a fork before the fork counts that way as stuck and looks for another
    upRise: 0.6,     // share of a column's top metre spent rising to its lip before tipping forward onto the belt in front
    fReach: 4,       // m from you to a belt metre within which F puts an aimed block or lump onto the belt, not the mule
    fWithin: 6,      // m from you the belt metre F puts it on may be, looking along the run from the nearest
    hopTime: 0.5,    // s a block F puts on a belt takes to hop over to it
    hopArc: 0.8,     // m the hop rises over the straight line between where it lay and the belt's top, at its middle
  },
  // The lift (mines design, 4): a 1 m cage up a shaft, laid with one click from its floor to one above the surface.
  lift: {
    speed: 2,          // m/s the cage moves
    maxHeight: 40,     // cells, the tallest run one lift may have
    cageHeight: 2.2,   // m, the cage's height over its floor
    callReach: 2.5,    // m from a call button (or the cage) that E works it
    floor: 0.08,       // m, the cage floor's thickness under its top (solid)
    deck: 0.02,        // m the drawn cage floor stands over the cage's height, so at the bottom stop it is not level with the ground (they flickered)
    post: 0.07,        // m, a cage corner post's width (solid), and the run's rails
    ride: 0.05,        // m, feet at most this far from the cage floor ride with it
    stopReach: 1.2,    // m, feet at most this far from a stop's floor can call the cage there
    rest: 0.02,        // m a drop or ground item may sink under the cage floor's top and still ride (never one under it)
    screenHeight: 1.55, // m over the top stop's floor of the lift's screen's middle, at eye height beside the call button (solid things)
    button: 1.1,      // m over a stop's floor its call button stands
    bigPower: 5,       // kW a big lift (2 x 2 cage, edit and big lift, 4) draws while moving: what one battery gives
    muleBoard: 2,      // m beyond gear.muleFollow from a big cage's middle within which a following mule boards with you
    muleBoardRise: 1,  // m above or below the cage floor a boarding mule may be
    muleOff: 0.3,      // m past half its length beyond the footprint's edge a mule is set down stepping off
    homeAfter: 20,     // s an idle, empty, powered cage waits before going back to the top stop, when it waits at the surface (equipment screens)
    // The power tower over the shaft's top (lift power tower): its wire point is a socket on one leg.
    tower: {
      height: 5,       // m the tower stands over the top stop's floor; its cells, y1 up, belong to the lift
      clear: 2.5,      // m over the top stop's floor of its ring of beams, over the cage and over your head
      socket: 4.5,     // m over the top stop's floor of the socket box on its leg at the footprint's +x/+z corner: the lift's wire point
      beam: 0.06,      // m, the rings' beams: the lower ring's solid band starts this far under `clear`
      legOut: 0.1,     // m a leg is solid past the footprint (outward only, so the cage's inside is as before)
      head: 0.3,       // m the head frame stands over the top ring (solid)
      headDepth: 0.4,  // m across z of the solid head frame, centred
    },
  },
  // The pieces' status screens (equipment screens): the small screen on each machine, power piece and lift tower.
  screens: {
    hz: 2,     // world-screen redraws a second at most
    near: 12,  // m from the player within which world screens redraw (and past which an open full screen closes)
    reach: 3,  // m within which E opens a piece's full screen
  },
  // Light underground (mines design, 1 and 2): daylight fading with the way in from the open sky, and lamp light.
  light: {
    dayFall: 1 / 12,       // daylight lost per metre of the way in: none left 12 m in
    window: { x: 128, y: 64, z: 128, below: 48 }, // m of cells kept around you; `below` of the 64 are under your feet
    recentre: { side: 16, up: 8 }, // m from the window's middle before it moves that far that way
    lampColor: 0xffd9a0,   // the warm light lamps add (stage 2)
    lampReach: 6,          // m a lamp's light reaches through open cells, fading evenly to nothing
    normalOffset: 0.5,     // m out along a surface's normal where it reads its light, so walls read the cell in front
  },
  // Reactors (reactors design): the SMR and the big reactor burn fuel canisters; their radiators shed the heat.
  reactor: {
    fuelKWhPerKg: 2400, // kWh 1 kg of fuel gives: a day of the SMR at 100 kW at the machines' rate (30 minutes of play)
    tank: { smr: 30, bigreactor: 100 }, // kg of fuel each holds
    startFuel: 5,       // fuel canisters in the lander's locker at the start of a new run
    coldC: 20,          // °C a shut-down core cools toward
    workC: 320,         // °C a running core heads for while its radiators shed all it gives
    scramC: 450,        // °C at which a running core shuts itself down (SCRAM)
    restartC: 300,      // °C at or under which Start works again
    ease: 0.05,         // share of the way to its heat the core moves each second (most of the way in about 20 s)
    covered: 0.25,      // share of its heat a radiator point with no open sky still sheds
    sky: 30,            // m looked up over each radiator point for anything solid
    skyEvery: 2,        // s between looks at the radiators
    keepFuel: 1,        // kg: a reactor holding this much fuel or more can't be taken back
  },
  // The enricher (reactors design): makes fuel from uranium ore.
  enricher: {
    fuelPerT: 2,        // kg of fuel from 1 t of uranium ore (a lump's mass carries its grade)
    kWhPerKg: 50,       // kWh to make 1 kg of fuel: at 5 kW, 0.1 kg an hour at the machines' rate
    trayKg: 50,         // kg of fuel the base's tray holds, waiting to be taken
    oreHopper: 4,       // uranium lumps its arm's hopper takes besides the one being worked
    arrivesAt: 10,      // kg of fuel made in all when the big reactor arrives in the kit
  },
  // Power lines and lamps (mines design, 2): poles, wires, batteries, lamps.
  power: {
    wireReach: 10,      // m, the longest wire between two nodes
    area: 5,            // m around a pole in which things are powered
    batteryKWh: 20,     // kWh one battery holds
    batteryKW: 5,       // kW one battery gives or takes at most
    lampKW: 0.1,        // kW one lamp draws
    liftKW: 3,          // kW one lift draws
    poleHeight: 1.9,    // m, a floor pole's wire point above its floor
    mastOut: 0.25,      // m, a source's access point out from its edge
    mastHeight: 1.8,    // m, a source's access point above its base
    poleLampLight: 1.6, // m, a pole lamp's light above its floor
    poleWidth: 0.12,    // m, a floor pole's post, solid to walk against
    // Drawing the wires: one line mesh with room for maxWires, each drawn in wireSegments straight pieces, hanging
    // down at its middle by wireSag of its length.
    maxWires: 256,
    wireSegments: 12,
    wireSag: 0.04,
    // Model sizes, m: the floor pole's crossbar, an insulator's radius and height, a bracket's wall plate (side and
    // thickness) and arm, a wall lamp's box (side, depth) and glass side, a pole lamp's post and head (side, height),
    // a source's mast (width) and socket side.
    model: {
      crossbar: 0.6, insulator: [0.045, 0.1], plate: [0.24, 0.04], arm: 0.05,
      lampBox: [0.32, 0.1], lampGlass: 0.24, lampPost: 0.08, lampHead: [0.3, 0.16],
      mast: 0.06, socket: 0.12, batteryBox: 0.95,
    },
    // Colours: poles and masts, insulators, the wire (unlit), lit and dark lamp glass, lamp housings, the battery's
    // body and its top light, and the copper of terminals and contacts.
    colours: {
      pole: 0x7d848c, insulator: 0xd8d2c0, wire: 0x7a4020, glassLit: 0xffefc0, glassDark: 0x34373d,
      housing: 0x4a5058, battery: 0x3b4654, batteryLight: 0x5dff8f, copper: 0xb87333,
    },
  },
  // The sky (day and night design, 1-5): star systems, the clock, night light.
  sky: {
    suns: [0.6, 0.9],          // draw below 0.6: one sun; below 0.9: two; else three (about the real share)
    day: [7200, 18000],        // s, real length of a day: 2 to 5 hours
    landHour: [7.5, 9.5],      // local hour at landing
    latitude: 0.7,             // rad, the landing latitude is within ± this
    sunRadius: [0.0035, 0.0065], // rad, a main sun's angular radius
    sunDec: 0.25,              // rad, the main sun's declination is within ± this
    sunDrift: [0.08, 12],      // rad and days: the sun's declination wanders by ± this over this many days
    companion: [0.15, 0.7],    // rad, a companion sun's hour-angle offset from the main sun
    parentRadius: [0.09, 0.26], // rad, a parent planet's angular radius (18 to 30 degrees across)
    moonRadius: [0.004, 0.035], // rad, a moon's angular radius
    moonPeriod: [0.5, 6],      // days between a moon's new phases
    moonTilt: 0.12,            // rad, a moon's path is tilted by up to this
    nodeDays: [10, 40],        // days for a moon's tilt to come round (eclipses only some days)
    nightK: 2,                 // night light per (lit share × albedo × angular radius²): 1 is what it is in truth, 2 for eyes used to the dark
    nightMax: 0.03,            // night light at most, share of full sunlight
    starlight: 0.0012,         // night light from the stars alone, share of full sunlight
    horizonFade: 0.08,         // sine of elevation over which a sun's light fades in at the horizon
    nightAir: 0.012,           // share of its day colour the sky keeps at night where there is air
    nightSky: 0x9aa4b8,        // night light's colour from above (starlight, planetshine, moonlight): a cool grey
    nightGround: 0x30343c,     // night light's colour from below: a dark grey
    eclipseDark: 0.9,          // share of the sky's night darkening a fully covered main sun brings on air worlds
    red: 0.75,                 // how far a sun at the horizon turns red through air, 0 to 1
    redBelow: 0.3,             // sine of elevation from which it starts to
    twilight: 0.25,            // share of the day's sky light left at sunset on air worlds, fading out as the sun sinks
  },
  // Weather on worlds with air (day and night design, 6 to 8).
  weather: {
    blend: 180,                // s one state takes to turn into the next (at most half of the shorter state)
    states: {
      // weight: how often; mins: how long, minutes; wind: share of the world's strongest gust; see: m you can see
      // (0: only the world's own haze); loss: share of the sun lost; murk: how much of the sky is hidden; dust and
      // rain: how thick the air is with them; settle: dust landing on panels (1: as in a full dust storm).
      clear: { weight: 5, mins: [15, 45], wind: 0.15, see: 0, loss: 0, murk: 0, dust: 0, rain: 0, settle: 0.04 },
      breezy: { weight: 4, mins: [10, 30], wind: 0.45, see: 0, loss: 0, murk: 0.05, dust: 0.12, rain: 0, settle: 0.1 },
      devils: { weight: 2.2, mins: [8, 20], wind: 0.4, see: 0, loss: 0, murk: 0.05, dust: 0.1, rain: 0, settle: 0.08 },
      duststorm: { weight: 0.8, mins: [20, 60], wind: 1, see: 40, loss: 0.7, murk: 1, dust: 1, rain: 0, settle: 1 },
      hazy: { weight: 5, mins: [15, 45], wind: 0.3, see: 0, loss: 0.2, murk: 0.1, dust: 0, rain: 0, settle: 0 },
      fog: { weight: 2, mins: [10, 25], wind: 0.12, see: 90, loss: 0.35, murk: 0.9, dust: 0, rain: 0, settle: 0 },
      rain: { weight: 2, mins: [10, 30], wind: 0.6, see: 180, loss: 0.5, murk: 0.7, dust: 0, rain: 0.5, settle: 0 },
      rainstorm: { weight: 0.8, mins: [8, 25], wind: 1, see: 60, loss: 0.6, murk: 1, dust: 0, rain: 1, settle: 0 },
    },
    seeAt: 1.73,               // fog density × seeing distance (5% of a thing's contrast is left there)
    colours: { dust: 0xb0703c, fog: 0x6b4a36, rain: 0x33241d }, // the sky's colour inside each, by day
    dustFull: 2400,            // s of full dust storm that covers a panel
    dustLoss: 0.6,             // share of its power a covered panel loses
    dustWipe: 0.05,            // dust share from which E wipes a row
    dustWarn: 0.3,             // dust share from which a row's screen shows it as a warning
    wipeReach: 3.5,            // m along your look to a panel to wipe its row
    muleHead: 0.35,            // share of its speed a head wind at muleHold takes from the mule
    muleHold: [2.1, 1.7],      // m/s² of gust at which the mule stops and waits, and at which it goes on
    muleTip: 1.05,             // side slope (rise per m) + side gust ÷ gravity at which the mule tips over
    muleTipFor: 1.2,           // s it must stay past that
    muleRighted: 20,           // s after you right it that it holds, whatever blows
    rightReach: 3.2,           // m from you to a tipped mule to right it
    devils: {
      cell: 170,               // m, each square of this size may have one devil at a time
      every: 80,               // s, one devil's life
      chance: 0.45,            // of a square having one
      speed: 3.2,              // m/s along the wind
      wander: 14,              // m it swings to each side
      radius: 5,               // m, it cleans panels and pushes you within this
      push: 7,                 // m/s² of swirl at most, before onFoot.windShare
      clean: 0.5,              // share of a panel's dust it blows off in a second
      range: 260,              // m from the camera they are drawn within
      max: 4,                  // drawn at most
    },
    view: {
      dust: 2600, dustBox: [44, 22, 44],  // specks at most, and the box round the camera they fill, m
      rain: 2400, rainBox: [30, 18, 30],  // drops at most, and theirs
      devil: 900, devilHeight: 26,        // specks in one dust devil, and its height, m
      sand: 0xe6bd8c,                     // their colour by day: paler than the sky, so they show against it
      speed: 6.5,                         // m/s things blow by, for each m/s² of wind
      fall: 11,                           // m/s the rain falls
      streak: 0.045,                      // s of its fall one drop is drawn as
      settle: 0.4,                        // m/s the dust sinks
      shelter: 0.6,                       // s it takes to fade under a roof
    },
    forecast: {
      soon: 600,               // s ahead the HUD chip warns
      page: 14400,             // s ahead the forecast screen shows
      timing: 0.25,            // a change's time is off by up to this share of how far ahead it is
      strength: 0.125,         // share of bad-weather forecasts that call the wrong strength
      wild: 0.02,              // share of states called very wrong: a storm that never comes, or comes unforecast
    },
  },
  // Space weather, geysers and burying (day and night design, 9).
  space: {
    // One spell at most in each stretch of `every` s, with this chance; mins: how long, minutes; ramp: s it takes to
    // rise and to fall.
    solar: { every: 7200, chance: 0.5, mins: [6, 14], ramp: 60, power: 0.15 }, // power: share more the panels give
    meteors: {
      every: 9000, chance: 0.45, mins: [5, 12], ramp: 45,
      streak: 1.6,             // s between shooting stars at the height of a shower
      strike: 75,              // s between impacts near you at its height
      range: [80, 240],        // m from you an impact lands
      clear: 60,               // m kept clear of you, the lander, the mule, bodies and every base piece
      size: [2, 4],            // m across, the crater
      falls: 1.2,              // s one is seen coming down
    },
    dose: {
      full: 240,               // s in the open at a storm's height that reach the limit
      fade: 7200,              // s out of it that clear a full dose
      most: 1.15,              // the dose stops here
      sicken: 420,             // s in the open past the limit before death
    },
    geyser: {
      every: [240, 600],       // s between one vent's eruptions
      blow: 40, ramp: 4,       // s one lasts, and s it takes to rise and to fall
      range: 400,              // m from you they are drawn within
      drops: 2,                // loose water-ice pieces an eruption leaves near a vent you are near
      dropRange: 120,          // m from you a vent must be to leave any
      dropMost: 12,            // pieces lying about at most before it leaves no more
      frost: 14,               // m round the vent the frost falls
      high: 30,                // m the plume reaches
      melt: 420,               // s the frost takes to fade
    },
    // s of full dust storm that bury an item, the share of its height it sinks, and the dust's colour (the ground's).
    bury: { full: 900, sink: 0.5, colour: 0xdc9a62 },
  },
  // Surface decor (surface decor design). Densities are per hectare, sizes in m.
  decor: {
    gen: 4,                  // scatter version, saved with the changes: raise it with any change here that moves pieces (4: mountain decor)
    square: 20,              // m, side of a decor square: its pieces come from the seed and the square alone
    cell: 5,                 // m, side of a scatter cell: the ground is read once at its middle
    minSize: 0.3,            // m, the smallest piece; smaller is the ground's look
    split: 0.6,              // m, rocks this size and up are in the big pass, smaller in the small pass
    sizeExp: 2.6,            // the count of rocks of size d or more goes as d^−sizeExp (the old scatter's)
    cap: 0.6,                // pieces per m² at most, from minSize up; past it every rock is kept with the same chance
    padClear: 5,             // m past a landing area's radius with no decor
    // Multipliers on the rock density's parts (design, 3): open ground, crater rims, steep ground, talus, lava, chaos.
    more: {
      moon: { plain: 12, rim: 15, talus: 12, scree: 12, lava: 1, chaos: 1 },
      storm: { plain: 3, rim: 1, talus: 8, scree: 8, lava: 1, chaos: 1 },
      giant: { plain: 3, rim: 1, talus: 8, scree: 8, lava: 10, chaos: 1 },
      ice: { plain: 30, rim: 25, talus: 20, scree: 20, lava: 1, chaos: 30 },
      asteroid: { plain: 3, rim: 1, talus: 1, scree: 1, lava: 1, chaos: 1 },
    },
    // Boulders (design, 3): big rocks from 1 m to the world's largest, sitting on the ground rather than in it. Per
    // hectare on open ground, times `rough` on rims, steep ground, talus, lava and chaos fields at full strength; their
    // sizes follow d^−exp (flatter than the rocks'), and a share bury of 5 to 25% is under the ground.
    boulders: { moon: 50, storm: 14, giant: 14, ice: 50, asteroid: 60, rough: 3, exp: 1.8, bury: [0.05, 0.25] },
    // Other kinds per hectare (design, 2): meteorites (asteroid), geodes, impact glass on any ground of its worlds and
    // per unit of crater ejecta, ice boulders on icy ground, salt-stained ice on icy ground, wind pillars on their
    // slopes and elsewhere, basalt column clusters on bare and on covered basalt, gas vents; the share of ice squares
    // with a penitente field.
    rate: {
      meteorite: 1, meteoriteAsteroid: 3, geode: 0.6, glass: 3, glassRim: 60, iceBoulder: 15, iceBoulderMoon: 30,
      stainedIce: 2, stainedChaos: 40, pillarSlope: 6, pillar: 1.5, basalt: 3, basaltCovered: 1, vent: 0.3, spikes: 0.1,
    },
    step: 0.25,              // m tall: lower pieces are stepped over
    knee: 0.6,               // m tall: rolling kinds from step to this roll; taller decor refuses building
    crush: 1,                // m tall: the vehicle crushes decor this tall or less at once; a taller group stops it while it grinds
    shrink: [0.9, 0.95],     // a rock-look piece's solid dome against its drawn half width and its drawn top
    // The game's decor: m built round you and round the mule, ms of building a frame, squares kept, m per index cell.
    game: { player: 48, mule: 44, ms: 3, keep: 400, index: 4 },
    // Drawing rings by a chunk's nearest edge, m, and the smallest piece drawn in the middle and far rings, m.
    rings: { near: 48, mid: 150, midMin: 0.6, farMin: 1.5 },
    // Rolling (design, 4; mountain decor design, 1): m clear of the walker; a rolling ball's share of g sin θ down the
    // fall line (5/7); rolling resistance as a share of g cos θ (it holds on ground under about 23°); m/s it stops under
    // where the ground holds it, and m/s at most; m and s a roll lasts at most (a safety net); pieces rolling at once; m
    // per step; ground rise refused per step as a share of its radius; s ahead it asks for the square it will be in;
    // glance: a piece it meets under this many times its height it rolls round (turning up to 90°), a taller one only
    // when it turns no more than this many degrees (else it stops against it); the share of its speed it keeps at least
    // glancing off the lower kind (so it never sits balanced on one's uphill side); m over the planet's height its rim
    // looks for walls at least (the loaded ground stands up to about 0.25 m over it where a steep slope bends: not a wall).
    roll: { skin: 0.05, downhill: 0.714, resist: 0.3, stop: 0.05, top: 8, far: 1500, time: 240, max: 24, mesh: 8, step: 0.05, rise: 0.3, ahead: 1, glance: [1.5, 60, 0.5], lip: 0.3 },
    reach: 7,                // m, the laser and the visor read decor this far
    search: 2.5,             // m beyond a wreck's half length (1.2 m) within which E searches it, so 3.7 m from its middle
    metalNear: 400,          // m from a metal deposit meteorites are 4 times as common
    hintRange: 600,          // m a meteorite's hint looks for metal
    smallOre: 0.02,          // t, ore lumps lighter than this are not made
    maxBlocks: 8,            // blocks a broken piece gives at most
    // The vent tap (design, 8): kg of water an hour at the machines' rate, m it snaps to a vent from; the plumes: m
    // they animate within, at most at once, s between puffs, and m the camera goes before the vents are looked up again;
    // s on the planet a broken vent takes to crust over and puff again (procedural decor design, 6: a day at the machines' rate).
    vent: { kgPerH: 8, snap: 4, puffRange: 300, puffMax: 16, puff: [3, 8], recheck: 10, regrow: 1800, retry: 3, clear: 4 },
    wreck: { near: [150, 400], extra: 2 }, // m from each landing area its wreck lies; wrecks anywhere else
    // Procedural shapes (procedural decor design, 2 and 4): m across a theme's area, m its borders wander, and the sizes
    // (m) from which a body is split once and twice.
    look: { area: 60, wobble: 8, detail: [1, 3] },
    // Mountain decor (mountain decor design, 2 and 3): degrees from which ground is steep and at which scree is
    // thickest; scree's multiplier at steep and its rise to steepest; m the slope is probed round a cell's middle, m a
    // crest stands over the probes' mean, m uphill a steep or talus cell looks for the mountain it belongs to; crags
    // per hectare on steep mountain ground (times craggy on ridges, blades and spires), fallen blocks per hectare on a
    // layered mountain's talus; the smallest perched boulder, m; the buried share of perched boulders and talus blocks.
    mountain: {
      steep: 25, steepest: 50, thick: [0.75, 0.5], probe: 6, crest: 0.8, foot: 15, crag: 10, craggy: 1.5, fallen: 6,
      perch: 1.5, perchBury: [0, 0.05], talusBury: [0.05, 0.15], cliffFoot: 15,
    },
  },
  // The hand laser's beam while it fires at a block: a rippling tube pinned at the muzzle and at the hit point.
  laserBeam: {
    segments: 48,                // points along the beam, less one
    sides: 6,                    // sides of the core and halo tubes
    amplitude: 0.09,             // m, sideways ripple at the beam's middle
    upShare: 0.6,                // the up ripple's share of that amplitude
    sideWaves: 14,               // radians of the sideways wave along the whole beam
    upWaves: 11,                 // radians of the up wave along the whole beam
    sideSpeed: 9,                // rad/s the sideways wave travels at
    upSpeed: 7,                  // rad/s the up wave travels at
    coreRadius: 0.009,           // m
    haloRadius: 0.035,           // m
    coreColor: 0xfff4e0,
    haloColor: 0xff6a2a,
    haloOpacity: 0.35,
    spotRadius: 0.09,            // m, the glowing sphere at the hit point
    spotColor: 0xffe2b8,
    lightColor: 0xff9a5a,
    light: 2.5,                  // candela of the hit point's light, plus up to `flicker` more each frame (tune by eye)
    flicker: 1.5,                // candela
    lightRange: 3,               // m
    lightBack: 0.15,             // m the light sits off the hit point, toward the muzzle
    sparks: 40,                  // spark points alive at once
    sparkSize: 0.04,             // m
    sparkLife: [0.4, 0.9],       // s a spark flies, least and most
    sparkBack: 1.2,              // m/s, most speed a spark leaves the face with, back toward the muzzle
    sparkSpread: 1.6,            // m/s, most sideways speed either way
    sparkUp: 1.8,                // m/s, most upward speed
    sparkHeat: 0.3,              // share of a spark's colour that is hot orange rather than the cut material's colour
    muzzle: [0.26, -0.21, -0.77], // m in camera space (right, up, back): the muzzle when the owner sets none
  },
  // Money (ships and money design): what the station pays, in cr a tonne of ore, and how selling moves it.
  market: {
    begin: 1000,              // cr a new journey begins with (survey design)
    daySeconds: 300,          // s of play in a trading day
    monthDays: 21,            // trading days between two real monthly prices
    swing: [0.5, 2],          // least and most a real price moves an ore's worth
    dayWobble: 0.02,          // most the days between two months stray from the line between them, as a share
    depth: [900, 400, 100],   // t of a common, uncommon and rare ore that take its price down to 1/e
    recover: 7200,            // s of play in which a price wins back all but 1/e of what selling took
  },
  // The flight office (flight office design): cr, t and shares. Each craft's rent is in ships.ts, set from measured
  // earnings per trip (tests/game/officeBalance.test.ts).
  office: {
    fuel: 0.45,              // cr a tonne of her fuel at the station: a trip's 369 t are 166 cr, about 15% of what it brings
    tank: 19,                // cr a lander tank (T.fuelMaker.tankKg of fuel): a trip's 1.8 are 34 cr, about 3% of what it brings
    keepTanks: 3,            // lander tanks a flight tops you up to, unless you ask for fewer
    startTanks: 3,           // lander tanks aboard a new journey, and an older one when it first reads
    legMend: 0.05,           // share of a rented craft's price a bent leg costs
    tradeIn: 0.5,            // share of its price your mothership counts for when you buy another, never more than was paid into her
    packOff: 0.1,            // a package rents for this share under its parts
    leastFuel: 280,          // t of her fuel the cheapest flight is reckoned to need: a round trip to the nearest world (balance: shortest 282 t)
    // What a trip of play is, for the balance test: three loads of 12 min with 0.6 lander tanks each, the ore in this
    // mix of tiers, 4 min at the station; the start must leave this share of what a basic trip brings.
    play: { loads: 3, loadMinutes: 12, tanksPerLoad: 0.6, mix: [0.7, 0.25, 0.05], stationMinutes: 4, keep: 0.5 },
  },
  // The council's laws (council design): s a proposal hangs, turns a law lasts, laws beside the tax at most, stars for a vote and for proposals.
  laws: {
    turn: 3600, lasts: [4, 9], most: 4, resident: 2, citizen: 4,
    taxes: [10, 15, 20, 25, 30], cap: 0.7, support: 1.3, // %; shares of the day's price
    limit: [60, 20, 4], licence: [2000, 2000, 6000],     // t and cr by tier
    away: 0.6, watch: 0.25, fine: 0.5, leastFine: 200,   // what the bar pays, how often the watch sees it, and the fine, as shares of the worth
    dutyFine: 1500, logRead: 0.5,
  },
  // What there is to do in the station's rooms (station rooms design). cr and s of play; a day is a trading day.
  stationLife: {
    rent: 0.02,               // cr a day for each t in the storehouse: a night in bed is 96 days, and a common ore is worth 4 to 5 cr/t
    basket: 40, foodLoad: 1.1, foodAir: 0.85, // cr; times what one carries, and the air they use, on the trip after
    turn: 5400, wants: [8, 4, 1], pays: 1.35, trip: 60, // how long the machine deck wants one thing; t by tier; its price against the market's, and cr on top
    school: [8, 15], shows: [18, 23], // hours
    ticket: 10, showFor: 300,   // two of the station's hours
    bath: 15, bathFor: 150, bathMends: 0.25, // one of its hours; share of a hurt that it mends
    friend: 5,                // things talked about until somebody's home is open
  },
  // The station's day, its living walls and jumping there (station walls design).
  stationWalls: {
    daySeconds: 3600,         // s of the journey's clock a day of 24 hours takes
    dawn: 5.5, wake: 7,       // hours: the next world comes; your bed lets you go
    price: 60,                // cr in the pub to change the walls until the next dawn
    fade: { dawn: 25, paid: 5, first: 2 }, // s one world takes to grow over another
    dark: { street: 0.9, bay: 0.5, room: 0.4 }, // how much of the night the lamps let in
    jump: 4.75, fall: 9.8, head: 1.8, // m/s up, m/s² down: 1.15 m high; m over your feet that must be free
  },
  // Work that is not mining (special contracts design).
  special: {
    places: 4, most: 2,       // on the board; taken on at once
    twist: 0.25,              // share of it that is not what the paper said
    trust: [1, 2, 3, 4, 5],   // work done for a client that makes the first step of trust, the second...
    loses: 1,                 // parts of the next step that losing or giving up takes
    calls: 0.45, callAfter: [40, 150], callFor: 30, // share of flights a call reaches, s into them, and s it waits for an answer
  },
  // Work for others (contracts design).
  contracts: {
    needs: [0, 0, 0, 1, 2, 3, 4, 5], // stars the card in each place of the board asks for
    parts: [2, 4, 7, 11, 16], // contracts on time that make the first star, the second...: 40 for all five
    giveUp: 2,                // parts giving one up takes away
    turn: 180, change: 0.35,  // s of the journey's clock from one tick of the board to the next, and the chance a card changes at one
    busy: 10_800,             // s the same world has most of the work
    most: 3,                  // taken on at once
    time: 7200,               // s any work may take, and s more for each km of the way and each star
    perKm: 6, perStar: 1800,
    profit: { middle: 0.05, spread: 0.1, least: -0.25, most: 0.35 }, // the pay over what the work costs, drawn from a normal distribution
    trip: { fuel: 240, perKm: 0.2 }, // t of her fuel a trip takes, and for each km of the way (balance: 282 t to the nearest world)
    // Goods are asked for by the load: the mothership's whole hold as she was built (voyage.hold). How many of a common,
    // uncommon and rare ore and of made blocks, by stars; 0: not asked for.
    loads: [[1, 1, 1, 2, 2, 3], [0, 0, 1, 1, 2, 2], [0, 0, 0, 0, 1, 1]], made: [1, 1, 1, 2, 2, 3],
    perLoad: 14_400,          // s more for each load
    short: 0.01,              // share of a load that may be missing: the last lump does not always fit in a full hold
    wreck: [300, 600, 1200, 2500, 5000, 9000],    // kg in a wreck
    solar: [1, 3, 5, 8, 12, 16], battery: [1, 1, 2, 3, 4, 6],
    pad: [6, 8, 10, 12, 14, 16], lamps: [4, 4, 6, 8, 8, 12],
    thing: 0.17,              // share of cards that pay in a thing
    from: [90, 220],          // m from a landing zone a marked place lies
    field: 20, padRound: 25,  // m round the mark a solar field stands in; what powers a pad's lamps
    level: 0.25,              // m from its height a pad's ground may be
    minerNear: 3, minerAboard: 7, // m to speak to the miner; m from the shuttle at which they climb in
    minerGap: 2.5, minerRun: 7,   // m they keep behind you; m from you beyond which they run
  },
} as const;
