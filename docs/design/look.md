# Ground look

This document sets how planet ground is drawn: colour, texture, rocks, small craters, light and sky. Today the 3D view colours the ground by height alone, with four colours per planet type. That says nothing about what the ground is made of, and the triangle grid shows through as diagonal lines. The underground model ([underground-geology.md](underground-geology.md)) and the landforms ([landforms.md](landforms.md)) already know the material of every cell. This document makes the ground show it.

It is the first of three projects agreed together:

1. **Look** (this document): rendering only, no generator change.
2. **Surface detail**: real crater counts and ageing, boulder fields on crater rims and below cliffs, slopes of fallen rock under cliffs, dunes with steep downwind faces. This is generator work.
3. **Real geology**: curved, segmented faults and dikes, real ore deposit systems, real commodities plus a few exotics, and visible alteration halos.

Mockups shown when this was decided:

- material colour vs texture options: https://claude.ai/artifact/RQ8RDQrEXmTyBQtVDH9QdX
- look C on five worlds, the approved prototype: https://claude.ai/artifact/Ke5oNHARWj9k3abcUS8ce1

The research behind the numbers came from NASA, LROC, HiRISE, rover, Hayabusa2 and OSIRIS-REx sources. It is summarised in section 9.

## 1. Goals

- **Honest ground.** Every surface shows what it is made of. A cliff shows the layer it cuts through, a dune is sand, a lava flow is basalt, and loose regolith is tinted by the rock under it. If you see a material on the surface, a drill there finds that material.
- **It looks like a place.** It should read like real Moon and Mars imagery or a good rendering of a theoretical planet: rocks, tiny craters, patterns in sand, salt and lava, and lighting that fits the world.
- **No straight lines.** Edges between materials are ragged, rocks are irregular, and the terrain grid does not show.
- **Low-poly style.** The geometry stays the faceted low-poly heightfield. Detail comes from the shader and from small instanced rocks.
- **No generator change.** Planets do not need regenerating. Everything here is computed from the existing blob.
- **One renderer.** It is built as a reusable module. The viewer's 3D view uses it first, and the game uses it later.

## 2. Decisions

| Question | Decision |
|---|---|
| Overall look | Option C: material colour, a pattern for each material, smooth lighting with the patterns lit as relief |
| Source of the material | The baked volume cell just under each terrain point |
| Rocks | Instanced low-poly rocks, scattered at chunk build from the planet seed. Density per hectare follows real counts per planet type and material |
| Small craters | Drawn in the shader from 1 to about 10 m, with the measured lunar size spread |
| Light and sky | Set per planet type: black sky, stars and hard light on airless worlds; dust haze on the storm world; dark volcanic haze on the giant |
| Performance | High and Low quality. Low aims at 60 fps on laptop integrated graphics |
| Where it lives | A new `src/render/` module. The viewer's 3D view switches to it |

## 3. Architecture

`src/render/` holds the pieces. None of them import viewer code.

| File | Job |
|---|---|
| `surfaceSampler.ts` | Reads the volume and answers: what material is at this terrain point, and what solid rock lies under the regolith. Caches decoded columns per chunk |
| `groundLook.ts` | The table of material looks (colour, pattern, relief strength) and the per-type tints |
| `terrainMaterial.ts` | The terrain shader: a `MeshStandardMaterial` extended with `onBeforeCompile`, as in the prototype |
| `rocks.ts` | Deterministic rock scatter per chunk, and the rock meshes and material |
| `atmosphere.ts` | Sky colour, stars, sun and ambient light, haze, and horizon drop, per planet type |
| `quality.ts` | The High and Low settings |

The viewer's `View3D` keeps its chunks, level of detail, flying controls, ghost ground and ore display. It hands chunk building and lighting to the render module.

## 4. Material on the surface

### 4.1 Sampling

Terrain vertices are 2 m apart and volume cells are 4 m. For each vertex at (x, h, z), the sampler finds the volume column under (x, z) and takes the cell containing the height h − 0.5 m. Three cases:

- **Regolith.** The look is regolith, tinted toward the first solid material below it in the same column. The tint is 18%, as in the prototype.
- **Steep faces.** Regolith thins with slope in the generator, so cliffs and canyon walls sample the real exposed layer at that height. On a 20 m sandstone layer over shale, the colour changes at the true boundary.
- **Fluid or empty cells** (a cave roof opening, water, brine). The sampler steps down to the first solid cell, so the ground never takes the colour of air.

