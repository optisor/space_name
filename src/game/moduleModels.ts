import * as THREE from 'three';
import { MODULES, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { CORNERS } from './base';
import { part, type ModelMaterials } from './itemModels';

const B = T.base;
/** Colours: hull panels, the lining, trim, dark parts, the floor, solar cells, tanks, the lit marks and the airlock's doors. */
const C = { hull: 0xd9dcd6, inner: 0xbfc4c8, trim: 0x5a6068, dark: 0x2a2e35, floor: 0x6a6e74, cell: 0x1c2f5a, tank: 0xb8bec6, glow: 0x5dff8f, warn: 0xffb030 } as const;

/**
 * A module's model (base design, 2): the origin is the middle of its walking floor, +z is its "along" (ports at ±z),
 * legs hang from y = 0. Shapes and colours live here, as the lander's and the mule's do in their models.
 */
export interface ModuleModel {
  root: THREE.Group;
  /** Everything above the legs; scaled up from the floor while it unfolds. */
  body: THREE.Group;
  /** Four legs in CORNERS order, a metre tall at scale 1, hanging down from the floor. */
  legs: THREE.Mesh[];
  /** Per door, as the collision shape counts them: shown while that door is shut. */
  doors: THREE.Object3D[];
  /** The habitat's wall screen; null for the others. */
  screen: THREE.Mesh | null;
}

/** The direction each module is pictured from on the build strip. */
export const MODULE_VIEW: Readonly<Record<ModuleKind, readonly [number, number, number]>> = {
  habitat: [1, 0.8, 1.3], airlock: [1.2, 0.7, 1], corridor: [1.3, 0.7, 0.8], solar: [0.6, 0.9, 1.2],
  extractor: [1, 0.8, 1.2], generator: [1, 0.8, 1.2],
};

/**
 * Turns a geometry's faces inside out (each triangle's winding flipped), so a shell is drawn from within. The shared
 * materials are flat-shaded, which lights the side facing the eye whatever the winding: no new shader program.
 */
export function inward<G extends THREE.BufferGeometry>(g: G): G {
  const ix = g.getIndex();
  if (ix) {
    for (let i = 0; i + 2 < ix.count; i += 3) {
      const b = ix.getX(i + 1);
      ix.setX(i + 1, ix.getX(i + 2));
      ix.setX(i + 2, b);
    }
  }
  return g;
}

/** The habitat: a straight wall with a doorway at each port, a dome over it, a floor and the wall screen. */
function habitat(g: THREE.Group, m: ModelMaterials, doors: THREE.Object3D[], screen?: THREE.Material): THREE.Mesh {
  const d = MODULES.habitat, R = d.half.x, W = B.wall, WT = B.habitatWall, D = B.door, cap = d.height - WT;
  const hull = m.get(C.hull, { rough: 0.6 }), inner = m.get(C.inner), trim = m.get(C.trim);
  // The wall in two arcs that leave the doorways at ±z (a cylinder's angle 0 is +z), outside and lining.
  const gap = Math.asin(D.width / 2 / R), arc = Math.PI - 2 * gap;
  for (const start of [gap, Math.PI + gap]) {
    part(new THREE.CylinderGeometry(R, R, WT, 24, 1, true, start, arc), hull, g, 0, WT / 2, 0);
    part(inward(new THREE.CylinderGeometry(R - W, R - W, WT, 24, 1, true, start, arc)), inner, g, 0, WT / 2, 0);
  }
  part(new THREE.SphereGeometry(R, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2), hull, g, 0, WT, 0).scale.y = cap / R;
  part(inward(new THREE.SphereGeometry(R - W, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2)), inner, g, 0, WT, 0).scale.y = (cap - W) / (R - W);
  part(new THREE.CylinderGeometry(R, R, B.slab, 24), trim, g, 0, -B.slab / 2, 0);
  part(new THREE.CylinderGeometry(R - W, R - W, 0.02, 24), m.get(C.floor), g, 0, 0.01, 0);
  // Each doorway (port 0 at −z first): two posts, a lintel, and the hatch shown while its port is not joined.
  for (const side of [-1, 1]) {
    const z = side * (R - W / 2);
    for (const sx of [-1, 1]) part(new THREE.BoxGeometry(0.1, D.height, W + 0.04), trim, g, sx * (D.width / 2 + 0.05), D.height / 2, z);
    part(new THREE.BoxGeometry(D.width + 0.2, WT - D.height, W + 0.04), hull, g, 0, (WT + D.height) / 2, z);
    doors.push(part(new THREE.BoxGeometry(D.width, D.height, W), m.get(C.dark), g, 0, D.height / 2, z));
  }
  const [sw, sh] = B.screenSize;
  const s = part(new THREE.PlaneGeometry(sw, sh), screen ?? m.get(C.dark), g, R - W - 0.03, 1.5, 0);
  s.rotation.y = -Math.PI / 2; // facing in, toward −x
  return s;
}

/** A corridor or an airlock: a tube with a floor, a rim at each end and an end wall shown while that door is shut. */
function tube(kind: 'corridor' | 'airlock', g: THREE.Group, m: ModelMaterials, doors: THREE.Object3D[]): void {
  const d = MODULES[kind], r = d.half.x, len = 2 * d.half.z, W = B.wall, D = B.door, cy = d.height / 2 - B.slab / 2;
  const hull = m.get(C.hull, { rough: 0.6 }), inner = m.get(C.inner), trim = m.get(C.trim);
  part(new THREE.CylinderGeometry(r, r, len, 16, 1, true), hull, g, 0, cy, 0).rotation.x = Math.PI / 2;
  part(inward(new THREE.CylinderGeometry(r - W, r - W, len, 16, 1, true)), inner, g, 0, cy, 0).rotation.x = Math.PI / 2;
  part(new THREE.BoxGeometry(2 * (r - W), 0.04, len), m.get(C.floor), g, 0, -0.02, 0);
  // The ends, −z first: for the airlock, its inner end, then its outer end.
  for (const side of [-1, 1]) {
    part(new THREE.TorusGeometry(r, 0.06, 6, 16), trim, g, 0, cy, side * d.half.z);
    const end = new THREE.Group();
    end.position.set(0, cy, side * (d.half.z - W / 2));
    part(new THREE.CircleGeometry(r - 0.02, 16), hull, end, 0, 0, (side * W) / 2).rotation.y = side > 0 ? 0 : Math.PI;
    part(new THREE.CircleGeometry(r - W, 16), inner, end, 0, 0, (-side * W) / 2).rotation.y = side > 0 ? Math.PI : 0;
    part(new THREE.BoxGeometry(D.width, D.height, W + 0.02), m.get(kind === 'airlock' ? C.warn : C.dark), end, 0, D.height / 2 - cy, 0);
    g.add(end);
    doors.push(end);
  }
  if (kind === 'airlock') part(new THREE.BoxGeometry(0.2, 0.08, 0.05), m.get(C.glow, { glow: true }), g, r * 0.6, cy + r * 0.75, d.half.z + 0.03);
}

/** The solar array: a mast and a tilted panel of cells, from panelLow to panelHigh. */
function solar(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.solar, S = B.solar, mid = (S.panelLow + S.panelHigh) / 2;
  part(new THREE.CylinderGeometry(0.1, 0.14, mid, 8), m.get(C.trim, { metal: 0.5, rough: 0.4 }), g, 0, mid / 2, 0);
  const panel = new THREE.Group();
  panel.position.set(0, mid, 0);
  panel.rotation.x = -Math.asin((S.panelHigh - S.panelLow) / (2 * d.half.z));
  part(new THREE.BoxGeometry(2 * d.half.x, 0.05, 2 * d.half.z), m.get(C.cell, { metal: 0.3, rough: 0.25 }), panel, 0, 0.03, 0);
  part(new THREE.BoxGeometry(2 * d.half.x + 0.08, 0.04, 2 * d.half.z + 0.08), m.get(C.trim), panel);
  g.add(panel);
}

/** The water extractor: a box with a hopper on top, a pipe and a lit mark. */
function extractor(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.extractor, w = 2 * d.half.x;
  part(new THREE.BoxGeometry(w, 1.5, w), m.get(C.hull, { rough: 0.6 }), g, 0, 0.75, 0);
  part(new THREE.BoxGeometry(w + 0.04, 0.12, w + 0.04), m.get(C.trim), g, 0, 1.5, 0);
  part(new THREE.CylinderGeometry(0.95, 0.45, 0.9, 4), m.get(C.trim, { metal: 0.4, rough: 0.5 }), g, 0, 2.0, 0).rotation.y = Math.PI / 4;
  part(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 8), m.get(C.tank, { metal: 0.5, rough: 0.4 }), g, d.half.x, 0.8, 0);
  part(new THREE.BoxGeometry(0.25, 0.1, 0.04), m.get(C.glow, { glow: true }), g, 0, 1.1, d.half.z + 0.02);
}

