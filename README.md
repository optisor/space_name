# Deepcore

A low-poly 3D space mining and survival game for the browser, built with TypeScript, Three.js and Vite.
The design is in [docs/design/space-mining-game.md](docs/design/space-mining-game.md).

## Getting started

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm test         # unit tests, then the timing budgets (npm run test:perf)
npm run build    # type-check and production build
```

## Planets

Each planet is a 4 × 4 km world generated from a seed, with a 500 m deep underground of real geology. There are five planet types: calm moon, storm world, asteroid, heavy giant and ice moon. A planet is stored as one `.planet` blob of about 9 to 43 MB (a small header, then each part gzipped on its own, not the file as a whole), which holds:

- the height grid
- the geology: layers, faults, intrusions, buried craters, deposit systems and the planet's commodities
- the underground, as separately compressed tiles of 4 m cells (rock, ore, caves, gas, water)
- the landing areas

Generating the same seed and type always gives the same planet.

### Landforms

On top of the base terrain, each planet gets landforms: craters, canyons, volcanoes, mesas, dunes and more. They are placed after the geology, and each sits where the underground says it should, so reading the surface tells you something about what is below. Fault cliffs stand on real faults, volcanoes over real magma bodies, vents over real gas pockets, crystal spires over rare ore near the surface and sinkholes over limestone caves. Built landforms such as cones, dunes and spires have their own material (a drill into a cone hits basalt), cuts such as canyons and craters show the real layers in their walls, and raised landforms such as ridges and salt domes bend the layers up with them. Each type's landform heights are scaled, up to three times, to fit its range of relief; craters and dunes are never scaled, because their shapes follow real rules. By type:

- **Calm moon:** craters, glassed craters, ring structures, crystal spires, low fault cliffs, lava-tube channels
- **Storm world:** canyons, debris fans, dry lakes, mesas, fault cliffs, dune fields, sinkholes, gas vents, cracked plates, salt blade fields, salt domes, a few craters
- **Heavy giant:** volcanoes with lava flows and a caldera, mountain ridges, fault cliffs, lava plateaus, column fields, crystal spires, canyons
- **Ice moon:** glacial troughs, doubled ridges, chaos blocks, pitted plains, cracked plates, ice blade fields, ice geysers, softened craters
- **Asteroid:** none; the surface stays as it is

### Surface detail

Three kinds of detail follow the rules real surfaces obey ([docs/design/surface-detail.md](docs/design/surface-detail.md)):

- **Crater fields.** Craters are true size, about a fifth as deep as they are wide, and their numbers follow the real size spread: many small, few large. Each has an age. Fresh craters are sharp, with boulders on the rim and bright rubble around them; old ones are worn shallow and soft. The calm moon has over a thousand, the smallest 24 m across. Storm and ice craters are always worn, and the giant and the asteroid get none. Crater rims are breccia, with a lens of it under the floor.
- **Talus.** Rock that falls from a cliff piles at its foot at 35°, the angle loose rock rests at, and reaches about 40% of the way up the cliff. The pile is talus in the ground too, and boulders cover it.
- **Dunes.** Dune fields face their planet's wind. Each dune rises gently on the windward side and drops at 32° on the lee side; crests bend and fade out and restart.

`npm run gen` reports the number of fresh craters and the area of talus.

### Real geology

Ore comes from the same systems that make it on Earth, built from the planet's own rocks ([docs/design/real-geology.md](docs/design/real-geology.md)):

- **Faults and dikes are never straight.** Each fault is a chain of curved segments that bend, overlap and hand off to each other across relay ramps; it dips, and its throw dies out towards its tips. Dikes and sills follow curved paths too, and plutons have lobed outlines.
- **Deposit systems.** Each deposit is a whole system with its zones: a porphyry copper stock wrapped in potassic, bleached and green altered shells, with gold and molybdenum where they belong and a leached gossan cap over supergene copper; skarn where an intrusion meets limestone; tin and tungsten in pale granite; nickel, copper and platinum metals at the base of dark mafic bodies; orogenic gold veins along faults; epithermal gold and silver; kimberlite pipes with diamonds; banded iron, evaporite, laterite, placer and redox front deposits in sediments; lunar regolith, the KREEP layer and impact melt sheets on the moon; a metal body on the asteroid; clean ice, clathrate, brine bands and cryovolcanic dikes on the ice moon. The rules read the planet's age, tectonics, water and magmas, not its type name.
- **Commodities.** 28 in all: 22 real ones, from iron, copper and gold to helium-3 and rare earths, and 6 exotics with their own geology (moon glass, storm pearl, ion salt, void crystal, core diamond, frost opal). A planet holds at most 15.
- **Halos you can see.** Alteration around a deposit is rock in its own right (potassic, bleached, green altered, gossan, skarn, laterite, salt-stained ice). Where it reaches the surface the ground shows its colour, and it tints the regolith over it, so a porphyry's rings 1.5 to 3 km across can be found from above.
- **What rock means.** The inspector explains each rock: plain granite is mostly barren, pale granite points to tin and tungsten, dark gabbro to nickel and platinum metals, banded iron rock to iron. It names the system and zone under the cursor, the direction to the ore, and the pathfinder elements a real geochemist would look for. Granite is not a sign of iron: iron comes from skarn at gabbro or diorite contacts, banded iron formation, magnetite layers in gabbro and laterite.

`npm run gen` lists the deposit systems and the tonnes of each commodity.

Generate planets from the command line:

```bash
npm run gen -- --type storm --seed 48213   # one planet
npm run gen -- --count 5                   # five random planets
```

`--type` takes `moon`, `storm`, `asteroid`, `giant` or `ice`; `--out DIR` writes somewhere other than `./planets`.

`npm run gen` prints the geology (composition, age, layers, faults, intrusions, buried craters), the landforms and how much their heights were scaled, the ore tonnes per tier and the deepest ore, the volume of caves, gas and water, and the ore within 150 m of each landing area. A planet takes up to about half a minute to generate: the tiles are built in parallel on worker threads.

Blobs made before format version 4 no longer open and need generating again.

During development, blobs are written to `./planets/`, which is git-ignored. Later, a cloud blob store will replace that folder; the game and the viewer only see the `BlobStore` interface in `src/store/`.

### Digging

The ground is made of 1 m blocks that always exist, down to the bottom of the 500 m underground. Untouched ground,
caves and lava tubes keep their smooth natural shape; what the player changes is an exact cube. Near the camera
(about 100 m) the ground is drawn from 32 m chunks; beyond that the height-grid tiles draw it as before, and the two
meet without a visible seam. Each block holds one state byte (untouched, broken, or a placed material); only changed
blocks are stored, and the planet file is never changed.

A block exists where any natural ground is inside its cube; its material, ore, hazard and fractured flag are those of
the natural ground there. Breaking is cumulative damage: each block has health by hardness (30 for regolith, sand,
salt and ice up to 1666 for iron-nickel; 0.7 times that on fractured rock) and each tool deals damage by its tier
(100 points a second at tier 1, 1 / 0.7 times more per tier up to 416.5 at tier 5). A tool of the block's own tier
breaks it in 0.3 s (regolith) to 4 s (iron-nickel), faster at higher tiers; every tier damages every block, a low one
only takes longer (a tier 1 laser needs about 17 s for iron-nickel). Damage is kept per block until it breaks: letting
go, looking away, losing focus or switching tools does not reset it, and damage from any tool adds up. Cracks on the
aimed block show its damage in 5 stages, whichever tool is chosen. Four tools, each with a tier from 1 to 5:

- **Hand laser**: damages the outlined block, up to 7 m away, while held.
- **Charge**: after a 2 s fuse, deals the health of its own tier's hardness to every block in a sphere 2 to 4 blocks
  across (a tier 1 charge breaks regolith at once and gossan in 4 blasts); the blast flashes and sends out a shock
  ring. Half of the drops of the blocks it breaks are lost.
- **Shaft borer**: damages a 3 x 3 layer at once and moves down when the whole layer is broken, until the floor; it
  stops if the view loses focus.
- **Mining vehicle**: damages a 4 x 4 slice of the tunnel ahead and moves on when it is broken, so it slows in hard
  rock (hold F in the viewer).

A broken block drops a small block of its material, and an ore lump carrying its ore tonnes; drops fall, rest and
fly to the camera within 2 m, into the stock (blocks per material, ore per commodity). At most 1024 drops stay alive
at once; the oldest vanish first. Blocks from the stock can be placed back into any air cube within the hand's 7 m
reach, whichever tool is selected; a placed block starts undamaged. Each break reports the blocks per material, the ore
per commodity and whether it broke into gas, water or brine or dug in fractured rock; a blast, layer or slice that
breaks nothing reports what it damaged and how far the most worn block has gone ("Damaged 7 blocks: Gossan 7, up to
26%"). Cut faces and placed blocks show their material's rock look with a thin dark line along each block edge,
and ore glints on exposed rock. Meshing runs in a background worker (falling back to the main thread if the worker
fails).

Blocks and the stock are saved per planet in the browser (IndexedDB): block grids keyed by planet id, generator
version, the `blocks` format marker and chunk, the stock by planet id (`<planet>#stock`), and block damage by planet
id (`<planet>#damage`, with the generator version inside; damage saved under another version is dropped). If the
saved stock cannot be read, the viewer says so and does not save the stock for that planet that time.
Digs saved by an older generator version or by the earlier smooth carving are set aside, and the viewer offers to
clear them. In the viewer, open a planet in 3D and pick a tool in the 3D bar: hold the mouse to break the outlined
block, click to set a charge or start the borer, hold F to drive the vehicle, right-click to place the block chosen
with keys 1 to 9 or the Place menu. The map's Player edits layer shows where the ground has been changed.

