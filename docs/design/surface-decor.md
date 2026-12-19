# Surface decor: solid, much more of it, and things to do with it

Today the rocks on the surface are only a picture. The game never checks them, so you walk straight through them. This
design makes every piece of surface decor a real shape, adds many more pieces and eight new kinds (twelve with the
"and more"), and gives each kind a use: you can break it for material, read what it hints at below, search old probe
wrecks, and tap gas vents with a new machine.

Storyboard: [docs/storyboards/surface-decor-mockup.html](../storyboards/surface-decor-mockup.html), answers in
[docs/storyboards/answers/surface-decor.json](../storyboards/answers/surface-decor.json):

- walking into rocks: solid, and small ones roll aside (B);
- which new decor: all eight (meteorites, ice, crystal geodes, wind pillars, basalt columns, gas vents, old probe
  wrecks, more boulders, pebbles and rubble), with the note "and more";
- what you can do with it: break it for material, read what is under it, salvage wrecks, tap vents (A, B, C and D).
  Picking up and placing whole small rocks was not chosen;
- how much more: the note "from x3 to x30 depending on the world and location".

## 1. One set of decor for drawing and for the game

- **One source.** The same deterministic scatter makes the decor you see and the decor that stops you, breaks and is
  read. What you see near you is what blocks you.
- **Squares.** The planet is cut into 20 m squares. Each square's decor comes from the planet's seed and the square
  alone, so it is the same every visit and on every machine.
- **Two passes per square.**
  - The big pass makes the rocks of 0.6 m and more, and every other kind but iron concretions.
  - The small pass makes the rocks from 0.3 m to 0.6 m, and iron concretions.
  - Each pass has its own random stream, so far ground can be drawn from the big pass alone and still match what the
    game sees up close.
- **Cells.** A square is read as 4 × 4 cells of 5 m. The ground (its material, slope and the landforms over it) is
  read once at each cell's middle, and the cell's pieces are scattered over it. Only each piece's height is read
  where it stands. This keeps a square's cost to 16 ground reads.
- **Which rock.** Most ground has regolith or talus on top. The ground's look (sand, talus, bare lava) is the top
  material. The kinds tied to a rock (ice, sandstone, basalt) read the rock under the regolith, since that is what
  weathers out onto the surface. Without this, regolith hid nearly every ice and sandstone ground.
- **Ids.** A piece's id is its square and its place in the square's list: `(square × 4096) + n`. The big pass numbers
  its pieces from 0, the small pass from 2048. Probe wrecks, which are placed per planet, use ids from 2³¹ up. An id
  never changes while the scatter stays the same.
  - A pass never holds more than 2048 pieces: past that no piece is made. The densest real square holds about 200
    in a pass, so this never cuts in today; it keeps an id from running into the other pass or the next square.
- **The smallest piece is 0.3 m across.** Anything smaller is left to the ground's look, as today. Every piece of
  0.3 m and more is solid.
- **The game does not depend on the quality setting.** The game builds the decor within 48 m of you and 44 m of the
  mule, whatever the quality. The quality setting only changes how far and how small the renderer draws beyond that
  (section 12).

## 2. The kinds

Each row says where a kind appears, how big it is, its solid shape, whether it rolls, what breaking it gives and the
lowest laser that cuts it. "Per ha" is pieces per hectare (100 × 100 m).

