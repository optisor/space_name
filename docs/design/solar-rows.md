# Solar rows: panels that line up, join with a cable and work as one array

Today each solar array stands alone. Two side by side are two pieces, each wired on its own. Now a solar array placed
near the end of another one snaps into line beside it, touching, facing the same way, and a cable on the ground joins
them. The panels in a row are one array: one pole near any of them powers them all, and the first panel's screen shows
and switches the whole array.

Storyboard: [docs/storyboards/solar-rows-mockup.html](../storyboards/solar-rows-mockup.html), answers in
[docs/storyboards/answers/solar-rows.json](../storyboards/answers/solar-rows.json):

- which way they line up: side by side, a wide row (A);
- the gap between panels: touching, edge to edge (B);
- the cable: along the ground from foot to foot, you step over it (B);
- screens: one screen for the array, the first panel's; E there switches all of it on or off (A).

From the storyboard's steps (binding):

- a solar array placed within 3 m of the end of an array's row snaps into line beside it, facing the same way;
- the panels in a row are one array: one pole near any of them powers the lot;
- the cables can't be cut by building;
- taking a panel back from the middle splits the row in two, each still wired to its pole if it has one.

## The row

A solar array is 4 m across (its x) and 2.5 m deep (its z). Its panel tilts along z, low at the front (−z), where its
screen stands on a post.

- **Side by side.** The panels of a row stand along their 4 m width: each one's +x end touches the next one's −x end.
  The row's front and back edges each make one straight line, as in the storyboard's picture.
- **Touching.** The middles are 4 m apart, with no gap. You can't walk between two panels of a row. You still walk under
  the row as under one panel.
- **The same way.** Every panel of a row has the same turn.
- **Level enough.** Each panel stands on its own legs, so a row can follow gentle ground. Two touching panels whose
  floors are more than 0.7 m apart are not in one row.

What makes a row is only where the panels stand: two solar arrays turned alike, their middles 4 m apart along their x
and in line, at most 0.7 m up or down from each other, are neighbours. A row is a chain of neighbours. Nothing new is
saved.

## Placing: the snap

- **Where it snaps.** Each row has two free slots, one past each end: the place a panel would stand touching that end.
  When the ground you aim at is within 3 m of a slot's middle, the ghost jumps into that slot, turned as the row.
- **Nearest wins.** With two slots in reach (two rows near each other), the nearest one wins. On a tie, the row whose
  first panel was built first wins.
- **A gap of one panel.** The slot between two rows in line belongs to both. A panel placed there joins them into one
  row.
- **Red in the slot.** A slot the panel can't stand in (rock, a machine, too steep) shows the ghost red there with the
  reason, as anywhere else. More than 0.7 m up or down from the panel it touches, it is red with "Not level with the row".
- **Free further out.** Aimed more than 3 m from every slot, the ghost stands where you aim and turns with the wheel,
  as today.
- **The ghost.** A snapped ghost shows the cable it would lay, in the ghost's green. It shows no screen, since only the
  first panel's screen is shown (below).
- **Moving.** A panel picked up with M is planned the same way, so it snaps into a row's slot too. Picking a panel up
  takes it out of its row while it moves.

## One array

- **Power.** The panels of a row are joined by their cables as if by wires. A pole wired to any panel of a row powers
  the whole row. A lamp, generator or extractor within 5 m of any panel's mast joins the row, as it would join a lone
  panel today.
- **Wires.** The cables are not wires: they don't count toward the wire limit, they aren't saved, and they never refuse
  anything. A panel that snaps into a row makes no wire to the row's network, since its cable joins it. It still wires
  to any other network within 10 m, as today, from its own mast.
- **Masts.** Each panel keeps its mast past its +x end. In a row, that mast stands under the next panel. A wire that
  already ends at that mast stays, and does not stop the next panel from being placed. New wires can't reach a mast
  under a panel, so they go to a mast that stands clear, usually the one at the row's +x end.
- **Splitting.** Taking a panel back from the middle splits the row in two. Each half keeps the wires that end at its
  own panels. The panel's own wires go with it, as today.
- **Joining.** A panel that fills the gap between two rows joins them. Their wires all stay; the joined row is one
  network.

## One screen

- **The first panel.** The first panel of a row is the one built first (the lowest id). Its screen, its plate and its
  post show. The other panels show no screen.
- **What it shows.** The world screen of the first panel's array reads:
  - "SOLAR ARRAY 1 · 3 PANELS";
  - "Sun 80%";
  - "Giving 4.8 of 6.0 kW", all the row's panels together;
  - its network and users, as today.

  A lone panel's screen is as it is today. The full screen adds a "3 panels" line.
- **The switch.** E at the first panel's screen opens the full screen. On / Off there switches every panel of the row.
  E at another panel of the row opens nothing.
- **Joining and leaving.** A panel that joins a row takes the row's On / Off. When two rows join, the joined row takes
  the first panel's setting. When a row splits, each half keeps its setting. When the first panel is taken back, the
  next one built becomes the first, and its screen shows.
- **Its name.** An array is named after its first panel, as that panel is named today ("Solar array 1"), so the hatch's
  power screen and the array's screen agree.

