# Ships and money

Date: 2026-12-24
Status: all five parts built 2026-12-24 (flight part 5)
Storyboard: [ships-mockup.html](../storyboards/ships-mockup.html), answers in
[ships.json](../storyboards/answers/ships.json). Builds on [flight.md](flight.md) and [space-flight.md](space-flight.md).

You sell what you dig at the station, and buy ships, parts, tools and machines with the money.

## Answers this follows

| Question | Answer |
|---|---|
| Where | At a trade post in space. That is the station |
| Prices | They fall as you sell, then recover. The user: take them "from real commodity trading, day by day" |
| Shuttles | Scout 10 t, basic 40 t, crew ship 30 t and four people, hauler 120 t. "Also, motherships can be upgraded" |
| How many | "As many as the mothership allows to store"; one flies at a time |
| Upgrades | Engine, tank, legs and hold, three steps each, seen on the ship; steering help is a part too |
| A wreck | A third of its price brings it back. "If you can't operate you lost the game" |
| The shop | You walk round the ships, on foot |
| What costs money | A fresh start: everything has a price. The present journey keeps what it has |

Everything the answers don't settle is a ruling, open to change.

## Prices

- **Real where there is one.** World Bank Commodity Price Data (the Pink Sheet), monthly from 1960, CC BY 4.0, credited in
  the game. It has iron ore, aluminium, potash, copper, nickel, tin, silver, gold, platinum and natural gas.
- **Day by day.** No free source of daily prices was found that clearly lets us copy them into the project. The real
  monthly prices are the fixed points; the days between are filled in by the game, the same way every time.
- **The other ores** have no real series there. Each follows its nearest relative, more or less strongly.
- **Shape real, level the game's.** A real tonne of gold is worth a million times a tonne of iron, which would make all
  else pointless. So the ore's worth in the game (4, 12, 60) is multiplied by how its real price stands against its own
  average of the five years before, kept between half and double.
- **Selling pushes it down**, tonne by tonne; it recovers over some hours of play. Splitting a load gains nothing.
- **Time.** One trading day is five minutes of play. A new journey begins at a month of its own.

## Losing

- **Shuttle wrecked:** another of yours can fly at once. The wrecked one comes back for a third of its price, parts and
  all. A new ship costs its full price.
- **The journey is over** when you cannot go on: nobody is alive; or the mothership is lost; (until 2026-12-27) no shuttle
  was left and none could be paid for. Now that ends nothing by itself: see "A crash" below.
- This replaces two older rules: the free basic lander after a wreck, and going back to the last safe place when the
  mothership falls onto a world.
- A journey from before this feature is copied aside once before the new rules touch it.

## A fresh start

- A new journey has the simplest gear, one small kit and no money. The kit is enough to dig, fill a hold and sell it.
- Machines are bought at the station and wait aboard. They belong to the journey, not to a base: what you take back at
  one base can be built at another.
- The present journey keeps its machines, gear, mule jets, the basic shuttle and each base's kit.
- "Free building" in the debug panel is off unless switched on.

## The mothership

Steps bought at the station: hold (400 t and up), tank, engine, and bay places for shuttles.

## The bay, on foot

- Docked, you walk in the bay: your shuttles stand there, and the ones for sale. E at a ship or one of its parts buys.
- A desk with a screen sells ore; a rack sells gear; crates sell machines. All of them are shown as things, not lists.

## Parts of the work

1. Prices and the market; selling at the station; money in the save.
2. Shuttles: four models that fly, parts, picking one, the wreck rule.
3. Prices for gear and machines, the fresh start, losing.
4. The mothership's steps.
5. The bay on foot.

## Settled while building

- **The losing rule** was approved by the user on 2026-12-24, as written above.
- **A crash** (the user, 2026-12-27: "it has to be negative and not another lander just lands"): the pilot dies, whatever
  the speed and the seats. Nothing is bought or sold for you. With another whole shuttle aboard, the next of the crew may
  fly it down. With none there is no way down to any world: she goes to the station, where one is rented, leased, bought
  or mended. With nobody left the journey is over.
- **The present journey:** its bases use their own kits first, then what is bought. It is given the small kit too.
- **A bigger hold alone** may leave too little fuel for the farthest world when full. The tank step answers that, and the
  tug is still there.
- **Her bay** begins with two places; each step adds one. Wrecks take no place.
- **The bay** has rings on the parts of your ships that can be bettered, on the side turned to you. Gear bought goes into
  the shuttle's locker. The desk opens the station's screen, where ore is sold.

## Tests

- Selling in one go and in many small loads brings the same; a price recovers; it is the same after a reload.
- Money and cargo add up through every sale, purchase, wreck and save.
- A test pilot lands every shuttle, empty and full, on all seven worlds, and gets back up.
- From nothing, a new journey can always earn its first purchase.
- The present journey opens with everything in it.
