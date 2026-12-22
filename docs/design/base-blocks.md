# Base, part 1b: building from the planet's own blocks

Status: written 2026-12-14. It follows the user's direction after trying base part 1:

- "I want to be building out of the material local to the planet: harvest and build out of the blocks, or transform
  the block and build out of the transformed blocks"
- building is block by block;
- "the lander offloads the initial builder unit... it is external (outside)... it can build the first few types of
  blocks (brick, glass, whatever else very basic; not metals, only regolith and light stone)";
- "then we will need to buy more advanced machines and build bigger dwellings. Machines are purchased (oxygen
  extractors, CO2 recyclers, water extractors, fuel manufacturers...)";
- "the dwelling must not have leaks";
- "we will be able to craft lighting in some machines".

Everything else below is a ruling taken without discussion and listed in the hand-over.

This replaces the habitat, corridor and airlock modules of [base.md](base.md). The air, water and power chain in
base.md 3 stays as it is: the network, the rates, the stores and the lander top-up. So do build mode's ghost and
picture strip, now used only for machines and hatches.

## 1. Decisions

| Topic | Decision |
|---|---|
| Building | Dwellings are built block by block. Blocks are placed into the world as dug blocks already are (the existing place action) |
| Raw blocks | Any dug block can be placed back, as now |
| Transformed blocks | Brick, glass and cut stone: new block materials made by the builder unit |
| Builder unit | The lander unloads one per planet the first time you step outside. It is an outside machine you walk up to and use with E |
| What it takes | Only regolith-class and light stone blocks: hardness 1 to 2, not ice-bearing, no ore, never metals |
| Airtight | A room holds air only if it has no leaks. Loose and porous blocks leak, sealed blocks do not, and every gap leaks |
| Entry | An airlock hatch set into a wall. E cycles it (2 s) and takes you through |
| Machines | Solar array, water extractor and oxygen generator are bought items, placed and taken back in build mode |
| Buying | No shop yet. The lander's starter kit carries 2 hatches, 1 solar array, 1 water extractor and 1 oxygen generator |
| Free building | The debug toggle (on by default) makes machines and hatches unlimited. Blocks are never free: they are dug and made |
| Lighting | Not in this part. Lighting will be crafted in machines later; inside a room your helmet lamp stays on |
| Later | The shop and bought machines (CO2 recycler, fuel maker that splits water into hydrogen and oxygen, more), bigger dwellings, crafted lighting, see-through glass |

## 2. Blocks

New block materials are added after the last geology code (52, gravel):

| Code | Block | Colour | Hardness | Seals |
|---|---|---|---|---|
| 53 | Brick | 0xa4553a, red-brown | 2 | yes |
| 54 | Glass | 0xcfe8f2, pale blue-white | 2 | yes |
| 55 | Cut stone | 0xd8d0bc, pale stone | 2 | yes |

- They are solid, non-porous and a cap (gas and water do not pass). Digging one drops the same block back.
- Glass is drawn opaque, pale and slightly glossy in this part. Seeing through it comes later, with its own render
  pass and shader warm-up.
- Never in natural geology: no generator writes these codes.

**What seals.** A cell seals if it is solid and is neither loose nor porous. The loose blocks are regolith, sand,
talus and gravel. The porous blocks are those with the `porous` flag: sandstone, methane clathrate, gossan, laterite.
Everything else that is solid seals, natural ground included, so a room dug into solid basalt only needs a hatch.
Brick, glass and cut stone seal. A floor on regolith ground leaks: lay a brick or cut-stone floor first.

## 3. The builder unit

- **Arrival.** The lander unloads it the first time the player steps outside on a planet that has no builder unit
  yet. It stands 6 m from the lander's door side, on the flattest nearby cell (slope under 20°), and stays there.
  Part 1b has one per planet and it cannot be moved.
- **Model.** A 2 m wide, 1.6 m high, 1.4 m deep box with a hopper on top, an output tray on the front, a small solar
  panel and a status light. Its collision is a box.