| Kind | Worlds | Where | Size | Solid shape | Rolls | Breaks into | Laser |
|---|---|---|---|---|---|---|---|
| Rock (boulders, rocks, pebbles) | all | everywhere: today's rule times section 3's table, plus section 3's boulders | 0.3 m to the world's largest (6 m; 14 m on the asteroid) | dome | 0.25 to 0.6 m tall | the world's rock (below) | 1 |
| Meteorite | all | 1 per ha (3 on the asteroid); 6× on the floors of fresh craters; 4× within 400 m of a metal deposit | 0.5 to 2 m | dome, in a drawn pit ring | no | iron-nickel; nickel ore | 2 |
| Ice boulder | ice, moon | ice world: 15 per ha on ice ground (6 on other ground but sand), plus 20 per ha in chaos fields; moon: 30 per ha on the floors of craters 50 m across or more | 0.4 to 3 m | dome | yes | water ice | 1 |
| Ice spike (penitentes) | ice | fields of 8 to 24 spikes within 7 m, in 10% of squares on ice ground flatter than 10° | 1 to 3.5 m tall, 0.25 to 0.6 m base radius | cone | no | water ice | 1 |
| Crystal geode | moon, giant, ice, asteroid | 0.6 per ha; 3× on steep ground and talus | 1 to 2.5 m | two dome halves; the crystals inside are drawn only | no | vein quartz; gem ore | 2 |
| Wind pillar (hoodoo) | storm | 6 per ha on slopes of 12 to 35° of sandstone, siltstone or talus; 1.5 per ha on other ground but sand | 3 to 8 m tall; stem radius 0.6 to 1.4 m; cap 1.4× the stem | column, with a dome cap | no | sandstone (stem), limestone (cap) | 1 |
| Basalt columns | any world where the ground is basalt (the giant's lava fields) | 3 clusters per ha on bare basalt, 1 where regolith covers it; 3 to 9 columns each | 1 to 4 m tall, 0.35 to 0.5 m radius | column (drawn as a hexagon) | no | basalt | 1 |
| Gas vent | giant, ice | 0.3 per ha (about 3 in every 300 × 300 m); plus 2 within 40 to 130 m of each landing area | mound 1.2 to 2 m radius, 0.4 to 0.8 m tall | dome | no | does not break | none |
| Old probe | all | one 150 to 400 m from each landing area, and 2 more anywhere | body 2.4 × 1.4 × 1.1 m; its panel and mast are drawn only | box | no | probe alloy (new), 2 blocks | 1 |
| Impact glass | moon, asteroid | 3 per ha anywhere, plus 60 per ha times the crater ejecta strength (fresh craters, 1 to 2 radii out) | 0.3 to 1.2 m | dome | yes | impact melt rock; moon glass ore | 1 |
| Iron concretions | storm | 60 per ha on sandstone and siltstone, 10 per ha on other ground but sand | 0.3 to 0.6 m | dome (round) | yes | storm pearl ore, else iron ore | 1 |
| Sulfur crust | giant | 3 to 8 mounds 3 to 10 m round each vent | 0.5 to 1.5 m radius, 0.3 to 0.8 m tall | dome (flat) | no | sulfur ore | 1 |
| Salt-stained ice | ice | 2 per ha on ice ground (0.8 on other ground but sand), plus 40 per ha times the chaos strength | 0.5 to 2.5 m | dome | yes | salt-stained ice; sea salts ore | 1 |

- **The world's rock.** Rocks break into the rock of their world: impact breccia on the moon, sandstone on the storm
  world, basalt on the giant, icy rock on the ice moon, carbon-rich rock on the asteroid.
- **The "and more" kinds** are the last four rows, one per world but the asteroid. Each is real geology for its world:
  - impact glass: melt thrown out of fresh craters, as on the Moon;
  - iron concretions: hard balls that grew in groundwater in sandstone and weather out onto the surface, as on Mars;
  - sulfur crust: what the gas of a fumarole leaves round it, as on Io and at Earth's volcanoes;
  - salt-stained ice: brine that welled up through chaos terrain and froze, as on Europa.
- **Kinds whose only yield is ore** (iron concretions, sulfur crust) appear only on planets whose palette holds their
  ore, so none breaks for nothing.
- **A geode's gem** is the first of void crystal, frost opal and moon glass that the planet's palette holds. With none,
  a geode gives quartz only.
- **A meteorite's ore** is nickel, or iron where the palette has no nickel, or none where it has neither.
- **No decor stands on a landing pad**: none within a landing area's radius plus 5 m, so the lander never lands on a
  rock.
- **Fresh craters** are crater landforms with an age under 0.3. A crater's floor is the part within 0.7 of its radius.

## 3. How much more

- **Rocks: a multiplier on today's density.** Today's density (rocks of 1 m and more per hectare) is a sum of five
  parts: open ground, crater rims, steep ground, talus and lava (and chaos fields on the ice moon). Each part is
  multiplied by its own number, per world:

| World | Open ground | Crater rims | Steep ground | Talus | Lava | Chaos fields |
|---|---|---|---|---|---|---|
| Moon | 12 | 15 | 12 | 12 | none | none |
| Storm | 3 | none | 8 | 8 | none | none |
| Giant | 3 | none | 8 | 8 | 10 | none |
| Ice | 30 | 25 | 20 | 20 | none | 30 |
| Asteroid | 3 | none | none | none | none | none |

  So open plains get 3 to 30 times today's rocks (the moon and the ice moon, whose plains were nearly bare, the
  most), and rims, talus, lava and chaos fields 8 to 30 times. "None" is a part the world has none of today.
