# Base logistics: the hold from outside, machine arms, storage units, belts and ordering

Status: written 2026-12-15 from the user's request: "I need to be able to interact with the ship's cargo hold + we
have the crafting machine, I am thinking that we need it to have an arm that within a specific distance from it can
pick things up and use them to manufacture (it will select what it needs and will pick it up and insert it into the
tray), so will be with all machines. And we will feed the machines from silos using conveyor belts with storage units
that we can build, put things inside, and the arm of the storage unit will both pick things up from around it and take
things out and put them on a conveyor belt that will drive it to the manufacturing machine that needs it or to the
spaceship, with a computer interface in the capsule from which I will be able to order which items go to the ship hold
if I need them." The user approved the storyboard `docs/storyboards/base-logistics-mockup.html` and chose:

- **Arms reach 5 m.**
- **Belts, storage units and arms come in the lander's kit for now**, bought later, like the machines; more advanced
  manufacturing facilities come later still.
- **Built in stages, in this order**, each usable on its own.

It builds on [base-blocks.md](base-blocks.md) (the builder unit, machines, the kit), [hold.md](hold.md) (the Hold tab,
moving stacks) and [mule-path.md](mule-path.md).

## The stages

| Stage | What it adds | Spec |
|---|---|---|
| 1 | A loading port on the lander: E at it opens the Hold screen outside, to move blocks and ore between the hold, your backpack, the mule and the ground | Section 1 below |
| 2 | Machine arms: the builder unit (and every machine after it) has an arm that takes what its next job needs from within 5 m and puts it in its tray; finished things stay in the tray as now | Its own spec, later |
| 3 | Storage units you build from the kit: they hold blocks and ore; their arm gathers drops within 5 m and hands the builder what it needs, arm to arm; E opens them | Section 3 below |
| 4 | Conveyor belts laid metre by metre with a direction; arms put onto a belt's start and take from its end; belts can end at a machine, a storage unit or the loading port | Its own spec, later |
| 5 | A capsule screen listing every storage unit's contents; you order amounts to the hold, and the storage arms send them by belt to the loading port | Its own spec, later |

## 1. Stage 1: the loading port

### Decisions

| Topic | Decision |
|---|---|
| What | A loading port: a chute with a door on a short post, standing on the ground beside the lander, part of the lander (it comes down with it on every planet, nothing to build) |
| Where | Beside the lander on its right side (+x), clear of the door, the ladder, the spawn point and the builder unit's spot: its middle 2.8 m from the lander's middle along +x |
| Opening it | Looking at the port within 2.5 m, E opens the equipment screen on the **Hold** tab. Looking elsewhere, E boards the lander or works the builder unit as now |
| What it shows | The Hold tab exactly as aboard (pictures, counts, masses, the fill bar out of 40 t), beside your Backpack tab and, when the mule is within its reach of you, the Mule tab. The Locker and your worn kit stay aboard-only, as now |
| Moving things | As aboard: drag a stack between Hold, Backpack and Mule; the how-many picker for stacks; the same refusals ("Too heavy for the backpack…", "Hold full…"). Only blocks and ore go in the hold, as now |
| Setting down | The Set down strip works as outside: things land at your feet, kept clear of the machines and the lander's feet as now |
| Closing | Tab, Esc or E closes it; walking more than 4 m from the port closes it |
| Drawn | A small lander-coloured box with a dark door and a short pipe up to the lander's body, built with the lander at load from its existing materials (no new materials during play) |

### Out of scope for stage 1

