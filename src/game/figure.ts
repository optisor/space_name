import * as THREE from 'three';
import { ITEMS, type ItemId } from '../data/items';
import { RANKS } from '../data/levels';
import { TUNING as T } from '../data/tuning';
import { BELT, type Look, type SlotId } from './equipment';
import type { ArmJoints, Joints, LegJoints } from './figurePose';
import { COLOURS, ModelMaterials, SUIT_LOOKS, buildBoot, buildItem, buildJet, disposeGeometry, part } from './itemModels';
import { BONES } from '../people/bones';
import type { Kit } from '../people/kit';
import type { Person3D } from '../people/person3d';
import { kitNow } from '../people/kitNow';
import { Rig, follow } from '../people/rig';

/** A joint: the pivot turns, the end is where the next part hangs. */
export interface Limb { pivot: THREE.Group; end: THREE.Group }
interface Pair { up: Limb; low: Limb }

export interface Figure {
  /** Placed by the owner: origin at the feet, facing −z. */
  root: THREE.Group;
  /** Everything under the root; turned onto its back to lie dead. */
  body: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: { right: Pair; left: Pair };
  legs: { right: Pair; left: Pair };
  /** Where each slot shows on the figure: an object and a point in its space (the equipment screen puts slots there). */
  anchors: Record<SlotId, { obj: THREE.Object3D; at: THREE.Vector3 }>;
  /** The muzzle of a laser held in the right hand, or null. */
  muzzle: THREE.Object3D | null;
  flames: THREE.Object3D[];
  look: Look;
  /**
   * The real body, when the people kit was there at build: its bones follow the groups above (hips, torso, head, arms,
   * legs), whose own meshes are then hidden drivers. Without it the figure is drawn by those meshes.
   */
  rig?: Rig;
}

const tierOf = (id: ItemId | undefined): 0 | 1 | 2 | 3 => (id ? ITEMS[id].tier : 0);
/** A worn or held item's model, named `worn:<slot>` (so its slot can be found on the figure). */
const named = <O extends THREE.Object3D>(o: O, slot: SlotId): O => {
  o.name = `worn:${slot}`;
  return o;
};

function limb(parent: THREE.Object3D, len: number, r0: number, r1: number, mat: THREE.Material, x: number, y: number, z: number,
  joint: THREE.Material, jr: number): Limb {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  part(new THREE.CylinderGeometry(r0, r1, len, 8), mat, pivot, 0, -len / 2, 0);
  part(new THREE.SphereGeometry(jr, 8, 6), joint, pivot);
  const end = new THREE.Group();
  end.position.y = -len;
  pivot.add(end);
  return { pivot, end };
}

/**
 * The astronaut (equipment design, 6): hips, torso, head, upper and lower arms, hands, thighs, shins and feet in the
 * proportions of a 1.8 m person, drawn from what it wears. The suit sets the colours and shape (slim: light grey with
 * orange bands; miner's: ochre with armour on chest, shoulders and shins; hard: bulky white with segmented joints; none:
 * a dark undersuit); every worn and held item is drawn from its own model.
 *
 * With the people kit the body is the pack's Astronaut in the suit's colours (low-poly people design), its bones
 * following these groups (see `rig`); the suit's plates and bands, the packs, the belt and what the hands hold hang on
 * its bones, and their slots point at them there. Its helmet and boots are the suit's own, so the game's helmet and
 * boots are not drawn on it: their slots point at its head and its right foot. Without the kit (`kit` null, or not
 * loaded yet) it is drawn as above, helmet and boots too. Free it with `disposeFigure`.
 */