- **Boulders.** On top of that, big rocks that sit on the ground rather than in it: the boulders you see from afar and
  walk round.
  - Per hectare on open ground: moon 50, storm 14, giant 14, ice moon 50, asteroid 60.
  - Three times as many at full strength of the roughest part there (a fresh rim, steep ground, talus, bare lava or a
    chaos field). Almost none on sand and salt, as for rocks.
  - From 1 m to the world's largest, the count of size d or more going as d^−1.8 (flatter than the rocks', so more
    big ones). A share of 5 to 25% is buried, against 15 to 45% for rocks.
  - All in the big pass.
- **The ceiling.** No square holds more than 0.6 pieces per m², counting every piece from 0.3 m, boulders too. Where
  the multiplied density would pass that, every rock and boulder in the square is kept with the same lower chance, so
  the mix of sizes stays the same. A rim's rubble field is about one piece in every 2 m²; most of those are pebbles you
  step over.
- **Sizes.** Rocks follow today's rule: the number of rocks of size d or more goes as d^−2.6, capped at the world's
  largest. Counting from 0.3 m instead of 1 m gives about 23 times as many pieces, most of them small.
- **What that looks like.** Measured by a test on a generated planet of each world, on 6 discs of 40 m radius on open
  ground 150 to 300 m from the landing areas (`tests/decor/worlds.test.ts`), on average per disc:

| World | Pieces | 0.3 m tall or more | Over 1 m tall | Before this retune |
|---|---|---|---|---|
| Moon | 279 | 49 | 6.5 | 32 to 137 pieces, none over 1 m |
| Storm | 1711 | 125 | 7.5 | 1000 to 1800, a few over 1 m |
| Giant | 2827 | 205 | 15 | 1800 to 3000 |
| Ice moon | 158 | 45 | 16 | 29 to 1103 |
| Asteroid | 3020 | 222 | 10 | 1800 to 3000 |

  - Every kind of each world is met within 150 m of a typical spot (2 of 3 spots or more); ice on the moon lies only
    on wide crater floors, so near some spots and not others.
  - Vents away from the landing areas: about 3 in every 300 × 300 m on the giant, 2 on the ice moon.
  - A fresh rim on the moon reaches the ceiling, and the asteroid's rubble reaches it everywhere.

## 4. Solid

- **Shapes.** Each piece has one simple solid shape: a dome (a half ellipsoid), a column, a cone or a box. A wind
  pillar is a column with a dome cap. A geode is two domes.
  - A rock's dome is set from its drawn shape: its radius is 90% of its drawn half width, its top 95% of its drawn top.
    So you may sink a hand's width into a rock's edge, but you are never stopped by air.
  - Below the ground line every shape is a straight column, so you never slip under a piece.
- **Standing and climbing.** Decor is ground like any other: you stand on it, step up onto it with your boots' step
  height, jump onto it and fly over it with the jetpack. The flat tops of basalt columns and the caps of wind pillars
  are ledges.
