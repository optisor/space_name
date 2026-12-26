### Task 2: Screen contents (pure)

**Files:** create `src/game/screens.ts`, test `tests/game/screens.test.ts`.

```ts
export interface ScreenLine { text: string; bar?: number; warn?: boolean }   // bar 0..1 draws a bar under the text
export interface ScreenState { /* everything the five screens show: hold stacks with names and kg, hold limit,
  mule {near, kg, limit, dist}, shipAir share and refills left, suit tank share, crew {aboard, left}, power reserve
  and max, solar kW, packs [{charge, where}], slots, spares, suit load kg and limit, planet {name, type, gravity},
  pad {index, difficulty}, mule and bodies {dist, bearing}, surface seconds */ }
export function holdScreen(s: ScreenState): ScreenLine[];
export function lifeScreen(s: ScreenState): ScreenLine[];
export function powerScreen(s: ScreenState): ScreenLine[];
export function equipScreen(s: ScreenState): ScreenLine[];
export function planetScreen(s: ScreenState): ScreenLine[];
```
Each returns a title line then up to 9 lines; masses as "2.7 t" or "400 kg"; percentages whole. Hold stacks sorted by
mass, largest first, "and N more" past the limit. Tests from a sample state for each screen, the empty-reserve warning
line, mule near and far, and an empty hold. Commit: `feat(game): what the cockpit screens show`.

