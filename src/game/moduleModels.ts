import * as THREE from 'three';
import { MODULES, type BuildKind, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { CORNERS } from './base';
import { part, type ModelMaterials } from './itemModels';

const B = T.base;
/** Colours: hull panels, trim, dark parts, solar cells, tanks, the lit marks, the hatch's door and the storage unit's body. */
const C = { hull: 0xd9dcd6, trim: 0x5a6068, dark: 0x2a2e35, cell: 0x2f55a8, tank: 0xb8bec6, glow: 0x5dff8f, warn: 0xffb030, store: 0x8696aa } as const;

/**
 * A machine's model (base design, 2): the origin is the middle of its floor, legs hang from y = 0. Shapes and colours
 * live here, as the lander's and the mule's do in their models.
 */
export interface ModuleModel {
  root: THREE.Group;
  /** Everything above the legs; scaled up from the floor while it unfolds. */
  body: THREE.Group;
  /** Four legs in CORNERS order, a metre tall at scale 1, hanging down from the floor. */
  legs: THREE.Mesh[];
  /** A storage unit's light (logistics design, 3): green while it has room, amber when not, one shown at a time. */
  lights?: StoreLights;
}

/** The two panels of a storage unit's light, in the body (so they unfold with it); `setStoreLight` shows one. */
export interface StoreLights { green: THREE.Mesh; amber: THREE.Mesh }

/** The direction each build kind is pictured from on the build strip. */
export const BUILD_VIEW: Readonly<Record<BuildKind, readonly [number, number, number]>> = {
  // The storage unit from its −z side, where its light is.
  solar: [0.9, 0.7, -1.2], extractor: [1, 0.8, 1.2], generator: [1, 0.8, 1.2], hatch: [1.2, 0.6, 1.6], storage: [1.1, 0.75, -1.2],
  // A belt metre from above and its side, its chevrons pointing off to the right.
  belt: [-1.1, 1.3, 0.5],
  // Placeholders until the power pieces' models are made (mines stage 2).
  pole: [1, 0.8, 1.2], battery: [1, 0.8, 1.2], lamp: [1, 0.8, 1.2], polelamp: [1, 0.8, 1.2],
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

/**
 * The storage unit (logistics design, 3): a grey-blue box, a rim round its top and a small hatch on it reaching its full
 * height, and on its −z face, half-way up, its light: a green panel and an amber one in the same place, the green
 * shown. Both are the lit marks' kind of material, so showing one or the other compiles nothing.
 */
function storage(g: THREE.Group, m: ModelMaterials): StoreLights {
  const d = MODULES.storage, w = 2 * d.half.x, rim = 0.12, hatch = 0.18, box = d.height - rim - hatch;
  part(new THREE.BoxGeometry(w, box, w), m.get(C.store, { metal: 0.3, rough: 0.55 }), g, 0, box / 2, 0);
  const trim = m.get(C.trim, { metal: 0.4, rough: 0.5 });
  part(new THREE.BoxGeometry(w + 0.08, rim, w + 0.08), trim, g, 0, box + rim / 2, 0);
  part(new THREE.BoxGeometry(0.7, hatch, 0.7), trim, g, 0, box + rim + hatch / 2, 0);
  part(new THREE.BoxGeometry(0.12, 0.05, 0.12), m.get(C.dark), g, 0.2, d.height + 0.025, 0);
  // The light: a dark frame, and the two panels just proud of it.
  const y = d.height / 2, z = -d.half.z;
  part(new THREE.BoxGeometry(0.62, 0.42, 0.03), m.get(C.dark), g, 0, y, z - 0.015);
  const green = part(new THREE.BoxGeometry(0.5, 0.3, 0.02), m.get(C.glow, { glow: true }), g, 0, y, z - 0.04);
  const amber = part(new THREE.BoxGeometry(0.5, 0.3, 0.02), m.get(C.warn, { glow: true }), g, 0, y, z - 0.04);
  amber.visible = false;
  return { green, amber };
}

/** Shows a storage unit's green light (room for another light block) or its amber one: two visibility writes. */
export function setStoreLight(l: StoreLights, full: boolean): void {
  l.green.visible = !full;
  l.amber.visible = full;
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

/** A placeholder battery until its model is made (mines stage 2): a plain box its size. */
function battery(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.battery;
  part(new THREE.BoxGeometry(2 * d.half.x, d.height, 2 * d.half.z), m.get(C.hull, { rough: 0.6 }), g, 0, d.height / 2, 0);
}

/** Builds a machine's model from the shared materials. */
export function buildModule(kind: ModuleKind, mats: ModelMaterials): ModuleModel {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  let lights: StoreLights | undefined;
  if (kind === 'solar') solar(body, mats);
  else if (kind === 'extractor') extractor(body, mats);
  else if (kind === 'storage') lights = storage(body, mats);
  else if (kind === 'battery') battery(body, mats);
  else generator(body, mats);
  const d = MODULES[kind], leg = mats.get(C.trim, { metal: 0.4, rough: 0.5 });
  const legs = CORNERS.map(([sx, sz]) =>
    part(new THREE.CylinderGeometry(0.07, 0.09, 1, 6).translate(0, -0.5, 0), leg, root, sx * d.half.x * d.legs, 0, sz * d.half.z * d.legs));
  const model: ModuleModel = lights ? { root, body, legs, lights } : { root, body, legs };
  setLegs(model, [B.legMin, B.legMin, B.legMin, B.legMin]);
  return model;
}

/** Sets the legs' lengths, m, in CORNERS order. */
export function setLegs(m: ModuleModel, legs: readonly number[]): void {
  m.legs.forEach((l, i) => l.scale.set(1, Math.max(0.01, legs[i] ?? 0), 1));
}

/** How far a new machine has unfolded, 0 to 1: the body grows up from its floor. */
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
