# Choosing what to build: the build bar

The build strip gave every piece its own key (1 to 0, − and =), and the keys ran out. Build mode now chooses with a
bar and a selector you slide with the mouse wheel: the group first, then the piece in it. No number keys.

Storyboard: [build-menu-mockup.html](../storyboards/build-menu-mockup.html), answers in
[build-menu.json](../storyboards/answers/build-menu.json).

## What was decided (storyboard answers)

| Question | Answer |
|---|---|
| Which bar | **Two rows**: the groups on top, the pieces of the group under the selector below |
| What slides the selector | **The mouse wheel** |
| Choose and go back | **Left click** chooses (goes into a group, picks a piece); **right click** goes back |
| While the bar is open | **You keep moving**: walking and looking work as usual |
| Groups | **Four groups by job**: Power & light · Machines · Moving things · Rooms |

## The groups

| Group | Pieces, in this order | The group's picture |
|---|---|---|
| Power & light | Solar array, Battery, Power pole, Wall lamp, Pole lamp | Solar array |
| Machines | Water extractor, Oxygen generator, Storage unit | Water extractor |
| Moving things | Belt, Upright belt, Lift | Belt |
| Rooms | Airlock hatch | Airlock hatch |

A group's picture is its first piece's picture. Every build kind sits in exactly one group. A new piece is
added by putting it in a group; nothing else changes.

## How it works

Build mode has three phases.

1. **Groups.** B opens build mode with the bar showing and the selector on the group last used. The wheel
   slides the selector along the groups, wrapping at the ends. The pieces row under it shows that group's pieces, dimmed.
   A left click goes into the group: the selector drops to the pieces row, on the piece last used in that group (its
   first piece the first time). A right click closes build mode, as B does.
2. **Pieces.** The wheel slides along the group's pieces, wrapping at the ends. The groups row stays, dimmed, with its
   group marked. The ghost shows the piece under the selector where you aim, green or red, so you see it before
   you choose. A left click chooses it and goes to placing. A right click goes back to the groups.
3. **Placing.** The bar folds away to one cell at the bottom: the chosen piece's picture, name and count in the kit.
   The controls are as before: a left click places, the wheel or R turns the ghost, and X takes back. A right click
   goes back to the pieces row, on the chosen piece, to choose another. B or Esc closes build mode.

The ghost shows in the pieces and placing phases and is hidden in the groups phase. A click on a cell of the bar
works too, when the mouse is free: a group cell goes into that group, and a piece cell chooses that piece. Each piece cell
shows its count in the kit (∞ in free building) and is dimmed at none, as the strip did.

Walking, jumping, looking, V, G and the backquote work in every phase. E, F, Q and the number keys do nothing while build
mode is open, as before.

## The prompt line

| Phase | Prompt |
|---|---|
| Groups | `wheel: group · click: open · right-click or B: done` |
| Pieces | `wheel: piece · click: choose · right-click: back` |
| Placing | `click: place · wheel or R: turn · X: take back · right-click: choose · B: done` |

## Rulings (where the answers met the game's existing controls)

- **The wheel in placing still turns the ghost.** The wheel slides the selector only while the bar is open (groups and
  pieces). In placing it turns the ghost, as it did before; R turns it too. A right click reopens the bar, so turning
  never fights choosing.
- **Right click outside build mode still places a loose block.** The menu changes nothing outside build mode.
- **The selector remembers.** Opening returns to the last group. Going into a group lands on the last piece chosen from
  it. Both are kept for the visit and not saved.
- **The number keys come out of build mode.** The bindings `build5` to `build12` are removed. `belt1` to `belt4` stay
  for their other jobs but no longer choose in build mode.
- **The groups live in data**: `BUILD_GROUPS` in src/data/modules.ts, next to `BUILD_KINDS`. A test checks that every kind
  sits in exactly one group.
