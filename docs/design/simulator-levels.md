# Twenty lander levels in the simulator

Asked for on 2026-12-28: "after all leasons passed, there will be levels (20 of them, up to expert)" for the lander. The
pictures and the questions are in [the storyboard](../storyboards/simulator-levels-mockup.html), the answers in
`answers/simulator-levels.json`. It adds to [the flight simulator](simulator.md); whatever is not said here is as there.

## What was chosen

| Question | Answer |
|---|---|
| When they open | After the lander's five lessons; the mothership's are not needed |
| The next level | All twenty are open at once |
| The list | Pictures in rows, a row for each rank |
| The result | One to three stars, and your best result is kept |
| The instructor | Helps less and less |
| The prize | A badge on your suit. No money, no cheaper rent |

## The levels

| | Level | World | Circle, across | What is hard |
|---|---|---|---|---|
| **Pilot** | 1 Soft touch | Calm moon | 20 m | |
| | 2 Two stops | Asteroid | 18 m, twice | Land, take off, land at the next light |
| | 3 Thin ice | Ice moon | 14 m | Cracks around it |
| | 4 First night | Calm moon | 18 m | Dark |
| | 5 First wind | Storm world | 16 m | Steady wind |
| **Skilled** | 6 Full hold | Calm moon | 16 m | 36 t aboard |
| | 7 On the summit | Asteroid | 12 m | On a peak |
| | 8 Last drops | Ice moon | 14 m | Fuel for one good try |
| | 9 Heavy world | Giant | 14 m | Strong gravity |
| | 10 Into the canyon | Storm world | 14 m | Between two walls |
| **Ace** | 11 Night wind | Storm world | 14 m | Dark, stronger wind |
| | 12 Broken dials | Ice moon | 12 m | No speed and tilt dials |
| | 13 The Hauler | Giant | 18 m | The big ship |
| | 14 Dust storm | Storm world | 14 m | Blind, wind |
| | 15 Coughing engine | Calm moon | 14 m | The engine cuts out for a moment, dark |
| **Expert** | 16 Pick up and go | Ice moon | 12 m | Land, take 36 t, climb home; little fuel, dark |
| | 17 One wall, one ledge | Giant | 10 m | A ledge by a cliff, wind |
| | 18 Storm in the canyon | Storm world | 11 m | Walls, dust, gusts |
| | 19 Everything fails | Giant | 12 m | Bad engine, dead dials, little fuel, a peak |
| | 20 Expert exam | Giant | 9 m | Full Hauler, night, gusts |

The Basic lander is flown, but for 13 and 20. How strong the wind is, how much fuel there is and where exactly the circle
lies are set by flying each level when it is built.

## Passing and stars

- Passed: down inside the circle on four good legs. In level 2 both landings, in level 16 the landing and the way home.
- A crash, a bent leg, a landing outside the circle, or no fuel left to finish: it is said what was wrong, and the level
  starts again after 3 s, from its beginning.
- **Stars:** one for passing, one for touching down slower than 1.8 m/s, one for the middle third of the circle.
  Where there are two landings, both must earn it.
- **Best result:** the landing with the most stars, and among equals the softest. Its stars, speed and distance from the
  middle stand on the level's card. A worse one never replaces it.
- After a pass: the stars, this result beside the best, and "Next level", "Again", "Back to the list".

## The list

- At the lander's seat, under the lessons: four rows of five pictures. Before the five lessons are passed the rows are
  grey and say how many lessons are left.
- Each card: the picture, name, task, what is hard, stars and best result. The rank's badge stands beside its row, grey
  until earned.

## The instructor

- Every level: the task before, and what went wrong after a crash.
- Levels 1 to 5: all warnings, as in the lessons. Levels 6 to 10: only falling too fast and tilting too far.
  Levels 11 to 20: silent while you fly.
- Advice off silences them here too. The task stays as one line at the top.

## The badge

- A rank's badge is earned with all five of its levels passed, with any number of stars. The ranks may be earned in any order.
- The highest one is worn on the chest of your suit: green, blue, orange, red, for Pilot, Skilled, Ace, Expert. Every member of your crew
  you play as wears it.
- Someone at the station says a word about it the first time they see a new one.

## How it is built

- `data/levels.ts`: the twenty as data: world, place, circle, lander, load, fuel, hour, wind and weather, faults, the task's line.
- `game/simulator.ts` flies a level as it flies a lesson; `SimHooks` gains the hour, the weather and wind, the dead dials and the
  engine's cuts. Outside the simulator none of them exist.
- `game/levelScore.ts`: passed or not, stars, and which result is better. Numbers only.
- Results and badges are kept in the journey's memory. Older journeys open with none.
- About 25 new spoken lines, recorded as the others were.

## How it is tested

- A test pilot passes each of the twenty with the game's own flight; doing nothing passes none.
- Stars and best result at their limits; a worse landing changes nothing.
- The rows open with the fifth lander lesson, and a badge comes with the fifth level of its rank.
- Flying a level leaves the journey's save alone but for its result and badge.
- In the browser: the list, one level of each rank, dead dials, dust, night, and the badge on the suit.

## In which order

1. The list, stars and best result, with levels 1 to 5.
2. Levels 6 to 10.
3. Levels 11 to 15: night with wind, dead dials, the Hauler, dust, the engine's cuts.
4. Levels 16 to 20.
5. The badge.

## As built (2026-12-29)

- Every circle was measured on the real ground of its world: its middle third can be landed in everywhere, so three stars
  can be had on all twenty. The circle and the ring round its middle are drawn on the ground.
- The levels begin 150 m up (170 m in level 7) and 60 m beside the circle.
- Fuel for the short ones: level 8 21% of the tank, 16 54%, 19 13%. The autopilot needs about 14%, 41% and 6%.
- The engine of levels 15 and 19 cuts out for 0.45 s every 4.5 s.
- Down again in the circle it has just taken off from (levels 2 and 16) counts for nothing.
- Juno, in the bar, has the word about a new badge.
