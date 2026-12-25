# The station on foot, and its people

Date: 2026-12-24
Status: all five parts built on branch `station`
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
- Signs and a map by the bay's door say what is where. Every door leads somewhere ([station rooms](station-rooms.md)).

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
  benches on the left, the mothership's five on the right, with prices. E at the mechanic lays out the parts of
  another of your shuttles; the one they are for hangs in light over the middle.
- **Counters never shut:** the trader and the mechanic keep hours, the scales and the benches do not.
- **The station's clock** is the journey's; a journey begins at 09:00. Time goes by while you walk there, second by
  second, as on the ground (before, it stood still in the bay). Lamps are lower from ten in the evening to six.
- **The bed** lets eight hours pass, which is safe: bases run through them when you next come by (eight hours at most,
  as after a flight), prices and the board go by the clock. Work that would run out is asked about first.
- **Homes** are two halls with a lift at the end, by which people come and go; eight doors in each ([station rooms](station-rooms.md)).
- **Signs** are boards that stay as they hang; none turns to you. Names are shown on the plate below, not in the air.
- **The crowd** (`crowd.ts`, `data/people.ts`): 15 named and 65 others, 26 out at night. Who comes no nearer to where
  they go for 3 s walks through what holds them; who has nowhere to step lets you through after a moment.

Talking (part 3):

- **Written as data** in `data/talk/`; `types.ts` says how. `game/talk.ts` runs it, `talkHost.ts` joins it to the game,
  `memory.ts` keeps the named facts, saved with the journey.
- **A visit** begins when you come to the station after being away, or wake in your bed. Greetings, news and small
  things to ask go by visits, so nothing is said twice within one.
- **Left in the middle,** a conversation goes on there the next time. If what it waited for is gone, as ore that was
  sold, it is told again when there is some.
- **News** are true of this journey: prices, ore, weather, cards. A forecast is wrong about one time in eight.
- **The trader and the mechanic** talk first; "I have something to sell" opens the scales, the benches stay open to all.

Crew, clinic, your room (part 4):

- **You** at the station are the one of the crew who goes down next; the others stand at the bay's window. Who goes
  down is chosen on the mothership's screen, above the shuttles.
- **Six at most.** For hire: one at a time on each of four seats in the bar, the better ones once you have stars and
  hired the first of their trade. Two more come only by stories: Pip and Sami.
- **Trades,** by level: a pilot rights the ship at 0.4 or 0.75 a second with no hand on the keys (bought steering help
  does 1.6); a miner carries 1.25 or 1.4 times as much; a digger's laser is 1.25 or 1.5 times as fast; a medic mends
  one person in 3 or 1.5 hours. The first three count for whoever goes down, a medic wherever they are.
- **Hurt:** after a crash one walks away from, and after half of the time one can live without air. They carry 0.7
  times as much and use 1.3 times the air. The clinic takes 120 cr for each.
- **The wall:** the worlds you landed on, your stars, the names of those who died, and a keepsake of each story that
  shows how it ended.

The stories (part 5):

- **Six:** Oskar and the tin box, Pip's wings, Dr Aziz's shelter, Rui's six strings, Edda's tree, Viktor and card 1184.
  Each takes four to seven meetings, a visit or more between two, and has three ends. Others have a part in them:
  Ilse, Juno, Nia, Lena, Mara, Hal, Amina, Sami.
- **A no is never the end** of a story: what was refused or given back can be asked for again.
- **Work of a story** (`data/stories.ts`) uses the contracts' kinds but is apart from the board: it takes none of the
  three places, may lie on another world, has no time, no star and no pay on paper. It shows on your lists as "No
  hurry", and is handed over in the conversation, not at the board. Given back, it stays as you left it.
- **What they change:** the clinic is free or half price after the shelter; Oskar may leave the bar; Pip and Sami may
  join the crew for nothing; what you tell Nia changes how Viktor's story ends.
- **Every story can be finished without money.**

## Parts of the work

1. The street, its rooms and doors; walking from the bay all the way round; docking into the bay, the quick list.
2. The crowd.
3. Talking: people, memory, news; the trader and the mechanic at work.
4. Crew: names, hiring, trades, who goes down, hurt, the clinic, your room.
5. The six stories.

## Tests

- Every place can be walked to; nobody gets stuck, neither you nor the crowd; the street closes on itself.
- Every conversation can be left and ended; no reply leads nowhere; each story can be finished from
  wherever any choice leads (`tales.test.ts` walks all of it).
- What is remembered is the same after a reload; what is promised is noticed when done, and not before.
- Each trade does what it says; crew and money add up through hiring, hurt, death and saves.
- Older journeys open, their crew named, nothing lost.
- On a real graphics card: the frame rate with the whole crowd in sight.