- **Use.** E within 3 m opens the builder screen.
  - It has three recipe cards, each a picture of the output block with its inputs drawn as block pictures.
  - Each card has "Make 1", "Make 10" and "Make all".
  - It shows a queue, the tray and a "Take all" button.
  - It has the base network status: power, water, oxygen and each machine.
- **Inputs** are taken, in order, from the backpack, then from the near mule (both only while you stand beside the
  builder, so a waiting job never empties the mule while you work elsewhere), then from the lander hold if the lander
  is within 30 m.

| Recipe | Takes | Gives | Time (real seconds) |
|---|---|---|---|
| Brick | 2 loose blocks: regolith, sand, talus or gravel | 1 brick | 8 |
| Glass | 2 blocks of sand, regolith or sandstone | 1 glass | 12 |
| Cut stone | 1 light stone block: hardness 2, not porous, not ice-bearing, no ore. For example siltstone, shale, limestone, breccia, kimberlite | 1 cut stone | 5 |

- Siltstone has hardness 1, so it is listed here as light stone by name.
- Inputs are taken when a job starts, not when it is queued. A job that cannot start because inputs ran out stays
  queued and waits.
- It runs on its own panel and battery, with no network power, so it works from the first minute.
- Outputs go to its tray, with no limit. "Take all" moves them into the backpack, then the near mule, as far as mass
  allows.
- A made block has the mass of a 1 m block of its material: brick 1,800 kg/m³, glass 2,500, cut stone 2,300. The
  densities table gets these three.

## 4. Rooms and air

**The hatch.** It is 1 m wide, 2 m high and 1 m deep, fills two stacked cells, and is placed in build mode facing one
of the four grid directions.

- Its cells seal when it is closed.
- E within 2 m of either face cycles it: 2 s, then the player stands 1.5 m out from the other face.
- Its inside face has a small status screen, the same canvas the habitat had, showing the network.

**A room** is the space on one side of a hatch: the 6-connected empty cells reachable from the cell in front of that
face.

- It is closed if the flood fill stays under 1,500 cells and every cell bounding it seals.
- The side that closes is the inside. If both sides close, both are rooms.
- A hatch with no closed side leaks.

**Finding the leak.** The dwelling must not have leaks, and the player must see where one is.

- *A porous or loose cell on the boundary:* the leak is that cell's face. It is shown before any escaping side's leak,
  whichever side of the hatch it is on.
- *A fill that escapes:* follow the escape path back from the first cell 24 m or more from the hatch, in steps
  counted along the grid. When both sides escape, the path is searched from the side whose start has no open sky
  above it, or failing that the side whose start is inside the shell. The leak is the gap in the shell of placed
  blocks itself: where the path, counting from the hatch, first steps from a cell inside the shell to one outside it.
  A cell is inside the shell when, looking along the grid from it for 24 m, at least five of the six ways meet a
  placed block or a hatch (looking down, any ground counts). The leak is the cell stepped from when it lies in the
  plane of a wall or roof (a gap), else the cell stepped to (a hole dug under an open floor).
- *No block placed within 24 m of the hatch, or a path that never leaves the shell:* the leak is the first cell on
  the path with open sky above it, meaning no solid cell within 40 m straight up.
- A red, pulsing outline box marks the leak while you are in build mode, or within 20 m of a hatch whose room leaks.
  The HUD line reads "Room leaks here" with the distance.

**Air.**

- A closed room fills from the base's oxygen store at 0.3 kg of oxygen per cubic metre of room. One cell is
  1 m³, and the room fills at 4 m³ a real second. It is breathable once full.
- Inside a full room you breathe base air: the HUD shows "BASE AIR" and the suit does not drain. The jetpack is off,
  and the suit refills from the store while you stand within 2 m of the inside face of the hatch.
- If a room stops being closed, its air is lost and the message "Room depressurised" shows.
- Two closed rooms that become one, when a wall between them is dug, keep both rooms' air, held to the new room's
  volume. Nothing is lost and no message shows.
