# Storage yard: huge machines that stack what a belt brings

A storage unit holds 10 t, about 4 to 6 rock blocks. A storage yard holds hundreds or thousands: a belt brings blocks to
a huge machine, which stacks them round itself as real blocks, in towers 3 × 3 m across.

Storyboard: [docs/storyboards/storage-yard-mockup.html](../storyboards/storage-yard-mockup.html), answers in
[docs/storyboards/answers/storage-yard.json](../storyboards/answers/storage-yard.json):

- a huge block: real blocks, stacked tidy (A), "as a tower that can go way up";
- the machine: the huge arm in the middle (A), and the rail crane too ("I like both"); either one needs a flat surface,
  made by the player, big enough for the entire machine;
- size: all three; the player starts with the smallest and buys a bigger one when they have money (money comes later);
- sorting: the arm sorts by itself (A);
- getting blocks out: only when you ask at its screen (B), "a computer near the power connection somewhere near the
  machine".

Everything below that the answers don't settle is a ruling, open to change.

## Stages

| Stage | What it adds |
|---|---|
| 1 | The small tower arm, its pad, its computer, belts in and out, the ore bin |
| 2 | The rail crane, made longer with more rail |
| 3 | The medium and large tower arms, once there is money to buy them with |

Stages 1 and 2 are built.

Stage 1 keeps every size in data, so stage 3 adds buying and checks, not a new machine.

## The machines

| | Pad | Towers | Highest | Blocks | Power while moving |
|---|---|---|---|---|---|
| Small tower arm | 11 × 11 m | 7 | 30 m | 1,890 | 5 kW |
| Medium tower arm | 19 × 19 m | 19 | 45 m | 7,695 | 10 kW |
| Large tower arm | 27 × 27 m | 43 | 60 m | 23,220 | 20 kW |
| Rail crane, as it comes | 11 × 16 m | 6 | 12 m | 648 | 5 kW |
| Each rail section more | + 4 m long | + 2 | 12 m | + 216 | the same |

- **Where they come from.** The station sells them: the small tower arm for 2,500 cr, the rail crane for 1,500 cr and a
  rail section for 400 cr. A new journey starts with none. A base from before there was money, whose record doesn't know
  the crane, finds one crane and 6 sections in its kit, as it did the tower arm. The medium and large arms join the build
  menu in stage 3.
- **Menu.** They are in "Moving things".

## The pad

- **Flat.** Every cell of the pad must be full, solid ground with its top at one height: dug level, or filled with
  placed blocks. Natural ground that fills a cell only partly is not flat enough.
- **Shown while placing.** The ghost colours each cell: green is right, red is too high (dig), yellow is too low (fill).
  The hint counts them: "Not level: dig 14, fill 6". The level is that of the cell you aim at, and
  the pad lies ahead of you from that cell, so you see all of it.
- **Clear.** The machine's foot, tray, computer and lanes must have nothing over them. A tower's place may already hold
  placed blocks, so a new machine set where an old one stood takes over its towers. All sizes use the same 4 m spacing,
  so a bigger arm does too.
- **Kept.** The pad's top layer can't be dug while the machine stands.

## The tower arm

- **Layout.** The mast stands in the middle. Towers stand every 4 m, 3 m across, with 1 m lanes between them for walking
  and belts. The place in front of the mast is the loading tray, and stays open to the sky.
- **It climbs.** The arm's shoulder rides up and down the mast on a carriage, and the mast grows as the towers do,
  always ending above the tallest one.
- **Its moves.** It lifts straight up over the tray, turns only above the tallest tower, then lowers. So it never passes
  through a tower.
- **Nine at a time.** The claw carries up to nine blocks, a full layer.
- **Speed.** Near the ground a round trip takes about 9 s, so it keeps up with a belt's one block a second. At 30 m it
  takes about 22 s, and a full belt has to wait for it. A load of several materials takes longer too, one stop for each.

## The rail crane

- **Layout.** A bridge on two rails, with a trolley and a claw on a cable. Two rows of towers stand between the rails
  with a 1 m lane down the middle. The loading tray is at one end.
- **Its pad, cell by cell.** 11 m across: a rail, a lane, a tower (3), the middle lane, a tower (3), a lane, a rail. 16 m
  along from the front: a lane (1), the tray (3), then a lane and a tower three times over (12). The control post stands
  on the front edge at the end of the right-hand lane, just inside the rail.
- **Longer.** A rail section laid against the far end, on level pad, makes it 4 m longer, up to 64 m in all: 12 sections,
  30 towers, 3,240 blocks. Aimed within 4 m of the far end, a section snaps to it. Its 4 × 11 m are held to the same rules
  as the pad.
- **Shorter.** X on the end section's rails takes it off once its two places are empty; it goes back into the kit. A
  section further in is refused: "Take the end section off first". A load on its way to a place that goes is put back on the
  tray. X on the tray or the post takes the whole crane with its sections, and M moves it at the length it has.
