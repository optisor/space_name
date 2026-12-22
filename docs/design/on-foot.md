# On foot

Status: approved 2026-12-12. Replaces section 5.6 of [space-mining-game.md](space-mining-game.md) and parts of 5.9 and 5.11.

Build order: on foot now, then base building (milestone 2), with flight (landing, takeoff, docking) last. Until flight exists, the lander simply stands on a pad.

## 1. What it is

The real game starts at `index.html`. You pick a planet, then one of its landing pads, and you stand beside the landed lander. You walk, dig with the laser and charges, carry what you break in a backpack, and board the lander to unload it and refill your suit. Oxygen is limited. Running out kills that crew member for good.

The viewer (`viewer.html`) stays a developer tool with its flying camera, maps, ghost view, shaft borer and mining vehicle.

## 2. Decisions

| Topic | Decision |
|---|---|
| Where | The real game page, not a mode in the viewer |
| Code | Terrain, digging, drops and saving move out of `View3D` into a shared planet scene used by both the viewer and the game |
| Camera | First person; V toggles over the shoulder |
| Tools in hand | Hand laser and charges. Borer and vehicle become machines with base building; until then they appear only in the viewer |
| Carrying | Backpack slots that each stack one material; lander hold for storage |
| Oxygen | About 10 minutes; refills only in the lander |
| Difficulty | One mode: realistic |
| Running out | Slow suffocation, then that crew member is dead for good |
| Crew | Starts at 2; more crew is a later upgrade |
| Rescue drone | Not in the basic game; a later upgrade |
| Collision | Capsule against the scene's solidity function; no physics library |

## 3. Architecture

### 3.1 Planet scene (`src/scene/planetScene.ts`)

Extracted from `src/viewer/view3d.ts`. It owns terrain streaming and its levels of detail, the block layer, aiming, tools and damage, drops, and the block, damage and stock saves. It does not own a camera or input.

- `update(dt, focus)`: called each frame by the owner; `focus` is the point terrain streams around.
- `aim(origin, dir, reach)`, `useTool(origin, dir)`, `place(origin, dir, material)`: tools fire from any ray.
- `solidAt(x, y, z)`: solidity for player collision, the same function drops use (smooth ground plus blocks). Unknown (not loaded) counts as solid.
- `ready(x, z)`: whether the ground around a point is loaded.
- A **pickup sink** supplied by the owner receives drops that reach the pickup point. It returns how many it accepted; drops it refuses stay on the ground. The viewer's sink is its unlimited stock; the game's sink is the backpack.
- A **place source** supplied by the owner gives blocks to place. The viewer's source is the stock; the game's source is the backpack.

The viewer becomes the flying camera, maps, ghost view, borer and vehicle on top of the planet scene, with no change in what you see or can do.

### 3.2 Game (`src/game/`)

The logic modules have no Three.js and are tested on their own.

| Module | Job |
|---|---|
| `player.ts` | Capsule movement against `solidAt`: walk, run, jump, jetpack, gravity, wind, step-up, walls, ceilings, unstick |
| `backpack.ts` | Slots, stacking, keep marks, unload |
| `oxygen.ts` | Tank, drain, refill, suffocation timer |
| `crew.ts` | Crew count, deaths, bodies and what they carry, end of run |
| `lander.ts` | Lander position, hold, the board zone |
| `camera.ts` | First person and over the shoulder |
| `input.ts` | Keys, pointer lock, drag to look; every binding comes from `src/data/keys.ts` |
| `hud.ts` | DOM overlay |
| `save.ts` | The player record |
| `main.ts` | Planet and pad pickers, the game loop |

`src/main.ts` (the current stub) becomes the game entry.

## 4. Play

All numbers live in `src/data/tuning.ts` under `onFoot`.

### 4.1 Starting

- The game page lists the planets in the `planets/` folder. After you pick one it lists that planet's pads, Easy to Very hard. The lander stands on the chosen pad and you appear 3 m from it.
- If a save exists for that planet, you continue where you left off.

### 4.2 Moving

- W/A/S/D walk relative to where you look. Shift runs. Walk 4 m/s, run 7 m/s.
- Full control on the ground; 30% control in the air.
- Space jumps with a take-off speed of 3 m/s on every world, so height comes from gravity: about 7.5 m on the asteroid (0.6 m/s²), 2.8 m on the moon (1.6), 1.2 m on the storm world (3.8) and 0.65 m on the giant (7.0).
- Holding Space in the air fires the jetpack: upward acceleration of gravity + 5 m/s², 3 s of thrust, recharging in 4 s on the ground. After it runs empty it can't fire until fully recharged.
- Step-up: ground edges up to 0.55 m are climbed while walking. Higher needs a jump, the jetpack or a placed block.
- The capsule is 1.8 m tall with a 0.35 m radius; eyes at 1.65 m.
- Storm wind pushes you on the surface only, not under a roof.
- No fall damage in this milestone.