## Playing on foot

A right click on a thing in any inventory throws all of it out: on the ground, blocks and ore go onto a heap (E at the heap
takes things back). The design is in [docs/design/throw-away.md](docs/design/throw-away.md).

Run `npm run dev` and open http://localhost:5173/. There is one journey: one crew, one mothership and every base you have
built. A new one begins aboard the mothership. Her screen shows the planets, the chosen one from above with its landing
zones (dots coloured by difficulty), your bases (houses) and lost ships (crosses), what is in the stores and what goes down
with the lander: click a tile to move one, Shift-click all, right-click to throw it out into space. Click any place on the map and press Go down
here; you fly the lander down yourself (see Flying below). Climb 600 m at 20 m/s and the ship docks by itself: any key
skips it, the hold goes into the stores, and the tank and the air are filled. Press Esc while playing to free the mouse and
pause: Resume, or Save and leave. Nothing moves while paused. The designs are in
[docs/design/flight.md](docs/design/flight.md), [docs/design/on-foot.md](docs/design/on-foot.md) and
[docs/design/back-and-landing.md](docs/design/back-and-landing.md).

Games saved before there was one journey are brought together at the first start: every base, hole, mule and dropped thing
stays where it is, everyone alive joins the crew, and what the other landers carried goes to the mothership. You say from
which of them you go on. The old saves are kept beside the new one.

