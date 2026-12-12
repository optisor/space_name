# Block digging: Design

Date: 2026-12-12
Status: approved in brainstorming, for review

This replaces the smooth carving of [digging-engine.md](digging-engine.md) with block digging. It is still the first of
the three parts of milestone 1 (digging, then flight, then on foot). After trying smooth carving in the viewer, the
player wanted the ground to work as blocks: every 1 m block always exists, and you break it, collect it and place it.

## 1. Goals

- The ground is made of 1 m blocks that always exist. You break them one at a time, over a time set by hardness, and
  collect what drops. You can place collected blocks back.
- Nature stays smooth; what the player changed is a cube. Untouched ground, caves and lava tubes keep their current
  smooth shape and look. A broken block cuts an exact 1 m cube out of it; a placed block is a full cube.
- All four tools work on blocks.
- One engine for the viewer now and the game later. Most of the digging engine stays.

## 2. Decisions

| Topic | Decision |
|---|---|
| What is blocks | Smooth surface and smooth far ground; wherever you dig, 1 m blocks |
| Block size | 1 m, on the existing 1 m grid. A 4 m geology cell holds 64 blocks |
| Breaking | Hold to break; time set by hardness; cracks in 5 stages; progress resets if you let go or look away |
| Drops and placing | Broken blocks drop items that you collect; collected rock and regolith can be placed |
| Tools | All four, block-based: laser (one block), charge (sphere), borer (3 x 3 column), vehicle (4 x 4 tunnel) |
| Where a cut meets smooth ground | Clean cube cuts: the rim follows the ground's curve, cut faces are flat with crisp edges (option A of the block look mockups) |
| How it is built | Rework the digging engine: keep chunks, sampling, worker, saving and the far-ground seam; replace the dig grid, mesher, tools and fresh-cut look |

## 3. Blocks

- A block is the 1 m cube with integer corner `(x, y, z)` in planet coordinates. A block exists if the natural
  solidity is positive at its centre or anywhere on the 1 m sample grid at its corners; that is, if any of the
  natural ground is inside it. Its material, ore grade, ore commodity, hazard and fractured flag are those of the
  natural sample at its centre (or, if the centre is open, the solid corner sample nearest the centre).
- Each block has one state byte:

  | Value | State |
  |---|---|
  | 0 | Untouched: the natural ground, as the planet file and fine detail give it |
  | 1 | Broken: the whole cube is air |
  | 2 to 255 | Placed: a full cube of material id `value - 2` |

- Only non-zero states are stored. The planet file is never changed.
- Solidity of any point, used by the mesh and by collisions, is: inside a placed block → solid; inside a broken
  block → air; otherwise the natural solidity, as now.
- Placing is allowed only into a cube that is air: broken, or with no natural solid inside it (open cave, air above the
  surface).

## 4. Breaking

- **Aim.** The hand tool targets the first block a ray from the camera hits, out to `blockDig.reach` (7 m). The ray
  hits the real surface: smooth ground, a cut face or a placed block. The targeted block gets a thin outline; the face
  the ray entered through is highlighted, as that is where a placed block goes.
- **Time.** Breaking time in seconds is `blockDig.breakTime[hardness]`:

  | Hardness | Examples | Time |
  |---|---|---|
  | 1 | Regolith, sand, salt, ice | 0.3 s |
  | 2 | Sandstone, shale, limestone | 0.8 s |
  | 3 | Basalt, altered rock | 1.5 s |
  | 4 | Granite, gabbro | 2.5 s |
  | 5 | Iron-nickel | 4.0 s |

  Each tool tier above the block's hardness multiplies the time by `blockDig.tierSpeedup` (0.7). Fractured rock
  multiplies it by `blockDig.fracturedSpeedup` (0.7). A placed block breaks in its material's time.
- **Too hard.** If the tool tier is below the block's hardness, nothing happens and the outline turns red.
- **Cracks.** A crack overlay on the targeted block shows progress in 5 stages.
- **Reset.** Letting go, aiming at another block, losing pointer lock or leaving the window resets progress.
- **Done.** The block drops its items and adds a line to the dig report. A natural block's state becomes 1. A placed
  block's state becomes 1 if its cube holds natural ground, and 0 if it does not (an empty cube is the same as
  untouched).

## 5. Tools

| Tool | Blocks it breaks |
|---|---|
| Hand laser | The targeted block, timed as in section 4 |
| Charge | Placed like now, up to `tools.charge.reach`. After a `blockDig.chargeFuse` (2 s) fuse it breaks every block whose centre is inside a sphere 2 to 4 blocks across (chosen in the toolbar) and whose hardness its tier can cut. Half of the drops (`blockDig.chargeDropShare` 0.5) are lost, chosen deterministically from the block position |
| Borer | Set on the ground under the aim point. Breaks a 3 x 3 column downward, one layer at a time. Each layer takes the breaking time of its hardest block. It stops at the 500 m floor, at a layer with a block its tier cannot cut, or when pointer lock or focus is lost |
| Vehicle | While F is held, breaks a tunnel 4 blocks wide and 4 tall ahead of the camera, one 4 x 4 slice at a time. Each slice takes the breaking time of its hardest block, so the vehicle slows in hard rock |

Hardness tiers 1 to 5 stay, chosen in the toolbar as now. Each break, or each charge blast or borer layer or
vehicle slice, produces a dig report as now: volume per material, ore removed per commodity, and whether it broke into
water, gas or brine, or dug in fractured rock. Hazards stay report lines; flooding and gas come with the on-foot part.

## 6. Drops, stock and placing

