# The cargo screen outside the capsule

Asked for on 2026-12-25: a screen on the outside of the capsule to work with the cargo without going inside.
Storyboard: `docs/storyboards/capsule-cargo-mockup.html`, answered 1B, 2B, 3BC, 4C.

| Topic | Rule |
|---|---|
| Where | On top of the loading port's box, leaning back, facing out. It is part of the port, so every ship has it and it is put away in flight |
| From afar | Past 6 m from the port: only the tonnes in the hold and a bar. Nearer: the pictures |
| E at the port | The view comes close and the mouse is free over the screen. E, Esc or a walking key steps back. Tab steps back and opens the equipment screen |
| Hold | A click takes one out, Shift-click all: to you as far as you can carry it, the rest to the mule if it is near |
| You, Mule | A click puts one in the hold, Shift-click all. "Mule → hold" and "You → hold" move everything but what is marked keep. Gear is not shown |
| Right click | Throws all of it out onto the heap (`throw-away.md`) |
| More than fits | The wheel scrolls a box |
| Send out by belt | Its own page. A click asks for one to go out, Shift-click for all of it; a click on what is going out keeps one here |
| The port's arm | Puts what was asked on a belt that starts within its reach and leads somewhere other than the hold: a store with room, the builder (blocks), or an open end. What has nowhere to go waits without holding up the rest. Bringing in and sending out take turns |
| The list to send | Saved with the base, never more than the hold has, dropped when the ship leaves |
| Order from the base | The cockpit's Base stores list, over the screen |

Code: `cargoScreen.ts` (layout and drawing), `cargoDesk.ts` (what a press does), `cargoScreenView.ts` (canvas, camera,
mouse), `holdSend.ts` (the list to send), `arms.ts` (`sendOut`), `landerModel.ts` (the screen's stand).
