# Equipment screens

Each machine, each power piece and each lift has a screen that shows its status. Point at the piece and press E to open
its full screen, which has the piece's controls. A piece with room for a screen carries it on its body; a piece without
room has a stand that comes with it.

Storyboard: [docs/storyboards/equipment-screens-mockup.html](../storyboards/equipment-screens-mockup.html), answers in
[docs/storyboards/answers/equipment-screens.json](../storyboards/answers/equipment-screens.json):

- using the controls: point, then E (A);
- which pieces: machines, power and lifts (B);
- controls: the full list (A);
- the stand: comes with the piece (A).

## Which pieces, and where the screen is

| Piece | Screen |
|---|---|
| Battery | On its box, on the side facing away from its mast |
| Water extractor | On its body's side |
| Oxygen generator | On its body's side |
| Storage unit | On its body's side, beside its light |
| Solar array | On a stand that is part of the array: a short post at the panel's low front edge, inside its footprint |
| Lift (small and big) | On its power tower, on one face just above the ring of beams (2.75 m over the top stop), clear of the openings you step out through (the tower is part of the lift) |

- **Not these pieces.** Belts, poles, lamps and hatches get no new screen. Hatches keep the screens they already have,
  and the builder unit keeps its own E screen.
- **Placement.** The screen and the stand are part of the piece's model, so they are built, moved and taken back with it,
  and need no placement checks of their own.

## The screen in the world

- **What it shows.** The piece's name and up to three status lines, in green on dark like the hatch screens.
- **When it updates.** It redraws at most `screens.hz` (2) times a second, only while the player is within
  `screens.near` (12 m), and only when its text changed. A far screen keeps its last picture.
- **Rendering.** It uses the hatch screens' unlit canvas material. That adds no new shader program, and no lights.
- **Pointing.** The screen glows like the aimed piece when you point at its piece.

## The full screen (E)

- **Opening and closing.** Pointing at a piece that has a screen, within `screens.reach` (3 m), E opens its full screen.
  It is a panel in the style of the builder screen. The mouse is freed while it is open. E or Esc closes it.
- **Content.** The panel shows the status (more lines than the world screen), then the controls as rows of buttons; the
  chosen button is lit. A click changes the setting at once, and both the world screen and the panel show the change.
- **E order.**
  - An open screen closes first.
  - In the lift's cage, E still opens its stop panel.
  - At a stop, E looking at the shaft or cage still calls it.
  - E looking at the lift's tower screen opens the lift's full screen.
  - The storage unit's E now opens its full screen. The old contents column opens from a "Contents" button there.
  - The builder unit, the port, hatches and boarding keep their E.

## Status and controls

Each setting below lists its choices; the first one is the default.

**Battery**
- Status: charge (%, kWh), giving or charging and how many kW, time until full or empty, its network.
- **Mode:** Charge & give / Only charge / Only give.
  - Only charge: it never gives.
  - Only give: it never charges.
- **Priority:** Normal / High / Low.
  - High batteries give first and charge first.
  - Low batteries give last and charge last.

**Solar array**
- Status: sun %, kW given of its most, its network and how many users.
- **Power:** On / Off. Off gives 0 kW.

**Water extractor**
- Status: what it is doing (melting ice, no power, no ice in the hold, water store full, switched off), kW, water store,
  ice in the hold.
- **Power:** On / Off.
- **Priority:** Normal / High / Low. Solar power left after lamps and lifts goes to high machines first, then normal,
  then low.
- **Stop at:** Full / 90% / 50%. It stops melting while the water store is at or over that share.

**Oxygen generator**
- Status: what it is doing, kW, oxygen store, water used.
- **Power:** On / Off.
- **Priority:** Normal / High / Low. This works as for the extractor.
- **Keep oxygen at:** Full / 80% / 50%. It stops while the oxygen store is at or over that share.

**Storage unit**
- Status: kg of its most, what it holds (a short list), what its arm is doing.
- **Takes in:** Anything / Ore only / Blocks only / Nothing.
  - This is what its arm picks up and what belts may deliver into it.
  - You can still put anything in by hand through Contents.
- **Its arm:** Working / Resting. A resting arm neither collects nor feeds the builder.
- **Contents:** a button that opens the contents column (today's E).

**Lift**
- Status: where the cage is, where it is going, power (wired, kW, "No power" or "Not enough power"), its stops.
- **Send the cage to:** one button per stop. Without power the button is refused, with the reason.
- **Waits at:** Where it stopped / Surface. With Surface, an idle cage with nobody in it goes back to the top stop after
  `lift.homeAfter` (20 s).

## Saves and moving

- **Saved.** Each piece's settings are saved with the base. A setting at its default is not written.
- **Old saves.** They load with every setting at its default, so everything works as before.
- **Moving.** Settings move with a piece when it is moved. A piece taken back forgets them.

## Rulings

- **The lift's screen is on its tower, not on a stand.** The tower is part of the lift and has room ("if the equipment
  allows it, the screen is on the equipment").
- **The solar array's stand is inside its footprint.** It is built, moved and taken back with the array and needs no
  placement checks.
- **Priorities rank users of the same kind.** Batteries rank among batteries; machines rank for solar among machines.
  Lamps and lifts have no priority and are served as today.
- **"Takes in" governs the arm and belts, not your hands.**
- **Defaults keep today's behaviour.**
- **The lift's screen sits above the tower's ring of beams (2.75 m), centred on one face.** An eye-height plate would
  cross an opening you step out through.
- **A looked-at screen beats a room's hatch for E.** In a small room the hatch is almost always in reach, so a battery
  there could never be opened otherwise. Look away from the screen to cycle the hatch.
- **A resting storage arm still sends items you ordered to the port.** It only stops collecting and feeding the
  builder.
- **A switched-off or idle machine still counts as joined to its network**, so the hatch's "Not joined" line works as
  before.
- **A lift waiting at the surface counts its 20 s only while it is empty and powered.**
- **The full screen closes when you walk more than 12 m away, or press B.**
- **A piece on no network shows "Not joined" on its screen.**
- **A belt into a storage unit that won't take its rider waits at the end**, as it does for a full unit.