- **Drops.** A broken block drops one item: a 0.25 m cube of its material. If the block holds ore it also drops an ore
  lump in the commodity colour, carrying the ore tonnes of that block (from grade and the fine-detail ore share, as
  the dig report counts it now). Items pop out of the block, fall under the planet's gravity, rest on the first solid
  surface and turn slowly. They are not saved and vanish after `blockDig.dropLife` (300 s). At most `blockDig.maxDrops` (1024) are alive at once; past that the oldest vanish first, so a long borer or vehicle run keeps its newest drops.
- **Pickup.** In the viewer the player is the free camera. Any drop within `blockDig.pickupRadius` (2 m) of the camera
  flies to it over 0.2 s and is added to the stock.
- **Stock.** A panel in the 3D view lists block counts per material and ore tonnes per commodity. The stock is saved
  per planet in the browser beside the blocks. The full inventory, weight and limits are part of the on-foot design.
- **Placing.** Keys 1 to 9, or the toolbar, choose a material from the stock. A right-click places one block of it into
  the cube in front of the highlighted face, if that cube allows placing (section 3), the stock has one, and the cube
  does not overlap a 0.4 m sphere around the camera. Ore lumps cannot be placed. Breaking a placed block takes its
  material's time and returns the block to the stock.

## 7. Mesh and look

- **Mesher.** Each 32 m chunk's mesh has three parts:
  1. The smooth natural surface, from surface nets as now, with every triangle clipped exactly against the broken
     cubes it crosses, so no smooth surface is left inside a broken block.
  2. Cut faces: each face between a broken block and a non-broken neighbour, clipped to where the neighbour's natural
     ground is solid. The clip follows the natural surface on the face, sampled at `blockDig.faceStep` (0.25 m), so a
     cut on the rim follows the ground's curve. Faces of a broken block against a placed block are drawn by the placed
     block instead.
  3. Placed blocks: each full face whose neighbour is not solid.
  Cut faces and placed faces lie exactly on the 1 m grid. Edges where they meet the smooth surface are shared, so the
  mesh has no cracks.
- **Look.** Smooth ground keeps the current ground and rock look. Cut faces and placed blocks use the rock look of
  their material and ore, projected flat on the face, with glints on ore as now, and a thin darkening along each block
  edge so blocks can be counted. The fresh-cut tint and tool marks are removed. A crack overlay shows break progress.
- **Far ground.** Unchanged: beyond about 100 m the height-grid tiles draw the ground, with the hole mask and skirt
  where they meet the near chunks.

## 8. Code layout

`src/voxel/` keeps `solidity.ts`, `detail.ts`, `chunks.ts`, `buildQueue.ts`, `client.ts`, `worker.ts`, `workerCore.ts`,
`saveQueue.ts` and `store.ts`, changed where they meet the new block state. Changes:

| Module | Job |
|---|---|
| `blocks.ts` (replaces `digGrid.ts`) | Per-chunk block-state grids (one byte per block), keys, compression, encode and decode |
| `blockInfo.ts` | What a block is: exists, material, ore, hazard, hardness, fractured |
| `breaking.ts` | Break time, tier check, progress and reset rules; pure and tested |
| `tools.ts` | The four tools as block patterns: which blocks, in which order, with which timing; the dig report |
| `mesher.ts` | Surface nets with triangle clipping, cut faces and placed faces |
| `aim.ts` | The ray from the camera to the first hit block and face |
| `drops.ts` | Drop items, their fall and rest, lifetime and pickup |
| `stock.ts` | The stock: counts per material, ore per commodity, saving |

`src/viewer/` gains the aim outline, crack overlay, stock panel and placing keys; `borer.ts` becomes a block-layer
stepper. `src/render/` loses the fresh-cut and tool-mark terms and gains block-edge darkening and the crack overlay.
Tuning gains a `blockDig` section with the values named above.

## 9. Saving

Block-state grids are saved per 32 m chunk in IndexedDB `deepcore-digs`, keyed by planet id, generator version and
chunk, using the existing save queue. The key gains a format marker, so smooth-carving digs are treated as stale and
the viewer offers to clear them with the existing message. The stock is saved under the planet id in the same store.

## 10. Errors

As in the digging engine: if the worker fails, meshing falls back to the main thread; if saving fails, the "cannot
save" note shows and play continues. Placing or breaking where the chunk is not loaded yet does nothing.

## 11. Testing

- Block state: set, get, encode and decode round trip, compression, stale format detection.
- Block info: a block on the surface, a block in a cave wall, an ore block, a hazard block.
- Breaking: times per hardness, tier speed-up, fractured speed-up, too-hard, reset.
- Tools: the exact block set of each tool, charge drop loss, borer and vehicle stopping rules.
- Mesher: closed mesh with no holes; cut and placed faces exactly on the grid; a rim cut follows the natural surface
  to within `faceStep`; no smooth triangle inside a broken block; placed block in air and in a cave.
- Drops and stock: drop items per block, ore tonnes, pickup radius, lifetime, placing rules, stock save and load.
- Browser check on the real GPU, on all five worlds: break, place, each tool, drops and pickup, reload keeps blocks and
  stock, no console errors. Screenshots in a local HTML page on the Desktop.

## 12. Targets

- 60 fps on the GTX 1650 Ti at High.
- A broken block disappears within 2 frames of its break finishing.
- Rebuilding a chunk under 5 ms.
- Shader compile within 9.0 s.

## 13. Done

The player can open any of the five worlds in the viewer's 3D view, break blocks with all four tools at the right
speed for their hardness, collect the drops, place blocks back, see where they dug on the map, and find it all again
after a reload, within the targets above.
