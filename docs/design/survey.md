# Ground surveys

Bought at the station before you fly: a report on one world of what may lie in its ground, how deep, how likely, and why
a geologist thinks so. It is never a list of what is there. Storyboard: `docs/storyboards/survey-mockup.html`, answers in
`answers/survey.json`.

## What was chosen

| Question | Answer |
|---|---|
| The report | The ground cut open, with a list beside it: chance, depth, clues |
| Where to look | Only the deep and full one marks wide areas on the map: a place to start, not a point to dig |
| Trust | Honest chances (65% is there about 65 times in 100), and it can miss things; the deeper one misses less |
| Where | At a screen in the bay; since 2026-12-25 at the back of the library, at the user's word |
| When | At once: pay and read |
| Price | 250, 1,200 and 5,000 cr |
| Your own finds | They sharpen it: the right rock raises a chance, the ore itself makes it "found", long digging without it lowers it |
| Besides | A new journey begins with 1,000 cr |

## Rulings

- **Kinds.** Low looks 50 m down, middle 150 m, deep and full 500 m. A better one of the same world costs the difference.
- **The chance** is that the ore lies within that kind's depth, anywhere on the world.
- **Facts** (`src/data/ground.ts`) are measured from the stored worlds by `npm run ground`: how much of the world has each
  ore within each depth, how deep it lies, where it is thickest, which rocks there are. A world made later has none, and
  no survey of it is sold until the script has run again.
- **A report** (`groundSurvey.ts`) is made from the facts and the journey's own number, so it reads the same every time
  and another journey's differs. Ore that is there may be missed (about 30, 20 and 8 in 100; more when there is little of
  it, less when there is much). Ore that is not there is suspected too, but only what fits such a world and whose clue rock
  really is in its ground. The chances of both are drawn so that a chance means what it says.
- **Clues are true.** A rock named as a clue is in that world's ground, within the depth looked at. An instrument's reading
  is as strong as the chance.
- **Depths** are blurred, by a quarter in the low one and an eighth in the full one. "Or deeper": it goes on below.
- **Areas** are 350 to 500 m in radius, up to 200 m off. Ore that is nearly everywhere has none.
- **Digging.** Only natural blocks count, dug by anything of yours, also before a survey is bought. The first block of each clue
  rock multiplies the odds by 1.85 (40% becomes 55%). Each 250 blocks of its rocks dug at the suspected depth without the
  ore multiply them by 0.75, six times at most. Ore found that no survey saw is listed too.
- **Reading it** needs no station: from the mothership's screen in orbit, where a click on an ore shows its areas on the map
  you land by, and from the pause menu on the ground.
- Journeys from before begin with no surveys and keep the money they have.
