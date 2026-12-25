# Low-poly people: implementation plan

**Goal:** The station's people, the talk faces and the player's astronaut are drawn from the Quaternius Ultimate Modular Men and Women (CC0, low-poly, flat colours) instead of the reshaped superhero bodies.

**Architecture:** A build script turns the pack's glTF files in the user's Downloads into one game file, `public/people/people.glb`. The file holds every part used, one skeleton, and the motions: the pack's own clips, plus the game's sit and talk motions retargeted onto the pack's bones at build time. In the game, `src/people/` keeps its shape: `kitNow`, `Person3D` (mixer, fades, head turn), `CrowdPeople`, `bust` and `rig`. Only the kit changes. It now picks parts by seed, recolours them by material name and merges them into one skinned mesh with vertex colours. The astronaut is the pack's Astronaut in the suit's colours.

**Tech stack:** TypeScript, three 0.171 (GLTFLoader, SkeletonUtils, AnimationMixer, BufferGeometryUtils), Vite and Vitest (node environment by default). The asset script runs in Node with `@gltf-transform/*` and `three`; it uses three for the retarget maths, with no WebGL.

**Spec:** `docs/design/low-poly-people.md`. The prototype is `docs/design/low-poly-people/prototype.html`: read its `person()` (parts mixed on one skeleton, colours by material), its `MAP`/`DIR`/`Retarget` (the retarget that worked) and its `addApron` before tasks 1–3.

## Global constraints

- No AI attribution anywhere: not in commits, files or comments.
- Stage files by name. Never use `git add -A` or `git add .`.
- Only CC0 assets. `public/people/LICENSE.txt` must carry:
  - the CC0 statement
  - both pack URLs (`https://quaternius.com/packs/ultimatemodularcharacters.html`, `https://quaternius.com/packs/ultimatemodularwomen.html`)
  - the poly.pizza bundle URLs
  - the UAL source of the retargeted motions
- Source files are read from:
  - `C:/Users/user/Downloads/Quaternius Ultimate Modular Men/extracted/`
  - `C:/Users/user/Downloads/Quaternius Ultimate Modular Women/extracted/`
  - the existing `public/people/moves.glb`, read before it is deleted; the script may keep a copy outside `public/`, or read the UAL source in `C:/Users/user/Downloads/Quaternius UAL/`

  Nothing is downloaded by the game or the tests.
- Tests never need WebGL or the files in `public/people/`. The exception is the asset test, which reads the built files from disk. Logic tests use small synthetic skinned parts (`tests/people/kitParts.ts`, rewritten in task 3).
- Names follow the codebase's plain-English style: short names, and doc comments that say what a thing is for.
- three's examples are imported as `three/examples/jsm/...`.
- After each task, run the focused tests plus `npx tsc --noEmit`. No full-suite run inside a task.
- Characters used:
  - Men: Worker, Casual Character, Hoodie Character, Business Man, Farmer, Beach Character, Punk, Adventurer (drop its `Backpack` node), Astronaut (for the player and crew only).
  - Women: Worker, Animated Woman, Animated Woman-nIItLV9nxS, Suit, Punk, Sci Fi Character (drop `Pistol`), Soldier, Adventurer.
  - Not used: King, Witch, Medieval (with its Sword), Swat.
- Clips in the file:
  - The pack's own: `Idle`, `Idle_Neutral`, `Walk`, `Run`, `Interact`, `Death`, `Wave`, renamed without the `CharacterArmature|` prefix.
  - Retargeted from the game's UAL: `Sitting_Idle_Loop`, `Sitting_Talking_Loop`, `Idle_Talking_Loop`, `PickUp_Table`.
- Colours by material name:
  - `Skin` takes `looks.skin`, and `Skin_Darker` 0.88 of it.
  - `Hair`, `Hair_*` and `Moustache` take `looks.hair`; `Eyebrows` 0.8 of it.
  - `Eye` is unchanged.
  - The top's largest non-skin material (by triangles) takes `looks.cloth`.
  - The trousers' largest non-skin material takes `looks.trim`.
  - All else keeps its colour.
- The astronaut's colours:

  | Material | Colour |
  |---|---|
  | `SciFi_Light` | `SUIT_LOOKS[tier].suit` |
  | `SciFi_Main` | the suit colour × 0.55 |
  | `SciFi_MainDark` | `0x2a2e34` |
  | `SciFi_Light_Accent` | `SUIT_LOOKS[tier].trim` |
- Keep these unchanged unless a task says otherwise:
  - the crossfade of 0.3 s
  - far people (over 20 m) moved every 3rd frame
  - the culling rule `seenFrom`
  - `kitNow` / `onKit` / `setKit` (with its guarded subscribers)
  - `disposeFigure`
  - the drawn-figure fallback when the kit is missing

