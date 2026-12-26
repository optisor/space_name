# Leasing

> **Superseded on 2026-12-26 by [flight-office.md](flight-office.md):** no lender, no lease to own, no debt. What follows is the first design, kept for its history.

The user's answers are in [docs/storyboards/answers/leasing.json](../storyboards/answers/leasing.json) (storyboard
[leasing-mockup.html](../storyboards/leasing-mockup.html), 2026-12-26). This follows them; the rulings made where they
left something open are marked **Ruling**.

## Answers this follows

| Question | Answer |
|---|---|
| How you pay | A bill at the station. Each time you are back you pay it before you can start the next trip. Fuel for the mothership and the lander is bought too |
| If you can't pay | Debt grows, then they take the ship. They take your cargo at below-market rates; if it keeps going you lose the game |
| Bigger shuttles | Everything rented is per trip; there is also a lease to own. Prices such that buying the lander or the mothership takes a significant effort; any damage to a rented craft is yours to pay |
| Buying out | Buying costs the full price; what was paid on a lease does not count |
| What can be leased | Shuttles and bigger motherships |
| How long to pay off the start | Medium: about 5 hours of play |
| The present journey | Starts owing too |

## Words

- **A trip** runs from undocking at the station to docking there again. Orbit, flying down and back up, a reload while
  flying and the tug's tow are all inside one trip.
- **The lender** owns what you lease and rent. One lender for everything.
- **Three ways to hold a craft:** *owned* (bought at full price, or a lease to own paid off), *leased to own* (a fee per
  trip for a fixed number of trips, then it is yours), *rented* (a fee per trip, handed back at the station any time).

## The start

- A new journey starts with the mothership and the basic lander **leased to own**, no money of its own beyond the
  present start sum, and a full tank and lander fuel for the first trip.
- **Ruling:** the start is one lease-to-own contract for both, paid off in about 5 hours of play (the "medium" answer:
  the hours it takes until they are yours). Its fee per trip and number of trips are set in the balance part from
  measured earnings per trip.
- **The present journey** starts owing too: at its next dock it signs the same contract for its mothership and the
  basic lander, as if new. Shuttles it bought stay owned. **Ruling:** its mothership steps already bought stay its own
  and are not added to the debt.

## The bill

- On docking at the station, the bill is drawn up: every lease and rental fee for the trip just made, the fuel the
  station has put in, charges for damage to rented craft, interest on any debt, and a part of the debt.
- **You cannot undock until the bill is paid.** "Undock and fly" and the bay door open the bill instead. Paying takes
  money first, then offers to sell cargo at the day's price to cover the rest.
- **Ruling, so the game never locks:** when money and cargo cannot cover it, you may still go: what is unpaid becomes
  debt and counts as a missed payment.
- The bill is shown as a thing at the station (a lender's desk in the bay), and in the station list.
- A line in the corner says what the next bill will be and that it is due at the station; in the bay it says it is due
  now.

## Debt and losing

- **Ruling:** debt carries 5% interest per trip.
- **On a missed payment** the lender takes cargo at the next dock (the hold, the lander's load and the storehouse) and
  sells it at 60% of the day's price against the debt. **Ruling:** 60%.
- **Ruling:** three missed payments in a row, with the debt still not cleared, and the lender takes the mothership: the
  journey is over ("The lender took the mothership"). A payment that clears what is due ends the run of misses.
- The corner line turns red after a miss and says how many are left.

## Fuel

- **The mothership's tank** is no longer filled free at the station. The station sells fuel by the tonne; the bill
  counts what was put in. **Ruling:** it fills her tank by itself on docking and puts it on the bill, so you never leave
  short by mistake; you can ask for less.
- **The lander's fuel** is bought at the station as lander tanks kept aboard the mothership. A shuttle is refilled from
  them when it is back aboard her; with none left it is not refilled. **Ruling:** this replaces the free refill on
  leaving a planet.
- Water turned to fuel aboard her stays free: mining your own fuel is the way to cut the bill.
- The tug still tows you home free.

## Shuttles and motherships for lease

- **Every craft in the bay** shows three prices: rent per trip, lease to own per trip (and for how many trips), and buy.
- **Rented:** handed back at the station any time. Damage done to it is on the next bill: a bent leg's mending, and a
  wreck at the rebuild price (a third of its price, parts included). **Ruling:** a wrecked rental is handed back on the
  bill; you do not keep the wreck.
- **Leased to own:** damage is yours to mend as for an owned ship; stopping the lease hands it back and nothing paid
  counts.
- **Bought:** the full price, whatever was paid on a lease.
- **Bigger motherships**, bought, leased to own or rented: **Ruling:** two of them, a freighter (bigger hold and tank,
  more bay places) and a carrier (more bay places still), drawn from the present mothership, larger. Taking one hands
  yours back. If yours is owned, its value counts toward the new one.

## Prices

- **Ruling:** the shuttles keep their present buy prices only if they meet "a significant effort" against measured
  earnings per trip; the balance part sets every price from those earnings. Targets:
  - the start's lease to own is paid off in about 5 hours of play;
  - buying a basic lander outright takes several trips' profit;
  - the mothership costs many times a lander;
  - renting a hauler for one trip pays for itself only on a big haul.
- Everything is in `src/data/tuning.ts` and `src/data/ships.ts`, to be adjusted after the user plays it.

## Parts of the work

1. The lender: contracts, the bill drawn up on docking, the gate at undocking, paying, debt, interest, seizure,
   losing, the corner line, saves, and the present journey signing at its next dock.
2. Fuel bought: the mothership's tank and the lander's tanks.
3. Shuttles rented, leased to own or bought in the bay; damage charges.
4. Bigger motherships.
5. Balance: earnings per trip measured, prices set, a test that the start pays off in about 5 hours.

## Tests

- The bill adds up: fees, fuel, damage, interest; money and cargo through paying, debt and seizure; the same after a
  reload.
- You can always leave the station: with no money and no cargo the bill becomes debt.
- Three misses end the journey; a full payment resets the count.
- The present journey signs once and keeps its bought shuttles and mothership steps.
- A rented ship's damage reaches the bill even after its state is renewed.
