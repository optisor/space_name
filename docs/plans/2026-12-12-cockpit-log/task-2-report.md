# Task 2 report

Status: done. Commit f3223c0 "feat(game): what the cockpit screens show".
Files: src/game/screens.ts, tests/game/screens.test.ts (9 tests; RED first as the module was missing).
Exports: ScreenLine, ScreenState (plain data), MAX_SCREEN_LINES (9), MAX_PACK_LINES (4), and the five screen functions.
Reuses formatMass and, from hud, formatDistance and loadText. Bearings are shown as eight-way words (ahead, right, behind left...).
tsc clean. Full npm test: 3 failures from the other task's unfinished work or timing, none in screens
(shipAir.test.ts x2, voxel/store.test.ts; carvable.test.ts timeout is flaky under load).
