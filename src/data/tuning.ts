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
  landing: { maxDown: 3.5, maxSide: 2.5, maxTilt: 14, maxSlope: 22 },
  lander: {
    minThrust: 5, thrustPerG: 2.4, fuelBurn: 5, fuelRefillLanded: 5,
    tiltRate: 1.3, maxTilt: 0.75, levelRate: 1.8, turnRate: 1.4, legHeight: 1.64,
  },
  arrival: { height: 46, distance: 60, speed: 4, sink: 1.5 },
  escape: { altitude: 150, minClimb: 3 },
  crashHoldLoss: 0.25,
  astronaut: {
    walk: 4.2, run: 7, jumpHeight: 1.1, minJump: 3.4,
    jetAccelPerG: 1.9, minJetAccel: 4, maxJetUp: 6, jetDrain: 28, jetRecharge: 30,
    headHeight: 1.3, stepDown: 0.5, turnRate: 2.2, boardDistance: 5, mouseSensitivity: 0.0028,
  },
  suit: { o2Seconds: 150 },
  dig: { interval: 0.11, radius: 1.3, reach: 7, maxDepth: 60 },
  scan: { radius: 60, pulseSeconds: 1.3, revealSeconds: 15, cooldown: 3 },
  inventory: { pack: 20, hold: 60 },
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
    edge: 1,                                          // m over which a cut shape's edge removes partially
    edgeNoise: 0.4,                                   // m, how far noise pushes a cut's edge in or out
    edgeNoiseScale: 0.7,                              // 1/m, frequency of that noise
    tiers: 5,                                         // hardness tiers a tool can have
    // The hand laser's bite and reach are dig.radius and dig.reach.
    charge: { minSize: 4, maxSize: 8, reach: 60, depth: 0.5 },          // m: sphere diameter 4 to 8; how far a charge can be placed; share of the radius pushed into the rock
    // m: 3 m across; m per second of boring in the viewer; deepest shaft; depth re-cut each step; how far it can be aimed;
    // depth bored between cuts; how far above the aimed point the shaft starts. retries: steps in a row the borer waits
    // for the underground to load before it stops (one step is `step` of travel, about 0.13 s).
    borer: { radius: 1.5, rate: 2, maxDepth: 500, recut: 1.5, reach: 60, step: 0.25, startAbove: 1, retries: 16 },
    vehicle: { radius: 2, step: 1, ahead: 3 },                          // m: 4 m tunnel; travel between cuts; how far ahead of the vehicle it cuts
  },
  blockDig: {
    reach: 7,                               // m, the hand tool targets the first block a ray from the camera hits within this
    breakTime: [0, 0.3, 0.8, 1.5, 2.5, 4.0], // s to break a block, by hardness 1 to 5 (index 0 unused)
    tierSpeedup: 0.7,                       // break time multiplier per tool tier above the block's hardness
    fracturedSpeedup: 0.7,                  // break time multiplier on fractured rock
    crackStages: 5,                         // stages of the crack overlay while a block breaks
    chargeFuse: 2,                          // s from placing a charge to its blast
    chargeMin: 2,                           // blocks, smallest charge sphere diameter
    chargeMax: 4,                           // blocks, largest charge sphere diameter
    chargeDropShare: 0.5,                   // share of a charge blast's drops that are lost
    borerSize: 3,                           // blocks, side of the borer's square column
    vehicleSize: 4,                         // blocks, width and height of the vehicle's tunnel
    vehicleAhead: 3,                        // slices ahead of the camera the vehicle looks for blocks to break
    dropLife: 300,                          // s a drop lies before it vanishes
    dropSize: 0.25,                         // m, side of a dropped block item
    dropPop: 1.5,                           // m/s, upward speed a drop pops out of its block with
    dropSpin: 0.8,                          // rad/s, how fast a resting drop turns
    pickupRadius: 2,                        // m, drops this close to the camera fly to it
    pickupTime: 0.2,                        // s a picked-up drop takes to reach the camera
    faceStep: 0.25,                         // m, longest step of a cut face's rim along the natural surface
    cameraRadius: 0.4,                      // m, a placed block may not overlap this sphere round the camera
  },
  carvedLook: {
    freshBright: 1.25,   // cut rock brightness over its true colour (tune by eye)
    freshMax: 0.8,       // linear brightest channel a fresh-cut colour may reach, so pale rock does not clip to white
    markStrength: 1,     // relief of the tool marks on cut rock (tune by eye)
    glintScale: 9,       // ore glint candidate points per metre: one speck may sit in each cell of this grid
    glintSize: 0.008,    // m: radius of an ore glint speck (about 1.5 cm across, 2 to 3 pixels at 5 m)
    glintDensity: 0.4,   // share of grid cells that hold a speck at the richest grade; it falls in proportion to grade
    freshDrop: 0.5,      // solidity units digging must lower a vertex by (interpolated between its corners) for fully fresh cut rock
    caveLamp: 3,         // intensity of the camera lamp in open space underground, where walls are close and opaque (tune by eye)
    caveLampDecay: 2,    // its fall-off with distance (tune by eye)
    caveAmbient: 0.25,   // sky-light intensity in open space underground (tune by eye)
  },
} as const;
