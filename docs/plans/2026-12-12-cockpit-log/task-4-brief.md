### Task 4: Boarding into the cockpit

**Files:** modify `src/game/session.ts`, `src/game/hud.ts`, `src/game/game.css`, `src/main.ts`, `src/data/keys.ts`
if needed; tests for any new pure helper.

- Board: fade to black over `fade`, then seat the camera at `cockpit.seatEye()` facing the lander's front; hide the
  lander model and the astronaut; show the cabin; the HUD hides the walking bars and shows "E: step out · click a
  screen". Step out: fade, show the lander again, place the player as now.
- Aboard: mouse look clamped by `clampLook`; click picks a screen and eases to its focus pose; Esc or a second click
  returns. Clicking the equipment screen also opens the existing equipment panel (Tab still does).
- Oxygen: boarding refills the suit from `ShipAir` (message "Suit refilled: N% (ship's oxygen M refills left)" or
  "Ship's oxygen is empty"); aboard, `shipAir.breathe(dt)`; when empty, the suit drains aboard too. Warn once at
  `o2Warn` ("Ship's oxygen 25%"). Saved in the record.
- Screens: build `ScreenState` from the session and redraw each screen at most `screenHz`, only when its lines
  changed.
- DEV hooks: `game.debugCockpit()` returns the five screens' lines; `game.debugShipAir(share)` sets the reserve.
Commit: `feat(game): boarding into the cockpit`.

