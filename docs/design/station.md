# The station on foot, and its people

Date: 2026-12-24
Status: parts 1 and 2 built on branch `station`; parts 3 to 5 designed
Storyboard: [station-mockup.html](../storyboards/station-mockup.html), answers in
[station.json](../storyboards/answers/station.json). Builds on [ships-and-money.md](ships-and-money.md) (the bay) and
[contracts.md](contracts.md) (the work, whose cards people can hand out too).

You step off your ship into a station where people live. You walk round it, talk to them, and they remember you.

## Answers this follows

| Question | Answer |
|---|---|
| Inside | One round street, the ring seen from outside |
| Places | Bay, trade, workshop, bar, a clinic and your own room |
| Talking | Real conversations: they remember what you said and did, and stories grow from it |
| Crew | Can be hired, and each is good at something |
| How full | A crowd |
| Docking | You step out into the bay; a key opens a quick list |

Everything the answers don't settle is a ruling, open to change.

## The street

- It is the ring of the station model: about 290 m round, 8 m wide. The floor rises ahead and behind. A walk round takes
  a little over a minute, a run 40 s.
- Rooms open left and right through real doorways, with a sign over each. The bay is one of them. Windows look out at
  the stars, which turn slowly, for the ring turns.
- Signs and a map by the bay's door say what is where. Doors that lead nowhere yet are shut and say so.

## The places

- **Bay:** as now: ships, gear, machines, the board of work.
- **Trade:** the trader buys ore and goods at the day's prices. The bay's desk stays.
- **Workshop:** the mechanic's shop for ship parts and the mothership's steps, the same offers as in the bay.
- **Bar:** people with time to talk, crew for hire, work that is not on the board.
- **Clinic:** treats hurt crew for money.
- **Your room:** a bed that lets hours pass, a window, and a wall that fills with what you have done: stars, worlds
  landed on, stories finished.

## Talking

- E at someone begins. You see their face, what they say, and up to four replies. Esc ends it at any time.
- **They remember:** what you answered, what you promised and whether you did it, and what happened to you: a wreck, a
  death, a big sale, a world you landed on. A line that knows this comes before one that doesn't.
- **Stories:** six people have one of their own, four to six meetings long, with real choices. What you choose changes
  what comes next, for them and sometimes for another. Some of it is work on the worlds, made with the contracts' kinds.
- **Everyone else** with a name has a job, an opinion and news: true tips about ore, prices and weather, taken from the
  game as it is. What they say is right, except that a forecast can be wrong, as on the ground.
- All text is written by hand and kept as data, apart from the code.

## Crew

- Three or four people in the bar want work; others come with time. Each has a name, a face, a trade and a price.
- Trades: a **pilot** (rights the ship a little by itself), a **miner** (carries more), a **digger** (the laser works
  faster), a **medic** (mends the hurt aboard, slowly, for nothing). Better ones cost more.
- You choose who goes down with the shuttle, on the mothership's screen, as you choose the shuttle.
- Those you began with have no trade. They get names and faces.
- **Hurt:** who walks away from a crash, or was nearly out of air, is hurt: they carry less and tire sooner until the
  clinic, or a medic, has mended them.
- **Losing** stays as it is: with nobody alive there is nobody to hire.

## The crowd

- About eighty people on the street and in the rooms, fewer in the station's night. They walk, sit, lean, work and talk
  to each other, and step out of your way.
- About fifteen have names and always the same places and hours. The others nod or say a word, no more.
- Those far off are drawn simply and all at once. It must hold the frame rate the bay has now; if it does not, there
  are fewer of them, not a slower game.

## Docking

- After the docking film you stand in the bay beside your ship. No screen comes first.
- **Tab** opens the quick list: the docked screen of today, with selling, loading, the tank and "Undock and fly".
- On foot you leave by your ship's door in the bay.

## Settled while building

Parts 1 and 2. Rulings, open to change:

- **One flat plan:** all logic is on a flat map in the bay's own frame (`stationPlan.ts`): x along the ring, z across.
  Only the picture is bent. A room is flat and level with its door; the street follows the ring. The rooms, what
  stands in them, doors, signs and stalls are data (`data/station.ts`).
- **Your ship's door** is the lit ladder at the shuttle that flies next: E there undocks. Esc, once the mouse is free,
  opens the quick list as Tab does; Tab or Esc closes it again.
- **The trader's counter** opens only what can be sold. **The workshop** has no list: a shuttle's five parts lie on
  benches on the left, the mothership's four on the right, with prices. E at the mechanic lays out the parts of
  another of your shuttles; the one they are for hangs in light over the middle.
- **Counters never shut:** the trader and the mechanic keep hours, the scales and the benches do not.
- **The station's clock** is the journey's; a journey begins at 09:00. Time goes by while you walk there, second by
  second, as on the ground (before, it stood still in the bay). Lamps are lower from ten in the evening to six.
- **The bed** lets eight hours pass, which is safe: bases run through them when you next come by (eight hours at most,
  as after a flight), prices and the board go by the clock. Work that would run out is asked about first.
- **Homes** are two passages people come out of and go into; you stop at the gate. Six more doors are shut and say why.
- **Signs** are boards that stay as they hang; none turns to you. Names are shown on the plate below, not in the air.
- **The crowd** (`crowd.ts`, `data/people.ts`): 15 named and 65 others, 26 out at night. Who comes no nearer to where
  they go for 3 s walks through what holds them; who has nowhere to step lets you through after a moment.
- Until part 3, E at somebody gets one line. The wall in your room has empty frames, the clinic treats nobody.

## Parts of the work

1. The street, its rooms and doors; walking from the bay all the way round; docking into the bay, the quick list.
2. The crowd.
3. Talking: people, memory, news; the trader and the mechanic at work.
4. Crew: names, hiring, trades, who goes down, hurt, the clinic, your room.
5. The six stories.

## Tests

- Every place can be walked to; nobody gets stuck, neither you nor the crowd; the street closes on itself.
- Every conversation can be left and ended; no reply leads nowhere; each story can be finished by every choice.
- What is remembered is the same after a reload; what is promised is noticed when done, and not before.
- Each trade does what it says; crew and money add up through hiring, hurt, death and saves.
- Older journeys open, their crew named, nothing lost.
- On a real graphics card: the frame rate with the whole crowd in sight.