---

### Task 1: The people file

**Files:**
- Rewrite `scripts/people.mjs` (`npm run people`).
- Write `public/people/people.glb`, `public/people/LICENSE.txt` and `public/people/files.json`.
- Delete `public/people/man.glb`, `woman.glb`, `hair.glb` and `moves.glb` once `people.glb` holds what the game needs.
- Rewrite `tests/people/files.test.ts`.

**What the script does:**
- Reads every character listed in the Global constraints.
- Keeps one skeleton: the Worker's `CharacterArmature`, a 62-bone tree whose bone names match across all files. Check that they match and stop with an error if any file differs.
- Writes every `<Name>_Head|Body|Legs|Feet|Pants` skinned mesh, bound to that one skeleton.
- Names each mesh `m:<Character>:<Part>` for men, `w:<Character>:<Part>` for women, and `a:Astronaut:<Part>` for the astronaut. `Part` is Head, Body, Legs or Feet; `Pants` counts as Legs.
- Drops the `Backpack`, `Pistol` and `Sword` nodes.
- Keeps the materials with their names and base colours.

**Clips:**
- Writes the seven pack clips from the Worker file, renamed without the prefix.
- Retargets the four UAL clips onto the skeleton, the way the prototype's `Retarget` does:
  - The bone map is `MAP`, and the limb direction pairs are `DIR`.
  - The rest-relative turn is `target = Sw · Sw0⁻¹ · R · Tw0`.
  - The hips (`Body`) move by the source pelvis's offset times the ratio of the two legs' heights.
  - Each `FootL`/`FootR` is placed at its `LowerLegL_end`/`LowerLegR_end` in every frame.
  - Fingers go one bone down.
- Samples at 30 frames a second and writes quaternion tracks, plus position tracks for `Body`, `FootL` and `FootR`.
- Runs headless in Node: build three `Bone` trees from the glTF nodes and compute world quaternions with `updateMatrixWorld`.

**Output and limits:**
- `files.json` lists the bytes of each file. The total in `public/people/` must be ≤ 3 MB.
- `LICENSE.txt` carries the text listed in the Global constraints.

**Tests (`files.test.ts`, reads the built file):**
- `people.glb` has one skin of 62 joints.
- It holds at least 6 man heads, 6 woman heads and 4 Astronaut parts.
- It holds the 11 clips, each with tracks only on bones that exist.
- The retargeted `Sitting_Idle_Loop` keeps both foot bones within 1 cm of their shin ends at 5 sampled times. Evaluate with three's `AnimationMixer` on a skeleton built from the file in Node.
- `LICENSE.txt` contains "CC0" and both pack URLs.
- The total size is ≤ 3 MB.

### Task 2: Parts and colours (pure)

**Files:**
- Create `src/people/parts.ts` and `tests/people/parts.test.ts`.
- Modify `src/data/people.ts`: add optional `parts?: { head?: string; top?: string; legs?: string; feet?: string }` to `Looks`, and set it for the named people.