export function buildFigure(look: Look, m: ModelMaterials, kit: Kit | null = kitNow()): Figure {
  const plates: Plate[] = [];
  const s = SUIT_LOOKS[tierOf(look.suit)], k = s.r;
  const suit = m.get(s.suit), trim = m.get(s.trim, { metal: s.trimMetal }), joint = m.get(s.joint), dark = m.get(COLOURS.dark);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const hips = new THREE.Group();
  hips.position.y = 0.95;
  body.add(hips);
  part(new THREE.CylinderGeometry(0.15 * k, 0.14 * k, 0.16, 10), suit, hips, 0, 0.02, 0);
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);
  part(new THREE.CylinderGeometry(0.19 * k, 0.15 * k, 0.5, 10), suit, torso, 0, 0.26, 0);
  part(new THREE.SphereGeometry(0.19 * k, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), suit, torso, 0, 0.5, 0).scale.y = 0.45;
  plates.push({ o: part(new THREE.BoxGeometry(0.16 * k, 0.12, 0.06), trim, torso, 0, 0.32, -0.17 * k), bone: BONES.spine3, fit: 'front' });
  if (s.bands) for (const y of [0.12, 0.42]) plates.push({ o: part(new THREE.CylinderGeometry(0.17 * k + 0.004, 0.17 * k + 0.004, 0.03, 12), trim, torso, 0, y, 0), bone: y < 0.2 ? BONES.spine2 : BONES.spine3, fit: 'round' });
  if (s.armour) plates.push({ o: part(new THREE.BoxGeometry(0.34 * k, 0.3, 0.06), trim, torso, 0, 0.3, -0.17 * k), bone: BONES.spine3, fit: 'front' });
  // The simulator's badge, on the left of the chest over the plates: a tile in its rank's colour, a white bar for each rank.
  if (look.badge && look.suit) {
    // Deep enough to stand out of the miner's chest armour.
    const deep = s.armour ? 0.1 : 0.04, o = part(new THREE.BoxGeometry(0.075, 0.09, deep), m.get(RANKS[look.badge - 1].colour, { rough: 0.5 }), torso, -0.085, s.armour ? 0.38 : 0.42, -0.19 * k);
    o.name = 'badge';
    for (let i = 0; i < look.badge; i++) part(new THREE.BoxGeometry(0.05, 0.009, 0.006), m.get(0xffffff), o, 0, -0.03 + i * 0.019, -deep / 2 - 0.002);
    plates.push({ o, bone: BONES.spine3, fit: 'front' });
  }
  plates.push({ o: part(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 12), trim, torso, 0, 0.56, 0), bone: BONES.spine3 });
  const head = new THREE.Group();
  head.position.y = 0.7;
  torso.add(head);
  part(new THREE.SphereGeometry(0.1, 10, 8), m.get(COLOURS.skin), head);
  part(new THREE.SphereGeometry(0.104, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), m.get(COLOURS.hair), head, 0, 0.01, 0.01);
  const helmet = look.helmet ? named(buildItem(look.helmet, m)!, 'helmet') : null;
  if (helmet) head.add(helmet);
  /** Hard suit: rings either side of a joint. */
  const segment = (pivot: THREE.Object3D, r: number, bone: string) => {
    if (!s.segments) return;
    for (const y of [-0.03, 0.03]) {
      const ring = part(new THREE.TorusGeometry(r, 0.012, 5, 12), joint, pivot, 0, y, 0);
      ring.rotation.x = Math.PI / 2;
      plates.push({ o: ring, bone, from: pivot });
    }
  };
  /** Held items, each with the group it hangs from and the bone it moves to (carried from the group's joint to the bone's). */
  const items: { o: THREE.Object3D; from: THREE.Object3D; bone: string }[] = [];

  const anchors = {} as Figure['anchors'];
  const at = (slot: SlotId, obj: THREE.Object3D, x: number, y: number, z: number) => {
    anchors[slot] = { obj, at: new THREE.Vector3(x, y, z) };
  };
  at('helmet', head, 0, 0.02, 0);
  at('suit', torso, 0, 0.3, -0.2 * k);

  // Arms: +x is the figure's right. Held items hang from the hands, pointing forward when the arm is raised.
  let muzzle: THREE.Object3D | null = null;
  const arm = (side: 1 | -1, slot: 'right' | 'left'): Pair => {
    const r = side === 1 ? 'R' : 'L';
    const up = limb(torso, 0.3, 0.06 * k, 0.055 * k, suit, side * 0.22 * k, 0.5, 0, joint, 0.07 * k);
    const low = limb(up.end, 0.28, 0.055 * k, 0.045 * k, suit, 0, 0, 0, joint, 0.058 * k);
    segment(low.pivot, 0.06 * k, `LowerArm${r}`);
    part(new THREE.SphereGeometry(0.05 * k, 8, 6), trim, low.end, 0, -0.02, 0).scale.set(1, 1.3, 0.8);
    if (s.armour) plates.push({ o: part(new THREE.SphereGeometry(0.085 * k, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), trim, up.pivot, 0, 0.02, 0), bone: `UpperArm${r}`, from: up.pivot });
    const held = look[slot];
    if (held) {
      const item = named(buildItem(held, m)!, slot);
      item.rotation.x = -(T.figure.holdUpper + T.figure.holdFore); // level when the arm holds it forward
      item.position.y = -0.07;
      low.end.add(item);
      items.push({ o: item, from: low.end, bone: `Wrist${r}` });
      if (slot === 'right') muzzle = item.getObjectByName('muzzle') ?? null;
    }
    at(slot, low.end, 0, -0.05, 0);
    return { up, low };
  };
  const arms = { right: arm(1, 'right'), left: arm(-1, 'left') };

  // Legs and feet: boots when worn, else the suit's own feet.
  const leg = (side: 1 | -1): Pair => {
    const r = side === 1 ? 'R' : 'L';
    const up = limb(hips, 0.42, 0.085 * k, 0.07 * k, suit, side * 0.09 * k, -0.02, 0, joint, 0.08 * k);
    const low = limb(up.end, 0.42, 0.068 * k, 0.055 * k, suit, 0, 0, 0, joint, 0.07 * k);
    segment(low.pivot, 0.075 * k, `LowerLeg${r}`);
    if (s.armour) plates.push({ o: part(new THREE.BoxGeometry(0.1 * k, 0.24, 0.04), trim, low.pivot, 0, -0.2, -0.065 * k), bone: `LowerLeg${r}`, from: low.pivot });
    if (look.boots) {
      const boot = named(buildBoot(ITEMS[look.boots].tier, m), 'boots');
      low.end.add(boot);
    } else part(new THREE.BoxGeometry(0.09 * k, 0.06, 0.2), suit, low.end, 0, -0.03, -0.04);
    return { up, low };
  };
  const legs = { right: leg(1), left: leg(-1) };
  at('boots', root, 0, 0.06, -0.05);

  // The belt with a pouch for each belt slot, filled when it holds something.
  const belt = new THREE.Group();
  belt.position.y = 0.06;
  hips.add(belt);
  const ring = part(new THREE.TorusGeometry(BELT_R * k, BELT_TUBE, 6, 16), dark, belt);
  ring.rotation.x = Math.PI / 2;
  const pouches: Belt['pouches'] = [];
  BELT.forEach((slot, i) => {
    const a = [-1.25, -0.45, 0.45, 1.25][i], x = Math.sin(a) * (BELT_R + POUCH_OUT) * k, z = -Math.cos(a) * (BELT_R + POUCH_OUT) * k;
    const o = part(new THREE.BoxGeometry(0.06, 0.07, 0.045), m.get(look[slot] ? 0x6a7058 : 0x2f3430), belt, x, -0.03, z);
    o.rotation.y = -a;
    pouches.push({ o, slot, a });
    at(slot, belt, x, -0.03, z);
  });

  // The back: breathing pack high, jetpack across it, backpack low on the hips.
  const backZ = 0.19 * k;
  const flames: THREE.Object3D[] = [];
  /** The packs, and the bones they move to with the real body (keeping their place). */
  const packs: { o: THREE.Object3D; bone: string }[] = [];
  if (look.breath) {
    const b = named(buildItem(look.breath, m)!, 'breath');
    b.position.set(0, 0.32, backZ);
    torso.add(b);
    packs.push({ o: b, bone: BONES.spine3 });
  }
  at('breath', torso, 0, 0.36, backZ + 0.15);
  if (look.jet) {
    const j = named(buildJet(ITEMS[look.jet].tier, m, k), 'jet');
    j.position.set(0, 0.28, backZ + 0.02);
    torso.add(j);
    packs.push({ o: j, bone: BONES.spine3 });
    j.traverse((c) => c.name === 'flame' && flames.push(c));
  }
  at('jet', torso, 0.25 * k + 0.05, 0.28, backZ + 0.05);
  if (look.backpack) {
    const p = named(buildItem(look.backpack, m)!, 'backpack');
    p.position.set(0, -0.08, 0.15 * k);
    hips.add(p);
    packs.push({ o: p, bone: BONES.pelvis });
  }
  at('backpack', hips, 0, -0.08, 0.15 * k + 0.12);

  const f: Figure = { root, body, hips, torso, head, arms, legs, anchors, muzzle, flames, look };
  if (!kit) return f;
  try {
    f.rig = realBody(f, kit, tierOf(look.suit), plates, items, { group: belt, ring, pouches }, packs);
  } catch (err) {
    // Drawn as before the people came, rather than half drawn or not at all.
    if (!warned) console.warn('The astronaut is drawn without the real body:', err);
    warned = true;
    disposeGeometry(f.root);
    return buildFigure(look, m, null);
  }
  return f;
}
/** Whether a failed real body has been told of (once is enough). */
let warned = false;