| Key | Action |
|---|---|
| Click the view | Lock the mouse to look around (Esc frees it and pauses; dragging looks if the lock is refused) |
| W A S D or arrows | Walk; Shift runs |
| Space | Jump; hold it in the air to fire the jetpack (fuel by the jetpack worn, recharges on the ground) |
| 1 to 4 | Swap that belt slot with the right hand |
| Q | Swap the two hands |
| Left mouse | Use the tool in the right hand |
| Right mouse | Place a block from the backpack, or from the mule within 8 m; the wheel chooses which. Aimed at partly filled ground, the block takes that cube and its ground is gone |
| F | The block or ore lump you aim at (its name and mass show under the crosshair) hops onto a belt within 4 m of you, else goes into the mule within 8 m, else stays where it lies; the prompt says which ("F: onto the belt", "F: into the mule"). A tool, pack or charge you aim at goes to a free hand, the belt or the backpack. Aimed at a body with the mule within 8 m, load the body onto the mule |
| R | Swap the laser's battery pack (2 s) for the fullest one in your hands, belt or backpack |
| Z | Wipe the dust off your helmet's glass (your left hand also does it by itself once it is dusty) |
| L | Lights off or on: your helmet's lamp on foot, the lander's lights aboard. In the dark they go on by themselves |
| G | Mule: stay or follow |
| J | Mule jumps (with jets), to the shortest spot it can't drive to |
| E | Board the lander or step out; beside a body, open its kit on the equipment screen |
| V | First person or over the shoulder; aboard, from the seat or from outside the ship |
| Aboard: hold Space | The engine: take off, and stay up |
| Flying: W S A D, Q E | Tilt forward, back, left and right; turn left and right. The ship stays tilted until you tilt it back. Small blue jets near the top of the hull fire while it tilts and turns |
| Aboard: P, O | The lander's autopilot: up to the mothership, or down to the place you chose. P is fast, O saves fuel. Any flying key, or the same key again, gives you the ship back. Sold in the station's workshop, for each shuttle by itself (3,000 cr for the basic lander) |
| Hold E at a bent leg | Mend it (20 s with a repair kit, 60 s without) |
| E at a ship's wreck | Take what is in it; an empty wreck is cleared away |
| Tab | The equipment screen (Tab or Esc closes it) |
| Aboard: mouse, click, Esc | Look around the cockpit; click a screen to lean in; Esc or a second click leans back |
| B | Build mode (on foot): B or Esc closes it |
| Build mode: wheel, click | Choose on the build bar: the wheel slides the selector along the groups, a click opens one; the wheel slides along its pieces, a click chooses one |
| Build mode: right mouse | Back: from placing to the pieces, from the pieces to the groups; from the groups it closes build mode |
| Placing: wheel or R | Turn the ghost (machines 15°, a hatch, a belt or a storage yard a quarter turn) |
| Placing: left mouse | Place the ghost (green) from the kit; red shows why not |
| X | In build mode, take the piece you point at (it glows, with its name) back into the kit |
| M | In build mode, move the piece you point at: click sets it down, right-click or Esc puts it back |
| E at the builder unit | Open its screen (E or Esc closes it) |
| E at a machine, battery, solar array, storage yard or lift's screen | Open its full screen with its controls (E or Esc closes it) |
| E at a hatch | Cycle it (2 s) and step through |
| ` | Debug panel: tool tier override, charge size and free building |

**On the station** you walk: E talks to people, and 1 to 4 answer. They remember what you said and did, and six of them have
a story that goes on from visit to visit. In the bar you can hire a crew, each good at something; who goes down is chosen on
the mothership's screen. The clinic mends whoever came back hurt.

**The flight office.** A clerk, Ada Kerr, stands at a counter in the bay beside the door to the ship. Everything a
flight needs as far as craft go is chosen and paid for on one screen there: the mothership and the landers (yours, or
rented for this trip one by one or as a package), her fuel (the station fills her tank at 0.45 cr a tonne; ask for less),
lander tanks (19 cr each, topped up to 3; ask for fewer, or buy more for cash), damage owed on the last trip's rentals,
and buying a craft outright. Pay with money, then sell cargo at the day's price for the rest. You cannot undock until
the flight is paid: the door to the ship beside the office (paid, it opens on a glass gangway you walk to her nose), the steps up to her and "Undock and fly" in the station list all open the
office while anything is unpaid. The corner in the bay says "Flight paid" or "Pay for the flight at the office"; nothing
shows on the planet or in her cockpit.

Rent is for one trip: on docking the rented craft go back, and the next screen starts with the same choice, so renting
again is one click. A new journey owns nothing, and its first flight (the start package, her fuel and 3 lander tanks) is
paid for it. A bent leg on a rented craft costs 5% of its price, a wreck a third and the wreck goes back; it is paid
before the next flight. A wreck with no other lander aboard leaves no way down: take the mothership back to the station
and rent or buy one at the office. Parts and steps cannot be fitted to rented craft. Buying another mothership
trades yours in for half its price, never more than you paid into her; her steps stay yours on any hull. Cargo over a
smaller hull's hold goes to the storehouse.

**The end.** When money, the cargo in her hold, the lander's load and the storehouse cannot pay for the cheapest flight
(a mothership and a lander, yours or the cheapest rents, fuel for a round trip to the nearest world and one lander
tank), the journey is over: "Out of money: no flight can be paid for".

| Craft | Rent a trip | Price |
|---|---|---|
| Basic lander | 70 cr | 2,000 cr |
| Scout | 120 cr | 3,300 cr |
| Crew ship | 190 cr | 5,300 cr |
| Hauler | 280 cr | 8,000 cr |
| Mothership | 290 cr | 40,000 cr |
| Freighter (twice the hold, a bigger tank, 3 places) | 650 cr | 90,000 cr |
| Carrier (5 places) | 1,020 cr | 140,000 cr |

| Package (10% under its parts) | Rent a trip |
|---|---|
| Mothership + basic lander (the start) | 324 cr |
| Mothership + hauler | 513 cr |
| Freighter + 2 haulers | 1,089 cr |
| Carrier + crew ship + 2 haulers | 1,593 cr |

The ships and the bigger motherships still stand in the bay and on three plinths by the window, with their rent and
price, as a showroom; choosing is done at the counter. The design is in
[docs/design/flight-office.md](docs/design/flight-office.md).

**The flight simulator.** Straight across the street from the bay's door. Two seats, one for the lander and one for the
mothership, with five lessons at each and free flight. An instructor made of light tells you what to do in a small window, with
a voice, and begins the first lesson at each seat with its keys, on a card where they light up as you press them; you can fly without the advice (at the seat, in the Esc menu, or I while flying). The picture is that of an old, coarse screen. A crash in here does nothing: the flight
starts again. All ten lessons passed give you a pilot's licence, which hangs in your room, and 300 cr. The voice's lines are in
`src/data/lessons.ts`; `scripts/simVoice.ts` lists them and takes over the recorded sounds.

**Ground surveys** are sold at a screen in the station's library, for each world: low (50 m, 250 cr), middle (150 m, 1,200 cr), and deep and full
(500 m, 5,000 cr, with areas on the map to begin in). They say what is suspected, how deep, how likely and why; they can be
wrong and can miss things. What you dig sharpens them. Read them again in orbit or from the pause menu. After making a new
world run `npm run ground`, or no survey of it is sold.

**The station's walls** are alive: the reef, the forest or the sky islands, one world on the whole station at a time, with
its own creatures by day and by night. The next one grows over it at every dawn, or at once for 60 cr at the pictures on
the bar's wall. A day there takes an hour of play. Space jumps, also onto benches, tables, counters and crates. The design
is in [docs/design/station-walls.md](docs/design/station-walls.md).

**How the station looks.** Every room has its own style, is lit by its own lamps, mirrors itself in its floor and has one great
moving thing in it; by day it is real, at night the neon comes on. On a slow computer the finest parts are left out by
themselves. The design is in [docs/design/station-graphics.md](docs/design/station-graphics.md).

**The station's rooms.** Storehouse: keep ore there for rent (0.02 cr a tonne every 5 minutes; short of money, some of it is
sold). Gardens: a basket of food (40 cr) lets whoever goes down next carry a tenth more and use less air. Machine deck: wants
an ore, another every hour and a half, and pays more than the trader. School: tell the class about the worlds you know.
Library: every rock and ore you dug, each with a page, and on the
shelves a real geology course with exercises, an index by ore and a key to name a rock
([docs/design/geology-books.md](docs/design/geology-books.md)). Theatre (18:00 to 23:00, 10 cr): two hours, and a rumour. Baths (15 cr):
an hour that mends a quarter of a hurt. Homes: the doors of people you know well are open. Council: laws on
tax, prices, limits, licences and safety, voted on every hour; a vote at 2 stars, a proposal at 4. What the law keeps from
the trader, somebody in the corner of the bar buys, and the watch may see it ([docs/design/council.md](docs/design/council.md)).

The station's people are low-poly people from Quaternius's free (CC0) Ultimate Modular Men and Women
(`public/people/people.glb`, made by `npm run people`). Each is a head, a top, trousers and shoes mixed from the pack
and coloured for that person, with the pack's own walk and idle and the game's sitting and talking motions moved onto
their bones. They walk, stand, talk, sit at the bar and turn their heads to you; the talk panel's faces, which blink,
are drawn from the same people. Your astronaut is the pack's astronaut in your suit's colours, on the planets, on the
equipment screen, as the fallen crew and on the bay's rack; the game's own poses (walking, running, jetting, aiming,
lying) are put onto its bones. The design is in [docs/design/low-poly-people.md](docs/design/low-poly-people.md).

**Flying the mothership** (undock from the station, or leave orbit). H shows every key on a card over the window; the
design is in [docs/design/ship-jets.md](docs/design/ship-jets.md).

| Key | What it does |
|---|---|
| W | Main engine |
| S | Brake: jets in her nose push her back at 2.5 m/s², a quarter of the engine |
| A D, ↑ ↓ | Turn the nose left and right, up and down |
| ← →, Space C | Slide left and right, up and down |
| Q E | Roll |
| F | She turns herself tail-first, nose on the orange brake cross; then hold W to brake hard. A turn key takes over |
| P, O | The autopilot flies her to the target: P fast, O saving fuel (half the speed). Any flying key, G, or the same key again takes her back. Bought at the station for 7,200 cr |
| Tab, V, T, G | Next target, outside view, faster time, call the station's tug |
| R | Just after undocking or leaving orbit: dock again, or go back into orbit (also a button in the window). She must be slower than the dock or that orbit allows (the station: 100 m/s) and not yet far off |

Small blue jets fire on her hull for each of these, and hiss softly; from the seat you see the ones at her nose.

**The mark** comes with every ship, so the sums are never yours to do. A cyan circle with small crosshair arms floats
in space where the push points (an arrow beside your crosshair points to it while you are more than 10° off; another on
the map). Turn your crosshair onto it; its arms show how hard to push: hold W and your crosshair's arms grow out to
cover them. When you are on course both turn green, then the target goes. The autopilot refuses a trip the tank cannot do and calls the tug if it ever runs dry. The design
is in [docs/design/flight-guide.md](docs/design/flight-guide.md).

- **Gravity is the planet's own.** The same push off the ground jumps about 7.5 m on the asteroid and 0.65 m on the
  heavy giant, where a 1 m block needs the jetpack or a placed step.
- **Real mass and the mule.** Everything weighs what it would: a 1 m block is its material's density in tonnes
  (regolith 1.5 t, granite 2.7 t, iron-nickel 7.8 t). Nothing is picked up on its own: aim at a drop and press F.
  A block or ore lump hops onto a conveyor belt within 4 m of you, else goes into the mule, a tracked carrier that
  follows you (G makes it stay) and hauls 10 t, when it is within 8 m; with neither near it stays where it lies.
  Blocks and ore never go into the backpack from the ground: it is for tools, packs and charges (and, later,
  artifacts). Boarding with the mule within 10 m unloads it and your backpack into
  the lander's 40 t hold. The design is in [docs/design/gear.md](docs/design/gear.md).
- **The mule finds its way.** It plans a route to you over the ground within 40 m of it — round dug holes, out of
  pockets, the gentler way up a hill — and drives it at up to 4.5 m/s empty (2.25 m/s at its 10 t limit), a little
  faster than you walk, up and down slopes as steep as 45°, planning again as you move
  or the ground changes. It climbs or comes down a one-block step (up to 1 m) on two front flipper arms, the body
  tipping up to 30° with its load strapped in. Where there is no way to you at all, it waits at the nearest spot it
  can reach and the HUD reads "Can't reach you: waiting"; it comes on as soon as you open a way. "Mule stuck" now
  means it cannot follow its own route. The design is in [docs/design/mule-path.md](docs/design/mule-path.md).
- **Arm upgrades.** The station sells two for each type of machine with an arm: straight to the next thing without going
  back first, and up to three times as fast. See [arm-upgrades.md](docs/design/arm-upgrades.md).
- **Mule jets.** A mule with jets jumps itself free. When it is stuck, or has waited 10 s with no way to you, it looks
  for the shortest jump to a flat spot it cannot drive to, in any direction (the nearer you on a tie), checks the
  path clears the ground and anything built, and jumps there on two flames: straight up, across, and down. J makes it
  jump any time (also a Jump button on its tab of the equipment screen), for example up a cliff; it refuses while you
  stand on it, while it is in a lift, climbing or buried. It never lands on base parts, lifts or decor taller than
  0.5 m. Three sizes: Jets 1 hops 5 m across, 3 m up or 6 m down; Jets 2 jumps 10 m across, 5.5 m up
  or 10 m down; Jets 3 jumps 15 m across, 8 m up or 15 m down. Every jump is free and the jets then cool for 60 s. After a jump of
  its own it jumps by itself again only once it has got 2 m nearer you or you have moved 5 m, so it never hops back
  and forth. A basic mule has no jets; for now your mule has Jets 3 (upgrades will come with trade), and the debug
  panel (backquote) sets None to Jets 3. The design is in [docs/design/mule-jets.md](docs/design/mule-jets.md).
- **It moves like a tracked vehicle.** It pivots on the spot with its tracks running opposite ways, at 45° a second
  empty and 25° a second at its 10 t limit, and turns while driving by slowing its inner track, so it curves instead
  of snapping round. It pulls away and slows down smoothly (to full speed in 1 s empty, 2 s full) and brakes in time
  for where it stops; when you are behind it, it turns on the spot to face you and then drives. It backs up only a
  short way to a climb's start, and to get out of a tight spot with a three-point turn. Its tread runs round each
  track and its road wheels turn at that side's speed. The design is in
  [docs/design/mule-tracks.md](docs/design/mule-tracks.md).
- **The suit's load.** Your suit bears a fixed load beyond itself (300, 400 or 550 N by tier), so the same suit
  carries far more on the asteroid than on the heavy giant. What you wear on the body is part of the suit system;
  what is in your hands, on your belt and in your backpack counts. Past 60% of the limit you slow down and jump lower;
  at the limit you take nothing more. The backpack has a limit of its own too.
- **Equipment.** You wear a suit, helmet, breathing pack, jetpack, backpack and boots, hold a tool in each hand and
  carry four more on your belt. Each comes in tiers 1 to 3, each better than the last; for now the lander's locker
  holds every tier of everything (buying comes later). The design is in
  [docs/design/equipment.md](docs/design/equipment.md).

  | Slot | Tier 1 | Tier 2 | Tier 3 |
  |---|---|---|---|
  | Suit (carrying) | Slim suit, 300 N | Miner's suit, 400 N | Hard suit, 550 N |
  | Helmet | Lamp to 8 m | Lamp to 15 m | Lamp to 30 m and a visor reading of the aimed block and what lies 3 m behind |
  | Breathing pack | 10 min | 20 min | 40 min |
  | Jetpack | 3 s, +5 m/s² | 5 s, +6 m/s² | 8 s, +8 m/s² |
  | Backpack | 60 kg | 120 kg | 200 kg |
  | Boots | 0.55 m step | 0.7 m step, +10% speed | 0.85 m step, +20% speed |
  | Hands and belt | Laser 1 | Laser 2 | Laser 3 (and charges, battery packs) |

  Tab opens the equipment screen: your astronaut from the front and the back, with a picture in every slot, the
  stats, and storage as pictures (the locker aboard, your backpack, the mule within 8 m, a body within 2 m). Drag a
  picture onto the body to wear it and back to storage to take it off; hovering shows what would change. Outside,
  the suit, helmet, breathing pack, jetpack and boots are locked: change them aboard. The suit you wear is the look
  of your astronaut in the shoulder view; in first person you see your suited arms holding what is in your hands.
- **Lights.** Every helmet has a lamp, and the lander has lights that flood the ground under it and light the land ahead,
  also as seen from the seat. They go on by themselves at night and underground and off by day; L switches them. After
  landing the lander's stay on in the dark, so you find your way back.
- **The hold and your own inventory.** Aboard, Tab has a Hold tab beside the Locker, Backpack and Mule (when it
  stands within 10 m of the lander): every block and ore lump the lander holds, as pictures with a count and a mass,
  and a fill bar out of 40 t. Drag a stack onto another tab to move it; a stack of more than one asks how many with
  pictures (1, half, or all that fit), and a drop that cannot fit says why (a 1 m block is far too heavy for the
  backpack, so blocks travel by mule). Drag anything onto "Set down" to leave it on the ground: aboard by the lander's
  door, outside at your feet, which is how you shed load when you are too heavy to jump. A pile goes round the
  machines, hatches and the builder and keeps off the lander's feet, never under them. Blocks and ore lie as drops,
  tools, packs and charges as items on the ground; nothing is destroyed, everything stays and is saved, and F picks it
  up again. The design is in [docs/design/hold.md](docs/design/hold.md).
- **The loading port and its cargo screen.** A box stands beside the lander, on its right, with a screen on top: from
  afar it shows the tonnes in the hold, from near by what is in it. Look at it and press E to bring it close with the
  mouse free: click blocks and ore between the hold, your backpack and the mule (Shift-click for all), send things out
  by a belt that leads away from the box, or order from the base's stores. E or Esc steps back. The design is in
  [docs/design/cargo-screen.md](docs/design/cargo-screen.md).
- **Gear and batteries.** The laser runs on battery packs: 5 minutes of firing at tier 1, less at higher tiers. R
  swaps in a spare; packs recharge aboard from the ship's power reserve, which its solar panels refill. Boarding puts
  tools and packs from your backpack and the mule into the locker, and blocks and ore into the hold.
- **The cockpit.** Boarding seats you in the lander's cockpit. Its screens show the hold, life support (the ship's
  oxygen reserve refills your suit and is finite: 20 refills), power and charging, your equipment, and the planet.
  The design is in [docs/design/cockpit.md](docs/design/cockpit.md).
- **Flying.** The lander is yours to fly, with no steering help. Its feet must touch down at 3.5 m/s or slower, drifting
  under 2.5 m/s and tilted under 14°; up to 6.5 m/s, 4.5 m/s and 25° bends a leg, and more than that, or ground steeper
  than 22°, breaks the ship. The dials are green where it is safe. Real mass counts: a full hold climbs and stops slowly.
  600 m up and climbing at 20 m/s you are away, and the ship docks with the mothership.
  The place where a base's first lander stood is marked with a ring; set down within 3 m of its middle and the loading
  port meets your belts again. A wreck kills its pilot, and no other lander comes down by itself: the
  next of the crew flies another one down if there is one aboard, or takes the mothership to the station for one. With
  nobody left the journey is over. The cargo lies round the wreck. The design is in [docs/design/flight.md](docs/design/flight.md).
- **Fuel.** The lander fills from the tanks kept aboard the mothership when it leaves a planet and when she undocks;
  without the fuel to land it will not go down. On the ground a **fuel maker** (one in the kit, Machines) makes it from water and power
  into its own 400 kg tank, and its hose fills a ship standing within 15 m. Without enough fuel to get up, press F in the
  cockpit to call the mothership: 20 minutes later a canister lands within 100 m, marked by a green arrow. Fetch it with E
  and board; it holds enough for the way up.
- **The helmet.** On foot you look out of your helmet: the readings glow on its curved glass, and your breath fogs it,
  more when you work and in the cold. Dust, frost and the sun's glare settle on it too, and your left hand wipes the dust off, leaving smudges. A better helmet has a wider
  window. The design is in [docs/design/helmet.md](docs/design/helmet.md).
- **Oxygen and crew.** The breathing pack lasts 10 to 40 minutes outside. At 0% you suffocate over 30 s; reach the lander in time or
  that crew member is dead for good. The body stays where it fell with its kit; take what is in its hands, belt and
  backpack on the spot, or load the body onto the mule (F) and bring it aboard, which returns its whole kit to the
  locker. The next crew member steps out of the lander in their own kit. A journey starts with 2 crew; when the last one dies, it is
  over and a new one starts from nothing.
- **Time always goes on** while you play: on the ground, under way, at the station and in orbit. While the mothership circles,
  the sun below moves on, so a night can be waited out up there. Only the pause menu stops it.
- **Bases work while you are away.** A base you are not at stands still, and runs through the time it missed when you come
  back (at most 8 hours of play), with the same machines and rules: about a second of work for an hour. Rocks and storms
  don't harm it meanwhile.
- **Saving.** The journey (crew, kits, stores, ship, clock) is saved as `journey#record`, and each planet's ground (its
  bases with their mules, the lost, wrecks, drops and decor) as `<planet>@j#ground`, with its digs under `<planet>@j`. The
  two are always written together, as things move between them. One that does not read is set aside, never written over.

