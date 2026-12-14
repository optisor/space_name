import * as THREE from 'three';
import { MODULES, type BuildKind, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { CORNERS } from './base';
import { part, type ModelMaterials } from './itemModels';

const B = T.base;
/** Colours: hull panels, the lining, trim, dark parts, the floor, solar cells, tanks, the lit marks and the airlock's doors. */
const C = { hull: 0xd9dcd6, inner: 0xbfc4c8, trim: 0x5a6068, dark: 0x2a2e35, floor: 0x6a6e74, cell: 0x2f55a8, tank: 0xb8bec6, glow: 0x5dff8f, warn: 0xffb030 } as const;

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

/** The direction each module is pictured from on the build strip; the solar array from the side its cells face. */
export const MODULE_VIEW: Readonly<Record<ModuleKind, readonly [number, number, number]>> = {
  habitat: [1, 0.8, 1.3], airlock: [1.2, 0.7, 1], corridor: [1.3, 0.7, 0.8], solar: [0.9, 0.7, -1.2],
  extractor: [1, 0.8, 1.2], generator: [1, 0.8, 1.2],
};

/** The direction each build kind is pictured from on the build strip. */
export const BUILD_VIEW: Readonly<Record<BuildKind, readonly [number, number, number]>> = {
  solar: [0.9, 0.7, -1.2], extractor: [1, 0.8, 1.2], generator: [1, 0.8, 1.2], hatch: [1.2, 0.6, 1.6],
};

/** An airlock hatch's model: the frame, the door and a status screen on each face (front first). */
export interface HatchModel { root: THREE.Group; screens: [THREE.Mesh, THREE.Mesh] }

/**
 * An airlock hatch (base part 1b, 4): a frame filling its two cells, a recessed door in the airlock colour with a lit
 * mark over it, and a small status screen on each face, drawn with `screen` when given. The origin is the middle of
 * its floor; its front faces +z.
 */
export function buildHatch(mats: ModelMaterials, screen?: THREE.Material): HatchModel {
  const root = new THREE.Group(), [w, h, d] = B.hatch.size, [sw, sh] = B.hatch.screenSize, t = 0.1, door = d - 0.3;
  const frame = mats.get(C.trim, { metal: 0.4, rough: 0.5 });
  for (const sx of [-1, 1]) part(new THREE.BoxGeometry(t, h, d), frame, root, sx * (w / 2 - t / 2), h / 2, 0);
  for (const y of [t / 2, h - t / 2]) part(new THREE.BoxGeometry(w - 2 * t, t, d), frame, root, 0, y, 0);
  part(new THREE.BoxGeometry(w - 2 * t, h - 2 * t, door), mats.get(C.warn), root, 0, h / 2, 0);
  const glow = mats.get(C.glow, { glow: true }), dark = mats.get(C.dark);
  const screens: THREE.Mesh[] = [];
  for (const side of [1, -1]) {
    const z = side * (door / 2 + 0.005);
    part(new THREE.BoxGeometry(0.3, 0.05, 0.01), glow, root, 0, h - t - 0.08, z);
    const s = part(new THREE.PlaneGeometry(sw, sh), screen ?? dark, root, 0, 1.3, z);
    s.rotation.y = side > 0 ? 0 : Math.PI;
    screens.push(s);
  }
  return { root, screens: [screens[0], screens[1]] };
}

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

/** M the habitat's wall arcs run up behind the whole ring over its doorways. */
const HABITAT_LAP = 0.12;

/**
 * A collar round a doorway of a round wall of radius R, flat on the port's plane and reaching back to the wall: it
 * fills the wedge between the curved wall and a joined tube's flat end, so a look out of that end meets no sky. As big
 * as the widest tube's rim, its opening the door's; its face at z = 0, toward +z.
 */
function collar(R: number): THREE.ExtrudeGeometry {
  const big = (['airlock', 'corridor'] as const).map((k) => tubeProfiles(k).hull).reduce((a, b) => (a.half >= b.half ? a : b));
  const outer = { ...grow(big, RIM.out), bottom: big.bottom, bottomR: big.bottomR }, D = B.door, w = D.width / 2;
  const shape = profileShape(outer);
  shape.holes.push(new THREE.Path([new THREE.Vector2(-w, 0), new THREE.Vector2(-w, D.height), new THREE.Vector2(w, D.height), new THREE.Vector2(w, 0)]));
  const depth = R - Math.sqrt(R * R - outer.half * outer.half) + 0.01;
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -depth);
}

