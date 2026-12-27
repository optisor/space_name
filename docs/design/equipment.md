# Equipment: the astronaut, body slots and the mannequin

Status: approved 2026-12-13. Builds on [gear.md](gear.md) (mass, the mule, batteries) and replaces its 4 tool
slots (7). Buying equipment comes later, in its own design.

## 1. Decisions

| Topic | Decision |
|---|---|
| Astronaut | A jointed figure built from simple shapes, drawn from what it wears; used in the shoulder view, for crew bodies and as the mannequin |
| Slots | Suit, helmet, breathing pack, jetpack, backpack, boots, right hand, left hand, tool belt (4) |
| Tiers | Upgrade tiers 1 to 3, each better than the last |
| Suits | Slim suit (1), miner's suit (2), hard suit (3); the suit sets the figure's look |
| Screen | Tab, anywhere: front and back figures with the slots on them, storage beside; drag and drop |
| Outside | Suit, helmet, breathing pack, jetpack and boots change only aboard; hands, belt and backpack anywhere |
| Pictures | Every item is shown as a picture rendered from its 3D model; names only in tooltips |
| First person | Your suited arms and hands, holding the hand items |
| Dead crew | Hands, belt and backpack can be taken on the spot; the whole kit comes back by loading the body onto the mule |
| Start | Tier 1 of everything worn; every tier of everything in the lander locker (for testing until buying exists) |

## 2. Items

| Slot | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|
| Suit: load borne beyond itself | Slim suit, 300 N | Miner's suit, 400 N | Hard suit, 550 N |
| Helmet | Basic helmet, lamp to 8 m | Lamp helmet, lamp to 15 m | Survey helmet, lamp to 30 m and a visor display of the aimed block's material and what lies up to 3 m behind it |
| Breathing pack: air | 10 min | 20 min | 40 min |
| Jetpack: thrust time when full, lift above gravity | 3 s, 5 m/s² | 5 s, 6 m/s² | 8 s, 8 m/s² |
| Backpack: its own mass limit | 60 kg | 120 kg | 200 kg |
| Boots: step-up, walk and run speed | 0.55 m | 0.7 m, +10% | 0.85 m, +20% |
| Hand tools | Laser 1 | Laser 2 | Laser 3 |

- Charges and battery packs are hand tools too (one item per stack of charges, one per pack).
- The laser's tier sets the tool tier (the damage tier of `tierDamage`). The debug panel may still override it.
- Masses: helmet 3, 4, 5 kg; breathing pack 12, 16, 22 kg; jetpack 15, 20, 26 kg; backpack 3, 4, 6 kg empty; boots
  3, 4, 5 kg; laser 9 kg; pack 4 kg; charge 2.5 kg.
- The jetpack refills on the ground as now (`jetRecharge` from empty to full).
- The lamp lights where you look, as a spotlight from the helmet. It goes on by itself in the dark; L switches it
  ([lights.md](lights.md)).

## 3. Load

- What you wear on the body (suit, helmet, breathing pack, jetpack, boots) is part of the suit system and does not
  count against the load.
- The hands, the belt and the backpack's contents count, as today (gear.md 4), against the suit's limit:
  load N / gravity kg.
- The backpack also has its own limit: nothing goes in past it, even under the suit's limit. Messages:
  "Backpack full (58 of 60 kg)".
- With no backpack worn, nothing can be picked up into it.

## 4. Hands and belt

