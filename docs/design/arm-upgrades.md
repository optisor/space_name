# Arm upgrades

Bought at the station, for one type of machine at a time; every machine of that type, on every world, has it at once.
Settled on the storyboard `docs/storyboards/arm-upgrades-mockup.html` (answers: at the station, three steps of speed, a new arm).

- **Types**: builder, storage unit, water extractor, enricher, the capsule's cargo box, the yard's tower arm, the yard's rail crane.
- **Straight to the next** (one step). A machine's arm looks for its next thing the moment it lets go, instead of folding
  over its post first. With nothing there it waits where it is for `T.base.arm.linger`, then folds. A reach for something
  close by takes less time, down to `nearReach` of the full one. It sets out for a belt's start while what lies there is
  still rolling away. The water extractor and the enricher take what lies on the ground, which they already did without
  folding between: for them it is only the shorter reach.
  A yard's arm plans its next job from where it stands, puts away what is on the tray without waiting for a full layer,
  and fetches the next load while the last one still leaves by the belt, holding it over the tray until that is clear.
- **Faster** (three steps): 1.5, 2 and 3 times. All of an arm's moves, grips included; the belts and the waits stay as
  they are, so a belt's own speed is the limit in the end. The checks that stop an arm for you and the mule look as far
  ahead as it now moves.
- **The new arm**: with both, at any speed, a type's arms are white with a blue light along them.
- **Where**: a shelf along the bay's left wall, behind the mule: each type with its arm, its two upgrades under it.
- **Prices**: `ARM_PRICES` in `src/data/prices.ts`. **Saved** in the journey as `arms`; one without it has none.
