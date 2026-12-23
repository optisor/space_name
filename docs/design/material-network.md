# Material network: storage that works like batteries

Every store (a storage unit or a storage yard) works like a battery, for materials. Belts join stores to the builder and
to what digs. A store takes in what is spare and gives out what is needed, by itself, and a full one is skipped.

Storyboard: [docs/storyboards/material-network-mockup.html](../storyboards/material-network-mockup.html), answers in
[docs/storyboards/answers/material-network.json](../storyboards/answers/material-network.json):

- finished blocks: back to storage by themselves (A);
- how much the stores send: just what the queue needs (A);
- reaching more than one store: a fork piece (A);
- which store fills first: the nearest, then the next (A): "the first one to which the material first got", the least
  distance of belt travelled.

Everything below that the answers don't settle is a ruling, open to change. This replaces two rulings of the
[storage yard design](storage-yard.md): "Nothing takes from it by itself", and that the yard has no priority.

## Parts

| Part | What it adds |
|---|---|
| 1 | The yard feeds the builder; finished blocks go back to any store by themselves |
| 2 | The fork, full stores skipped, each store's mode and priority |

## Feeding the builder

- **Joined by belt.** A store feeds the builder when a belt from it leads there, straight or through forks. A storage
  unit's arm puts blocks on a belt's start within its reach, as now. A yard's belt starts at its tray.
- **A yard's belt out** may lead away from the tray's front, or start alongside the tray and run off down the lane. This
  is the same allowance belts in have. A run that starts and ends alongside the tray is a belt in.
- **Just what the queue lacks.** What is in the builder, in a claw, on a tray or on a belt to it is counted first, so
  two stores never both send the same block. A cleared queue stops the sending; what is already on its way arrives and
  waits there, and Take all hands it back.
- **Which material.** Many recipes take several. The first job short of blocks decides, and a yard sends the material it
  has most of among those the job takes.
- **Which store gives first.** High priority first, then the least belt to the builder, among those that have the block.
- **The yard's arm** fetches one load at a time: as many as are lacking, nine at most. A request you made at its computer
  goes first. While it sends, what comes in waits, as now.
- **Mixed tower.** Only blocks in its top layer can be reached, as now.
- **None left.** The builder's screen names what it is short of: "No sand in any store". It goes on with the next job it
  can make, as now.

## Finished blocks

- **By themselves.** When a belt leads from the builder's arm to a store as a job finishes, its block goes to the belt,
  and so does what lies in the tray, also from before the belt was there. With no such belt, it goes to the tray.
- **Your choice stays.** The Tray / Belt switch on each recipe card still sets it, for a job you want to carry off: a
  block you chose the tray for stays in it.
- **Taking turns.** The builder's arm puts a made block on the belt between two it fetches, so a long queue doesn't pile
  them up.
- **All full.** Finished blocks wait in the builder. It goes on working, and Take all hands them over.

## The fork

- **A new belt piece**, in "Moving things", 1 m square, 10 in the kit. Belts lead into it from any side, and it sends on
  to every belt that starts beside it and leads away, up to three.
- **It chooses when a block reaches it**, in this order:
  1. a block sent for the builder, or ordered to the ship, goes only toward that;
  2. a block the builder's queue lacks goes to the builder;
  3. any other goes to a store that has room for it and takes its kind: High priority first, then the least belt
     to travel from the fork;
  4. with no such store, to the ship's hold, if a belt leads to the loading port and there is room.
- **Room is kept.** A block on its way to a store counts as in it, so two blocks never race for the last place.
- **Every store full.** The block waits on the fork, and the belt behind it stops. It moves on as soon as there is room.
- **More than one fork.** Each one looks through the forks after it, so a block only turns down a belt that leads
  somewhere it can go. A loop of belts is followed once.
- **No fork.** A belt works exactly as now, so bases already built don't change.

## Each store's switches

- **Mode:** Take & give, Only take, Only give, Off. A new store takes and gives.
- **Priority:** Normal, High, Low.
- **A storage unit** keeps Takes in: Anything, Ore only, Blocks only. Its old "Nothing" becomes the mode Only give, and
  its arm's "Resting" becomes Off, when an older save loads.
- **Only give** still lets your own hands put things in. **Only take** still gives what you ask for yourself.

## Settled while building

- **The belt out leaves by the front or the lane.** Straight out of the tray's side it would cross a tower's place, which
  belts can't.
- **A store that comes first but doesn't deliver.** Another store that has the block waits for it 15 s, then sends the
  block itself, so a stuck arm never starves the builder.
- **A stuck way.** When the belt past a fork has stood still for 30 s, the fork picks another way for the next block.
- **An open end.** A belt that leaves a fork and ends where nothing takes things is used only when no store and no
  loading port is reachable at all. So a fork still works before its stores are built.

## Not moved by itself

- Stores don't pass blocks between each other to level out. Two joined stores would send the same blocks round and round.
- Orders to the ship still come from storage units only. The yard can join in later.
- Stores feed only the builder. The extractor's ice and the enricher's uranium are fetched as now.

## Saving

A fork is saved as a belt metre with a mark. A block on a belt keeps what it was sent for. Older saves load as they are.

## Tests

- **Feeding:** four regolith leave the yard for two bricks, no more, with a storage unit joined too; a cleared queue
  stops it; your own request goes first; a yard with none says so.
- **No loss:** blocks in stores, claws, belts, the builder and what it made add up at every step, through a save in the
  middle, a power cut and a fork taken away.
- **Fork:** least belt first; a full store is skipped; the last place is not raced for; every store full stops the belt
  and room starts it again; a block for the builder never ends in a store; a loop does not hang.
- **Switches:** each mode takes and gives only what it says; High goes before a nearer Normal; old settings convert.
- **In the running game, on a real graphics card:** the user's own layout, a yard joined to the builder by two belts,
  builds from its towers and gets the bricks back, with the frame rate held.
