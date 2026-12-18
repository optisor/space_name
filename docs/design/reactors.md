# Reactors: a 100 kW SMR, a 1000 kW reactor, and the enricher that fuels them

Two new power sources stand on the build bar: a small modular reactor (SMR) giving 100 kW, and a big reactor giving
1000 kW. Both give their power day and night and join the power lines through a pole, as a solar array does. They burn
enriched uranium fuel, which a new machine, the enricher, makes from the uranium ore you mine. Neither needs water:
their radiators shed the heat. A reactor whose radiators can't shed enough heat shuts itself down (SCRAM), and you start
it again by hand from its screen. The SMR is in the lander's kit; the big reactor arrives later.

Storyboard: [docs/storyboards/reactors-mockup.html](../storyboards/reactors-mockup.html), answers in
[docs/storyboards/answers/reactors.json](../storyboards/answers/reactors.json):

- fuel: uranium ore you mine (A), with the user's note: "feed it enriched uranium that can be enriched with a special
  machine or later purchased from dealers";
- cooling: no water, its radiators do it (B);
- overheating: it shuts down and must be restarted by hand from its screen (B);
- how you get one: the SMR now, the big one later (B).

## The pieces

| Piece | Size (x × z × height) | Power | In the starter kit |
|---|---|---|---|
| Small reactor (SMR) | 3 × 3 × 3.5 m | gives 100 kW | 1 |
| Reactor (the big one) | 16 × 8 × 8 m | gives 1000 kW | 0: it arrives later (below) |
| Enricher | 2 × 2 × 2.6 m | uses 5 kW | 1 |

- **Standing.** All three stand on four legs on the ground, like the other machines, and are placed, moved and taken
  back in build mode. The big reactor's legs stand at its corners, so on rough ground you may need to dig it level
  first (the ghost says "Too steep", as today).
- **The SMR.** A round core vessel with a domed top, a control cabinet with its screen on the −z side, and a bank of
  radiator fins on its +x half.
- **The big reactor.** A containment block with a dome on its −x end, a turbine hall in the middle with its screen on
  the −z face, and a wide field of radiator fins on its +x end. It is solid in that shape: you can't walk through it.
- **The enricher.** A box with a row of tall centrifuge tubes on top and an arm on its +x side, like the extractor's.
- **Wiring.** Both reactors are power sources. Each has a mast and socket on its +x side, as a solar array has, and
  joins the wires the same way.
- **The lit mark.** Each reactor has a light by its screen: green while it gives power, amber while its core is over its
  working heat, dark when it is shut down.

## Power

- **What they give.** A running reactor with fuel offers its rated power (100 or 1000 kW) times its "Most power"
  setting. Like a solar array, it gives only what its network uses, batteries charging included.
- **Sharing.** On a network with solar arrays and reactors, each source gives its share of what is used, by what it
  offers.
- **Machines run on reactors.** Generators, extractors and enrichers draw only from sources giving power now, not from
  batteries. That now includes running reactors, so they run at night on a reactor.

## Fuel

- **The fuel item.** Enriched fuel comes in 1 kg canisters, a hand item like a charge. You carry them in your backpack,
  on your belt or in the mule; they go in the locker, but not in the hold or a storage unit (which take only blocks and
  ore). A canister can lie on the ground.
- **Burning.** A reactor burns fuel for the energy it gives: 1 kg gives 2,400 kWh.
  - At full power, 1 kg runs the SMR for a day at the machines' rate (30 minutes of play).
  - The big reactor at full power burns ten times as fast.
  - A reactor giving nothing burns nothing.
- **Tanks.** The SMR holds 30 kg, the big reactor 100 kg.
- **Loading.** At a reactor's screen, "Load fuel" moves every fuel canister in your backpack into its tank, up to what
  it holds.
- **The first fuel.** The lander's locker starts each new run with 5 fuel canisters, enough to start the SMR and run an
  enricher from it.

## The enricher

