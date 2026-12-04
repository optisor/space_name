# Underground, Geology and Deep Mining: Design

This document replaces the thin-shell underground of the main design ([space-mining-game.md](space-mining-game.md), sections 5.4, 5.7, 5.12 and 5.16) with a real, generated volume you can mine down to 500 m. Where the two disagree, this document wins.

## 1. Goals

- The ground is really there. Every point under the surface has a rock type, and may have ore, a cave, gas, water or fractured rock, decided when the planet is generated and stored in its blob.
- Mines go deep: down to **500 m below the lowest point of the surface**. Depth is a main axis of progression, gated by rock hardness and by the digging tools you buy.
- Geology is as close to real as the planet's parameters allow. Ore, caves and hazards appear where real processes would put them, not where a random roll says.
- Everything stays deterministic: the same seed, type and generator version give the same planet, byte for byte. This is guaranteed within one JavaScript engine (V8: Node and Chrome). `Math.sin`, `Math.cos` and `Math.hypot` are not bit-exact across engines, so "Generate new" in Firefox or Safari may produce different bytes.

## 2. Decisions

| Topic | Decision |
|---|---|
| Depth | 500 m below the lowest surface point |
| Representation | A baked coarse voxel volume (4 m cells) in the blob, with fine 1 m detail added when chunks are built |
| Underground content | Rock layers by depth, ore veins and bodies, natural caves and hazards, all from real geological processes |
| Digging tools | Hand laser, shaft borer, mining vehicle and charges, all bought as upgrades |
| Hazard effects | Detected in this rework; gas clouds, flooding, cave-ins and heat damage come in a later milestone |
| Viewer | Section along a line, depth slice, and 3D cutaway block; fly mode through solid rock |
| Surface hints | Pebbles are removed. You read outcrop colours, rust stains above veins, and the scanner |

## 3. Planet parameters

Each planet type gives a range for every geological parameter. The planet's seed picks a value inside each range.

| Parameter | Meaning |
|---|---|
| Composition | rocky, iron-rich, icy or carbon-rich. Sets the basement rock and which ores can form |
| Age (billion years) | more layers, deeper regolith and more impacts on older worlds |
| Tectonic activity (0 to 1) | strength of folding and number of faults |
| Volcanism (0 to 1) | number and size of intrusions, lava flows and lava tubes, extra heat |
| Water history | none, ancient (liquid water in the past) or frozen (ice in the ground). Water gives sedimentary rock, karst caves, aquifers and old riverbeds |
| Impact history (0 to 1) | craters and impact breccia |
| Heat gradient (°C per 100 m) | how fast temperature rises with depth |
| Surface temperature (°C) | the starting point for the gradient |

Starting ranges for the four milestone 1 types (tuned later in `src/data/planetTypes.ts`):

| Type | Composition | Age | Tectonics | Volcanism | Water | Impacts | Heat gradient |
|---|---|---|---|---|---|---|---|
| Calm moon | rocky | 3.5 to 4.5 | 0 to 0.1 | 0 to 0.2 | none | 0.7 to 1 | 1 to 2 |
| Storm world | rocky | 2 to 4 | 0.3 to 0.6 | 0.1 to 0.4 | ancient | 0.1 to 0.3 | 2.5 to 4 |
| Asteroid | iron-rich | 4 to 4.6 | 0 | 0 | none | 0.8 to 1 | 0.5 to 1 |
| Heavy giant | rocky | 1 to 3 | 0.6 to 1 | 0.5 to 1 | none or ancient | 0.1 to 0.3 | 4 to 7 |

## 4. The volume

### 4.1 Grid

- **Surface:** the existing 2 m height grid (2001 × 2001 samples) stays. Landing areas and their flattened pads are unchanged.
- **Underground:** 4 m cells. 1000 × 1000 columns cover the 4 × 4 km area. The volume runs from the top of the highest surface cell down to 500 m below the lowest surface point, about 155 cells tall.
- Cells above the surface are air. The surface grid, not the cells, decides where the ground starts, so the surface keeps its 2 m detail.

### 4.2 What a cell holds

Three bytes per cell:

