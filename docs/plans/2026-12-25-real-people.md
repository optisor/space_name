# Real people: implementation plan

**Goal:** The station's people, the faces in the talk panel, and the player's astronaut become real skinned 3D people (Quaternius CC0 bodies, hair and recorded motions), reshaped into many builds and dressed by the game.

**Architecture:** A build script turns the Quaternius files in the user's Downloads into small files under `public/people/`. In the game, `src/people/` loads them once (GLTFLoader), makes a few shaped and dressed body variants (pure geometry code, tested without WebGL), and gives out `Person3D`s: a skinned clone with the person's colours, hair, extras and an animation mixer. The crowd draws Person3Ds instead of instanced blocks when the kit has loaded; the old CrowdModel stays as the fallback. The talk faces and, in part 2, the astronaut are drawn from the same kit.

**Tech stack:** TypeScript, three 0.171 (GLTFLoader, SkeletonUtils, AnimationMixer), Vite, Vitest (node env; jsdom where a test opts in). Asset script: Node with `@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions` and `sharp` (dev dependencies).

**Spec:** `docs/design/real-people.md`. The working prototype of every geometry trick (welded normals, reshape, coverall shell with Taubin smoothing, body pulled under the clothes, hair tint, motions by bone name) is `docs/design/real-people/prototype.html`: read it before tasks 2, 5 and 9.

## Global constraints

- No AI attribution anywhere (commits, files, comments). Stage files by name, never `git add -A` / `git add .`.
- Only CC0 assets. `public/people/LICENSE.txt` carries the Quaternius CC0 text and where each file came from.
- Source files are read from `C:/Users/user/Downloads/Quaternius UBC/Universal Base Characters[Standard]/` and `C:/Users/user/Downloads/Quaternius UAL/Universal Animation Library[Standard]/`. Nothing is downloaded by the game or by tests.
- Tests never need WebGL or the files in `public/people/` (except the asset test in task 1, which reads the built files from disk). Geometry and logic tests use small synthetic skinned meshes.
- Names in code follow the codebase's plain-English style (see `src/game/crowdModel.ts`): short names, doc comments that say what a thing is for.
- three's examples are imported as `three/examples/jsm/...` (as `crowdModel.ts` already does for BufferGeometryUtils).
- Focused tests plus `npx tsc --noEmit` after each task; no full-suite run inside tasks.
- Numbers to use verbatim: slim pull-in 0.016 (arms, clavicles), 0.012 (chest, spine_03), 0.008 (thighs, calves) m times slim (0–1); belly push 0.11·belly-front² + 0.035 (belly bones) + 0.025 (thighs) + 0.012 (arms) m times belly (0–1); body under clothes 0.012 m; coverall loosen 0.016 m, boots 0.016 + 0.014 m; Taubin smoothing 24 passes, λ 0.6 / μ −0.63, only over cloth vertices (skin weight to head/neck/hand bones below 0.5); crossfade 0.3 s; far people (over 20 m) moved every 3rd frame.

---

### Task 1: The people files

**Files:** Create `scripts/people.mjs`, `public/people/` (built output, committed), `public/people/LICENSE.txt`, `tests/people/files.test.ts`. Modify `package.json` (dev dependencies, script `"people": "node scripts/people.mjs"`).

- `npm run people` reads the two bodies (`Base Characters/Godot - UE/Superhero_{Male,Female}_FullBody.gltf`; some image URIs in them name `*_png.png` files that do not exist: map them to the files without `_png`), the six hairs (`Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/Hair_*.gltf`) and `Unreal-Godot/UAL1_Standard.glb`, and writes:
  - `public/people/man.glb`, `public/people/woman.glb`: body, face, eyes and brows with their skeleton; textures resized to at most 1024 px (normal maps 512 px), as JPEG for colour and PNG for normals.
  - `public/people/hair.glb`: one file with every hair as a separate skinned mesh named by its style (`SimpleParted, Long, Buns, Buzzed, BuzzedFemale, Beard`), textures at most 512 px. If keeping them skinned in one file is awkward, one file each (`hair-<Style>.glb`) is fine; say which in the report.
  - `public/people/moves.glb`: only these clips, nothing else (no meshes): `Idle_Loop, Idle_Talking_Loop, Walk_Loop, Jog_Fwd_Loop, Sitting_Idle_Loop, Sitting_Talking_Loop, Interact, PickUp_Table, Death01`.
