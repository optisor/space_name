/** Layer codes besides stack indices (0 and up) and the basement (−1). */
export const BRECCIA_LAYER = -2, INTRUSION_LAYER = -3, BUILT_LAYER = -4, RUBBLE_LAYER = -5;
export const CAVE = { none: 0, karst: 1, lavaTube: 2, faultOpening: 3, iceCave: 4 } as const;
/** What covers a cell: bedrock, regolith, a built band or talus, or the breccia lens under a crater floor. */
export const COVER = { rock: 0, regolith: 1, built: 2, rubble: 3 } as const;
/** CellInfo.deposit for ore inside a crystal spire. */
export const SPIRE_DEPOSIT = -2;