The code: `src/scene/` holds the planet scene shared with the viewer (terrain, blocks, tools, drops) and its
renderer-free digging logic; `src/game/` holds the player, items and equipment, the astronaut figure and item pictures, the equipment screen, mass and suit load, cargo, gear, the mule, the cockpit, oxygen, crew, lander, saving, input, camera, HUD and the
session that ties a visit together.

### The base

You build dwellings block by block from the planet's own ground. The design is in
[docs/design/base-blocks.md](docs/design/base-blocks.md), which builds on [docs/design/base.md](docs/design/base.md).

- **The builder unit.** The lander unloads it beside itself the first time you step outside on a planet. E opens its
  screen: three recipe cards drawn as block pictures, a queue, a tray with "Take all" and the base's status. Take
  all hops each block onto a belt within 4 m of you, else puts it in the mule near you, never the backpack. It
  takes blocks from the backpack, the mule near it and the lander hold within 30 m, and runs on its own panel.

  | Makes | From | Time |
  |---|---|---|
  | Brick | 2 loose blocks (regolith, sand, talus, gravel) | 8 s |
  | Glass | 2 blocks of sand, regolith or sandstone | 12 s |
  | Cut stone | 1 light stone (siltstone, shale, limestone, breccia and the like) | 5 s |

- **Blocks.** Place blocks as you always could, dug or made. Aimed at ground the smooth surface only partly fills, a
  block takes that cube itself, sitting on the full block below, and the ground it replaced is gone (no drop).
  Brick, glass, cut stone and solid natural rock seal. Loose blocks (regolith, sand, talus, gravel) and porous ones
  (sandstone and the like) leak, so a room on regolith ground needs a brick or stone floor. The chosen block's picture carries a red "leaks" badge when it leaks.
