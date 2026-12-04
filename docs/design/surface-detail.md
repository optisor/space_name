# Surface detail

This document adds the small and middle-sized detail that makes a planet surface read as real: crater fields with real counts and ageing, boulder fields on fresh crater rims and below cliffs, aprons of fallen rock (talus) under cliffs, and dunes with steep downwind faces. It is the second of the three projects agreed in [look.md](look.md), and it is generator work. It builds on [landforms.md](landforms.md) and [underground-geology.md](underground-geology.md), and feeds the rock scatter of the ground look.

## 1. Goals

- **Real numbers.** Crater counts follow the measured size-frequency curves for a surface of the planet's age. Fresh craters have the measured depth and rim height, and old ones are worn shallow. Talus and dune slip faces stand at their measured angles.
- **Honest ground.** If you see it on the surface, the volume holds it. A dune is sand, a talus apron is loose talus, a fresh crater rim is impact breccia, and a breccia lens lies under each crater floor.
- **Boulders where they belong.** Fresh crater rims and talus aprons carry boulder fields in the 3D view, and old craters lose theirs.
- **Same pipeline.** Craters and dunes stay landform modules. Talus is one pass over the height grid. No new blob format.
- **Deterministic.** Same seed, type and generator version give the same bytes.
- **Reasonable speed.** Generation takes at most 1.5 times as long as it does today.

## 2. Decisions

The scope was agreed in [look.md](look.md). Everything else was decided while the user was away, and is listed in section 13.

| Question | Decision |
|---|---|
| Scope | Real crater counts and ageing, boulder fields on crater rims and below cliffs, talus slopes under cliffs, dunes with steep downwind faces |
| Kind of work | Generator work. The viewer only shows what the data holds |
| Boulders | Feed the existing rock scatter in `src/render/rocks.ts` (look.md, section 5) |
| Real geology (faults, dikes, ore systems) | Not here: project 3 |

## 3. Pipeline

Generation keeps the order set in [landforms.md](landforms.md), section 3, with one new pass:

1. Base terrain.
2. Geology on the base terrain.
3. Anchors.
4. Landforms. Craters now come from a size-frequency curve and carry an age (section 4). Dunes get a real slip face (section 6).
5. **Talus (new).** Wherever a cliff stands, scree is laid at its foot (section 5). The pass returns the deposit thickness per height sample.
6. Landing areas, chosen on the final ground, then flattened. Where a pad lowers the ground, the talus there thins to match.
7. Volume. Each column reads the talus thickness at its centre and lays a talus band at the top. Crater floors get their breccia lens.

### 3.1 True-size landforms

Today every landform's height change is scaled by one factor so the planet's relief lands in its type's range. That would break the measured shapes: a crater scaled by 1.6 has a depth of 0.32 times its diameter instead of 0.2, and a dune's 32° slip face becomes 45°.

So a module can now say it keeps its **true size**. Its height changes are added as they are. The relief fit scales only the other landforms, with the true-size part held fixed. Craters and dunes are true size. The replay that builds each column (bands, lift) uses the same rule, so the volume still matches the surface.

The fit aims 16 m above the type's lowest relief, because talus fills low ground at cliff feet after the fit and pulls the relief down (storm seed 47514 lost 13 m; 5 m, the first value, was not enough). If the relief still ends under the floor, the generator refits with a larger allowance (never above the type's highest relief) and lays the talus again, at most twice. Talus repose varies between 33° and 37° with low-frequency noise, so aprons are not perfect planes.

## 4. Craters

### 4.1 How many

Old surfaces sit at an equilibrium crater count. New craters erase old ones as fast as they form. Young surfaces are still below it.

- **Equilibrium**, below the transition diameter D_s: N(>D) = f · 1.54 · D⁻² per km², with D in km. This is a fraction f of geometric saturation (Gault 1970; Minton et al. 2019). The lunar maria have f ≈ 2%, and heavily cratered ground has f ≈ 5%.
- **Production**, above D_s: N(>D) = N_eq(D_s) · (D / D_s)⁻³. D_s grows with surface age: about 100–300 m on 3.5 billion year old lunar maria, and about 10–30 m on surfaces of 100 million years.