- An arm on the port (it comes with stage 2's arms) and belts ending at it (stage 4).
- The Locker from outside.

### Tests

- E at the port opens the Hold tab outside; E looking elsewhere still boards; E at the builder still opens the builder.
- Hold ↔ backpack and hold ↔ mule moves outside work and refuse as aboard; the Locker isn't shown.
- Walking away closes it.
- Real-GPU check on every world: the port beside the lander, E opens the Hold, a stack moved into the mule and back; 60 fps.

## 2. Stage 2: machine arms

The user asked to carry on through implementation without stopping for questions; the storyboard
`docs/storyboards/machine-arms-mockup.html` records these decisions, each a ruling on the user's behalf.

### Decisions

| Topic | Decision |
|---|---|
| Which machines | The builder unit and the water extractor get an arm (the solar array and the oxygen generator take nothing in). The loading port's arm waits for stage 4, so things set down by the port are not loaded straight back |
| The arm | A jointed arm on a short post beside the machine: base, upper arm, forearm and a claw, built with the machine at load from its existing materials (nothing new compiles in play) |
| Reach | 5 m from the arm's post, along the ground |
| What it takes | Block and ore drops lying on the ground within reach that the machine needs now: the builder, materials its queued jobs need (next job first) and no more than they need; the extractor, ice-bearing blocks and ore (what the hold feed already accepts) while its hopper has room. Item drops (tools, packs, charges) are never taken |
| Order | The arm's drops come first; the machine's present supplies (the builder: your backpack beside it, the mule within its reach, the hold within 30 m; the extractor: the hold) stay as they are until belts replace them in stage 4 |
| Motion | One drop at a time, the nearest needed one: it reaches out, grips, lifts, swings round and lowers it into the hopper, about 2.5 s a drop (1 s reach, 0.3 s grip, 1.2 s swing and lower). The drop rides in the claw and joins the machine's input when released |
| Claims | A drop being reached for is claimed: no other arm reaches for it. If you pick it up first (F), or the ground under it changes, the arm goes back empty |
| Idle | With nothing to take it rests folded over its post |
| Saving | A drop in the claw when the game saves is saved as the machine's input (the move finishes on load); the arm's pose isn't saved |

### Tests

- The builder's arm takes a needed drop within 5 m into the builder's input and ignores unneeded or out-of-reach drops; it takes no more than the queue needs; the cycle takes about 2.5 s.
- The extractor's arm takes ice-bearing drops within 5 m while its hopper has room.
- Two arms never take the same drop; picking up a claimed drop sends the arm back empty.
- Present supplies still work as before.
- Real-GPU check on every world: the arm's cycle on the builder and the extractor; 60 fps.

## 3. Stage 3: storage units

The user approved the storyboard `docs/storyboards/storage-units-mockup.html` and chose: the arm gathers every block
and ore drop within 5 m (1A); the builder takes from storage only arm to arm: straight into its tray when that is
within the storage arm's reach, or set down where the builder's arm reaches (2, in the user's words: "if the
manufacturer is within arm reach or the storage can put the block close enough to the manufacturer to pick up"); and
units start at 10 t, with better models later (3).

### Decisions

| Topic | Decision |
|---|---|
| What it is | A machine like the others: placed in build mode from the lander's kit (key 5), taken back with X, standing on four legs, its arm on a post off its +x side. 1.8 m square, 2.6 m tall, no power. The kit carries 2; "free building" makes them unlimited |
| What it holds | Blocks and ore, up to 10 t (`storageKg`). A rock block is 1.5 to 3 t, so a unit holds about 4 to 6 blocks; bigger models come later. Tools, packs and charges never go in |
| Its arm gathers | Every block and ore drop lying within 5 m, as the machine arms take them (claims, one at a time, the same 2.5 s cycle, the same ground and reach checks), while the unit has room for that drop counting what its claw already carries |
| Machines first | A storage arm leaves a drop that a machine's arm wants now and can reach: the builder's for a queued job, an extractor's ice while its hopper has room |
| Feeding the builder | Only arm to arm, one block at a time, when the builder's queue wants a material the unit holds and neither a wanted drop lies within the builder arm's reach nor a hand-out is already under way. With the builder's tray within the storage arm's reach the arm lifts the block out of the unit (at its hopper) and lowers it into the tray. Otherwise, if the two arms' reaches overlap, it sets the block down on a clear spot both reach (off every machine, hatch, post and the builder) and the builder's arm takes it from there. Units with no reach in common with the builder do not feed it (belts, stage 4). The builder's other supplies (backpack, mule, hold within 30 m) are unchanged |
| E | Looking at a unit within 2.5 m, E opens the Hold tab with the unit's column ("Storage unit", its tonnes of 10) beside the backpack and the mule when near; it closes past 4 m, like the loading port |
| Light | Green while it has room for another 1.5 t block; amber when it has not (two materials made at load, swapped) |
| Taking back | Refused while it holds anything: "Empty it first" |
| Saving | Its contents with the base; a drop in its claw on the way in is saved as in it, one on the way out as still in it (the hand-out starts again) |

### Tests

- A storage arm gathers block and ore drops within 5 m into its unit, leaves item drops and drops beyond 5 m, and stops when the unit is full.
- It leaves a drop the builder's or an extractor's arm wants and reaches.
- It hands the builder a block the queue needs: into the tray when in reach, else set down within both reaches and then taken by the builder's arm; never with no overlap; never more than the queue needs.
- E opens the unit's column; moving stacks in and out respects 10 t; taking back is refused while it holds anything; contents survive a save.
- Real-GPU check on every world: gathering, both hand-outs, the light; frames keep the display pace.