Each chunk lists the distinct looks it contains, up to 8. These are passed as per-chunk uniforms: one shader program is shared, and each chunk keeps its own uniform values. Each vertex carries one weight per slot, in two vec4 attributes. A chunk with more than 8 looks keeps its 8 most common, and the rest map to the nearest kept look by colour. The shader picks the strongest slot after adding noise to the weights, so edges are ragged and do not follow triangle edges.

Columns are decoded once per chunk and cached. A chunk of 100 × 100 grid cells covers 50 × 50 columns, about 1 MB of decoded cells. The cache drops chunks the level-of-detail system has released.

### 4.2 The look table

Each material in `materials.ts` gets a look: a base colour, a pattern, and how strongly the pattern catches light. Base colours start from the existing material colours. Each planet type may multiply them by a tint (ochre dust on the storm world, dark ash on the giant).

| Pattern | Used for | What it draws |
|---|---|---|
| Gravel | Regolith, breccia, debris | Broad mottling and fine dark and light speckle. The real stones are instanced rocks (section 5) |
| Ripples | Sand | Two ripple scales across the wind direction, 0.15 m and about 2 m, with wandering crests |
| Lava blocks | Basalt flows | Blocky cells with dark cracks and occasional glints |
| Crack polygons | Salt, sulfur crust, dried lake beds | Polygons a few metres across with raised rims |
| Layered | Bare sedimentary layers on steep faces | Fine bedding, wavy and gently dipping, plus vertical joints |
| Ice | Ice crust, methane ice, icy rock | Smooth with sparse curving fractures and frost glints |

Fine detail fades with the pixel footprint, so distant ground does not turn to noise. Each pattern has a near band (under 0.25 m per pixel) and a mid band (under 1.5 m per pixel).

### 4.3 Small craters

The shader draws craters too small for the 2 m grid at three scales, from 1.2 m cells up to about 10 m.

- Most are subdued. Fresh craters are rare (freshness is a random number cubed), with depth/diameter 0.2 and a bright rim. Old ones have depth/diameter 0.05 and no rim.
- Strength per planet type: moon 1.0, asteroid 1.2, ice moon 0.3, storm world 0 (sand fills them), giant 0 (young lava).
- They are not drawn on sand, lava or layered faces.

## 5. Rocks

Rocks are instanced low-poly meshes: four irregular shapes per planet type, built from a subdivided icosahedron with noise. Axis ratios are about 1 : 0.7 : 0.5, as measured for impact fragments. Rocks are angular except on the storm world, where wind rounds them.

**Placement** happens when a chunk is built at the finest detail level. It is deterministic from the planet seed and the chunk, so a rock is in the same place every visit.

- **Density** is in rocks of 1 m or larger per hectare, set by planet type, material and slope. Smaller rocks down to 0.25 m are added in the power-law proportion (sizes D = 0.25 · u^(−1/2.6), capped).
- **Burial:** each rock is sunk 15–45% of its height.
- **Colour:** a per-type rock colour, varied ±25% per rock.

| Planet type | Plains | Extra |
|---|---|---|
| Moon | 0.6 | Fresh crater rims up to +60; steep slopes +8 |
| Storm world | 22 | Below cliffs +60; almost none on sand and salt |
| Giant | 25 | Lava flows +70; below cliffs +60 |
| Ice moon | 0.3 | Fresh crater rims +8; below steep slopes +10; ice plates in chaos fields +40 |
| Asteroid | 260 | Larger rocks allowed, up to 14 m |

Rocks are drawn within 300 m of the camera at High quality and 150 m at Low, measured to the nearest point of each chunk. Rocks follow distance, not the chunk's detail level. The smallest rock drawn as a mesh is 0.5 m at High and 0.8 m at Low, which keeps rubble worlds to a sane triangle count. Beyond that, the gravel pattern stands in for them. Rocks cast and receive shadows. The full boulder fields of project 2 will feed this same system.

## 6. Light and sky

Each planet type gets an atmosphere preset. The preset replaces today's `sky`, `fog`, `sun` and `ambient` fields in `planetTypes.ts`.

