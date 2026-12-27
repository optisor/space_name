# The flight office

This replaces the money side of [leasing.md](leasing.md). There is no lender, no lease to own, no debt, no misses and no
seizure. The user's words, 2026-12-26:

> The fuel, lease etc. should be one screen (something in the bay, a system, a person) from which I buy or lease
> everything needed for a flight as far as vehicles go. Lease to buy is not a thing. The hangar will be used to buy
> equipment, lease vehicles etc.; at the side of it there will be a door to go to the ship. Before you can fly, you
> need either a ship of your own, or you pay the rent. You have to buy the fuel. If you have no money and there is no
> way to make any, you are done. If you can't continue, you are done. You can't go without paying. The mothership must
> not get cheaper.

The storyboard answers are in [answers/flight-office.json](../storyboards/answers/flight-office.json)
([flight-office-mockup.html](../storyboards/flight-office-mockup.html)):

| Question | Answer |
|---|---|
| Who or what is the flight office | A person at a counter (a clerk), the screen is the clerk's |
| How a new journey starts | The first flight is paid for you; from the second you pay |
| A rented ship comes back damaged | Pay for it before the next flight |
| What is rented per trip | Ready-made packages, and each ship on its own as well ("I can rent either way") |
| Where the door to the ship is | Right next to the office |

Rulings made where the answers leave something open are marked **Ruling**.

## Words

- **A trip** runs from undocking at the station to docking there again, as in leasing.md. Turning straight back after
  undocking is no trip.
- **Two ways to hold a craft:** *owned* (bought at its full price) or *rented* (for one trip).

## The flight office

- A clerk stands at a counter in the bay, beside the door to the ship. E at the clerk opens the office's screen.
- **Its place** (the user, 2026-12-27, of the first one, in the middle of the floor: "the positioning of the flight office
  and the door that leads nowhere is not good"; answers in
  [answers/office-place.json](../storyboards/answers/office-place.json)): the office stands at the window, its counter
  between two walls under a lit roof, and the door to the ship is in the window wall beside it. A sign on the window's
  head shows where they are from the street's door.

## The door

- The door is shut, its frame amber, while the flight is unpaid or no lander flies; E at it opens the office. Paid, the
  frame is green and it slides open to who comes near.
- Behind it a glass gangway, 36 m and about nine seconds on foot, runs to the dock on the mothership's nose. At its end
  you are aboard. **Ruling:** she lies nearer the window than before, so that it reaches her, at any size.
- **Ruling:** the lander's ladder ("Go aboard") and "Undock and fly" in the station list still take you at once.
- The screen holds everything a flight needs: the mothership and the landers (yours, or rented for this trip, one by one
  or as a package), her fuel, the lander tanks, and what is owed for damage to craft rented on the last trip. Buying a
  craft outright is also done here. **Ruling:** the bay's ship plates and the hull plinths stay, as pictures of what is
  on offer, with their prices; choosing and paying is done at the counter.
- The bottom line says what the flight costs. Paying takes money first, then offers to sell cargo at the day's price for
  the rest, as the bill screen does now.

## Before you fly

- **You cannot undock until the flight is paid.** The bay door, "Undock and fly" in the station list and E aboard open
  the office's screen while anything is unpaid. There is no "go without paying".
- What has to be paid for the flight:
  - the rent for this trip of every rented craft that will fly (the mothership, unless she is yours, and the landers
    that are not yours);
  - her fuel: the station fills her tank, and you can ask for less;
  - lander tanks, topped up to 3, and you can ask for fewer (more for cash at any time);
  - what is owed for damage to craft rented on the last trip.
- **Ruling:** a flight needs a mothership and at least one lander, each owned or rented. With none of either, the office
  offers the cheapest package.
- **Ruling:** rent is for one trip. On docking, rented craft go back to the office and stand in the bay to be rented
  again; the next flight's screen starts with the same choice as last time, so renting again is one key.

## Renting

- Every craft has a rent per trip and a price. Rented craft cannot be fitted with parts or steps.
- **Packages:** a few ready-made flights at one price, a little less than their parts:
  - Mothership + basic lander (the start);
  - Mothership + hauler;
  - Freighter + 2 haulers;
  - Carrier + crew ship + 2 haulers.
  **Ruling:** a package is 10% under its parts' rents. A package with a craft you own leaves that craft out and is not
  offered as a package.
- Each craft can also be rented on its own.
- A bigger mothership (freighter, carrier) can be rented for a trip while yours stays at the station.
- **Ruling:** changing at the dock to a smaller mothership is never refused: what her stores hold over the new hold goes
  to the station's storehouse, and the station buys back the fuel over the new tank at its fuel price. A note says both.

## Buying

- Buying costs the full price. There is no lease to own and no buy-out.
- **Ruling:** buying another mothership while you own one trades yours in for half its price, never more than you paid
  into her (as now). Her steps stay yours on any hull.

## Damage to a rented craft

- A bent leg is billed at 5% of the craft's price; a wreck at a third of its price, and the wreck goes back. It is paid
  at the office before the next flight, with the rest.
- **Ruling:** a leg is billed when it goes from whole to bent; a hard landing on a leg already bent bills nothing more.

## The start

- A new journey owns no ships. **Ruling:** its first flight (the start package, her fuel and 3 lander tanks) is paid
  for it; from the second flight you pay. Start money is as now.

## The end

- **You are done when you cannot pay for the cheapest flight**, even after selling the cargo in her hold, the lander's
  load and the storehouse. The cheapest flight is: the cheapest way to have a mothership and a lander (your own, or the
  cheapest rents), plus the fuel for a round trip to the nearest world, plus one lander tank. The journey ends with
  "Out of money: no flight can be paid for".
- **Ruling:** this is checked at the office, and on docking.
- **A wreck** (the user, 2026-12-27) kills its pilot, and the office sends no lander by itself. With no other aboard, she
  goes back to the station, where one is rented or bought at the counter. Only then, when no flight can be paid for, or
  when nobody of the crew is left, is the journey over.

## Prices

- **The mothership is not cheaper:** 40,000 cr, and her steps as they were before leasing. **Ruling:** the freighter is
  90,000 cr and the carrier 140,000 cr (their prices before the balance pass).
- Landers keep their prices: basic 2,000, scout 3,300, crew ship 5,300, hauler 8,000.
- **Ruling:** rents are set from measured earnings per trip (the balance test stays). The start package's rent plus a
  trip's fuel and tanks leaves at least half of what a basic trip brings, so buying the basic lander takes a handful of
  trips and the mothership a long effort. The other rents scale with each craft's price. **Ruling (plan):** landers rent at 3.5% of their price and motherships at 0.725% of theirs, so a mothership rents for about 4 basic landers though she costs 20; at 3.5% her rent alone would eat a basic trip's earnings.

## Saves

- **Ruling:** journeys saved with the lender (the leasing build): leases to own become owned, debt and misses are
  cleared, rentals end and stand as the next flight's unpaid choice. Older journeys own their ships as before.
- What a save keeps: rented craft and their package for the next flight's choice, damage owed, her fuel and the lander
  tanks.

## What goes

The lender, the bill drawn on docking, debt, interest, misses, seizure, the loss by the lender, lease to own, buy-out,
the lender's desk and the corner line about the next bill. **Ruling:** the corner line becomes "Flight paid" or
"Pay for the flight at the office" in the bay, and nothing on the planet.
