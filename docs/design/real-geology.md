# Real geology

This document makes the underground behave like real ground. Faults and dikes become curved and broken into segments. Ore forms in real deposit systems, each with a heat or fluid source, a pathway, a trap and an alteration halo. The planet's resources become real commodities plus a few exotics. Halos colour the rock and show on the surface, so a player who reads the ground can guess what lies below.

It is the third of the three projects agreed in [look.md](look.md): "Real geology: curved, segmented faults and dikes, real ore deposit systems, real commodities plus a few exotics, and visible alteration halos." It builds on [underground-geology.md](underground-geology.md), [landforms.md](landforms.md) and [surface-detail.md](surface-detail.md). Where this document and underground-geology.md disagree about faults, intrusions, ore or resources, this document wins.

The research behind every number is summarised in section 14.

## 1. Goals

- **Real systems.** Ore sits where a geologist would expect it: copper around porphyry stocks, nickel at the base of gabbro, iron in banded iron formation and skarn, gold in quartz veins beside big faults. Each system has a source, a pathway, a trap and a halo.
- **Readable ground.** Every system has a halo 10 to 100 times bigger than its ore. Halos change the rock colour in the volume and on the surface. The viewer names the system and what its signs mean.
- **Honest relationships.** If you find a rock or a halo, you can infer what ore is likely nearby, as a real prospector would. The game teaches the real rules, including where the popular guesses are wrong.
- **No straight lines.** Faults and dikes bend, break into overlapping segments, and pinch and swell. Veins carry ore shoots. Halo shells are warped by noise.
- **Real numbers.** Fault displacement is 0.5 to 3% of fault length. Halo radii, vein widths and layer thicknesses come from the literature.
- **Deterministic.** Same seed, type and generator version give the same bytes.
- **Reasonable speed.** At most 1.5 times project 2's generation time.

## 2. Decisions

The user decided the scope and the resource style. Everything else was decided while the user was away, and is listed in section 15.

