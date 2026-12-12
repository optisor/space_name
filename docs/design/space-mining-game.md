# Space Mining Game: Design

Date: 2026-12-04
Status: draft for review
Working title: **Deepcore** (placeholder, easy to change)

## 1. Vision

An endless, procedurally generated space game in low-poly 3D that runs in a web browser. You orbit planets in a mothership, fly the landing yourself, carve down into the ground to find buried ore, and survive on oxygen, water and food. You build bases you can walk around inside, trade and manufacture at trade posts, and jump to new star systems where rarer worlds wait.

The feeling we want: "one more dig". Every trip down is a small risk with a clear payoff, and every upgrade lets you reach something you couldn't before.

### Core loop

```
Mothership in orbit
  → pick a planet → descend and land it yourself (skill)
  → step out → scan → carve down to buried ore (time pressure: oxygen)
  → haul to lander or base → expand the base to stay longer
  → take off past escape velocity → dock with the mothership
  → sell and manufacture at a trade post → upgrade
  → jump to the next star system → harder worlds, rarer ore
```

### Design pillars

1. **Landing is a skill.** The best finds are on worlds that are hard to land on: high gravity, wind, rough ground, tiny flat spots. Upgrades make them possible but never trivial.
2. **The good stuff is underground.** The surface only gives hints. You carve the terrain to get to it.
3. **Time is the limit.** Oxygen outside; oxygen, water and food overall. Bases stretch how long you can work.
4. **Endless but not random noise.** Everything comes from seeds, so a star system or planet is the same every time you visit, and your digging stays.

## 2. Decisions made during brainstorming