- **What it takes.** Uranium ore: lumps of the ore whose commodity is uranium.
  - **Its arm** picks uranium lumps off the ground within reach (5 m), as the extractor's arm picks ice. Its hopper takes
    4 lumps besides the one it is working.
  - **The hold.** With its arm's hopper empty, it takes the next uranium lump from the lander's hold, as the extractor
    takes ice.
  - **Belts.** Belts feed it through the hold: a run to the loading port puts ore in the hold, which it then takes.
  - **By hand.** Drop a lump within its arm's reach.
- **What it makes.** 2 kg of fuel from each tonne of ore. An ore lump's mass already carries its grade, so rich ore
  gives more.
- **Power.** It uses up to 5 kW, and 50 kWh for each kg of fuel. At full power it makes 0.1 kg an hour at the machines'
  rate: 2.4 kg a day, enough for two SMRs at full power. On a little solar it runs slower, as the extractor does.
- **The tray.** What it makes waits in the base's fuel tray, up to 50 kg. All enrichers share one tray, as the
  extractors share the water store. When the tray is full, it stops.
- **Taking fuel.** At any enricher's screen, "Take fuel" moves whole kilograms from the tray into your backpack as
  canisters, as many as fit.

## Heat and SCRAM

- **Radiators need open sky.**
  - **Open sky.** A radiator is under open sky when nothing solid stands within 30 m straight above it: no rock, no
    placed block, no other piece.
  - **Covered radiators** still shed a quarter of their share. A reactor is covered in a room, under a roof, in a mine
    or under an overhang.
  - **The check.** The radiators are checked every 2 s, at a few points over each radiator bank: 6 on the SMR, 12 on
    the big reactor.
- **What its radiators shed.** Its rated power under open sky. With a share `open` of its radiator points under open
  sky, it sheds `rated × (open + (1 − open) × 0.25)`.
- **The core's heat.** A running core heads for `20 + 300 × given / shed` °C, easing 5% of the way each second.
  - With all it gives shed, it sits at 320 °C, its working heat.
  - A shut-down core cools toward 20 °C.
- **SCRAM.**
  - At 450 °C the reactor shuts itself down. It gives nothing and its "Run" setting turns to Shut down.
  - The HUD says "Small reactor 1 shut down: too hot (SCRAM). Start it again from its screen at 300 °C or under."
- **Restarting.** Start on its screen works once the core is at 300 °C or under. Before that it is refused with the
  reason ("Too hot to start: 412 °C; it starts at 300 °C or under"). Started with no fuel, it says "No fuel" until you
  load some.
- **So, legibly:**
  - A reactor under open sky never overheats.
  - A fully covered one overheats within seconds at full power. Set its Most power to 25% and it runs at its working
    heat for ever.
  - Its screen says how much of its radiators see the sky and what it can give safely.

## How you get one

