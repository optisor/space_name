# Landforms

This document adds landforms to the planet surface. Today the surface is two layers of smooth noise, which suits an asteroid but leaves planets with nothing to navigate by and nothing that hints at what is underground. It builds on [underground-geology.md](underground-geology.md): every landform comes from geology the planet already has.

Mockups shown when this was decided:

- natural landforms: https://claude.ai/artifact/LXXppPYZNcENKdH59pWy6e
- alien landforms: https://claude.ai/artifact/SNgWarcrq32QZ6UK5S4oEj
- relief at true scale: https://claude.ai/artifact/RjxBKZ2JgZ7uCmcsNvgW4N

## 1. Goals

- Each planet type has its own landscape, and two seeds of the same type differ.
- Landforms are honest. Each one sits where the underground says it should: cliffs on real faults, volcanoes over real magma bodies, vents over real gas, spires over real rare ore. Reading the surface tells you something about what is below.
- Cutting into a landform shows the real rock: canyon walls show the layers, a drill into a cone hits volcanic rock and then the magma body.
- Adding a landform later means writing one module, not changing the pipeline.
- Generation stays deterministic: same seed, type and generator version give the same bytes.

## 2. Decisions

| Question | Decision |
|---|---|
| Which landforms | All sixteen from the mockups, plus extras (section 5) |
| How tall | Set by planet type: gentle moon, moderate storm world, dramatic giant; the seed varies it within a range |
| How | Landforms reshape the height map now. Each module may also carve the underground volume, a hook used in Plan 2 for arches, overhangs and undercut spires |
| Asteroids | Unchanged |
| Ice landforms | A new fifth planet type, the ice moon |

## 3. Pipeline

Landforms need the underground to know where to go, and the underground needs a surface to hang from. Generation becomes:

1. **Base terrain:** today's two noise layers, scaled by type (`amp`, `macroAmp`).
2. **Geology:** `buildGeology` runs on the base terrain. The layer datum, faults, intrusions, craters and the volume's depth are set from the base surface, so a 400 m volcano does not lift every layer on the planet.
3. **Anchors:** the geology is sampled on a coarse grid (every 32 m, the top 40 m under the base surface) to find where rare ore, gas, caves and hard layers come near the surface. Faults and intrusions are read directly from the geology.
4. **Landforms:** each eligible module places its instances from the anchors and the seed, then adds its heights, in order (section 4.3). The result is the final height field plus a **landform record** per instance.
5. **Landing areas:** chosen on the final heights, avoiding bad ground (section 7), then flattened as today.
6. **Volume:** the grid spans the final surface's range: from 500 m below the lowest final point up to the highest. Cells read the landform records to decide built material and raised layers (section 6).

The landform records go into the planet metadata, so the viewer can name and outline them, and so `describeCell` gives the same answer as the baked cells.

## 4. Landform modules

### 4.1 What a module is

Each landform is a module with:

- **kind:** built, cut or raised (section 6)
- **eligible(params, type):** whether this planet can have it, from its geology (composition, water history, wind, tectonics, volcanism, impacts) and its type's weight for it
- **place(ctx):** returns its instances: position, size, orientation and its own seed. `ctx` holds the base heights, the geology, the anchors, the relief budget and a seeded random source for this module only, so adding a module never changes another's placement
- **height(instance, x, z, h):** the new height at a point, given the height so far. It must be cheap and touch only a bounded area (a bounding box per instance), so the map is built in one pass per module over the affected cells
- **fill(instance, x, z):** for built landforms, the material between the old and new surface
- **carve(instance, cell):** optional. Unused in this plan; Plan 2 uses it to remove or add volume cells (arches, overhangs, undercuts)

### 4.2 Relief budget

Each planet type sets a relief range (lowest to highest final point) and a weight from 0 to 1 per landform. The seed picks a target relief in the range. Modules scale their heights so the planet lands near the target. A final check clamps outliers: no point more than the type's maximum above the base surface's mean, or deeper than its maximum below.

| Type | Final relief |
|---|---|
| Calm moon | 150 to 200 m |
| Storm world | 250 to 350 m |
| Heavy giant | 400 to 500 m |
| Ice moon | 200 to 300 m |
| Asteroid | unchanged (no landforms) |