/** The belt's ring (radius before the suit's size, and its tube), and how far out from it its pouches sit, m. */
const BELT_R = 0.155, BELT_TUBE = 0.018, POUCH_OUT = 0.005;
/** The belt: its group (on the hips), its ring, and its pouches with their slot and their angle round it. */
interface Belt { group: THREE.Object3D; ring: THREE.Object3D; pouches: { o: THREE.Object3D; slot: SlotId; a: number }[] }
/** How far above the pelvis bone's joint the belt goes round the real body, and how far its ring's middle stands off the coverall, m. */
const BELT_ABOVE = 0.01, BELT_OFF = 0.012;
/** The bones whose skin the belt goes round: the pelvis and the tops of the thighs. */
const HIPS = /^(Body|Hips|Abdomen|Torso|Chest|UpperLeg[LR])$/;

const setArm = (a: Pair, side: 1 | -1, j: ArmJoints) => {
  a.up.pivot.rotation.set(j.up, 0, side * j.out);
  a.low.pivot.rotation.x = j.fore;
};
const setLeg = (l: Pair, j: LegJoints) => {
  l.up.pivot.rotation.x = j.hip;
  l.low.pivot.rotation.x = j.knee;
};

/**
 * One of the suit's plates or bands and the bone it hangs on; with `from`, carried from that group's joint to the bone's.
 * `fit` puts it on the real body's torso: a band round it, a plate on its front.
 */
