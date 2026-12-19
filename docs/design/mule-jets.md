# Mule jets

Today a mule that cannot go on just stops. You get "Mule stuck: dig a way, build a ramp, or go back to it", or the HUD
says "Can't reach you: waiting". This design gives the mule jets. With them it hops out of a pit, over a wall, up a
cliff or off a ledge it cannot drive down. It lands on flat ground it can drive on and carries on.

Storyboard: [docs/storyboards/mule-jets-mockup.html](../storyboards/mule-jets-mockup.html), answers in
[docs/storyboards/answers/mule-jets.json](../storyboards/answers/mule-jets.json):

- when it jumps: by itself, and on command (C);
- where to: whichever is easiest, the closest open flat spot it can reach in one jump (C);
- how big: three upgrades, like your jetpacks (C);
- what it costs: nothing, but a wait (A);
- how you get it: an upgrade. A basic mule has none. "The upgrades will come with the commerce module later. For
  now just add this to my mule" (A, with that note).

## 1. When it jumps

- **By itself.** While following, it jumps when either:
  - it counts as stuck (mule path design, 2: no progress on its own route for `muleStuck` = 10 s); or
  - it has waited 10 s (`muleJets.waitAuto`) where it cannot reach you. That is at the end of a route that cannot
    reach you, or at the rim of a drop with you below.

  A closed pit makes the mule *wait*, not get stuck, so without the second rule it would never jump out of one.
  Staying, it never jumps by itself.
- **On command.** Press **J**, or **Jump** on the mule's tab of the equipment screen. This works whether it follows or
  stays, stuck or not. For example, it is a shortcut up a cliff. J works at any distance, like G. The button shows
  only when the mule's tab is open, so only within reach.
- **Shortest jump.** Both ways, it takes the shortest jump to a spot it can't already drive to, in any direction, ties toward you (the player) (section 2).
- It holds still while it looks for a landing spot. The jump starts as soon as one is found, usually within a few
  frames.

## 2. Where it lands

It looks round for the best open, flat spot within one jump, in any direction:

- **Candidates.** The points of a 1 m grid (`grid`) round the mule, from 2 m (`min`) out to the tier's reach
  across. The route planner's ground map (`PathGround.height`, no solidity calls) gives each one a height. A point is
  kept when:
  - its map height is within the tier's reach up or down, with 0.5 m of slack;
  - it is not within 2.5 m (`keep`) of you;
  - the session does not skip it: a spot the mule can already drive to is no jump.

  The kept points are sorted shortest jump first, in any direction, ties toward you (by the distance to you, across
  the ground plus up or down to the map height). At most 80 (`spots`) are tried, so the cap keeps the shortest hops.
- **Landing check**, in that order, for each point. The mule faces the way it jumps:
  - the session does not rule the point out (`noLand`). It rules out the base's pieces and tall decor (the planner's
    walls, `muleCovers`) and every lift's run, within the footprint's half diagonal plus 0.3 m;
  - its footprint rests within the tier's reach up or down;
  - **flat**: the plane fitted through the footprint's ground samples slopes at most 25° (`landSlope`; it drives up
    35°), and set down on that plane, no sample lies more than 0.3 m (`flat`) under it: a hillside is fine, a bump
    or a step is not. There is no hole under any sample. (Before any solidity is read, spots whose map heights slope
    or bend past these, with some to spare, are left out, so walls and slopes do not use up the 80-spot cap);
  - room for the body (the same clearance check as driving). The still world holds the ground, blocks, the base
    and decor, so no building or decor is landed in;
  - no blocker there (an arm, or you).
- **Path check.** The jump's path (section 3) is checked every 0.5 m (`step`). At each point, the corners, edge
  middles and centre of the footprint must be free of rock 0.2 m, 0.65 m and 1.2 m over the path. This is 27
  solidity calls a point.
- **The first spot that passes both is taken.** If none does, it does not jump and nothing is spent. On command it
  says "Mule jets: nowhere better to land within reach". By itself it says the stuck message with "its jets find
  nowhere to land" once. After that it looks again silently every 10 s (`retry`) while it is still stuck or waiting.
- **Budget.** The look uses the step's existing call and time budgets (`muleCallBudget`, `muleMsBudget`). At most 12
  (`perStep`) landing checks run a frame. Work cut short goes on next frame: ground columns are remembered, and the
  path check resumes at the point it stopped. A ground change during the look starts it again.

## 3. The jump