- The right hand is the active tool: the left mouse button uses it, as tools do now.
- The left hand holds a second tool. Q swaps the two hands.
- Keys 1 to 4 swap that belt slot with the right hand (the right hand's tool goes into the belt slot). An empty belt
  slot empties the right hand.
- R still swaps the laser's battery pack, taking the fullest pack from the hands, the belt or the backpack.

## 5. The equipment screen

- Tab opens it anywhere and pauses nothing (the air keeps running outside). Tab or Esc closes it.
- Layout: the front view with the helmet, suit, hands, belt (a row of 4 under the hands) and boots on it; the back
  view with the breathing pack, jetpack and backpack on it; a stats panel; the storage grid.
- Every slot shows the picture of what is in it, with a tier badge; an empty slot shows the faded picture of a
  tier 1 item for that slot.
- Storage sources, as picture tabs: the lander locker (aboard only), your backpack, the mule (within 8 m), a body
  (within 2 m: its hands, belt and backpack, or all of it aboard).
- Drag an item onto a slot: the slot lights green if it fits and red if not; the item that was there goes back
  where the new one came from. Drag a slot's item back to storage to take it off.
- Outside, the suit, helmet, breathing pack, jetpack and boots slots are shown locked and refuse drops.
- Hovering a stored item shows it on the figures and the stats with "before → after": the carry limit here, air,
  jet fuel, backpack, walk speed, lamp, step-up.
- Taking off the breathing pack or the helmet is allowed only aboard; while aboard the cabin's air is breathed.
- The figures turn with a drag on them.

## 6. The astronaut

- Jointed: hips, torso, head, upper and lower arms, hands, thighs, shins and feet. Proportions of a 1.8 m person.
- The suit chooses the colours and shape: slim (light grey with orange bands), miner's (ochre with armour plates on
  chest, shoulders and shins), hard (bulky white with segmented joints). With no suit: a dark undersuit.
- Every worn item is drawn on the body from the same models as the pictures.
- Poses and motion: idle (breathing), walk and run cycles scaled by speed, jump, jetpack (legs hanging, flame),
  firing (right arm raised towards the aim), lying dead.
- Used in the shoulder view (V), for a dead crew member's body (lying, with its kit) and on the mannequin.
- First person: the arms from the elbows on, in the suit's colours, holding the hand items, swaying with walking.
  The laser's beam starts at the held laser's muzzle.

## 7. Dead crew

- On the spot (within 2 m), the body is a storage source for its hands, belt and backpack (as with today's
  backpack).
- F aimed at the body with the mule within 8 m loads the body onto the mule: about 80 kg plus its kit. It is drawn
  lying in the mule's bed.
- Boarding with the mule within 10 m brings the body aboard; everything it wore goes into the locker and the body is
  laid to rest (removed).

## 8. Saving

The player record goes to version 3: for each crew member the worn items by slot; the locker's items; bodies with
their kit, on the ground or on the mule. A version 2 record converts: the laser goes into the right hand, carried
charges into belt slot 1, a carried spare pack into belt slot 2, tier 1 of the rest is worn, and everything else
owned (and every tier of everything) goes into the locker. Nothing is lost.

## 9. Code

All rules without Three.js and tested on their own:

| File | Job |
|---|---|
| `src/data/items.ts` | Every item: slot kind, tier, name, mass, stats |
| `src/game/equipment.ts` | One crew member's slots and the locker; fits, locks outside, swaps, belt keys, hand swap, stats from what is worn; replaces the tool slots in `gear.ts` (packs and charging stay there) |
| `src/game/itemModels.ts` | The 3D model of each item |
| `src/game/figure.ts` | The jointed astronaut from what it wears, and its poses |
| `src/game/itemIcons.ts` | Each item's picture, rendered once at start from its model |
| `src/game/equipmentScreen.ts` | The Tab screen (section 5) |
| `src/game/fpArms.ts` | First-person arms and hands |

- The player's movement takes step-up, speeds, jet thrust and time, and air time from the worn items.
- The helmet lamp is one spotlight kept in the scene; switched off its intensity is 0, so shaders never rebuild.
- The cockpit's Equip screen shows the worn slots as pictures.
- All numbers live in `src/data/tuning.ts` and `src/data/items.ts`.

## 10. Testing

- Unit: every slot rule and the outside locks; stats per tier; load counts only hands, belt and backpack; the
  backpack's own limit; belt keys and the hand swap; R finds the fullest pack; taking a body's items; a body on the
  mule and brought aboard; v2 to v3 conversion.
- Real GPU on all five worlds: dress and undress on the mannequin, each suit's look and stats in effect, walk, run
  and jet in the shoulder view, first-person arms, the lamp in a dark pit; frames hold 60 with vsync on.
- Screenshots page on the Desktop.