Each planet's f is its type's value times the planet's impact rate. D_s moves through the type's range with the planet's age. The number of craters is the curve's count between the smallest and largest crater, times the planet's area. Each crater's diameter is drawn from the same curve.

| Type | f at impacts = 1 | D_s | Diameters placed | Least wear | About how many on 16 km² |
|---|---|---|---|---|---|
| Calm moon | 3.5% | 100 → 250 m, by age | 24 to 500 m | 0 | 1,050 to 1,500 |
| Storm world | 2% | 40 m | 40 to 400 m | 0.5 (wind infill) | 30 to 90 |
| Ice moon | 0.3% | 24 m (production only) | 24 to 400 m | 0.3 (frost) | 40 to 80, about 1/20 of the moon |
| Heavy giant | none | | | | young lava covers them |
| Asteroid | none | | | | unchanged (section 12) |

- The smallest crater is the smallest a 2 m height grid and 4 m volume cells show as a bowl. Craters from 1 to about 10 m stay in the shader (look.md, section 4.3). Craters from 10 to 24 m are not drawn yet.
- The largest crater is capped so its fresh bowl is no deeper than 35% of the planet's target relief.

### 4.2 Age and shape

Each crater has an age from 0 (fresh) to 1 (worn flat).

- Most craters are old, as on a surface in equilibrium: age = 1 − (1 − u)² for a uniform random u.
- Large craters wear more slowly, so a crater wider than D_s has its age multiplied by √(D_s / D).
- The type's least wear lifts every age: age = wear + (1 − wear) · age. Wind fills the storm world's craters and frost softens the ice moon's.

| | Fresh (age 0) | Worn (age 1) | In between |
|---|---|---|---|
| Depth | 0.20 D (LROC) | 0.03 D | 0.20 + (0.03 − 0.20) · age^0.7 |
| Rim height | 0.04 D (Melosh) | none | 0.04 D · (1 − age) |
| Profile | Paraboloid bowl with a sharp rim crest | Smooth dimple, 25% wider, with a flat infilled floor and a low rounded rim | Blended |
| Ejecta | Thins as (r / R)⁻³ out to 2 crater radii | Spread into the rounded rim | Blended |

Craters are stored oldest first, so younger craters cut into older ones.

### 4.3 What is under them

- **Rim and ejecta:** where a crater raises the ground, the new ground is impact breccia, in the crater's own band as for any built landform.
- **Breccia lens:** under the floor lies a lens of breccia, as under real simple craters. It is 0.1 D thick at the centre of a fresh crater, plus whatever has filled an older crater (0.3 D minus the present depth), thinning to nothing at the rim. The lens hangs from the crater's own floor, so a later cut wears it away from the top.
- Lens cells hold no ore and no caves. Regolith still covers them.

### 4.4 Existing craters

- The **crater** landform module is extended, not duplicated. Its record keeps the crater radius and rim height and gains the age: data = [radius, rim, age]. The record's radius is 2 crater radii, where the ejecta ends.
- **Glassed craters** are now true size (depth 0.2 D, capped at 0.3 x relief) and unscaled like the crater population. They are the freshest craters on the moon and keep their rays.
- Moon `macroAmp` is 100 and `MAX_GROWTH` is 3: craters are true size, so the moon's relief has to come from the base terrain, and a higher growth cap makes spires and rilles absurd.
- **Buried craters** in the geology (`src/geology/craters.ts`) are old impacts under the layers. They are unchanged, and ring structures still sit over the largest of them. Surface craters are younger than every layer, so they never duplicate a buried crater.
- The crater module now runs on every storm world and ice moon (weight 1 instead of 0.2 and 0.4). Its count comes from the curve.

## 5. Talus

Rock falls from any cliff and piles up at its foot as an apron at the angle of repose.

