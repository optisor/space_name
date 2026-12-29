# Mules you can buy

Three mules, each its own model. Answers of 2026-12-29 in `docs/storyboards/answers/mules.json`.

| | Machine | Expedition | Pearl |
|---|---|---|---|
| Price | none: every base has one | 5,000 cr | 9,000 cr |
| Carries | 10 t | 16 t | 25 t |
| Speed, empty to full | 4.5 to 2.25 m/s | 4.5 to 2.8 m/s | 7 to 4.5 m/s |
| Its own | | keeps its speed uphill, drives on in storms, harder to tip over | the most load, the fastest |

The starter carries the least and the dearest 25 t, as asked for. The numbers are in `src/data/mules.ts`.

## One purchase is one mule

- It is bought at the station, beside the mule whose jets are sold. It then rides in the ship.
- At a new place the best mule in the ship comes out. A base that has a mule keeps it.
- With the mule by the ship, its tab in the equipment screen shows the mules as pictures. A click changes them. The load and the jets go over; the one taken in rides in the ship and can go to another base.
- A mule cannot be changed for one that is too small for its load, while it jumps, climbs or rides a lift, or while it lies on its side.
- Taking off from a place where nothing was built takes a bought mule back into the ship, so none is ever lost with a place.
- Jets are still bought once for all mules.

## Saves

The journey holds how many of each ride in the ship (`mules`), and each base's mule its `kind`. Without them a save reads as before: machines, and none in the ship.
