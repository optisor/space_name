/** Layer codes besides stack indices (0 and up) and the basement (−1). */
export const BRECCIA_LAYER = -2, INTRUSION_LAYER = -3, BUILT_LAYER = -4, RUBBLE_LAYER = -5;
export const CAVE = { none: 0, karst: 1, lavaTube: 2, faultOpening: 3, iceCave: 4 } as const;
export const ORE_SOURCE = { none: 0, horizon: 1, placer: 2, faultVein: 3, intrusionVein: 4, skarn: 5, denseMetal: 6, impact: 7, methane: 8, spire: 9 } as const;