### 4.3 Camera

- First person by default. V switches to over the shoulder, which pulls in when terrain would block the view.
- Click the view to lock the mouse; Esc frees it. If pointer lock is refused, dragging looks around.

### 4.4 Tools

- 1 selects the hand laser, 2 the charges. Left mouse uses the tool. Right mouse places a block from the backpack. The wheel or 3–9 picks the material to place.
- Later (F to belt, 2026-12-22): F on an aimed block or ore lump sends it onto a belt within 4 m, else into the mule within 8 m, else it stays; blocks and ore no longer go into the backpack from the ground (see [logistics.md](logistics.md), section 4).
- Laser reach 7 m; damage, tiers, cracks and drops work as in [block-digging.md](block-digging.md).
- Charges are thrown, up to 15 m along the view, and go off 2 s after landing. A blast within its radius + 2 m pushes you away; it does no harm.
- Tier and charge size are set in a debug panel (backquote key) until the economy adds upgrades.
- A block can't be placed where it would overlap the player.

### 4.5 Backpack and lander

> **Replaced in part** by [gear.md](gear.md): mass instead of slots, the mule, picking up by choice.

- Backpack: 8 slots of 50 blocks; each slot holds one material. Drops within 1.5 m come to you. When no slot can take a drop it stays on the ground, and the HUD says "Backpack full".
- Tab opens the backpack panel, where a slot can be marked "keep" (kept for placing).
- Lander hold: 40 slots of 50.
- E within 5 m of the lander boards it: everything not marked keep is unloaded into the hold (what doesn't fit stays in the backpack, with a message), and the suit tank refills. E again steps out. While aboard, oxygen doesn't drain.

### 4.6 Oxygen, crew and death

- Tank: 600 s. Warnings at 20% and 10%. Drains only outside the lander; refills only by boarding.
- At 0% you suffocate over 30 s: the view dims and narrows and breathing grows loud. Boarding the lander in that time saves you.
- Otherwise that crew member is dead for good. Their body stays where they fell, with their backpack, marked on the HUD.
- The next crew member steps out of the lander with a full tank and an empty backpack. E within 2 m of a body takes its backpack into yours, as much as fits; the rest stays on the body. An empty body stays as a marker.
- Crew starts at 2. When the last one dies the run is over: the page says so and offers a new run on that planet, which clears that planet's player record, block edits, damage and stock. Bodies from a run belong to it and go with it.
- More crew and the rescue drone are later upgrades.

### 4.7 HUD

- Bottom left: oxygen and jetpack bars. Bottom middle: backpack slots with counts and keep marks. Top: arrow and distance to the lander, and to each body.
- Centre: crosshair, the aimed-block outline and crack stage.
- Top right: crew left.
- Short messages: "Backpack full", "Boarded: unloaded 132 blocks", "Oxygen 10%", "Suffocating", "Crew member lost".

### 4.8 Saving

A `player` record per planet in the `deepcore-digs` IndexedDB, next to the block saves: position, view direction, camera mode, backpack, hold, oxygen, jetpack charge, crew left, bodies (position and backpack), selected tool, tier and charge size, the chosen pad, and whether you're aboard. It is written at most every 2 s while things change, and on boarding, death, pagehide and visibility change.

## 5. Errors

- A planet file that won't load: a message, then back to the planet list.
- IndexedDB unavailable: play goes on with a banner saying progress won't be saved.
- A corrupt player record: start fresh at the pad with a note; block edits are kept.
- Ground not loaded around the player: the player is held still until it is, so nothing falls through unloaded rock.
- Inside rock (an old save, or changed ground): on load and after any block change the player is moved up to the first free space, at most 3 m; if there is none, back to the lander.
- The page losing focus: inputs are released and the oxygen timer pauses.

## 6. Testing

- Extraction: all existing tests still pass, plus a test that drives the planet scene with no camera: break a block, pick up its drop through a sink, and check a refusing sink leaves the drop on the ground.
- Player: flat ground, step-up at 0.55 m and blocked at 0.6 m, walls, ceilings, jump height per gravity, jetpack timing and recharge, held over unloaded ground, unstick.
- Backpack: stacking, full refusal, keep marks, unloading into a hold that fills up.
- Oxygen and crew: drain, refill, suffocation saved by boarding, death, body pickup, last death ends the run.
- Save: the player record round-trips; a corrupt one is handled.
- Real GPU (ANGLE D3D11) on all five worlds: walk, dig a pit, climb out with the jetpack, board, suffocate, recover the body, reload. Frames hold 60 fps with vsync on.
- A screenshots page of each world on the Desktop.
