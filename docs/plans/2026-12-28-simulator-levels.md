# Twenty lander levels: plan

**Goal:** twenty lander levels in the simulator, from Pilot to Expert, with stars, a best result and a badge on the suit.

**Architecture:** a level is data that has the shape of a lander lesson (one flight, one or two parts), so `Simulator` and `Instructor` fly it as they fly a lesson. What a level adds goes through the second session's `SimHooks` and `simPut`: hour, weather, wind, dead dials, an engine that cuts out, the circle on the ground. Scores are plain numbers in the journey's memory.

**Spec:** `docs/design/simulator-levels.md`

## Rules for all parts

- Work in the worktree, port 5192. Focused tests and `npx tsc --noEmit`. No attribution lines in commits.
- The real journey is untouched but for the facts `sim.v<n>*`. Outside the simulator nothing changes: every new hook is absent there.
- 1.8 m/s for the soft star, the middle third of the circle for the third star; the warnings by rank as in the design.

## Files

| File | What it is for |
|---|---|
| `src/data/levels.ts` | The twenty levels, the ranks |
| `src/game/levelScore.ts` | Stars, which result is better, results in and out of the memory, the badge worn |
| `src/game/simulator.ts`, `instructor.ts` | Fly a level: marks one after the other, load, faults, result |
| `src/game/session.ts`, `flying.ts`, `flightHud.ts`, `flightView.ts` | Hour, weather, wind, cuts, dead dials, the circle |
| `src/game/simulatorScreen.ts`, `main.ts`, `style.css` | The four rows, the result card |
| `src/game/figure.ts`, `equipment.ts`, talk data | The badge, and a word about it |
| `public/sim/*.mp3`, `public/sim/levels/*.jpg` | New lines and pictures |

## Parts

1. **Score and data.** Tests first: stars at their limits, better or not, badge after five of a rank. Then the levels as data.
2. **Flying a level.** Hooks, marks, circle, faults; a test pilot passes all twenty over the real heights, an idle one none.
3. **The list and the card.** Locked until the fifth lander lesson.
4. **Voice and pictures.** Record the new lines; take each level's picture.
5. **The badge** on the suit and a word at the station.
6. **In the real game:** every level flown by a pilot in the browser, pictures looked at, journey's save compared.
