# Gear: mass, carrying, equipment and batteries

Status: approved 2026-12-12. Builds on [on-foot.md](on-foot.md) and replaces its backpack slots (4.5). The cockpit
that shows and manages all of this comes next, in its own design.

## 1. Decisions

| Topic | Decision |
|---|---|
| Mass | Real: blocks weigh their material's density × 1 m³; ore lumps their tonnes; gear its fixed mass |
| Hauling | A tracked carrier robot, the mule, carries 10 t and follows you; walkers and loaders are later upgrades |
| Picking up | By choice only: aim at a drop and press F; nothing flies to you on its own |
| Suit | Bears a fixed load in newtons, so its limit in kg depends on gravity; it slows you as it fills, then refuses more |
| Equipment | Owned gear lives in the lander; aboard, you fill 4 tool slots and choose spares |
| Batteries | The laser runs on packs; R swaps; packs recharge in the lander from the ship's power |

## 2. Mass

`src/data/densities.ts` gives every solid material its bulk density in t/m³, from standard values:

| t/m³ | Materials |
|---|---|
| 0.92 | Ice, Ice crust |
| 0.95 | Methane clathrate |
| 0.96 | Ammonia ice |
| 1.1 | Salt-stained ice |
| 1.5 | Regolith |
| 1.6 | Sand, Talus |
| 1.8 | River gravel |
| 1.9 | Laterite |
| 2.0 | Potash salt, Icy rock |
| 2.2 | Salt, Carbon-rich rock |
| 2.3 | Sandstone |
| 2.4 | Impact breccia, Gossan |
| 2.5 | Siltstone, Shale |
| 2.6 | Limestone, Bleached rock, Vein quartz, Leucogranite |
| 2.65 | Altered rock, Potassic rock |
| 2.7 | Granite, Granodiorite porphyry, Green altered rock |
| 2.8 | Impact melt rock, Kimberlite |
| 2.9 | Basalt, Dolerite |
| 3.0 | Gabbro |
| 3.2 | Skarn |
| 3.3 | Peridotite |
| 3.4 | Banded iron formation |
| 4.8 | Pallasite |
| 7.8 | Iron-nickel |

- A block drop weighs density × 1 m³ (a regolith block 1.5 t, granite 2.7 t, iron-nickel 7.8 t).
- An ore lump weighs its tonnes.
- Gear: laser 9 kg, battery pack 4 kg, charge 2.5 kg.

## 3. Picking up

- Drops lie where they fall and are never collected on their own. Aim at one (the same ray as the tools, out to the
  hand reach of 7 m) and the HUD shows its name and mass under the crosshair: "Granite block · 2.7 t".
- F takes the aimed block or ore lump (changed by F to belt, 2026-12-22; see logistics.md, section 4):
  - onto a conveyor belt within 4 m of you, when its run has a free metre;
  - otherwise into the mule, if the mule is within 8 m and has room;
  - otherwise it stays, and a message says why: "No belt or mule near: the granite block stays", "Mule full (9.2 of
    10 t)" or "Too heavy even for the mule (12 t)".
  - Blocks and ore never go into the backpack from the ground; it is for tools, packs and charges (and, later,
    artifacts). Tools, packs and charges go to a free hand, the belt or the backpack.
- The viewer keeps its automatic pickup into its stock (it is a developer tool).

## 4. The suit's load

- The suit bears 400 N beyond itself. Its limit on a planet is 400 / gravity kg: 667 kg on the asteroid, 333 kg on
  the ice moon, 250 kg on the moon, 105 kg on the storm world, 57 kg on the heavy giant.
- Everything on you counts: the tools in your slots, spare packs, charges and the backpack.
- Up to 60% of the limit: no effect. From 60% to 100%, walking, running, jump speed and jetpack lift fall in proportion,
  down to 50% at the limit. Past 100% (possible after changing planets): walk at 30% speed, no jumping, no jetpack.
- Nothing is picked up into the backpack past the limit.

## 5. The mule

- A tracked carrier: 10 t of cargo whatever the gravity. Drawn as a low-poly crawler with an open bed that shows its
  load (stacked block shapes in their colours, scaled to the tonnage).