| Topic | Decision |
|---|---|
| Genre and view | Space exploration in full 3D, low-poly, flat-shaded |
| Platform | Web browser, no install |
| Landing | Player-flown thruster landing with a chase camera (playable prototype approved) |
| Places to land | Planets, moons, asteroids and special objects, each with its own gravity, wind, terrain and loot |
| Digging | Smooth terrain carving (No Man's Sky style), not blocks. Mines go down to 500 m with four tools bought as upgrades: hand laser, shaft borer, mining vehicle and charges |
| Underground | A real generated volume: rock layers, ore veins and bodies, caves and hazards from real geological processes ([underground-geology.md](underground-geology.md)) |
| Ore | Part of the rock, formed where real ore forms. Outcrop colours and rust stains hint at it, and the scanner shows it through the rock |
| Takeoff | Ends when escape velocity is reached, followed by a docking animation with the mothership |
| Survival | Oxygen, water and food. Outside you only have your suit tank. Inside the base you use base air, food and water |
| Base | Modules placed on the surface. You walk around inside in 3D. Expanding increases how long you can stay |
| Travel | The mothership jumps between star systems on a galaxy map. The lander goes down to a planet you pick |
| Crafting and economy | Basic crafting on the spot, depending on the equipment you carry. Advanced manufacturing and selling at trade posts |

Prototype artifacts that show the approved feel (for reference while building):
- 3D landing: "3D Landing Test"
- Carving, scanning and docking: "Dig and Dock Test"
- Base proposal: "Base and Survival"

## 3. Technical approach

- **Language and tools:** TypeScript, Three.js (current release, ES modules), Vite for the dev server and build, Vitest for tests.
- **Run:** `npm install`, then `npm run dev`, then open the local URL in a browser.
- **Rendering:** WebGL through Three.js. Flat-shaded low-poly look comes from non-indexed geometry (each triangle has its own normal). Vertex colours, no textures in milestone 1.
- **Heavy work off the main thread:** terrain density sampling and meshing run in a Web Worker so the game keeps a steady frame rate while you dig.
- **Determinism:** one seeded random generator and seeded noise functions. The same seed always gives the same galaxy, system, planet, terrain and ore.
- **Planet blobs:** each planet is generated once, surface and underground, and stored as a binary blob (section 5.16 and [underground-geology.md](underground-geology.md)). The game downloads the blob when you arrive and plays from a local copy. A viewer page can open any blob.
- **Saving:** IndexedDB in the browser. It stores the current planet id, terrain edits, mined lumps, inventory, positions and progress. Planet blobs themselves are never modified by play.

### Code structure

```
src/
  main.ts              starts the game, owns the main loop
  core/                game state machine, input, time, event bus, random numbers
  world/
    noise.ts           seeded value noise and fbm
    planet.ts          planet type and parameters from a seed
    terrain/           density field, chunk store, edits, mesher worker
    ore.ts             ore lump placement and data
  player/
    lander.ts          flight physics, landing check, takeoff
    astronaut.ts       on-foot movement, jetpack, collision
    camera.ts          chase camera and on-foot camera with collision
  mining/
    tool.ts            aiming, carving, mining ticks
    scanner.ts         scan pulse, buried ore display
  inventory/           backpack, lander hold, resource definitions
  scenes/              docking cutscene, mothership model
  ui/                  HUD (DOM overlay), messages, menus
  save/                IndexedDB save and load
  data/                planet types, resources, tuning numbers (plain data files)
tests/                 Vitest unit tests
```

Each unit has one job and a small interface. Tuning numbers (gravity, thresholds, rates) live in `data/` so balancing doesn't mean editing logic.

## 4. Milestones

1. **Planet core** (detailed in section 5): one planet at a time, landing, on foot, carving, scanner, ore, inventory, escape velocity and docking cutscene, saving. Built in three parts: the digging engine ([digging-engine.md](digging-engine.md)), then flight, then on foot.
2. **Survival and base** (section 6.1)
3. **Mothership and travel** (section 6.2)
4. **Economy and crafting** (section 6.3)
5. **Polish** (section 6.4)

Each milestone gets its own implementation plan and ends with a playable build.

## 5. Milestone 1: Planet core

### 5.1 Goal

A complete planet visit: arrive above a planet, land it yourself, walk out, scan, carve down to buried ore, haul it back to the lander, take off, reach escape velocity, and watch the lander dock with the mothership. Then pick a new planet (from a simple list for now) and do it again. Progress is saved.

### 5.2 Not in milestone 1

Base building, water and food, trade posts, credits, crafting, galaxy map, mothership interior, sound. These belong to later milestones.

### 5.3 Planets

A planet is generated once from a seed and a **type** that sets its parameters, then stored as a blob (section 5.16). Milestone 1 ships the four types from the prototypes:

| Type | Gravity (m/s²) | Wind (m/s²) | Terrain height (m) | Terrain scale | Look |
|---|---|---|---|---|---|
| Calm moon | 1.6 | 0 | 11 | 1/70 | grey, black sky, stars |
| Storm world | 3.8 | 2.6 gusts | 16 | 1/60 | purple, dense fog, blowing dust |
| Asteroid | 0.6 | 0 | 26 | 1/38 | brown, black sky, very rough |
| Heavy giant | 7.0 | 0.8 | 30 | 1/55 | orange haze |

Each type also defines its palette (four surface colours plus two rock-layer colours) and its three resources (common, uncommon and rare), for example Iron, Silicon and Moon glass on the calm moon.

A planet is a 4 × 4 km surveyed area. Beyond its edge the ground continues as a flat, empty plain and the HUD warns that you are leaving the survey area. Each planet has 3 to 8 **landing areas** of different difficulty, each with a flattened pad and a beacon. On arrival you choose which one to fly to.

### 5.4 Terrain

> **Replaced** by [underground-geology.md](underground-geology.md) sections 4 and 6: the ground is a 4 m voxel volume under the 2 m surface grid, built into 32 m chunks sampled every 1 m, with digging stored as per-chunk voxel grids and no 60 m depth limit. The points below are kept for the parts that still apply (mesher, colours, horizon).

- **Density field:** `density(x, y, z) = height(x, z) − y`, combined with carving edits as `min(density, distance_to_edit_centre − edit_radius)`. Positive means solid rock.
- **Height:** read from the planet blob's height grid (2 m spacing, bilinear between samples). The generator builds it from 4-octave fbm value noise scaled by the planet type, with every landing pad smoothly flattened.
- **Chunks:** 16 × 16 × 16 cells with 1.5 m cells (24 m per chunk). Chunks load within about 120 m of the player and unload beyond about 160 m. Only chunks that cross the surface, or contain edits, are meshed.
- **Mesher:** naive surface nets. Each chunk samples one cell of margin on each side so neighbouring chunks join without seams. Each edge is owned by exactly one chunk.
- **Colours:** surface triangles are coloured by height from the palette. Triangles deeper than about 1 m below the original surface use alternating rock-layer colours every 2.5 m, so carved walls show strata. Brightness jitter comes from a hash of the triangle position, so colours don't flicker when a chunk is re-meshed.
- **Horizon:** a low-resolution height-only mesh out to about 600 m, plus fog, so the world doesn't end visibly.
- **Edits:** each carve is a sphere (centre and radius). Edits are stored per chunk and also applied to that chunk's sampled carve grid, so re-meshing is fast and point queries (for physics) can check nearby spheres.
- **Depth limit:** carving stops about 60 m below the original surface.

### 5.5 Lander flight and landing

- **Controls:** Space thrusts. W/S and A/D (or the arrow keys) tilt forward/back and left/right. Q/E turn. With no tilt input the ship slowly levels itself.
- **Physics:** thrust pushes along the ship's up direction with acceleration `max(5, gravity × 2.4)`. Gravity and wind act every frame. Fuel burns while thrusting.
- **Safe landing:** down speed under 3.5 m/s, side speed under 2.5 m/s, tilt under 14°, and ground slope under 22°. Contact is checked at four leg tips and the body.
- **Crash:** the ship breaks apart, you lose a quarter of the lander hold, and you retry from the arrival point above the planet.
- **HUD:** altitude, down speed, side speed and tilt (green when safe, red when not), fuel, direction and distance to the pad, and ground slope below 25 m. A ring on the ground and a drop line show where you'll touch down.
- **Arrival:** each visit starts about 46 m above the ground, about 60 m from the pad, drifting toward it.

### 5.6 On foot

> **Replaced** by [on-foot.md](on-foot.md): first person with a shoulder view, backpack slots, a 600 s tank, slow suffocation and permanent crew deaths instead of a rescue drone.

- **Step out and board:** E, when landed or within 5 m of the lander. Boarding unloads the backpack into the hold and refills the suit tank.
- **Movement:** W/A/S/D relative to where you're looking. Shift runs. Space jumps; holding Space in the air uses the jetpack, which recharges on the ground.
- **Look:** click the view to lock the mouse (Esc frees it). If the browser refuses pointer lock, dragging with the mouse looks around. Touch devices drag to look and use on-screen buttons.
- **Collision:** the astronaut collides with the density field. Blocked at head height means a wall. Small steps are climbed. Falling uses planet gravity. Ceilings stop upward movement.
- **Camera:** over the shoulder. It pulls in when terrain would block it, so it works in tunnels.
- **Suit oxygen:** a simple tank (150 s in milestone 1). It drains outside and refills in the lander. If it runs out, a rescue drone carries you to the lander and you drop your backpack. Milestone 2 replaces this with the full survival system.

### 5.7 Digging and ore

> **Replaced in part** by [underground-geology.md](underground-geology.md) sections 6.3 and 6.4: ore is part of the rock (cells with a grade) instead of lumps, pebbles are removed, and the hand laser is joined by the shaft borer, mining vehicle and charges. The laser's feel below still applies.

- **Tool:** hold the left mouse button (or F) to fire a laser at the crosshair, up to 7 m away. Every 0.11 s it carves a 1.3 m sphere just past the hit point. Sparks use the colour of the material being cut.
- **Ore lumps:** clusters of glowing crystals buried in rock. Placement comes from the planet seed:
  - About 18 lumps per 100 m radius around the arrival area, then more as you explore farther.
  - Rarity rises with distance from the pad and height on rough ground. The top few lumps are rare, the next several uncommon, the rest common.
  - Depth: common 1.2 to 3 m, uncommon 3 to 6 m, rare 6 to 11 m.
  - Units per lump: common 8 to 12, uncommon 5 to 8, rare 3 to 5.
- **Mining:** carving next to or into a lump mines it. Each unit takes 0.4 s (common), 0.8 s (uncommon) or 1.5 s (rare). The lump shrinks as units are taken and disappears when it's used up.
- **Hints:** small pebbles in the ore's colour sit on the surface above each lump. There are fewer for rare ore. Pebbles disappear when the ground under them is carved.

### 5.8 Scanner

- R sends a pulse from the player (or the lander, so you can scan from the air) out to 60 m.
- Lumps it reaches show as wireframe outlines through the terrain for 15 s, labelled with name, distance and depth.
- A summary message reports how many rare, uncommon and common lumps are nearby.
- Cooldown is 3 s.

### 5.9 Inventory

- **Backpack:** 20 units. Mining stops with a message when it's full.
- **Lander hold:** 60 units. Boarding the lander unloads the backpack into it.
- **Mothership bay:** unlimited in milestone 1. Docking moves the whole hold into it. Milestone 4 adds selling.
- Every resource has a base value (common 4, uncommon 12, rare 60), shown as a running total.

### 5.10 Takeoff, escape velocity and docking

- While flying, an escape-velocity bar shows `altitude above ground ÷ 150 m`.
- Reaching 150 m while climbing faster than 3 m/s ends the flight.
- **Docking cutscene (about 7.5 s):** the mothership appears above. The lander arcs up under it and rises into the docking bay, the bay ring turns green, the sky fades to space, and the camera moves to a side view. Controls are disabled.
- Afterwards a panel shows what was unloaded and offers **Fly down again** (same planet, edits kept) or **New planet** (simple list of seeded planets until milestone 3 adds the galaxy).
- The lander refuels while it's landed and at the mothership.

### 5.11 HUD and controls

- A DOM overlay on top of the canvas. Pixelify Sans for HUD text, Work Sans elsewhere.
- **Panels:** flight instruments (in the ship), suit oxygen, jetpack and backpack (on foot), planet name and gravity, fuel, hold value, direction arrow to the pad or lander, context hints, short pop-up messages, and labels over scanned ore.
- **Touch:** a D-pad and action buttons (thrust or jetpack, dig, scan, board) when the device has a touch screen.
- All key bindings are in one table in `data/` so they can be changed later.

### 5.12 Saving

- Saves automatically on landing, boarding, docking, and every 30 s while on foot.
- **Stored:** current planet seed and type, lander and astronaut state, inventories, and terrain edits per planet. Digging is stored as compressed per-chunk voxel grids ([underground-geology.md](underground-geology.md) section 6.5), so it persists between visits.
- **Load:** on start, load the save if one exists, otherwise start fresh. If the save is corrupt or from an incompatible version, keep a backup copy, start fresh, and say so on screen.

### 5.13 Error handling

- **No WebGL:** show a clear message instead of a blank screen.
- **The worker fails or times out:** fall back to meshing on the main thread (slower but works) and log it.
- **IndexedDB unavailable** (for example private mode): the game runs without saving and says so once.
- **Physics safety:** cap the frame time at 50 ms so a pause or tab switch doesn't launch the player through the ground.

### 5.14 Testing

Automated tests (Vitest) for logic that doesn't need a browser:
- Noise and the seeded random generator give the same output for the same seed.
- Planet generation from a seed is deterministic.
- **Mesher:** a closed carved hole gives a watertight mesh (every triangle edge is shared by exactly two triangles), and neighbouring chunks share their boundary vertices exactly.
- Carving: density inside a carved sphere is negative.
- Landing evaluation: given speed, tilt and slope, returns the right outcome and message.
- Ore placement is deterministic, and rarity follows the depth and distance rules.
- Inventory: limits, unloading, and crash loss.
- Save and load round trip, including terrain edits.

Plus a browser smoke test with Playwright and headless Chrome. It loads the game, checks there are no console errors, runs a scripted land, dig and dock sequence, and saves screenshots for a quick visual check.

Manual playtest checklist per milestone (written in the plan), covering how each of the four planet types feels.

### 5.15 Performance targets

- 60 frames per second on a mid-range laptop with integrated graphics, at 1080p.
- Re-meshing one chunk after a carve takes under 5 ms in the worker, and a carve shows on screen within 2 frames.
- First playable frame within 3 s of opening the page.

### 5.16 Planet blobs, stores and the viewer

> **Blob format version 2, geology and the underground viewer** are in [underground-geology.md](underground-geology.md) sections 5, 7 and 8. The stores and the viewer layout below still apply.

**Generator** (`src/planetgen/`). Pure TypeScript with no browser or Node dependencies, so the same code runs in a command line (`npm run gen -- --type storm --seed 48213`), in the viewer's "Generate new" button, and in the dev game when it asks for a planet that does not exist yet. Same seed, type and generator version → identical blob. Steps:

1. **Height grid:** 2001 × 2001 samples, 2 m apart, covering x and z from 0 to 4000 m.
2. **Landing areas:** 3 to 8, at least 400 m apart and 150 m from the edge. Each gets a name, a flattened pad (radius by difficulty) blended into the terrain, and a difficulty from easy to very hard. Difficulty comes from pad size, the slope of the ground around it, the height (wind is stronger up high on windy worlds) and how rough the approach is.
3. **Ore:** lumps placed over the whole planet at a density set by the planet type. Rarity rises with distance from the easiest landing area and with height on rough ground. Depth, units and pebble counts per tier as in section 5.7. No lump within 6 m of a pad.
4. **Stats:** height range, lump counts per tier, total value, and the lumps near each landing area.

**Blob format** (`.planet`). One gzip-compressed binary file:

| Part | Content |
|---|---|
| Header | Magic `DCPL`, format version, byte lengths of the three sections |
| Metadata | UTF-8 JSON: id, seed, type id, generator version, generated time, size, grid spacing, stats, landing areas |
| Height grid | Int16 heights in centimetres, row by row (z then x) |
| Ore table | One fixed-size record per lump: x, y, z (float32), resource index, tier, units |

Expected size is roughly 4 to 6 MB per planet. Surface pebbles are not stored: they are recreated from each lump's id when the planet loads. Decoding rejects an unknown magic or format version with a clear error.

**Blob stores.** One interface, `BlobStore { list(); get(id); put(id, bytes) }`, with these implementations:

- **Dev file store:** a Vite dev-server plugin serves `/api/blobs`, reading and writing `./planets/*.planet` (not committed).
- **Node file store:** used by the command line and tests.
- **Cloud blob store:** later; same interface, the browser only changes its base URL.
- **Local cache:** the game copies each downloaded blob into IndexedDB and plays from the copy, so a visit works offline once loaded.

**Ownership.** Planet blobs are read-only and can be shared by every player. Digging and mined lumps live in the player's save, keyed by planet id, so moving blobs to shared cloud storage later needs no format change.

**Viewer** (`viewer.html`, a second page in the same Vite project). Layout A from the viewer mockups, plus a table tab:

- **Left:** list of blobs from the current source (local files or cloud), search, "Generate new", drop a `.planet` file to open it.
- **Centre:** hill-shaded top-down map of the height grid, with pan and zoom, and layers for height shading, landing areas, ore by tier, slopes over 22° and player edits. A readout shows position, height and slope under the cursor.
- **Right:** planet stats, resources per tier, and details of the selected lump or landing area.
- **Table tab:** every lump and every landing area, sortable and filterable.
- **Open in 3D:** a fly-around view of the area around the selected point, built from the height grid.

## 6. Later milestones (outline)

These are designed in detail when we get to them. The decisions below are already made.

### 6.1 Milestone 2: Survival and base

- **Body needs:** water and food drain slowly everywhere (starting points: water about 12 minutes, food about 20 minutes of play). Oxygen drains from the suit tank only outside.
- **Inside the base:** you breathe base air, the airlock refills your suit, and you eat and drink from base stores.
- **Modules** (placed on the surface, snapped together): habitat dome, airlock, solar panel, battery, landing pad, oxygen generator (water and power → air), water extractor (ice and power → water), greenhouse (water and power → food), storage tanks, corridors, second habitat with workshop.
- **Walking around inside:** entering the airlock moves you into the base interior in 3D, with rooms and corridors between modules. You use things directly: bed (sleep, skip the night), food station, tank gauges, crafting bench.
- **Day and night:** solar panels give no power at night, so batteries matter.
- **Stay time grows with the base:** a starter base gives about 10 minutes, generators and an extractor about 25, and a greenhouse with storage makes it open-ended as long as ice is mined and power holds.
- **Failure:** an empty suit outside means you pass out and are carried in, dropping your backpack. An empty base means you must retreat to the mothership.
- **Building materials** come from mined ore (Iron, Silicon, Copper and so on), which links mining to building.

### 6.2 Milestone 3: Mothership and travel

- Walkable mothership interior with a bridge, cargo bay and docking bay.
- **Star systems from seeds:** a star, 3 to 8 bodies (planets, moons, asteroid belts, special objects such as derelicts or comets), and one trade post.
- From the bridge, pick a body. The lander descends to it, starting the landing.
- **Jump drive:** a galaxy map of nearby systems. Jumps cost jump fuel (mined or bought). Farther systems have harder worlds and rarer ore.
- More planet types: ice worlds (lots of water), volcanic worlds (heat), toxic worlds (suit damage) and so on.

### 6.3 Milestone 4: Economy and crafting

- **Crafting on the spot:** what you can make depends on the equipment you carry. A basic fabricator in the suit makes simple items (oxygen canisters, repair patches). Better equipment unlocks more recipes. Base workshops add more.
- **Trade posts** (one per system): selling at local prices, where rare ores fetch more where they're scarce. Advanced manufacturing turns raw ore and credits into upgrades and parts you can't make in the field.
- **Upgrades:** lander (thrust, fuel, legs, hold, stabiliser, landing radar), suit (tank size, jetpack, backpack), tool (dig speed and radius, harder rock), scanner (range, detail), base modules, mothership (jump range, cargo).
- Some top upgrades need rare ore, not just credits, so the best finds matter.

### 6.4 Milestone 5: Polish

Sound and music, more planet types, a settings menu (controls, graphics quality, mouse sensitivity), tutorial hints, and save slots.

## 7. Art direction

- Low-poly, flat-shaded geometry with vertex colours. A few strong colours per planet type.
- **Lander:** white body, vermilion band, cyan cockpit dome.
- **Astronaut:** white suit, vermilion backpack, cyan visor.
- **Mothership:** pale grey hull, red accents, orange engine glow, blinking lights.
- **Ore:** glowing crystals, brighter for rarer tiers. Rare ore pulses.
- **HUD:** dark translucent panels, Pixelify Sans, green for safe and red for unsafe, cyan for scanner and navigation.

## 8. Open questions (for later milestones)

- Exact survival rates and module costs (tuned by playtesting in milestone 2).
- Whether bases can be built on any planet type or need flat ground and a pad.
- Whether crew members exist (mentioned as a possible second-habitat feature).
- Damage and repair: whether the lander and suit take damage beyond crash loss.