### 4.3 Order

1. **Large:** mountain ridges, volcanoes and calderas, ring structures, salt domes, lava plateaus
2. **Structural:** fault cliffs, mesas and buttes, hexagonal columns
3. **Cuts:** canyons and riverbeds, glacial troughs, cracked plates, craters, glassed craters, sinkholes, pitted plains, lava-tube channels
4. **Deposits:** lava flows, debris fans, dunes, dry lake beds
5. **Small:** gas vents and ice geysers, crystal spires, blade fields, doubled ridges, chaos blocks

### 4.4 Scale

The surface grid is 2 m. Anything finer would vanish, so thin landforms are scaled up: blades at least 8 m apart and 3 to 6 m tall, hexagonal columns at least 10 m across. Finer detail comes with Plan 2's 1 m sampling.

## 5. Landforms by type

Weights are the chance a planet of that type gets the landform, and how much of it.

### Calm moon

| Landform | Kind | Anchored to |
|---|---|---|
| Fresh craters, dense and crisp | cut | impact rate |
| Glassed craters with splash rays | cut | impact rate |
| Ring structures | raised | the oldest buried crater |
| Crystal spires | built (moon glass) | rare ore near the surface |
| Low fault cliffs, rare | raised | faults |
| Lava-tube channels (winding collapsed tubes) | cut | lava tubes, where volcanism allows |

### Storm world

| Landform | Kind | Anchored to |
|---|---|---|
| Canyons and dry riverbeds | cut | water history; deepest in soft layers |
| Mesas and buttes | structural | hard layers (limestone, basalt) over soft ones |
| Fault cliffs | raised | faults |
| Dune fields | built (sand) | wind, in low basins |
| Sinkholes | cut | limestone caves near the surface |
| Gas vent mounds | built | gas pockets near the surface |
| Cracked salt plates | cut | salt layers near the surface |
| Salt blade fields | built (salt) | salt flats, aligned with wind |
| Softened craters, few | cut | impact rate |
| Salt domes | raised | buried salt layers |
| Debris fans at canyon mouths | built | canyons |
| Dry lake beds (flat floors) | cut and level | low basins, water history |

### Heavy giant

| Landform | Kind | Anchored to |
|---|---|---|
| Volcanic cones | built (basalt) | plutons |
| Calderas | cut | the largest pluton |
| Mountain ridges | raised | tectonics, aligned with the folds |
| Fault cliffs | raised | faults |
| Hexagonal column fields | structural | thick basalt layers |
| Crystal spires | built (core diamond) | rare ore near the surface |
| Lava flows with pressure ridges | built (basalt) | volcanoes, flowing downhill |
| Stair-stepped lava plateaus | raised | basalt layers |
| Canyons, only with ancient water | cut | water history |

### Ice moon (new type)

| Landform | Kind | Anchored to |
|---|---|---|
| Pitted plains | cut | frozen surface layer |
| Cracked ice plates | cut | ice crust |
| Ice blade fields | built (ice) | sunlight and light wind |
| Glacial troughs | cut | frozen water history |
| Ice geysers | built | gas or brine pockets near the surface |
| Doubled ridges | raised | tectonics in the ice crust |
| Chaos blocks (jumbled tilted slabs) | raised | warm spots over intrusions |
| Fresh craters, softened | cut | impact rate |

### Asteroid

No landforms. The surface stays as it is.

### Simplifications

The generator departs from the tables in section 5 in a few places:

- The caldera sits on the tallest volcano, not on the largest pluton.
- Rings sit over the largest buried crater, not the oldest.
- Ice geysers ignore brine pockets; they form over gas only.
- Blade fields are not aligned with the wind.

## 6. Landforms and the underground

### 6.1 Built landforms

Volcanoes, lava flows, dunes, spires, vents, debris fans and blades sit on top of the ground they were laid on. The layers do not move. Each built landform owns a band of cells under the final surface as thick as the height it adds; where built landforms overlap, each keeps its own band (a spire's needle, then the cone's basalt below it), and later cuts wear the bands away from the top. The cells in a band get the landform's fill material:

