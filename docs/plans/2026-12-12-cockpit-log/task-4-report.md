# Task 4 report: boarding into the cockpit

Status: done. Commit a03cb24 "feat(game): boarding into the cockpit".

## Files
- `src/game/cockpitView.ts` (new, pure): `Fade` (out over `fade`, swap once at black, back in), `ease`, `blendPose`
  (yaw the short way round), `linesKey` and `ScreenCache` (redraw a screen only when its lines changed).
- `tests/game/cockpitView.test.ts` (new): 6 tests.
- `src/game/session.ts`: the cockpit, boarding fade, seated look, focus, ship's oxygen, screens, DEV hooks.
- `src/game/hud.ts`, `src/game/game.css`: a `.fade` black layer (`Hud.fade(v)`); `.aboard` class hides the walking
  bars, tool slots, tool text, arrows and aim; prompt aboard "E: step out · click a screen". The crosshair stays (it
  aims the screen click).
- `src/main.ts`: `session.onFade`; DEV hooks `debugCockpit`, `debugShipAir`, `debugLook`, `debugFocus`.
- `src/data/tuning.ts`: `cockpit.seat: [0, 3.2, 0.15]` (m from the pad point to the seated eye).
- `src/data/keys.ts`: `unfocus: ['Escape']`.
- `cockpit.ts` / `cockpitLayout.ts` untouched; no API change needed.

## Behaviour
- The Cockpit is built in `begin()` right after `scene.open` and the lander model (before the first frame), placed at
  pad + `seat` with yaw 0 (cabin straight ahead −z; the lander's hatch and the spawn point are on +z, so the window looks
  away from them). Disposed in `stop()` before `scene.close()`.
- E at the lander: firing stops, fade out (walking held still), at black: aboard, outside lander hidden, cabin shown,
  seated look reset to straight ahead, unload as before, suit refilled from `ShipAir` ("Suit refilled: N% (ship's
  oxygen M refills left)", N the tank's %, M = floor(reserve / tank)), or "Ship's oxygen is empty" (warn). Then fades in.
  E aboard: fade out, at black lander shown, cabin hidden, placed at the spawn point as before, saved.
  E is ignored during a fade; tools and F/R are blocked during a fade.
- A saved record with `aboard: true` opens seated with the cabin shown (no fade).
- Seated look: `clampLook` on mouse movement; held still while a screen is focused or a fade runs.
- Click aboard (pointer locked, or after a refused lock): picks along the camera ray (crosshair); a hit eases to
  `focusPose` over `focusEase` (smoothstep); a second click, Esc (`unfocus` key), or the pointer lock being released
  (Esc while locked) eases back. The equipment screen also opens the equipment panel (it keeps its focus while the
  panel frees the mouse; Esc closes both). Tab still opens the panel.
- Oxygen aboard: `shipAir.breathe(dt)`; while it covers the breath the suit does not drain, once empty the suit drains
  aboard (and suffocation and death work aboard; death takes the crew out of the cabin first). `warned()` is polled
  each frame: "Ship's oxygen 25%" once. Laboured breathing also plays aboard. Saved via `shipAir` in the record; a
  record without it loads full; a new run starts full.
- Screens: every 1/`screenHz` s aboard, `ScreenState` is built and each screen is redrawn only if `linesKey` changed
  (cache cleared per visit; first draw on boarding is immediate).
- ScreenState sources: hold = lander hold; mule `near` = within `gear.muleUnload` of the lander (what boarding would
  unload); bearings aboard are from the seat relative to the cabin's straight ahead (the HUD arrows are hidden
  aboard); packs = all but the loaded one, "carried" or "charging" (aboard); slots named Laser / Charges; planet name =
  planet id, type = type name; pad index 1-based with its difficulty label; time on surface = this visit's clock.

## Checks
- `npm test`: 96 files, 802 tests pass. `npx tsc --noEmit` clean. `npm run build` ok. Viewer untouched.
- No browser run here (left to the controller's real-GPU check).

## Browser checklist (dev build, real GPU, each world)
1. Walk to the lander, E: the view fades to black (~0.35 s) and opens in the seat looking out of the window, away
   from the hatch side; the mule and ground visible; no lander hull in view; no astronaut, no laser in hand.
2. Messages: "Boarded: unloaded N items", "Suit refilled: 100% (ship's oxygen 19 refills left)" (after using some air).
3. HUD aboard: no O₂/jet/load/battery bars, slots, arrows; prompt "E: step out · click a screen"; crosshair present;
   the Equipment (Tab) button shows.
4. Mouse: yaw stops at ±110°, pitch at −60° / +40°.
5. Click each of the five screens: eases (~0.25 s) to face it squarely; second click returns; Esc returns. Equipment
   screen also opens the panel; Esc closes the panel and returns.
6. `game.debugCockpit()` lines match the game state; screens' text matches; numbers update about 4×/s only when
   something changes (e.g. power reserve / packs charging).
7. `game.debugShipAir(0.3)` then wait: "Ship's oxygen 25%" once as it passes 25%; life screen goes amber.
   `game.debugShipAir(0)`: aboard the suit tank % falls on the life screen, the vignette comes, and breathing plays.
8. E aboard: fades, steps out at the hatch side as before, lander visible again.
9. Reload while aboard: opens seated with the cabin. Reload after a refill: the reserve is kept.
10. Frame time steady at 60 when boarding (no shader compile stall: cabin and lamp exist from the start).
11. Cabin lamp brightness (1.6) and proportions by eye; `seat` (0, 3.2, 0.15) relative to the pad may need a nudge.

## Concerns
- The cockpit's lamp is a PointLight in the scene from the start (intensity 0 outside): it adds a light to every lit
  material on all worlds; the compile stall is avoided but the per-pixel cost applies always. GPU check should confirm.
- Esc while locked depends on the pointerlockchange event (browsers don't pass that Esc to the page); handled.
- `seat` height and the cabin's size versus the outside lander are guesses (cabin floor ≈ 2.15 m, ceiling ≈ 3.9 m
  above the pad); the hull is hidden aboard so mismatch only matters for how high the window view feels.
- The suffocation message aboard reads "Suffocating: the ship's oxygen is empty" (not in the spec; the outside text
  "get to the lander" made no sense aboard).
- The next crew member after a death still gets a full suit tank (unchanged; not drawn from the reserve).
