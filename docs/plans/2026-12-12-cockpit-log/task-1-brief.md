### Task 1: Ship's oxygen (pure)

**Files:** create `src/game/shipAir.ts`, test `tests/game/shipAir.test.ts`; modify `src/data/tuning.ts`,
`src/game/save.ts` (optional `shipAir` field in v2, full when absent), `tests/game/save.test.ts`.

```ts
export class ShipAir {
  seconds: number;                       // breathing-seconds left; full = o2Refills × T.onFoot.o2Seconds
  static full(): ShipAir;
  share(): number;
  refill(tank: Oxygen): number;          // moves min(missing, seconds) into the tank; returns seconds moved; also ends suffocation when it fills anything
  breathe(dt: number): boolean;          // aboard: draws dt; false when empty (the caller then drains the suit instead)
  warned(): boolean;                     // true once when crossing o2Warn downward; resets when above again
  toJSON(): unknown; static fromJSON(j: unknown): ShipAir; // strict
}
```
Tests: full amount; refill takes only what is missing; partial refill when nearly empty; breathe draws and reports
empty; warning fires once; JSON round trip and corrupt input; a v2 record without the field decodes full.
Commit: `feat(game): the ship's oxygen reserve`.