| Byte | Content |
|---|---|
| Material | 0 air, 1 void (cave), 2 water, 3 brine, 4 gas, 5 ice, then rock types from 16 up (table below) |
| Ore | top 2 bits: none or resource tier 1 to 3 (common, uncommon, rare, as the planet type defines them); low 4 bits: grade 0 to 15 |
| Flags | fractured, high pressure, altered by heat (contact zone), weathered |

Temperature is not stored. It is `surface temperature + depth × gradient`, plus extra heat within 60 m of an intrusion.

### 4.3 Materials

| Material | Hardness tier | Where it comes from |
|---|---|---|
| Regolith | 1 | loose blanket at the surface; deeper on old, cratered worlds |
| Ice | 1 | icy worlds, and frozen water history |
| Salt | 1 | evaporated seas (ancient water) |
| Siltstone | 1 | fine sediment (water) |
| Sandstone | 2 | sand (water); porous, so it holds gas and water |
| Shale | 2 | mud (water); gas cannot pass through it |
| Limestone | 2 | ancient seas; dissolves into karst caves |
| Breccia | 2 | rock smashed by impacts |
| Basalt | 3 | lava flows (volcanism) |
| Altered rock | 3 | rock baked next to an intrusion |
| Granite or gneiss | 4 | rocky basement |
| Intrusion rock | 4 | magma that cooled underground |
| Iron-nickel | 5 | iron-rich basement (asteroids) |

A tool can only cut a material whose hardness tier is at or below the tool's tier.

### 4.4 Storage in the blob: tiles of column runs

- Each column is stored top to bottom as **runs**: material, ore, flags and a length in cells (1 to 255; longer stretches split into several runs). Four bytes per run.
- Columns are grouped into **tiles of 64 × 64 columns (256 m)**. A 4 km side needs 16 tiles (the last tile in each row is partly empty), so a planet has 256 tiles.
- Each tile is compressed on its own, so the game and the viewer unpack only the tiles they need.
- **Target size:** about 10 to 20 MB per planet, compressed (measured 9 to 15 MB on all four types, see section 11). Over 60 MB means we revisit the encoding (for example, delta-coding runs against the column next to them) before going further.

### 4.5 Fine detail

When a 1 m chunk is built, each sample looks up its 4 m cell and its neighbours and adds deterministic detail from the seed:

- **Smooth walls:** solidity is blended between neighbouring cells, then roughened with noise, so a void next to rock gives a rounded cave wall instead of a 4 m step.
- **Ore texture:** inside an ore cell, noise picks which 1 m voxels carry ore and how much, scaled by the cell's grade. A rich vein looks and pays richer.
- **Fractured rock:** extra roughness and loose rubble.

Fine detail never moves material from one cell to another. The blob decides what is where; detail only adds texture.

## 5. Geology generation

The generator runs the steps in the order they happen in real geology, so later events cut through earlier ones. Every step is a pure function of the seed, the planet parameters and the results of earlier steps.

1. **Basement.** Composition sets the deep rock: granite or gneiss for rocky worlds, iron-nickel for iron-rich ones, rock mixed with ice for icy ones.
2. **Deposition.** Layers stack up over time. With water: sandstone, siltstone, shale, limestone and salt in sequences that follow each other the way they do on Earth (for example sea level rising then falling). With volcanism: basalt sheets between them. Each layer's thickness varies smoothly from place to place, and erosion gaps remove layers in places.
3. **Deformation.** Folds bend the stack into domes and troughs, with strength set by tectonics. Faults are planes that offset everything on one side. They are steep, and their number grows with tectonics.
4. **Intrusions.** Magma bodies rise from the basement: large rounded bodies, vertical sheets that cut up through the layers, and horizontal sheets that slip between them. The rock within a few cells of each is marked altered and gets extra heat.
5. **Mineralisation.** Ore forms where it forms on Earth:
   - **Veins** along faults and radiating from intrusions (hot fluids travel through cracks).
   - **Large ore bodies** where an intrusion touches limestone.
   - **Dense metal ore** at the bottom of the magma bodies richest in iron and magnesium.
   - **Layered deposits** that follow particular strata (iron-rich bands, salts).
   - **Heavy-mineral beds** in old riverbed channels near the surface (ancient water only).
   - **Metal-rich breccia** under impact craters.

   Each planet's three resources map onto these: layered and riverbed deposits give common ore, veins give uncommon ore, and intrusion-related and impact deposits give rare ore. Rare ore ends up deep and near intrusions because of how it forms.