- **Rooms.** A room is the space behind a hatch, closed on every side. Every block you place or dig near a hatch
  checks the room again at once: the HUD reads "Room: leaks (4 m)", "Room: filling 60%" or "Room: sealed", and a red
  box marks the gap. A leaking block is refused at the gap and in the wall of a closed room. A closed room fills from
  the base's oxygen store (0.3 kg a cubic metre); digging a wall out loses its air ("Room depressurised").
- **Inside.** E at a hatch cycles it in 2 s and takes you through. In a full room you breathe base air (the HUD shows
  "BASE AIR"), the jetpack is off, and the suit refills by the hatch, whose inside face has a status screen.
- **Machines.** The solar array, water extractor and oxygen generator are bought machines; until there is a shop the
  lander's kit carries one of each and two hatches. Place them in build mode and take them back with X. "Free
  building" in the debug panel (on by default) makes machines and hatches unlimited; blocks are never free.
- **Machine arms.** The builder and each water extractor have an arm on a post beside them that reaches 5 m. When
  the builder has a job queued and is short of a block, the arm picks one it needs off the ground: it reaches out,
  grips, lifts straight up, swings across clear of the machine's top and lowers the block into the tray, one drop at
  a time, about 2.5 s a trip. It leaves blocks the job doesn't need, and drops beyond 5 m or behind ground and walls.
  The extractor's arm puts ice drops in its hopper (up to 4) and the extractor uses them before the hold's ice. Take
  the block it is reaching for and it folds back; F does nothing to a drop already in a claw. The builder's screen says
  "fetching" while its arm works, and Take all also hands back what the arm brought once no job is queued. A drop in a
  claw is saved as the machine's input. The design is in [docs/design/logistics.md](docs/design/logistics.md), section 2.
