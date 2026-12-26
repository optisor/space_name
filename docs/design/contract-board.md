# The contract board, changing often

The user, 2026-12-26: "Contract prices might need updating as some of them might not make sense; having contracts that
do not make sense is also good, so the player can learn what can be taken and what should not. Contracts update every 3
minutes (not all of them and not all the time): some update to the contract board."

Storyboard answers in [answers/room-terminal.json](../storyboards/answers/room-terminal.json)
([room-terminal-mockup.html](../storyboards/room-terminal-mockup.html)):

| Question | Answer |
|---|---|
| How the board changes | About every 3 minutes, each card has a chance to change; sometimes none change, sometimes two |
| Contracts not worth it | No warning: you work it out from the pay, the distance and the prices |

Rulings where the answers leave something open are marked **Ruling**.

## How the board changes

- Every 180 s of the journey's clock (seconds of play) is a **tick**. At each tick, each place of the board, except the
  first, has a chance to take a new card. **Ruling:** that chance is 0.35, so most ticks change one card, some none,
  some two or three. A card hangs for at least one tick.
- **Ruling:** the first place keeps its starter card while it is the starter (Viktor's lines rely on it). Once the
  starter is done, the first place changes like the others.
- **Ruling:** the change is drawn from the journey's seed, the place and the tick, so the board is the same after a
  reload, and old saves keep the cards they had taken.
- A new card is marked "new" until you open it or the next tick.
- **Ruling:** a card you have opened stays yours to read: it does not vanish while its screen is open.
- **Ruling:** "the world with most of the work" (`busy`) changes about every 3 hours of play, as now, measured in
  seconds and not in ticks.

## Prices

- Today's pay is checked against what the work really costs: the fuel for the way there and back at the station's fuel
  price, lander tanks, the rent of a lander that can carry the load, and the time, set against what that time would
  bring mining. **Ruling:** most cards pay that cost plus a margin by stars; about one card in five pays less than its
  cost, on purpose, with no warning. A few pay well over it.
- **Ruling:** the bad ones are still possible to do and pay something; giving one up costs 2 parts of a star as now, and
  a late one adds nothing. The star rule stays: parts 2, 4, 7, 11, 16; giving up costs 2.
- A balance test measures the cost of each kind of work by world, and checks the share of bad, fair and good cards.

## Saves

- Old saves load: taken cards keep their ids; new ids cannot collide with old ones. **Ruling:** new card ids carry the
  tick, with a prefix that old ids never had.
