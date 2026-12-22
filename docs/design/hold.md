# The hold and your own inventory

Status: written 2026-12-15 from the user's request: "in the craft I want to be able to manage the hold, add and
remove things, also I need to access my own inventory to remove things". The user approved the storyboard
(`hold-inventory-mockup.html`) with "looks good". Anything the storyboard does not show is a ruling, listed in the
hand-over.

It builds on [equipment.md](equipment.md): the equipment screen, its store tabs and its drag and drop. It also builds
on [gear.md](gear.md) (the hold, unloading on boarding, keep marks) and on block-digging (drops).

## 1. Decisions

| Topic | Decision |
|---|---|
| Hold tab | Aboard, the equipment screen (Tab) gets a **Hold** tab beside Locker, Backpack and Mule. It shows every block and ore lump the lander holds as pictures, each with its count and mass, plus a fill bar out of the hold's 40 t |
| Into the hold | Drag a stack from the Backpack or Mule tab onto the Hold tab. Only blocks and ore go in the hold; tools, packs and charges go to the Locker, as unloading does now |
| Out of the hold | Drag a stack from the Hold tab onto the Mule tab or the Backpack tab |
| How many | Dragging a stack of more than one opens a picker of pictures: 1, half, and "all that fit (n)", the last marked. A stack of one moves at once. Dropping on a store's own grid works like dropping on its tab |
| Refusals | A drop that cannot fit is refused with the reason, and nothing moves. Examples: "Too heavy for the backpack: one block is 1.5 t", "Mule full (9.8 of 10 t)", "Hold full (39.2 of 40 t)" |
| Mule tab aboard | Shown while the mule stands within 10 m of the lander (the boarding unload distance) |
| Removing | A **Set down** strip at the bottom of the store. Drop a stack on it and it leaves the inventory for the ground |
| Aboard | "Set down outside": the items land on the ground by the lander's door |
| Outside | "Set down here": the items land at your feet. Your backpack, hands and belt can be set down; worn suit parts stay locked outside, as now |
| Nothing destroyed | Set-down blocks and ore become ordinary drops, which last forever in the game and are saved. Set-down tools, packs and charges become item drops |
| Picking up | F on an aimed block or ore lump: onto a conveyor belt within 4 m of you, else into the mule within 8 m, else it stays ("No belt or mule near: the granite block stays"); never into the backpack (F to belt, 2026-12-22: the backpack is for gear and, later, artifacts). An item drop goes to a free hand, then the belt, then the backpack. F says why if nothing has room |
| Unloading on boarding | Unchanged: everything not marked "keep" goes to the hold and locker |
| Over the limit | The "Too heavy to jump" message added earlier now ends "Put something down (Tab)" outside |

## 2. Drops on the ground

- **Blocks and ore** use the existing drops: block drops carry a material, ore drops a commodity slot and tonnes. They
  are placed at the set-down point, spread on a small grid (0.6 m apart) so a stack lies as a visible pile. They are
  drawn and saved as drops already are.
  - An ore stack set down is one drop per lump, each at the stack's average mass: a stack keeps only its total, so the
    lumps' own masses were already averaged when they stacked.
  - A block stack is one drop per block.
- **Items** (lasers, packs, charges) are a new game-side list of item drops. Each holds one `Item`, so a charge stack
  is one drop with its count. Each is drawn with the existing item model (`itemModels.ts`) lying on the ground, under
  the shared materials (shader-stall rule: in the scene while the shaders warm). Item drops are saved per planet in
  the player record. F picks one up when aimed, within the same reach as drops.
- **The set-down point:**
  - Outside, it is the ground 0.8 m in front of your feet.
  - Aboard, it is the lander's spawn point (the foot of the door).
  - Drops fall to the ground and rest, as drops do.

## 3. The picker

- It appears beside the drop target: the stack's picture, then buttons "1", "½" (half, rounded up) and "All that fit
  (n)".
- n is worked out from the target's free mass and the stack's per-item mass, and for the backpack from both its own
  limit and the suit's limit.
- Esc or a click elsewhere cancels it.
- A stack that fits whole moves without the picker when it holds a single item.

## 4. Code

| File | Job |
|---|---|
| `src/game/equipView.ts` | `StoreId` gains `'hold'`; tabs, tiles and cargo for the hold |
| `src/game/equipment.ts` / `cargo.ts` | Pure: moving n items of a stack between cargos, with limits and reasons; how many fit |
| `src/game/groundItems.ts` | Pure: item drops (an Item and a position), stepping them to rest, aiming, taking, JSON |
| `src/game/groundItemsView.ts` | Three.js: item drops drawn with the item models |
| `src/game/equipmentScreen.ts` | The Hold tab, the picker, the Set down strip |
| `src/game/session.ts` | Wiring: hold store aboard, mule tab near the lander, set down (drops or item drops), F on item drops, saving |

## 5. Testing

- **Unit:**
  - moving n of a stack hold→mule, hold→backpack (refused for blocks), backpack→hold, mule→hold, with limits and
    reasons;
  - "all that fit";
  - item drops: placing, resting, aiming, taking, JSON;
  - setting down blocks and ore makes the right drops;
  - old saves without item drops load.
- **Real GPU, all five worlds:**
  - aboard, open the Hold tab;
  - move bricks to the mule (picker), ore to the backpack, ore back to the hold;
  - set down a stack outside the door;
  - step out and see it, pick one up with F;
  - outside, set down charges and see the load drop under the limit and jumping return;
  - pick the charges up again;
  - reload and the drops are still there;
  - frames hold 60.
