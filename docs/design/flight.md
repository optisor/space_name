# Flight: down, up and home to the mothership

You fly the lander yourself: down from the mothership to any flat enough place, and back up with what you dug. One
mothership and one crew join everything you have built. Bases keep working while you are away.

Storyboard: [docs/storyboards/flight-mockup.html](../storyboards/flight-mockup.html), answers in
[docs/storyboards/answers/flight.json](../storyboards/answers/flight.json):

- the view: behind the ship and from the seat, V switches (A);
- steering help: none (C);
- setting down: anywhere flat enough (A);
- what flying joins: one journey through everything (A);
- a base while you are away: everything keeps working (C);
- fuel: "A and B". Read as: a full tank is enough for down and up, the mothership fills it, **and** you can make your own
  at a base. If you burn it all and can't make any, you are stranded until help comes;
- hitting the ground: it depends how hard (A);
- added by the user: several types of ship. You start with a basic one, and buy and upgrade.

Everything below that the answers don't settle is a ruling, open to change. This replaces sections 5.5 and 5.10 of the
[first design](space-mining-game.md), and "each landing zone is its own run" in
[back-and-landing.md](back-and-landing.md).

## Parts

Each part is played and shown before the next starts.

| Part | What it adds |
|---|---|
| 1 | Flying: take off, fly, land or crash, on the planet you are on. Both views, the instruments, the fuel tank |
| 2 | The mothership, docking, and one journey: your present games brought together |
| 3 | Bases keep working while you are away |
| 4 | The fuel maker, being stranded, repairs |
| 5 | Ship types, buying and upgrading. It needs money and selling, so it gets its own storyboard first |

## Flying (part 1)

- **Taking off.** Aboard, hold Space. The first push asks nothing; the hatch and the loading port close by themselves.
- **Controls.** Space: engine. W and S tilt forward and back, A and D left and right, Q and E turn. The mouse looks
  around. V switches the view.
- **No help.** The ship stays tilted until you tilt it back. Letting go of a key only stops the turning.
- **Forces.** Gravity, the engine along the ship's own up, and the wind of the world and its weather now. The engine is
  set for each world, 2.4 times its gravity and at least 5 m/s², for an empty ship.
- **Weight.** The hold counts at its real mass. A full one (40 t) leaves about 1.4 times gravity: it climbs and stops
  slowly. It never becomes too heavy to lift.
- **The tank.** A careful trip down and up with a half-full hold uses about 60 % of it.
- **Instruments.** Height, speed down and sideways, tilt, ground slope, fuel, and an arrow to the nearest beacon and your
  bases. Green is safe to land. Behind the ship they are on the screen; in the seat, on the middle cockpit screens too.
- **Near the ground.** The ship's shadow, a ring where it will touch down, and dust blown away by the engine.

### Settled while building part 1

- The ship leans 60° at most. It feels about a fifth of the wind, less when loaded, and a little drag on worlds with air.
- Until docking exists (part 2), getting away fills the tank and mends the legs, and the map opens. Flying past the edge of
  the surveyed land also counts as away, with a warning 150 m before it.
- The mule stays where it is when you take off.
- A game left in the air comes back on the ground it rose from, or at the start of the way down.
- A bent leg is mended on foot: hold E at it, 20 s with one of the lander's two repair kits, 60 s without.
- A wreck you have emptied is cleared away, so it cannot block a base's mark for good.
- After a wreck the next lander takes 30 s. It comes to a free mark within 400 m, else to the flattest clear ground near by.

### Settled while building part 2

- The player picks which old game to go on from: the one played last was never stored. That game's lander keeps its hold
  and locker; the others' go to the stores. The dead stay where they lie. If nobody is alive anywhere, a new crew of two
  takes over and every base is kept.
- Past 1,024 loose things on one planet, the oldest go to the mothership's stores. Nothing is lost.
- A new journey starts aboard the mothership with a crew of two.
- Each base keeps its own mule. At a place with nothing built, the mule goes back into the ship when you leave.
- The builder is unloaded at once only at a planet's first place, elsewhere once something is built there.
- Docking also fills the power reserve and the suit.
- The place the ship stands at stays the place you are at, with nothing built there too.

### Settled while building part 3

- A base is run through its time away in small pieces between pictures, so nothing stutters. A minute in which nothing
  changes lets it skip ten.

### Settled while building part 4

- The fuel maker has a tank of its own: 400 kg, about 25 minutes of play at 5 kW. It fills it with no ship there, and its
  hose fills a ship within 15 m.
- Called fuel lands 35 to 95 m away and is fetched on foot: E at the canister, then it pours in once you are back aboard.
- The call works whenever the tank is too low to get up, with a fuel maker near by too.

## Touching down

