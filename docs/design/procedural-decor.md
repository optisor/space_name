# Procedural decor that always breaks

Today every rock-look piece of a world is one of four fixed rock shapes, and every other kind is one stock shape
resized (a cone, a cylinder, a box). Only the laser breaks decor: vents refuse it, meteorites and geodes need Laser 2,
and the charge, borer and vehicle pass through it. This design draws every piece from its own seed, gives each area a
theme its pieces follow, lets every tool break every kind, and makes a broken vent grow back.

Storyboard: [docs/storyboards/procedural-decor-mockup.html](../storyboards/procedural-decor-mockup.html), answers in
[docs/storyboards/answers/procedural-decor.json](../storyboards/answers/procedural-decor.json):

- how far the shapes go: outline, surface and make-up (C);
- how many shapes: every piece unique (C), with the note "there should be a theme selected for each area and the
  design should follow it (columns, shapes etc)";
- breaking: it crumbles away (A), with the note "it breaks like other blocks leaving behind the parts of it (minerals,
  drop, whatever)";
- which tools: every tool (B);
- meteorites and geodes: any laser, just slower (A);
- gas vents: it grows back (C).

Builds on [surface-decor.md](surface-decor.md); what that design says still holds unless this one changes it.

## 1. Every piece from its own seed

- **A piece's seed** is the planet's seed and the piece's id, hashed. The same piece always grows the same shape, on
  every machine and every visit, rolled or not. Nothing about a shape is saved.
- **Three layers of shape**, each from the seed and the area's theme (section 2):
  - **Outline.** A lumpy, faceted body: a sphere pushed in and out by noise, then cut flat by 0 to 5 planes (the
    facets of a broken block).
  - **Surface.** Detail painted into the vertex colours and pressed into the shape: dark cracks along planes through
    the body; strata bands on wind pillars (alternate bands cut in by the wind and paler); pits pressed into meteorites
    (regmaglypts); frost streaks on the tops of ice; a cluster of crystals on a geode's broken face; sulfur crust on a
    vent's rim; rust on concretions and meteorites.
  - **Make-up.** What a piece is built of: a basalt column is a hexagonal prism with its own tilted top and a crack
    ring; an ice spike is a fan of 1 to 6 blades; a concretion is a clump of 1 to 4 fused balls; a probe wreck has a
    dented body with or without a solar wing and an antenna; a vent is a mound with a crater.
- **Basalt clusters** stay as today: 3 to 9 columns round a middle one, each a piece of its own with its own height,
  now biased by the theme (section 2). Each column breaks alone.

| Kind | Outline | Surface | Make-up |
|---|---|---|---|
| Rock, pillar cap | lumps, 0 to 5 flat cuts | cracks | one body |
| Meteorite | lumps, 0 to 3 cuts | 4 to 10 pits, rust | one body (metal) |
| Ice boulder, salt-stained ice | lumps, 0 to 3 cuts | frost (white) or salt stain (brown) on top | one body (ice) |
| Impact glass | lumps | glassy tone changes | one body (glassy) |
| Sulfur crust | lumps | pale crust | one body |
| Ice spike | blades | frost toward the tips | 1 to 6 blades in a fan |
| Crystal geode | a half dome cut flat | cracks | a shell and 2 to 9 crystals on its face (glassy) |
| Wind pillar stem | 8 to 12 sided, tapering | 3 to 8 strata bands | one stem |
| Basalt column | six sided | 0 to 2 crack rings | a prism with a tilted, chamfered top |
| Gas vent | a mound | sulfur crust on the rim | mound, rim and crater |
| Iron concretion | balls | rust spots | 1 to 4 fused balls |
| Old probe | a dented box | none | body, with a solar wing (60%) and an antenna (50%) |

## 2. Themes: each area has one

- **Areas.** The ground is cut into areas about 60 m across, with wavy borders (they wander up to 8 m), so they do not
  read as squares. Each area has one of four themes, from the planet's seed and the area.
- **What a theme does.** It sets the generator's numbers for every kind in the area, so neighbouring pieces look
  related and the next area looks different:

| Kind | Theme 0 | Theme 1 | Theme 2 | Theme 3 |
|---|---|---|---|---|
| Rocks (and caps, glass, sulfur) | angular blocks (4 cuts) | rounded | flat slabs (2 cuts) | knobbly (strong lumps) |
| Meteorite | pitted, one cut | deeply pitted, lumpy | faceted (3 cuts) | smooth, tall |
| Ice boulders | faceted, heavy frost | rounded, light frost | sharp (3 cuts), heavy frost | lumpy, half frost |
| Ice spikes | 1 to 2 tall slender blades | fans of 3 to 5 | 2 to 3 squat | 4 to 6, frosted |
| Geodes | 3 to 5 crystals | 5 to 8 | 2 to 4, cracked | 6 to 9 |
| Wind pillars | 4 bands, slender | 6 bands | 3 bands, squat | 8 fine bands |
| Basalt columns | tall and slender | as today | short and broad | tall, tilted tops |
| Vents, concretions | four mixes of lumps and part counts | | | |

- **Theme in the scatter.** A theme also reshapes the scatter's own size draws where the solid shape follows them:
  - a rock-look piece's height and depth against its width (the "flat slabs" theme is flatter);
  - basalt column height and radius, wind pillar height and stem radius, ice spike height and base radius: "slender"
    themes skew the same random draw toward tall and thin, "squat" toward short and broad.
  - Ranges stay today's: a theme moves pieces within today's sizes, never past them. The number and place of pieces
    do not change (the scatter makes the same random draws in the same order).
- **The world's style still holds.** Wind-rounded worlds (the storm world) halve every theme's cuts and lumps.
- **A piece keeps its theme** in its shape number (`SHAPE` = side + 2 × theme), so a rolled piece keeps its look.

## 3. Drawn shape against solid shape

- **The solid shapes do not change.** Collision stays the dome, column, cone and box of the surface decor design.
- **Plain kinds** (columns, pillars, spikes, vents, geode halves, concretions, wrecks) are drawn inside their solid
  shape: every vertex is within 2% of it, and the top reaches at least 85% of the solid's top. You never stand on air
  over a column top by more than a few centimetres.
