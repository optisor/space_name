# Real people

From the storyboards `docs/storyboards/humans-mockup.html` (answers: B, real modelled people; B, the station's people and my astronaut), `docs/storyboards/humans-bodies-mockup.html` (the free bodies, "get me more options of free bodies") and `docs/storyboards/humans-shapes-mockup.html` (the free bodies reshaped: "Good: build with these").

Today everyone is built in code from boxes, tubes and balls. From now on people are real 3D people: skinned bodies with skin, eyes, brows and hair, moved by recorded human motion.

## Where the people come from

- **Quaternius, public domain (CC0).** Free to ship in the repo; the licence text goes beside the files.
  - *Universal Base Characters* (free version): a man and a woman (`Superhero_Male_FullBody`, `Superhero_Female_FullBody`), about 14–15k triangles each, with eyes, brows and an Unreal-style skeleton (`root, pelvis, spine_01..03, neck_01, Head, clavicle, upperarm, lowerarm, hand, fingers, thigh, calf, foot, ball`, `_l`/`_r`). Hair: `Hair_SimpleParted, Hair_Long, Hair_Buns, Hair_Buzzed, Hair_BuzzedFemale, Hair_Beard`, rigged to the head bone.
  - *Universal Animation Library* (free version): 43 recorded motions on the same skeleton (`Walk_Loop, Idle_Loop, Idle_Talking_Loop, Sitting_Idle_Loop, Sitting_Talking_Loop, Interact, PickUp_Table, Fixing_Kneeling, Jog_Fwd_Loop, Sprint_Loop, Jump_*, Death01, Pistol_*` …).
  - The originals stay in the user's Downloads (`Quaternius UBC`, `Quaternius UAL`). A build script turns them into small game files under `public/people/`.
- The fantasy outfit pack is not used (it does not suit a station).

## Bodies: two made into many

The free pack has only two bodybuilders. The game reshapes them before dressing them (prototype: `docs/design/real-people/prototype.html`, renders in `docs/storyboards/humans/reshaped-*.png`):

- **Slim** pulls the arms, shoulders, chest and thighs in along their normals (by up to 1.6 cm), so they are no longer bodybuilders.
- **Belly** pushes the belly out at the front, and a little all round the waist, thighs and arms, for a heavier, softer build.
- **Tall** is the person's height, as today (`looks.tall`).
- Normals are averaged over vertices at the same place before anything is pushed, or the mesh splits at its seams.
- Every person gets one build from their seed; builds come from a few fixed ones (lean, average, heavy for each body), so the shaped meshes are made once and shared.

## Clothes: made by the game

- **Coveralls** are made from the body itself: the cloth part (all but head, neck and hands) is smoothed (Taubin smoothing, so it does not shrink) until the muscles are gone, loosened 1.6 cm along its normals, and coloured in the person's cloth colour; the feet and shins are loosened more and coloured as boots. The trim colour goes on the boots and on a collar band.
- **The body under the clothes** is pulled 1.2 cm inside along its normals, so skin never shows through; the head and hands are not.
- **Aprons and coats** stay as today: simple meshes, now hung on the spine and pelvis bones.
- **Hair**: the game's styles map to the pack's hair: short → SimpleParted, long → Long, bun → Buns, curly → Buzzed, cap → Buzzed with today's cap on the head bone, bald → none. Beards (`looks.beard`) → Hair_Beard. Glasses (`looks.glasses`) → today's glasses on the head bone. Hair and brows take the person's hair colour.
- **Skin** takes the person's skin colour: the texture is multiplied by `looks.skin` relative to the texture's own average colour.

## Moving: recorded motion

Each person has a mixer. What they do picks the motion, crossfaded over 0.3 s:

| Person | Motion |
|---|---|
| walking (`speed > 0.15`) | `Walk_Loop`, played at their speed over the clip's own speed |
| standing, `stand` / `look` | `Idle_Loop`; with someone to talk to, `Idle_Talking_Loop` |
| `lean` (at a counter) | `Idle_Loop` with the chest bent 0.25 forward |
| `work` | `Interact`, looped |
| sitting (`sat`) | `Sitting_Idle_Loop`; talking, `Sitting_Talking_Loop`; blended in by `sat` |

- Every person starts their motion at their own time (from their seed), so nobody moves in step.
- After the mixer, the head and neck turn by `p.head` (toward who they talk to), as today.
- Sitting: the body is lifted so the seat of the sitting motion is at the spot's seat height.
- Only people drawn are moved; far ones (past 20 m) are moved every third frame.

## The station's crowd

- The crowd is drawn as today (who is out, where, culled behind you and past the ceiling) but each person is one real person, kept while they are drawn and given back to a pool when they are not.
- Until the people files have loaded (a second or so), and in tests without them, the crowd is drawn as it is now.
- The soft shadow under each person stays.

## Faces in the talk panel

- The talk panel's three pictures (rest, say, blink) are drawn from the same real person, head and shoulders: rest from `Idle_Loop`, say from `Idle_Talking_Loop`, blink from rest with the eyes closed (the eye meshes squashed flat and lids of skin colour).

## Your astronaut (part 2)

- Your astronaut on the planets, the fallen crew, the equipment screen, the suit pictures and the suits on the shop rack become the real man's body inside the suit.
- The game's own poses stay: walking, running, jumping, jetting, aiming and firing, lying dead. They are worked out as today (`poseJoints`) and put onto the real skeleton's bones: hips, spine, head, arms, forearms, thighs, shins.
- The suit is a coverall made from the body, in the suit's colours (slim, miner's, hard), with its bands and armour plates hung on the bones; helmets, packs, tools and held items hang on the bones where they hang today, so the equipment screen's slots still point at them.

## What it costs

- Up to about 40 people drawn at once at the station, each about 15k triangles for the body and about 10k for the coveralls, a few draw calls each.
- The files: about 2 MB for both bodies with their textures cut to 1024 px, 1 MB for the hair, 1–2 MB for the motions used. Loaded once, after the game starts.
