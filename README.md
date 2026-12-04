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

Each planet is a 4 × 4 km world generated from a seed, with a 500 m deep underground of real geology. It is stored as one blob, a gzipped `.planet` file of about 10 to 45 MB, which holds:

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

The viewer can:

- list the blobs in `./planets`
- open a blob that someone sent you: drop the `.planet` file onto the page
- generate new planets
- show a planet as a top-down map with layers for height shading, landing areas, ore by tier and steep slopes
- show sortable tables of the ore and the landing areas
- open a 300 m 3D view around any point, with X-ray to see buried ore

To open a blob directly, use `viewer.html?blob=storm-48213`.
