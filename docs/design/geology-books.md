# The geology books

Asked for on 2026-12-25: "in library i want a section on geology that should teach me about where to find what... actually
text books real information that i can apply both in the real world and in the game". The pictures and the questions are in
the storyboard `geology-mockup.html`, the answers beside it in `answers/`.

## What was chosen

| Question | Answer |
|---|---|
| How the books are ordered | Both a whole course in order, every chapter open from the start, and an index by ore |
| How deep | Short first: a picture and half a page. "Read more" opens the full explanation with numbers, real mines and sources |
| What is real | Marked boxes: "On Earth", "In the game", and "Made up" where the game invents |
| Exercises | One at the end of each chapter. You see at once why an answer is right or wrong. No reward |
| Where to read | Only in the library |
| Help while mining | None: "the books do not come with you, ether you know what to search for or you dont" |

## How it works

- `src/books/` holds the text: `reading.ts` (rocks, layers, faults, magma, hot water), `heat.ts`, `weather.ts`, `beyond.ts`
  (rare things, other worlds, field work), `key.ts` (the questions that name a rock) and `sources.ts`. 26 chapters.
- `src/books/art.ts` draws the pictures as SVG. A rock has its colour from the game and the mark geologists give it on a
  section: bricks for limestone, dots for sandstone, dashes for shale, crosses for granite.
- `src/game/bookScreen.ts` is the screen: the course, "Where to find what" and "Name a rock". It opens from the shelves at the
  back and on the left of the library, and from nowhere else.
- The picture of an exercise is the chapter's own seen from the other side, without its labels. In the copper chapter you
  walk over a hill, read the colours and drill.

## Rules for the text

- A fact about the Earth needs a source in the chapter's list. What could not be checked was left out or said more softly.
- "In the game" says how the game's ground follows the rule, never what a certain world holds.
- An ore the game invents always has a "Made up" box.
- A new ore or rock needs a chapter and a place in the key: `tests/game/books.test.ts` fails without them.
