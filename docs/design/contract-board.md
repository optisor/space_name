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

- The user, 2026-12-26: "The contracts' profitability (when they are offered) needs to be calculated so that they are
  between -25% and +35% profitable on a normal distribution (most are in the middle percentiles). Sometimes you get a
  +35% contract and sometimes total junk at -25%, but most of them just work."
- When a card is made, its **cost** is worked out: the fuel for the way there and back at the station's fuel price,
  lander tanks, the rent of a lander that can carry the load (the cheapest rent, even if you own one), and the goods
  bought to deliver, if the work is a delivery.
- Its **profit** is drawn from a normal distribution and kept inside -25% to +35%. **Ruling:** the middle is +5%, the
  middle of that range, and the spread (one standard deviation) is 10%, so about two cards in three pay between -5% and
  +15%, and a -25% or +35% card is rare. A draw outside the range is drawn again, not clipped, so the ends are rare and
  not piled up.
- The pay is cost × (1 + profit), rounded. The draw comes from the journey's seed and the card's id, so it is the same
  after a reload.
- No warning on the card: you work out what pays from the pay, the distance and the prices.
- **Ruling:** stars no longer raise the margin; they keep opening bigger and farther work, as now. Giving up costs 2
  parts of a star, and a late one adds nothing. The star rule stays: parts 2, 4, 7, 11, 16; giving up costs 2.
- **Ruling:** the profit is set against the money spent on the trip, not against the time it takes. A long trip at +10%
  can still be worse than mining.
- A balance test makes many cards and checks: every profit lies in -25%..+35%, the middle is near +5%, and about two in
  three lie in -5%..+15%.

## Saves

- Old saves load: taken cards keep their ids; new ids cannot collide with old ones. **Ruling:** new card ids carry the
  tick, with a prefix that old ids never had.
