# Low-poly people

From the storyboards `docs/storyboards/humans2-mockup.html` (answer: B, low-poly people; "dont like any of them faces are very hard, lets do low poly") and `docs/storyboards/humans3-mockup.html` (answers: A, the pack's astronaut; A, the varied crowd).

This replaces the look in `docs/design/real-people.md`. The reshaped bodybuilder bodies in their body-made coveralls looked misformed and creepy, and realistic faces were rejected. Most of that work stays: the people kit, the crowd swap, the motion choice, the head turn, the talk faces and the astronaut's drivers. Only where the people come from and how they are dressed changes.

The prototype that proved every step is `docs/design/low-poly-people/prototype.html`. Its pictures are `docs/storyboards/humans2/q-*.png`.

## Where the people come from

- **Quaternius *Ultimate Modular Men* and *Ultimate Modular Women*, public domain (CC0)**
  - Pack pages:
    - https://quaternius.com/packs/ultimatemodularcharacters.html
    - https://quaternius.com/packs/ultimatemodularwomen.html
  - glTF bundles: poly.pizza, "Public Domain (CC0)".
  - The originals stay in the user's Downloads:
    - `Quaternius Ultimate Modular Men/extracted/*.glb`
    - `Quaternius Ultimate Modular Women/extracted/*.glb`
  - The licence text, with both URLs, goes beside the game files.
- **Flat colours, no textures.** Every character is four skinned parts, `<Name>_Head`, `_Body`, `_Legs` and `_Feet` (one man's trousers are `Farmer_Pants`). All parts share one 62-bone skeleton (`CharacterArmature`), so a head, top, trousers and shoes from different characters of the same sex fit together.
- **Characters used:**
  - Crowd, men: Worker, Casual Character, Hoodie Character, Business Man, Farmer, Beach Character, Punk, Adventurer (without its backpack).
  - Crowd, women: Worker, Animated Woman (both files), Suit, Punk, Sci Fi Character (without its pistol), Soldier, Adventurer.
  - Your astronaut: the men's Astronaut (`SpaceSuit_*`).
  - Not used: King, Witch, Medieval, Swat.
- **The pack's own motions:** about 24 per character, including `Idle`, `Idle_Neutral`, `Walk` (not used), `Run`, `Interact`, `Death`, `Wave` and `HitRecieve`. Each character carries the same set.
- **The game's recorded motions from the Quaternius UAL** (already in `public/people/moves.glb`, on Unreal names) supply what the pack lacks: `Sitting_Idle_Loop`, `Sitting_Talking_Loop`, `Idle_Talking_Loop`, `PickUp_Table`, and the walk, `Walk_Loop`. A build script retargets them onto the pack's skeleton once. Each bone gets the rest-relative turn, limbs lined up by their direction to the child bone. The hips' movement is scaled by leg length. The pack's feet hang from the root, not the shins, so in every frame each foot is placed at its shin's end. Fingers go one bone down, because the pack's first finger bone is the palm. The finished clips are stored on the pack's own bone names, so the game only plays them.

## A person

- **Parts by seed:** a person is a head, a top, trousers and shoes chosen from their body's parts, by their seed. Named people keep parts chosen by name.
- **Colours by material:** materials are recoloured by name.
  - `Skin` takes `looks.skin`, and `Skin_Darker` takes 0.88 of it.
  - `Hair`, `Hair_*`, `Moustache` and `Eyebrows` (at 0.8) take `looks.hair`.
  - `Eye` stays as it is.
  - On the top, the material covering the most triangles that is not skin or gloves takes `looks.cloth`.
  - Gloves keep the pack's colour. Where one material is both a top's cloth and its gloves (the Farmer's brown shirt and gloves, the Sci Fi woman's black suit and gloves), its triangles on the hands are split off as `<material>:Gloves`. A material counts as gloves when it covers at least 100 triangles of fingers, so a hoodie's cuff over the knuckles stays with its sleeve. The astronaut is coloured by its own materials and is not split.
  - On the trousers, the material covering the most triangles that is not skin takes `looks.trim`.
  - Everything else keeps the pack's colour: shoes, gloves, belts, straps, vests' stripes, hats.
- **One draw call per person:** the four parts are merged into one skinned mesh with a colour per vertex.
- **Height:** `looks.tall` scales the whole person, as today.
- **Worn over the parts:**
  - Aprons, in `looks.apron`:
    - A flat bib on the chest.
    - A skirt from the waist, 2 cm off the clothes. It is skinned to the person's skeleton: its top on the hips, its lower part more and more on the thigh on its side, so a stride carries the cloth in front of the leg. Sitting deeper than 0.5, it comes off.
  - Coats: the women's Suit top in `looks.cloth`, or the men's Business top.
  - Glasses: today's glasses geometry.

  All of these hang on the pack's bones.
- **Hair styles:** the game's `style` picks among the heads of that body. `bald` takes a head with neither hair nor hat, `cap` a head with a hat or a hard hat. `beard` takes a head with a moustache; a bald man without a beard takes one without. These are preferences: when no head fits, the seed decides.
- **Bald heads:** the pack has none (the Worker's and the Farmer's skulls are cut off under their hats, and the Worker's `Eyebrows` are his cropped hair too). The kit makes two men's heads from the file's: `m:Bald:Head`, the Business Man's whole skull, eyes and brows without his hair; and `m:Bald Beard:Head`, the same with the Worker's moustache. Oskar wears the bearded one. The women have no bald head.

## Moving

The motion table from `real-people.md` stays, with new sources for the clips:

| Person | Motion |
|---|---|
| walking | UAL's `Walk_Loop` (retargeted), men and women, played at their speed over the clip's own speed. The clip's own speed is how fast each planted foot goes back under the body, both feet's mean, so the feet do not slide. Not the pack's `Walk`: its knees stay bent and its ankles kink |
| standing, `stand` / `look` | the pack's `Idle` or `Idle_Neutral` (by seed); talking, `Idle_Talking_Loop` (retargeted) |
| `lean` | the idle with the chest bent 0.25 forward |
| `work` | the pack's `Interact`, looped |
| sitting | `Sitting_Idle_Loop` / `Sitting_Talking_Loop` (retargeted), blended in by `sat` |

The pack's `Idle`, `Interact` and `Wave` leave the feet, the Body's turn, the torso and the shoulders out, and rely on the file's own pose for them (its standing stance). The build holds each such bone at the file's pose with a constant track, so the feet stand at the shins' ends and the body keeps the idle's turn, in the clip and in every fade. The build thins the keys to 0.1 mm, not resample's own 1 cm (the armature is scaled 100), which had pulled a walk's feet up to 10 cm off their shins. The pack's feet hang from the root, not the shins, so in a fade a foot's place mixes in a straight line while the shin's end swings round the knee; after the mixer each foot is put at its shin's end. The astronaut's arms rest as in `Idle`, measured from the chest.

The crossfades, seeded start times, head turn, sitting lift and far people moved every third frame all stay as built.

## The crowd

As built. Each person drawn is one low-poly person from the pool. Until the files load, and in tests, the drawn figures stay.

## Faces in the talk panel

As built (rest, say, blink), from the low-poly person, with a small fill light so the darkest skin still reads. To blink, the `Eye` vertices take the skin colour.

## Your astronaut

- Your astronaut is the pack's Astronaut in the suit's colours:

  | Material | Colour |
  |---|---|
  | `SciFi_Light` | `SUIT_LOOKS[tier].suit` |
  | `SciFi_Main` | the suit colour at 0.55 |
  | `SciFi_MainDark` | `0x2a2e34` |
  | `SciFi_Light_Accent` | `SUIT_LOOKS[tier].trim` |
- Its helmet and boots are part of the suit, so the game's helmet and boot pieces are not drawn on it. Their slots on the equipment screen point at the Astronaut's head and feet.
- Packs, belt, tools and held items hang on the pack's bones, as built.
- The game's poses (walk, run, jump, jet, aim, lie dead) are put onto the pack's bones by the drivers, as built, with a new bone-name table.
- The same astronaut is drawn for the fallen crew, the equipment screen, the suit pictures and the bay's rack.

## What goes

- The reshaping and the clothes made from the body: `src/people/shape.ts`, the gloves, the collar and the hems.
- `public/people/man.glb`, `woman.glb` and `hair.glb`.

## What it costs

- **Per person:** 5–8k triangles in one draw call. Today it is 25k+ triangles and up to 11 calls.
- **Astronaut:** 10.6k triangles.
- **Files:** about 1–2 MB for every part and colour, and under 1 MB for the motions.