- A **cliff cell** is ground steeper than 45° that stands at least 8 m above the lowest ground within 64 m (its toe).
- Each cliff cell feeds an apron whose top rests against the face at toe + 0.4 × (its height above the toe). The apron reaches 40% of the way up a cliff, as on a mature cliff.
- The apron surface is the highest of the cones that fall away from those tops at **35°**. Dry scree rests at 33–37°. Wherever the cone surface is above the ground, the ground is raised to it.
- The deposit is the talus thickness. It is computed on the height grid in two sweeps (a chamfer distance pass with knight moves, accurate to about 2% in every direction), so it costs well under a second on a full planet.
- Talus forms on every type with landforms. Asteroids are unchanged.

In the volume, talus is a new material:

| Material | Hardness | Properties | Colour | Pattern |
|---|---|---|---|---|
| Talus | 1 (hand laser) | porous, loose | grey-brown, 0x8f8a84 | gravel, tinted by the rock under it like regolith |

A talus band lies on top of everything else in the column, as thick as the deposit. Regolith does not cover it, because it is fresh. Built landform bands hang below it. Bands thinner than about 2 m may not reach a 4 m cell centre, so thin toes show the ground under them.

## 6. Dunes

Dune fields already exist on the storm world, built of sand in low basins. Their shape becomes real:

- **Wind:** each planet type now has a wind direction, which dunes face and the shader's sand ripples cross. It moves from the ground-look presets into the planet type, so the generator and the renderer share it. The storm world blows towards (0.6, −0.8).
- **Slip face:** the downwind face drops the full crest height at **32°**, the angle at which dry sand avalanches (about 30–34° on Earth and Mars). The face is a straight slope, so it stays at 32° whatever the local crest height.
- **Windward side:** a long, smooth rise. The crest height is 9–12% of the spacing between crests, so the windward slope is about 10–15° at its steepest (5–15° measured).
- **Spacing:** set from the crest height, about 100–240 m on the storm world, within the 100–500 m measured for transverse dunes on Mars.
- **Crest lines** wander gently, with noise mostly across the wind, and crest heights vary slowly, so the slip face keeps its angle.
- Dunes are true size and stay sand all through.

Dunes form only where the wind is strong (`wind` of 1 or more): the storm world.

## 7. Boulder fields in the 3D view

Boulders reach the 3D view through data the blob already holds. There is no new layer and no format change.

- **Crater rims:** the rock scatter reads each crater record's age. The rim strength is (1 − age)³ × (how well the crater reached bedrock, rising from 0 at 20 m across to 1 at 80 m) × the ejecta profile: 0.3 on the floor rising to 1 at the rim, then (r / R)⁻³ out to 2 crater radii. At the moon's 60 rocks per hectare at full strength, a fresh crater 100 m across gets about 70 rocks of 1 m or more, and a 300 m one about 600: within the 50–500 measured for young lunar craters. Records from older blobs, without an age, keep today's rule.
- **Below cliffs:** ground made of talus gets a new per-type density of boulders, called scree. Steep ground that is not talus keeps the slope rule.

| Type | Scree, rocks of 1 m or more per hectare |
|---|---|
| Calm moon | 40 |
| Storm world | 60 |
| Heavy giant | 60 |
| Ice moon | 15 |
| Asteroid | 0 |

- The scatter only looks at landforms near the chunk, so a moon with 1,500 craters scatters as fast as before.

Why this path, rather than a per-cell boulder density layer in the blob:

- The facts that decide boulders are already stored: crater ages in the landform records, talus in the volume cells. A density layer would repeat them and could disagree with them.
- It needs no change to the blob format, so older blobs still open.
- The renderer already reads both. The change is a few lines in `rimStrength` and `densityAt`.

## 8. Materials and the underground

| Feature | On the surface | In the volume |
|---|---|---|
| Fresh crater rim and ejecta | Breccia, with boulders | Breccia band |
| Crater floor | Regolith over breccia | Breccia lens (no ore, no caves) |
| Talus apron | Talus, with boulders | Talus band, on top of everything |
| Dune | Sand | Sand band |

