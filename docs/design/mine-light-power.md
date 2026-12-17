# Mines: light underground, power lines, lamps, upright belts and the lift

Status: written 2026-12-17 from the user's request: "the conveyors, we need the ability to lift things + we need the
ability to build lifts and lights + when we dig down the amount of light reaching the place needs to go down + the light
from the source needs to go down so the player needs to add more lights to a mine". The user answered two storyboards:

- `docs/storyboards/lifts-and-lights-mockup.html` (answers in `answers/lifts-and-lights.json`):
  - 1C: things go straight up both by upright belt and in the lift.
  - 2A: the lift is a cage for you, in a 1 m shaft.
  - 3A: the lift is laid like a belt, with a stop at every tunnel.
  - 4A: daylight fades with the way in.
  - 5A: no light means pitch black.
  - 6B: there is a wall lamp and a pole lamp.
  - 7B: lamps and lifts use the base's power.
  - Note: "we need power transmission logic, something like in Fallout 4".
- `docs/storyboards/power-lines-mockup.html` (answers in `answers/power-lines.json`):
  - 1A: power travels on wires between poles.
  - 2B: a lamp or lift is powered when it is near a pole.
  - 3B: you can build more sources.
  - 4B: on a shortage, the furthest things go off first.
  - Note: "we will add more power sources in the future, including subterranean ones, nuclear and futuristic when we
    add commerce. but for now each power producer must have a power access point that the wire connects to. Also, you
    cannot pull a wire through objects and build where a wire goes".

It builds on [logistics.md](logistics.md) (belts, kit, build mode), [base.md](base.md) (the base's power) and
[equipment.md](equipment.md) (the helmet lamp).

## The stages

Each stage is usable on its own and is built in this order.

| Stage | What it adds |
|---|---|
| 1 | Light underground: each open metre of ground gets a light level. Daylight fades with every metre of the way in from the open sky; with no light it is pitch black, and only the helmet lamp shows anything |
| 2 | Power lines and lamps: poles and wires, batteries, an access point on every source, the wall lamp and the pole lamp, shortage rules, the power screen |
| 3 | Upright belts: belt metres that carry things straight up a column, fed at the bottom, handing over at the top |
| 4 | The lift: a 1 m cage laid up a shaft like a belt, stopping at every tunnel, using power while it moves |

## 1. Stage 1: light underground

### Decisions

| Topic | Decision |
|---|---|
| Light grid | Every 1 m cell has two light levels from 0 to 1: **daylight** and **lamp light**. Rock cells take no light of their own |
| Open sky | Every cell whose middle is at or above its column's original ground height has full daylight (1) |
| Daylight fading (4A) | Daylight spreads from open-sky cells through open cells below the ground, one metre per step to the six cells sharing a face. Each step takes away `light.dayFall` (1/12), so daylight reaches 12 m along the way in, whether that way goes down a shaft or along a tunnel. A cell takes the brightest way in |
| Pitch black (5A) | A cell no light reaches is 0: the ground, blocks and things in it are drawn black. The camera's own lamp underground (today's dim "cave lamp") is removed. The helmet lamp, the laser's flash and blasts are real lights and still light everything they reach |
| What light changes | Sun and sky light on a surface is multiplied by the daylight level where it is. Lamp light adds warm light (`light.lampColor`) on top. The helmet lamp, laser and blast lights are not changed |
| What is lit this way | Everything drawn near you: the dug ground and blocks, machines, belts, drops, ground items, the mule, the lander, rocks and your own figure. Screens and markers drawn without lighting stay as they are |
| Built rooms | Above the original ground everything has full daylight, rooms of placed blocks included, for now |
| Unchanged | The sky, fog and background underground (the pit and cave looks), the x-ray view, and everything aboard the lander |

### How it works

- **The light grid** is a pure module, `src/voxel/light.ts`, with no Three.js. It fills a window of cells around you,
  `light.window` (128 × 64 × 128 m: 64 m either side, 48 m below your feet and 16 m above). It asks two questions of the
  world:
  - whether a cell is open: the ground's solidity at the cell's middle, with the block layer's dug and placed cells on
    top;
  - the original ground height of a column.
- **Daylight** is a breadth-first spread from open-sky cells, through open cells only, cut off at 0. It visits only open
  cells within 12 m of an opening, so its cost grows with the size of the mines, not with the window.
- **Lamp light** (stage 2) spreads from each lit lamp through open cells to all 26 neighbours. A diagonal step is allowed
  only when both cells beside it are open, so light never slips through a corner. Lamp light is `1 − distance / reach`,
  added across lamps and held at 1.
