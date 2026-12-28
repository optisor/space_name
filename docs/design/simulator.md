# The flight simulator

Asked for on 2026-12-27: "I want a flight simulator for both space flight and lander in the simulation room near the
hangar", with a virtual instructor that pops up and explains, "preferably with voice", and "Crashing in the simulator does
nothing". The pictures and the questions are in [the storyboard](../storyboards/simulator-mockup.html), the answers in
`answers/simulator.json`.

## What was chosen

| Question | Answer |
|---|---|
| The room | Two open seats, each before a big curved screen |
| Who teaches | The simulator itself: a figure of light, short and exact |
| How they pop up | A small window in the corner. "i can choose to train without the advice" |
| How a lesson goes | Free flight |
| Do they matter | A pilot's licence |

**Ruling:** free flight was picked alone, but a licence needs something to pass. So a lesson is a free flight with one goal.
The instructor says the goal and how to reach it as you start, then lets you fly, and speaks again only when something
goes wrong, when the next part of the goal begins, or when you get nowhere for 20 s. Nothing stops the ship to wait for you,
but for one thing: the first lesson at each seat begins with its keys (asked for on 2026-12-28). The ship stands still, a card
shows the keys in rows, and the instructor names each row and what it does. A key you press lights up on the card. Enter
skips it; without advice, and after a crash or "Start again", it is left out.
Beside the lessons there is flight with no goal at all.

## The room

- A new room, "Simulator", straight across the street from the hangar's door, 13 m wide and 10 m deep. The map that hangs
  there moves to the right of the door. The signs and the map show the room.
- Two seats on round plates, orange for the lander and blue for the mothership. Between them stands the instructor, a
  figure of light.
- E at a seat opens its list: the five lessons with a tick at each one passed, "Free flight", and the switch "Advice".
- Always open, and free. Time in the journey stands still while you sit there.

## Flying in it

- The real cockpit, keys, dials, ships and worlds: what you learn is true outside.
- **It looks like a simulator, not the real thing** (asked for on 2026-12-28): the picture is an old screen's, 400 lines high,
  faded, with scan lines, dark edges and a slow bar rolling down. The instruments' and the instructor's words stay sharp.
- **Nothing in it is real.** It does not touch the crew, ships, money, fuel, cargo, prices, contracts, memory or the clock of
  the journey, or anything on a world.
- **A crash:** the picture goes red for a moment, the instructor says what was wrong (too fast down, sideways, tilted, or
  the ground too steep), and after 3 s you are back at the start of that part of the lesson. Falling onto a world with the
  mothership is the same.
- "SIMULATOR" stands at the top of the picture all the time, so that it is never taken for the real thing.
- Esc: go on, start again, advice on or off, back to the room.

## The lessons

| | The lander | Passed when |
|---|---|---|
| 1 | Up and hold still | 10 s between 10 and 25 m over the moon |
| 2 | Move and stop | Within 10 m of a mark 150 m away, slower than 1 m/s |
| 3 | Land | Down on its feet from 200 m, no leg bent |
| 4 | Home to the mothership | Away from the moon with fuel left |
| 5 | Wind and heavy ground | Down on the storm world, then on a giant with a full hold; a bent leg is allowed |

| | The mothership | Passed when |
|---|---|---|
| 1 | Turn and push | The target ahead, and 200 m/s towards it |
| 2 | Pick a target | On a way that meets the moon |
| 3 | Turn round and brake | In orbit round the moon, from a start on the way to it |
| 4 | Dock at the station | Docked, from a start near it, with no tug |
| 5 | Save fuel | From the station to the moon on less than 120 t |

- Any lesson may be taken in any order, again and again.
- **Free flight:** the lander on any world, with any of the four landers and an empty or a full hold. The mothership from
  the station, anywhere.
- The autopilots are off in the lessons and there to use in free flight.
- **Ruling:** 120 t was set by flying the lesson with the autopilot: its saving way takes about 75 t and its fast way 149 t, so full speed
  does not pass.

## The instructor

- A small window at the top left: the face, which moves while it talks, the words, and the voice. It goes away 2 s after
  the voice ends.
- **Advice off** (at the seat, in the Esc menu, or I while flying): no window and no voice. The goal stays as one line at
  the top, and lessons passed so count the same. The choice is kept.
- The voice can be turned off by itself; the words stay.
- What is said is never late: a warning cuts off what is being said.
- **Never the same words twice in a row** (asked for on 2026-12-28): while something stays wrong it is said again after 8 s
  in other words, then after 16 s, 32 s and so on. Low fuel is said once. A hint after 20 s without progress fits what you are
  doing (past the light, short of it, still drifting); the next needs 40 s, and there is none if only the same one fits.
- The words are plain spoken English, in whole sentences.
- The voice is recorded ahead and lies with the game as sound files (Kokoro, Apache 2.0, the voice of the storyboard), about 110
  lines. A sound that does not load leaves the words. A script makes them again from the list of lines.

## The licence

- With all ten lessons passed: a pilot's licence on the wall of your room, and 300 cr, once.
- Nothing is locked without it. A new journey starts without it.

## How it is built

- **A session of its own.** The lander part is a second `GameSession`, with saves that lead nowhere and a journey made for
  the lesson. The mothership part is a second `Voyage`. The journey's own session is not told of any of it, except for
  one thing: "this lesson was passed".
- `data/lessons.ts`: the lessons as data: the start, the parts of the goal, what is said and when.
- `game/instructor.ts`: which line is due, from what the dials show. No drawing and no sound in it, so it can be tested.
- `game/instructorView.ts`: the window and the voice.
- `game/simulator.ts`: starts, starts again and ends a lesson, for both kinds of flying.
- The room is data in `data/station.ts` like the others, with the seats and their screens as new things in it.
- The passed lessons, the licence and the two switches are kept in the journey's memory. Older journeys open with none passed.

## How it is tested

- A crash, a landing, a flight away and a fall onto a world in the simulator leave the journey's save byte for byte the same.
- Every lesson is passed by a test pilot, and not passed by one that does nothing.
- Each warning comes when it should, and none comes in a good flight.
- Every line has its sound file, and no file is without a line.
- In the browser: both seats, a crash in each, advice off, and back to the room.

## In which order

1. The room and its seats, and the lander's free flight in a session of its own, with crashes that do nothing.
2. The mothership's free flight.
3. The instructor and the five lander lessons.
4. The five mothership lessons and the licence.
