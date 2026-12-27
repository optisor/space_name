# Flight simulator: plan

**Goal:** a room across from the hangar where the lander and the mothership are flown for practice, taught by a talking instructor, with nothing at stake.

**Architecture:** the simulator flies the real code on a journey of its own. The lander is a second `GameSession` whose saves lead nowhere; the mothership is the one `SpaceGame`, lent another host with another `Voyage`. What the instructor says is worked out by plain logic that knows only numbers, so tests fly every lesson without a picture.

**Spec:** `docs/design/simulator.md`

## Rules for all parts

- The real journey is untouched by anything in the simulator but its own facts in the memory (`sim.*`) and, once, the licence's 300 cr.
- Lesson limits come from the design: 10 s between 10 and 25 m; within 10 m of a mark 150 m away under 1 m/s; from 200 m with no leg bent; 200 m/s; less than 150 t.
- The same warning again after 6 s at the earliest; a reminder after 20 s without progress; back at the start 3 s after a crash.
- Work in the worktree, port 5192, own Vite cache; focused tests and `npx tsc --noEmit`. No attribution lines in commits.

## Files

| File | What it is for |
|---|---|
| `src/data/lessons.ts` | The ten lessons and every line the instructor says |
| `src/game/instructor.ts` | Which part of a lesson you are in, what is said when, passed or not |
| `src/game/instructorView.ts` | The window with the face, the words and the voice; the goal line; the word SIMULATOR; the red flash |
| `src/game/simulatorScreen.ts` | The list at a seat, and the card after a lesson |
| `src/game/simulator.ts` | Starts, restarts and ends a flight; owns the second session and voyage |
| `src/game/simulatorRoom.ts` | The two seats, their screens and the hologram |
| `public/sim/*.mp3`, `scripts/simVoice.mjs` | The recorded lines, and the list they are made from |
| changed | `session.ts`, `flying.ts`, `spaceGame.ts`, `pauseMenu.ts`, `station.ts`, `stationPlan.ts`, `bayPlan.ts`, `bay.ts`, `roomWall.ts`, `main.ts`, `style.css` |

## Part 1: the room, its seats, and the lander

- [ ] Test: the room's door, map and seats stand clear of each other and are reached on foot (`tests/game/simulator.test.ts`)
- [ ] `station.ts`: room `simulator` at s −1, far side, 13 × 10 m; the first map moves to the right of its door
- [ ] `Thing` `{ kind: 'seat'; ship: 'lander' | 'her' }`, its targets, plate and `ListKind` `'simLander' | 'simHer'`
- [ ] `GameSession.sim: SimHooks | null`: a crash, a landing and getting away are told to it and do nothing else; its keys are only those that fly
- [ ] `Flying.put(...)`: on the ground at a place, or in the air over it, at rest
- [ ] Free flight in the lander: world, ship, hold
- [ ] Test: a journey's saved bytes are the same after a crash, a landing and getting away in the simulator

## Part 2: the mothership

- [ ] `SpaceGame.lend(host | null)`, `SpaceHost.refuse?(action)`
- [ ] Free flight from the station; a fall puts her back at its start; an arrival goes on after a moment
- [ ] Test: the real voyage's record is the same afterwards

## Part 3: the instructor and the lander's lessons

- [ ] `Instructor` with `see(dt, seen)`, `event(...)`, `next()`: tests for every warning, the 6 s, the 20 s, and silence in a good flight
- [ ] The five lessons flown by a test pilot, and not passed by one who does nothing
- [ ] Lines recorded; test: every line has its sound and every sound its line
- [ ] Window, voice, goal line, advice on and off (seat, Esc, I)

## Part 4: the mothership's lessons and the licence

- [ ] The five lessons flown by the autopilot's hands, and not passed by one who does nothing
- [ ] All ten: the licence on your room's wall and 300 cr, once
- [ ] Browser: both seats, a crash in each, advice off, back to the room; README and design brought up to date