| Question | Decision |
|---|---|
| Scope | Curved, segmented faults and dikes; real ore deposit systems; real commodities plus a few exotics; visible alteration halos (look.md) |
| Resources | "Real plus a few exotics" (user's choice) |
| Lines | "There is no such thing as straight lines in nature" (user's words): faults, dikes, veins and halos all bend |
| The user's guess "granite means iron nearby" | Corrected honestly in section 3, and taught in the game through hints |

## 3. Granite and iron: what is real

The user's guess was: "if you find granite rock you probably have iron somewhere". The real rule is close in spirit (rock type predicts ore), but the pairing is different.

| You find | What is really nearby | Why |
|---|---|---|
| Plain granite or gneiss, with no special features | Mostly nothing. Granite basement is usually barren | Ore needs a system: a source of hot fluid or magma, a pathway and a trap. Ordinary granite is none of these |
| Pale, mica-rich granite (S-type, made by melting old sediments) | Tin and tungsten in its top and in veins in the rock above it; lithium pegmatites around it; uranium where faults cut it | These metals stay in the last melt and the fluids it gives off, which collect at the top of the body |
| Granodiorite porphyry in a volcanic arc | Copper, molybdenum and gold, in zoned shells around the stock | Arc magmas carry copper and sulfur; the stock's fluids break the rock and deposit sulfides |
| Any intrusion touching limestone | Skarn: iron if the intrusion is gabbro or diorite, copper if porphyry, tungsten or tin if pale granite | Limestone reacts with the hot fluid and traps metal at the contact |
| Gabbro or peridotite (dark, iron and magnesium rich) | Nickel, copper and platinum metals at the base of the body; chromite seams; magnetite layers in the upper gabbro | Sulfide liquid is dense and sinks to the floor of the magma body |
| Banded red and grey rock in an old sea floor sequence | Iron (banded iron formation) | Iron dissolved in an early ocean without oxygen, then settled out |

Iron comes from five places: skarn where gabbro or diorite meets limestone, banded iron formation, magnetite layers in the upper part of a gabbro body, the iron ferricrete top of laterite, and, on airless moons, metal grains in the soil. Granite is the source of tin, tungsten, lithium and uranium, not iron. Nickel, chromium and platinum come only from dark mafic and ultramafic rock.

The game teaches this. The inspector names every host rock's meaning (section 10), so a player who finds pale granite learns to look for tin, and one who finds plain granite learns it is usually barren.

## 4. Faults

### 4.1 Shape

A fault is a set of **segments**. Each segment is a curved surface that dips at 55 to 80° and slips only inside a **tip-line ellipse**.

| Property | Value | Source |
|---|---|---|
| Faults per planet | 1 + round(tectonics × 5), as today | |
| Length | 600 to 6,000 m, drawn from a power law with cumulative exponent −2 | research 2.6 |
| Largest displacement | γ × length, with γ = 0.005 + 0.025 × tectonics: 0.5% on a still moon, up to 3% on the giant | Kim & Sanderson 2005 (0.01–0.05 on Earth); Mars 0.006–0.01 |
| Tip-line ellipse | Length 1.5 to 2.5 times its height | research 2.3 |
| Displacement inside a segment | throw × (1 − r²), r the elliptical radius from the segment centre; zero on the tip line | research 2.3 ("bell" profile) |
| Hanging-wall drop away from the fault | Fades as (1 − s / 2·half-length)², zero beyond twice the half-length | Deformation is local to the fault |
| Dip | 55 to 80° | |
| First-order fault | The longest fault on a planet with tectonics of 0.3 or more; at least 3 km long | Orogenic gold sits on the faults beside it |

A 4 km fault drops the layers by 20 to 30 m on the moon and by 80 to 120 m on the giant. A 600 m fault drops them by 3 to 18 m. Most faults in the window offset layers by metres to tens of metres, as the research predicts.

### 4.2 Bends

Each segment's trace bends. Across the strike it moves by two octaves of noise: a first with a wavelength of 400 to 900 m and an amplitude of 3% of the wavelength, and a second a quarter as long and as high. The strike wanders by up to about 10°, inside the measured 5 to 20°. The same bend applies at every depth, so the fault surface is corrugated along its dip, like a real fault.

### 4.3 Segments and relay ramps

- A fault splits into round(length / 800 m) segments, from 1 to 6.
- Segments overlap along strike by 15 to 30% of a segment's length, and step sideways by the overlap divided by 2 to 5 (the measured overlap-to-separation ratio). A fault steps consistently left or right.
- Each segment's throw follows the whole fault's profile, so the end segments slip less, and each tapers to zero at its own tips. The fault's displacement has a dip at every relay, as measured on linked faults.
- **Relay ramps** come for free. Between two overlapping segments, the layers are dropped partly by each, so they tilt from one segment's level to the other's. On the surface the two cliffs taper past each other with a ramp between.
- Breaching faults across relays and splays at fault tips are not in this project.

### 4.4 Each fault in the volume and on the surface

- **Volume.** A cell's restored height adds each segment's displacement where the cell is in its hanging wall. Fractured rock lies within 8 m of a segment, inside its tip line. A segment whose tip line stays below the surface is blind: it offsets deep layers and leaves no cliff.
- **Fault cliffs.** There is one fault cliff landform per segment that reaches the surface. Its trace is where that segment's own curved surface meets the base terrain, solved every 16 m along it. Its height tapers to zero at the segment's tips, so cliffs end, overlap and step like real fault scarps. The map draws the same curved trace.
- Each column works out once which segments can reach it and their distance terms. Cells then cost a few multiplications per segment.

## 5. Intrusions and dikes

### 5.1 Which magmas a planet has

Each pluton belongs to a **suite**, chosen from those the planet's parameters allow.

| Suite | Rock | Allowed when | Why |
|---|---|---|---|
| Mafic | Gabbro, with peridotite in its lowest quarter | any volcanism | Mantle melts form on every rocky world |
| Arc | Granodiorite porphyry | rocky, tectonics ≥ 0.3, volcanism ≥ 0.2 | Arc magmas need subduction, which needs active tectonics |
| S-type | Leucogranite (pale granite) | rocky, tectonics ≥ 0.3, water history not none | S-type granite forms by melting sedimentary rock, which needs water |
| Cryo | Ammonia ice | icy composition | Ice moons erupt ammonia-water melts, not rock |

The first pluton on a world that allows arc magmas is an arc stock. The rest are drawn at random from the allowed suites.

### 5.2 Plutons

| Suite | Size | Top |
|---|---|---|
| Mafic | 60 to 220 m in radius, flattened (height 0.5 to 0.8 of width), as layered intrusions are | 40 to 240 m below the lowest surface |
| Arc | A stock 150 to 300 m in radius, 1.5 to 2.5 times as tall as wide | Set by the planet's age (section 6.2): 600 m deep on a 1 billion year old world, 60 m on a 4 billion year old one |
| S-type | 150 to 350 m in radius | 40 to 300 m below the lowest surface |
| Cryo | as today | as today |

A mafic pluton is layered: peridotite in its lowest quarter, gabbro above.

### 5.3 Dikes and sills

Dikes are tabular sheets that fill fractures. They are usually mafic (dolerite).

- **Count:** round(volcanism × 5) dike groups, as today, each made of 1 to 4 en echelon segments.
- **Where:** half of the groups follow a fault (its strike within 10°, within 10 to 60 m of its trace). The rest radiate from a pluton, as today. With no faults, all radiate.
- **Shape:** each segment is 150 to 600 m long, dips 80 to 90°, and bends like a fault trace (wavelength 150 to 300 m, amplitude 4% of it).
- **Pinch and swell:** the half-thickness is 1.5 to 4 m, times a taper to zero at the tips, times exp(0.6 × noise) with noise from −1 to 1 on a 40 m scale. It swells to 1.8 times and pinches to 0.55 times. Where a dike pinches below half a cell, cell centres miss it, so the dike shows as a string of beads, as real thin dikes do on a 4 m grid.
- **Rock:** dolerite on rocky worlds, ammonia ice on icy ones. S-type plutons also get 2 to 5 **pegmatite dikes** of leucogranite, 200 to 800 m from the pluton.
- **Sills:** dolerite (ammonia ice on icy worlds), with edges warped by ±25% noise instead of a perfect circle.

## 6. Deposit systems

### 6.1 How a system is built

Each system is a module, like a landform module. It has:

- **rules** that decide whether the planet can have it, read from the planet parameters, its layers, faults and intrusions;
- a **plan** step that places its deposits: each deposit hangs on an engine (an intrusion, a fault segment, a layer or the surface);
- a **cell** step that writes its halo (a new rock material) and its ore (commodity and grade) into each cell.

Systems are planned in priority order, so the signature systems of a planet get a commodity slot first. They are then applied in geological age order, so younger events overprint older ones: layers first, then intrusions, then veins, then impacts, then weathering.

A planet holds at most 15 commodities (the ore byte, section 8). A deposit whose commodities would push the planet past 15 is not placed.

Ore and halos never form in regolith (except the moon's regolith system and placers), talus, sand, built landform bands, the breccia lens under crater floors, caves or fluids.

### 6.2 Erosion level

How deep a planet has been worn down decides which part of a system the 500 m window cuts. This one choice gives the most variety (research 0.5).

- The erosion level follows the planet's age: ageFrac = clamp((age − 1) / 3, 0, 1).
- An arc stock's top sits 600 − 540 × ageFrac metres below the lowest surface.
- On a young world the window cuts the bleached halo above a porphyry, with ore about 100 to 300 m down (section 6.4): a reason to mine deep. On an old world the copper core is near the surface, often under a gossan.
- Epithermal veins survive only on young worlds (age 2.5 or less). Orogenic gold appears only on old ones (age 2 or more), where deep levels have been exhumed.

### 6.3 The systems

| System | Engine and trap | Rules | Ore (commodity, where) | Halo (material) |
|---|---|---|---|---|
| **Porphyry Cu-Mo-Au** | Arc stock; stockwork in and around its top | each arc pluton | Copper in the potassic shell; molybdenum in a shell just outside; gold in the inner core; supergene copper blanket under a gossan where there was water | Potassic (pink), phyllic (bleached), propylitic (green); gossan above the water table |
| **Skarn** | Any pluton against limestone | a pluton, and limestone in the stack | Iron (mafic), copper (arc), tungsten or tin (S-type), in garnet skarn at the contact, less in pyroxene skarn beyond | Skarn (garnet-pyroxene), then altered rock (marble front) |
| **Tin-tungsten granite** | S-type pluton cupola | each S-type pluton | Tin in greisen at the top; tungsten and tin in sheeted veins in the roof; lithium in pegmatite dikes; uranium where faults cross near the pluton | Bleached greisen in the cupola |
| **Magmatic Ni-Cu-PGE** | Mafic pluton; sulfide liquid sinks | each mafic pluton | Nickel in pools on the floor, always one at the floor's centre (the dense sulfide runs to the lowest part); platinum metals in veins in the floor rock below; chromium in a seam in the peridotite; iron in one or two magnetite layers in the gabbro's upper half | The host rocks themselves: peridotite and gabbro |
| **Orogenic gold** | Fluids from deep crust; second-order faults beside a first-order fault | rocky, tectonics ≥ 0.4, age ≥ 2, a first-order fault | Gold in quartz veins along up to 4 second-order segments within 1.5 km of it, rich in plunging shoots | Sericite-carbonate (bleached), gossan near the surface where there was water |
| **Epithermal Au-Ag** | Shallow volcanic heat; extensional faults | rocky, volcanism ≥ 0.4, age ≤ 2.5 | Gold in a flat band at the old boiling level; silver below it; native sulfur in the bleached cap near the surface | Clay alteration (bleached), widening upwards |
| **Banded iron formation** | An early ocean without oxygen | ancient water, age ≥ 2.5, shale or siltstone in the lower half of the stack | Iron through the whole layer (low grade), rich within 200 m of the surface near faults and fold hinges | The rock itself: banded red and grey |
| **Evaporite** | Evaporating sea | salt in the stack | Potash in the top quarter of each salt layer, except dissolved patches; ion salt in salt within 20 m of the surface on dry worlds | Potash salt (orange-pink) |
| **Laterite** | Deep weathering under an ancient wet climate | ancient water, rocky | Aluminium (bauxite) over most rocks, under a patchy iron ferricrete top; nickel over peridotite | Laterite (brick red), cropping out as a crust |
| **Placer** | Old river channels | ancient water | Gold if the planet has a gold lode system; otherwise tin if it has a tin granite; otherwise titanium and rare earths from heavy minerals. Richest in the bottom cell, on bedrock | River gravel filling the channel cut into the bedrock |
| **Redox front** | Groundwater carrying uranium into sandstone | ancient water, rocky, sandstone in the stack | Uranium in a sinuous roll front; storm pearls (hematite concretions) on its oxidised side | none |
| **Impact melt sheet** | Melt pooled in an old basin | rocky, no water, impacts ≥ 0.6, age ≥ 3 | Nickel (impactor metal and sulfide) in pools at the sheet's base; platinum metals in veins below; moon glass in its chilled top. As in real melt sheets (Sudbury), the nickel pools and the platinum veins sit only under footwall embayments in the sheet's base, not under the whole sheet | The melt rock itself |
| **Kimberlite pipe** | Deep mantle melt punching up through an old root | rocky, volcanism ≥ 0.4, age ≥ 1.8 | Core diamond, sparse, in 1 to 3 carrot-shaped pipes | The pipe rock itself; indicator minerals in the soil (hint only) |
| **KREEP layer** | Late lunar magma residue | rocky, no water, age ≥ 3, basalt or breccia in the stack | Rare earths in one basalt (or breccia) layer | none |
| **Lunar regolith** | Solar wind and meteorite gardening | rocky, no water, impacts ≥ 0.5 | Helium-3 in the top 4 m of mature regolith; titanium (ilmenite) in regolith over basalt; iron (metal grains) elsewhere | none |
| **Metal body** | A shattered asteroid core | iron composition | Nickel in taenite-rich bands; platinum metals deeper than 250 m; void crystal in the pallasite zone at the top of the metal; water in hydrated clasts in the breccia | Pallasite (olivine in metal) |
| **Clean ice** | Ice shell | icy | Water in clean bands of one or two ice crust layers | none |
| **Clathrate** | Methane trapped in ice | icy | Methane in methane clathrate layers, as today | none |
| **Brine bands** | Ocean brine rising along fractures | icy | Sea salts in frozen brine lenses within 3 m of each fault segment | Salt-stained ice, 10 to 30 m either side |
| **Cryovolcanic dikes** | Ammonia-water melt from the ocean | icy | Ammonia in the dikes; frost opal in the rocky base within 15 m of them | Salt-stained ice within 10 m |

### 6.4 Porphyry copper in detail

The porphyry is the showpiece: the largest halo, the clearest zoning, and the best lesson in reading the ground.

- **Centre:** the arc stock's top. The stock radius R is 0.8 of its smaller horizontal radius.
- **Shells:** a cell's shell number is q = √(ρ² + ((y − yc) / 2.5R)²) × warp, with ρ the horizontal distance from the stock axis divided by R, yc half a radius below the stock's top, and warp = 1 ± 15% from 250 m noise. The shells are tall, warped ellipsoids, like the inverted cups of real systems.

| q | Zone | Material | Ore |
|---|---|---|---|
| < 1.0 | Potassic | Potassic rock | Copper, grade 4 to 14, richest at q = 0.75; gold in 20% of cells where q < 0.6 |
| 0.95 to 1.25 | Molybdenum shell | Bleached rock beyond q = 1 | Molybdenum, grade 4 to 10 |
| 1.25 to 2.6 | Phyllic (pyrite halo) | Bleached rock | none |
| 2.6 to 6 | Propylitic | Green altered rock | none |

- With R = 200 m, the ore shell is 400 m across and 1 km tall, the phyllic halo 1 km across and the propylitic halo 2.4 km across. The halo holds over 100 times the ore's volume.
- **Supergene** (ancient water only): the old water table rolls ±7.5 m about today's on a 300 m noise, so neither the gossan base nor the blanket is a flat plane. Above it, inside q = 2.6, the rock is **gossan** (a leached iron oxide cap, no ore). In the 12 m just below the old water table, inside q = 1.25, a **chalcocite blanket** holds copper at grade 12 to 15. Gossan resists erosion, so regolith over it is only 30% as thick, and it crops out.
- Propylitic alteration does not replace limestone; skarn forms there instead.

### 6.5 Veins

Orogenic and epithermal veins share one geometry. A vein lies on a host fault segment, so it bends and steps with the fault and ends at its tips.

- **Half-thickness:** w0 × taper × pinch × dilation, where w0 is 0.6 to 2.5 m (epithermal 1 to 4 m), taper is √(1 − (u / half)²), pinch is exp(0.7 × noise) on a 40 m scale (thickness varies 2 to 4 times), and dilation is 1 to 2.5. The fault has a small strike-slip part, so bends that open under it (releasing bends) are dilational jogs and hold the thickest vein.
- **Cells:** a 4 m cell holds the vein when the vein surface passes within 2 m of its centre. Its grade is the vein grade times min(1, 2·w / 4), the share of the cell the vein fills. Where the vein is thicker than 4 m, the cell is vein quartz.
- **Ore shoots:** pipes in the vein plane, 20 to 200 m wide, plunging at 30 to 70°, covering 10 to 30% of the vein. Grade is up to 6 times higher in a shoot, and higher again at dilational jogs.
- **Orogenic halo:** sericite-carbonate alteration (bleached rock) within 6 × w + 12 m. Near the surface (within 30 m) on worlds with ancient water, the halo is gossan: the rust stains of the original design.
- **Epithermal zoning:** gold only within 50 m of the boiling level (100 to 250 m below the lowest surface of the original terrain, before landforms and the relief fit, flat across the planet; the zone line gives no number), silver 50 to 160 m below it, barren chalcedony above. The clay halo is 5 × w + 15 m wide and widens upwards. Native sulfur fills halo cells within 40 m of the surface above the boiling level.

### 6.6 Systems on each planet type

The rules read the planet's parameters, not its type name, so a new planet type gets the right systems for free. Typical outcomes for the five types:

| Type | Systems | Commodities |
|---|---|---|
| Calm moon | Lunar regolith, KREEP layer, impact melt sheet, magmatic Ni-Cu-PGE (when it has a pluton) | Iron, titanium, helium-3, rare earths, nickel, platinum metals, chromium, moon glass |
| Storm world | Porphyry (most seeds), skarn, tin-tungsten granite, orogenic gold (tectonics ≥ 0.4), banded iron formation (age ≥ 2.5), evaporite, laterite, placer, redox front | Copper, molybdenum, gold, iron, tungsten, tin, lithium, uranium, potash, aluminium, nickel, titanium, rare earths, storm pearl, ion salt (at most 15) |
| Asteroid | Metal body | Nickel, platinum metals, water, void crystal |
| Heavy giant | Porphyry, epithermal, magmatic Ni-Cu-PGE, kimberlite (age ≥ 1.8), orogenic gold (age ≥ 2); skarn, tin granite and the water systems on seeds with ancient water | Copper, molybdenum, gold, silver, sulfur, nickel, platinum metals, chromium, core diamond, and more with ancient water |
| Ice moon | Clean ice, clathrate, brine bands, cryovolcanic dikes | Water, methane, sea salts, ammonia, frost opal |

## 7. Commodities

### 7.1 The list

Grades stay 1 to 15 in game units. The inspector shows an approximate real grade on a log scale: grade g means lo × (hi / lo)^((g − 1) / 14), because real ore grades are roughly lognormal.

| Id | Name | Value class | Grade 1 to 15 means | Systems |
|---|---|---|---|---|
| iron | Iron (Fe) | common | 20 to 65% Fe | skarn, banded iron formation, Ni-Cu-PGE (magnetite layers), laterite (ferricrete), lunar regolith |
| aluminium | Aluminium (bauxite) | common | 25 to 60% Al₂O₃ | laterite |
| potash | Potash (K) | common | 8 to 35% K₂O | evaporite |
| sulfur | Sulfur (S) | common | 5 to 60% S | epithermal |
| water | Water (H₂O) | common | 2 to 100% H₂O | clean ice, metal body (hydrated clasts) |
| salts | Sea salts | common | 10 to 80% salts | brine bands |
| copper | Copper (Cu) | uncommon | 0.1 to 5% Cu | porphyry, skarn |
| molybdenum | Molybdenum (Mo) | uncommon | 0.005 to 0.5% Mo | porphyry |
| nickel | Nickel (Ni) | uncommon | 0.3 to 5% Ni | Ni-Cu-PGE, laterite, melt sheet, metal body |
| chromium | Chromium (Cr) | uncommon | 10 to 50% Cr₂O₃ | Ni-Cu-PGE |
| tin | Tin (Sn) | uncommon | 0.1 to 2% Sn | tin granite, skarn, placer |
| tungsten | Tungsten (W) | uncommon | 0.1 to 2% WO₃ | tin granite, skarn |
| lithium | Lithium (Li) | uncommon | 0.5 to 3% Li₂O | tin granite (pegmatites) |
| uranium | Uranium (U) | uncommon | 0.02 to 1% U₃O₈ | tin granite, redox front |
| ree | Rare earths (REE) | uncommon | 0.5 to 10% REO | KREEP, placer |
| titanium | Titanium (Ti) | uncommon | 2 to 15% TiO₂ | lunar regolith, placer |
| silver | Silver (Ag) | uncommon | 30 to 1,000 g/t | epithermal |
| methane | Methane (CH₄) | uncommon | 1 to 15% CH₄ | clathrate |
| ammonia | Ammonia (NH₃) | uncommon | 1 to 30% NH₃ | cryovolcanic dikes |
| gold | Gold (Au) | rare | 0.3 to 30 g/t | porphyry, orogenic, epithermal, placer |
| pgm | Platinum metals (PGE) | rare | 0.5 to 20 g/t | Ni-Cu-PGE, melt sheet, metal body |
| helium3 | Helium-3 | rare | 1 to 20 ppb | lunar regolith |
| moonglass | Moon glass (exotic) | rare | 5 to 60% glass | melt sheet |
| stormpearl | Storm pearl (exotic) | rare | 1 to 20% concretions | redox front |
| ionsalt | Ion salt (exotic) | uncommon | 0.5 to 10% perchlorate | evaporite |
| voidcrystal | Void crystal (exotic) | rare | 1 to 25% crystals | metal body |
| corediamond | Core diamond (exotic) | rare | 0.05 to 2 carats per tonne | kimberlite |
| frostopal | Frost opal (exotic) | rare | 2 to 40% opal | cryovolcanic dikes |

Values per unit stay as the main design set them: common 4, uncommon 12, rare 60.

### 7.2 The exotics and their geology

Each exotic keeps its old name and gets a real geological home, so finding it follows the same rules as everything else.

| Exotic | What it is | Where and why |
|---|---|---|
| Moon glass | Shock-fused glass | The chilled top of an impact melt sheet, which cooled too fast to crystallise. Glass beads and impact glass are common in real lunar soil |
| Storm pearl | Hematite concretions with a pearly lustre | The oxidised side of an old groundwater redox front in sandstone, as with the "blueberries" Opportunity found on Mars. The same front carries uranium |
| Ion salt | Perchlorate-rich salt crust | Salt within 20 m of the surface on a world whose water is gone, as the Phoenix lander found in Martian soil |
| Void crystal | Gem olivine grown in metal | Pockets in the pallasite zone at the top of an asteroid's metal core, where olivine from the mantle mixed with metal (pallasite meteorites) |
| Core diamond | Large gem diamonds | Kimberlite pipes from the deep mantle. Exotic in crystal size, not in origin |
| Frost opal | Opaline silica | Where warm ammonia-water melt met the rocky base of an ice moon. Cassini found silica grains in Enceladus' plume, a sign of hot water reacting with rock |

### 7.3 Removed resources

Silicon (in nearly every rock, so never ore), carbon (no system makes it on the giant), glacier ice and water ice (now one commodity, water) and the old "methane ice" (now methane, from clathrate) are removed. Nickel and copper keep their ids.

## 8. The ore byte and the commodity palette

- The ore byte becomes **slot × 16 + grade**: the top 4 bits are a commodity slot from 1 to 15 (0 for none), the low 4 bits a grade from 1 to 15.
- Each planet stores its **commodity palette** in the metadata: `commodities`, a list of up to 15 commodity ids. Slot 1 is the first. Its order is the order of the commodity table, so the same commodities always get the same slots.
- The value class (common, uncommon, rare) is a property of the commodity, not the cell.
- `GeologyMeta.oreLayer` is removed; the KREEP and clean-ice systems choose their own layers. `GeologyMeta.deposits` lists every placed deposit.
- Each cell's deposit and zone are not stored. The viewer recomputes them from the metadata, as it already does for temperature.

## 9. Rocks and halos

### 9.1 New materials

| Id | Material | Hardness | Properties | Colour | Pattern | Regolith tint |
|---|---|---|---|---|---|---|
| 34 | Potassic rock | 4 | | salmon pink, 0xc98a78 | gravel | 40% |
| 35 | Bleached rock | 3 | | pale cream, 0xe4dcc4 | gravel | 40% |
| 36 | Green altered rock | 3 | | dull green, 0x6f8a5e | gravel | 40% |
| 37 | Gossan | 2 | porous | rust brown, 0xa5532a | gravel | 45% |
| 38 | Skarn | 4 | | red-brown, 0x7a4a3a | gravel | 40% |
| 39 | Gabbro | 4 | | dark green-grey, 0x3f4a44 | gravel | 18% |
| 40 | Peridotite | 4 | | olive, 0x5d6b3a | gravel | 18% |
| 41 | Dolerite | 4 | | near black, 0x33373d | gravel | 18% |
| 42 | Leucogranite | 4 | | pale pink-white, 0xd9cfc6 | gravel | 18% |
| 43 | Banded iron formation | 4 | | red and grey, 0x8a3b32 | layered | 30% |
| 44 | Potash salt | 1 | soluble, cap | orange-pink, 0xd98a6a | polygons | 18% |
| 45 | Laterite | 2 | porous | brick red, 0xb4552e | gravel | 45% |
| 46 | Impact melt rock | 3 | | dark grey, 0x4a4644 | gravel | 18% |
| 47 | Kimberlite | 2 | | blue-grey, 0x4f6470 | gravel | 25% |
| 48 | Vein quartz | 4 | | milky white, 0xf2f0ea | gravel | 30% |
| 49 | Ammonia ice | 1 | | pale teal, 0xa9d8d0 | ice | 18% |
| 50 | Salt-stained ice | 1 | | red-brown, 0xb08a6a | ice | 40% |
| 51 | Pallasite | 5 | | olive-gold, 0x8c8a4a | gravel | 25% |
| 52 | River gravel | 1 | porous | sandy grey-brown, 0xa39477 | gravel | 18% |

- Material 26, Intrusion rock, is renamed **Granodiorite porphyry**: it is now the arc suite's rock. Mafic plutons are gabbro and peridotite, S-type ones leucogranite.
- Material 24, Altered rock, keeps its name and role: rock baked beside an intrusion, now also the marble front beyond skarn.
- Material 31 is renamed **Methane clathrate**: methane trapped in water ice, the realistic form at depth.
- Alteration materials (34 to 38, 45 and 50) form one group, `ALTERATION`, used by the map's new layer.

### 9.2 Seeing halos

- **Volume:** halos are materials, so the section, depth slice and bedrock map show them in their colours with no extra code.
- **Surface:** where a halo meets the surface, the ground look draws it. Where regolith covers it, the regolith takes the halo's colour more strongly than usual: each material has a **regolith tint**, 18% as today, up to 45% for gossan and laterite. Real alteration shows through thin soil this way; it is how satellites map it.
- **Cropping out:** gossan and laterite are hard crusts, so regolith over them is thinner (30% for gossan, at most 1 m for laterite).
- **Map layer:** a new "Alteration halos" layer shows only alteration materials at the top of the bedrock, so a player can find a porphyry's green and bleached rings from orbit.
- Halos are large enough to find from the surface: a porphyry's propylitic ring is 1.5 to 3 km across, an orogenic vein's halo is 20 to 80 m wide and kilometres long, brine bands on ice are 20 to 60 m wide.

## 10. What the player learns

### 10.1 The inspector

Under the cursor, the inspector adds:

- **System and zone:** "Porphyry copper · phyllic (pyrite) halo".
- **What it means:** one line per system zone, and a direction: "Ore is the inner edge of this zone: about 350 m to the north-east, about 200 m deeper than here." The depth is given relative to the probe, as the ground over the core may stand far higher or lower. Directions come from the deposit's centre, so they are always true.
- **Host rock meaning:** one line per rock type (section 3), for example "Plain granite or gneiss: mostly barren. Ore needs a system: an intrusion, a fault with fluids, or a special layer."
- **Pathfinders:** the elements a real geochemist would look for, per system: "Pathfinders: arsenic, tungsten, antimony, tellurium (orogenic gold)."
- **Kimberlite indicators:** within 2.5 km of a pipe, in regolith: "Pyrope garnet and chrome diopside grains in the soil: a kimberlite pipe within a few kilometres."

### 10.2 Drill log, tables and 3D view

- The drill log names the system for each ore run: "Copper up to grade 12 · porphyry, potassic zone".
- The resources table lists the planet's commodities, with value class, tonnes, the systems that hold them, and the best landing area.
- The planet panel lists the deposit systems found on the planet: a planned system none of whose commodities has tonnes is left out.
- The 3D view colours ore cubes by commodity, and the hover card names the commodity and system.
- `npm run gen` prints the systems and the tonnes of each commodity.

## 11. Pipeline, blob and versions

Generation keeps its order. Geology now does more:

1. Base terrain.
2. Geology: layers, curved segmented faults, intrusions by suite with curved dikes, buried craters, then **deposit planning** and the commodity palette.
3. Anchors. Crystal spires now anchor on exotic ore in bedrock, and carry that exotic.
4. Landforms. Fault cliffs follow each segment's trace.
5. Talus (project 2).
6. Landing areas.
7. Volume. Each column finds its fault segments, dikes and deposits once; each cell runs them.

- `GENERATOR_VERSION` goes from 5 to 6, and to 7 with the final review fixes.
- `FORMAT_VERSION` goes from 3 to 4. The byte layout does not change, but the ore byte and the metadata now mean something different, and a version 3 blob read as version 4 would show nonsense ore. Older blobs are refused with the existing message to generate them again.
- The five development planets are generated again with the same seeds: `moon-1001`, `storm-1002`, `asteroid-1003`, `giant-1004` and `ice-1005`.

## 12. Size and speed

- The budget is 1.5 times project 2's measured generation times, recorded in surface-detail.md section 10. If those are not recorded yet, the ceiling is 1.5 times project 2's own budget: moon 18.9 s, storm 57.8 s, asteroid 18 s, giant 65.3 s, ice 74.3 s.
- Each column computes, once, which fault segments, dikes and deposits can reach it, and their distance terms. A cell then costs a few multiplications per nearby segment, dike and deposit. Noise per cell is used only near dikes and veins.
- Metadata grows by tens of deposit records and about 40 fault segments with their traces: tens of kB.
- Blob size may grow a little: halos add runs to columns. More than 30% growth means we look at it before going further.
- If a planet goes over its budget, we profile before going further.

## 13. Testing

- **Faults:** every segment's throw is between 0.2 γL and γL, where γ is 0.5% to 3% and L the fault's length; segments of a fault overlap by 15 to 30% and step by a fifth to a half of their overlap; displacement is zero on the tip line and largest at the centre; a trace deviates from its chord by at least 0.2% of its length on every segment and 0.5% at the median (never straight); across a relay, the drop changes smoothly; the fault cliff stands on the same trace the volume uses.
- **Dikes:** thickness along a dike varies by at least 1.8 times; dikes that follow faults are within 60 m of them and within 10° of their strike; every dike tapers to nothing at its tips.
- **Suites:** the moon has only mafic plutons; arc and S-type plutons need their rules; mafic plutons have peridotite in their lowest quarter.
- **Systems:** each system appears only where its rules allow, over ten seeds of each type; porphyry ore is inside the potassic and molybdenum shells and the phyllic and propylitic halos surround it; the halo of each system holds at least 10 times its ore cells; skarn only in limestone at an intrusion, with the commodity its suite says; nickel pools only in the lowest 30 m of mafic plutons; orogenic gold only on second-order segments; epithermal gold only within 50 m of the boiling level; potash only in salt layer tops; laterite only on gentle slopes; no ore or halo in talus, sand, built bands, the breccia lens or fluids.
- **Palette:** at most 15 commodities, in table order, on every type over 20 seeds.
- **Ore byte:** packing and unpacking round-trip for every slot and grade.
- **Looks:** every material has a look; alteration materials have a regolith tint of at least 40%.
- **Hints:** a cell in the phyllic halo names the porphyry, its zone, and a direction towards the stock that is within 10° of the true direction.
- **Determinism and speed:** same seed, same bytes, on all five types; generation within budget.
- **Browser check:** screenshots on an artifact page (the plan's last task).

## 14. Research summary

The full notes, with sources and confidence tags, were gathered for this project. The numbers used here:

| Topic | Value used | Source |
|---|---|---|
| System anatomy | Engine, pathway, trap, halo; halo 10 to 100 times the ore | research 0.1; Sillitoe 2010 |
| Porphyry | Stocks about 1 km; ore shell 0.5 to 2 km; footprint to 8 km radius; potassic core, phyllic pyrite halo 0.5 to 1.5 km, propylitic 1.5 to 5 km | Sillitoe 2010 |
| Supergene | Leached cap 50 to 300 m; chalcocite blanket at the old water table | research 1.1 |
| Skarn | Shell 5 to 100 m; Fe with diorite or gabbro, Cu with porphyry, W with reduced granite; garnet then pyroxene then marble | Meinert 1992, 2017 |
| Greisen and pegmatites | Cupola top 50 to 300 m; sheeted veins in the roof; lithium pegmatites outward from the granite | USGS-LCT; Cox & Singer 15c |
| Orogenic gold | Second- and third-order faults within 0 to 5 km of a first-order fault; veins 0.1 to 10 m; shoots at jogs | Groves 1998 |
| Epithermal | Ore over 200 to 500 m vertical; bonanza at the boiling level | Hedenquist; research 1.4 |
| Ni-Cu-PGE | Sulfide sinks to the base; massive then net-textured then disseminated; Cu-PGE footwall veins | USGS-NiCu |
| Banded iron formation | Raw 25 to 35% Fe; enriched over 58% Fe to about 200 m depth | research 1.8 |
| Evaporite | Potash at the top of halite cycles; seams 2 to 5 m | USGS-Potash |
| Laterite | 10 to 60 m profile; Ni from ultramafic parents, bauxite from any Al-bearing rock | USGS-NiLat; Cox & Singer 38b |
| Placers | Pay streak on bedrock, sinuous, in old channels | research 1.12 |
| Roll-front uranium | C-shaped front in sandstone; oxidised up-dip | Cox & Singer 30c |
| Impact ores | Sudbury Ni-Cu-PGE at the melt base in embayments; footwall veins | Grieve & Masaitis 1994 |
| Kimberlite | Carrot pipes, walls 80 to 85°, surface 100 m to 1 km across; most pipes barren | research 1.11 |
| Icy bodies | Europa salts along fractures; Enceladus silica and ammonia; methane as clathrate | research 1.17 |
| Lunar resources | Ilmenite in mare regolith; helium-3 from the solar wind in mature regolith; KREEP rare earths | general lunar literature |
| Faults | Dmax = 0.01 to 0.05 × L on Earth, 0.006 to 0.01 on Mars; tip-line aspect 1.5 to 2.5; relay overlap to separation 2 to 5; strike wander 5 to 20° | Kim & Sanderson 2005; Fossen & Rotevatn 2016 |
| Veins | Pinch and swell 2 to 10 times; shoots 10 to 30% of the vein; sub-voxel veins as grade, not slabs | research 2.1 to 2.6 |

## 15. Decisions made without the user

The user was away and authorised the project to go ahead. These decisions were made without them.

| Decision | Reason |
|---|---|
| Faults become sets of en echelon segments, each a curved surface slipping inside a tip-line ellipse | The research recipe (2.6), and the only way to get relay ramps and tapering cliffs |
| Displacement γ = 0.005 + 0.025 × tectonics of the fault length | Spans Mars-like values on still worlds and Earth-like values on the giant |
| Fault lengths 600 to 6,000 m on a power law with exponent −2 | The research recipe; fits a 4 km window with some faults running off it |
| Segments: round(length / 800) of them, overlapping 15 to 30%, stepping by overlap / (2 to 5) | Measured overlap-to-separation ratios of 2 to 5 |
| Trace bends of two octaves at 3% of their wavelength | Measured amplitude-to-wavelength 0.01 to 0.05, strike wander about 10° |
| Hanging-wall drop fades to zero at twice a segment's half-length | Keeps displacement local and lets each column skip far segments |
| No breaching faults or tip splays | Not needed for relay ramps; can come later |
| One fault cliff per segment that reaches the surface, tapering to its tips | Cliffs then end and overlap like real scarps, and the trace is the volume's own |
| Dikes: groups of 1 to 4 en echelon segments, half following faults, pinch and swell by exp(0.6 × noise) | Dikes fill fractures and pinch and swell (research 2.1) |
| Dikes stay below the 4 m grid where they pinch, showing as beads | Honest: a real 1 m dike is not a 4 m slab |
| Plutons get suites (mafic, arc, S-type, cryo) chosen from the planet's parameters | Ore depends on magma type; the rules follow real tectonic settings |
| The first pluton on an arc-capable world is an arc stock | Gives arc worlds their porphyry reliably |
| Mafic plutons are layered with peridotite in their lowest quarter | Real layered intrusions; hosts chromite and nickel |
| Arc stock depth set by planet age (600 m deep at 1 billion years, 60 m at 4) | The erosion level is the research's biggest source of variety; young worlds then reward deep mining |
| Twenty systems as modules with rules, a plan step and a cell step | Mirrors the landform modules the codebase already uses |
| Systems follow parameters, not type names | New planet types get sensible ore without new code |
| Planned in priority order, applied in geological age order | Signature systems get palette slots; younger events overprint older ones |
| Ore byte becomes 4-bit commodity slot plus 4-bit grade | Fits many commodities in the existing byte; no layout change |
| A per-planet palette of up to 15 commodities, in table order | 15 is what 4 bits allow; table order keeps slots stable |
| A deposit that would push the palette past 15 is not placed | Simple, deterministic cap |
| Value class (common, uncommon, rare) belongs to the commodity | A cell's value now follows what it holds |
| Deposit and zone are recomputed by the viewer, not stored | Keeps three bytes per cell; the viewer already re-evaluates cells |
| FORMAT_VERSION 3 to 4, older blobs refused | Same layout, but the ore byte's meaning changed; misreading would show nonsense |
| Halos are new materials, not flags | The renderer and viewer already colour by material; real strong alteration does replace the rock |
| 19 new materials (river gravel, the placer channel fill, added at the final review); Intrusion rock renamed Granodiorite porphyry; Methane ice renamed Methane clathrate | Host rocks must be visible for the hints to teach anything |
| A per-material regolith tint, 18% to 45%, through a fourth value on the existing under-colour attribute | Halos must show through regolith; one small shader change |
| Gossan and laterite thin the regolith over them | They are hard crusts that crop out in reality |
| A new "Alteration halos" map layer | Lets the player read rings from above, the point of halos |
| Porphyry shells as warped ellipsoids 2.5 times taller than wide, with the radii in section 6.4 | Matches Sillitoe's zoning and keeps halo over 100 times the ore |
| Sub-voxel veins stored as diluted grade in the host cell; vein quartz only where over 4 m thick | Research note 2.6.9: thin veins must not become 4 m slabs |
| Vein shoots as plunging pipes boosted at releasing bends | The research rules for shoots |
| Epithermal boiling level flat at 100 to 250 m below the lowest surface | A flat ore band on a steep vein, the research's most natural-looking rule |
| Orogenic gold on up to 4 second-order segments within 1.5 km of the first-order fault | Groves 1998: second-order structures, close to the crustal fault |
| Banded iron formation replaces the deepest shale or siltstone layer | BIF is an early-ocean sediment, so it sits low in the stack |
| Ion salt is perchlorate in near-surface salt on dry worlds | A real Martian chemistry for the existing exotic name |
| Storm pearl is hematite concretions at a redox front | Real Martian "blueberries"; ties it to the uranium front |
| Void crystal is gem olivine in the pallasite zone | Pallasite meteorites are real core-mantle samples |
| Core diamond is kimberlite diamond, needing age 1.8 and volcanism 0.4 | Real host; the giant then has it on most seeds |
| Frost opal is opaline silica at the rocky base by cryovolcanic dikes | Cassini's silica grains at Enceladus |
| Moon glass is the chilled top of an impact melt sheet | Impact glass is real and common on the Moon |
| The moon gets a buried melt sheet segment from an old basin outside the window | Large impact melts exceed 4 km; showing a margin is honest |
| The moon has no water ice in cold traps | Its sun stands 22° high in the look presets, so nothing is in permanent shadow |
| Helium-3 is lower on fresh crater ejecta, using project 2's crater ages | Fresh ejecta is immature regolith, poor in solar wind gases |
| Silicon, carbon and glacier ice are removed; water ice and glacier ice merge as water | Silicon is in every rock; no system makes carbon on the giant; one water commodity is clearer |
| Grades shown with an approximate real grade on a log scale | Teaches real numbers; ore grades are lognormal |
| Crystal spires anchor on exotic ore in bedrock and carry that exotic | They are a fantasy landform; exotics are the fantasy part of the resources |
| Kimberlite indicator minerals are a hint, not stored ore | Cheap, honest, and teaches the real prospecting method |
| Directions in hints come from the deposit's centre | Always true, cheap to compute |
| Generator version 6 (7 after the final review fixes); development planets regenerated with seeds 1001 to 1005 | Output changes for the same seed; same seeds keep comparisons easy |
| Time budget of 1.5 times project 2's measured generation | The bound the project brief set |
