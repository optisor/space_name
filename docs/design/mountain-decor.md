# Mountain decor, and rocks that roll all the way down

"I was on a tall mountain, I kicked some rocks, they stopped after a few metres down a very steep slope, this is not
correct. If I am in the mountains I want the decor to look like mountains."

Today a kicked rock rolls at most 4 m and 3 s, and on the moon it slows even on a 45° slope (its downhill pull,
0.6 × 1.6 × tan θ, never beats its 1.2 m/s² slowing). Mountain ground gets the same rocks as the plain, only more of
them. This design lets a kicked rock roll on down for as long as the ground is steep, and gives mountain ground its own
decor: scree, talus, crags and perched boulders, with a look of its own for each kind of mountain.

Storyboard: [docs/storyboards/mountain-decor-mockup.html](../storyboards/mountain-decor-mockup.html), answers in
[docs/storyboards/answers/mountain-decor.json](../storyboards/answers/mountain-decor.json):

- rolling: all the way down (A);
- what mountains have: scree on steep slopes, talus piles at the foot, crags and rock ribs, perched boulders on ridges
  (all four);
- each kind of mountain: its own look (B);
- how much: about as much as now (C);
- what counts: ridges, blades and spires; volcanoes and calderas; mesas, plateaus and fault cliffs; and any ground
  steeper than 25° (all four).

Builds on [surface-decor.md](surface-decor.md) and [procedural-decor.md](procedural-decor.md); what they say still
holds unless this one changes it.

## 1. Rolling all the way down

A walked-into rock (a rolling kind, step to knee height, as today) rolls like a ball on a rough slope:

