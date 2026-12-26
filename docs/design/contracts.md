# Contracts

Date: 2026-12-24
Status: built (2026-12-24)
Storyboard: [contracts-mockup.html](../storyboards/contracts-mockup.html), answers in
[contracts.json](../storyboards/answers/contracts.json). Builds on [ships-and-money.md](ships-and-money.md) and
[space-flight.md](space-flight.md).

Others at the station have work for you: bring goods, build something, fetch what they lost. They pay better than the
market.

## Answers this follows

| Question | Answer |
|---|---|
| Where | A board in the station's bay. The user: "I want to expend the station to the point were i can walk around it and interact with npcs" |
| Kinds | Goods, building, and rescue |
| Time | Plenty of it; late work pays less, never nothing |
| Stars | On time fills a part of the next one, giving up takes two parts; more stars open bigger, better paid work |
| At once | Up to three, "as long as they are all on the same planet" (building and rescue; goods since come from anywhere) |
| Pay | Mostly money, now and then a thing |

People and more rooms are a later feature. Everything the answers don't settle is a ruling, open to change.

## The board

- It hangs in the trading post, on the right as you come in: eight cards. What you have taken on hangs across from it,
  three places and your stars. (Until 2026-12-25 it was in the bay.)
- A card is a picture: the thing, how much, the pay, the time and the stars it needs. It never says where: "a customer
  does not care where it comes from".
- E opens a card, as below.
- Each place gets a new card every hour of play, not all at the same moment. The cards follow from the journey and its
  clock alone, so they are the same after a reload.
- The first place always has one load of common ore that lies on the surface of a near world. When it is taken, a
  new one hangs there at once. So there is always work for someone with nothing.
- Half of the cards name the same world for some hours, or three at once on one world would hardly ever come together.

## Opening a card

The user, 2026-12-25: "when I select a contract it needs to open to show me more details and as me if i want to take it".

- It shows who asks and why, all they need with pictures and how much of it you have, the time, the pay and the stars.
  Then it asks: yes, or not now.
- Goods name no world, here or anywhere else. Building and rescue say where, for they cannot be done without it.
- One of yours opens too: hand it over, or give it up, which asks once more.
- Goods come from any world, so they do not count for "all on one world". They are on your list wherever you are.

## Goods

The user, 2026-12-25: "a contract cannot be less then one full cargo haule of the mothership... we will call it a "load" ...
as in one load of water is the full cargo hold of the mathership (in its basic configuration)".

- **Goods are asked for by the load, in whole loads.** One load is the mothership's hold as she was built, 400 t. A
  bigger hold does not change what a load is; it carries more of them at once.
- Cards say "1 load of water". Opened, they give the tonnes too. It need not come in one trip.
- A full hold is a load, though the last lump did not fit: up to 1% may be missing.
- Common ore and made blocks: one load, two from three stars, three at five. Uncommon ore from two stars, two loads from
  four. Rare ore, one load, from four stars: a load of it is worth 30,000 cr and more.
- Building and rescue are not cargo, so they are not in loads. Nor are favours to people, which are their own stories, nor
  what the machine deck asks for. Work taken before this rule stays as it was.
- **Clean ice is water.** Ice and ice crust blocks count at their full weight, as water ore does, and go first when it is
  handed over. Salt-stained ice, ammonia ice, clathrate and icy rock do not count (the user, 2026-12-25).
- Ore, bricks, glass or cut stone. Hand them over from her hold or the station's store; what you had before counts.
- Only what the world really has. Every world was measured: ore within 12 m of the surface may be on any card, ore
  deeper down or rarely found only on those from four stars.
- The two gas giants have next to no ore near the surface, so their goods are bricks and glass.

## Building

- **A solar field:** panels and batteries within 20 m of a marked place, joined by wires.
- **A lit pad:** a square of level ground with pole lamps that burn. Level is within 25 cm over the whole square.
- It is made of your own machines. When it is done, what stands within the mark is the client's: it stays, and cannot be
  taken back or moved.

## Rescue

- **A wreck's cargo:** ore from a wreck at a marked place, brought to the station. You must have been at the wreck. The
  cargo is ordinary ore: should you lose it, as much of the same will do.
- **A stranded miner:** E and they walk after you; E again beside the mule and they ride on it. Near the shuttle they
  climb in. They need no seat, or the first shuttle could not fetch them.
- A crash never kills the miner: they wait at the wreck. When the pilot who led them dies, they wait where they are.

## Time, pay and stars

- Time runs on the journey's clock: two hours, more for a far world and for much work, and four more for each load. A trip there and back takes 10 to
  20 minutes.
- Late, the pay falls evenly to half over as long again, and stays there.
- **Goods** pay a third over the day's price before your own sales, plus a fee for the trip. **Building** pays a third
  over the machines' price, plus a fee. **Rescue** pays a fee.
- **Why a fee:** from when goods were a few tonnes and a third over alone was less than the trip is worth. The fee grows with the stars: 60, 120, 250, 500, 1,000, 2,000 cr.
- **A thing instead of money** on about one card in six: gear, machines, or a part for the shuttle that flies. Late, or
  when that shuttle cannot take the part, its worth is paid in money by the same rule.
- Stars go from 0 to 5 and are earned part by part (the user, 2026-12-26: "one star per contract is way too much"; the
  first easy, the fifth "a none trivial investment of effort"). They take 2, 4, 7, 11 and 16 contracts on time, 40 in all.
  Late adds nothing. Giving up takes two parts, out of the star before when the next one has fewer.
- The board shows the next star filling, and an opened contract says what it adds and what giving it up costs. A journey
  from before keeps its stars; its next one starts empty.

## Seeing it

- In the bay on the board; at the station and in orbit as pictures with progress and time left; on the map of the world
  as a mark; on the ground as an arrow, a marker, and a line with progress and time.

## Parts of the work

1. The work itself, apart from any picture: cards, taking, time, pay, stars, the save.
2. The board in the bay; goods.
3. Building.
4. Rescue.
5. Seeing it in orbit and on the ground.

## Tests

- Every card ever shown can be done; a new journey always has one it can do.
- Three at most, all on one world; pay over time; stars.
- Goods are never lost or counted twice.
- A building is seen when it stands, and stays.
- Both rescues, with a crash and a death on the way.
- Save and reload in every state; a save from before has an empty record.

## Settled while building

- What becomes the client's: the panels, batteries, poles and lamps inside the mark (20 m round a solar field, 25 m round
  a pad). Other machines there stay yours. The client's cannot be taken back or moved.
- A panel between two masts lets no wire through. When everything stands but is not joined, the work's line says that a
  power pole joins them.
- A machine may stand up to 150 m from the shuttle, as before. The map lands you 34 to 60 m from a mark, so land at the
  one you want to build at; two marks may be too far apart for one landing.
- A new journey has one panel and one battery, enough for the first solar field, and no lamps. A first pad needs lamps
  bought at the station.
- The miner has no weight on the mule. If you board first, they walk on to the shuttle. Taking off without them leaves
  them waiting where they stand.
- A miner who was in a cave when the game was left stands on the ground above it afterwards.
- The wreck of work that is handed over or given up is gone the next time that world is opened.
- A world missing from the table in `src/data/worlds.ts` gets no cards.
