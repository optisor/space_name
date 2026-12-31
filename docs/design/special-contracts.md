# Contracts that are not mining

Date: 2026-12-29
Status: built on branch `contracts-2`, all parts, not merged yet
Storyboard: [contracts-2-mockup.html](../storyboards/contracts-2-mockup.html), answers in
[contracts-2.json](../storyboards/answers/contracts-2.json). Builds on [contracts.md](contracts.md), and takes in the changing
board and its prices from [contract-board.md](contract-board.md).

The user: "make the contract system much more extencive... not only about mining, need something cool".

## What was chosen

| Question | Answer |
|---|---|
| How clients remember you | Trust for each client. No grudges |
| Where the work comes from | The board, people in the bar, and the radio while you fly |
| Jobs that turn out different | About one in four |
| The spinning ship | Match her spin and dock |
| Inside the derelict | You float |
| What is aboard | "what ever, all of them, anything else that you wont tell me about" |
| If the asteroid gets through | The station is hit |
| What sends the signal | A secret, "and i want many scenarios" |
| How passengers feel | Their face, live |
| Races | The pilots fly beside you |
| Caught with the sealed box | Box, fine, a licence for some hours, and a way out. "surprise me" |
| Who builds the town | You start it, the settlers go on |

**Secrets.** The user asked not to be told what is aboard the derelicts, what sends the signal, and what follows the sealed box.
Those scenarios are kept in `src/data/secrets/`. Neither this document, a commit message nor a report says what is in them.

Everything the answers don't settle is a ruling, open to change.

## Clients and trust

- Four: the **rescue service**, the **scientists**, the **company** and the **smugglers**, each with a colour.
- Trust goes from 0 to 5 for each, filled by work done for that client. It never falls because you helped another. Failing or
  giving up a client's own job takes some of theirs.
- More trust opens bigger work, and a gift at 2 and at 4. The smugglers say nothing to you before you have one star.
- Stars stay as they are for goods, building and rescue. Special work fills a part of the next star too.

## Where work comes from

- **The board:** four places for special work beside the eight there are.
- **The bar:** quiet jobs, offered by a person once a client trusts you.
- **The radio:** while you fly the mothership a call can reach you, at most one in a flight. Y helps, N flies on. A call not
  answered in 30 s is lost, at no price.
- You carry at most two special jobs, apart from the three of today.
- **The twist.** One job in four is not what the paper said. It is drawn from the job's own number, so a reload changes nothing.

## The ten kinds

| Kind | Client | Played | What you do |
|---|---|---|---|
| Spinning ship | Rescue | in space | Fly to her, match her spin about her axis, touch her ring while her air lasts |
| Derelict | Scientists | in space, inside her | Float through her rooms by lamp, bring back power, find her recorder, choose who gets it |
| Asteroid | Company | on the rock | Land, dig to its heart, set enough charges, leave before the clock ends |
| Reactor | Rescue | on the ground | Restart a reactor in a storm, in short visits because of the radiation, and bring the crew out |
| Signal | Scientists | under the ground | Follow a detector down to what sends it. Chapters, each opening the next |
| Passenger | Rescue, company | in the shuttle | Fly gently; be at a place at a time |
| Test pilot | Company | in space or in the air | Fly a ship with a hidden fault, name the fault, bring her back |
| Race | Company | in the air | Gates over a real world, against pilots shown as pale ships |
| Sealed box | Smugglers | both | Deliver it, open it, or hand it to the station watch |
| Town | Scientists | on the ground | Build the first shelter, power and air; then bring what the settlers ask for |

- **In space.** The place is a body of its own in the mothership's sky while the job lasts, and a target for Tab. Coming close
  and slow begins the scene, as docking does today.
- **The asteroid** is a real world of blocks: every tool works on it. Its ground is that of the asteroid the game has, turned
  into another place. Failing wrecks one room of the station for six hours of the clock, and people there are hurt.
- **The licence taken** after the box is only lent away: it comes back by itself after some hours, or sooner by the way out. A
  licence you need to get home is never taken while you are away from the station.
- **The town** has stages. Settlers build only from what you brought, one house at a time, also while you are away. A grown town
  gives out work of its own.
- **Nothing here kills the journey.** A pilot can die in a derelict or by radiation, as on the ground.

## The changing board

As designed in [contract-board.md](contract-board.md): a tick every 180 s, a chance of 0.35 for each place, and pay drawn from
the cost of the trip between -25% and +35%. **Ruling:** special work is priced by its danger, not by that rule: it has no goods
to reckon with.

## How it is made

- `src/data/clients.ts`, `src/data/special.ts`: clients, kinds, numbers, words.
- `src/game/special.ts`: offers, trust, jobs, twists, the save. It knows no picture.
- `src/encounter/`: one host for scenes in space, and a file for each scene. The rules of a scene are apart from its picture, so
  they are tested without one.
- `src/ground/`: each kind played on a world is an `Act` in a file of its own: what stands there, who walks there, what E does,
  what is said on the glass. An act knows the game only through `ActHost`, so it is tested on a flat land without a picture.
  `view.ts` draws them, `glass.ts` shows them on the visor.
- `src/game/specialGround.ts` gathers the acts of the world you are on, gives new work its place, and keeps boulders out of
  what stands there.
- `src/game/specialRun.ts`: what the work does in the journey: places in space, calls, the station watch, the room that is shut
  (`HIT`), the bar.
- `src/game/quiet.ts`: who sits in the bar with a quiet job, and the talk with them, made for each visit.
- A licence the watch keeps is a fact with the hour it comes back (`kept.<ship>`), read by `Licences`. Passing her exam once
  more brings it back as well.
- A journey from before has no trust, no special jobs and an unchanged board.

## Parts of the work

1. Clients, trust, offers, twists, the save; the changing board and its prices.
2. The board's new places, the opened card, the lists.
3. The host for scenes in space; the spinning ship; the radio.
4. The derelict and its scenarios.
5. The asteroid, and a station that was hit.
6. On the ground: the reactor, the signal and its chapters.
7. In the air: passengers and their faces, races, the test pilot.
8. The sealed box, the bar's quiet jobs, the way out.
9. The town.
10. All of it together in the real game, on a real graphics card.

## Tests

- Every offer can be done with what a journey at that trust can have.
- Offers, twists and scenarios are the same after a reload; every state of every job is saved and read back.
- Every scenario can be finished, whatever is chosen, and left at any moment.
- Trust and stars add up; nothing is paid twice.
- A save from before loads, and its taken cards keep their names.
