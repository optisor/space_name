# Station rooms

Asked for on 2026-12-25: "on the station we have many rooms that lead to space... lets fill them up". The pictures and the
questions are in [the storyboard](../storyboards/station-rooms-mockup.html), the answers in `answers/station-rooms.json`.

## What was chosen

| Question | Answer |
|---|---|
| How much is filled | Every door, and new places: the theatre and the baths. Some windows stay |
| What the rooms are for | Each has something to do |
| Storehouse | Rent by the day |
| Council | None of the building projects. "it needs something to do with rights,prices etc... like regulation in real contries": its laws have a storyboard of their own, [the council](../storyboards/council-mockup.html) |
| Gardens | Fresh food for the crew |
| School | Only for the children; you can tell the class about worlds |
| Homes | Those of people who know you |
| When | All rooms at once |

## The rooms

All are data in `data/station.ts` and `data/homes.ts`; what they do is `game/stationLife.ts`, the numbers are
`TUNING.stationLife`.

- **Storehouse** (across the street, 41 m to the left of the bay). What lies at the station costs 0.02 cr for each tonne and
  trading day (5 minutes of play). It is taken as time goes by, in bed and on trips too, in whole credits. Short of money,
  just enough of what lies there is sold; what cannot be paid even so is let go: no debts. An older journey owes nothing for
  the time before. The rent of a trip is said when you come back.
- **Gardens.** A basket for 40 cr. Whoever goes down on the next trip carries a tenth more and uses 15% less air, until you
  are at the station again. A flight without a landing does not use it up. Edda works here, and her tree stands here.
- **Machine deck.** Wants 1 to 16 t of one ore for an hour and a half, one that lies in a world you have the stars for. It
  pays 1.35 times the market and 60 cr. The ore is taken out of the hold and the storehouse.
- **School.** Nine children from 8 to 15 o'clock, with Amina. At the blackboard you tell them about a world you landed on,
  each once.
- **Library.** Every ore and rock you dug on any world lies in the cases, with a page on what goes with what.
  On the shelves stand [the geology books](geology-books.md).
- **Theatre.** 18 to 23 o'clock, 10 cr, two hours, and something true that somebody whispers.
- **Baths.** 15 cr, an hour, a quarter of a hurt mended for everybody.
- **Homes.** Eight doors in each hall. A home is open once you have talked about five things with who lives there, or when
  their story has ended. In it lies one thing they keep.
- **Council.** The room, its table and its board are there. The board is where [the council's laws](council.md) are read and voted on.

## Rulings made while building

- Rent of 0.1 cr was tried first: a night in bed is 96 trading days, and it ate all that common ore is worth. At 0.02 a night
  costs about two fifths of it, and 3% of what gold is worth.
- People stay 15 named and 65 others; the class comes on top, only while there is school.
- When people are at home they are out of sight: you do not meet them in their homes.