- **When it is worked out:**
  - The whole window is worked out when a visit starts.
  - When you move more than 16 m from the window's middle (8 m up or down), the window moves 16 m (8 m) that way,
    one axis a frame. It keeps the cells it still covers and works out only the newly covered cells, plus 12 m back
    into the kept ones.
  - Only the area around a change is worked out again:
    - When a block is dug or placed, the cells within 12 m of it.
    - When a lamp changes (stage 2), the cells within that lamp's reach.
  - The same happens when a piece of the underground finishes loading.
- **On the graphics card** the grid is one 3D texture of two channels, uploaded when it changes. Each shader reads it
  at the drawn point, moved half a metre out along the surface's normal, so a wall reads the open cell in front of it
  and light does not leak through a 1 m wall from the cell behind. Points outside the window read daylight 1 and lamp
  light 0.
- **Shaders:**
  - The ground already has its own shader patch (`injectTerrain`).
  - Every game object's material is patched once, when it is added (`addObject` → `curved()`), and the shared
    `ModelMaterials` cache, the mule, the lander, rocks and drops get the same patch.
  - The patch multiplies the directional and hemisphere lights by the daylight read, and adds lamp light. It does not
    add a light or a material during play.
- **Tuning** (`src/data/tuning.ts`, `light`):
  - `dayFall` 1/12
  - `window` {x: 128, y: 64, z: 128, below: 48}
  - `recentre` {side: 16, up: 8}
  - `lampColor` 0xffd9a0
  - `normalOffset` 0.5
- **Debug:** `debugLight(x, y, z)` returns the two levels at a point.

### Checks

- Unit tests of `light.ts` on small made-up worlds:
  - the levels down a straight shaft and along a tunnel;
  - a cell reached two ways takes the brighter;
  - a block placed in a tunnel's mouth darkens what lies behind it;
  - digging a new opening lights the cells near it;
  - the window moving keeps the levels of cells still inside it;
  - a lamp's light stops at rock and at diagonal corners.
- Real-GPU check on every world:
  - dig a 15 m shaft and a tunnel from its bottom;
  - read `debugLight` at the top, at 6 m and at the bottom;
  - screenshots in the shaft with the helmet lamp on and off;
  - the frame pace held while digging.

## 2. Stage 2: power lines and lamps

### Decisions

| Topic | Decision |
|---|---|
| Sources (3B) | The solar array (as now) and a new **battery**. Both are machines you build from the kit. More kinds of source come later; each will have an access point |
| Access point | Every source has an access point: a socket on a short mast at its side. Wires connect only to access points and poles. An access point acts as a pole for joining things (below) |
| Poles (1A) | A power pole stands on a floor, 2 m tall, with its wire point at the top. On a wall or ceiling, with no floor below, it is a bracket with its wire point in the cell's middle, so a shaft can be wired down. A pole takes its cell |
| Wires (1A) | When a pole is built, wires join it to the nearest pole or access point of each separate network within `power.wireReach` (10 m) with nothing in the way. A wire is a straight line between two wire points, drawn with a slight sag |
| Nothing in the way (note) | A wire cannot pass through ground, blocks, machines, belts, lamps or the lift. A new wire is not made if anything is in its way. Building anything (a block, machine, belt, lamp, lift metre) where a wire passes is refused: "A power wire runs there" |
| Removing | Taking a pole or source back takes its wires too. Everything that was powered only through it goes off |
| Digging | Digging ground does not cut a wire (wires only refuse things being built). The block under a floor pole or pole lamp cannot be dug; take the pole back first. A bracket's or wall lamp's wall can't be dug either; take it back first |
| Joining things (2B) | A lamp, the lift, or a base machine that uses power is joined when it is within `power.area` (5 m) of a pole or access point of a network with a source. The 5 m is measured straight, through rock |
| Networks | Each set of poles and access points joined by wires is a network of its own, with its own sources, batteries and users. Separate networks share nothing |
| Battery | It holds `power.batteryKWh` (20 kWh) and charges or gives out at up to `power.batteryKW` (5 kW). It starts empty. It charges from a network's spare power and gives out when the network needs more than its sources make |
| Shortage (4B) | When a network's sources and batteries cannot meet what its lamps and lifts need, users go off **furthest first**: the distance is measured along the wires from the nearest source's access point, plus the last straight step to the user. Off users come back on, nearest first, as soon as there is power for them |
| Base machines | The oxygen generator and water extractor keep today's order. They use whatever a network has left after its lamps and lifts, generators first, then extractors. Batteries charge from what is left after that. They must be within 5 m of a pole or access point of a network to get power |
| What uses power | Wall lamp and pole lamp, `power.lampKW` (0.1 kW) each while on. The lift, `power.liftKW` (3 kW) while moving (stage 4). Belts and upright belts use no power, as now |
| Lamps (6B) | **Wall lamp**: fixed to any block face (wall, floor or ceiling) of an open cell. It takes that cell, which you can walk through but not build in. **Pole lamp**: stands on a floor, 1.8 m tall, lighting from 1.6 m. Both reach `light.lampReach` (6 m) and light only while powered. An unpowered lamp's glass is dark |
| Power screen | The hatch wall's power screen lists each network: "Network 1: 4.0 kW in · 2.3 kW used · battery 12/20 kWh". It adds "3 lamps off: not enough power" when users are off, and "Not joined: 2 lamps" for users near no pole |
| In the kit | Poles 20, batteries 2, wall lamps 20, pole lamps 10 (`STARTER_KIT`), for now, like everything else in the kit |
| Build strip | Six new kinds go on the strip after Belt: Pole, Battery, Wall lamp, Pole lamp (stage 2), Upright belt (stage 3), Lift (stage 4). Keys 7, 8, 9, 0, − and = choose them, as 1 to 6 choose the first six |
| Saving | Poles, batteries, lamps and wires are saved with the base. Wires are saved as pairs of ends, so a loaded base has the same wires even if reach rules change. Old saves load with none of them and with today's machines on one network, joined by the access points of their solar arrays where in reach |

