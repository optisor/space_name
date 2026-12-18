# The lift's power tower

The lift is wired to power like a solar array: a wire you can see runs into it. Over the top of its shaft stands a
tall tower (a headframe), and the wire joins the tower.

Storyboard: [docs/storyboards/lift-wire-mockup.html](../storyboards/lift-wire-mockup.html), answers in
[docs/storyboards/answers/lift-wire.json](../storyboards/answers/lift-wire.json).

## What the player sees

- **The tower.** Every lift (small and big) has a steel tower over the top of its shaft.
  - Its four legs stand at the footprint's outer corners and carry on up from the rails, `lift.tower.height` (5 m)
    over the top stop's floor.
  - It has a ring of beams at `lift.tower.clear` (2.5 m), over the cage and over your head, and X braces on each
    side between that ring and the top.
  - On the top sits a head frame with a sheave wheel, the wheel a lift's cable would run over.
  - Below the ring, the sides stay open, so you step out of the cage at the top stop as before.
  - A socket box on one leg, `lift.tower.socket` (4.5 m) up, is the lift's wire point.
  - It uses the base's existing materials only.
- **The wire.** When a lift is built, a wire joins its socket to the nearest pole or source of each network within
  10 m whose line is clear, as for a solar array or a battery. A pole built later within 10 m wires itself to it in
  the same way.
- **Wire only.** A lift has power only through a wire to its tower. A pole within 5 m without a wire no longer powers
  it. Without a wire its panel and call buttons say "No power".
- **Building with no power near.** A lift with no pole or source within 10 m is still built. It says "No power" until a
  pole is put near it and the wire joins itself.
- **The ghost.** The build ghost shows the tower and the wires it would make, as a source's ghost shows its wires.

## Rules

- **Wire ends.** A lift is a wire end (a node) at its socket point (`liftSocket`).
  - It counts as a node everywhere a pole or a source does: wires, networks, `wiresFor`, drawing wires, the wire limit,
    and wire clearance.
  - It is a node with no source.
  - Taking it back or moving it drops its wires. Setting it down makes new ones, as for every wired piece.
- **Power.** In the power step a lift's node is a plain node, and the lift's user joins only its own node, not the
  nearest node within 5 m. Its kW and its standing "probe" are as before: power only when its line can give the kW
  now, else "No power" or "Not enough power".
- **Room.** The tower's cells (the footprint, from the top stop up to the tower's top) must be open, and they belong to
  the lift.
  - Nothing can be built in them: blocks, poles, lamps or other pieces.
  - No wire may pass through the tower's box.
  - The lift's placement checks the open cells and the wires up to the tower's top.
- **Walking.** The tower's legs and beams are not solid, like the rails. The ring is above head height anyway.
- **Old saves.** A save's lifts have no wires. When the save loads, each lift is wired once by the same rule (the
  nearest node of each network within 10 m with a clear line), so lifts that worked before mostly still work.

## Rulings

- **The socket.** The tower replaces the three socket choices; the player said "none of it" and asked for a big tower
  that the wire connects to.
- **The tower's look.** It is a mine headframe: four legs, a ring over head height, X braces, and a sheave wheel on
  top. It is 5 m over the top floor.
- **Every lift gets the tower.** A lift's top stop is always open to the sky (its placement demands it), so every lift
  "goes all the way to the top".
- **Old saves.** Old saves' lifts get their wires when the save loads, rather than every old lift going dark.
- **The socket sits half a post inside the +x/+z corner.** A wire that ends at a lift ignores that lift's own tower, so a
  pole on any side can wire to it. It is still refused through the cage's room below, where it would cross the cage.
- **Loading is never stricter than before.** An old save that holds a pole or lamp where a tower now stands still loads.
  Building there is refused.
- **Old lifts wait for their whole wire reach.** An old lift is wired once, when the world is loaded over the 10 m
  around its socket, so a pole in ground not yet loaded is not missed.
- **A lift past the wire limit is built with no wires.** Its ghost shows none.
- **Every wired piece's ghost shows its planned wires.** Pole, solar array and battery ghosts now show them too, not only
  the lift's.