- Total size of `public/people/` at most 6 MB. Print each file's size.
- `tests/people/files.test.ts` parses each built glb's JSON chunk (read the 12-byte header and the first chunk by hand, no loader) and checks: the clip names in moves.glb are exactly the list above; man.glb and woman.glb each have a skin whose joints include `pelvis, spine_03, Head, upperarm_l, thigh_r`; every texture image is at most 1024 px wide (read PNG/JPEG headers, or trust the script's own check printed into a small `public/people/files.json` manifest: `{ file, bytes, maxImage }[]`, which the test reads).
- Commit the built files.

### Task 2: Shaping and dressing a body (pure geometry)

**Files:** Create `src/people/shape.ts`, `tests/people/shape.test.ts`.

**Produces:**
```ts
/** Which bones count as skin (never clothed, never pulled in): head, neck, hands and fingers. */
export const SKIN_BONES: RegExp; // /hand|index|middle|pinky|ring|thumb|Head|neck/i
export interface Build { slim: number; belly: number }  // each 0..1
/** Per-vertex sums of skin weight to the bones matching `re`. */
export function boneShare(geo: THREE.BufferGeometry, boneNames: readonly string[], re: RegExp): Float32Array;
/** Normals averaged over vertices at the same place (seams stay closed when pushed along them). */
export function weldNormals(geo: THREE.BufferGeometry): void;
/** The body reshaped in place: slim pulls in, belly pushes out (front = +z in the geometry's own space, after `toFront`). */
export function reshape(geo: THREE.BufferGeometry, boneNames: readonly string[], b: Build, metres: number, front: THREE.Vector3): void;
/** A coverall shell over the cloth part of the body: smoothed, loosened, boots on the feet; vertex colours cloth/boot. Shares the body's skin attributes. */
export function coverall(geo: THREE.BufferGeometry, boneNames: readonly string[], metres: number): THREE.BufferGeometry;
/** Moves the body's cloth part inside along its normals by 0.012 m (done on the geometry, not in a shader). */
export function underClothes(geo: THREE.BufferGeometry, boneNames: readonly string[], metres: number): void;
```
- `metres` is how many geometry units make a metre (the bodies are scaled by their node transforms; the prototype divides by the world scale: pass `1 / worldScale`).
- `front` is the body's forward direction in geometry space (the prototype found the models face +z in world space; compute in task 5 from the node transforms, pass it in).
- `coverall` returns a new indexed geometry with only cloth triangles (all three vertices with skin share below 0.5), the same `skinIndex`/`skinWeight`, a `color` attribute where 1 = cloth and the boot share (foot/ball bones, ramp `(share - 0.3) * 3` clamped) mixes toward 0 = boot (colours are applied by the material from the person, see task 5: use a second attribute `boot` 0..1 instead of baked colours).
- Tests build a small synthetic skinned geometry (e.g. a subdivided box or a lathe "body" with a head part weighted to `Head`, arms weighted to `upperarm_l`, feet to `foot_l`, a UV seam made by duplicating a column of vertices) and check: after `weldNormals` duplicated vertices share the same normal; `reshape` with slim 1 moves arm vertices inward by 0.016 m (± 1e-6) and leaves head vertices unmoved; belly moves front belly vertices out more than back ones; `coverall` keeps no triangle touching a head-weighted vertex, its average distance from the body's centreline is greater than the body's, and Taubin smoothing does not shrink a sphere-like body's volume by more than 3 %; `underClothes` moves cloth vertices 0.012 m in and head vertices not at all; seams stay closed (duplicated vertices end up at the same place).

### Task 3: Who has which body

