# Solid things, belts that carry, and the lift screen at the top stop

Today you, the mule and the shoulder camera pass straight through the lander, the mule, the machine arms and the lift's
power tower. These become solid in their real shape. A conveyor belt moves whatever stands on it, you and the mule
included. Each lift's status screen moves to its top stop, beside the call button, where you get out.

Storyboard: [docs/storyboards/solid-things-mockup.html](../storyboards/solid-things-mockup.html), answers in
[docs/storyboards/answers/solid-things.json](../storyboards/answers/solid-things.json):

- how solid: their real shape (A);
- an arm swings into you: it pushes you aside (B);
- the mule drives into you: it nudges you aside (B);
- what rides a belt: everything (A);
- the lift screen: always at the top stop (B).

## What becomes solid

Each piece is solid in its real shape. You can walk between the lander's legs, duck under an arm's beam, stand on top of
a piece and jump onto it. Each one stops you, the mule and the shoulder camera, as the ground does.

| Piece | Solid parts | Open |
|---|---|---|
| Lander | The body (nozzle, descent stage, cabin and cone, as round sections), the four legs with their braces, and the four foot pads | The space between the legs; under the descent stage (1.2 m up), where you can reach but not stand |
| Mule | Its tracks and chassis up to the bed floor (0.65 m), and the bed's four walls up to 0.94 m | The inside of the bed, where you can stand |
| Arms (the builder's, the port's, and each extractor's and storage unit's) | The post (already solid), the upper arm, the forearm and the claw, wherever the arm has them now | Under and beside the beams |
| Lift tower | Its four legs, its two rings of beams and the braced sides between them, and the head frame on top | The cage's open sides: below the lower ring (2.5 m) there are only the legs |

- **Not solid.** These stay as they are:
  - lights' brackets, wall lamps, wires and build ghosts;
  - dead crew bodies;
  - dropped things, to walking;
  - the mule's sensor head and its flipper arms;
  - a drop held in an arm's claw;
  - the status screens.
- **Thin parts.** A part thinner than 0.2 m (a lander leg, an arm beam) is solid 0.2 m thick, so the body's sample points
  can't slip past it. A tower leg grows outward only, past the footprint, so the inside of the cage is the same as today.

## Arms and the mule push you

- **An arm swinging into you** pushes you aside and keeps working. The push is sideways, away from the beam that meets
  you.
- **The mule driving into you** nudges you out of its way and keeps driving. You are pushed out by the shortest way.
  Pushed from its nose, you also slide off sideways at `gear.muleNudge` (1 m/s), so it does not push you along in
  front of it.
- **No crushing.** When a push would put you in rock or another solid thing, the arm or the mule stops where it is and
  waits until you are clear, then carries on.
- **Arms and the mule.** An arm that would swing into the mule waits for it to pass. The mule drives round a still
  arm, as it does round any wall.

## Riding

- **Belts.** A belt carries whatever stands on it, at belt speed (1 m/s) along its way:
  - **You.** Your walk is added to the belt's. At the belt's end you are carried off it and step down, or fall.
  - **The mule.** It is carried while the middle of its footprint is on a belt.
  - **Blocks and ore you drop.** One that lands on a belt boards it and rides it like any other rider, to an arm at the
    end. It waits at the end as riders do today.
  - **Tools, packs and charges you drop.** They slide along the belt and drop off its end.
  - **Flat and ramp metres** carry. An upright metre carries nothing but its riders.
- **The mule's bed.** Standing in the mule's bed or on its walls, you move with it (not turned with it).

## The lift screen

- **At the top (user, in game).** The screen goes on the tower at the highest floor you can stand on directly beside
  it, from the top stop up to where the tower still stands above that floor: at eye height, lowered so it stays under
  the tower's top (never under 0.5 m over the floor), facing that floor. A lift whose top stop is down a pit has it up
  at the ground beside the tower. When the top stop is the highest such floor, the placement below applies.
- **Where (top stop).** Every lift's screen, small or big, is at eye height (1.55 m) beside the call button at its top stop.
- **How it sits.** It stands at the button's corner, on the side of the opening you step out into. It faces across the
  opening and sticks out 0.5 m from the shaft. It is in the plane of that opening's side wall, so it never crosses the
  way out.
- **Moving with the button.** The top stop's opening is found as the call buttons are, so the screen goes wherever
  that button goes, down a pit too.
- **No opening known yet.** While the top stop's opening is not known (its ground is not loaded), the screen stays
  where it is today, above the tower's ring of beams.

## Saves

- Nothing new is saved.
- A dropped block or ore lump that boards a belt becomes an ordinary rider, which belts already save.
- Tools on a belt are saved as ground items, where they lie.
- Old saves load as they are. If the mule or you were saved inside a piece that is now solid, you are lifted out
  (unstick), as when a block is placed on you.

## Rulings

Each ruling says what it costs if it is wrong.

