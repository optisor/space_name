# Eleven ships, their dashboards and their licences: plan

**Goal:** build `docs/design/ship-looks.md`, parts 1 to 4, in one go; at the end show drawings for the two open questions (the Freighter's
dashboard, the mule).

**Spec:** `docs/design/ship-looks.md`. **Drawings to follow:** `docs/storyboards/ship-looks/{ships.src,future.src,flights}.js`.

## Rules for every task

- Work in the worktree, on branch `ship-looks`; never in the folder the open game is served from.
- Test first where there is something to compute; `npx tsc --noEmit` and the tests that touch the change before each commit. The full
  suite is counted per ten features.
- Pioneer (`basic`) and Mothership (`standard`) keep their ids, so saved games stay good, and fly digit for digit as today.
- No formula for light may give an impossible number: `pow(max(0., x), n)`.
- Real browser, real graphics card, for everything that is seen.

## Files

| File | What it is for |
|---|---|
| `src/data/ships.ts` | rows for `needle`, `bulldog`, `ox`, `clipper`; `habit` on every ship; new shapes |
| `src/ships/kit.ts` | plates, foil, glass, legs, bells; pieces merged by their paint |
| `src/ships/shuttles.ts` | the six hulls; `game/landerModel.ts` adds parts, legs, port, wreck |
| `src/ships/motherships.ts` | the five hulls, each with cargo, spin, flame, jets; her nose, berth reach and seat |
| `src/game/flight.ts`, `src/space/voyage.ts` | fly the habits |
| `src/game/shuttlePilot.ts`, `src/space/guide.ts` | autopilots that know them |
| `src/dash/kit.ts` | instruments: figures, tubes, orbs, land in light, slabs |
| `src/dash/decks.ts` | one layout for each ship |
| `src/dash/view.ts` | its scene, glow and drawing over the game's picture |
| `src/dash/cabin.ts` | the seven things in place of the green screens |
| `src/game/licences.ts`, `src/data/lessons.ts` | what is earned; a lesson and an exam for each ship |

## Tasks

### Part 1 and 2: the shuttles

- [ ] **1. Rows and shapes.** `ShipSpec.habit: Habit` = `{ line, up, down, keeps?, rights?, most?, sway? }`; `needle`, `bulldog`; `basic` renamed
  Pioneer. Tests: prices and rents by the rule, office balance, old saves load.
- [ ] **2. Models.** `kit.ts`, `shuttles.ts`, `buildLander(id, parts)` as before with `leg0..3` and `loadingPortRig`. Tests: every solid point
  is on or inside what is drawn within 0.25 m, feet at `footOut`, top at `height`, no draw count over 20 for a ship.
- [ ] **3. Habits.** `Flight.sub` flies them. Tests: recorded keys for `basic` give the same numbers as before the change; one test a habit.
- [ ] **4. Autopilot.** The present test of every ship on every world, for the new ships, empty and full.
- [ ] **5. Dashboards of the shuttles**, inside and outside, fed by `FlightView`; `flightHud.ts` goes.
- [ ] **6. The seven things** in place of the green screens.
- [ ] **7. Hangar, office, simulator** know six shuttles; habit line on the card.

### Part 3: the motherships

- [ ] **8. Rows and models** `ox`, `clipper`; each her own model; berth, nose, seat, jets by hull. Tests: docked, nothing of her runs into
  the port, for all five.
- [ ] **9. Habits** in `Voyage`; same-keys test for `standard`; one test a habit; the guide flies all five.
- [ ] **10. Dashboards of the motherships**; the lines of text in space go. The Freighter uses the Mothership's.

### Part 4: the licences

- [ ] **11. `licences.ts`** and the journey's memory: earned, asked for, given to old saves. Office, hangar and packages ask it.
- [ ] **12. Lesson and exam** for each ship; the test pilot passes each, doing nothing does not.
- [ ] **13. The simulator's screen**, the wall with eleven places, the new start with its line and arrow.
- [ ] **14. The spoken lines**, recorded as the others.

### To end

- [ ] **15.** Browser walk through everything, speed against main, drawings for the Freighter's dashboard and the mule.