| | Down | Sideways | Tilt | What happens |
|---|---|---|---|---|
| Safe | to 3.5 m/s | to 2.5 m/s | to 14° | Landed |
| Hard | to 6.5 m/s | to 4.5 m/s | to 25° | A leg bends. It must be repaired before the next takeoff |
| Wreck | over that | over that | over that, or ground over 22° | The ship is lost, the cargo lies around it |

- **The pilot** dies in a wreck, always and for good (the user, 2026-12-27; before, one walked out of a slow one).
- **After a wreck** no lander comes by itself. The next of the crew is aboard the mothership: they fly another lander
  down if she has one, or take her to the station for one. The wreck and what it carried stay.
- **On your base.** The engine harms nothing you built. Touching a building counts as hitting the ground.
- **The mark.** The place where a base's first lander stood is marked. Set down within 3 m of its middle and the ship is
  drawn onto it, so the loading port meets your belts again. Elsewhere those belts stop short of the port.
- **Away from a base** you can start a new one: building is allowed within 150 m of where the ship stands, or of a base's
  mark.

## Up, and the mothership (parts 1 and 2)

- **Escape.** At 600 m above the ground, climbing at 20 m/s or more, you are away.
- **Docking** plays by itself, about 8 s, and any key skips it. The hold goes into the mothership's stores, the tank and
  the ship's air are filled, legs are mended.
- **On the mothership** you get one screen: the planets, the map of the chosen one with its landing zones and your
  bases, the stores, and what to load. Walking around inside her is for later.
- **Going down** starts 600 m up and about 500 m from the place you chose. It takes about a minute and a half.
- **In part 1** there is no mothership yet: past escape, a small screen lets you choose where on this planet to come down.

## One journey (part 2)

- **One crew, one mothership, one clock.** Ore, gear and people go where you take them. A base stays where you built it.
- **The ground is saved once per planet**, with every base on it.
- **Your present games** become one, once, on the first start:
  - every base, tower, hole, mule and dropped thing stays where it is;
  - what is in each lander's hold and locker goes to the mothership's stores;
  - everyone alive joins the one crew;
  - you continue on the ground at the game you played last;
  - the old saves are kept untouched beside the new one.
- **Leaving the game** in flight: you come back at the start of that descent, or on the ground you took off from.
- **The end:** when the last crew member dies, the journey is over. You can start a new one, from nothing.

## A base while you are away (part 3)

- **Everything works:** power by day and night, water and oxygen, reactors, arms, belts, the builder, the fork, the
  yards. A queue of bricks is done when you come back, and stacked.
- **How.** Time away is counted, and the base's own machines are run through it, quickly, while you fly down. It is the
  same code as when you stand there, so nothing can come out differently. Measured on a small base with a yard, a builder
  and two belts: about 2 s of work for an hour away.
- **Longer absences.** At most 8 hours of play are run through; a base that has gone quiet is skipped ahead.
- **Only while you play.** Time with the game closed doesn't count, as now.
- **Weather and sky** move on. Falling rocks and storms don't harm a base you aren't at.
- **Not finished in time?** The rest runs on while you walk out, before the arms start moving in view.

## Fuel (parts 1 and 4)

- **The mothership** fills the tank.
- **A fuel maker**, a new machine: water and power in, fuel out, into a ship standing within reach of its hose. One in the
  kit.
- **Stranded.** With too little fuel to get up, the ship says so before you try. With no fuel maker or no water, you can
  call the mothership for a drop: enough for the way up, 20 minutes later, somewhere within 100 m.
- **Repairs.** A bent leg is mended by holding E at it for 20 s with a repair kit. Two are in every lander.

## Ships (part 5)

Storyboard: [docs/storyboards/ships-mockup.html](../storyboards/ships-mockup.html).

- From part 1 on, a ship is a row in a table: engine, tank, hold, legs, weight, look. So more ships need no new flying.
- Ideas for its storyboard: a heavy hauler, a small fast scout, a ship with four seats. Upgrades to engine, tank, legs and
  hold. The steering help you turned down could be an upgrade to buy.

## Risks

- **Seeing far.** From the air you see the edge of the 4 km map and the flat ground past it. Part 1 must make that edge
  look like more land.
- **Speed.** Ground must load as fast as you fly over it, at 60 pictures a second, with no stutter.
- **Your saves.** Bringing the games together is tested on copies of real saves first.

## Tests

- **Flight:** a test pilot lands safely on every world, empty and full, in wind, and gets back up on the fuel promised.
  Each limit in the table is checked on both sides.
- **No loss:** cargo in hold, wreck, stores and on the ground adds up through every trip and every save.
- **Joining games:** any set of old saves gives one journey with everything in it; doing it twice changes nothing.
- **Away:** an hour away gives the same base as an hour stood beside it.
- **In the running game, on a real graphics card:** a full trip on all five worlds.