- **Its moves.** The claw lifts straight up over the tray, passes over the tallest tower, and lowers. The bridge rolls at
  6 m/s, the trolley and the claw move at 4 m/s. Near the tray it keeps up with a full belt; at the far end of 64 m it
  doesn't, and the belt waits.
- **Kept open.** The bridge's beams pass 17 m up, over a full claw above a 12 m tower. So over all the pad nothing may
  stand from 12 to 19 m, and nothing at all on the rails and the tray.
- **Safety.** The bridge waits while someone stands on the rails by its legs or just ahead of them, and its legs are
  solid. In a storm it stands still over the tray.
- **Everything else** (pad, sorting, computer, belts, ore) works as for the tower arm. Its last empty place turns mixed too,
  so a crane as it comes sorts five materials.

## What comes in

- **Belts in.** Any belt whose last metre touches the tray feeds it, pointing into it or running along its side. With
  none, the screen says "No belt ends at the tray". Blocks gather there as a layer of nine.
- **When it lifts.** It takes the layer when it has nine blocks, or when nothing has come for 5 s. A layer may mix
  materials: the claw sets each kind on its own tower in the same trip.
- **Sorting.** One material to a tower. A new material takes the nearest empty place; a full tower's material starts
  another.
- **The mixed tower.** The last empty place takes every material that has no tower of its own, mixed. Without it, the
  eighth kind of rock would block the belt for good.
- **Ore.** Lumps can't be stacked. The first one to arrive turns an empty place into a steel ore bin. It holds 100 t of
  every kind together, and the computer lists each kind. (The storyboard had a bin for each kind; with seven places that
  leaves too few for blocks.) With no empty place, ore waits on the belt.
- **Full.** The computer's light turns amber and the belt waits. The computer says which material has no room.

## Real blocks

- The towers are ordinary placed blocks. You can climb them, dig them, build on them and shelter behind them.
- Nothing is counted apart from the world: what a tower holds is what stands in its place. A block you dig out is gone
  from the count, and the arm fills the hole with the next one if it is open from above. A block you put in a tower's place counts too.
- Nothing falls when a lower block is dug, as everywhere in the game.

## The computer and the power

- **One post.** A control post comes with the machine, on the pad's front edge at the end of the right-hand lane. The
  wire joins at its top and the screen is on its side, so the computer and the power connection are in one place.
- **On the post.** Name, blocks held, and what it is doing.
- **E opens the full screen.** A picture of each material with its count, and a map of the pad seen from above, each
  place in its material's colour with its height.
- **Taking out.** Click a material, choose how many (1, 9, 27, all, or a typed number), then Send. The arm brings them
  down from the top of the tower to the tray, and they leave on the belt out. The screen counts them down; Cancel stops
  after the layer in the claw.
- **From the mixed tower**, only the blocks in its top layer can be asked for.
- **Belt out.** A belt that starts beside the tray, on its front side, and leads away from it. Without one, Send is
  greyed: "Lay a belt from the tray". While it sends, what comes in waits. When that belt has nowhere to unload, the
  screen says "The belt out is full", and Cancel puts what is left on the tray away again.
- **It feeds the builder by itself** over a belt, as every store does: see the [material network](material-network.md).
  The storage units' arms and orders from the capsule leave the yard alone.
- **Switches.** Mode (Take & give, Only take, Only give, Off) and Priority, which say how it shares materials with the
  other stores. Its power has no priority: like a lift, it takes it only through a wire to its post.
- **No power.** It stops where it is and keeps hold of its load.

## Safety and weather

- **You and the mule.** The arm waits rather than hit either, as small arms do, and never sets a block where one stands.
- **Wind.** In a storm's wind it folds down against the mast and waits.
- **Rock overhead.** A tower stops under a roof; that place counts as full.
- **Far away.** It works while its ground is loaded. Otherwise it waits, and goes on when you come back.

## Taking it back

- X takes the machine back. The towers stay, as plain blocks. What is on the tray and in the claw drops as items.
- With ore in its bin it can't be taken back: "Empty the ore bin first".
- Move (M) works the same way: the machine moves, the towers stay.

## Saving

The base's save gets an optional list of yards: kind, size, place, turn, settings, rail sections, the ore in the bin, the
tray, the claw's load and an unfinished request. The towers are already saved as blocks. An older save loads with none.
A save made in mid-lift puts the claw's load back on the tray.

## Tests

- **Pad:** a level pad is accepted; one cell too high, too low or part full is refused and counted; a bigger arm takes
  over a smaller one's towers.
- **Stacking:** 27 blocks make a 3 × 3 × 3 cube; a hole is filled first; mixed layers sort; the last place turns mixed;
  the height limit and a roof stop a tower.
- **No loss:** blocks on the belt, tray, claw and towers add up to the same number at every step, through a power cut, a
  save in mid-lift, a request, a cancel and a take-back.
- **Taking out:** the asked number leaves, from the top; no belt out refuses; nothing else draws from the yard.
- **Arm path:** it never passes through a tower, at any height.
- **In the running game, on a real graphics card:** a belt fills a yard with no errors, and the frame rate holds while
  layers are set and with every tower at full height.