| Tier | Name | Across at most | Landing up to | Landing down to |
|------|---------|------|-------|-------|
| 0 | basic mule | no jumps | | |
| 1 | Jets 1: a hop | 5 m | 3 m higher | 6 m lower |
| 2 | Jets 2: a jump | 10 m | 5.5 m higher | 10 m lower |
| 3 | Jets 3: a big jump | 15 m | 8 m higher | 15 m lower |

- **Path: up, across, down.** It rises straight up to 1 m (`over`) over the higher end, crosses at that height, and
  comes straight down onto the spot. Going up it keeps its heading. Crossing, it turns to face the way it jumps.
  Coming down it faces that way.
  - This shape clears a pit's walls right beside it, where a parabola would clip them.
  - The path is one pure function (`jetPath`), so a smoother shape can replace it later. The checks sample whatever
    it gives.
- **Timing.** 1 s plus 0.08 s per metre of path. It eases in and out along the path. A Jets 1 hop out of a 2 m pit
  onto a rim 5 m away (9 m of path) takes 1.7 s. A full Jets 3 jump (about 25 m of path) takes 3 s.
- **In flight** it does nothing else, like a climb. It is not settled, not steered, not planned, and its tracks stand.
  - It does not nudge or carry you.
  - A big lift does not board it.
  - A belt does not carry it.
  - Its cargo and any bodies in its bed stay on (they are drawn in the model, which moves with it).
- **Down.** At the end it settles onto the ground (as after any move). It forgets its route, plans afresh from there,
  and carries on following (or staying).
- **Cost.** Nothing, then a 60 s cooldown (`cooldown`) from take-off, the same for every tier. The cooldown runs while
  the mule is stepped.

## 4. Getting jets

- The mule has a jet tier, `mule.jets.tier`, 0 to 3. It is a plain field, so the commerce module can set it later.
- **For now every mule you have is fitted with Jets 3** (`MULE_JETS_FITTED`). That covers a new run's mule, an old
  save's mule (its record has no tier) and the mule of a version 1 save being converted.
- A mule made in code (`new Mule`) is basic (0). Tests and anything else that builds a mule get no jets unless they
  ask.
- The debug panel has a **Mule jets** selector (None, Jets 1 to 3) to try every tier. The change is saved.

## 5. Saving

- The mule's record (`v: 1`) gains `jets` (the tier) and `jetWait` (seconds of cooldown left). A record without them
  is an old one: `jets` is `MULE_JETS_FITTED`, `jetWait` is 0. A tier that is not a whole number 0 to 3, or a negative
  wait, is corrupt.
- Saved mid-jump, it is saved where it lands, facing the way it jumped.
- A look under way is not saved.

## 6. When it will not jump

J or the button says why, in this order:

- no jets: "The mule has no jets";
- a look or a jump under way: "The mule is already jumping";
- parked in a big lift: "The mule is in the lift";
- on a climb: "The mule is climbing". A climb being lined up is dropped, and it jumps;
- buried in rock: "The mule is buried";
- you stand on it: "Step off the mule first";
- cooling down: "Mule jets cooling: 42 s";
- its ground is not loaded: "The mule is too far away".

By itself it simply does not start in these cases. A stuck mule whose jets cannot start (none, cooling) says the old
stuck message as before.

## 7. Showing it

- **Flames.** Two jet flames under the body, front and back, grow over 0.15 s at take-off and burn until it is down.
  - They are built with the model in the same unlit material type as the sensor's eye, and scaled to nothing when
    not in use rather than hidden. So no shader compiles at the first jump.
- **HUD.** "Mule jumping · 2.7 t · 12 m" while in the air.
- **Messages:**
  - "Mule jets: looking for a place to land" when J or the button starts a look;
  - "Mule jumps" at a commanded take-off;
  - "Mule stuck: it jumps free" at one it made by itself;
  - "Mule jets: nowhere better to land within reach" when a commanded look finds nothing;
  - "Mule stuck, and its jets find nowhere to land: dig a way, build a ramp, or go back to it" the first time a look
    it made by itself finds nothing.
- **The mule's tab** of the equipment screen has a full-width button under its load, with a flame picture:
  - "Jump · Jets 3";
  - "Jets 3 cooling · 42 s" (greyed);
  - "Jumping…" (greyed);
  - "No jets: a basic mule" (greyed).
- **Key.** J (`muleJump`). It also works in build mode, as G does.

## 8. Not in this design

- Buying or fitting jets (the commerce module).
- Fuel or power for jumps.
- Jumping with you aboard it.
- Steering a jump by hand.
- Moving shapes (arms, belts' carried loads, you) are not checked along the path, only at the landing.