- **No crushing.** An arm or the mule that would push you into rock or another solid thing stops and waits until you
  are clear. *If wrong:* an arm can be held up forever by someone standing in a corner by its machine; the fix would be
  to let it push you up instead.
- **An arm meeting the mule waits for it.** Arms never push the mule. *If wrong:* a busy arm can stand still while the
  mule waits beside it.
- **Lights' brackets, wall lamps, wires and ghosts stay non-solid; dead crew bodies and dropped items stay non-solid to
  walking.** *If wrong:* you still walk through those.
- **An upright belt metre does not carry you or the mule; ramps and flat metres do.** *If wrong:* you can't ride up a
  column; you would use the lift.
- **A dropped item that lands on a taken belt metre rests on the belt top and boards once the metre is free.** *If
  wrong:* a pile on a busy belt boards one at a time, a metre apart.
- **Nothing in the save format changes.** *If wrong:* a mule or player saved where a piece now stands is lifted out of
  it on load.
- **The solidity query is hot.** New shapes allocate nothing per call and keep the bounding-box early-out. Moving shapes
  (arm segments, the mule) are updated in place each frame, like the lift cage. *If wrong:* frame time goes up while you
  stand by the base.
- **The mule does not see the arms or itself through its ground checks.** *(added)* Its ground checks remember what
  they saw until the ground changes, so moving shapes would go stale in them. It checks its body against the arms
  separately, each time it moves. *If wrong:* the corner of a beam can graze the mule's corner (its body is checked at
  5 points along each arm part).
- **The mule's shape is not tilted.** *(added)* Its box stands upright under its heading, from its height. *If
  wrong:* on a 30° slope its uphill end is a few centimetres short of the drawn tracks.
- **The lander's octagons are round.** *(added)* Each section is a circle through the middle of its flat sides. *If
  wrong:* you can push about 0.1 m into its corners.
- **Thin parts are solid 0.2 m thick.** *(added)* *If wrong:* you stop a few centimetres short of a lander leg or a
  beam.
- **A tower leg grows outward only.** *(added)* It grows 0.1 m past the footprint, not into the cage. *If wrong:* the
  corners of the cells beside a shaft lose 0.1 m; the way out between the legs is as wide as today.
- **The lander and the towers do not count as covering ground.** *(added)* For the mule's route planner and for
  setting things down, the lander's whole footprint counts as a wall. The towers do not, so the mule can still drive
  into a big lift. *If wrong:* the planner may plan through a tower leg, and the mule's steering then goes round it.
- **Pushes test only the world and the still pieces.** *(added)* A push is checked against the rock and the still
  pieces, not against other arms or the mule. *If wrong:* you can be pushed into a second arm, which pushes you back
  the next frame.
- **A push is never more than 0.3 m in a frame.** *(added)* A push that would need more, or that has no sideways way
  out (an arm straight over or under you), makes the arm wait. *If wrong:* an arm coming down on your head waits
  instead of shoving.
- **When the mule moves, you are nudged after it.** *(added)* If no way out is left (it climbed onto you), you are
  lifted out on top of it. *If wrong:* a climbing mule puts you on its bed instead of stopping.
- **The mule carries you while you stand on it, but does not turn you.** *(added)* *If wrong:* you slide off the bed on
  a sharp turn.
- **Things you drop don't rest on the mule or the arms.** *(added)* They fall through moving things, onto the ground
  or a still piece. *If wrong:* a tool dropped over the mule's bed lands under it.
- **Tools on a belt slide; they are not riders.** *(added)* They don't queue a metre apart, don't wait for an arm, and
  fall off the end. *If wrong:* a tool can overlap a riding block on the belt.
- **A drop lying on a belt boards before any arm can claim it.** *(added)* *If wrong:* a storage arm by a belt no
  longer picks blocks up off that belt's middle; it takes them off the end.
- **The mule rides a belt by the metre under its middle.** *(added)* *If wrong:* a mule half on a belt is carried
  as a whole, or not at all.
- **The lift screen stands on the opening's side, not across it.** *(added)* An eye-height plate on the shaft's face
  would cross the way out of a 1 m lift. *If wrong:* you turn 90° from the button to read it; from inside the cage you
  see it edge on.
- **With no known top-stop opening, the screen stays above the ring.** *(added)* *If wrong:* a lift whose top stop has
  no floor beside it keeps today's screen.

- **The screen goes to the highest floor beside the tower.** *(added after the user's "the lift control needs to be
  at the top")* *If wrong:* a screen above a stop you can't reach from the cage.
- **A pit wider than the tower keeps the screen at the top stop.** *(added)* Only the cells directly beside the tower
  are looked at, since the screen hangs on the tower. *If wrong:* the screen is down in the pit again.
- **A mule parked in a lift is not solid, and doesn't nudge you, while parked and on the frame it steps off.** *(added)*
  *If wrong:* you can stand inside a parked mule.
- **A rider spilled by taking its metre back boards the belt again, untagged.** *(added)* *If wrong:* the hold gets one
  block more than ordered.