/** The oxygen generator: a box with two upright tanks and a lit mark. */
function generator(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.generator, w = 2 * d.half.x, tank = m.get(C.tank, { metal: 0.5, rough: 0.35 });
  part(new THREE.BoxGeometry(w, 1.0, w), m.get(C.hull, { rough: 0.6 }), g, 0, 0.5, 0);
  for (const x of [-0.5, 0.5]) {
    part(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 12), tank, g, x, 1.35, 0);
    part(new THREE.SphereGeometry(0.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), tank, g, x, 1.7, 0);
  }
  part(new THREE.BoxGeometry(0.25, 0.1, 0.04), m.get(C.glow, { glow: true }), g, 0, 0.7, d.half.z + 0.02);
}

/** Builds a module's model from the shared materials; the habitat's screen uses `screen` when given. */
export function buildModule(kind: ModuleKind, mats: ModelMaterials, screen?: THREE.Material): ModuleModel {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const doors: THREE.Object3D[] = [];
  let scr: THREE.Mesh | null = null;
  switch (kind) {
    case 'habitat': scr = habitat(body, mats, doors, screen); break;
    case 'airlock':
    case 'corridor': tube(kind, body, mats, doors); break;
    case 'solar': solar(body, mats); break;
    case 'extractor': extractor(body, mats); break;
    case 'generator': generator(body, mats); break;
  }
  const d = MODULES[kind], leg = mats.get(C.trim, { metal: 0.4, rough: 0.5 });
  const legs = CORNERS.map(([sx, sz]) =>
    part(new THREE.CylinderGeometry(0.07, 0.09, 1, 6).translate(0, -0.5, 0), leg, root, sx * d.half.x * d.legs, 0, sz * d.half.z * d.legs));
  const model: ModuleModel = { root, body, legs, doors, screen: scr };
  setLegs(model, [B.legMin, B.legMin, B.legMin, B.legMin]);
  return model;
}

/** Sets the legs' lengths, m, in CORNERS order. */
export function setLegs(m: ModuleModel, legs: readonly number[]): void {
  m.legs.forEach((l, i) => l.scale.set(1, Math.max(0.01, legs[i] ?? 0), 1));
}

/** How far a new module has unfolded, 0 to 1: the body grows up from its floor. */
export function setUnfold(m: ModuleModel, k: number): void {
  m.body.scale.set(1, Math.max(0.02, Math.min(1, k)), 1);
}

/** The ghost's one see-through material; its colour turns green or red (a uniform: no new program). */
export function ghostMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color: B.ghostOk, transparent: true, opacity: B.ghostOpacity, depthWrite: false });
}

/** Draws every mesh of a model in the ghost's material, casting and taking no shadow. */
export function paintGhost(m: ModuleModel, mat: THREE.Material): void {
  m.root.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    c.material = mat;
    c.castShadow = c.receiveShadow = false;
  });
}