/** The habitat: a straight wall with a doorway at each port, a dome over it, a floor and the wall screen. */
function habitat(g: THREE.Group, m: ModelMaterials, doors: THREE.Object3D[], screen?: THREE.Material): THREE.Mesh {
  const d = MODULES.habitat, R = d.half.x, W = B.wall, WT = B.habitatWall, D = B.door, cap = d.height - WT;
  const hull = m.get(C.hull, { rough: 0.6 }), inner = m.get(C.inner), trim = m.get(C.trim);
  // The wall, outside and lining: up to the doorways' tops in two arcs that leave them at ±z (a cylinder's angle 0 is
  // +z), a whole ring above. The ring's facets match the dome's; the arcs' do not, so they run a little up behind it.
  const gap = Math.asin(D.width / 2 / R), arc = Math.PI - 2 * gap, low = D.height + HABITAT_LAP, high = WT - D.height;
  for (const [r, mat, turn] of [[R, hull, false], [R - W, inner, true]] as const) {
    const face = <G extends THREE.BufferGeometry>(geo: G): G => (turn ? inward(geo) : geo);
    for (const start of [gap, Math.PI + gap]) part(face(new THREE.CylinderGeometry(r, r, low, 24, 1, true, start, arc)), mat, g, 0, low / 2, 0);
    part(face(new THREE.CylinderGeometry(r, r, high, 24, 1, true)), mat, g, 0, D.height + high / 2, 0);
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
    const c = part(collar(R), trim, g, 0, 0, side * R);
    if (side < 0) c.rotation.y = Math.PI;
  }
  const [sw, sh] = B.screenSize;
  const s = part(new THREE.PlaneGeometry(sw, sh), screen ?? m.get(C.dark), g, R - W - 0.03, 1.5, 0);
  s.rotation.y = -Math.PI / 2; // facing in, toward −x
  return s;
}

/** A tube's cross-section: half width, floor and top, and the radii of its top and bottom corners, m. */
export interface Profile { half: number; bottom: number; top: number; topR: number; bottomR: number }

/** The profile grown (or shrunk, for a negative d) by d all round. */
const grow = (p: Profile, d: number): Profile =>
  ({ half: p.half + d, bottom: p.bottom - d, top: p.top + d, topR: p.topR + d, bottomR: p.bottomR > 0 ? p.bottomR + d : 0 });

/**
 * The outline of a profile in the cross-section's plane (x across, y up), anticlockwise from the bottom's right end
 * round over the top to its left end: the bottom edge, closing it, is left for the caller.
 */
export function outline(p: Profile, seg = 6): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const arc = (cx: number, cy: number, r: number, a0: number) => {
    if (r <= 0) return void pts.push(new THREE.Vector2(cx, cy));
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push(new THREE.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a)));
    }
  };
  const xb = p.half - p.bottomR, xt = p.half - p.topR;
  arc(xb, p.bottom + p.bottomR, p.bottomR, -Math.PI / 2);
  arc(xt, p.top - p.topR, p.topR, 0);
  arc(-xt, p.top - p.topR, p.topR, Math.PI / 2);
  arc(-xb, p.bottom + p.bottomR, p.bottomR, Math.PI);
  return pts;
}

/** A shape filling a profile. */
const profileShape = (p: Profile): THREE.Shape => new THREE.Shape(outline(p));

/**
 * The surface swept by an outline along z, from −len/2 to len/2, facing out (`closed` adds the bottom edge). Its
 * triangles are wound so the side away from the outline's inside is the front.
 */
export function sweep(pts: readonly THREE.Vector2[], len: number, closed: boolean): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], n = pts.length;
  for (const p of pts) pos.push(p.x, p.y, -len / 2, p.x, p.y, len / 2);
  const edges = closed ? n : n - 1;
  for (let i = 0; i < edges; i++) {
    const a = 2 * i, b = 2 * ((i + 1) % n);
    idx.push(a, b, b + 1, a, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A corridor's or an airlock's cross-sections (base design, 2): the lining bounds the collision shape's box room
 * (floor, walls at half.x − wall, ceiling at height − wall) with rounded top corners, the hull is the lining grown by
 * the wall, its bottom on the slab.
 */
export function tubeProfiles(kind: 'corridor' | 'airlock'): { lining: Profile; hull: Profile } {
  const d = MODULES[kind];
  const lining: Profile = { half: d.half.x - B.wall, bottom: 0, top: d.height - B.wall, topR: B.tubeCorner, bottomR: 0 };
  const hull: Profile = { ...grow(lining, B.wall), bottom: -B.slab, bottomR: B.tubeCorner / 2 };
  return { lining, hull };
}

/** The part of a convex polygon where keep(p) ≥ 0 (a straight cut: keep is linear). */
function clip(pts: readonly THREE.Vector2[], keep: (p: THREE.Vector2) => number): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], ka = keep(a), kb = keep(b);
    if (ka >= 0) out.push(a);
    if ((ka >= 0) !== (kb >= 0)) out.push(a.clone().lerp(b, ka / (ka - kb)));
  });
  return out;
}

/**
 * A convex outline with a door's opening (D.width by D.height, standing on y = 0 in the middle) taken out, as the
 * shapes left round it: the sides, the part over it (none if the opening reaches the top) and the part under it.
 * The opening may run out through the outline's rounded corners, which a hole could not.
 */