- Ore, caves and gas never form in talus, sand or the breccia lens.
- Real geology (project 3) will add faults, dikes and ore systems under these. Nothing here fixes where those go. The breccia lens is one new layer code, so a later ore system can treat it as a host if it needs to.

## 9. Blob, versions and regeneration

- `GENERATOR_VERSION` goes from 4 to 5.
- `FORMAT_VERSION` stays 3. The byte layout does not change. The metadata gains crater ages inside existing landform records.
- Older blobs (generator version 4) still open. Their craters have no age, so the rock scatter uses the old rim rule, and they have no talus.
- The five development planets are generated again with the same seeds: `moon-1001`, `storm-1002`, `asteroid-1003`, `giant-1004` and `ice-1005`. The planets folder is git-ignored, so this is a local step.
- `npm run gen` also prints the fresh crater count and the area covered by talus.

## 10. Size and speed

Measured on 2026-12-04 before this change, generator version 4, with the same machine and parallel workers:

| Planet | Generation | Budget (1.5×) |
|---|---|---|
| moon-1001 | 8.4 s | 12.6 s |
| storm-1002 | 25.7 s | 38.5 s |
| asteroid-1003 | 8 s (landforms.md) | 12 s |
| giant-1004 | 29 s (landforms.md) | 43.5 s |
| ice-1005 | 33 s (landforms.md) | 49.5 s |

- The talus pass runs once per worker, like the rest of the parts, and should add under a second.
- A moon gains about 1,300 crater records, about 150 kB of metadata. Columns find them through the landform index, so the volume cost grows by a few lookups per column.
- If a planet goes over its budget, we profile before going further.

## 11. Testing

- **Crater counts:** the curve gives the published numbers (for example 310 craters of 10 m or more per km² at f = 2%). It inverts exactly. Its slope is −2 below D_s and −3 above. A placed moon has the expected count, and the share of craters wider than twice the smallest is within 20% of a quarter.
- **Crater ages and shapes:** most moon craters are old (mean age above 0.45) and a few are fresh (1 to 15% under 0.1). Storm and ice craters are never less worn than their type allows. Fresh depth is 0.2 D and rim 0.04 D. Worn floors are flat. There is no step at the rim at any age. Recorded depth matches the age at true size, whatever the relief fit did.
- **Crater materials:** the rim fill is breccia. A cell in the lens is breccia, with no ore.
- **Talus:** below a tall test cliff the apron slope is 35° ± 0.5° along the grid and 35° ± 1.5° on a diagonal, its top is at 40% of the cliff, and it stops where the cone meets the ground. Low steps and gentle slopes get none. On a real storm world, the thickest apron's column is talus at the top. Pads that lower the ground thin the talus under them.
- **Dunes:** across a field, the slip faces have a median slope within 30–34°. Windward slopes are under 16°. The dunes face the type's wind. A cell in a dune is sand.
- **True size:** with the fit forced to scale by 2, a true-size test mound stays 10 m tall, and its band is 10 m thick.
- **Boulders:** rim strength falls with age as (1 − age)³ and is zero for a 20 m crater. Talus ground gets the scree density even when flat. Old records without an age keep the old rule. The scatter gives the same rocks whether or not far-away landforms are passed in.
- **Determinism and relief:** same seed, same bytes. Final relief stays in each type's range over ten seeds.
- **Browser check:** screenshots on an artifact page: the moon's crater field on the map, a fresh crater rim and a cliff apron in the 3D view, the storm world's dunes and canyon talus, and an ice trough.

## 12. Not in this project

- **Asteroid craters.** The asteroid stays unchanged, as landforms.md decided. Its rubble already comes from the rock scatter (260 rocks per hectare) and shader craters.
- **Craters from 10 to 24 m.** Too small for the grid, too big for the shader's range today. Stretching the shader's small craters to 24 m is a later render change.
- **Rock sizes sorted down the apron**, with the biggest blocks at the toe. The scatter uses one size law everywhere.
- **Boulder tracks, wind streaks, slope streaks, rays as albedo.** Shader work for later.
- **Ice rubble as its own material.** Talus on the ice moon is the same talus material, tinted towards the ice under it.
- **Barchans and linear dunes.** Only transverse dune fields.
- **Real geology:** curved faults, dikes, ore systems, commodities and alteration halos. Project 3.