- **Pebbles.** Pieces under 0.25 m tall are stepped over (any boots step 0.55 m).
- **Knee-high rocks roll aside.**
  - Which: rocks, ice boulders, impact glass, iron concretions and salt-stained ice from 0.25 m to 0.6 m tall.
  - When you walk into one on the ground, it is pushed ahead of you along your walk, clear of your body by 5 cm.
  - It then rolls on at your walking speed, slowing by 1.2 m/s² on the flat (about 0.6 m from a walk). Downhill it
    gains 60% of the slope's pull, uphill it loses it, so on a steep slope of a heavy world it runs on downhill. It
    stops below 0.05 m/s, after 4 m, or after 3 s.
  - It tumbles as it rolls: it turns about the axis across its way by the distance over its radius.
  - At most 8 pieces roll at once. A ninth waits as a fixed rock until one stops.
- **What a rolling piece never passes into.** It moves in 5 cm steps. A step is refused when, at the new spot, its
  footprint would touch:
  - a base piece or the lander;
  - the mule;
  - a placed block, or ground standing above the piece's foot (a wall);
  - another piece of decor;
  - you, other than the push.
  - It is also refused where the ground rises more than 30% of the piece's radius in one step.
  
  A refused step stops the piece where it is. A push that is refused at once leaves the piece where it was: it is then
  an ordinary solid rock, which you step onto or go round.
- **Where it stops it stays.** A rolled piece's spot and its turn are saved (section 11).
- **The mule** drives over pieces up to its 0.5 m climb like any bump. Its route planner treats taller pieces as walls
  and bends round them. The mule does not push rocks.
- **Drops and items you set down** rest on the ground, not on decor. Laying a pile of items picks spots clear of decor.
- **The shoulder camera** stays out of decor as it stays out of rock.
- **Under a wind pillar's cap you are out of the wind** (the roof check sees it), as under any overhang.

## 5. Breaking

- **With the laser.** Aim the laser at a piece within the laser's reach (7 m) and hold. Decor in front of a block is hit
  first.
- **Only the laser.** Decor takes the aim from a block only for the laser. Placing a block, a charge and the borer aim
  at the block behind a piece as before; the visor still reads the piece.
- **How long.** A piece's health is its lumps (below, at least 1) times the health of one block of its material at
  that material's hardness: breaking a piece takes as long as digging out its lumps. Damage stays on the piece while
  you are near it, but is not saved. Small pieces with no lumps take half a block's health.
- **Laser tiers.** The material's hardness sets the time as it does for blocks. Two kinds also need a laser tier:
  - meteorites (iron-nickel, hardness 5) need Laser 2;
  - geodes (quartz, hardness 4) need Laser 2.
  - With a lower laser, the beam shows but does no damage, and the HUD says "Too hard for Laser 1: it takes Laser 2 or
    better". The pack is not drained for it, nor for a vent.
- **What it gives.** A broken piece drops lumps round where it stood. They fly to you, the mule or the hold as dug
  blocks do. Past the drop limit (1024 lying) the oldest drops go, as when digging.
  - **Blocks.** Its volume above the ground, rounded, at most 8, in blocks of its kind's material.
  - **Ore.** If its kind has an ore that the planet's palette holds, one ore lump of `volume × t per m³`:
    - meteorite: nickel (or iron), 0.6 t per m³;
    - geode: its gem, 0.15 t per m³;
    - impact glass: moon glass, 0.4 t per m³;
    - iron concretions: storm pearl at 1.5 t per m³, or iron at 2 t per m³;
    - sulfur crust: sulfur, 1.2 t per m³;
    - salt-stained ice: sea salts, 0.2 t per m³.
  - **Ore lumps under 20 kg are not made.**
  - **Nothing at all.** A piece with no block and no ore crumbles: "Too small to keep: it crumbled".
  - **A group breaks as one.** A wind pillar (stem and cap) and a geode (both halves) break as one piece, their lumps
    together.
- **Every kind's yield has a use.**
  - Water ice and salt-stained ice feed the water extractor (their water shares are 1 and 0.9).
  - Ore lumps are the game's ore: they go to the hold for the mothership and the trade posts to come.
  - Sandstone feeds the builder's glass recipe.
  - Every block that seals (all of these but sandstone) builds an airtight wall.
  - Iron-nickel is the hardest block in the game (hardness 5).
  - Probe alloy is the lightest wall block (below).