## The cable

- **Where.** Between each two neighbours, a cable drops from the foot of the first one's stand (the mast under the
  middle of its panel) to the ground. It runs straight along the ground to under the next one's stand and rises to its
  foot. It is 4 m long along the row's middle line, under the panels.
- **The ground.** The cable lies 3 cm over the ground under each stand. The ground there is worked out from the
  panel's legs: its floor less its mean leg. Between the two stands it runs straight.
- **Look.** It is drawn as the power wires are: a line, in the wires' colour, in the same line mesh. It does not sag.
- **Not solid.** You step over it. It is not part of any collision shape.
- **Can't be cut.** The cable lies wholly inside the two panels' footprints, under their panels. Nothing can be built
  there (a machine, a pole, a lamp, a belt, a hatch), and no block there can be dug or placed, as for any machine's
  footprint today.

## Saves

- Nothing new is saved. Rows are found again from where the panels stand.
- Each panel's On / Off is saved as today. The panels of a row have the same setting.
- Old saves load as they are. Two panels saved exactly touching in line, turned alike, join into a row on load; free
  placement makes that all but impossible.

## Rulings

Each ruling says what it costs if it is wrong.

- **Side by side is along the panel's 4 m width.** *(added)* The answer's "long sides together" is read through its
  picture and "a wide row": the panels' 2.5 m ends touch, and their 4 m front and back edges make one long line. *If
  wrong:* rows grow front to back instead, one axis in `besideOf` and `snapSlot`, and the cable's line.
- **Either end of a row snaps; the distance is to the slot's middle.** *(added)* Measured on the ground from where you
  aim. *If wrong:* the snap starts up to 2 m earlier or later than you expect.
- **Within 3 m it always snaps, even into a slot it can't use.** *(added)* The ghost stays in the slot, red, with the
  reason. The wheel doesn't turn a snapped ghost. *If wrong:* you can't stand a free panel within 3 m of a row's end;
  you aim further away.
- **Nearest slot wins; a tie goes to the row built first.** *(added)* *If wrong:* between two rows the ghost may join
  the one you didn't mean; you move the aim a little.
- **Rows are found from placement, not saved.** *(added)* Two panels are neighbours when they are turned alike (within
  0.001 rad), 4 m apart along their x and in line (within 1 mm), and no more than 0.7 m up or down. *If wrong:* two panels
  in an old save that happen to touch in line join on load.
- **A row steps at most 0.7 m.** *(changed from 1 m after the final review: a mast stands 1.86 m over its own floor and the next panel's underside is about 2.58 m, so over about 0.72 m of step the mast shows through its neighbour)* A snapped panel more than 0.7 m up or down from the panel it touches is refused
  with "Not level with the row". *If wrong:* a row can't climb a steep hill; you start a new row.
- **The first panel is the one built first.** *(added)* Its screen stays put as the row grows at either end. *If wrong:*
  after two rows join, the screen can be in the middle of the row.
- **Other panels' screens are hidden, and E at them opens nothing.** *(added)* *If wrong:* you walk to the first panel
  to switch the array.
- **An array is named after its first panel.** *(added)* The panel numbering is unchanged; the title adds the panel
  count. *If wrong:* arrays are numbered with gaps ("Solar array 1", "Solar array 4").
- **A setting on any panel sets its whole row.** *(added)* A joining panel takes the row's setting; two joined rows take
  the first panel's. *If wrong:* joining a switched-off row to a working one switches it on (or off).
- **The cable runs from stand foot to stand foot, straight over the legs' ground.** *(added)* *If wrong:* on bumpy
  ground it sinks a few centimetres into a bump or floats over a dip.
- **The cable is drawn as a wire, in the wires' mesh and colour.** *(added)* *If wrong:* from afar it is a thin line on
  the ground; it would get its own mesh and colour.
- **The cable is not a wire.** *(added)* No wire limit, not saved, never refuses building. *If wrong:* none: it lies
  where nothing can be built anyway.
- **"Can't be cut" needs no new refusal.** *(added)* The cable lies inside the two footprints, which are already kept.
  *If wrong:* if the cable ever runs outside them, a refusal must be added.
- **Each panel keeps its mast, and old wires to a mast under the next panel stay.** *(added)* *If wrong:* a wire may run
  in under the next panel to its neighbour's mast.
- **A snapped panel wires to other networks from its own mast only.** *(added)* *If wrong:* a panel added at a row's −x
  end (its mast under the row) brings no new network in; a pole does.
- **Taking a panel back drops its wires; nothing re-wires.** *(added)* *If wrong:* a half whose only wire was to the
  panel taken back goes dark until a pole is built near it.
- **Moving re-plans through the same snap, with a new id.** *(added)* A moved panel is never the first of the row it
  joins. *If wrong:* moving the first panel moves the screen to the next one built.
- **Hidden screens keep their canvases but are never painted.** *(added)* *If wrong:* a little memory per panel.
- **The mule plans round a row as round any panel.** *(added)* *If wrong:* the mule drives the long way round a long
  row.
