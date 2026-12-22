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
| 4 | Conveyor belts laid metre by metre like blocks, with a direction; arms put onto a belt's start and take from its end; belts can end at the builder, a storage unit or the loading port (which gets an arm) | Section 4 below |
| 5 | A capsule screen listing every storage unit's contents; you order amounts to the hold, and the storage arms send them by belt to the loading port | Section 5 below |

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

## 4. Stage 4: conveyor belts

The user approved the storyboard `docs/storyboards/conveyor-belts-mockup.html` and chose: belts are laid one click
per metre, like blocks (1B); the builder puts finished blocks on a belt when the job says so, "to move the material to
other places" (2A, when ordered); the kit carries 100 m (3B).

### Decisions

| Topic | Decision |
|---|---|
| Laying | Build mode key 6, "Belt". It aims like placing a block: the ghost is a belt metre in the cell a block would go into, pointing the way you face (one of four grid directions); the wheel or R turns it a quarter. Click lays one metre. X takes the aimed metre back into the kit, with anything on it dropped beside it. The kit carries 100 m; "free building" makes belts unlimited |
| Where it can go | Into an empty cell with solid ground or a block under it, within the base's range of the lander, clear of machines, the builder, hatches, posts, the port and the lander's clearance, and not where anyone stands. On ground that only partly fills a cell, it sits on top of that ground (stage 5, 4B): the ground stays and the belt rests on its surface; where the ground nearly fills the cell, the belt goes in the cell above. The ground under a belt, and in its cell, can't be dug while the belt is there ("A belt stands on it") |
| Shape | A low frame (0.2 m) with a moving top and chevrons showing its way. It is solid only as a low step: you, the mule and drops pass over it |
| Joining | A metre passes things to the metre in front of it: at the same height, or one block higher or lower. Each metre rests at its floor: its cell's bottom, or the top of the ground in its cell (stage 5, 4B). Where two metres meet, the belt is at the higher of their two floors; each metre's top runs straight from the height at its back edge to the height at its front edge, so it never dips below either floor and never passes through the ground or a block. A step of a whole block is a ramp on the lower metre; a dip is bridged level. Where the top, with a rider on it, rises into the cell above a metre (or, on a steep step onto fuller ground, the cell two above), that cell stays empty ("No room for the ramp" when laying, "A belt ramp runs under it" for a block). A metre with no metre in front of it is a run's end; a metre nothing feeds into is a run's start. Runs may join (two runs into one) |
| Motion | Blocks and ore ride 1 m apart at 1 m/s. At the end they stop and wait to be taken off; behind a waiting one, the others stop and queue. A start takes nothing more while its first metre is occupied |
| Ends and their arms | A run's end belongs to the machine whose arm reaches it: the builder first, then the loading port, then the nearest storage unit. Only that arm takes off that end: the builder's any block (one its queue doesn't need waits in its input, and Take all hands it back), a storage unit's anything it has room for, the port's anything the hold has room for, into the hold |
| The port's arm | The loading port gets an arm (as the machine arms, on a post beside it). In this stage it only takes off belt ends into the hold; it does not gather drops (things set down by the port stay, as in stage 2) |
| What goes on a start | An arm puts onto a run start within its reach: a storage unit, blocks the builder's queue needs when that run ends at the builder (no more than the queue needs, counting what is already on the way); the builder, its finished blocks from jobs marked "Belt" when that run ends at a storage unit or the port. Nothing else goes on belts in this stage (orders to the ship come in stage 5) |
| Builder jobs | Each queued job says where its block goes: the tray (as now) or the belt. The recipe cards get a Tray / Belt switch that sets the jobs queued from them; a queued job marked Belt shows an arrow badge on its picture, and clicking a queued picture flips it. A finished Belt job waits in the tray (counted apart) until the arm puts it on a belt; with no suitable belt it waits there, and Take all hands it back like the rest |
| Arm-to-arm hand-outs | Stage 3's hand-outs stay; a belt is simply another way |
| Saving | Belt metres and what rides on them (with positions) are saved with the base; a block in a claw on its way to a belt is saved where it came from, and one taken off a belt is saved in the input it is swung to |
| F to a belt (added 2026-12-22) | F on an aimed block or ore lump with a belt metre within 4 m of you puts it on the belt before the mule: the nearest flat or ramp metre to you (an upright metre is never chosen; the nearest flat or ramp one within 4 m instead), or, when a rider is on it, the free metre on that run nearest you, up or down it (ties go upstream; at a join, the feeder carrying straight on; never past an upright metre, nor more than 6 m from you). A metre a rider behind is about to enter (within a block's size of it) does not count as free. It hops over in a 0.5 s arc and then rides as any rider. A full run falls back to the mule, then it stays. A block saved mid-hop is saved as that metre's rider. Storyboard: docs/storyboards/f-to-belt-mockup.html |

### Tests

- Laying: a metre goes where a block would, pointing the way you face; refused where the cell is full, unsupported, or crowded; X takes it back with what is on it dropped; the kit counts metres; the block under a belt can't be dug.
- Joining: next metres at the same height and one up or down; starts and ends found; joins work.
- Motion: 1 m/s, 1 m apart, queueing at a waiting end, starts held while full.
- Storage to builder by belt; builder Belt jobs to storage and to the port; the port's arm puts into the hold; nothing more than the queue needs.
- Real-GPU check on every world: laying with the ghost, ramps, things riding and queueing, each arm at its end; frames keep the display pace.


## 5. Stage 5: ordering from the capsule

Picked on the storyboard `docs/storyboards/capsule-ordering-mockup.html` (answers in `docs/storyboards/answers/capsule-ordering.json`): its own screen on the dash (1A), only by belt to the loading port (2A), refused when it doesn't fit (3A), and belts sit on top of partly filled ground (4B, which changes section 4).

| Part | Behaviour |
|---|---|
| The screen | The capsule's dash gets a fourth screen, "Base stores", between Hold and Life support. Seated, its face shows the number of storage units, what they hold in all, and the open orders. Click it to bring it up: like the equipment screen, it opens a panel with the mouse free |
| The panel | Each storage unit is a column of pictures: what it holds and how many, with its fill. A unit whose arm can put onto no run ending at the loading port is greyed with "No belt to the port". Beside them, the order to the hold: one line per thing ordered, with its unit, count, mass and state, and the hold's free room |
| Ordering | Click a picture: one more of it to the hold; Shift-click: five more; right-click: one less. Right-click an order line to cancel what has not been sent; what of a cancelled line is lost on the way is not sent again. An order that would not fit the hold's free room (counting everything ordered and not yet aboard) is refused: the picture flashes red and the line says how much fits. A greyed unit refuses ("No belt to the port"). You can't order more than the unit holds (one in its arm's claw on the way to the belt still counts): asking for more adds what is left and says so ("Only 3 in Unit 1"); with nothing left it refuses |
| Sending | The ordering unit's arm puts each ordered block or ore onto a run start within its reach whose run ends at the loading port, one at a time, while the hold has room for it and everything already on its way. Orders go before nothing else: builder feeding keeps its own runs (to the builder), orders use runs to the port |
| Arriving | The port's arm lifts each into the hold (section 4). Each order line counts: "n aboard · m on the belt", "waiting: hold full" when the hold has no room for the next, "waiting: no belt to the port" when its unit can no longer send (no run to the port, or no port arm), "all aboard" when done; the screen's face shows the same waiting states; done lines clear when you next open the panel. A rider taken back off a belt before it arrives no longer counts as sent |
| Saving | Open orders are saved with the base, with what is on its way (riders remember their order) |

### Tests (stage 5)
- Orders: add, Shift, less, cancel; refusals for too heavy, no belt to the port, more than the unit holds.
- Sending and arriving: a unit with a run to the port sends exactly what was ordered; the port's arm puts it in the hold; lines count; the hold filling makes the rest wait and resume.
- Save and load keep open orders and what is on its way.
- Belts on partial ground: laid on top, ground kept; floors and joint heights; no clipping; the ground under and in a belt's cell protected.
- Real-GPU check on every world: the dash screen, the panel, ordering, a run to the port delivering into the hold, belts on uneven ground.
