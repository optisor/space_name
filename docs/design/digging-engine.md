# Digging engine: Design

Date: 2026-12-11
Status: superseded on 2026-12-12 by [block-digging.md](block-digging.md); kept for the parts block digging reuses

This is the first of three parts of milestone 1 ([space-mining-game.md](space-mining-game.md) section 5). The parts are built in this order:

1. **Digging engine** (this document): carvable smooth ground over the voxel underground, tried in the viewer.
2. **Flight:** the lander, landing on pads, takeoff to escape velocity, the docking cutscene.
3. **On foot:** walking out, the hand laser, mining ore by grade, the scanner, inventory, HUD and saving the visit.

Each part gets its own design, plan and playable result. The old plan `docs/plans/2026-12-04-milestone-1-planet-core.md` predates the planet blobs, the ground look and the real geology, and is retired.

## 1. Goals

- Ground you can carve anywhere, down to the bottom of the underground (500 m), with the four dig tools from [underground-geology.md](underground-geology.md) section 6.3.
- Carved ground wears the approved ground look ([look.md](look.md)), with a freshly cut finish on rock you cut.
- The caves, lava tubes and gas pockets already in the planet files become visible and enterable.
- One engine for the viewer now and the game later.

## 2. Decisions

| Topic | Decision |
|---|---|
| Order of milestone 1 | Digging engine, then flight, then on foot |
| Where it is tried first | The viewer's 3D fly mode, with a dig toolbar |
| Tools | All four shapes: laser, charge, borer, vehicle. Buying tools and their upgrades is a later milestone |
| Carvable and height-grid ground | Carvable mesh within about 100 m of the camera; the existing height-grid tiles beyond it, out to the horizon |
| Look of cut rock | Freshly cut: true, brighter colour, no dust, faint tool marks. Natural ground stays weathered. Chosen from the drawings at https://claude.ai/artifact/Hyzh2h1TiqU7e8qZo2W2Za |
| Ore | Glints in the commodity colour on exposed rock, denser at higher grade |

## 3. Code layout

A new folder `src/voxel/`, with no imports from `src/viewer/` and no browser APIs outside the worker client and the save store:

| Module | Job |
|---|---|
| `solidity.ts` | Solidity and material of any 1 m sample, from the surface grid, the 4 m cells, fine detail and the dig grid |
| `detail.ts` | Fine detail: smooth cell blending, roughness, which 1 m voxels in an ore cell carry ore |
| `digGrid.ts` | Per-chunk removal grids (0 to 255 per 1 m voxel), their compression |
| `tools.ts` | The four cut shapes, hardness check, the dig report |
| `mesher.ts` | Naive surface nets over a chunk, vertex attributes for the shader |
| `chunks.ts` | Which chunks to build around the camera, nearest first, and when to drop them |
| `worker.ts`, `client.ts` | The background worker that owns the tiles and dig grids, and the main-thread client |
| `store.ts` | Saving dig grids in IndexedDB |

`src/render/` gains the carvable-ground material: the terrain shader with three-sided projection and the fresh-cut and glint terms.

## 4. Solidity

A sample at a point (x, y, z) in metres has a **solidity** from −1 (open) to +1 (solid) and a **material**.

1. **Surface:** above the surface height (bilinear from the 2 m grid) is air.
2. **Underground cells:** below it, the sample looks up its 4 m cell in the volume and its neighbours. Solidity is blended between neighbouring cells and roughened with seeded noise, so a void beside rock makes a rounded wall, not a 4 m step. Fractured rock gets extra roughness.
3. **Ore:** inside an ore cell, seeded noise picks which 1 m voxels carry ore and how much, scaled by the cell's grade.
4. **Digging:** the dig grid's removal for the voxel is subtracted.

Fine detail never moves material from one 4 m cell to another: the planet file decides what is where, and detail only adds texture. It is deterministic: same planet, same sample, same answer.

The same function answers collision queries on the main thread, so the lander and the astronaut later collide with exactly what is drawn.

## 5. Dig grid and tools

- Each 32 m chunk that has been dug has a grid of 32 × 32 × 32 bytes: how much of each 1 m voxel has been removed (0 to 255). Partial values keep cut surfaces smooth.
- A cut is a shape. Every voxel inside it is removed, and the shape's edge removes partially, so the surface is smooth:

| Tool | Shape |
|---|---|
| Hand laser | 1.3 m bite at the hit point, up to 7 m away |
| Charge | sphere of 4 to 8 m |
| Shaft borer | vertical cylinder 3 m across, cut downward over time |
| Mining vehicle | 4 m tunnel swept along its path |

