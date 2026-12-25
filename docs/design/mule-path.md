# The mule finds its way to you

Status: written 2026-12-15 from the user's request: "now we need to fix the mule, it needs to be able to find the path
to me, it gets stuck a lot, holes, slopes etc". The user approved two storyboards, `docs/storyboards/mule-pathfinding-mockup.html`
and `docs/storyboards/mule-climb-mockup.html`, and answered their questions:

- With no way at all, the mule **waits at the nearest spot and says so**. It never appears next to you (answer 1A).
- It **climbs one block (1 m)**, with a mechanism that works for a tracked vehicle, not a jump: **front flipper
  arms** (option A of the climb storyboard).

Anything the storyboards do not show is a ruling, listed in the hand-over.

It builds on [gear.md](gear.md) section 5, the mule as it is: a 2 m × 1.4 m tracked carrier that follows 4 m behind
you, climbs 0.5 m and 45° (35° when this was written), and steers round what it cannot pass.

## 1. Why it gets stuck today

The mule has no route. Each step it drives straight at you; when that is blocked it tries a fixed set of headings
(20°, 40°, 60° and 90° either side, then 135° and 180° to back off). It only ever looks one step ahead. So:

- **A hole between you**: it pushes at the rim.
- **A pocket** (walls on three sides): every heading it tries still meets a wall.
- **A hill too steep head on**: it stops, though a gentler way is a few metres to the side.
- **A dug block**: a 1 m edge is a wall to it, since it climbs 0.5 m.

## 2. Decisions

| Topic | Decision |
|---|---|
| Route | The mule plans a route to you over the ground around it and drives along it, waypoint by waypoint. The local steering it has stays, for the metre-scale detail between waypoints |
| Straight legs | The cells' route bends between 0° and 45° every cell or two wherever its way is not along an axis or a diagonal, and the tracks stop and turn on the spot at a bend of 45° or more, so a route left like that is driven a metre at a time (2026-12-25: 19 s past a dug pit, 9 s of it turning on the spot). So the walking legs are **string-pulled**: a bend is left out while the straight line from the last waypoint kept to the next bend runs over cells the plan judged drivable, the whole strip half a cell either side of it (so its centre keeps as far off a rim as the cells' straight legs, and the footprint has the room the cells' route gave it). Drivable cells keep the step and slope rules, so the line does too. Where the cells' route kept a cell off an edge (the edge cost), the line's middle does too. A climb's start and end are always waypoints and no line runs past either. The pull reads no heights (a cell the plan never judged is not clear) and adds under 0.1 ms to a plan |
| The map | A grid of ground cells (0.5 m) out to 40 m around it. A cell's height is the ground's top there; a cell is drivable for the mule's footprint when the ground under the whole footprint is within its slope limit (45°; it was 35° until real hillsides showed it stopping on 31° slopes) and the body has room |
| Moving between cells | A neighbour is reachable when the rise between them is within the slope limit, or within one block (up to 1.05 m) as a **climb** (section 3). A drop of more than one block is never taken. Diagonal moves are allowed where both side cells are drivable |
| Cost | Distance, with uphill and climbs costing more (a climb counts as 4 m), so it prefers the gentle way when that is not much longer |
| Goal | Any drivable cell within the follow distance (4 m) of you, with no step of more than one block on the straight way from it to you. You may stand where it cannot; it only needs to come near. A cell across a deep trench or down a pit from you is a goal only when no cell in sight of you costs up to 20 m more (2026-12-25): with you walking on past a trench it went to the trench's near rim, 4 m from you, and only later round (16.9 s in the browser); it now plans round to your side at once (8.2 to 8.8 s). With you down a pit it still comes to the rim (refusing those goals outright made it wander off in the browser: the pit 6.7 s, the field of 2-deep holes 17 s) |
| Replanning | Again when you have moved 2 m from the goal it planned for, when the ground changed near the route (blocks dug or placed, a machine set down), when it is blocked on the route for 2 s, and at least every 5 s while it follows. Blocked for 2 s where the ground ahead was too steep for its tracks (the map read it gentler), the next plans leave out 1.5 m of ground just ahead that way until the ground there changes, so it goes another way |
| No way at all | It plans to the drivable cell nearest you that it can reach, drives there and waits. The HUD's mule line reads "Can't reach you: waiting" and the bearing marker at the top of the screen shows where it is. It plans again as above, so it comes on as soon as you open a way. It never jumps to you |
| Leaving a rim | A plan from where the footprint cannot stand by the cells' rule (it drove up to a rim to wait, its centre in the band beside the drop the rule leaves out, every cell round it too) may go straight to any drivable cell up to 1 m off along each axis, over ground level with it all the way. Without that a mule left at a rim had no route at all and waited there for good, even with you back up beside the pit (seen 2026-12-25) |
| On a rim over you | It keeps the follow distance across, as before. Resting there more than 4.5 m from you in 3D with a step it cannot drive on the straight way to you (you down a pit, or up a ledge), the HUD reads "Can't reach you: waiting", even where its route reaches a rim cell within 4 m of you in 3D. On a hillside it can drive it still says "following". As anywhere it waits, with jets fitted it jumps to you after 10 s. Blocked farther off than its follow distance it is not waiting there: that counts toward "stuck" as before. The pull looks at 6000 cells a plan at most (about 0.1 ms). Before, it said "Mule following · 5 m" up on the rim with you 3 m down (2026-12-25) |
| Stuck | "Mule stuck" is only for a mule that cannot follow its own route: no progress along it for 10 s, after replanning |
| Budget | Planning has its own time each step (`mulePathMs`, 0.5 ms), on top of the driving's `muleMsBudget`, and makes no solidity calls: it reads only the planner's own ground heights. A plan that does not finish in its time carries over; meanwhile the mule keeps driving the old route, or holds still if it has none. A plan of a 40 m route finishes within a second |
| Staying | Unchanged: G makes it stay, and it plans nothing while staying |

