# Throwing things away

Asked for on 2026-12-26: a way to throw out everything in the lander's hold that is not wanted.
Storyboard: `docs/storyboards/throw-away-mockup.html`, answered 1A, 2A, and for 3: no separate page and no marking, a right
click on the item throws it out, "the same for all other inventories".

| Topic | Rule |
|---|---|
| How | A right click on a picture in any inventory throws all of it out: the cargo screen outside, every tab of the equipment screen, the mothership's stores, the storehouse and the dock list |
| Blocks and ore on the ground | Onto a heap. From the ship: beside her, out of a chute on the side away from the loading port. From the backpack, the mule or a storage unit: ahead of your feet. A heap within 2.6 m is joined, not doubled |
| Tools, packs, charges | Lie on the ground as when set down; F picks them up. Worn kit is refused, as for setting down |
| The heap | As high and wide as its mass, up to 2.4 m from middle to foot; its rocks have its materials' colours. Any mass; it never goes by itself; it is saved with its planet. No arm or mule takes from it, so the port does not bring it back in. You cannot walk through it. It sinks with the ground dug under it |
| Taking back | Look at it and press E: the equipment screen opens on its tab; drag to the backpack or the mule. Aboard, a heap by the ship has its tab too and can be dragged into the hold |
| In flight | Refused |
| In orbit, at the station | It goes into space, for good; "Take it back" stands beside the words until something else is said. Equipment stays aboard. Shift-click now moves all of a stack (it was ten, and a right click all) |
| Not changed | The Base stores list, where a right click orders one less: it is a list of orders |

Code: `src/game/heap.ts` (size, places, rocks, saving), `session.ts` (`throwOut`, `throwSpot`, `stepHeaps`), `cargoDesk.ts`
(`toss`), `equipmentScreen.ts`, `mothership.ts` (`throwToSpace`), `planetScene.ts` (`setHeapRocks`). Numbers:
`TUNING.gear.heap`.