**`parts.ts`:**
- `PartSet`: per body (`'man' | 'woman'`), the lists of part names by kind (`head`, `top`, `legs`, `feet`), read from the kit's mesh names `m:`/`w:`.
- `choose(set, looks, seed)` returns `{ head, top, legs, feet }`:
  - `looks.parts` wins.
  - Otherwise the head follows the style preference:
    - `bald`: a head with no hair material.
    - `cap`: a head whose material list includes `Worker_Yellow` or a hat material (the man's Farmer, the Worker heads).
    - `beard`: a head with `Moustache`.
    - `long`, `bun`, `short`, `curly`: among the heads with hair.
  - If no head fits, the seed picks among all heads of that body.
  - The top, legs and feet are picked by independent hashes of the seed, so no two crowd people share the same four parts unless the seed repeats.
- `colours(looks, part, materialStats)` maps each material name to a colour by the rules in the Global constraints.
- `merge(parts)` merges the chosen skinned parts into one `BufferGeometry`:
  - Keeps `skinIndex` and `skinWeight`.
  - Adds a `color` attribute: per-vertex colours from each primitive's material and the colour map.
  - Adds a `part` attribute marking eye vertices, for the blink.
  - Returns the geometry and the vertex ranges per material name.

**Tests, with a synthetic part set:**
- Style preferences are met when possible and fall back when not.
- Named `parts` win.
- Different seeds give different sets.
- Colours follow every rule, including "largest non-skin material".
- The merged geometry has the summed vertex count, one group and per-vertex colours equal to the map.
- Eye vertices are marked.

### Task 3: The kit and one person on the pack's skeleton

**Files:**
- Rewrite `src/people/kit.ts`: it loads `people.glb`, and its `person(looks, seed)` builds the merged mesh with per-person colours.
- Create `src/people/bones.ts`: the pack's bone names the game uses, in one table: `pelvis: 'Body'`, `spine1: 'Abdomen'`, `spine2: 'Torso'`, `spine3: 'Chest'`, `neck: 'Neck'`, `head: 'Head'`, the arms `UpperArmL/R`, `LowerArmL/R` and `WristL/R`, and the legs `UpperLegL/R`, `LowerLegL/R` and `FootL/R`.
- Modify `src/people/person3d.ts` (bone names from `bones.ts`; seat and back measured on the new clips) and `src/people/moves.ts` (clip names per the spec's table: idle is `Idle` or `Idle_Neutral` by seed; walk `Walk`; work `Interact`).
- Delete `src/people/shape.ts` and its tests.
- Rewrite `tests/people/kitParts.ts` (a synthetic pack: the same bone names, a few parts per body, the 11 clip names), plus `tests/people/person3d.test.ts` and `kit` tests.

**`kit.ts`:**
- Builds people from the merged geometry and one cloned skeleton per person, with one `MeshLambertMaterial({ vertexColors: true, flatShading: true })` shared by everyone, since the colours live in the vertices.
- Worn on the parts:
  - Apron: two flat panels, a bib on `Chest` and a skirt on `Body` (the prototype's `addApron`).
  - Coat: picks the women's Suit top or the men's Business Man top, coloured `looks.cloth`.
  - Glasses: today's glasses geometry, hung on `Head`.
- `Kit.astronaut(tier)` returns a `Person3D` of the Astronaut parts in that tier's colours, from the spec's table.
- `walkSpeeds` and seat heights are measured on the new clips, as before.
- `warm()` may stay, but it now has little to do (no reshaping).

**Tests:**
- A person has exactly one skinned mesh (plus worn pieces).
- Its colours follow `looks`.
- `tall` scales it.
- The apron hangs on `Chest`/`Body`.
- `astronaut(1)` takes the slim suit's colours.
- Disposal frees the per-person geometry colours and the skeleton.
- The existing pose and head-turn tests in person3d.test.ts still pass on the new bone names.

### Task 4: Crowd and faces

**Files:**
- Modify `src/people/crowdPeople.ts`: keep it working on the new kit, with walk-rate and seat lift using the measured values.
- Modify `src/people/bust.ts`:
  - Fill light: a second `DirectionalLight` at 0.6 from the front-left. The darkest skin tone in `SKINS` must keep a mean face brightness at least 0.25 in the rest picture; measure on the synthetic kit's flat colours.
  - Blink: the eye vertices take the skin colour.
- Update `tests/people/crowdPeople*.test.ts` and `tests/people/bust.test.ts`.

**Tests:**
- The crowd still swaps from the drawn figures to people when the kit arrives.
- Sitting people's hips land on the spot's seat height, within 2 cm.
- The blink picture's eye vertices are skin-coloured, and the rest picture's are not.

### Task 5 (controller): Real-GPU check, part 1

Check in real Chrome with ANGLE D3D11 at the station:
- screenshots near and far, people sitting at the bar and on benches, and the talk panel
- frame time with the crowd at noon, with `all` on and off
- 0 page errors

Then update the README paragraph about the people.

### Task 6: The astronaut

**Files:**
- Modify `src/people/rig.ts`: the driver-to-bone links use `bones.ts`, so `hips→Body` and `torso→Torso`, with the 0.5 share going to `Chest`. The other links are `head→Head`, `arms up→UpperArm`, `fore→LowerArm`, `legs hip→UpperLeg` and `knee→LowerLeg`. The rest pose is the pack's bind pose with the arms taken from `Idle`'s first frame.
- Modify `src/game/figure.ts`:
  - `realBody` uses `kit.astronaut(tier)`.
  - The game's helmet and boot pieces are not drawn on the real body.
  - The `helmet` slot hangs at the Astronaut's head and the `boots` slot at its right foot.
  - Packs, belt and held items hang on the pack's bones as today.
- Update `tests/people/rig.test.ts` and `tests/people/swap.test.ts`.

**Tests:**
- A driver arm raised 90° raises the bone by the same angle (± 2°).
- Lying dead keeps the spine on the pelvis.
- Each slot is within 3 cm of its drawn item.
- Helmet and boot pieces are hidden on the real body and shown without the kit.
- The fallen crew lie with the pelvis below 0.4 m.
- Rebuilding on kit arrival still frees the old figure.

### Task 7 (controller): Real-GPU check, part 2, README, final review

Check in real Chrome:
- the astronaut on the moon, standing, walking, running and jumping
- the equipment screen
- the bay's rack

Then:
- Update the README.
- Run the full suite.
- Get a final whole-branch review on the most capable model, then do one fix wave and one re-review.
- Report "Rulings I made".
- Ask before pushing.