## 3. Climbing one block: front flipper arms

The mule gets two short track arms at the front, one beside each main track, pivoting on the front axle. They are
0.85 m long and fold forward along the tracks while driving.

**Up a step** (a rise of more than its 0.5 m step and at most 1.05 m, with drivable ground at least a footprint long on
top and room above for the body as it tips):

1. It lines up square to the edge and drives to it.
2. The arms swing up and rest on the top of the step.
3. The arms press down and the nose lifts; the main tracks walk up the edge, the body tipping up to about 30°.
4. The rear comes over the edge, the body levels, and the arms fold forward again.

**Down a step** is the climb run backward: it drives to the rim, lowers the arms onto the ground below, tips forward
down onto them and rolls down, the arms taking the nose.

- A climb takes **3 s** up and **2.5 s** down, during which the mule does nothing else and cannot be pushed off course.
- The load rides with it; blocks and bodies in the bed stay put (they are strapped in), drawn tilting with the bed.
- The motion is a smooth animation of the drawn mule (arms, pitch and height) along a path fixed when the climb
  starts. If the ground under the climb changes mid-climb (someone digs the edge), the climb stops where it is and the
  mule settles onto the ground under gravity as it would after any change, its pitch and arms easing back to rest
  over 0.4 s (`muleClimbEase`), never snapping.
- The ground under the climb is its corridor: its way from start to end, half the mule's width plus 0.3 m
  (`muleClimbMargin`) either side, and half its length past each end for the footing it leaves and lands on. A change
  outside it (a block dug 2 m beside the mule) neither stops a climb nor restarts lining up or looking at one; it only
  has the mule plan again once the climb is over. A plan that finishes while it lines up and gives the same climb
  keeps the line-up. A refused climb comes back into plans only for a change of its own corridor, or within
  1.52 m of its start, where the footprint sweeps turning on the spot to line up (a blocked turn refuses it too).
