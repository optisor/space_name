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
} as const;