| Planet type | Sky | Haze | Sun | Ambient |
|---|---|---|---|---|
| Moon | Black, stars | None | White, hard, low (about 22° up) | Very low (0.12) |
| Storm world | Ochre, #9a6a48 | Dust, exponential 0.0022 /m | Warm white | Warm (0.55) |
| Giant | Dark rust, #3a2014 | Volcanic, 0.0028 /m | Orange-white | Rust (0.8; 0.5 left shaded slopes almost black) |
| Ice moon | Black, stars | None | Cold white | Low blue (0.25) |
| Asteroid | Black, stars | None | White, hard | Very low (0.10) |

- **Shadows:** one sun shadow map follows the camera, covering 600 m at High and 300 m at Low. Shadows are near-black where there is no air.
- **Horizon:** on the asteroid the ground drops away with distance (r² / 2R, R about 900 m), so the horizon curves.
- **Colour handling:** colours are written as display (sRGB) values and converted to linear before lighting. Output is sRGB. This fixed the washed-out colours in the first prototype.

## 7. The viewer

- **Ghost and underground modes** keep working. The see-through ground uses the same material with transparency, and skirts stay hidden while the ground is see-through.
- **Ore cubes, the lamp underground, and the flight controls** are unchanged.
- **Map, section and depth slice** are 2D and unchanged.
- **The quality switch** (High or Low) sits in the 3D view's top bar and is remembered.

## 8. Testing

- **Unit tests:**
  - The sampler returns the right material at a cliff cut through known layers, regolith tinted by the rock below, and the first solid cell under a cave opening.
  - Rock scatter is deterministic per chunk and seed.
  - Rock density falls within 20% of the table on a flat test patch.
  - The look table has an entry for every material.
- **Browser check:** open each development planet in the 3D view at High and Low and fly over it. There must be no console errors. Screenshots of every planet type (overview, close, on the ground) go into an artifact for review.
- **Performance:** on the storm world at Low, measure frame time while flying, and record it in this document.

Measured on 2026-12-04, Chrome (D3D11) on a laptop GeForce GTX 1650 Ti at 1400 × 900, flying for 10 s:

| Planet | Quality | Median frame | 95th percentile | Worst |
|---|---|---|---|---|
| Storm world | Low | 17.9 ms | 18.1 ms | 71 ms (going under the ground) |
| Storm world | High | 17.9 ms | 18.1 ms | 72 ms |
| Asteroid | High | 18.0 ms | 18.1 ms | 88 ms |

High and Low measure the same here, so this machine is not the limit. Laptop integrated graphics, the Low target, has not been measured yet.

Two stalls showed up only on a real Windows GPU, because D3D compiles shaders slowly. Both are fixed:

- The terrain shader took about 20 s to compile. Loops over the eight slots and separate noise calls in every pattern are now unrolled or shared, and it compiles in about 2 s.
- The first dive under the ground froze for about 3 s while the see-through variants compiled. The view now compiles them in the background as it opens.

### Implementation notes

- Materials are sampled at a point warped by up to 3.5 m of noise and blurred over neighbouring vertices, so edges are wavy. A drill exactly on a boundary can therefore find the neighbouring material within a few metres.
- Interior vertices are jittered by up to 0.2 of a cell.
- The ice moon also has rocks on fresh crater rims (8) and below steep slopes (10).
- Ice plates are densest inside chaos fields and fade over the outer 15% of their radius. The spec says "at chaos edges"; this is the implemented behaviour.

## 9. Research notes

These are the numbers the look tables use. Sources are cited in the research files kept with the project notes.

- **Small craters:** older surfaces sit near the equilibrium count N(>D) = f · 1.54 · D⁻² per km² (D in km), f = 2–5% (Minton 2019). Fresh craters have depth/diameter about 0.2 and rim height about 0.04 D. Degraded ones are 0.02–0.1.
- **Rocks:**
  - Mars rock abundance follows Golombek's model. 1 m rocks per hectare: under 1 at k = 0.02, 4 at 0.05, 31 at 0.10, 121 at 0.20.
  - Lunar plains are under 1% rock, with boulders on young crater rims and slopes.
  - Ryugu has about 1,600 boulders of 5 m or larger per km².
- **Sand:** Mars large ripples have 1–5 m wavelength. Dune slip faces sit at about 30°.
- **Light:** airless bodies have no ambient light and hard shadows. Thin dusty atmospheres give exponential haze and warm, soft shadows.

## 10. Out of scope

- Generator changes: crater fields, boulder fields, slopes of fallen rock, dune shape. These are project 2.
- Curved faults and dikes, ore systems, commodities, alteration halos. These are project 3.
- The game's own scene. It will reuse `src/render/` when it is built.