- **Probe alloy (new material).** No existing material is a spacecraft's hull, so one is added.
  - It is aluminium honeycomb and frame: density 0.8 t per m³, hardness 3, it seals.
  - A block weighs 800 kg, against 2 to 3 t for stone, so the mule carries 12 of them.
  - It is never made by the planet's generator, like the builder's blocks.
- **Vents do not break.** Aimed at with the laser, the beam shows and the HUD says "A gas vent: tap it with a vent tap".

## 6. Reading

- **Aim at a piece within 7 m** and the visor line names it and says what it hints at. This works with any helmet: it
  is what you see by eye.
- **Two kinds hint at what lies below:**
  - **Meteorites mean metal nearby.** The survey helmet (tier 3) adds where.
    - The hint names the nearest deposit within 600 m whose ores hold nickel, iron or platinum metals:
      "Meteorite: iron-nickel. Metal nearby: Nickel".
    - With the survey helmet it adds where: "about 240 m to the north-east".
    - Where the only metal is a layer under the whole planet, it says so: "Iron lies in a layer under this ground".
    - With no such deposit near, the line says "No metal ore within 600 m: it fell alone".
    - Meteorites are 4 times as common within 400 m of such a deposit, so the hint is often true.
  - **Vents mean ice or gas under them.**
    - The hint names what the vent's gas comes from, from the planet's deposits: a cryovolcanic dike (water and
      ammonia), clathrate (methane), clean ice (water), or hot rock (steam and sulfur on the giant).
    - Every helmet reads it: the source is named, not placed.
