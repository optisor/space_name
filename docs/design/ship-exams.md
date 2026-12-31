# Exams and drills that teach each ship

Asked for on 2026-12-31: the scenarios of the lessons and exams are almost the same for every ship; the exams are to be "an actual
learning experience". Pictures and questions: [the storyboard](../storyboards/ship-exams-mockup.html), answers in
`../storyboards/answers/ship-exams.json`. It replaces "The licences: to earn one" of [the ship design](ship-looks.md).

## What was chosen

| Question | Answer |
|---|---|
| Which exams change | All eleven. **Ruling:** no note was given, so today's exams are replaced by the drawn jobs |
| How you learn a ship | The exam is open from the start; the drills are there if you need them |
| During an exam | The job, and one surprise |
| When you pass | Up to three small mistakes. A crash or a fourth mistake: again |
| Afterwards | Your flight drawn, every mistake on it, each with a button to its drill |
| The same each time | No: another place, hour or wind every try |
| The ten school lessons | They are the drills of the Pioneer and the Mothership |

## The exams

| Ship | Job | What may surprise |
|---|---|---|
| Pioneer | Take off, land in the circle, climb home (moon) | The place is blocked, the dials die |
| Scout | Three gates, then land, against the clock (ice moon) | The dials die, a gust |
| Needle | Down between canyon walls, land, climb out (storm world) | A gust, the engine cuts out |
| Crew ship | Cross in wind, touch down softly (storm world) | The wind turns, the place is blocked |
| Bulldog | Land on a slope (giant) | The place is blocked, the dials die |
| Hauler | Land empty, load, deliver full (moon) | The place is blocked, a gust |
| Mothership | Station, moon, ice moon | Another target, lost fuel |
| Ox | Coming in too fast with a full hold; then dock at the station | Lost fuel |
| Clipper | To the asteroid against the clock | Another target, lost fuel |
| Freighter | A full hold to the station | Lost fuel |
| Carrier | Ice moon, then the calm moon | Another target, lost fuel |

- The surprise is told aloud and stands in the line at the top. Nothing else is said in an exam.
- **Mistakes** any pilot can make (braked too late, leaned too far, drifting near the ground, too hard, outside the circle; came in too fast,
  braked too late) and those of the ship: the Scout misses a gate, the Needle and Bulldog go up again on the way down, the Crew ship
  touches down too hard for passengers, the Hauler's load swings, the Ox turns round, the Clipper's engine shuts off, the Freighter
  pushes while its tail swings, the Carrier arrives sliding. Out of time is one too.
- A leg bent in an exam is a mistake and is straight again. Outside the circle: a mistake; take off and land inside it.
- The places were found on the real ground beforehand; every one is flown by a test.

## The rest

- A licence earned before stays. The ten lessons keep what was passed, the diploma and its 300 cr. **Ruling:** a ship's old lesson counts as
  its first drill; the old one of the first two ships as the school lessons it was made of.
- The seat shows the ships in a row. The one chosen shows its drills as pictures and its exam beside them.
- Every flight for one ship is on another world or in another place than its neighbours, and drills never end with the same landing.

## How it is built

- `data/examPlaces.ts`: places found by `scripts/examPlaces.ts`. `data/drills.ts`: the drills. `data/exams.ts`: jobs, rules, surprises; a try is
  made from a random number. `game/examRun.ts`: which step, which mistakes, the way flown; numbers only.
- `game/simulator.ts` flies them; `game/examCard.ts` draws the flight afterwards.

## How it is tested

- A test pilot passes every exam with each of its surprises, at every place; doing nothing passes none; four mistakes fail.
- A careful pupil passes each drill.
- In a real browser: the list, a gate, a surprise, the report.

## As built (2026-12-31)

- 27 drills (three for each of nine ships) and the ten school lessons; eleven exams, each with one or two possible surprises.
- The levels still open after the five drills of the Pioneer.
- The seat opens at the ship flown last, else at the first one without a licence.
- A mistake is flashed as it happens and counted in the line at the top. The report marks where a failed flight ended.
- The cockpit of a mothership shows its own instruments in an exam too (when to brake, whether it will be caught): they are part of the ship.
- Lines are spoken by the recorded instructor; words are in `data/lessons.ts`, sounds in `public/sim`.