interface Plate { o: THREE.Object3D; bone: string; from?: THREE.Object3D; fit?: 'round' | 'front' }
/** How far a band stands off the coverall, and how deep a chest plate sits in it, m. */
const BAND_GAP = 0.006, PLATE_SINK = 0.01;

/** The bones each group turns, parents first: the spine takes half the torso's turn low and all of it high. */
const LINKS: [driver: (f: Figure) => THREE.Object3D, bone: string, share?: number][] = [
  [(f) => f.hips, BONES.pelvis], [(f) => f.torso, BONES.spine2, 0.5], [(f) => f.torso, BONES.spine3], [(f) => f.head, BONES.head],
  ...(['right', 'left'] as const).flatMap((side): typeof LINKS => {
    const r = side === 'right' ? 'R' : 'L';
    return [[(f) => f.arms[side].up.pivot, `UpperArm${r}`], [(f) => f.arms[side].low.pivot, `LowerArm${r}`], [(f) => f.legs[side].up.pivot, `UpperLeg${r}`], [(f) => f.legs[side].low.pivot, `LowerLeg${r}`]];
  }),
];

/**
 * Dresses a new figure in the pack's Astronaut in the suit tier's colours, its bones linked to
 * the figure's groups. The figure's own meshes are hidden, but for the plates, held items, packs and belt, which
 * move onto the bones (the packs where they are, the belt fitted round the hips); the game's helmet and boots stay
 * hidden with the drivers, the Astronaut wearing its own. Throws if the body cannot be made (the person it made is
 * freed first).
 */