- **Storage units.** The lander's kit carries two (key 5 in build mode; X takes one back once it is empty). Each holds
  up to 10 t of blocks and ore, about 4 to 6 rock blocks, and has its own arm that gathers every block and ore drop
  lying within 5 m, leaving any drop the builder's or an extractor's arm wants. It feeds the builder arm to arm, one
  block at a time and only what the queue needs: straight into the tray when the tray is within its reach, otherwise
  set down where both arms reach for the builder's arm to pick up. A unit with no reach in common with the builder
  doesn't feed it. Its light is green while it has room and amber when full. Look at it and press E to open its screen; its Contents button opens its column
  on the equipment screen and move stacks between it, your backpack and the mule. Its contents are saved with the
  base. The design is in [docs/design/logistics.md](docs/design/logistics.md), section 3.
- **Cargo launcher.** A tower of magnet rings, 18 m tall on a 5 × 5 m foot, that shoots cargo up so you need not fly it.
  Point the end of a belt at its foot: whatever arrives goes into a 10 t pod, and full (or a while after the last thing
  came) it is shot to the mothership. When she is away or full the pods wait in orbit until she has room. It draws up to
  20 kW, 1 kWh a tonne, and needs open sky over it. 10,000 cr at the station. The design is in
  [docs/design/cargo-launcher.md](docs/design/cargo-launcher.md).
- **Storage yard.** A huge tower arm that stacks what a belt brings into towers of real blocks, 3 × 3 m across and up to
  30 m high: seven places, 1,890 blocks. The kit carries one (build mode, Moving things). It needs a flat 11 × 11 m pad:
  the ghost colours each cell green, red (dig) or yellow (fill). Wire its control post to a network (5 kW while it
  moves), and lay a belt that ends at its tray. It gives each material its own tower, the last free place takes the rest
  mixed, and ore goes into a steel bin (100 t). At the post, E opens its computer: the pad from above, what it holds, and
  Send, which brings blocks back to the tray and out on a belt laid from the tray's front. It waits for you and the
  mule, and folds in a storm. X takes the machine back and leaves the towers. The design is in
  [docs/design/storage-yard.md](docs/design/storage-yard.md).
- **Material network.** Storage units and yards work like batteries, for materials: joined by belts, they give what is
  needed and take what is spare, by themselves.
  - **Feeding the builder:** a belt from a store to the builder (from a yard: off the front of its tray, or alongside it
    down the lane) brings just the blocks the queue lacks, and stops when it has them. What you ask for at a yard's
    computer goes first.
  - **Finished blocks** go back to a store by themselves when a belt leads from the builder to one, those already
    waiting in its tray too; with none, to the tray. The arm takes turns between fetching and sending back.
  - **Belt fork** (Moving things, 10 in the kit): belts lead into it from any side and away on up to three. A block for
    the builder turns that way. Any other goes to the nearest store by belt that has room, then the next, then the
    ship's hold. With everything full it waits, and the belt behind it stops.
  - **Each store's switches:** Mode (Take & give, Only take, Only give, Off) and Priority (Normal, High, Low): High is
    filled and emptied before a nearer store.

  The design is in [docs/design/material-network.md](docs/design/material-network.md).
- **Equipment screens.** Each battery, water extractor, oxygen generator, storage unit, solar array and lift shows its
  status on a green screen: on its body, on a stand under a solar array's panel, and on a lift's tower at the highest
  floor you can stand on beside it (up at the ground when the lift's top stop is down a pit), else at eye height
  beside the top stop's opening. Point at the piece within 3 m and press E for its full screen with its controls; a click applies at once.
  - **Battery:** Charge & give / Only charge / Only give; priority Normal / High / Low (who gives and charges first).
  - **Solar array:** On / Off (for its whole row; see Solar rows).
  - **Reactor:** Run / Shut down, Most power, Load fuel. **Enricher:** On / Off, priority, Take fuel.
  - **Water extractor, vent tap and oxygen generator:** On / Off; priority for the solar power left after lamps and
    lifts; stop filling at Full / 90% / 50% of the water store, or keep oxygen at Full / 80% / 50%.
  - **Storage unit:** Mode Take & give / Only take / Only give / Off (its arm and belts; your hands can still put
    anything in and take it out); takes in Anything / Ore only / Blocks only; priority; Contents opens its column.
  - **Storage yard:** the same modes and priority, on its computer.
  - **Lift:** send the cage to any stop; wait where it stopped, or go back to the surface after 20 s idle.

  Settings are saved and move with a piece; the defaults work as before. The design is in
  [docs/design/equipment-screens.md](docs/design/equipment-screens.md).
- **Reactors.** A small reactor (SMR, 3 × 3 m, 100 kW, in the kit) and a big reactor (16 × 8 m, 1000 kW) give power day
  and night through the power lines, wired at a mast like a solar array.
  - **Fuel:** 1 kg fuel canisters, loaded at the reactor's screen (Load fuel) from your backpack. 1 kg runs the SMR a day
    at full power; the locker starts with 5 canisters.
  - **Heat:** no water. The radiators shed the heat under open sky. Covered (in a room, under a roof, underground), a
    reactor heats with its load; at 450 °C it shuts itself down (SCRAM). Start it again from its screen at 300 °C or
    under, and set its Most power so its radiators keep up.
  - **The big reactor** arrives in the kit once the base has made 10 kg of fuel.
- **Enricher.** Makes reactor fuel from uranium ore (near granite faults, along sandstone redox fronts): its arm gathers
  uranium lumps within 5 m, and it takes them from the hold too. It makes 2 kg of fuel a tonne at up to 5 kW into a
  shared 50 kg tray; Take fuel at its screen fills your backpack with canisters. The design is in
  [docs/design/reactors.md](docs/design/reactors.md).
- **Solar rows.** A solar array aimed within 3 m of the end of another array's row snaps into line beside it, edge to
  edge and turned the same way, and a cable on the ground joins their feet (you step over it). The panels in a row are one
  array: one pole near any of them powers the lot, and only the first panel keeps a screen, showing the whole row's power
  and switching all of it on or off. Touching panels may step up or down at most 0.7 m. Taking a panel back from the
  middle splits the row in two. Rows are found from where the panels stand, so saves are unchanged. The design is in
  [docs/design/solar-rows.md](docs/design/solar-rows.md).
- **The build bar.** B opens build mode with a bar of four groups (Power & light, Machines, Moving things, Rooms)
  and, under it, the pieces of the group under the selector. The mouse wheel slides the selector, a left click goes into
  a group or chooses a piece, and a right click goes back. You keep walking while choosing, and the ghost shows the
  piece under the selector. Once chosen, the bar folds to one cell and the clicks place. No number keys. The design is in
  [docs/design/build-menu.md](docs/design/build-menu.md).
- **Conveyor belts.** The kit carries 100 m of belt. Belt (Moving things on the build bar) lays one metre per click, aimed like a
  block and pointing the way you face (the wheel or R turns it); X takes a metre back and drops whatever rides on it.
  On ground that only partly fills a cell it rests on top of that ground, which stays. Each metre continues to the one
  ahead at the same height or one block up or down; where two metres meet the belt is at the higher of the two, so a
  step is a ramp on the lower metre and a dip is bridged level (a ramp needs a clear cell above it). Blocks and ore ride at 1 m/s, a metre apart, and queue at a run's end. F on
  an aimed block or ore lump within 4 m of a belt puts it on the nearest metre of the nearest belt (or the next free one
  back up that run): it hops over in an arc and rides. The arm that reaches a run's end takes things off it: the builder's first, then the loading port's own arm (into the hold,
  while there is room), then the nearest storage unit. A storage unit by a run's start puts on the blocks the
  builder's queue needs; the builder puts finished bricks on a run when their job is set to Belt, or by itself when a
  belt leads from it to a store, unless you chose Tray (the Tray / Belt switch on each recipe card on its screen; click a
  queued picture to flip it). Machines, hatches and blocks keep off
  belts, and the block under a belt can't be dug. Belts and their riders are saved with the base. The design is in
  [docs/design/logistics.md](docs/design/logistics.md), section 4.
