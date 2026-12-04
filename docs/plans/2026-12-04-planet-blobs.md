# Planet Blobs, Stores and Viewer Implementation Plan

> Work through the tasks in order. Each task ends with passing tests (or a passing build for UI-only work) and a commit. This plan is built before the rest of milestone 1. It replaces the planet parts of `2026-12-04-milestone-1-planet-core.md`, whose Tasks 2, 4–6 and 13 get revised afterwards to read planets from blobs.

**Goal:** Generate a 4 × 4 km planet with landing areas and ore, store it as a `.planet` blob through a swappable store (local files now, cloud later), and inspect any blob in a viewer page.

**Architecture:**
- The pure TypeScript generator (`src/planetgen/`) produces a `PlanetData` object.
- `src/blob/` encodes it to compressed bytes and back.
- `src/store/` moves bytes through a `BlobStore` interface. Implementations: in-memory (tests), Node file system (CLI), HTTP to a Vite dev-server plugin (browser in dev), and an IndexedDB cache.
- The viewer (`viewer.html`, `src/viewer/`) lists, generates and inspects blobs.

**Tech Stack:** TypeScript 5, Vite 6, Vitest 2, Three.js 0.171 (viewer 3D), `CompressionStream` (gzip in both browser and Node 18+), vite-node for the CLI.

**Spec:** `docs/design/space-mining-game.md`, sections 5.3, 5.4, 5.7 and 5.16.

## Global Constraints

- No AI or tool attribution anywhere: commits, files or docs.
- All tuning numbers in `src/data/`. Generation is deterministic: no `Math.random()` in `src/planetgen/`.
- Planet coordinates: x and z from 0 to 4000 m; height in metres.
- `src/planetgen/` and `src/blob/` must not touch the DOM or Node APIs. Only `src/store/` implementations may.
- Blob format changes bump `FORMAT_VERSION`; generator output changes bump `GENERATOR_VERSION`.

## File map

```
package.json, tsconfig.json, vite.config.ts, index.html, viewer.html, .gitignore
src/core/random.ts             hash3, mulberry32, randomSeed
src/world/noise.ts             valueNoise2, fbm2
src/data/resources.ts          resource definitions
src/data/planetTypes.ts        planet types incl. ore density and landing area counts
src/data/tuning.ts             gameplay numbers (ore depths, units, planet size…)
src/planetgen/types.ts         PlanetData, LandingArea, OreRecord, PlanetStats
src/planetgen/heightField.ts   HeightField: grid storage, bilinear sampling, slope
src/planetgen/terrain.ts       generateHeights
src/planetgen/landing.ts       chooseLandingAreas, flattenPads
src/planetgen/ore.ts           placeOre, pebblesFor
src/planetgen/generate.ts      generatePlanet, computeStats, planetId
src/blob/codec.ts              encodePlanet, decodePlanet (uncompressed)
src/blob/compress.ts           gzip, gunzip
src/blob/planetBlob.ts         planetToBlob, blobToPlanet
src/store/blobStore.ts         BlobStore, BlobInfo, MemoryBlobStore
src/store/nodeFileStore.ts     NodeFileStore (CLI, tests, dev plugin)
src/store/httpBlobStore.ts     HttpBlobStore (browser → /api/blobs)
src/store/cachedBlobStore.ts   CachedBlobStore (IndexedDB copy of downloaded blobs)
src/store/devBlobPlugin.ts     Vite plugin serving /api/blobs from ./planets
scripts/gen.ts                 command-line generator
src/viewer/main.ts             viewer boot and layout
src/viewer/mapRender.ts        hillshade + overlays to RGBA (pure, tested)
src/viewer/mapView.ts          canvas map with pan, zoom, picking
src/viewer/table.ts            lump and landing area table
src/viewer/view3d.ts           3D fly-around of a region
src/viewer/viewer.css
tests/**                       Vitest tests
```

## Tasks

### Task 1: Scaffold, random and noise
As Task 1 of the milestone 1 plan, plus these changes:
- `viewer.html` is added as a second Vite input.
- The `gen` script is `vite-node scripts/gen.ts`.
- `./planets/` is added to `.gitignore`.

Tests: `random.test.ts` and `noise.test.ts` from that plan.

### Task 2: Game data
`resources.ts` and `tuning.ts` as in the milestone 1 plan. `planetTypes.ts` gains these fields:
- `orePerKm2` (moon 260, storm 300, asteroid 380, giant 320)
- `landingAreas: [min, max]` (moon [4, 6], storm [3, 5], asteroid [3, 4], giant [5, 8])
- `padRadius: [hard, easy]`

`tuning.ts` gains `planet: { size: 4000, spacing: 2, edgeMargin: 150, padSpacing: 400, padBlend: 14, padOreClearance: 6 }`.

Tests: every type references known resources, and every landing range is valid.

### Task 3: Height field and terrain
`HeightField` (`size`, `spacing`, `n = size/spacing + 1`, `data: Int16Array` in cm):
- `get(i, k)`
- `height(x, z)`: bilinear. Outside the area it returns a flat plain at the grid minimum height, eased in over 100 m.
- `slopeDeg(x, z)`
- `setHeight(i, k, metres)`
- `minMax()`

`generateHeights(seed, type): HeightField` is fbm with 4 octaves scaled by `type.amp` and `type.freq`.