- **The other kinds** have a fixed line each (in the plan's hint table), for example:
  - "Wind pillar: soft sandstone under a hard limestone cap, cut by the wind";
  - "Basalt columns: lava cooled and cracked into columns. Lava reaches the surface here";
  - "Old probe: crashed long ago. E to search it" (or "Searched").
- **The aimed piece** is outlined as an aimed block is, by a box round it.

## 7. Salvage

- **Searching.** Stand within 2.5 m of an old probe and press E (after every other use of E: screens, hatches, boarding,
  the builder, bodies). Its loot is laid on the ground beside it, and the HUD lists it: "Searched the probe: battery
  pack, 4 charges, Laser 2".
- **Once each.** A wreck is searched once, and that is saved. A searched wreck looks dark: its light is off and its
  hatch is open.
- **Room on the ground.** Items lying on the ground keep to the drop limit too: past 1024 the oldest go.
- **The loot is fixed per wreck,** from the planet's seed and the wreck's number:
  - always a battery pack, charged 20 to 80%;
  - always 2 to 6 charges;
  - 30% of wrecks: a laser, Laser 2 (three times in four) or Laser 3;
  - 25% of wrecks: a helmet, Lamp helmet (two times in three) or Survey helmet.
- **Breaking a wreck** gives 2 blocks of probe alloy. Broken before it was searched, its loot falls out as well.

## 8. The vent tap

- **What it is.** A new machine: a squat hood over a vent with a condenser and fins.
  - Size 1.8 × 1.8 m, 2.2 m tall, on four legs.
  - It uses 1 kW and is in the "Machines" group of the build bar.
  - The starter kit has 1, and old saves get 1 (less any placed), as earlier machines did.
- **Where it stands.** Only over a gas vent. Aimed within 4 m of a vent that has no tap, the ghost snaps onto it.
  Elsewhere it is refused: "A vent tap stands only over a gas vent". The base's range rule (150 m from the lander)
  still holds, which is why every landing area on the giant and the ice moon has 2 vents within 130 m.
- **What it gives.** The vent's water vapour, condensed, into the base's water store: 8 kg an hour at the machines'
  rate, the same as a water extractor at full power, with no ice to haul.
  - The oxygen generators split that water into air for the rooms, the suit and the lander, as they do now.
  - Every vent gives the same flow.
- **Running.** It runs while it has power and the water store is under its "Stop at" setting, as an extractor does.
  - Its world screen says "Tapping · 8 kg/h", "Water store full", "No power" or "Switched off". Switched off, it says
    so, whatever the power.
  - Its screen sits on its −x side just outside its fin ring, between two fins.
  - Its screen's controls are the extractor's: Power and Stop at.
- **The vent under it.** While a tap stands on it the vent's plume is hidden and the tap puffs from its own stack while
  it runs. Taking the tap back frees the vent.
- **Gas for fuel is out of scope.** The reactors burn uranium, and nothing in the game burns gas.

## 9. Building and digging over decor

- **Base pieces.**
  - Every piece you build (machines, hatches, belts, poles, lamps, lifts) is refused when its footprint touches decor
    taller than 0.6 m, a vent (except the vent tap) or a wreck: "A boulder is in the way: break it first" (with the
    kind's name).
  - Smaller decor in the footprint is hidden while the piece stands, as rocks are hidden today, and is back if the
    piece is taken back.
  - Moving a piece (edit) follows the same rules at its new spot.
- **Old saves.** Decor of any size under a piece that already stands is hidden the same way, so no old base finds a
  boulder through it.
- **Placed blocks.**
  - A block whose cube touches decor taller than 0.6 m is refused: "A boulder is in the way: break it first".
  - Smaller decor in its cube is hidden while the block is there, as today.
- **Digging under decor.** As today, a piece whose ground is dug out from under its middle is gone. Its group goes
  with it. That follows from the blocks, so it is not saved as a change.

## 10. The mule

- **Its own decor.** The decor within 44 m of the mule is built wherever the mule is, so it drives against the same
  rocks whether you are near or not.
- **Its route.** The route planner sees decor taller than the mule's 0.5 m climb as a wall. Its steering checks treat
  every piece as ground, as they treat rock.
- **A change of decor** (broken, rolled) tells the mule its ground changed there, as a dug block does.

## 11. Saves

- **Only the changes are saved.** Untouched decor is made again from the seed. The player record of a planet gets an
  optional `decor` field:
  - `v`: 1;
  - `gen`: the scatter's version, 2 now;
  - `gone`: the ids of broken pieces (a group by its first piece's id);
  - `searched`: the ids of searched wrecks;
  - `moved`: for each rolled piece, its id, x, z and its turn as a quaternion (x, y, z, w), 7 numbers in one flat list.
- **Old saves** have no `decor` field. They load with every piece untouched.
- **A new scatter version** (any change of the scatter's numbers or rules raises `gen`) drops a save's changes on
  load: all decor is new again, rather than the changes landing on the wrong pieces.
  - Wrecks keep theirs (searched, broken): they are placed apart from the scatter, so their ids still hold, and a wreck
    is never searched twice.
- **A corrupt decor list** loses only the decor changes, with a warning in the console. The rest of the record (the
  base, the gear) loads.
- **Not saved.**
  - Damage on a piece.
  - What is hidden under base pieces and placed blocks, or gone over dug ground: each follows from what is saved
    already.
  - Which vent a tap stands on: a tap is over the vent nearest its middle.

## 12. Performance budget

Real-GPU (ANGLE D3D11) numbers, checked by the controller on all five worlds:

- **The frame rate holds.** No world's frame time on high quality is worse by more than 10% than before this
  feature, standing still or walking, at the busiest spot found (a fresh rim on the moon, a chaos field on the ice
  moon, anywhere on the asteroid).
- **Building decor:**
  - at most 3 ms a frame, spread over frames;
  - a square takes at most 1.5 ms (the densest, 240 pieces).
  - The 3 × 3 squares round you and round the mule are built at once when missing, so you never walk through decor
    not yet built.
- **The game's index.**
  - It keeps at most 400 squares (the oldest go first).
  - Within 48 m of you it holds about 160 pieces on the moon, 250 on the ice moon, 2,200 on the storm world, 3,900 on
    the giant and 4,300 on the asteroid.
  - Rolled pieces and wrecks follow the ground like the rest: dug from under or built over, they leave the index as
    they leave the drawing.
  - A solidity test looks up one 4 m cell and checks the few pieces in it: at most 0.3 ms a frame for decor in all
    collision.
- **Drawing.** It draws in three rings, by the distance from the camera to a chunk's nearest edge:

| Ring | Distance | Pieces drawn | From |
|---|---|---|---|
| Near | chunks up to 48 m | the whole big pass, and the small pass within 48 m of you | the game's own squares for the small pass |
| Middle | chunks up to 150 m | the big pass, from 0.6 m (or the quality's smallest rock if larger) | the big pass |
| Far | chunks up to the quality's rock range | the big pass, from 1.5 m | the big pass |

  So everything that can stop you is drawn.
- **Instances and triangles.**
  - At most 80,000 decor instances and 2.5 million decor triangles drawn on the asteroid; about 30,000 instances on
    other worlds.
  - Counted by the test at a spot on high quality (the small pass to 48 m, the big pass from 0.6 m to 150 m and from
    1.5 m to 300 m, each with a chunk of slack): moon 4,100, ice moon 3,500, storm 12,900, giant 20,900, asteroid 24,200.
- **Rolling.** A rolling rock moves its own instance each frame. Its change is reported once, when it stops: to the
  save, the mule, items and drops. The layer of rolled pieces is built again only then (or on a break or a search, or
  when the camera has gone 75 m), and holds rolled pieces within 150 m.
  - Pieces under 1 m use the 20-triangle rock shapes, as today.
- **Draw calls.** At most one per kind's mesh per chunk, and the same for the near ring and for rolled pieces.
- **Chunks** are built at most one a frame after the first frame (today it is two).
- **Vent plumes** animate only within 300 m, at most 16 at once. Each square keeps a list of its vents; they are
  looked up again only on a change of decor or when the camera has gone 10 m.

## 13. Out of scope

- Picking up and placing whole rocks (not chosen).
- The mule pushing rocks.
- Gas as fuel; dealers and selling (the game has no trading yet).
- Rocks falling, toppling or sliding on their own; decor on cave floors.
- Saving damage on a piece.
- A different flow per vent.

## Rulings

Each ruling says what it costs if it is wrong.

- **The smallest solid piece is 0.3 m; smaller is the ground's look.** *(added)* *If wrong:* gravel under 0.3 m is still
  only a picture; dropping the floor to 0.2 m doubles the small pass.
- **Rocks get a multiplier per density part and world (3 to 30), with a ceiling of 0.6 pieces per m².** *(added: the user
  gave the range, the split by place is ours)* *If wrong:* the numbers are in `tuning.ts` (`decor.more`, `decor.cap`).
  Raising them changes every planet's decor and drops old saves' decor changes (`gen`).
- **Boulders on top, and every other kind made commoner (scatter version 2).** *(added: the first numbers left the moon
  and the ice moon nearly bare, no piece over 1 m, and the new kinds almost never met)* The targets: on average in a
  40 m disc of open ground at least 2 pieces over 1 m tall and 25 of 0.3 m tall or more, every kind of the world within
  150 m, vents away from the pads. *If wrong:* busier ground, mule routes bend more, more instances drawn. The numbers
  are in `tuning.ts` (`decor.boulders`, `decor.rate`).
- **Kinds tied to a rock read the rock under the regolith.** *(added)* *If wrong:* ice, sandstone and basalt kinds
  appear where regolith covers that rock, which is most of it.
- **Decor takes the aim only for the laser.** *(added)* *If wrong:* you can't place a block on a pebble's far side by
  aiming at the pebble; you aim at the ground beside it.
- **Pieces under 0.25 m tall are stepped over; 0.25 to 0.6 m roll; taller are fixed.** *(added: "knee height")* *If
  wrong:* two numbers in `tuning.ts`.
- **Meteorites, geodes, pillars, columns, spikes, vents, wrecks and sulfur crust never roll.** *(added)* *If wrong:*
  a knee-high meteorite can't be pushed; you step onto it.
- **A rolled rock tumbles while it rolls; its solid shape stays its upright dome.** *(added)* *If wrong:* a tumbled
  rock's solid top may be up to about 10 cm off its drawn top.
- **The mule does not push rocks; its planner sees decor over 0.5 m as walls.** *(added)* *If wrong:* in dense rubble
  the mule takes longer ways round. Pushing would need a second nudge path for the mule's footprint.
- **The game builds decor 48 m round you and 44 m round the mule, whatever the quality.** *(added)* *If wrong:* a piece
  just outside 48 m that is drawn is not yet solid. You can't reach it in the frame it takes to build.
- **Decor is drawn in three rings (0.3, 0.6, 1.5 m), and chunks build one a frame.** *(added)* *If wrong:* a far
  0.6 m rock pops in at 150 m. The cutoffs are in `tuning.ts` (`decor.rings`).
- **Two laser gates: meteorites and geodes need Laser 2.** *(added: the user asked that harder kinds need higher tiers;
  blocks have no gate, only time)* *If wrong:* with Laser 1 you can't break them at all, rather than slowly.
- **Damage on decor is not saved.** *(added)* *If wrong:* a half-broken boulder is whole again after a reload.
- **Yields: blocks by rounded volume (at most 8), plus one ore lump for kinds with an ore in the palette.**
  *(added)* *If wrong:* a 3 m boulder gives 8 blocks, not its full volume. A small rock gives nothing.
- **Probe alloy is a new material (0.8 t per m³, hardness 3, seals).** *(added: the user wrote "probe → parts")* *If
  wrong:* "parts" are blocks, not a new item kind with its own use. That keeps the hold, belts, arms and orders
  unchanged, since they already take blocks.
- **Iron concretions and sulfur crust only appear where the palette holds their ore.** *(added)* *If wrong:* some storm
  and giant planets have none of them.
- **The "and more" kinds are impact glass, iron concretions, sulfur crust and salt-stained ice.** *(added)* *If wrong:*
  each is one row in `src/decor/kinds.ts` plus its spawn rule. The asteroid gets none of its own, but 3× the
  meteorites.
- **Ice on the moon is on the floors of craters 50 m across or more, with no shadow test.** *(added)* *If wrong:* some
  ice lies on sunlit floors. A real shadow test would need the sun's path.
- **Hints read by eye with any helmet; the survey helmet adds where.** *(added)* *If wrong:* the survey helmet is
  worth less to you than if the hint itself needed it.
- **Wrecks: one 150 to 400 m from each landing area plus 2 anywhere; their loot is fixed per wreck.** *(added: "one per
  few km²")* *If wrong:* 5 to 10 wrecks per 16 km² planet. Each pad has one close, so every run can find one.
- **The vent tap gives water to the base's water store (8 kg an hour), not a new gas.** *(added: "air for the base, or
  fuel")* *If wrong:* the air comes through the oxygen generators. A tap gives nothing a base without a generator can
  use.
- **The vent tap may stand only over a vent within the base's 150 m range; every landing area on vent worlds has 2
  vents within 130 m.** *(added)* *If wrong:* vents far from the lander can't be tapped. "Camping" means landing at
  a pad by a vent.
- **Every vent gives the same flow.** *(added)* *If wrong:* no vent is worth seeking over another.
- **Building is refused over decor taller than 0.6 m, vents and wrecks. Smaller decor is hidden under the piece, and
  so is any decor under pieces in old saves.** *(added)* *If wrong:* a small rock under a machine taken back is there
  again.
- **Decor over dug ground is gone, as today, and not saved.** *(added)* *If wrong:* digging under a boulder's middle
  makes it vanish without lumps.
- **Drops and set-down items ignore decor; set-down spots avoid it.** *(added)* *If wrong:* a block dropped from above
  onto a boulder falls into it and lies on the ground inside it. You break the boulder to reach it.
- **A new scatter version drops saved decor changes, but for the wrecks'.** *(added)* *If wrong:* after an update that
  changes the scatter, rocks you broke are back and rolled ones are where they began. Searched and broken wrecks stay
  so.
- **A corrupt decor list loses only the decor.** *(changed: it lost the whole record)* *If wrong:* broken and rolled
  decor is back as the scatter made it, with no word to the player but a console warning.
- **Decor lumps and items on the ground push out the oldest drops past the limit.** *(added)* *If wrong:* an old drop
  far away vanishes when you break a rock with 1024 things lying about.
- **No decor within a landing area's radius plus 5 m.** *(added)* *If wrong:* pads are bare, as today they mostly are.