- **Follow** (default): it keeps about 4 m behind you, up to 2 m/s on the flat, slower uphill and when loaded
  (down to 1 m/s at 10 t). It climbs steps up to 0.5 m and slopes up to 35°, using the same solidity as the player,
  and steers around what it cannot climb by trying headings either side of the direct one.
- **Stay**: G toggles it; it holds its place.
- **Stuck**: if it has not closed on you for 10 s while following, the HUD says "Mule stuck" with its distance. You dig
  a way, place blocks as a ramp, or go back to it.
- It never falls through unloaded ground (unknown solidity counts as solid). If a block change leaves it inside rock it
  moves up to free space, as the player does.
- Placing a block takes one of that material from the mule when it is within 8 m (the backpack first, if it holds
  one). The wheel chooses the material from what the backpack and a near mule hold.
- Boarding the lander with the mule within 10 m unloads the mule and the backpack into the hold (keep marks stay).

## 6. The lander hold

- 40 t. What does not fit stays where it was, with a message.
- Cargo everywhere (backpack, mule bed, hold, a body's backpack) is a list of items with masses: blocks by material,
  ore by commodity (tonnes), gear by kind. Stacks of the same kind merge.

## 7. Equipment

- Owned gear lives in the lander. Start: 1 laser, 3 battery packs, 10 charges. More kinds come with the economy.
- Aboard, the equipment panel lists what is stored and your 4 tool slots (keys 1 to 4). You put tools in the slots
  (the laser; charges) and choose how many spare packs and charges to take. The suit load shown updates as you
  choose. Changes happen only aboard.
- Keys: 1 to 4 tool slots; wheel chooses the block to place; R swaps the laser's pack; F picks up; G mule
  Stay/Follow. Number keys no longer choose blocks.

## 8. Batteries and power

- The laser fires only with a charged pack in it. A full pack lasts 300 s of firing at tier 1; drain scales with the
  tier's damage per second (`tierDamage[t] / tierDamage[1]`), so tier 5 lasts about 72 s.
- R swaps in the fullest spare pack in 2 s (no firing meanwhile); the spent one goes into the backpack.
- HUD: the laser's charge; a warning at 20%; "Laser battery empty: press R" at 0%.
- Aboard, packs in the lander and on you recharge at one full pack per minute each, drawing from the ship's power
  reserve: 50 kWh, a pack holding 0.5 kWh. If the reserve is empty, charging stops. The reserve refills while landed
  from the lander's solar panels at 2 kW in daylight (no day and night yet: always).
- Charges are spent and only come from the lander's stock until crafting exists.

## 9. Saving

The player record goes to version 2: owned gear and its charges, the 4 slots, the cargo of the backpack, the mule and
the hold, the mule's position and mode, and the ship's power. A version 1 record converts: backpack and hold items
become cargo in the hold, the player gets the starting gear, the mule starts beside the lander. Nothing is lost.

## 10. Code

All logic without Three.js and tested on its own:

| File | Job |
|---|---|
| `src/data/densities.ts` | Density per material |
| `src/game/mass.ts` | Mass of a drop, an ore lump or a piece of gear |
| `src/game/load.ts` | Suit limit for a gravity, and the movement factors for a load |
| `src/game/cargo.ts` | Mass-limited container with merging stacks and keep marks |
| `src/game/gear.ts` | Owned gear, tool slots, packs (charge, drain, swap), the charger and the ship's reserve |
| `src/game/mule.ts` | Mule movement (follow, stay, climb limits, stuck), against solidity |

The planet scene gains aimed-drop picking (a ray against drop positions) and a "take this drop" call; the game draws
the mule and feeds the load factor into the player's movement. All numbers live in `src/data/tuning.ts` (`gear`).

## 11. Testing

- Unit: densities cover every solid material; load factors at 0, 60, 80, 100% and over; cargo limits and merging;
  pickup routing (backpack, mule, too heavy, too far, full); pack drain per tier, swap, charging and an empty reserve;
  mule follow, stay, step and slope limits, getting stuck, never falling into unknown ground; v1 to v2 conversion.
- Real GPU on all five worlds: mine, pick up, load the mule, lead it over rough ground, run a pack flat and swap,
  board, unload and recharge; frames hold 60 with vsync on.
- Screenshots page on the Desktop.