Tests:
- Bilinear sampling matches the grid at grid points and interpolates between them.
- Out-of-range points return the plain.
- Values are quantized to 1 cm.
- Output is deterministic per seed.
- Heights stay within the amplitude.

### Task 4: Landing areas
`chooseLandingAreas(field, seed, type): LandingArea[]` with `{ id, name, x, z, y, radius, difficulty: 0–3, label }`:
- Candidates come from a seeded scatter. Each is scored by the roughness of the ground around it.
- The flattest becomes the easy pad and the rest are spread across the difficulty levels.
- Minimum spacing and edge margin are respected.

`flattenPads(field, areas)` writes the pad height with a smooth blend.

Tests:
- The count is within the type's range.
- Spacing and margin hold.
- At least one area is easy.
- Pads are flat (slope under 1° inside 0.7 × radius) after flattening.
- Output is deterministic.

### Task 5: Ore
`placeOre(field, areas, seed, type): OreRecord[]` with `{ x, y, z, resource: index into type.resources, tier, units }`.
- The count is about `orePerKm2 × 16`.
- Score = distance from the easy pad (normalised) × 0.55 + height × 0.3 + random × 0.25.
- The top 3% are rare and the next 15% uncommon. Depth and units come from the tuning tables.
- No lump within `pad radius + padOreClearance` of any pad.

`pebblesFor(lumpIndex, record, field, seed)` recreates the surface pebbles deterministically.

Tests:
- The tier shares are right.
- Depth and units stay within each tier's ranges.
- Pads stay clear.
- Rare ore is farther from the easy pad on average.
- Output is deterministic.

### Task 6: generatePlanet and stats
`generatePlanet(seed, typeId?): PlanetData` with `{ meta: { id, seed, typeId, generatorVersion, generatedAt, size, spacing, stats, landingAreas }, heights: HeightField, ore: OreRecord[] }`.
- `planetId(typeId, seed)` is `"storm-48213"`.
- Stats: height min and max, lumps per tier, total value, and per landing area the count of lumps within 150 m by tier.
- `generatedAt` is passed in, so tests stay deterministic.

Tests: deterministic apart from `generatedAt`, and the stats match recounts.

### Task 7: Blob codec and compression
Layout:
- Magic `DCPL` (4 bytes) and u16 format version
- u32 byte lengths for the metadata, heights and ore sections
- JSON metadata
- Int16 heights, little-endian
- 16-byte ore records: float32 x, y, z, then u8 resource, u8 tier, u8 units, u8 reserved

`gzip` and `gunzip` use `CompressionStream`. `planetToBlob` and `blobToPlanet` combine the codec with compression.

Tests:
- Round trip is exact: heights, ore within float32 precision, metadata.
- A wrong magic is rejected.
- A newer format version is rejected with a message.
- A truncated buffer is rejected.
- A compressed 4 km planet is under 8 MB.

### Task 8: Stores and the dev plugin
- `BlobStore { list(): Promise<BlobInfo[]>; get(id): Promise<Uint8Array | null>; put(id, bytes): Promise<void> }`, where `BlobInfo { id, size, modified }`.
- `MemoryBlobStore`.
- `NodeFileStore(dir)`: files named `<id>.planet`. Ids are checked against `^[a-z]+-[0-9]+$` so no path tricks get through.
- `HttpBlobStore(baseUrl)`:
  - `GET /api/blobs` lists blobs
  - `GET /api/blobs/:id` fetches one
  - `PUT /api/blobs/:id` stores one
- `devBlobPlugin()` is a Vite `configureServer` middleware that implements those routes with `NodeFileStore('planets')`.
- `CachedBlobStore(remote, cache)`: `get` returns the cached copy or downloads and caches it. The cache is an IndexedDB key-value store; tests use an in-memory one.

Tests:
- A contract test runs against `MemoryBlobStore` and `NodeFileStore` (temp dir).
- Bad ids are rejected.
- The cache hits after the first `get`.
- The plugin handler, called with fake request and response objects, lists, gets and puts.

### Task 9: Command line
`npm run gen -- --type storm --seed 48213 [--out planets]`:
1. Generates the planet.
2. Writes `<out>/<id>.planet` through `NodeFileStore`.
3. Prints the id, size, time, landing areas and lumps per tier.

Without `--seed` it uses a random seed; without `--type` it picks from the seed. Checked by running it.

### Task 10: Viewer
`viewer.html` is layout A plus a table tab.

`mapRender.ts` is tested:
- `shadeHeights(field, step) → RGBA` uses the type palette and lights from the north-west.
- `overlayPoints` draws ore and landing areas.

`mapView.ts` (canvas):
- Pan by dragging, zoom with the wheel.
- A cursor readout shows x, z, height and slope.
- Clicking selects the nearest lump or landing area.
- Layer toggles.

Other parts:
- `table.ts`: sortable table of lumps and landing areas, filtered by tier.
- `view3d.ts`: a Three.js flat-shaded mesh of a 300 × 300 m window around the selection, with orbit controls, ore shown as glowing crystals at their depth (x-ray toggle) and pads as rings.
- Sources: "Local files" (`HttpBlobStore('/api/blobs')`) and "Cloud blobs" (disabled, labelled "not configured yet").
- "Generate new" generates in the browser and `put`s the result.
- Dropping a `.planet` file opens it without storing it.

Checked by the build and by opening the viewer with a generated blob.

### Task 11: README and push
Document `npm run gen`, `npm run dev` and the viewer URL (`/viewer.html`), then commit and push.