function realBody(f: Figure, kit: Kit, tier: 0 | 1 | 2 | 3, plates: Plate[],
  items: { o: THREE.Object3D; from: THREE.Object3D; bone: string }[], belt: Belt, packs: { o: THREE.Object3D; bone: string }[]): Rig {
  const person = kit.astronaut(tier);
  try {
    return dress(f, person, plates, items, belt, packs);
  } catch (err) {
    person.root.removeFromParent();
    person.dispose();
    throw err;
  }
}

function dress(f: Figure, person: Person3D, plates: Plate[],
  items: { o: THREE.Object3D; from: THREE.Object3D; bone: string }[], belt: Belt, packs: { o: THREE.Object3D; bone: string }[]): Rig {
  const shown = new Set<THREE.Object3D>([belt.group, ...packs.map((p) => p.o), ...items.map((i) => i.o), ...plates.map((p) => p.o)]);
  f.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (let x: THREE.Object3D | null = o; x; x = x.parent) if (shown.has(x)) return;
    o.visible = false;
  });
  const rig = new Rig(f.root, f.body, person, f.hips);
  for (const [driver, bone, share] of LINKS) rig.link(driver(f), bone, share);
  const at = new THREE.Vector3();
  const onto = (o: THREE.Object3D, bone: string, from?: THREE.Object3D) => {
    const b = rig.bone(bone);
    if (b) rig.hang(o, bone, from, from && rig.at(b, at));
  };
  // The suit is the astronaut's one skinned mesh.
  let cover: THREE.SkinnedMesh | undefined;
  person.root.traverse((o) => o instanceof THREE.SkinnedMesh && (cover ??= o));
  for (const p of plates) {
    const torso = p.fit && cover && rig.torsoAt(cover, rig.at(p.o, at).y);
    if (torso && p.fit === 'round') {
      // Round the coverall's waist or chest, a little off it (the band's radius is its geometry's).
      const r = (p.o as THREE.Mesh<THREE.CylinderGeometry>).geometry.parameters.radiusTop;
      p.o.scale.set((torso.max.x - torso.min.x) / 2 / r + BAND_GAP / r, 1, (torso.max.z - torso.min.z) / 2 / r + BAND_GAP / r);
      p.o.position.z += (torso.min.z + torso.max.z) / 2 - at.z;
    } else if (torso && p.fit === 'front') {
      // Its back face just inside the coverall's front (the front is −z).
      const deep = (p.o as THREE.Mesh<THREE.BoxGeometry>).geometry.parameters.depth;
      p.o.position.z += torso.min.z + PLATE_SINK - deep / 2 - at.z;
    }
    onto(p.o, p.bone, p.from);
  }
  for (const i of items) onto(i.o, i.bone, i.from);
  for (const p of packs) rig.hang(p.o, p.bone);
  // The slots of what moved onto the bones move with it: a mark where each pointed, carried as its item was (without
  // `to`, kept where it is).
  const mark = (slot: SlotId, from: THREE.Object3D, x: number, y: number, z: number, bone: string, to?: THREE.Vector3 | null) => {
    const b = rig.bone(bone);
    if (!b || to === null) return;
    const o = new THREE.Object3D();
    o.name = `slot:${slot}`;
    o.position.set(x, y, z);
    from.add(o);
    rig.hang(o, bone, from, to);
    f.anchors[slot] = { obj: o, at: new THREE.Vector3() };
  };
  const joint = (bone: string) => {
    const b = rig.bone(bone);
    return b ? rig.at(b, new THREE.Vector3()) : null;
  };
  const A = f.anchors;
  mark('right', f.arms.right.low.end, A.right.at.x, A.right.at.y, A.right.at.z, BONES.wristR, joint(BONES.wristR));
  mark('left', f.arms.left.low.end, A.left.at.x, A.left.at.y, A.left.at.z, BONES.wristL, joint(BONES.wristL));
  // The helmet's and boots' slots point at the Astronaut's own: the middle of its head, and of its right boot.
  mark('helmet', f.head, 0, 0, 0, BONES.head, rig.skinCentre(BONES.head, new THREE.Vector3()));
  mark('boots', f.legs.right.low.end, 0, 0, 0, BONES.footR, rig.skinCentre(BONES.footR, new THREE.Vector3()));
  mark('breath', f.torso, A.breath.at.x, A.breath.at.y, A.breath.at.z, BONES.spine3);
  mark('jet', f.torso, A.jet.at.x, A.jet.at.y, A.jet.at.z, BONES.spine3);
  mark('backpack', f.hips, A.backpack.at.x, A.backpack.at.y, A.backpack.at.z, BONES.pelvis);
  fitBelt(rig, belt, cover, f.anchors);
  return rig;
}

