# Day and night, part 3: space weather, geysers and burying: implementation plan

**Spec:** [docs/design/day-night-weather.md](../design/day-night-weather.md), section 9 and `dose` from section 10.
Parts 1 and 2 are done ([sky](2026-12-22-day-night-sky.md), [weather](2026-12-22-weather.md)); their rules hold here too.

## Tasks

1. **Timing** (`src/weather/space.ts`, pure): when solar storms and meteor showers come, when each geyser erupts, and
   what the forecast says of them. From the seed and the clock: each stretch of time holds at most one, or none.
2. **Radiation** (`src/game/dose.ts`): the dose of each crew member: it builds in the open in a storm, fades slowly out
   of it; warnings, then the slow death. Saved as an optional `dose`, one per crew member; a bad one loads as none.
3. **Meteors** (`session.ts`, `src/render/meteorView.ts`): streaks, and rare impacts through the existing blast, never
   within 60 m of you, the lander, the mule, a body or a base piece.
4. **Geysers** (`src/render/geyserView.ts`, `session.ts`): plumes over the ice moon's vents, frost on the ground round
   them, and loose water-ice pieces, a few at a time.
5. **Burying** (`groundItems.ts`, its view): items in the open sink and get a coat through a dust storm; picked up as
   before.
6. **HUD, forecast, sun**: the dose meter, storms and showers on the chip and the page, a little more solar power.
7. **Checks**: as part 2's.