6. **Cut to the surface.** The existing surface grid trims the stack. Regolith covers it, thicker on old, cratered worlds. The top few metres are marked weathered. The layer that reaches the surface tints the surface colours, and veins that reach the surface leave rust-coloured stains.
7. **Caves.**
   - **Karst:** passages and chambers dissolved out of limestone and salt along old water tables (ancient water only).
   - **Lava tubes:** long tubes inside basalt flows (volcanism).
   - **Fault openings:** narrow open cracks along faults (tectonics).
   - **Ice caves:** on icy worlds.
8. **Fluids and hazards.**
   - **Gas:** collects in porous rock (sandstone) under a cap that gas cannot pass through (shale or salt), at the tops of domes. This is how real gas fields form.
   - **Water and brine:** fill porous layers below the gas, and the lower parts of karst systems. Frozen water history turns them to ice.
   - **Fractured rock:** within a few cells of every fault.
   - **High pressure:** deep gas and water pockets.

**Generation time:** target under 30 s per planet in the command line tool. It can also run in a worker for the viewer's "Generate new" button.

## 6. Play time

### 6.1 Loading

- On arrival the blob is downloaded (or read from the local cache). The surface grid and the tile index are unpacked at once.
- Geology tiles are unpacked when you come within reach of them. About 16 tiles stay in memory (around 30 MB), and the least recently used are dropped.

### 6.2 Chunks and meshing

- Chunks are **32 m cubes sampled every 1 m**, built in a Web Worker.
- Solidity of a sample = the surface grid (above or below ground) combined with the 4 m cells and fine detail (section 4.5), minus your digging.
- The mesher is the smooth mesher from the main design (naive surface nets, watertight, seamless between chunks). Vertex colours come from the material, with ore glinting in its resource colour.
- **Surface chunks** use detail that drops with distance, so the horizon reaches far.
- **Underground chunks** only exist within about 64 m of you.

### 6.3 Digging tools

| Tool | What it does | Upgrades |
|---|---|---|
| Hand laser | 1.3 m bites at the crosshair, up to 7 m away; slow and precise | cut speed, hardness tier |
| Shaft borer | placed on the ground; bores a 3 m vertical shaft over minutes and installs an elevator | drill head (hardness tier), speed, depth |
| Mining vehicle | drivable; cuts a 4 m tunnel as it moves, for ramps and horizontal tunnels | drill head, speed, cargo |
| Charges | blows out a 4 to 8 m sphere at once; can set off gas and collapse fractured rock | charge size |

Every tool removes material from the 1 m dig grid, and only through materials its hardness tier allows. Tools and their tiers are bought at trading posts (main design, milestone 4).

### 6.4 Mining ore

Removing a 1 m voxel that holds ore gives units based on its cell's grade and its fine-detail share. There are no separate ore lumps any more: ore is part of the rock. The scanner shows ore cells within range through the rock.

### 6.5 Saving digging

- Digging is a grid per chunk of how much of each 1 m voxel has been removed (0 to 255), compressed and stored in the player's save in IndexedDB, keyed by planet id and chunk.
- This replaces the sphere lists of the main design, which do not scale to vehicles and charges.
- Blobs stay read-only and shared. Your mine is yours.

### 6.6 Hazards

In this rework the game only **detects** hazards:

- breaking into a gas, water or brine cell;
- digging in fractured rock;
- temperature at your position.

These are reported as events and shown on the HUD. Their effects (gas clouds and ignition, flooding, cave-ins, heat damage and suit cooling) belong to a later milestone. The data they need is already in the blob.

### 6.7 Physics

The astronaut, the vehicle and the lander collide against the same solidity function as the mesher, so shafts, tunnels and caves all work the same way.

## 7. Blob format version 2

One file, `.planet`:

| Part | Content |
|---|---|
| Header | magic `DCPL`, format version 2, byte lengths of the parts |
| Metadata | UTF-8 JSON: id, seed, type id, generator version, generated time, size, spacing, planet parameters, stats, landing areas, the planet's whole geology (layers, faults, intrusions, buried craters, water table, volume grid) |
| Surface grid | Int16 heights in centimetres, compressed |
| Tile index | for each of the 256 tiles: byte offset and length |
| Tiles | each tile compressed on its own: for each column, a run count then its runs |

Version 1 blobs are rejected with a message to regenerate them. The planets folder holds only development planets, so nothing needs migrating.

**Stats** change from lump counts to: tonnes of ore per tier, the deepest ore, the volume of open caves, of gas and of water (m³), and the ore tonnes within 150 m of each landing area. Material codes are fixed in `src/geology/materials.ts` and change only with the format version, so the blob carries no legend.

## 8. Viewer

Mockups: the "Underground Viewer Options" design canvas.

- **Section:** draw a line on the map and see a vertical slice from the surface down to 500 m, showing layers, faults, intrusions, ore, caves, gas and water, and your digging.
- **Depth slice:** a depth bar turns the map into a horizontal cut at any depth. Filters: ore only, hazards only, my digging.
- **3D cutaway:** a block of a chosen area with its sides cut open, rotatable, with buttons to peel off the top layer and to hide the rock so only ore and caves show.
- **Fly mode:** flies through solid rock built by the shared voxel engine. Going below the surface puts you inside the rock, with nearby chunks drawn.
- **Test digging:** dig with any tool straight from the viewer, to see the geology up close. These edits are kept only in the viewer session.
- **Inspector:** under the cursor: rock, ore and grade, hazard, temperature, and the drill tier needed.

## 9. Build order

1. **Geology:** planet parameters and the 8-step pipeline, producing the 4 m volume.
2. **Blob format version 2:** tiles of column runs, the codec, and the command line tool reporting time and size.
3. **Shared voxel engine:** tile cache, chunk builder with fine detail, mesher and dig grid, in a worker.
4. **Viewer:** section, depth slice, 3D cutaway, fly mode through rock, test digging.
5. **Milestone 1 revision:** the playable game (landing, on foot, digging, saving) built on the shared engine.

## 10. Testing

Automated (Vitest):

- **Same seed, same planet:** two runs give identical volumes and identical blob bytes.
- **Geology rules:**
  - sedimentary rock and karst caves only on planets with water history;
  - gas only in porous rock directly under a cap of shale or salt;
  - karst caves only in limestone or salt, lava tubes only in basalt;
  - veins only near faults or intrusions;
  - rare ore only in contact with intrusions (skarn, the base of mafic plutons) or in impact breccia;
  - layers in each column keep their deposition order, except where a fault or intrusion cuts them.
- **Blob:** encode then decode gives back the same cells; tiles decode independently; a version 1 blob is rejected with a clear message.
- **Fine detail:** the same sample always gives the same value; it never turns a solid cell's centre into void or a void cell's centre into rock.
- **Mesher:** a closed dug hole gives a watertight mesh; neighbouring chunks share their boundary vertices exactly.
- **Dig grid:** removing material and saving and loading the grid gives back the same solidity.

In the browser: a headless Chrome run of the viewer on real blobs, opening each view and digging once, with no console errors.

## 11. Performance targets

- Generation: under 30 s per planet in the command line tool.
- Blob: about 10 to 20 MB compressed (measured 9 to 15 MB).
- Unpacking one tile: under 30 ms.
- Building and meshing one 32 m chunk: under 25 ms in the worker; rebuilding after a dig (reusing the chunk's sampled grid): under 10 ms.
- Memory: under 200 MB for the planet data, tile cache and chunks together.
- Measured (generator version 2, tiles built on 11 worker threads): moon 1001: 7 s, 9 MB; storm 1002: 14 s, 15 MB; asteroid 1003: 7 s, 9 MB; giant 1004: 17 s, 9 MB. One tile unpacks in about 3 ms. Built on one thread, storm 1002 took 78 s.