- volcanoes and lava flows: basalt, with a column of intrusion rock from the cone's throat down to its pluton
- dunes: a new material, **sand** (hardness 1, porous)
- crystal spires: the rare ore's host rock, with tier 3 ore through the spire at high grade
- vents and geysers: altered rock around an open throat down to the gas pocket
- debris fans: regolith
- blades: salt on the storm world, ice on the ice moon

### 6.2 Cut landforms

Canyons, cracks, pits, sinkholes, craters and calderas remove ground. The layers stay where they are, so walls show the real layers. Regolith follows the final surface and thins on steep walls (none above 45°), so cliffs show bare rock. A sinkhole whose floor reaches its cave opens into it.

### 6.3 Raised landforms

Ridges, fault blocks, salt domes, rims, plateaus and ice ridges lift the ground and the layers under it together. The uplift is added to the restored height the same way folds are today, fading out with depth over the landform's own width, so the layers bend up into the hill instead of the hill being solid fill.

### 6.4 Faults

A fault cliff sits exactly where a fault plane meets the base surface. Its height is the fault's throw, worn back by erosion. The dropped side matches the side the layers actually dropped on.

## 7. Landing areas

- Pads are not placed on canyon or trough floors narrower than 60 m, on cone slopes, on blade fields or in crack networks.
- Some hard pads may sit near cliffs or on mesa tops. Difficulty already accounts for the slope around the pad, so it adjusts by itself.
- The number of landing areas per type stays the same.

## 8. Ice moon

| Property | Value |
|---|---|
| Gravity | 1.2 m/s² |
| Wind | 0.3 (thin atmosphere, geyser gusts) |
| Composition | icy (`ICY_ROCK` basement under an ice crust) |
| Water history | frozen |
| Look | pale blue-white palette |
| Resources | glacier ice (common), methane ice (uncommon), frost opal (rare) |
| Base terrain | gentle, like the calm moon |

New materials: ice crust (hardness 1, can be cut with the hand laser) and methane ice, hosting the uncommon ore. Exact palette, layer stack and ore rules are set in the plan, following the patterns of the other types.

## 9. Viewer

- A new map layer, **Landforms**, outlines each landform instance and labels it ("Canyon", "Vent field", "Crystal spires").
- The inspector lists the planet's landforms with counts.
- Hover cards name the landform under the cursor.
- The ice moon appears in the type list and in "Generate new".

## 10. Size and speed

The volume's height grows with relief, but air above the surface costs one run per column. Measured on one planet of each type (generator version 4, seeds 1001 to 1005), with MB = 10^6 bytes:

| | Planet file (MB) | Generation (parallel) | Save |
|---|---|---|---|
| Moon | 9.0 MB | 9 s | 1.2 s |
| Storm world | 15.5 MB | 27 s | 2.6 s |
| Asteroid | 9.2 MB | 8 s | 1.0 s |
| Heavy giant | 10.1 MB | 29 s | 0.9 s |
| Ice moon | 26.1 MB | 33 s | 4.4 s |

Landform placement and heights should add under a second. If a planet goes over 60 MB or 60 s, we revisit before going further.

## 11. Testing

- Each module: eligible only where its rules allow; every instance sits on its anchor (cone over a pluton, cliff on a fault trace, vent over gas, spire over rare ore); heights stay within the instance's bounding box and the type's limits.
- Per type: final relief lands in the type's range over several seeds; asteroids are unchanged byte for byte in their heights.
- Underground: a cell inside a cone is basalt or intrusion rock; a canyon wall cell matches the layer at that height; a raised hill's layers are lifted by the uplift; sinkhole floors meet their caves.
- Landing areas: no pad on excluded ground.
- Determinism: same seed gives identical bytes, however the tiles are split between workers.
- Browser check: screenshots of each type's map, a section through a canyon and a volcano, and the 3D view, shown on an artifact page.
- `GENERATOR_VERSION` goes to 3 and all development planets are generated again, including an ice moon. The final fixes (built-landform bands, undisturbed anchors for spires and vents, fault traces on the base surface) take it to 4.

## 12. Not in this plan

- Arches, overhangs and undercut spires: the `carve` hook, in Plan 2 with the voxel surface.
- Surface tints from outcropping layers and rust stains from veins: Plan 2.
- Rocks and boulders as objects on the surface.
- Liquid lakes and seas.
