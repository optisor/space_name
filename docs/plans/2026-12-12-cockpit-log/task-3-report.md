# Task 3 report: the lander's cockpit

Status: done.

## Files
- `src/game/cockpitLayout.ts` (pure): `ScreenId`, `SCREEN_IDS`, `screenRects()` (each screen's centre, right/up/facing axes, size and YXZ turn in cabin space), `pickScreen()` (ray against the rectangles, nearest front-face hit), `focusPose()`, `clampLook()`, `lookDir()`, `toCabin()`/`fromCabin()`, `CABIN_HALF_WIDTH`, `FOCUS_DIST`.
- `src/game/cockpit.ts` (Three.js): `Cockpit` with the brief's API; re-exports `clampLook` and `ScreenId`.
- `tests/game/cockpit.test.ts`: 16 tests (look clamping and wrapping, layout, picking, focus, world/cabin transforms, and building, picking and disposing the class in node).

## Conventions for Task 4
- Cabin space: origin at the seated eye, −z straight ahead, as the camera at yaw 0. `place(at, yaw)` puts the eye at `at` and turns the cabin by `yaw` (camera yaw convention, YXZ). The outside lander's hatch faces +z, so the session picks the yaw it wants.
- `clampLook` takes and returns radians relative to straight ahead; yaw is wrapped to (−π, π] first.
- `focusPose(id)` returns the world eye and the absolute camera yaw and pitch (cabin yaw + screen yaw), 0.55 m in front of the screen.
- `pick` returns null while hidden.
- The lamp (PointLight, warm, 1.6 cd when shown, 0 when hidden) is added once in the constructor and removed only in `dispose()`. It is a separate scene object, not a child of the hidden group, so hiding the cabin does not change the scene's light count. Construct the Cockpit at session start, before the first frame, so its light is there when materials first compile.
- Materials are matte (metalness 0). Screens are MeshBasicMaterial with an sRGB CanvasTexture, `toneMapped: false`; the first line of a screen is drawn as the title with a rule under it, bar lines get a bar under the text, warn lines are amber. A canvas is redrawn only in `draw()`.
- In node (no `document`) the screens get a plain dark material and `draw()` does nothing.

## Checks
- `npm test`: 95 + 1 files, 796 + 1 tests pass.
- `npx tsc --noEmit`: clean. `npm run build`: builds.

## Concerns
- Not seen on a real GPU yet (not wired; Task 4 does that). Proportions (window sill at −0.32 m, dashboard screens 30° below the eye, wall screens at about 92° to each side) and the lamp's brightness should be checked by eye then.
- The front window is an open frame with no glass.