/**
 * Puts the belt round the real body's hips, a little above the pelvis bone's joint and just off the coverall, its
 * pouches (and their slots) round it; then onto the pelvis bone, so it walks with the hips. At rest.
 */
function fitBelt(rig: Rig, belt: Belt, cover: THREE.SkinnedMesh | undefined, anchors: Figure['anchors']): void {
  const pelvis = rig.bone(BONES.pelvis);
  if (!pelvis) return;
  const to = rig.at(pelvis, new THREE.Vector3());
  to.y += BELT_ABOVE;
  const hips = cover && rig.torsoAt(cover, to.y, HIPS);
  if (hips) {
    to.z = (hips.min.z + hips.max.z) / 2;
    // Each half-width from the middle, as the ring's radii; the ring lies flat, so its own y is the figure's z.
    const rx = Math.max(hips.max.x, -hips.min.x) + BELT_OFF, rz = (hips.max.z - hips.min.z) / 2 + BELT_OFF;
    const r = (belt.ring as THREE.Mesh<THREE.TorusGeometry>).geometry.parameters.radius;
    belt.ring.scale.set(rx / r, rz / r, 1);
    for (const p of belt.pouches) {
      p.o.position.x = Math.sin(p.a) * (rx + POUCH_OUT);
      p.o.position.z = -Math.cos(p.a) * (rz + POUCH_OUT);
      anchors[p.slot].at.copy(p.o.position);
    }
  }
  rig.hang(belt.group, BONES.pelvis, belt.group, to);
}

/**
 * Frees a figure: its own geometry (materials are shared) and its real body's own geometry and skeleton. The real
 * body's meshes are left to it: some of their geometry (glasses) is the kit's, shared by everyone.
 */
export function disposeFigure(f: Figure): void {
  const rig = f.rig;
  f.root.traverse((c) => {
    if (c instanceof THREE.Mesh && !(c instanceof THREE.SkinnedMesh) && !rig?.owns(c)) c.geometry.dispose();
  });
  rig?.dispose();
}

/** Sets the joints for a pose (no allocation). */
export function applyPose(f: Figure, j: Readonly<Joints>): void {
  f.body.rotation.x = j.lie;
  f.body.position.y = j.lie ? T.figure.lieLift : 0;
  f.torso.position.y = 0.08 + j.breathe;
  f.torso.rotation.x = j.torso;
  f.head.rotation.x = j.head;
  setArm(f.arms.right, 1, j.armR);
  setArm(f.arms.left, -1, j.armL);
  setLeg(f.legs.right, j.legR);
  setLeg(f.legs.left, j.legL);
  for (const fl of f.flames) {
    fl.visible = j.flame > 0;
    fl.scale.y = Math.max(0.01, j.flame);
  }
  if (f.rig) follow(f);
}