- **Solid things.** The lander (body, legs and pads), the mule (tracks and bed), every arm (post, beams and claw) and
  each lift's tower (legs and beams; the cage's open sides stay open) stop you, the mule and the camera in their real
  shape: walk between the lander's legs, duck under a beam, stand on the mule's bed and ride it.
  - **Arms and the mule push you aside** as they work or drive. If a push would put you into rock or anything solid,
    the arm or the mule waits until you move. An arm waits for the mule; the mule goes round arms or waits.
  - **Belts carry what stands on them:** you (at your walk plus the belt's speed), the mule, and anything you drop on a
    belt. Blocks and ore become riders (one waits on a taken metre until it frees); tools slide to the end and fall
    off. Upright belts carry only riders.

  The design is in [docs/design/solid-things.md](docs/design/solid-things.md).
- **Surface decor.** The ground carries 3 to 30 times as much decor as before, in fifteen kinds that fit each world:
  rocks and pebbles everywhere, meteorites, crystal geodes, ice boulders and ice spikes, wind pillars, basalt columns,
  gas vents, impact glass, iron concretions, sulfur crust, salt-stained ice, crags of layered rock, lava bombs, and old probe wrecks.
  - **Every piece its own shape.** Each piece is grown from its own number: a lumpy faceted outline, its surface
    (cracks, bands up a wind pillar, pits in a meteorite, frost streaks, crystals in a geode) and how it is made up
    (2 to 6 basalt columns, a fan of ice blades on a mound, a probe with or without its wing and antenna, clumps of
    concretions). Each area about 60 m across has a theme per kind (tall and slender or squat columns, angular or
    rounded rocks, more or fewer blades), so neighbouring pieces look related and areas differ. Within 48 m every piece
    is drawn unique; further out pieces use 100 themed shapes per world at the same place, size and colour.
  - **Mountains look like mountains.** About as much decor as elsewhere, but shaped by the mountain it sits on:
    scree of small sharp stones on slopes steeper than 25°, talus of big angular blocks heaped at the foot of steep
    faces, crags and rock ribs of layered rock standing out of the slopes, and big boulders perched on ridges and
    summits. Each kind has its own look: volcanoes and calderas are strewn with lava bombs and cinder; ridges, blades
    and spires get crags and scree; mesas and plateaus get layered slabs and cap blocks on their rims; fault cliffs
    have fallen blocks within 15 m of their foot. Any other ground steeper than 25° (crater walls, canyon sides) gets
    scree and crags. The design is in [docs/design/mountain-decor.md](docs/design/mountain-decor.md).
  - **Solid.** Every piece of 0.3 m or more has its real shape for you, the mule, the camera and building. You walk
    over pebbles, go round or climb boulders, and rocks of 0.25 to 0.6 m roll aside when you walk into them. On a
    slope a kicked rock rolls on down: it speeds up on ground steeper than about 23° (up to 8 m/s), glances round
    pieces its own size, and stops where the ground levels out, against a boulder much taller than itself, a wall, a
    building, the mule or you. On a mountainside that can be tens or hundreds of metres; it knocks nothing else loose.
    Up to 24 rocks roll at once. The mule routes round anything over 0.5 m.
  - **Break it, with anything.** Every piece breaks: it crumbles away and leaves its parts on the ground where it
    stood, blocks of its material and, for some kinds, an ore lump (meteorites give iron-nickel and nickel, geodes
    quartz and gems, ice gives water ice), to pick up like dug blocks. The laser cuts one piece (harder pieces take
    longer with a weaker laser; any laser breaks a meteorite or geode); a charge breaks every piece in its blast and
    keeps about half the lumps; the borer grinds what it touches; the vehicle crushes pieces up to 1 m and grinds taller
    ones. A broken gas vent stops its vent tap ("No gas: the vent is broken") and grows back after 30 minutes of time on
    the planet, as soon as nobody stands on it.
  - **Read it.** Aim at a piece and the visor names it and what it hints at below. The survey helmet adds where.
  - **Search old probes.** Press E beside a wreck once: a battery pack, charges, and sometimes a Laser 2 or 3 or a
    better helmet.
  - **Vent tap.** A new machine (Machines group) that stands only over a gas vent and fills the base's water store at
    8 kg an hour, like a water extractor with no ice to haul. Every landing area on the giant and the ice moon has 2
    vents within 130 m.
  - You can't build over decor taller than 0.6 m, vents or wrecks; smaller decor is hidden under what you build.
    Broken, rolled and searched decor and broken vents are saved. The designs are in
    [docs/design/surface-decor.md](docs/design/surface-decor.md) and
    [docs/design/procedural-decor.md](docs/design/procedural-decor.md).
- **Ordering from the capsule.** Seated in the capsule, the dash's Base stores screen (between Hold and Life support)
  shows your storage units and open orders; click it to open its panel. Each unit is a column of pictures of what it
  holds; click a picture to order one to the hold, Shift-click for five (topped up to what the unit has), right-click
  for one less, right-click an order line to cancel it. A unit whose arm reaches no belt run ending at the loading port
  is greyed ("No belt to the port"), and an order that wouldn't fit the hold's free room is refused. The unit's arm puts
  each ordered block or ore on that run, the port's arm lifts it into the hold, and each line counts what is aboard and
  on the belt, waiting while the hold is full. Orders are saved with the base. The design is in
  [docs/design/logistics.md](docs/design/logistics.md), section 5.
- **Light underground.** Daylight fades with every metre of the way in from the open sky, down a shaft or along a
  tunnel: half at 6 m, none 12 m in. Where no light reaches it is pitch black, and only the helmet lamp, the laser and
  blasts show anything. The ground, blocks and everything on them (machines, belts, drops, the mule, your figure) are lit
  this way; the cockpit and the x-ray view are not. The light is a grid of 1 m cells around you, read by every shader
  from one 3D texture. The design is in [docs/design/mine-light-power.md](docs/design/mine-light-power.md), section 1.
- **Power lines and lamps.**
  - **Building:** the Power & light group on the build bar places a power pole, a battery, a wall lamp and a pole lamp.
  - **Poles and brackets:** a pole stands on a floor; with no floor below it is a bracket on the wall, so you can wire
    down a shaft.
  - **Wires:** wires join themselves from a new pole to the nearest pole or source access point of each other network
    within 10 m. They can't pass through ground, blocks or anything built, and nothing can be built where a wire runs.
  - **Getting power:** a lamp, generator or extractor within 5 m of a pole of a network with a source is powered.
  - **Shortages and batteries:** when power runs short, the users furthest along the wires go off first. Batteries
    (20 kWh) store spare sun.
  - **Lamps:** lit lamps light 6 m of mine through open space. A pole's floor and a fixture's wall can't be dug until it
    is taken back.
  - **Power screen:** the hatch's power screen lists each network.
  - **Old saves:** they keep their machines powered until the first pole is built.

  The design is in [docs/design/mine-light-power.md](docs/design/mine-light-power.md), section 2.
- **Upright belts.**
  - **Building:** Upright belt (Moving things) puts an upright belt metre on a floor. Click the top of one to add another above it.
  - **Moving things up:** a column carries blocks and ore straight up at belt speed, one to a metre. It is fed at the
    bottom by a belt running into it or by an arm.
  - **The top:** riders tip out onto the belt one cell up and in front of the top metre; with no belt there the column
    backs up. The cell they tip out into stays clear.

  The design is in [docs/design/mine-light-power.md](docs/design/mine-light-power.md), section 3.
- **The lift.**
  - **Laying:** Lift (Moving things) and one click on a shaft's floor lays a lift straight up to the first floor open to the sky.
  - **Stops:** the lift stops at the bottom, the top, and every tunnel that opens onto the shaft.
  - **Riding:** E at a stop calls the 1 m cage. E inside it opens a panel of stops ("Surface", "−7 m", …). The cage
    moves at 2 m/s and carries you, and any blocks, ore or tools lying in it.
  - **Power tower:** a 5 m steel tower stands over the top of its shaft. A wire runs into the socket on the tower, as
    into a solar array's mast: when the lift is built it joins the nearest pole or source of each network within 10 m,
    and a pole built later within 10 m joins it. It has power only through that wire. It uses 3 kW while moving.
    Without power it stays put and says "No power", or "Not enough power" when its line gives too little. Lifts in old
    saves get their wire when the save loads. The design is in
    [docs/design/lift-power-tower.md](docs/design/lift-power-tower.md).
  - **Safety:** you are held in while it moves. Nothing can be built in its shaft, and X won't take it back through rock.

  The design is in [docs/design/mine-light-power.md](docs/design/mine-light-power.md), section 4.
- **Moving and taking back pieces.** In build mode, the machine, hatch, belt metre, pole, lamp or lift you point at
  glows with its name and the keys. X takes it back into the kit; a storage unit must be emptied first. M picks it up
  with everything it holds. Its ghost follows your aim, the wheel or R turns it, and a click sets it down, its wires
  joining up again there. Right-click or Esc puts it back where it was. The design is in
  [docs/design/edit-and-big-lift.md](docs/design/edit-and-big-lift.md).
- **The big lift.** Big lift (Moving things) is laid like the lift but in a 2 × 2 shaft. It has a 2 × 2 cage with room for
  you, big loads and the mule. A mule following you boards with you and steps off where you arrive. It uses 5 kW while
  moving, all one battery gives, so lamps on the same line can leave it short ("Not enough power").
- **The network.** Each second the solar arrays give power, the generator runs first and the extractor takes ice from
  the hold with what is left. The base holds up to 2 t of water and 200 kg of oxygen, and its oxygen tops up the
  lander's first.
- **Saving.** The base is saved per planet; placed blocks are saved as dug blocks are. A base from base part 1 loads
  with its habitat, corridor and airlock removed and their cost paid back into the hold.

## Planet viewer

Run `npm run dev` and open http://localhost:5173/viewer.html.

The left column lists the blobs in `./planets`. To open a blob someone sent you, drop the `.planet` file onto the page. The underground unpacks after the planet opens, and the status line shows how far it has got. Section and Depth slice stay disabled until it finishes.

The viewer has four tabs:

- **Map:** a top-down map. Its layers are height shading, landing areas, the richest ore below each 4 m column, bedrock geology (the first solid rock under the loose surface), slopes over 22°, alteration halos, landforms and player edits. The **Landforms** layer outlines each landform and labels it, coloured by kind: built, cut or raised. Click a landing area or any point to see a drill log of the rock layers and ore under it, with buttons for a 3D view and a section.
- **Section:** click two points on the map to cut a vertical slice through the ground between them, down to 500 m. Thin layers would be hard to see at true scale, so the vertical scale is stretched up to 4 times, and the bar shows the factor.
- **Depth slice:** shows the ground at a fixed depth below the local surface. A slider sets the depth from 4 to 500 m.
- **Table:** sortable tables of the ore and the landing areas.

Section and Depth slice have three modes:

- **Rock:** the rock type
- **Ore:** ore by tier and grade
- **Hazards:** gas, water, open caves and fractured rock

Hover over either view to see a card with the rock, depth, ore and grade, hazards, the drill tier needed and the temperature. The card, and the line under the map, also name the landform under the cursor.

The inspector on the right shows the planet's type, seed and generator version, its resources and geology, a **Landforms** list with how many of each kind the planet has, and its landing areas.

The 3D view covers 300 m around the selected point. The ground is drawn from what it is made of: each material has its own colour and surface pattern (gravel, sand ripples, lava blocks, salt polygons, rock layers, ice), loose regolith takes a tint from the rock under it, and edges between materials are ragged rather than straight. Rocks, small craters, the sky, haze and sun shadows are set per planet type. Boulders gather on fresh crater rims, thinning with distance and with the crater's age, and cover talus slopes. The asteroid's horizon curves away because the body is small. Turn on **Ghost ground** to see buried ore as boxes.

**Quality** in the 3D view's top bar switches between High and Low, and the choice is remembered. Low draws rocks within 150 m instead of 300 m, skips rocks under 0.8 m, and uses a smaller shadow map. The rendering code lives in `src/render/`, so the game can reuse it; [docs/design/look.md](docs/design/look.md) describes it.

**Generate new** builds a planet in a background worker, so the page stays responsive. In the browser this can take a minute or two. `npm run gen` is faster.

To open a blob directly, use `viewer.html?blob=storm-1002`.
