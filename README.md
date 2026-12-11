# Deepcore

A low-poly 3D space mining and survival game for the browser, built with TypeScript, Three.js and Vite.
The design is in [docs/design/space-mining-game.md](docs/design/space-mining-game.md).

## Getting started

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm test         # unit tests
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

The ground can be carved anywhere, down to the bottom of the 500 m underground. Near the camera (about 100 m) the
ground is drawn from 32 m carvable chunks sampled every metre; beyond that the height-grid tiles draw it as before,
and the two meet without a visible seam. The solidity of any 1 m sample comes from the surface grid, the 4 m cells of
the planet file and deterministic fine detail that rounds and roughens cave walls and spreads ore through its cells;
fine detail never moves material from one cell to another. The same answer drives collisions and the mesh.

Four tools, each with a hardness tier from 1 to 5 (a tool only cuts rock at or below its tier):

- **Hand laser**: a 1.3 m bite up to 7 m away; hold to keep cutting.
- **Charge**: blows out a rough sphere 4 to 8 m across.
- **Shaft borer**: bores a 3 m shaft straight down until it meets rock it cannot cut.
- **Mining vehicle**: cuts a 4 m tunnel along its path (hold F in the viewer).

Each cut reports the volume of every material removed, the ore removed per commodity (from grade and the fine-detail
share of each voxel) and whether it broke into gas, water or brine or dug in fractured rock. Cut rock shows its true,
brighter colour with faint tool marks; natural caves and lava tubes are open and can be flown into; ore glints on
exposed rock. Meshing runs in a background worker (falling back to the main thread if the worker fails).

Digs are saved per planet in the browser (IndexedDB), keyed by planet id, generator version and chunk; the planet
file is never changed. Digs saved under an older generator version are set aside and the viewer offers to clear them.
In the viewer, open a planet in 3D, pick a tool in the 3D bar and click to dig; the map's Player edits layer shows
where the ground has been dug.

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
