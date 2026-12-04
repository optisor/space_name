/** Every gameplay and generation number lives here, so balancing never means editing logic. */
export const TUNING = {
  planet: {
    size: 4000,          // m, square
    spacing: 2,          // m between height samples
    edgeMargin: 150,     // m, no landing area closer to the edge
    padSpacing: 400,     // m, minimum distance between landing areas
    padBlend: 14,        // m, blend from a flat pad into the terrain
    padOreClearance: 6,  // m beyond the pad radius kept free of ore
    plainEase: 100,      // m over which the terrain eases into the plain past the edge
    nearbyRadius: 150,   // m, ore counted as "near" a landing area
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
  ore: {
    unitTime: [0.4, 0.8, 1.5],
    rareShare: 0.03,
    uncommonShare: 0.15,
    depth: [[1.2, 3], [3, 6], [6, 11]],
    units: [[8, 12], [5, 8], [3, 5]],
    pebbles: [5, 3, 2],
  },
  scan: { radius: 60, pulseSeconds: 1.3, revealSeconds: 15, cooldown: 3 },
  inventory: { pack: 20, hold: 60 },
  terrain: { loadRadius: 120, unloadRadius: 160, updateDistance: 6, horizonSize: 1200, horizonStep: 8, horizonSnap: 24, horizonHole: 72 },
  dock: { duration: 7.5 },
  save: { intervalSeconds: 30 },
  ui: { toastCooldown: 2.5 },
} as const;