- **Hardness:** each tool has a tier. A cut removes only materials whose hardness is at or below the tier; harder voxels stay, so a laser stops at a granite wall.
- **Dig report:** each cut returns what it removed: the volume of each material, the ore units of each commodity (from the voxels' grade and fine-detail share), and whether it broke into gas, water or brine, or dug in fractured rock. The game turns this into mining and hazard events later; the viewer shows it in a small panel.

## 6. Meshing and streaming

- **Mesher:** naive surface nets over a 32 m chunk sampled every 1 m, with one sample of margin on each side. Every chunk mesh is closed (each triangle edge shared by exactly two triangles), and neighbouring chunks share their boundary vertices exactly.
- **Worker:** a background worker holds the volume tiles it needs and the dig grids, samples solidity and meshes. A cut is applied in the worker, which re-meshes only the chunks it touched.
- **Streaming:** chunks within about 100 m of the camera are meshed, nearest first. Chunks fully below the surface are only built within about 64 m. Chunks are dropped beyond about 130 m.
- **Height grid beyond:** the existing height-grid tiles draw from about 100 m out to the horizon. Where they meet the carvable chunks they get a skirt, so no gap shows.
- **Tiles still loading:** a chunk whose underground tiles are not loaded waits rather than meshing wrong.

## 7. Look

- **Three-sided projection:** each material keeps its approved colour and pattern. The carvable material projects patterns from three directions and blends them by facing, so walls, overhangs and cave roofs are not stretched. Up-facing ground that has not been dug looks the same as on the height-grid tiles, so the seam at 100 m does not show.
- **Fresh cut:** each vertex carries how much it lies on cut rock. Cut rock shows its true, brighter colour, takes no dust and no regolith tint, and carries faint marks sized to the tool: small cups from the laser, broad smooth curves from the borer and the vehicle, rough shattered faces from charges.
- **Natural cave walls:** plain rock, without surface dust.
- **Ore glints:** where exposed rock holds ore, tiny specks in the commodity colour catch the light, denser at higher grade. Buried ore stays hidden until it is cut to or scanned.
- **Material slots:** 8 materials per chunk, so the shader's compile time stays where it is. When a chunk holds more, the rarest extras borrow the look of their most similar material in the chunk. The dig report and the inspector still name the true material.
- **Rocks and boulders:** surface rocks whose ground is cut away are removed.

## 8. In the viewer

- Fly mode gains a dig toolbar: laser, charge, borer, vehicle, and a hardness tier. Click to cut. The vehicle cuts along the camera's path while a key is held.
- The dig report panel shows what the last cut removed.
- The map's **Player edits** layer shows dug chunks.
- Digs are saved per planet and kept between visits.

## 9. Saving

- Dig grids are compressed per chunk and stored in IndexedDB, keyed by planet id, generator version and chunk.
- The planet file is never changed.
- If a planet has been regenerated with a newer generator, its old digs no longer match its rock: they are set aside, not applied, and the viewer says so and offers to clear them.

## 10. Errors

- **Worker fails or times out:** meshing falls back to the main thread, slower, and the reason is logged.
- **IndexedDB unavailable** (for example a private window): digging works but is not saved, and the viewer says so once.

## 11. Testing

Vitest:
- **Mesh:** a carved chunk is closed; neighbouring chunks share boundary vertices exactly, carved or not.
- **Tools:** each shape removes what it should, and stops at material its tier cannot cut.
- **Dig report:** ore units from a cut match the grades of the voxels removed; breaking into gas, water or fractured rock is reported.
- **Collision:** the solidity query agrees with the mesh.
- **Fine detail:** deterministic, and never moves material between 4 m cells.
- **Saving:** a dig grid saves and loads unchanged.
- **Speed:** re-meshing one chunk after a carve takes under 5 ms in the worker.

Browser check on the real graphics card (ANGLE D3D11) with Playwright: all four tools on all five worlds, a flight into a natural cave, screenshots, no console errors.

## 12. Targets

- 60 frames per second on the laptop GTX 1650 Ti at High.
- Shader compile time no more than 10% above today's 8.2 s on the storm world.
- A carve shows on screen within 2 frames.

## 13. Done

1. In the viewer, all four tools dig on all five worlds, and natural caves can be flown into.
2. The targets are met on the real graphics card, with no console errors.
3. Screenshots published as an artifact.
4. README updated, pushed.