**Files:** Modify `src/data/people.ts`, `src/game/crowd.ts` (where unnamed people's looks are made), `tests/data/people.test.ts` (create if missing).

- `Looks` gains `body: 'man' | 'woman'` (required) and `build?: Build`-like fields are **not** added: the build comes from the seed (task 5).
- Every `NAMED` person gets `body`: read their talk files under `src/data/talk/` for he/she/his/her; where nothing says, decide by the name and list your choices in the report. (Mara, Ilse, Noor, Lena, Amina, Nia, Edda, Bea are named in ways that suggest women; Tomas, Viktor, Oskar, Hal, Rui men; Pip and Juno: check the talk text.)
- Unnamed people: half and half from their seed, with the same random generator the crowd already uses, drawn after the existing draws so nobody else's looks change. Beards only on men (drop a drawn beard on a woman).
- Tests: every NAMED has a body; across the crowd of seed 11 there are between 35 % and 65 % of each; no woman has a beard; the existing looks of seed 11 (cloth, skin, hair, style, tall) are unchanged from before (snapshot the first 10 people's looks before your change and compare).

### Task 4: Which motion

**Files:** Create `src/people/moves.ts`, `tests/people/moves.test.ts`.

**Produces:**
```ts
export type Move = 'Idle_Loop' | 'Idle_Talking_Loop' | 'Walk_Loop' | 'Jog_Fwd_Loop' | 'Sitting_Idle_Loop' | 'Sitting_Talking_Loop' | 'Interact' | 'PickUp_Table' | 'Death01';
export const MOVES: readonly Move[];
/** The standing motion and the sitting one for a person now, how much they sit (0..1), how fast the walk plays, and how much the chest bends. */
export interface MoveChoice { stand: Move; sit: Move; sat: number; rate: number; lean: number }
export function chooseMove(p: Pick<Person, 'speed' | 'sat' | 'talks' | 'there' | 'spot'>, walkSpeed: number): MoveChoice;
/** Fades: per move a weight that follows its target at 1 / 0.3 s, summing to 1. */
export class Fades { weights: Map<Move, number>; step(dt: number, target: Map<Move, number>): void }
```
- The table from the spec: walking when `speed > 0.15` → `Walk_Loop` with `rate = speed / walkSpeed` (`walkSpeed` is the clip's own speed, measured in task 5; tests pass 1.3); `stand`/`look` → Idle, talking → Idle_Talking; `lean` → Idle with `lean = 0.25`; `work` → `Interact`; sitting by `sat`: `Sitting_Idle_Loop`, talking `Sitting_Talking_Loop`. Use `doingOf` from crowd.ts for the doing.
- `Fades.step` moves each weight toward its target by at most `dt / 0.3`, and renormalises so they sum to 1.
- Tests: each row of the table; a walker at 0.65 m/s plays at 0.5; fades reach a new move in 0.3 s and always sum to 1.

### Task 5: The kit and one person

**Files:** Create `src/people/kit.ts`, `src/people/person3d.ts`, `tests/people/person3d.test.ts`.

**Produces:**
```ts
export interface KitParts { man: THREE.Group; woman: THREE.Group; hair: Record<string, THREE.Group>; clips: THREE.AnimationClip[] }
/** Loads public/people/*.glb once (GLTFLoader); null until loaded. */
export function loadKit(base = '/people/'): Promise<Kit>;
export class Kit {
  constructor(parts: KitParts);
  /** The clip's own walking speed, m/s (root or pelvis travel over the Walk_Loop, or the foot's ground speed if it walks in place). */
  readonly walkSpeed: number;
  /** A person dressed and coloured for these looks, built from the shared shaped variant for their body and build. */
  person(looks: Looks, seed: number): Person3D;
}
export class Person3D {
  readonly root: THREE.Group;        // feet at y 0, facing −z (as the game's figures do)
  readonly mixer: THREE.AnimationMixer;
  /** Plays the choice (fades inside), turns head/neck by `head`, bends the chest by `lean`. */
  pose(c: MoveChoice, head: number, dt: number): void;
  /** Height of the sitting motion's seat above the feet, m (measured once per body). */
  readonly seat: number;
  dispose(): void;   // materials only: geometry is shared
}
```
- Variants: for each body, three builds (lean `{slim:1, belly:0}`, average `{slim:0.5, belly:0}`, heavy `{slim:0.2, belly:0.9}`; women heavy belly 0.8): the body geometry reshaped (`reshape`), its coverall (`coverall`), and the body pulled under (`underClothes`), made once on first use and shared. The person's build is picked from `seed` (40 % average, 30 % lean, 30 % heavy).
- Per person: `SkeletonUtils.clone` of the body's scene with the variant geometries swapped in; materials cloned per person: skin colour (texture × `looks.skin` / the texture's average colour, computed once per body from the base colour image when available, else a fixed tan), coverall `MeshStandardMaterial` with vertex colour off, `onBeforeCompile` mixing `looks.cloth` and boot colour (`looks.trim` darkened 40 %) by the `boot` attribute, roughness 0.88; people with `looks.suit` use the station suit colours from `SUIT_LOOKS[looks.suit]` instead. Hair per spec mapping (`cap` adds today's cap geometry from crowdModel's `hair('cap')` hung on the Head bone; `bald` none), beard, glasses (from crowdModel/faces geometry, on the Head bone), apron (spine_02/pelvis) and coat (spine_01) from crowdModel's existing geometry, scaled to the new body. Hair, beard and brows tinted `looks.hair`. Scale `looks.tall`.
- Facing: the models face +z; turn the clone so `root` faces −z like the game's figures.
- Every person's clips start at a time offset from the seed.
- `pose`: sets action weights from `Fades` (crossfade) and time scales (`rate` on the walk), updates the mixer by `dt`, then adds `head` (0.75 to Head, 0.25 to neck_01, about the up axis) and `lean` (to spine_02 forward).
- Tests (no files, no WebGL): build a `Kit` from synthetic `KitParts` (a tiny skinned "man" and "woman" with bones named as the real ones, a hair group, and two hand-made clips): `person()` gives a root with a SkinnedMesh bound to its own skeleton (not the template's); two people with different cloth colours do not share materials; two people with the same body and build share geometry; `pose` with a walk choice makes the walk action's weight reach 1 after 0.3 s; `dispose` disposes materials but not shared geometry; the root faces −z (a "nose" bone placed at +z in the template ends up at −z).

### Task 6: The crowd, real

**Files:** Create `src/people/crowdPeople.ts`, `tests/people/crowdPeople.test.ts`. Modify `src/game/bay.ts`, `src/main.ts` (start loading the kit when the game starts; hand it to the bay).

**Produces:**
```ts
export class CrowdPeople {
  readonly root: THREE.Group;
  readonly drawn: { people: number };
  all: boolean;
  constructor(kit: Kit, shade: THREE.Texture);
  /** Same arguments as CrowdModel.update, plus dt. */
  update(people: readonly Person[], plan: StationPlan, you: Flat, look: { x: number; z: number }, time: number, dt: number): void;
  dispose(): void;
}
```
- Same culling as `CrowdModel.update` (copy its rules; extract them into one shared function both use, `seenFrom(p, you, look, all): number | null` returning the distance or null).
- One `Person3D` per drawn person, kept in a map by `p.n` while drawn; people no longer drawn give theirs back to a pool keyed by `body` (reused with new colours/hair via a `restyle(looks, seed)` method on Person3D, or simply disposed and rebuilt if restyle is too fiddly: say which).
- Placement exactly as CrowdModel: `frameAt`, `p.yaw`, the curved-floor quaternion, sitting lift `(spot.seat - person.seat) * sat`.
- Far people (over 20 m) get `pose` every 3rd frame with 3× dt.
- The soft shadow as CrowdModel draws it.
- bay.ts: while `kit` is null the CrowdModel draws; when the kit arrives, CrowdPeople replaces it (CrowdModel's root removed). The look-at boxes and `face()` stay as they are.
- Tests with the synthetic kit: someone 30 m ahead is drawn (drawn.people 1, one Person3D in root); someone behind is not; a person who leaves view is given back and a new one reuses it; a sitting person on a 0.79 m stool is lifted so their seat is at 0.79; far people pose on every 3rd frame only.

### Task 7: Faces in the talk panel

**Files:** Modify `src/game/faces.ts` (or create `src/people/bust.ts` and switch `faceOf` in `src/main.ts` to it), `tests/people/bust.test.ts`.

- When the kit is loaded, `facePictures(stage, id, looks, px)` draws the real person's head and shoulders (camera on the Head bone, slightly from the front-left as today's pictures are framed): rest from `Idle_Loop` at a fixed time, say from `Idle_Talking_Loop` at a fixed time, blink from rest with the eye mesh scaled to 10 % height and a skin-coloured lid (a flattened sphere segment on the Head bone) shown. Before the kit loads, today's procedural bust is used; pictures made from it are not cached past the kit's arrival (main.ts `faceOf` cache keyed with a kit flag).
- Test: with the synthetic kit, the bust function returns a group containing the person's skinned mesh and a camera framing the Head bone (the Head bone's world position projects inside the middle third of the view).

### Task 8 (controller): Real-GPU check, part 1

Real Chrome (ANGLE D3D11) at the station: screenshots near and far, a sitting group at the bar, the talk panel; frame time with the crowd at noon (`all` on and off); 0 page errors. README: the people paragraph.

### Task 9: The astronaut's real body (part 2)

**Files:** Create `src/people/rig.ts`, `tests/people/rig.test.ts`. Modify `src/game/figure.ts`.

- `buildFigure(look, mats)` keeps its signature and its `Figure` result, but when a kit is set (`setFigureKit(kit)` called once from main.ts after loading) the visible body is the real man's body (variant average) inside a suit coverall in `SUIT_LOOKS[tier]` colours (suit → cloth colour, trim → boots and bands), with `SUIT_LOOKS` armour plates and bands (today's geometry) hung on the matching bones. The old procedural meshes are kept in the hierarchy as invisible drivers: `hips, torso, head, arms, legs` groups stay where they are, so `applyPose`, anchors, `muzzle`, `flames`, helmets, packs and held items keep working unchanged.
- `rig.ts`: after `applyPose`, `follow(figure)` copies each driver's world rotation onto the matching bone (`hips→pelvis, torso→spine_02 (share 0.5 with spine_03), head→Head, arms up→upperarm, fore→lowerarm, legs hip→thigh, knee→calf`), as a rotation relative to the rest pose: at bind time record `boneRestWorld` and `driverRestWorld`; each frame `boneWorld = driverWorld · driverRestWorld⁻¹ · boneRestWorld`, then convert to the bone's local rotation. The body's rest pose is set to arms-down (the first frame of `Idle_Loop`) before recording.
- Held items and the helmet are reparented to the matching bones (hand_r, Head) with their current offsets kept, or left on the drivers if the drivers follow the bones closely enough (≤ 2 cm at the hands): measure and say which.
- Tests with the synthetic kit: a driver arm raised 90° raises the bone's tip by the same angle (± 2°); a walk pose from `poseJoints` keeps feet within 5 cm of the driver legs' ends; anchors' world positions are unchanged by the kit (equipment screen slots still point at the same places within 3 cm).

### Task 10: Everywhere the astronaut is drawn

**Files:** Modify `src/game/astronaut.ts` (call `follow` after `applyPose`), `src/game/itemIcons.ts` (suit icons, `minerPicture`, `stage.figure`), `src/game/bay.ts` (suits on the rack: no animation, posed `Idle_Loop` first frame), fallen crew in `BodyMarks` (posed `DEAD` as today, then `follow`). Tests: astronaut update calls follow; the fallen crew lie (pelvis lower than 0.4 m).

### Task 11 (controller): Real-GPU check, part 2, README, push only when the user says so.
