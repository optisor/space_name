# Leaving play, and a run per landing zone

Today, once you are playing there is no way back to the planet list: you have to reload the page. And once a planet
has a saved run, its screen offers only "Continue" at the pad you first chose; to land anywhere else you must lose your
whole crew first. This design adds a pause menu with a way back, makes every landing zone of a planet its own run, and
replaces the pad list with a map of the planet.

Storyboard: [docs/storyboards/back-and-landing-mockup.html](../storyboards/back-and-landing-mockup.html), answers in
[docs/storyboards/answers/back-and-landing.json](../storyboards/answers/back-and-landing.json):

- where the way back is: in a pause menu on Esc (A);
- leaving: just go, without asking (A);
- landing at another zone of a planet you already play: each zone is its own run (B);
- picking the zone: on a map of the planet (A).

## 1. The pause menu

- **Esc already frees the mouse.** When it does, during play, a small menu shows over the view:
  - **Resume** hides it and asks for the mouse again.
  - **Back to the planets** leaves (section 2).
  - Nothing is added to the screen during play.
- **What opens it.** The mouse being freed (the pointer lock lost) while you play, when:
  - no panel is open (equipment, stores, builder, lift, piece screen). Each panel frees the mouse itself when it
    opens, so its own freeing never shows the menu;
  - you were not focused on a screen in the cockpit or the base. There Esc already means "step back from the screen",
    and it keeps that meaning. A second click and Esc brings the menu;
  - the run is not over and the visit has finished loading.
  - Losing the mouse any other way (switching windows) also shows it. That is wanted: you come back to a paused game.
- **The world stands still while it is up.** The session is held as it is when the page loses focus: no time passes,
  oxygen is not used, tools stop, a piece being moved goes back, and the record is saved. Keys do nothing.
- **Closing it.** Resume, Esc, or a click on the dimmed view round the menu.
  - Esc is ignored for the first 300 ms after the menu opens. Some browsers deliver the Esc that freed the mouse to
    the page after the lock is lost; without the wait it would close the menu it just opened.
  - If the browser refuses the mouse right after Esc (Chrome does for about a second), dragging looks around until a
    click captures it, as today.
- The hint at the start of a visit says "Click the view to look around; Esc frees the mouse and pauses."

## 2. Leaving

- **No question.** "Back to the planets" saves once more and goes straight to the planet list.
- **How.** The panels close, then `session.stop()` runs. It already saves the record, tears the visit down (input,
  page listeners, scene, models, views) and waits for every write to land. Then the planet list shows.
- **The address loses `?planet=&pad=`** when you leave, so a reload shows the planet list and not the run you left.
- **Coming back in.** Opening the same zone, another zone or another planet goes through `session.start`, which calls
  `stop` first and resets the visit's state, as starting a new run after a lost crew does today. The pause menu is
  closed and its hold let go on every start and stop.

## 3. Each landing zone is its own run

A run is everything the game saves for one landing: the player record (crew, gear, hold, locker, mule, oxygen, the
ship's air, the base, ground items and drops, decor changes) and the ground (dug and placed blocks, block damage).

- **Every one of these is kept per run.** A run's key is `planetId@pad`, for example `moon-1001@3`. The pad is the
  zone's index in `meta.landingAreas`, which is what the player record already stores (`LandingArea.id` is
  `la-<index>`, so it is the same number).
- **The ground is per run too, not per planet.** Two runs are two separate games, so digging in one must not show in
  the other. The dug blocks also hold placed blocks (base walls, belts' blocks), which belong to that run's base. The
  zones lie kilometres apart, so keeping ground per run costs nothing in practice. Sharing it would let one run's base
  walls and holes appear, with nothing owning them, in another run that walks over.
- **Keys.** `DigStore` already takes an id string for every value it saves, so it is given the run's key in place of
  the planet id:
  - block grids: `moon-1001@3/<version>/blocks/<chunk>`;
  - block damage: `moon-1001@3#damage`;
  - the player record: `moon-1001@3#player`.
  - The stock is not used by the game and stays per planet.
  - No run key can collide with a planet's: planet ids never hold `@`, and every key's id part ends at `/` or `#`.
- **The game's saver (`GameSaves`) is opened on a run** (`load(p, pad)`). Every later write goes to that run.
- **The session lands at the zone it is given.** It no longer moves you to the record's pad, since a run's record is
  always at its own zone.

### Keeping today's runs

A planet played before this change has its run saved under the planet id. When the planet is opened, before anything
else, that run is moved into the zone it was played at (`record.pad`):

- the player record, the block grids of every version and the block damage move to the run's keys, in one write;
- it happens once: with no player record under the planet id there is nothing to move;
- a record that does not read moves to zone 0, and the game says it could not be read, as today;
- a record whose pad is past the planet's zones (never written by the game) also moves to zone 0;
- if that zone already has a run, nothing is moved and nothing is lost;
- if moving fails, a warning is logged and the planet opens anyway; the move is tried again next time.
- **The viewer** saves its own digs under the planet id. Today the viewer and the game share them. After the move the
  game's digs live with the run, and the viewer shows a planet as generated plus its own digs. This is a developer
  tool, so that is accepted.

## 4. Choosing the zone on a map

Opening a planet shows its map in place of today's pad list.

- **The map.** The planet seen from above: its heights, hill-shaded in the planet type's surface colours, drawn once
  per planet on a 2D canvas (the viewer's `shadeHeights`, sampled to about 840 pixels across). 420 by 420 on screen.
- **The zones.** A dot for each landing area, coloured by difficulty (`DIFFICULTY_COLORS`).
  - A zone with a saved run has a cyan ring round its dot.
  - A zone whose run is over has a red ring and a cross.
  - The chosen zone's dot is larger, with a white edge.
- **Hover** over a dot shows a small label by it: its name and difficulty, such as "Ridge · Hard".
- **Click** a dot to choose it. Beside the map, a card shows the chosen zone:
  - its name, its difficulty in its colour, and one line on its run:
    - no run: "Nobody has landed here yet." and a **Land here** button;
    - a run: "Your crew is here: 3 left." and **Continue here**;
    - a run that is over: "Your crew here is gone. The run is over." and **Start again here**, which clears that run
      only and lands;
    - a run that does not read: "The save here could not be read." and **Continue here**; the game then starts fresh
      and says so, as today.
  - **Back to the planets** under it.
- **Chosen first:** the first zone with a living run, else the easiest zone nearest the middle (today's list order).

## 5. When a run is over

- **The screen names the zone:** "Your last crew member at Ridge is gone. This run is over."
  - **New run here** clears that zone's run only and lands there again.
  - **Choose another zone** shows the map, with this zone chosen.
  - **Back to the planets.**
- The other zones' runs are untouched.
- Opening a planet at a zone whose run is over (from the address) shows this screen.

## 6. The address

`?planet=<id>&pad=<n>` still goes straight into play: into that zone's run, or to its "run over" screen. A pad past
the planet's zones is held to the last one. `?planet=<id>` alone goes to zone 0, as today.

## 7. Not in this design

- No list of every run across planets; the planet list stays as it is.
- No way to delete a living run except losing its crew.
- Runs do not share anything: not the stock, not the base, not what you found. Taking things between zones is not
  part of this.