- A room is rechecked when a block changes within 24 m of a hatch, and when a hatch is placed or taken.

**Building airtight** (user: "when we build, the point is to keep everything air tight").

- Airtightness is shown live while you build. Every block you place or dig within 24 m of a hatch rechecks its room
  at once. The HUD shows the nearest hatch's room as "Room: sealed", "Room: leaks (4 m)" or "Room: filling 60%",
  and the leak marker moves to the next leak.
- The block chosen for placing shows whether it seals. Its HUD picture gets a small "leaks" badge when it is loose or
  porous: regolith, sand, talus, gravel, sandstone and the like.
- Placing a leaking block into the wall of a sealed or filling room is refused with "That block leaks: use brick,
  glass or cut stone". This happens when the block borders a cell of that room, or when it goes in the leak shown for
  a hatch within 24 m. A sealed room cannot be broken by accident with the wrong block.
- Digging a block out of a full room's wall is allowed: the air is lost and the room depressurises. A sealed room is
  broken deliberately.
- With an empty oxygen store, a room cannot fill. It shows "No oxygen to fill the room".

## 5. Build mode

- B opens it, as now. The strip now shows the machines and the hatch, each picture with the count you own: solar
  array, water extractor, oxygen generator, hatch. Keys 1 to 4 choose.
- The ghost and placing rules for machines stay as in base.md, with legs and the 150 m range.
- A hatch snaps to the 1 m grid and needs both its cells empty. It is red, with a reason, otherwise.
- Click places one from the kit. X takes an aimed machine or hatch back into the kit.
- A hatch cannot be taken while you are in its room.
- Blocks are placed outside build mode, as they are now. A placed block cannot go into a machine's, the builder's or
  a hatch's footprint.

## 6. Saving

The base record changes:

- the machines and hatches (kind, position, turn);
- the builder unit's position, queue and tray;
- the kit counts;
- each room's fill state;
- the stores.

Placed blocks are world edits and save as world edits already do.

Base part 1 bases with habitat, corridor or airlock modules load with those modules removed and their whole cost
returned to the lander hold. Machines carry over.

## 7. Code

| File | Job |
|---|---|
| `src/geology/materials.ts`, `src/data/densities.ts` | The three new blocks, and what seals |
| `src/data/recipes.ts` | Pure: the builder's recipes and which blocks each takes |
| `src/game/builderUnit.ts` | Pure: queue, jobs, taking inputs, tray, JSON |
| `src/game/rooms.ts` | Pure: flood fill, closed or leaking, the leak cell, room volume, given a cell query |
| `src/game/base.ts` | Machines and hatches only; rooms' fill and air; kit counts; the old-save conversion |
| `src/game/builderView.ts`, `builderScreen.ts` | Three.js model and the HTML screen with block pictures |
| `src/game/baseView.ts`, `buildMode.ts`, `moduleModels.ts` | The hatch model, the leak marker, the strip with counts |
| `src/game/session.ts` | Wiring: unloading the builder, E at builder and hatch, breathing in rooms, rechecks |

Habitat, corridor and airlock code is removed, and so is the cost code (`baseCost.ts`) except what the old-save
refund needs. Numbers go in `src/data/tuning.ts` under `base`.

## 8. Testing

- **Unit tests** cover:
  - what seals;
  - the recipes' input rules;
  - the builder queue, including waiting for inputs, taking inputs in order and the tray;
  - room flood fill: closed, a gap, a porous floor, a leak cell on the boundary, a leak found on the escape path,
    and the fill limit;
  - room volume and fill;
  - the hatch crossing;
  - breathing in a full room;
  - depressurising when a block is dug;
  - JSON;
  - the old-save conversion.
- **Real GPU, all five worlds:**
  - the builder unit arrives;
  - dig regolith and make bricks;
  - build a 3 × 3 × 2 room with a brick floor and a hatch;
  - see a deliberate gap marked, close it, and see the room fill;
  - walk in and breathe base air;
  - dig a wall block out and see it depressurise;
  - frames hold 60.
- A screenshots page on the Desktop.
