# Station graphics

The user's answers (docs/storyboards/station-graphics.html, 2026-12-31): real by day and neon by night (D); every room its own style (A); new light, materials and furniture, and one great moving thing in every room (C); the 16 rooms, the street and the bay (B).

## What you see

- Every room has its own floor, walls, panelling, ceiling, lamps, furniture and pair of neon colours (`src/game/look/roomLooks.ts`).
- By day the lamps shine white or warm. As night falls they go low and the neon comes on (`nightAt`).
- Floors mirror the room, more or less blurred by what they are made of.
- What moves: scales in trade, a planet with ships round it in the simulator, a robot arm in the workshop, a ringed planet in the bar, a scanning arch in the clinic, a mobile in your room, lanterns in the homes, a sun that follows the hour in the gardens, a picker in the storehouse, planets in the school and the library, the reactor on the machine deck, the station in light in the council, a chandelier and stage beams in the theatre, water and steam in the baths, pulses of light along the street, and a crane in the bay.

## How it works

- A **place** is the bay, one of 12 stretches of the street, or a room: 29 in all. A worker makes them (`look/worker.ts`: `rooms.ts`, `street.ts`, `hall.ts` out of `pieces.ts` and `furniture.ts`), and draws the 14 surface pictures (`surfaces.ts`). The screen stays dark until the place you stand in is ready, 12 s at most.
- Each place is lit by its own lamps, 14 at most, inside its material's shader (`place.ts`). No light goes through walls, and all places share their shaders. Two lamps of a room throw shadows, drawn once.
- Each place takes a picture of itself from its middle (`Portraits`). That is its light from all sides and what it mirrors. It is taken three times at first, so that light goes round, and again as night comes or the living walls change; at most one is taken in a frame.
- `picture.ts` draws the frame: the mirror of a level floor at half size, the scene, darkness in corners from the depth, glow, and tone. Colours stay as light until the last step.
- On a slow computer things are left out step by step: corners, the mirror, then points. The game's low quality starts without the first two.

## Rules to keep

- **The number of lights in the station's scene must never change.** A light hidden with its thing gives every lit material another shader and stops the picture for up to a second. The flight office's lamp hangs in the scene itself for that reason.
- What stands still and has many parts goes through `still()` (`look/still.ts`), which makes one mesh for each paint. Things whose paint or parts change later (the arms, the mule with jets) must not.
- Boards in trade hang 5 cm from the wall: its panelling is flat, and it has no low neon line.
- `tests/game/look.test.ts` keeps every place inside its walls, under its number of triangles and within 14 lamps.

## Measured

GTX 1650 Ti laptop, 1920×1080, not held to the screen's rate, 2026-12-31: the bay 9–11 ms, the street 4–5 ms, rooms 6–8 ms a frame.
