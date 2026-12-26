# Task 1 report: ship's oxygen

Status: done. Commit: see git log ("feat(game): the ship's oxygen reserve").

- Added `cockpit` tuning block, `src/game/shipAir.ts` (ShipAir), `Oxygen.fill(seconds)` (partial fill, ends suffocation, re-arms warnings).
- `PlayerRecord.shipAir?` is optional in the type; decode always returns a ShipAir (full when absent), encode writes it when present. tests/voxel/store.test.ts record fixture gained shipAir so its round trip still matches.
- `breathe(dt)` returns false when the reserve could not cover the whole dt (it still drains to 0).
- Tests: vitest 94 files / 780 tests pass, perf stage passes, tsc clean. RED seen first.
