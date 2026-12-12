# Cockpit

Status: written 2026-12-12 while the user was away, on their request ("there should be a cockpit with all the
information that we want the player to have, like how full the hold is, how much oxygen is left on the ship"). The
decisions marked *ruling* were taken without them and are listed in the hand-over for review.

## 1. What happens when you board

- E at the lander: the view fades to black (0.35 s), then opens inside the cockpit, seated, looking out of the front
  window at the real planet. E again fades out and you step out beside the lander as before.
- Inside, the mouse looks around the cabin (yaw ±110°, pitch −60° to +40° from straight ahead); no walking.
  Clicking a screen focuses it (the camera eases toward it); Esc or a second click returns to the seat view.
- The lander's outside model is hidden while aboard (the cabin is drawn in its place), so the window shows the
  ground, the mule and the sky around the pad.

## 2. The cabin

A low-poly cabin built from simple shapes, about 2.4 m across: a curved front window with two pillars, a dashboard
under it holding three screens, one screen on each side wall, a seat, and an overhead panel strip with small lights.
Interior light: a warm cabin lamp, dim, so the screens read clearly. Everything is curved with the world like the
other objects so it lines up with the outside.

## 3. Screens

Each screen is a canvas drawn in Pixelify Sans, green-on-dark, refreshed four times a second when its numbers change.

| Screen | Place | Shows |
|---|---|---|
| Hold | dashboard left | total mass and % of 40 t as a bar; the stacks by mass, largest first (material or ore, count, tonnes); the mule's load and distance if near |
| Life support | dashboard centre | ship's oxygen reserve as a bar and in suit-tank refills left; suit tank %; crew aboard and left; cabin air status |
| Power | dashboard right | ship's power reserve (kWh, bar); solar input; packs charging with their %; laser pack % |
| Equipment | left wall | the 4 tool slots, spare packs and charges carried, the suit load it gives on this planet; clicking it opens the equipment panel (the existing one) |
| Planet | right wall | planet name and type, gravity, suit limit here, pad and its difficulty, distance and bearing to the mule and to each body, time on the surface |

## 4. Ship's oxygen (*ruling*)

The question asked for "how much oxygen is left on the ship", so the ship's oxygen becomes a finite reserve:

- The lander carries 20 suit-tank refills of oxygen (20 × 600 s of breathing).
- Boarding refills the suit from the reserve; a refill takes only what the tank lacks.
- While aboard, the crew breathes cabin air drawn from the reserve at the suit's rate.
- At 25% the cockpit and the HUD warn; when the reserve is empty, boarding no longer refills the suit and aboard you
  breathe from your suit tank (so you can still suffocate aboard).
- Nothing refills the reserve yet: base building (oxygen generator) adds that. A new run starts full.
- Saved in the player record (optional field, full when absent).

## 5. Code

| File | Job |
|---|---|
| `src/game/shipAir.ts` | Pure: the reserve, refills, cabin breathing, warning, JSON |
| `src/game/screens.ts` | Pure: the text and bar values each screen shows, from the game state |
| `src/game/cockpit.ts` | Three.js: the cabin, the screen canvases, focusing a screen, disposing |
| `src/game/session.ts` | Boarding fade, seat camera and look limits, screen updates, hiding the lander model |

Numbers in `src/data/tuning.ts` under `cockpit`.

## 6. Testing

- Unit: the reserve (refill only what is missing, cabin breathing, empty reserve, warning once, JSON); every screen's
  lines from a sample state (hold sorted by mass, percentages, mule near or far, empty reserve).
- Real GPU on all five worlds: board, look around, focus each screen, read the numbers against the game state,
  step out; oxygen reserve falls on refills; frames hold 60.
- Screenshots page on the Desktop.
