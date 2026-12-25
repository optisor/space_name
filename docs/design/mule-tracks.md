# The mule moves like a tracked vehicle

Status: written 2026-12-15 from the user's requests: "while he was getting stuck he was jumping around turning or
something, it needs to all be smoothed out" and "I would even like it to behave like a real tracked vehicle, it can't
just turn in a blink of an eye, it needs to spin the track correctly etc". The user approved the storyboard
`docs/storyboards/mule-tracks-mockup.html` and chose **1A, weighty turning** and **2A, moving tread and spinning
wheels** (no dust). Anything the storyboard does not show is a ruling, listed in the hand-over.

It builds on [mule-path.md](mule-path.md) (route planning, climbs) and [gear.md](gear.md) section 5 (the mule).

## 1. Today

- The heading jumps: each step the mule takes the heading of the move it tried (up to 60° or more at once), so it
  snaps round in a frame.
- Its speed is on or off: full speed one step, nothing the next.
- The tracks are plain blocks and the road wheels never turn.
- After a climb is stopped it turns round to drive back to the climb's start, then turns round again to line up.

## 2. Decisions

| Topic | Decision |
|---|---|
| Turning on the spot | When the way it must go is far off its heading (more than about 45°), it stops and pivots on its centre, one track forward and the other back, at a steady rate: **45° a second empty**, falling with the load to **25° a second at the 10 t limit** (a half turn in 4 s empty, about 7 s full) |
| Turning while driving | Within that, it drives on while turning: the outer track runs faster than the inner, so it follows a curve. The turn rate is the same limit; the sharper the turn, the slower it goes (a turn at the full rate is driven at half speed) |
| Pulling away and stopping | Speed changes smoothly: from rest to full speed in **1 s** empty, **2 s** at the limit, and it slows down at the same rate, so it never starts or stops dead. Before a waypoint, the edge of a drop, or a stop near you, it slows in time to stop there |
| Reversing | To go back a short way (up to 3 m) to a point it must stop on exactly, such as a climb's start after a stopped climb, or a waypoint of its route up to 3 m behind it anywhere in its back half (a hole dug ahead, 2026-12-25), it reverses instead of turning round, at half speed. When you are behind it, it turns on the spot to face you and then drives, however near you are (it never reverses to follow you); once it has started turning one way it keeps turning that way |
| Steering round things | The local steering keeps choosing a way round what it can't pass, but it no longer jumps to that heading: the chosen heading is the one it turns toward, at the turn rate, and it moves only along the heading it actually faces |
| Lining up for a climb | Uses the same on-the-spot turn and rate (the old 90° a second for lining up goes) |
| The tracks drawn | Tread links travel round each track as fast as that track runs: forward, backward, or opposite ways when pivoting. Each side's four road wheels turn with its track. When it stops, they stop |
| During a climb | The tracks run as it moves along the climb's path; the flipper arms' small tracks run with them |
| Falling and settling | The tracks don't run while it falls or settles |
| Nothing else changes | Its top speeds (2 m/s empty, 1 m/s full), the climb, route planning, waiting and stuck rules stay as they are |

## 3. What you see

- It comes round on the spot, tracks running opposite ways, instead of snapping.
- It drives curves, not zigzags, and slows into corners.
- It eases away and to a stop.
- It backs up short distances to a climb's start instead of turning round twice; when you are behind it, it turns on the spot to face you.
- The tread runs and the wheels turn at the speed of each side.

## 4. Out of scope

- Dust, sound, track marks on the ground.
- Driving the mule yourself.

## 5. Tests

- The heading never changes by more than the turn rate × the step's time, on the spot or driving; a 180° turn takes 4 s
  empty and about 7 s at the limit.
- Speed never changes by more than the acceleration × the step's time; it reaches top speed after about 1 s empty.
- It stops at a waypoint, a drop's edge and the follow distance without overshooting.
- A climb's start 2 m behind it is reached in reverse, with no turn; one 5 m behind is reached by turning. You 2 m or 5 m
  past its follow distance behind it: it turns on the spot to face you, then drives, never reversing.
- The tracks' speeds: equal and forward driving straight; opposite when pivoting; the outer faster on a curve; zero
  when stopped or falling; the drawn tread offset and wheel angle follow the distance each track has run.
- The existing route, climb, wait and stuck tests still pass (times may grow with the slower turns; adjust only
  timings, never what they check).
- Real-GPU check on every world: pictures of a pivot, a curve, pulling away and a reverse; frames hold 60.