- **The kit.** The starter kit has 1 SMR and 1 enricher, and no big reactor. With free building on (today's default),
  all three are on the bar as everything else is.
- **The big reactor arrives** once the base has made 10 kg of fuel in all. One is added to the kit, and the HUD says "A
  1000 kW reactor has arrived: it is on the build bar." It arrives once per base.
- **Dealers** (buying fuel) are later: the game has no trading yet. When they come, they will put canisters in the locker.

## The screens

Both reactors share one screen kind, as the two lifts do.

- **Reactor, world screen:** its name and settings, then its state ("Giving 64.0 kW", "No fuel", "Shut down", "SCRAM:
  too hot"), its fuel ("Fuel 12.0 / 30 kg" with a bar) and its core ("Core 320 °C").
- **Reactor, full screen:**
  - **Lines:** its state; "Giving x of y kW"; its fuel; "Lasts h:mm:ss" at what it gives now; its core; "Radiators
    n% under open sky"; when they are covered, "Safe up to z kW"; its network.
  - **Controls:** Run (Start · Shut down) and Most power (100% · 75% · 50% · 25%).
  - **A Load fuel button.**
- **Enricher, world screen:** its state ("Enriching · 5.0 kW", "No uranium ore", "Fuel tray full", "No power",
  "Switched off"), the tray ("Fuel ready 3.2 / 50 kg" with a bar) and the uranium waiting.
- **Enricher, full screen:**
  - **Lines:** those, and "Made 4.1 kg in all"; until the big reactor has arrived, also "The big reactor arrives at
    10 kg".
  - **Controls:** Power (On · Off) and Priority.
  - **A Take fuel button.**
- **The hatch screen's machine list** gains a line for each reactor and enricher.

## Saves

- **New fields.** These are saved, and older records have none of them:
  - each reactor's fuel, core heat and SCRAM;
  - the fuel tray, the hopper's fuel to make, and the fuel made in all;
  - the uranium waiting in the enrichers' arm hopper.
- **Not saved.** The radiators' open share is not saved. It starts at "open" and is checked again within 2 s.
- **Old saves load as they are.**
  - Their kit gets the starter kit's SMR and enricher, less any placed, as it did for the earlier kinds. It gets no
    big reactor.
  - Their lockers get no fuel: their first fuel comes from an enricher, run by their solar arrays.
- **Moving a reactor** (edit) keeps its fuel, heat and settings.
- **Taking a reactor back** is refused while it holds 1 kg of fuel or more: "It holds fuel: burn it first".

## Rulings

Each ruling says what it costs if it is wrong.

- **Fuel is a carried 1 kg canister, loaded by hand at the reactor's screen.** *(added)* Arms and belts carry blocks and
  ore only. *If wrong:* you walk fuel from the enricher to each reactor. A fuel feed by arm would need drops of a third
  kind (a later task).
- **The enricher takes uranium ore by its arm from the ground, and from the hold; belts feed it through the hold.**
  *(added)* It does not take riders off a belt's end. *If wrong:* a belt ending by the enricher waits at its end. Owning
  belt ends, as a storage unit does, is one more task.
- **All enrichers share one fuel tray and one hopper**, as the extractors share the water store. *(added)* *If wrong:*
  two enrichers far apart pool their fuel; you take it at either.
- **What makes it overheat: radiators without open sky.** *(added: the user chose no water, so heat has to come from
  something in the game)* Heat follows how hard the radiators work: what it gives over what they can shed. *If wrong:*
  under open sky a reactor can never overheat. Another cause (the planet's heat, a fault) would be a new rule.
- **Covered radiators shed a quarter.** *(added)* *If wrong:* a reactor in a mine gives a quarter of its power safely,
  and needs its Most power set to 25% to run there.
- **The planet's surface temperature does not matter.** *(added)* Every core cools toward 20 °C. *If wrong:* a reactor
  on a hot world is no worse off than on an icy one.
- **SCRAM turns Run to Shut down; Start is refused above 300 °C.** *(added)* *If wrong:* you wait about 10 s after a
  SCRAM before it starts again.
- **Fuel burns by what it gives, not by time running.** *(added)* *If wrong:* an idle reactor never runs out. The
  storyboard's "a day" holds at full power only.
- **1 kg gives 2,400 kWh; the enricher makes 2 kg per tonne at 50 kWh per kg, up to 5 kW.** *(added)* *If wrong:* the
  numbers are in `tuning.ts` (`reactor`, `enricher`). At 5 kW the enricher runs at full speed on three solar arrays.
- **5 fuel canisters in a new run's locker.** *(added)* *If wrong:* a new run starts the SMR at once. Without them (old saves),
  the first kilogram takes about 12 minutes of play from three solar arrays in full sun.
- **The big reactor arrives after 10 kg of fuel made.** *(added: there is no ordering from orbit; the capsule's orders
  move things from storage units to the hold)* *If wrong:* about 2 hours of play with one enricher at full power. A
  supply capsule would replace this rule when one exists.
- **Taking back a reactor with 1 kg or more of fuel is refused.** *(added)* *If wrong:* fuel in a reactor can only be
  burnt, never taken out.
- **The radiators' open share is not saved.** *(added)* *If wrong:* a covered reactor loaded from a save runs as if open
  for up to 2 s, too short to SCRAM.
- **The SMR is solid as a box; the big reactor is solid in its shape** (block, dome, hall, radiator field). *(added)* *If
  wrong:* you can't walk between the SMR's fins, which are 0.15 m apart anyway.
- **Dealers are out of scope.** The game has no trading. *If wrong:* fuel comes only from enrichers until trading
  exists.