- **Pull and resistance.** Along the ground's fall line it gains 5/7 of g sin θ (a rolling solid ball), and loses
  0.3 g cos θ to rolling resistance against its way. It gathers speed on ground steeper than about 23°
  (tan θ = 0.3 / 0.714), and slows on gentler ground. Kicked on the flat it rolls as today (about 0.7 m from a
  walker's 1.2 m/s on the storm world).
- **Stopping.** It stops when it is slower than 5 cm/s on ground that holds it (under about 23°), when the next step
  has no room (a piece it cannot glance off, the ground rising, anything solid), or at the planet's edge. Its speed is held to 8 m/s, so a step never jumps a wall. A roll of 1,500 m or 240 s ends anyway: a safety net,
  not a rule anyone meets.
- **What it meets.** It rolls over (through) decor lower than itself and glances off decor as tall or taller: it
  takes the least turn (15° steps, the downhill side first) that has room, keeping the share of its speed that way.
  Round a piece under 1.5 times its height it turns up to 90° and keeps at least half its speed (it never sits
  balanced on one's uphill side); a taller piece it glances off only turning up to 60°, so one met nearly head-on
  stops it. Walls are looked for 0.3 m (or 0.6 of its height) over the planet's height round its rim: the loaded
  ground stands up to about 0.25 m over that height where a steep slope bends, and is not a wall. Nothing else is knocked loose, and it hurts no one. It stops against the walker, the mule, the arms, placed
  blocks and base pieces as today (they are in its world's solidity). Where the ground is not loaded (the solidity is
  NaN, about 100 m from the camera) it rolls on the planet's own height: ground that far off was never dug.
- **Drawn where it stops.** A rock that stops past the moved layer's reach (150 m) keeps its rolling mesh until the
  camera comes within that reach, then joins the layer; the latest 8 such rocks at most.
- **On real ground.** Each step puts its foot at the ground's height under its middle, as every scattered rock stands.
  Where it stops is where it rests.
- **Run-out on the flat from 8 m/s:** 8² / (2 × 0.3 g): moon 67 m, storm 28 m, giant 15 m, ice moon 89 m, asteroid
  178 m.

### Long rolls stay right and cheap

- **The index follows it.** Each step takes the piece out of the 4 m index cells it left and into those it entered
  (as today). The index is one map for the planet, so a piece far from its home square is solid where it is. The
  index's cell lists are reused from a spare list, and the move's cell walk uses no closure, so a step allocates
  nothing.
- **Squares on its way.** A square's pieces are only solid once it is indexed. A rolling piece asks the field for the
  square it will be in one second ahead (`DecorField.request`), first in the build queue, so `work()` builds it
  inside the frame's 3 ms budget before it arrives. Reaching a square still not indexed, it waits that frame (keeping
  its speed) rather than rolling through pieces it cannot see. Off the planet's edge it stops.
- **Changes.** A roll that ends within a square (20 m) of where it began is reported as one change, as today. A longer
  one is two: round where it began and round where it stopped, never the box between (a 300 m box would hide and
  redraw every chunk in it and make the mule plan its whole map again).
- **Drawing.** Unchanged: its own mesh while it rolls, the moved layer (pieces within 150 m of the camera) once it
  stops, a saved move (`state.moved`) as today.

## 2. What counts as mountain ground

Every 5 m scatter cell gets a family:

| Family | Landforms | Look |
|---|---|---|
| craggy | ridges, doubleRidge, blades, spires | crags and scree |
| volcanic | volcano, caldera | lava bombs and cinder |
| layered | mesas, plateau, faultCliff | layered slabs and cap blocks, fallen blocks at the foot |
| steep | none: any ground of 25° or more, and talus | scree, crags, talus at the foot |
| flat | everything else | as today |

- A cell is a landform's when the landform's own `inside(x, z)` says so (the test the viewer labels with).
- **Its foot and its sides.** A cell that is steep (25° or more) or talus also belongs to a mountain that is
  `inside` at 15 m uphill of it. So the talus apron under a fault cliff (whose `inside` is a thin band, about 1% of its
  circle) is the cliff's, and a ridge's steep flanks are the ridge's.
- **Overlaps.** The last landform in placement order wins (a caldera in a volcano is volcanic, a fault cliff across a
  ridge is layered where its band runs).
- **Anything else 25° or steeper,** crater walls and canyon sides included, and any talus, is steep.
- **The probe.** The ground is read 6 m each way round the cell's middle: the slope's way (for the uphill point and a
  crag's line) and whether the cell is a crest (its middle more than 0.8 m over the four points' mean).

Measured on generated planets: the heavy giant has 68% of its ground at 25° or more, so most of it takes the steep
look; the moon 7%, the storm world 18%, the ice moon 9%. Volcano `inside` is its whole circle (radius 600 to 1,100 m on
the giant), ridges about half of theirs, fault cliffs 1%.

## 3. The looks

Per cell, the family picks what the scatter's draws become. The draws themselves (how many rocks, where, what size)
are today's except where this table says so.

| | rocks (big pass) | scree (small pass) | boulders | crags |
|---|---|---|---|---|
| flat | as today | as today | as today | none |
| volcanic | lava bombs, area theme | lava bombs, cinder theme | lava bombs, area theme | none |
| steep, craggy | angular | angular, thicker the steeper | angular | 10 a hectare on ground of 25° or more (craggy 15), fins and ribs |
| layered | slabs | slabs, thicker the steeper | slabs | 10 a hectare on ground of 25° or more, ledges and blocks |
| any but volcanic, on talus | as its family | as its family | angular, 5 to 15% buried (talus blocks) | layered: 6 a hectare fallen blocks |
| any but volcanic, on a crest | as its family | as its family | rounded (layered: slabs), 1.5 m and up, 0 to 5% buried (perched) | layered: 10 a hectare cap blocks |

- **Scree, thicker the steeper.** The small pass is multiplied by 0.75 at 25° rising smoothly to 1.25 at 50°. The
  ceiling of 0.6 pieces a square metre still holds: where a world's steep ground is already at it (the storm world and
  the giant), the thinning at 25 to 37° shows and the thickening does not.