- **Rock looks** are drawn as today's rocks: the solid dome is set from the drawn axes (90% of the mean half width,
  95% of the top). Each piece's drawn extent along each axis is between 65% and 125% of the axes its solid was made
  from (an icosahedron's own extent is 85%). Cuts never go deeper than 20% of the radius, and lumps are at most 18%
  (today's angular rocks used 28%).
- **The axes a rock was made with** are worked out again from its floats (its radius, height, size and middle), so
  nothing new is stored per piece.

## 4. Drawing

- **Near: one mesh per look, unique pieces.** Within the near ring (chunks whose nearest edge is within 48 m of the
  camera, the small pass within 48 m, the moved pieces and the wrecks) every piece is drawn with its own generated
  shape. A chunk's pieces are merged into one mesh per look (stone, ice, metal, glassy): at most 4 draw calls per chunk.
- **Middle and far: a pool.** Beyond the near ring pieces are drawn instanced, as today, from a pool of shapes made
  by the same generator: per kind, one per theme (and per side for geodes; detail 0 and 1 for rock looks), 88 small
  shapes per world. A piece far away has its area's theme, not its own shape. You can't reach it from there.
- **Detail by size** (vertices and triangles per body):

| Size | Body | Vertices | Triangles |
|---|---|---|---|
| under 1 m | icosahedron | 12 | 20 |
| 1 to 3 m | once split | 42 | 80 |
| 3 m and more | twice split | 162 | 320 |

  Make-up kinds: a basalt column 19 to 31 vertices, a pillar stem 8 to 12 sides × 7 to 17 rings, a blade 5, a
  concretion ball 12, a vent 49, a wreck 8 to 24 (and 8 for a wing), a crystal 13.
- **Breaking hides, it does not rebuild.** A broken piece's triangles are folded to one point in place (its index
  range in the merged mesh is written over and only that range is uploaded). Nothing is rebuilt and nothing is
  allocated. A chunk is built again only on a ground change or a regrown vent.
- **A rolling piece** gets its own small mesh while it rolls (at most 8 at once), moved each frame. When it stops, the
  moved layer is merged again with it in it, and its own mesh is freed.
- **Building** stays inside today's 3 ms a frame: a chunk's squares are generated one at a time while they join, and
  its old meshes stay until the new ones are whole.
- **Colour.** Vertex colours carry the shade, the tone (cracks, bands, pits) and the accent (frost, rust, crust). The
  four materials keep the light grid and the curved horizon.

## 5. Breaking

- **Every kind breaks.** No kind refuses any tool. Vents break too (section 6).
- **Any laser, just slower.** The Laser 2 gate on meteorites and geodes is gone. A piece's health is still its lumps
  times one block's health at its hardness, so a lower laser takes longer exactly as with blocks: a 2 m meteorite
  (iron-nickel, hardness 5, 1 block) takes 17 s with Laser 1, 12 s with Laser 2 and 4 s with Laser 5.
- **Every tool.**
  - **Laser:** cuts the aimed piece (its group: a pillar's stem and cap, a geode's two halves), as today.
  - **Charge:** breaks every group whose solid comes within the blast's sphere (its size over 2, plus half a block),
    at once, whatever its hardness: loose decor shatters.
  - **Borer:** grinds every group whose solid touches its 3 × 3 layer at its tier's rate, as it grinds blocks. The
    borer goes down only once the decor in the layer is gone too.
  - **Vehicle:** crushes at once every group no taller than 1 m in the slice ahead. A taller group stops it: the drive
    grinds that group at its tier's rate before it digs on.
- **It breaks like a block.** A broken piece leaves its lumps where it stood: they pop out of its footprint (spread
  over 60% of its radius, from half its height) with a dug block's upward speed, fall and rest like any drop, and are
  picked up the same way. Past the drop limit the oldest drops go, as when digging.
- **Yield per tool mirrors blocks.** The laser, borer and vehicle keep every lump. A charge loses half of them, by the
  same fixed hash as a blast's blocks.
- **Messages.** A laser that breaks a piece with no lumps says "Too small to keep: it crumbled", as today. Breaking a
  vent says "The vent is broken: its gas stops until it crusts over again, in about a day".

## 6. Vents grow back

- **What a vent gives.** Its mound breaks into the world's rock (a 1.6 m vent gives about 3 blocks), and sulfur ore
  where the palette holds sulfur (0.6 t per m³).
- **The gas stops.** A broken vent has no plume. A vent tap standing over it stops: its screen says "No gas: the vent
  is broken" (a warning), and it draws no power.
- **It grows back.** After 1,800 s on the planet (a day at the machines' rate), the vent crusts over: it is there
  again, solid, with its plume, and the tap runs again.
- **The planet's clock.** The decor keeps a clock of seconds spent on the planet, saved with the decor's changes. Time
  away from the planet does not count.
- **A tap over a broken vent** knows by place: a broken vent's spot is saved with its time, and a tap within 4 m of
  one has no gas.

## 7. Saves

- **Scatter version 3.** Themes reshape sizes, so `T.decor.gen` goes from 2 to 3. On loading an older record, every
  broken and rolled piece but the wrecks is whole and in place again. Wrecks keep being searched and broken.
- **New optional fields** in the decor record (still `v: 1`): `regrow`, flat `[id, brokenAt, x, z]` per broken vent;
  `clock`, the planet's seconds. A record without them loads with no vent growing back and the clock at 0.
- Decor state stays behind `DecorState.toJSON` and `DecorState.fromJSON`; where the record is kept is not changed.

## 8. Performance budget

Real-GPU (ANGLE D3D11) checks by the controller on all five worlds, against the numbers this design is built to:

- **Frame time.** The median frame stays at 16.7 ms on high quality, standing and walking, at the busiest spots
  (a fresh rim on the moon, a chaos field on the ice moon, anywhere on the asteroid).
- **Near ring, worst case (the asteroid, camera at a chunk corner, 4 chunks).** About 16,000 big-pass and 3,600
  small-pass pieces: about 0.4 million vertices and 0.8 million triangles, 18 bytes a vertex and 12 a triangle, so
  about 17 MB of GPU buffers. Today's 2.5 million triangle cap for decor holds.
- **Draw calls.** At most 4 per near chunk, 4 for the small pass, 4 for the moved layer, one per rolling piece; the
  middle and far rings as today, with up to 4 pool shapes per kind where today there is one.
- **Build time.** Generating a piece takes about 5 µs (under 1 m), 15 µs (1 to 3 m) and 60 µs (3 m and more), so a
  dense square (40 big pieces) about 0.4 ms and a 100-square chunk about 40 ms, spread over at least 14 frames at
  today's 3 ms budget. The pool of 88 shapes is made once per planet in about 2 ms.
- **No allocation a frame.** Hiding a broken piece writes an index range; a rolling piece moves one mesh. Generation
  reuses its scratch buffers; only finished meshes are allocated.

## 9. Out of scope

- Picking up whole pieces; decor falling, toppling or sliding on its own.
- Breaking a piece into smaller pieces of itself (the storyboard's cracking animation): a piece breaks into lumps.
- Showing decor damage on a piece (cracks growing as you cut).
- Unique shapes beyond the near ring.
- Decor in the dig report panel (the viewer's): the panel counts blocks only.

## Rulings

Each ruling says what it costs if it is wrong.

- **Unique shapes only in the near ring; a themed pool beyond.** *(added: "every piece unique" against the frame
  budget)* *If wrong:* a piece's shape changes as its chunk enters the near ring, at 48 m or more, where it is a few
  pixels. Making the middle ring unique too would cost about 1 million more vertices on the asteroid.
- **Areas of about 60 m with four themes per kind.** *(added: the user asked for a theme per area)* *If wrong:* two
  numbers in `tuning.ts` (`decor.look.area`, `decor.look.wobble`); more themes are rows in `src/decor/themes.ts`.
- **Themes reshape sizes within today's ranges, and raise the scatter version to 3.** *(added)* *If wrong:* old saves
  lose their broken and rolled decor once (wrecks keep theirs).
- **Basalt clusters stay 3 to 9 single columns; each breaks alone.** *(added: "2 to 6 columns" was a picture)* *If
  wrong:* a cluster as one group would break as one, with up to 8 blocks for all of it.
- **The laser still breaks a whole group (stem and cap, both geode halves).** *(added)* *If wrong:* a pillar's cap
  would float over a cut stem.
- **A charge breaks every piece in its blast at once, whatever its hardness, and loses half the lumps.** *(added:
  blocks harder than the charge's tier only take damage)* *If wrong:* a Charge 1 shatters a meteorite that Laser 1
  needs 17 s for.
- **The vehicle crushes groups up to 1 m tall and grinds taller ones.** *(added: the size line)* *If wrong:* one
  number, `decor.crush`.
- **The borer and vehicle grind decor at the laser's rate for their tier.** *(added)* *If wrong:* they take as long on
  a boulder as on its blocks dug one by one.
- **Lumps pop from inside the footprint, like dug blocks, not in a ring outside it.** *(changed)* *If wrong:* lumps
  land on the ground where the piece was, which is clear now that it is gone.
- **A vent gives the world's rock and sulfur ore.** *(added: "it gives its lumps")* *If wrong:* a vent's mound is
  rock you can build with; the sulfur only where the palette holds it.
- **A vent grows back after 1,800 s on the planet, counted by a saved decor clock.** *(added: "about one game day";
  the game has no day clock)* *If wrong:* time away from the planet does not count, so a vent broken just before you
  leave is still broken when you come back.
- **A tap knows its vent is broken by a saved spot within 4 m, not by the vent's id.** *(added)* *If wrong:* two vents
  within 4 m of each other would stop together; vents are 3 per 300 × 300 m.
- **Vertex colours in 8 bits, normals in 8 bits.** *(added: memory)* *If wrong:* dark rocks may show faint banding;
  floats would add 12 bytes a vertex (5 MB in the worst case).
- **Damage on decor is still not saved, and not shown.** *(kept)* *If wrong:* a half-cut boulder is whole after a
  reload.