- It climbs only where a climb is in its route; it never climbs by accident while steering.

### Stair runs (2026-12-25)

The user answered the dug-ground storyboard (`docs/storyboards/mule-dug-mockup.html`): **it climbs step by step**
(answer 1A), one block at a time, down and up, "as long as each step is about as long as the mule (2 m)", and wrote
"The mule needs to be way more maneuverable, it needs to be able to follow the player almost anywhere". So:

| Topic | Decision |
|---|---|
| Footing on a step | A climb's landing needs only room for the footprint on it: the ground under the middle of the mule's 2 m length where it stops level with the step across its whole width, and its front and back ends no higher than its 0.5 m step over it (they may hang over a lower step). It no longer needs 2.5 m of flat ground past the edge. The end must still be a cell it can stand and turn on by the cells' rule (on a 2 m step the middle cells are): without that, in the real game, it climbed down onto a rough mined floor and found no way back up (2026-12-25). Climbing up onto a 2 m step it lands 0.75 m past the edge, not 1.25 m, so its front stops short of the next step up |
| Chained climbs | A climb straight on from the end of one along the same way (down after down, up after up) needs no room to turn before it: the mule is already square. So a staircase of 2 m or 3 m steps is climbed one step after the next, down or up, without stopping to line up between. While a climb runs, the next one's start is where the last one ends; the arms rest on each step in turn |
| Fresh climbs | A climb from driving still needs the turn room before the edge (1.5 m level), and now nothing higher than a step anywhere its body sweeps turning on the spot at the start (1.5 m round): the tracks refuse that turn, so the plan must not offer it. A climb needs no turn room where the mule comes to it square already: at rest facing within 45° of the axis (just off a climb, or stopped on a step: lining up is then a turn the tracks check as they make it, and a refused turn refuses the climb), or driven straight along the axis for 1.5 m (the end of a narrow way, a 3-wide stair) |
| Mid-step footing | Resting on a step, the body may overhang a lower step front or back (the middle of the footprint must stand on ground). Walls above the body still refuse it |
| Turning staircase | A staircase that turns a corner climbs to the corner landing, turns there on the spot, and climbs on. The landing must be big enough to turn on: 4 × 4 blocks. On 3 × 3 the 2 × 1.4 m body turning on the spot meets the walls (it needs 1.3 m all round), so it waits there, and with jets fitted jumps after 10 s |
| 1 m steps | Steps shorter than the mule (1 m treads, a 45° staircase) are not climbed: the footprint has nowhere to stand between climbs. It waits with the HUD line, and with jets fitted jumps to you after 10 s. The jets stay the last resort everywhere |
| A hole dug ahead | It backs up (answer 2A): a waypoint of its route up to 3 m behind it, anywhere in its back half, is reached in reverse, turning as it goes, instead of turning round twice; a new route's first waypoint sharply off its way while it still drives on, it first brakes straight to a stop. A turn on the spot already under way is finished first, so plans made one after another while you dig never swap it between the two. You are never reached in reverse ([mule-tracks.md](mule-tracks.md)). It backs to a waypoint only where the route turns there by more than 60° (or a climb starts there), or within 1.5 m: one the route runs on past the same way it drives to forward, turning once, so it never backs from waypoint to waypoint round a trench's end. Backing straight up when blocked with no room behind, it pulls forward instead where there is room ahead |
| Narrow places | Where it stands square along an axis at rest and has no room to turn on the spot (a 3-wide stair, a step between two others), the plan goes on from there only straight along the axis, ahead or back, and climbs only straight on; the cell it stands on may be come back to by a climb, facing the other way. So from a stair step with you back up at the top it goes on down to the pit, turns there, and climbs back up after you (before, it turned toward you on the step, stuck askew, and never followed: 2026-12-25 in the browser). At the end of such a route it does not turn to face you |
| Planner and tracks agree | A climb the plan offers is one the tracks will make: the turn disc and the landing's width above use the footprint's own reach. A straight leg already keeps the body off walls and covers (its middle strip keeps off cells beside an edge, so a wall stays 1 m off it; checked past a cover at a trench's end). Tried 2026-12-25: a check of the body's corners along each leg changed no route in the tests, so it was left out |

## 4. What you see

- The mule drives the route, turning at waypoints. No path is drawn on the ground.
- A climb shows the arms, the tip and the level-out as in the storyboard.
- The mule drives long straight legs past dug ground, turning as it drives; it stops to turn on the spot only at a sharp
  corner of its route.
- The HUD mule line: "Following · 6 m" as now; "Can't reach you: waiting" (yellow, not red) while it waits at the nearest
  spot, a rim above you included; "Stuck" (red) as now, now rare.

## 5. Out of scope

- Spanning single 1 m holes in the plan (a cell beside a hole no wider than a block counted drivable, as the steering
  lets the footprint hang over one). Tried with the straight legs, 2026-12-25: over ten fields of holes it came 0.3 s
  sooner on average but slower at worst, and on the measured field it was 4 s slower, threading half-cell jogs between
  holes. Left out.
- Drawing the route.
- Commanding it to a point ("go there").
- Climbing a drop of more than one block in one go, ramps, legs. (Climbing more than one block in a row, a step at a
  time, is in scope since 2026-12-25: section 3, stair runs.)
- Pathing for anything but the mule.

## 6. Tests

- Plans: a straight route on flat ground; round a hole; out of a pocket the way it came; the gentler way up a hill
  (longer but under 45°) instead of a steeper straight line; across a one-block step as a climb; never down a 2 m drop;
  to the nearest reachable cell when you stand where it cannot reach, and then waits.
- A plan larger than one step's budget carries over and gives the same route as one done in a single step.
- Straight legs: a way off the axes and diagonals on flat ground is one leg; round a pit a few legs, half a metre off its
  rim; a climb's start, its end and its squareness stay. Driven, past a 4 × 4 pit, a 1 × 14 trench and fields of holes,
  it is there within 6.5 to 9 s (5.6 s on the flat), turning on the spot under 0.5 s.
- You down a pit, it resting on the rim over 4.5 m off with a step between: waiting, with the HUD line; down a hillside
  it can drive: following. Left at a rim, it drives off it and follows when you come out.
- Replanning: after you move 2 m; after the ground changes on the route.
- Stair runs, driven: steps 2 m and 3 m long, four steps down and four up (within 14 to 17.5 s), and a staircase
  turning a corner on a 4 × 4 landing (21.5 s down, 30 s up), turning on the spot under its limit; 1 m steps: it waits,
  never stuck. A hole dug 3.5 m ahead while it drives: it backs up and goes round (13.5 s, under 2.5 s turning on the
  spot); with a second hole dug just behind it too, it still goes round (15 s). You walking down a 3-wide stair into a
  small pit and back up past the top, at 2.2 to 2.8 m/s: it follows down, goes on to the pit to turn, and climbs back
  up (within 15 s of your stopping; the corner stair 21 s); planned from a step it cannot turn on, the route goes
  down, turns, and climbs back up past it. You walking on past a trench: round to your side within 7.5 s (12 s with a
  cover past its end). Round a trench past a cover, across and along a 2-wide trench; at a rough mined floor it waits on the rim near
  you. Stopped mid-climb, square to the edge, it climbs on from where it stands. A straight leg past a cover at a
  trench's end keeps the whole body off it.
- Climb: up and down a 1 m step end on top / at the bottom, level, with the cargo kept; refused where there is no room
  above or no footing on top; stopped by a change of the ground mid-climb.
- The real-GPU check: on every world, a mule follows across a dug hole, out of a pocket, up a step and down it, and
  waits with the HUD line when you stand in a deep pit, at 60 fps.