- **Talus at the foot.** The geology already lays talus aprons under cliffs (`planetgen/talus.ts`, top material
  TALUS); their boulders become big angular blocks sitting on the ground.
- **Crags take boulders' places.** Each crag is drawn instead of a boulder (the cell's boulders less its crags), so the
  count stays as it was. A crag stands from the lowest ground under its footprint, so on a slope its uphill side is
  buried and its downhill side stands out; its length runs along the slope's contour, give or take 17°.
- **Perched boulders and fallen ones.** Crest cells' boulders are big (1.5 m up) and barely buried. The fallen ones at
  the bottom are the talus blocks.
- **Volcanoes** get lava bombs for every rock and boulder, cinder (the small, pitted bomb theme) for the small pass, and
  no crags.

## 4. Two new kinds: crag and lava bomb

Scree, talus, slabs and perched boulders are today's `rock` kind with a chosen theme (angular, rounded, slabs), so they
break, yield the world's rock, roll when knee-high, hint and save as rocks do, with no new code anywhere but the scatter.

Two looks cannot be a rock theme:

- **Crag** (`KIND.crag`, 14): a box (the probe's solid shape, `BOX_W` wide), the world's rock, does not roll, coloured
  as the world's rocks. Drawn as 2 to 6 layers of rock stacked as boxes from 0.3 under its foot to its top, each
  narrower than the one under it and shifted within it, each its own tone (strata). Themes: fin (tall, narrowing
  fast), rib (long and low), ledge (many flat layers), block (squat, cracked). 3 to 8 m long, 1.2 to 4.7 m standing out
  of the slope. Its line: "Crag: impact breccia harder than the slope round it, left standing as the slope wore back".
  "A crag is in the way" refuses building on it.
- **Lava bomb** (`KIND.bomb`, 15): a rock look (dome), basalt, rolls when knee-high, dark with rusty spots. Themes:
  bread-crust (cracked), spindle (drawn out), cow-pat (flattened), cinder (lumpy and pitted). Its line: "Lava bomb: a
  blob of lava the volcano threw, cooled in the air. Basalt".

Why kinds and not themes: a crag's solid is a box, not a dome, and its drawing is layers, not a noisy sphere; a lava
bomb breaks into basalt on worlds whose rock is breccia or sandstone. Every system already reads its rules from the
kind table (solid shape, material, rolling, colour, look, accent, name, hint), so two rows and one generator are the
least new surface. The far pool grows from 88 to 100 shapes (4 crag themes, 4 bomb themes at two details).

## 5. How much

About as much as now: the count of pieces on mountain ground stays within 15% of today's.

- The moon at 35° (below its ceiling): 0.94 of today's (scree 0.93, the rest as today).
- The giant and storm world on steep ground (at the ceiling): 0.75 to 1.0 of today's at 25 to 37°, as today at 37°
  and steeper.
- Uncapped worlds at 45° and steeper: up to 1.25 times today's small pass.
- Crags: 10 a hectare (15 on craggy mountains, 6 fallen blocks on layered talus), taken out of the boulders (150 a
  hectare on rough moon ground, 42 on the giant's), and thinned by the ceiling where it thins every piece.

## 6. Saves

Changing what the scatter makes in mountain squares changes which piece an id names, so the scatter version goes from
3 to 4: old saves lose their broken, searched and rolled decor once (wrecks keep theirs), as at version 3. Flat ground
makes the same pieces as today (the family is worked out without random draws, and crags draw only where there are
some).

## 7. Performance budget

- **Scatter.** Per cell on mountain ground: 4 height reads (0.05 µs each) and up to two `inside` calls per mountain
  landform near the square (0.05 µs for a volcano, 0.26 µs for a ridge), plus 5 height reads per crag. About 0.05 ms a
  square on top of today's 1.5 ms; the decor build budget stays 3 ms a frame.
- **Rolling.** A rolling piece at 8 m/s takes 3 steps of 5 cm a frame, each about 30 lookups (heights, solidity, the
  index): about 20 µs a frame. Eight at once (the cap, as today): under 0.2 ms. No allocation a step. Squares on its
  way are built inside `work()`'s 3 ms; at 8 m/s it enters a new square every 2.5 s.
- **Drawing.** Pool 88 to 100 shapes, made once per planet (about 0.3 ms more). Crags are few and big: about 280
  within the far ring's 300 m on steep ground, instanced. The near ring's piece count stays within the 15% above.

## 8. Out of scope

- A rolling rock that bounces, slides, or knocks others loose; rockfalls on their own.
- Crags and bombs on the ground's mesh (overhangs, real cliffs): decor only.
- Snow, ice or lava colours on mountain ground.
- The README and the real-GPU check (the controller's).

## Rulings

Each ruling says what it costs if it is wrong.

- **Resistance 0.3 g cos θ: rocks hold on ground under about 23°.** *(added: "slows on gentle ground, stops where it
  levels out")* *If wrong:* one number (`roll.resist`); lower makes longer run-outs on the flat (already 178 m on the
  asteroid).
- **Top speed 8 m/s.** *(added)* *If wrong:* rocks look slow on long slopes; raising it costs more steps a frame.
- **It rolls over decor lower than itself, through it, and glances off decor as tall or taller (stopping only nearly head-on against one 1.5 times its height).** *(added: "stops
  against something big"; with "kicked the rocks, they stopped after a few meters" the old rule, every piece a step
  tall, would stop it in the scree)* *If wrong:* a rolling rock is seen passing through smaller ones; it may come to
  rest overlapping a smaller one.
- **A rolling piece waits a frame for a square not yet built, stops at the planet's edge, and rolls on the planet's
  height where the ground is not loaded.** *(added; at first it stopped where the ground was not loaded, about 80 m
  down a 35° slope, which was the complaint again)* *If wrong:* a rare one-frame stutter.
- **A long roll is two changes.** *(added)* *If wrong:* nothing a player sees; one change would redraw everything
  between.
- **Crag and lava bomb are new kinds; scree, talus, slabs and perched boulders are rock themes.** *(added)* *If wrong:*
  scree is not visibly its own thing; a third kind is a row and a theme set.
- **Cinder is the lava bomb's fourth theme, not a kind.** *(added)* *If wrong:* cinder is dark with rusty spots, not
  red; a kind of its own is a row.
- **A crag is `BOX_W` (0.58) as wide as it is long, the probe's ratio.** *(added: keeps the box solid unchanged)*
  *If wrong:* fins look thick; a per-kind width touches `inPiece`, `reachOf` and `volumeOf`.
- **A crag stands until the ground under its middle is dug below its lowest corner.** *(added: its foot is the lowest
  ground under it, so a dig that leaves the middle above that leaves it standing)* *If wrong:* a crag hangs over a
  hole dug under its middle.
- **Steep and talus cells take the mountain 15 m uphill of them.** *(added: fault cliffs' `inside` is a thin band)*
  *If wrong:* one number (`mountain.foot`).
- **Layered mountains' talus gets fallen blocks; their crests cap blocks.** *(added: the answer named fault cliffs
  only)* *If wrong:* mesas and plateaus lose their fallen blocks: one line in `cellLook`.
- **On a volcano the bombs replace scree, talus and perched boulders: no crags.** *(added: "volcanoes and calderas:
  lava bombs and cinder")* *If wrong:* volcano flanks look smoother than ridges; adding crags is one line.
- **Scree's thickening never passes the ceiling.** *(added: the ceiling is the drawing budget)* *If wrong:* on the
  storm world and the giant scree is thinner at 25 to 37° but no thicker on the steepest ground.
- **Most of the giant takes the steep look.** *(follows from "any ground steeper than 25°": 68% of it is)* *If wrong:*
  raise `mountain.steep`.
- **Scatter version 4.** *(required: ids change on mountain squares)* *If wrong:* nothing: saves lose their non-wreck
  decor changes once either way.