export function doorwayCut(pts: readonly THREE.Vector2[]): THREE.Shape[] {
  const w = B.door.width / 2, h = B.door.height;
  const mid = clip(clip(pts, (p) => p.x + w), (p) => w - p.x);
  return [clip(pts, (p) => -w - p.x), clip(pts, (p) => p.x - w), clip(mid, (p) => p.y - h), clip(mid, (p) => -p.y)]
    .filter((s) => s.length >= 3 && Math.abs(THREE.ShapeUtils.area(s)) > 1e-6)
    .map((s) => new THREE.Shape(s));
}

/** How far a tube's end rim stands out of its hull, and how deep it runs along the tube, m. */
const RIM = { out: 0.05, depth: 0.12, lip: 0.01 } as const;

/**
 * A corridor or an airlock: a tube with a floor, lined all round inside (the hull's inside face drawn as well), a rim
 * framing each end (it closes the gap between hull and lining, so an open end shows the next module, not the sky) and
 * an end wall shown while that door is shut.
 */
function tube(kind: 'corridor' | 'airlock', g: THREE.Group, m: ModelMaterials, doors: THREE.Object3D[]): void {
  const d = MODULES[kind], len = 2 * d.half.z, W = B.wall, D = B.door;
  const hull = m.get(C.hull, { rough: 0.6 }), inner = m.get(C.inner), trim = m.get(C.trim);
  const { lining, hull: shell } = tubeProfiles(kind);
  const hole = grow(lining, -RIM.lip);
  part(sweep(outline(shell), len, true), hull, g);
  part(inward(sweep(outline(lining), len, false)), inner, g);
  // The hull's inside too, so a view the near plane clips through the lining (a jump to the roof) meets the wall.
  part(inward(sweep(outline(shell), len, true)), inner, g);
  part(new THREE.BoxGeometry(2 * lining.half, 0.04, len), m.get(C.floor), g, 0, -0.02, 0);
  const rimShape = profileShape({ ...grow(shell, RIM.out), bottom: shell.bottom, bottomR: shell.bottomR });
  rimShape.holes.push(new THREE.Path(outline(hole)));
  // An end wall's faces, run down to the slab's bottom, with the collision shape's doorway cut out of them.
  const endFace = (p: Profile): THREE.ShapeGeometry => new THREE.ShapeGeometry(doorwayCut(outline({ ...p, bottom: shell.bottom, bottomR: 0 })));
  const doorMat = m.get(kind === 'airlock' ? C.warn : C.dark), jamb = W - 0.004;
  // The ends, −z first: for the airlock, its inner end, then its outer end. The end wall always stands; only the door
  // in its doorway is shown while shut.
  for (const side of [-1, 1]) {
    const rim = new THREE.ExtrudeGeometry(rimShape, { depth: RIM.depth, bevelEnabled: false, curveSegments: 1 });
    part(rim.translate(0, 0, -RIM.depth / 2), trim, g, 0, 0, side * (d.half.z - RIM.depth / 2));
    const end = new THREE.Group();
    end.position.set(0, 0, side * (d.half.z - W / 2));
    part(endFace(hole), hull, end, 0, 0, (side * W) / 2).rotation.y = side > 0 ? 0 : Math.PI;
    part(endFace(lining), inner, end, 0, 0, (-side * W) / 2).rotation.y = side > 0 ? Math.PI : 0;
    // The doorway's sides and top, between the faces, so an open door shows no gap in the wall.
    for (const sx of [-1, 1]) part(new THREE.BoxGeometry(0.1, D.height, jamb), trim, end, sx * (D.width / 2 + 0.05), D.height / 2, 0);
    part(new THREE.BoxGeometry(D.width + 0.2, 0.1, jamb), trim, end, 0, D.height + 0.05, 0);
    g.add(end);
    doors.push(part(new THREE.BoxGeometry(D.width, D.height, W + 0.02), doorMat, end, 0, D.height / 2, 0));
  }
  if (kind === 'airlock') part(new THREE.BoxGeometry(0.2, 0.08, 0.05), m.get(C.glow, { glow: true }), g, 0, d.height - W / 2, d.half.z + 0.03);
}

/** The solar array: a mast and a tilted panel of cells, from panelLow to panelHigh. */
function solar(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.solar, S = B.solar, mid = (S.panelLow + S.panelHigh) / 2;
  part(new THREE.CylinderGeometry(0.1, 0.14, mid, 8), m.get(C.trim, { metal: 0.5, rough: 0.4 }), g, 0, mid / 2, 0);
  const panel = new THREE.Group();
  panel.position.set(0, mid, 0);
  panel.rotation.x = -Math.asin((S.panelHigh - S.panelLow) / (2 * d.half.z));
  part(new THREE.BoxGeometry(2 * d.half.x, 0.05, 2 * d.half.z), m.get(C.cell, { metal: 0.15, rough: 0.35 }), panel, 0, 0.03, 0);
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
export function paintGhost(m: { root: THREE.Object3D }, mat: THREE.Material): void {
  m.root.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    c.material = mat;
    c.castShadow = c.receiveShadow = false;
  });
}
