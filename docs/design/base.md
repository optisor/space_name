# Base, part 1: the outpost and its air

Status: written 2026-12-14 on the user's request ("base, go"), with no time to discuss. Every decision below is a
ruling taken on the user's behalf and listed in the hand-over for review. Builds on
[space-mining-game.md](space-mining-game.md) 6.1, [cockpit.md](cockpit.md) 4 (the ship's oxygen reserve, which
"base building (oxygen generator) refills") and [equipment.md](equipment.md).

## 1. Decisions

| Topic | Decision |
|---|---|
| Scope of part 1 | Building modules, a pressurised habitat you walk into through an airlock, power from solar arrays, water from ice, oxygen from water |
| Later parts | Day and night with batteries; water and food needs; greenhouse, storage tanks, workshop, bed; walkers and loaders |
| Where | On the surface, within 150 m of the lander (the lander is the base's core: its hold is the base's store) |
| How | B on foot outside opens build mode: a strip of module pictures, a ghost on the ground where you aim, click to build |
| Ground | Modules stand on adjustable legs (0.2 to 1.6 m), so the ground is never flattened; too steep or rough is refused |
| Joining | Pressurised modules have ports; a ghost within 2 m of a free port snaps to it and joins |
| Cost | Mined material from the lander hold: metal ore, copper ore and rock blocks |
| Testing | "Free building" in the debug panel, on by default until there is an economy (as the full locker is) |
| Removing | In build mode, X on a module takes it down and returns its whole cost to the hold |
| Pictures | The module strip shows pictures rendered from the module models, names only in tooltips |

## 2. Modules

| Module | Size | Ports | Pressurised | Job |
|---|---|---|---|---|
| Habitat | dome 7 m wide, 3.6 m high | 2 (opposite) | yes | A room you walk around in; a wall screen shows the base's status |
| Airlock | cylinder 2.6 m long, 2.4 m wide | 1 (inner end) | yes (when cycled) | Outer door: E cycles it (2 s); inside, the suit tank refills from the base's oxygen |
| Corridor | tube 4 m long, 2.2 m wide | 2 (ends) | yes | Joins two pressurised modules |
| Solar array | 4 × 2.5 m tilted panel on a mast | none | no | Power: rated 2 kW times the sun's height factor at the site |
| Water extractor | 2.5 m box with a hopper | none | no | Heats ice-bearing blocks from the hold into water |
| Oxygen generator | 2 m box with two tanks | none | no | Splits water into oxygen (electrolysis) |

- A pressurised space is one connected group of habitat, corridors and airlocks with at least one airlock. A group
  without an airlock cannot be entered.
- Outside modules (solar, extractor, generator) are on the base's network if within 150 m of the lander; no cables.
- Costs (kg from the hold): habitat 600 metal, 40 copper, 1500 rock; airlock 250 metal, 20 copper; corridor 150 metal,
  400 rock; solar array 60 metal, 30 copper, 120 rock (silicon from silicate rock); water extractor 200 metal,
  40 copper; oxygen generator 180 metal, 60 copper.
- Metal: ore of iron, nickel, aluminium or titanium in the hold, taken in that order. Copper: copper ore. Rock: any
  block in the hold that is not ice. Ore lumps are used whole or split by mass.

## 3. Air, water and power

Time runs at the suit's rate (a 10-minute tank stands for a real 8-hour suit, ×48), so machines run at 48 times
their real rate. Real figures, scaled:

- A person breathes 0.84 kg of oxygen a day: 1 kg of oxygen is 2,143 breathing-seconds of game time.
- Electrolysis: 1 kg of water gives 0.889 kg of oxygen for 5.5 kWh.
- Extracting water from ice (heat, melt, filter): 0.25 kWh per kg of water.
- A solar array makes 2 kW times the sun's height factor (the sine of its elevation at the site, never below 0).

| Block | Water share by mass |
|---|---|
| Ice | 1.0 |
| Ice crust, stained ice | 0.9 |
| Cryo ice | 0.85 |
| Methane ice | 0.5 |
| Icy rock | 0.4 |
| Water ore | 1.0 of its mass |

The base's stores: water (up to 2,000 kg), oxygen (up to 200 kg). Each second the network:

1. sums solar power;
2. runs the oxygen generator first (up to its 3 kW), then the water extractor (up to 2 kW), with what is left;
3. the extractor takes ice-bearing blocks from the hold one at a time while the water store has room;
4. the base's oxygen tops up the lander's oxygen reserve (cockpit 4), then breathing inside and suit refills draw on
   it.

With no extractor, no generator or no sun, the stores simply do not grow.

## 4. Inside

- E at an airlock's outer door: the door closes behind you, the lock cycles (2 s), the inner door opens. Leaving is
  the same the other way.
- While inside a pressurised group: you breathe the base's oxygen instead of the suit tank (the suit drains again if
  the base's oxygen is empty), the jetpack is off, and the helmet lamp is off. In the airlock, the suit tank refills
  from the base's oxygen.
- The habitat's wall screen (a canvas like the cockpit's) shows power in and used, water, oxygen, each machine and
  what it is doing.
- The HUD shows "BASE AIR" while you breathe it. The cockpit's life support screen adds the base's water and
  oxygen.
- Walls are solid. The player moves against the planet's blocks and the modules' shapes together.

## 5. Build mode

- B (on foot, outside a pressurised group) opens build mode; B or Esc closes it. Tools are put away while in it.
- A strip of module pictures along the bottom; 1 to 6 or a click chooses one. Its cost shows under each picture, red
  when the hold lacks it.
- The ghost stands where you aim, up to 12 m away, and turns with the mouse wheel in 15° steps. Near a free port it
  snaps to the port and lines up.
- The ghost is green when it can be built, red when it cannot, with the reason in a line under the crosshair:
  "Too steep", "Blocked", "Too far from the lander", "Needs 120 kg more metal".
- Click builds it: the cost leaves the hold and the module unfolds (1 s).
- X on a module takes it down, unless you are inside it or anything joined through it would lose its only airlock
  while you are inside.
- Blocks cannot be dug or placed inside a module's footprint.

## 6. Saving

The base is saved per planet: each module's kind, position, turn and leg heights, and the stores. A new record in
the player's planet save; older saves load with no base.

## 7. Code

| File | Job |
|---|---|
| `src/data/modules.ts` | Pure: each module's size, ports, costs, power and rates |
| `src/game/base.ts` | Pure: the base (modules, ports, pressurised groups, stores), placing rules, snapping, the network tick, JSON |
| `src/game/baseShape.ts` | Pure: the modules' collision shapes as a solidity function the player moves against |
| `src/game/baseCost.ts` | Pure: paying and refunding costs from the hold |
| `src/game/moduleModels.ts` | Three.js: the module models, ghost material, unfolding |
| `src/game/baseView.ts` | Three.js: the built modules in the scene, doors, the wall screen |
| `src/game/buildMode.ts` | Build mode: aim, ghost, snapping, the picture strip, placing and removing |
| `src/game/session.ts` | Wiring: keys, breathing inside, airlock cycling, saving |

Numbers in `src/data/tuning.ts` under `base`.

## 8. Testing

- Unit: placing rules (slope, legs, overlap, range), port snapping, pressurised groups, costs paid and refunded
  (metal order, split ore), the network tick (priorities, rates, stores full, no sun), breathing and refills from the
  base, the collision shapes (walls, door openings, floor), JSON and old saves without a base.
- Real GPU on all five worlds: build each module, join habitat, corridor and airlock, walk in, breathe base air,
  refill the suit, read the wall screen, remove a module and see the refund; frames hold 60.
- Screenshots page on the Desktop.