### How it works

- **`src/game/power.ts`** is pure. It holds the networks (wires as an adjacency list), their sources, batteries and
  users, and steps power each base tick:
  1. Supply is solar plus the batteries' discharge limit.
  2. Users are sorted by wire distance, and the furthest are cut until demand fits.
  3. Base machines take the rest.
  4. Batteries charge.
  It reports `{networks: [{inKW, usedKW, batteryKWh, off, unjoined}], on(userId)}`.
- **Wire placing** is in `base.ts`, beside `planBelt`:
  - `planPole` finds the cell and the floor or bracket form.
  - `wiresFor(pole)` finds the wires.
  - The sight test walks the wire in 5 cm steps against the solidity, the blocks and every built thing's shape.
- **Refusing builds on a wire:** every plan (`plan`, `planHatch`, `planBelt`, the block-place test in `DigSession`)
  checks the wire set: a box of the thing against each wire's segment.
- **Lamps** are light sources in the stage 1 grid. Each is added or removed when its power changes.
  - The grid needs its own lamp pass, `lampRegion(box)`. It zeroes the lamp channel in the box and spreads again every
    lamp whose reach meets the box.
  - It uses its own scratch distances, not the daylight ones, which later daylight work reads back.
  - It is called from `reset`, from both bands of a window move (a move slides the lamp channel too), from digs within
    `lampReach` of a lamp, and from a lamp turning on or off.
- **A known glow:** stage 1 left a faint glow, up to half a metre wide, along the dark side of a 1 m wall that has light
  on its other side. Fix it with lamps: a wall cell takes the least light of its open neighbours, not the most.
- **Drawing:**
  - Poles, brackets, batteries, access points and lamps are new models in `moduleModels.ts` from `ModelMaterials`.
  - A lamp's lit and dark glass are two materials made at the start of a visit.
  - Wires are one line mesh rebuilt when wires change.
- **Tuning** (`power`):
  - `wireReach` 10
  - `area` 5
  - `batteryKWh` 20
  - `batteryKW` 5
  - `lampKW` 0.1
  - `liftKW` 3
  Plus `light.lampReach` 6.
- **Debug:** `debugPower()` lists the networks and every user's state.

### Checks

- Unit tests:
  - network joining and splitting;
  - the sight test against ground, blocks and machines;
  - refusing a block, a belt and a machine on a wire;
  - joining by area through rock;
  - furthest-first cut and nearest-first return;
  - battery charge and discharge limits;
  - base machines using what is left;
  - old saves' one network;
  - save and load keeping the wires.
- Real-GPU check:
  - wire the 15 m shaft from stage 1 down from a solar array;
  - light the tunnel with lamps and read `debugLight`;
  - take a pole and see the tunnel go dark;
  - set a shortage and see the furthest lamps go off.

## 3. Stage 3: upright belts

### Decisions

