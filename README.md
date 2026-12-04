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

Each planet is a 4 × 4 km world generated from a seed, with a 500 m deep underground of real geology. It is stored as one `.planet` blob of about 9 to 15 MB (a small header, then each part gzipped on its own, not the file as a whole), which holds:

- the height grid
- the geology: layers, faults, intrusions, buried craters
- the underground, as separately compressed tiles of 4 m cells (rock, ore, caves, gas, water)
- the landing areas

Generating the same seed and type always gives the same planet.

Generate planets from the command line:

```bash
npm run gen -- --type storm --seed 48213   # one planet
npm run gen -- --count 5                   # five random planets
```

`npm run gen` prints the geology (composition, age, layers, faults, intrusions, buried craters), the ore tonnes per tier and the deepest ore, the volume of caves, gas and water, and the ore within 150 m of each landing area. A planet takes up to about half a minute to generate: the tiles are built in parallel on worker threads.

Blobs made before this change (format version 1) no longer open and need generating again.

During development, blobs are written to `./planets/`, which is git-ignored. Later, a cloud blob store will replace that folder; the game and the viewer only see the `BlobStore` interface in `src/store/`.

## Planet viewer

Run `npm run dev` and open http://localhost:5173/viewer.html.

The left column lists the blobs in `./planets`. To open a blob someone sent you, drop the `.planet` file onto the page. The underground unpacks after the planet opens, and the status line shows how far it has got. Section and Depth slice stay disabled until it finishes.

The viewer has four tabs:

- **Map:** a top-down map. Its layers are height shading, landing areas, the richest ore below each 4 m column, bedrock geology (the first solid rock under the loose surface), slopes over 22° and player edits. Click a landing area or any point to see a drill log of the rock layers and ore under it, with buttons for a 3D view and a section.
- **Section:** click two points on the map to cut a vertical slice through the ground between them, down to 500 m. Thin layers would be hard to see at true scale, so the vertical scale is stretched up to 4 times, and the bar shows the factor.
- **Depth slice:** shows the ground at a fixed depth below the local surface. A slider sets the depth from 4 to 500 m.
- **Table:** sortable tables of the ore and the landing areas.

Section and Depth slice have three modes:

- **Rock:** the rock type
- **Ore:** ore by tier and grade
- **Hazards:** gas, water, open caves and fractured rock

Hover over either view to see a card with the rock, depth, ore and grade, hazards, the drill tier needed and the temperature.

The 3D view covers 300 m around the selected point. Turn on **Ghost ground** to see buried ore as boxes.

**Generate new** builds a planet in a background worker, so the page stays responsive. In the browser this can take a minute or two. `npm run gen` is faster.

To open a blob directly, use `viewer.html?blob=storm-1002`.
