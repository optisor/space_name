# Moving and taking back pieces, and the big lift

Storyboard: [edit-and-big-lift-mockup.html](../storyboards/edit-and-big-lift-mockup.html), answers in
[edit-and-big-lift.json](../storyboards/answers/edit-and-big-lift.json).

## What was decided (storyboard answers)

| Question | Answer |
|---|---|
| Take back or move the piece you point at | **Point, then a key**: the piece glows with its name; **X** takes it back, **M** moves it |
| What comes with a moved piece | **Everything**: what it holds stays inside, and its wires join up again where it is set down |
| Taking back a storage unit that holds things | **Refused**, as today: "Empty it first" |
| Which 4-block lift | **A 2 × 2 cage** in a 2 × 2 shaft |
| Big lift and small lift | **Both**: a new piece, **Big lift**, next to Lift in Moving things |

## 1. Pointing at a piece

In build mode, in every phase, the built piece you point at glows. Pieces are machines, hatches, belt metres, poles,
lamps and lifts, not blocks. It is found as X finds it today: within reach, and not through the ground. That is
`pickPieceInSight`.

- **The glow** is a box outline around the piece's bounds, in a bright cyan. It is built at the start of the visit,
  like the ghost, so no material is made during play. It is hidden when nothing is aimed or while a piece is moving.
- **The tag** is a line on the HUD just under the crosshair: `Storage unit · X: take back · M: move`. It is shown only
  while a piece is aimed.
- **The aim** is worked out again when the view moves more than a little or the base changes, not every frame for nothing.

While a piece is aimed, a left click still does what the phase says (in placing it places the chosen piece). X and M
act on the aimed piece.

## 2. Taking back (X)

This is unchanged: the same refusals and the same kit return. Now you can see which piece X takes.

## 3. Moving (M)

M picks the aimed piece up:

- **The piece leaves its place.** It is no longer in the world: other placements and collisions ignore it. Its ghost
  follows your aim as a placing ghost does, turned as it stood, green or red with the reason.
- **What it holds stays with it.** A storage unit keeps its contents. A machine keeps its state. It keeps whether it
  came from the kit. The kit's count does not change.
- **Its wires** are let go while it moves. Where it is set down, it joins the nearest node of each other network within
  reach, exactly as a newly built piece does (the existing wire planning).
- **Controls while moving:**
  - Left click sets it down where the ghost is green.
  - The wheel or R turns it.
  - Right click, Esc or B puts it back exactly where it was, with its old wires.
  - Leaving build mode any other way also puts it back: going aboard, dying, or the visit ending.
- **The prompt while moving:** `click: set down · wheel or R: turn · right-click or Esc: put back`.
- **Saving while a piece is moving** saves it in its old place, so it can never be lost.
- **Refusals for picking up:**
  - Picking up refuses in the same cases as taking back: you are inside it, you are in the lift, or you are in the
    hatch's room.
  - A storage unit's contents do **not** stop a move.
  - An upright belt metre with metres above it is refused: "Move the metres above it first".
- **Belt metres move one at a time.** A metre's rider is dropped at its old place when it is picked up. Belts carry
  items between metres, and a metre in the air carries nothing.
- **A lift** moves as a whole. The run is laid again from the new floor cell, with the same refusals as laying one. Its
  cage starts at the bottom.

## 4. The big lift

- **The piece:** Big lift, in Moving things after Lift. The starter kit has 1. Its picture is drawn like the others.
- **Its shaft** is a 2 × 2 column. It is laid like the lift, with one click on a shaft's floor:
  - The aimed floor cell is the corner of the 2 × 2 nearest you. The other three cells lie away from you along x and z.
  - All four bottom cells need ground under them and level floors.
  - Its top is the first height where a side of the 2 × 2 opens onto a floor open to the sky, as for the lift.
  - Every cell of the run must be clear.
- **Its cage** is 2 m × 2 m with the lift's cage height. It has stops wherever a side of the 2 × 2 opens onto a floor,
  and call buttons and a panel as the lift has.
- **What it carries:**
  - you;
  - drops and ground items on its floor, as the lift does;
  - **the mule**, which boards with you. When the cage leaves a stop with you on it, a mule following you on that
    level, near the shaft, boards. It parks in the cage's middle and rides. At the stop you arrive at, it steps off
    onto the floor outside the opening nearest you, then follows again. A 2 m mule can't drive into a 2 m cage, so it
    parks instead. If no opening there has a floor, it stays in the cage ("The mule can't get out here") and rides on
    the next trip. A lift with the mule parked in it can't be moved or taken back.
- **Power:** 5 kW while moving (all one battery gives), joined at its top cells like the lift.
- **Saves:** a lift gets a size, 1 or 2. Old saves' lifts are size 1.

## Rulings

- **The aimed-piece tag sits under the crosshair, not over the piece.** It is simpler, never off-screen, and reads the same.
- **A moved belt metre drops its rider.** "Everything comes with it" covers what a piece holds; a belt's rider is passing
  through, not held.
- **Moving a lift lays its run again from the new floor.** A lift is a run through a shaft, not an object; its old stops
  mean nothing elsewhere.
- **The big lift is 2 × 2 in x and z, laid away from you.** This needs no extra key to turn it.
- **The big lift uses 5 kW.** At first it used 6 kW, so one battery (5 kW at most) could never run it: the cage set off
  and stopped. Now one charged battery runs it alone.
- **A standing lift says "No power" or "Not enough power" before it is asked to move.** It reads as powered only when
  its line could give its kW now, after the lamps nearer the sources, so a cage never sets off and stops for want of
  power it never had.
- **The mule rides the big lift but not the small one.** The small cage is too small for it.
- **The mule boards rather than drives in, and steps off at the opening nearest you.** It is 2 m long in a 2 m cage, so it couldn't turn or path in. A saved game with the mule in the cage puts it back in the cage on load.