| Topic | Decision |
|---|---|
| What (1C) | An **upright belt** metre is a belt standing in one 1 m cell. Riders go straight up, at the belt speed (1 m/s), one to a metre. Upright metres stacked in a column join into one climb |
| Facing | Each upright metre faces one of the four sides (the wheel or R turns it, as for belts). The column's facing is its top metre's |
| Feeding it | The bottom metre takes things from a belt whose front is its cell (a belt running into its side, at the same height), or from an arm putting onto it, like any belt's start |
| Handing over | A rider rises out of the top metre into the cell above it, then tips forward onto the belt in front of that cell (one cell up and one forward from the top metre). With no belt there, the rider waits at the top, and the column backs up |
| Laying | Pick Upright belt (key −) and click a floor to put one metre. Clicking the top of an upright metre puts one more above it. Each metre needs its cell clear, as a belt does, and stands on a floor or on another upright metre |
| Headroom | The cell above the top metre must be open (things tip out there) |
| In the kit | 30 metres |
| Saving | Upright metres are belts with an `up` mark, saved in the base's `belts` list |

### How it works

- A belt metre gets an `up` flag.
- `linkBelts` gains two cases:
  - an upright metre links to the upright metre above it;
  - the top metre links to the belt in front of it.
- A flat belt whose next cell holds an upright metre links into that metre's bottom.
- `BeltNet` paths for upright metres run from the cell's bottom middle to its top middle. The top metre's hand-over
  path bends over to the front edge.
- `beltView` draws a frame with buckets.

### Checks

- Unit tests:
  - linking in each direction;
  - a column fed from a belt;
  - an arm putting onto the bottom;
  - riders waiting at a top with nothing in front;
  - saving.
- Real-GPU check: ore riding up a 12 m column from a tunnel belt to a surface belt into the loading port.

## 4. Stage 4: the lift

### Decisions

| Topic | Decision |
|---|---|
| What (2A) | A cage 1 m square and 2.2 m tall, for you and what you carry. Blocks or ore dropped in it ride along. The mule does not fit |
| Laying (3A) | Pick Lift (key =) and click the floor at the bottom of a shaft. The lift is laid at once from there straight up through every open cell to one cell above the ground's surface; the ghost shows the whole run first. Every cell of the run must be open. The run is one lift, a frame of rails in each cell, with the cage starting at the bottom |
| Stops (3A) | The lift stops wherever a side of the shaft opens onto a floor you can step onto: an open cell beside the shaft with an open cell above it and ground below it, at the shaft's bottom, its top, and every tunnel in between. A tunnel dug later becomes a stop; one filled in stops being one |
| Calling | At each stop a call button stands on the shaft's side. E at it calls the cage |
| Riding | Standing in the cage, E opens a small panel with the stops, named by depth ("Surface", "−7 m", "−15 m"). Click one and the cage goes there at `lift.speed` (2 m/s). You ride on its floor; the cage has rails, no door, and keeps you in |
| Power (7B) | The lift uses `power.liftKW` (3 kW) while moving and must be joined to a network: its top cell within 5 m of a pole or access point, so a pole by the shaft's mouth powers it. Without power it stays where it is, and the panel and call buttons say "No power". It is a user for the shortage rule like a lamp |
| Shaft | The lift's cells are taken: nothing can be built in them, and blocks cannot be placed there. Digging into a lift cell from beside it is allowed (that is how stops are made) |
| In the kit | One lift, up to `lift.maxHeight` (40 m) |
| Saving | The lift is saved with the base: its cells, its facing and the cage's height. A cage saved mid-move loads at the nearest stop |

### How it works

- **`src/game/lift.ts`** is pure. It holds the run, the stops (worked out from the world when blocks change), the cage's
  height and its target, and steps the cage.
- **The cage is part of `BaseShape`.** Its floor and rails are solid at its current height.
- **`Player.update` gains a platform:** when the feet rest on the cage floor, the cage's move this frame is added to the
  player's. Drops and ground items resting in the cage move with it the same way.
- **The panel** is a small DOM panel like the stores panel.
- **Tuning** (`lift`): `speed` 2, `maxHeight` 40, `cage` {w: 1, h: 2.2}, plus `power.liftKW`.
- **Debug:** `debugLift()` returns the stops, the cage height and power.

### Checks

- Unit tests:
  - stops found from a made-up world, including a tunnel dug and filled later;
  - the cage moving to a stop and stopping;
  - no power, no move;
  - a save mid-move;
  - lift cells refusing blocks.
- Real-GPU check:
  - ride the lift from the bottom of the 15 m shaft to the surface and back;
  - carry a block in it;
  - cut its power and see it stop.

## Rules for all stages

- No new lights or materials during play. The light grid is a texture; lamps are light values, not lights.
- No allocation per frame in the light, power, belt or lift steps.
- Every behaviour number in `src/data/tuning.ts`.
- Pure modules (`light.ts`, `power.ts`, `lift.ts`) do not import Three.js.