## 13. Decisions made without the user

The user was away and authorised the project to go ahead. These decisions were made without them.

| Decision | Reason |
|---|---|
| Boulders reach the rocks through crater ages in landform records and a talus material in the volume, not a new density layer | The facts are already stored there; no format change, and older blobs still open |
| A new material, Talus (id 33, hardness 1, porous) | Scree is loose rock, not regolith and not impact breccia, and honest ground needs it to be its own thing |
| Talus is tinted by the rock under it, through the existing regolith tint | Gives each apron the colour of its cliff's rock without a shader change |
| Talus is a cone pass at 35° from cliffs over 45° and 8 m, climbing 40% of the cliff | Matches measured repose angles (33–37°), costs two sweeps, and leaves blades and columns (under 8 m) alone |
| The talus grid is not stored; the volume carries it | The baked cells are the truth the viewer reads; storing it again would need a format change |
| Craters and dunes keep their true size; the relief fit scales only the rest | Scaling would break measured depth-to-diameter ratios and slip-face angles |
| The relief fit aims 16 m above the type's lowest relief | Talus can raise the lowest ground a little and must not push a planet out of its range |
| Crater counts use equilibrium f · 1.54 · D⁻² below D_s and slope −3 above, with the per-type values in section 4.1 | The research notes' recommended model, with values inside the measured ranges per body |
| Smallest grid crater 24 m (40 m on the storm world) | The smallest bowl the 2 m grid and 4 m cells show; the storm world loses small craters to sand |
| Each crater is stored as its own landform record (about 1,300 on a moon) | Reuses the landform index, map outlines and hover names; about 150 kB is affordable |
| Age = 1 − (1 − u)², slower for large craters, lifted by the type's least wear | Most craters are old at equilibrium, and big ones outlast small ones |
| Depth and rim follow the research recipe (0.20 to 0.03 D, rim 0.04 D to none) | Sourced numbers (LROC, Melosh) |
| Craters are stored oldest first | Younger craters then cut into older ones, as in nature |
| Rims and ejecta are breccia; a breccia lens lies under crater floors, with no ore or caves | Honest ground: that is what is under real simple craters |
| Storm and ice crater weights go to 1; the count comes from the curve | The weight was a chance to have any craters at all; the curve now decides how many |
| No crater field on the giant | Its young lava surface is nearly crater-free |
| No crater field on the asteroid | landforms.md decided asteroids stay unchanged; the rock scatter and shader already cover them |
| Largest crater capped so its fresh bowl is at most 35% of the target relief | Keeps true-size craters from breaking the type's relief range |
| Dune slip face 32°, crest height 9–12% of the spacing, spacing set from the height | Measured slip faces (30–34°) and windward slopes (5–15°) |
| The wind direction moves into the planet type, one per type | Dunes and sand ripples must agree; the generator must not import the renderer |
| Rim boulders scale as (1 − age)³, need a crater over about 20–80 m, and thin as (r / R)⁻³ to 2 radii | The research rule for young lunar craters, and it lands inside 50–500 boulders per crater |
| A new per-type scree density for talus ground (moon 40, storm 60, giant 60, ice 15) | Keeps the existing slope rule's look values, and gives aprons real boulder fields |
| Glassed craters true size, rays and rim boulders kept | They are already the freshest craters; depth 0.2 D capped at 0.3 x relief |
| No new map layer | The Landforms layer already outlines every crater, and the rocks show the boulders; a boulder map would need the volume and the render presets in the map |
| Generator version 5; development planets regenerated with seeds 1001 to 1005 | Output changes for the same seed; same seeds keep comparisons easy |
| Time budget of 1.5 times today's measured generation | The bound the project brief set |
