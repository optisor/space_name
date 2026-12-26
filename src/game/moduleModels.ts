import * as THREE from 'three';
import { MODULES, type BuildKind, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { CORNERS, MOUNT_SIDES, isSource } from './base';
import { part, type ModelMaterials } from './itemModels';
import { RADIATORS, isReactor } from './reactor';
import { machineMount, screenMount, type ScreenMount } from './screenMounts';
import { SMALL_YARD, specOf, type YardSpec } from './yard';
import { buildCrane, buildYard, type YardModel } from './yardModel';
import { buildLauncher, type LauncherModel } from './launcherModel';

const B = T.base, PM = T.power.model, PC = T.power.colours;
/** Colours: hull panels, trim, dark parts, solar cells, tanks, the lit marks, the hatch's door and the storage unit's body. */
const C = { hull: 0xd9dcd6, trim: 0x5a6068, dark: 0x2a2e35, cell: 0x2f55a8, tank: 0xb8bec6, glow: 0x5dff8f, warn: 0xffb030, store: 0x8696aa } as const;
const CELL_LOOK = { metal: 0.15, rough: 0.35 } as const;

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
  /** A source's socket (mines stage 2): its middle is the access point, where wires meet it. */
  socket?: THREE.Mesh;
  /** The status screen's plane (equipment screens), on the pieces that have one, in the body. */
  screen?: THREE.Mesh;
  /** A solar array's screen, its plate and its post: hidden on a panel that isn't its row's first (solar rows). */
  screenParts?: THREE.Mesh[];
  /** A reactor's light by its screen (reactors design): one look shown at a time. */
  reactorLight?: ReactorLight;
  /** A solar array's cells: their material shows the dust on them (setDust). */
  cells?: THREE.Mesh;
  /** Which of the dust looks the cells show now. */
  dustLook?: number;
  /** A storage yard's moving parts, posed by the session. */
  yard?: YardModel;
  /** A cargo launcher's lights and pod, posed by the session. */
  launcher?: LauncherModel;
}

/** A reactor's light by its screen: green running, amber hot, dark shut down; one shown at a time. */
export interface ReactorLight { run: THREE.Mesh; hot: THREE.Mesh; off: THREE.Mesh }
export type ReactorLook = 'run' | 'hot' | 'off';
export function setReactorLight(l: ReactorLight, look: ReactorLook): void {
  l.run.visible = look === 'run';
  l.hot.visible = look === 'hot';
  l.off.visible = look === 'off';
}

/** Looks from clean to covered. */
const DUST_LOOKS = 8;
const clean = new THREE.Color(C.cell), covered = new THREE.Color(T.weather.view.sand);
const DUST_COLOURS = Array.from({ length: DUST_LOOKS + 1 }, (_, i) => clean.clone().lerp(covered, (i / DUST_LOOKS) * 0.9).getHex());

/**
 * Colours a solar array's cells by the dust on them, 0 to 1 (day and night design, 7): plain materials like the clean
 * cells' own, so no program is built.
 */
export function setDust(m: ModuleModel, mats: ModelMaterials, share: number): void {
  if (!m.cells) return;
  const look = Math.round(Math.max(0, Math.min(1, share)) * DUST_LOOKS);
  if (look === (m.dustLook ?? 0)) return;
  m.dustLook = look;
  m.cells.material = mats.get(DUST_COLOURS[look], CELL_LOOK);
}

/** Shows or hides a solar array's screen with its plate and post (solar rows); nothing for another machine. */
export function setScreenShown(m: ModuleModel, shown: boolean): void {
  if (m.screenParts) for (const p of m.screenParts) p.visible = shown;
}

/** The two panels of a storage unit's light, in the body (so they unfold with it); `setStoreLight` shows one. */
export interface StoreLights { green: THREE.Mesh; amber: THREE.Mesh }

/** The direction each build kind is pictured from on the build bar. */
export const BUILD_VIEW: Readonly<Record<BuildKind, readonly [number, number, number]>> = {
  // The storage unit from its −z side, where its light is.
  solar: [0.9, 0.7, -1.2], extractor: [1, 0.8, 1.2], generator: [1, 0.8, 1.2], hatch: [1.2, 0.6, 1.6], storage: [1.1, 0.75, -1.2],
  // A belt metre from above and its side, its chevrons pointing off to the right.
  belt: [-1.1, 1.3, 0.5], fork: [-0.7, 1.6, -0.9],
  // The power pieces (mines stage 2): the battery from its +x side, where its mast is; the wall lamp from in front.
  pole: [1, 0.5, 1.2], battery: [1.3, 0.8, 0.9], lamp: [0.6, 0.5, 1.4], polelamp: [1, 0.5, 1.2],
  // Upright belt and lift (mines stages 3 and 4): from the side, a little above.
  upbelt: [1, 0.5, 1.2], lift: [1, 0.5, 1.2], biglift: [1, 0.5, 1.2],
  // Reactors (reactors design): the two reactors from −z, where both screens are; the enricher from the front.
  smr: [1.1, 0.8, -1.2], bigreactor: [0.9, 0.6, -1.2], enricher: [1, 0.8, 1.2], venttap: [1, 0.8, 1.2], fuelmaker: [-0.9, 0.7, -1.3],
  // The storage yard's arm from its tray's side, where its control post is.
  yardarm: [1.1, 0.5, 1.2],
  // The rail crane from its tray's end; a section of rail from above.
  railcrane: [1, 0.55, 0.9], rail: [0.9, 1, 1.1],
  launcher: [-0.9, 0.35, -1.3],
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

/** The solar array: a mast and a tilted panel of cells, from panelLow to panelHigh; its cells. */
function solar(g: THREE.Group, m: ModelMaterials): THREE.Mesh {
  const d = MODULES.solar, S = B.solar, mid = (S.panelLow + S.panelHigh) / 2;
  part(new THREE.CylinderGeometry(0.1, 0.14, mid, 8), m.get(C.trim, { metal: 0.5, rough: 0.4 }), g, 0, mid / 2, 0);
  const panel = new THREE.Group();
  panel.position.set(0, mid, 0);
  panel.rotation.x = -Math.asin((S.panelHigh - S.panelLow) / (2 * d.half.z));
  const cells = part(new THREE.BoxGeometry(2 * d.half.x, 0.05, 2 * d.half.z), m.get(C.cell, CELL_LOOK), panel, 0, 0.03, 0);
  part(new THREE.BoxGeometry(2 * d.half.x + 0.08, 0.04, 2 * d.half.z + 0.08), m.get(C.trim), panel);
  g.add(panel);
  return cells;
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

/**
 * The battery (mines stage 2): a squat dark box with a trim rim, two terminals and a green light on top.
 */
function battery(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.battery, w = PM.batteryBox, rim = 0.08, box = d.height - 0.35;
  part(new THREE.BoxGeometry(w, box, w), m.get(PC.battery, { metal: 0.3, rough: 0.55 }), g, 0, box / 2, 0);
  const trim = m.get(C.trim, { metal: 0.4, rough: 0.5 });
  part(new THREE.BoxGeometry(w + 0.06, rim, w + 0.06), trim, g, 0, box + rim / 2, 0);
  part(new THREE.BoxGeometry(w + 0.06, rim, w + 0.06), trim, g, 0, rim / 2, 0);
  for (const z of [-0.25, 0.25]) part(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), m.get(PC.copper, { metal: 0.6, rough: 0.4 }), g, -0.25, box + rim + 0.06, z);
  part(new THREE.BoxGeometry(0.3, 0.05, 0.3), m.get(PC.batteryLight, { glow: true }), g, 0.15, box + rim + 0.025, 0);
}

/** A bank of radiator fins filling RADIATORS[kind] (x across, fins thin across z), in a group named 'radiators'. */
function radiators(g: THREE.Group, m: ModelMaterials, kind: 'smr' | 'bigreactor'): void {
  const r = RADIATORS[kind], grp = new THREE.Group(), fin = m.get(C.trim, { metal: 0.5, rough: 0.45 });
  grp.name = 'radiators';
  const n = Math.max(4, Math.round((r.z1 - r.z0) / 0.3)), t = 0.04;
  for (let i = 0; i < n; i++) {
    const z = r.z0 + ((i + 0.5) * (r.z1 - r.z0)) / n;
    part(new THREE.BoxGeometry(r.x1 - r.x0, r.top - 0.3, t), fin, grp, (r.x0 + r.x1) / 2, 0.3 + (r.top - 0.3) / 2, z);
  }
  part(new THREE.BoxGeometry(r.x1 - r.x0, 0.06, r.z1 - r.z0), fin, grp, (r.x0 + r.x1) / 2, r.top - 0.03, (r.z0 + r.z1) / 2);
  g.add(grp);
}

/** The lit marks beside a reactor's screen. */
function reactorLight(g: THREE.Group, m: ModelMaterials, at: ScreenMount): ReactorLight {
  const nx = Math.sin(at.yaw), nz = Math.cos(at.yaw), y = at.y + 0.35;
  const mk = (c: number, glow: boolean) => part(new THREE.BoxGeometry(0.24, 0.1, 0.02), m.get(c, glow ? { glow: true } : {}), g, at.x + nx * 0.005, y, at.z + nz * 0.005);
  const l = { run: mk(C.glow, true), hot: mk(C.warn, true), off: mk(C.dark, false) };
  for (const p of [l.run, l.hot, l.off]) p.rotation.y = at.yaw;
  setReactorLight(l, 'off');
  return l;
}

/**
 * A radiation sign (reactors design) facing +z at (x, y, z): a yellow disc, three black blades and a yellow centre, in
 * a group named 'radiationSign'. Its geometry is its own (models free theirs when dropped); its materials are shared.
 */
function radiationSign(g: THREE.Group, m: ModelMaterials, x: number, y: number, z: number, r: number): void {
  const grp = new THREE.Group(), yellow = m.get(0xe2c230, { rough: 0.5 }), black = m.get(C.dark);
  grp.name = 'radiationSign';
  grp.position.set(x, y, z);
  part(new THREE.CircleGeometry(r, 24), yellow, grp);
  for (let i = 0; i < 3; i++) {
    part(new THREE.CircleGeometry(r * 0.85, 8, Math.PI / 6 + (i * 2 * Math.PI) / 3, Math.PI / 3), black, grp, 0, 0, 0.004);
  }
  part(new THREE.CircleGeometry(r * 0.2, 16), yellow, grp, 0, 0, 0.008);
  g.add(grp);
}

/** The SMR: a plinth, a round core vessel with a domed top, a control cabinet on -z, and its radiator bank on +x. */
function smr(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.smr, hull = m.get(C.hull, { rough: 0.6 });
  part(new THREE.BoxGeometry(2 * d.half.x, 0.3, 2 * d.half.z), m.get(C.trim), g, 0, 0.15, 0);
  part(new THREE.CylinderGeometry(0.9, 0.9, 2.7, 20), hull, g, -0.5, 0.3 + 1.35, 0);
  part(new THREE.SphereGeometry(0.9, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), hull, g, -0.5, 3.0, 0).scale.y = 0.55;
  part(new THREE.BoxGeometry(0.9, 1.8, 0.4), m.get(C.store, { metal: 0.3, rough: 0.55 }), g, -0.5, 0.3 + 0.9, -d.half.z + 0.2);
  radiationSign(g, m, -0.5, 0.3 + 1.35, 0.93, 0.25);
  radiators(g, m, 'smr');
}

/** The big reactor: its containment block and dome, the turbine hall, the radiator field (baseShape's parts). */
function bigReactor(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.bigreactor, hull = m.get(C.hull, { rough: 0.6 });
  part(new THREE.BoxGeometry(d.half.x - 1.2, 4.5, 2 * d.half.z), hull, g, (-d.half.x - 1.2) / 2, 2.25, 0);
  part(new THREE.SphereGeometry(3.5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.get(C.tank, { metal: 0.3, rough: 0.5 }), g, -4.6, 4.5, 0);
  part(new THREE.BoxGeometry(3, 3.5, 6), m.get(C.store, { metal: 0.3, rough: 0.55 }), g, 0.3, 1.75, 0);
  radiationSign(g, m, -5, 2.4, d.half.z + 0.01, 0.9);
  radiators(g, m, 'bigreactor');
}

/** The enricher: a box with a row of tall centrifuge tubes on top. */
function enricher(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.enricher, w = 2 * d.half.x, tube = m.get(C.tank, { metal: 0.5, rough: 0.35 });
  part(new THREE.BoxGeometry(w, 1.2, w), m.get(C.hull, { rough: 0.6 }), g, 0, 0.6, 0);
  for (let i = 0; i < 4; i++) part(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 12), tube, g, -0.6 + i * 0.4, 1.9, 0);
  part(new THREE.BoxGeometry(0.25, 0.1, 0.04), m.get(C.glow, { glow: true }), g, 0, 0.9, d.half.z + 0.02);
}

/** The fuel maker: a box with its screen, two round tanks on top, and a reel of hose at its +x end. */
function fuelMaker(g: THREE.Group, m: ModelMaterials): void {
  const d = MODULES.fuelmaker, tank = m.get(C.tank, { metal: 0.5, rough: 0.35 }), dark = m.get(C.dark, { metal: 0.4, rough: 0.5 });
  part(new THREE.BoxGeometry(2 * d.half.x - 0.3, 1.15, 2 * d.half.z), m.get(C.hull, { rough: 0.6 }), g, -0.15, 0.6, 0);
  for (const x of [-0.7, 0.35]) {
    part(new THREE.SphereGeometry(0.52, 20, 14), tank, g, x, 1.72, 0);
    part(new THREE.CylinderGeometry(0.54, 0.54, 0.1, 20), dark, g, x, 1.72, 0);
  }
  part(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 8), dark, g, -0.17, 1.72, 0).rotation.z = Math.PI / 2;
  const reel = part(new THREE.TorusGeometry(0.36, 0.11, 8, 20), m.get(PC.copper, { metal: 0.3, rough: 0.6 }), g, d.half.x - 0.16, 0.7, 0);
  reel.rotation.y = Math.PI / 2;
  part(new THREE.BoxGeometry(0.25, 0.1, 0.04), m.get(C.glow, { glow: true }), g, 0.6, 1.0, d.half.z + 0.02);
}

/** The vent tap: a squat domed hood, a ring of condenser fins round its upper half and a stack rising from the top. */
function ventTap(g: THREE.Group, m: ModelMaterials): void {
  const hull = m.get(C.hull, { rough: 0.6 }), fin = m.get(C.dark, { metal: 0.4, rough: 0.5 });
  part(new THREE.CylinderGeometry(0.85, 0.85, 1.2, 20), hull, g, 0, 0.6, 0);
  part(new THREE.SphereGeometry(0.85, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), hull, g, 0, 1.2, 0).scale.y = 0.3;
  // Half a step round, so two fins stand either side of the screen on −x and none runs through it.
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6, f = part(new THREE.BoxGeometry(0.05, 0.6, 0.3), fin, g, Math.sin(a) * 0.87, 0.9, Math.cos(a) * 0.87);
    f.rotation.y = a;
  }
  part(new THREE.CylinderGeometry(0.075, 0.075, 1, 8), m.get(C.tank, { metal: 0.5, rough: 0.35 }), g, 0, 1.8, 0);
}

/**
 * A source's mast (mines stage 2): a thin post standing mastOut past its +x side from its floor to the socket at
 * mastHeight, joined to the side by a strut. The socket's middle is the access point. The mast is a group named 'mast'.
 */
function mast(g: THREE.Group, m: ModelMaterials, kind: ModuleKind): THREE.Mesh {
  const half = MODULES[kind].half.x, x = half + T.power.mastOut, h = T.power.mastHeight, w = PM.mast, s = PM.socket;
  const grp = new THREE.Group(), steel = m.get(PC.pole, { metal: 0.5, rough: 0.45 });
  grp.name = 'mast';
  part(new THREE.BoxGeometry(w, h - s / 2, w), steel, grp, x, (h - s / 2) / 2, 0);
  part(new THREE.BoxGeometry(T.power.mastOut, w, w), steel, grp, half + T.power.mastOut / 2, 0.3, 0);
  const socket = part(new THREE.BoxGeometry(s, s, s), m.get(C.dark), grp, x, h, 0);
  part(new THREE.CylinderGeometry(s * 0.3, s * 0.3, 0.03, 8), m.get(PC.copper, { metal: 0.6, rough: 0.4 }), socket, 0, s / 2 + 0.015, 0);
  g.add(grp);
  return socket;
}

/**
 * A status screen (equipment screens) at its mount: the hatch screen's plane, drawn with `screen` (else dark), in front
 * of a dark back plate 0.04 m larger and 0.02 m thick, a hair behind it. The plane.
 */
function screenAt(g: THREE.Object3D, m: ModelMaterials, at: ScreenMount, screen?: THREE.Material, parts?: THREE.Mesh[]): THREE.Mesh {
  const [sw, sh] = B.hatch.screenSize, back = 0.011, nx = Math.sin(at.yaw), nz = Math.cos(at.yaw), dark = m.get(C.dark);
  const plate = part(new THREE.BoxGeometry(sw + 0.04, sh + 0.04, 0.02), dark, g, at.x - nx * back, at.y, at.z - nz * back);
  plate.rotation.y = at.yaw;
  const plane = part(new THREE.PlaneGeometry(sw, sh), screen ?? dark, g, at.x, at.y, at.z);
  plane.rotation.y = at.yaw;
  plane.name = 'screen';
  parts?.push(plate, plane);
  return plane;
}

/** Builds a machine's model from the shared materials; a screen kind's status screen drawn with `screen` when given; a rail crane with `rails` more sections. */
export function buildModule(kind: ModuleKind, mats: ModelMaterials, screen?: THREE.Material, rails = 0): ModuleModel {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  let lights: StoreLights | undefined, socket: THREE.Mesh | undefined;
  if (isSource(kind)) socket = mast(body, mats, kind);
  let cells: THREE.Mesh | undefined, yard: YardModel | undefined, launcher: LauncherModel | undefined;
  if (kind === 'solar') cells = solar(body, mats);
  else if (kind === 'extractor') extractor(body, mats);
  else if (kind === 'storage') lights = storage(body, mats);
  else if (kind === 'battery') battery(body, mats);
  else if (kind === 'smr') smr(body, mats);
  else if (kind === 'bigreactor') bigReactor(body, mats);
  else if (kind === 'enricher') enricher(body, mats);
  else if (kind === 'venttap') ventTap(body, mats);
  else if (kind === 'fuelmaker') fuelMaker(body, mats);
  else if (kind === 'launcher') launcher = buildLauncher(body, mats);
  else if (kind === 'yardarm') yard = buildYard(body, mats);
  else if (kind === 'railcrane') yard = buildCrane(body, mats, specOf({ kind, rails: new Array<boolean>(rails).fill(true) }));
  else generator(body, mats);
  let plane: THREE.Mesh | undefined;
  const parts: THREE.Mesh[] = [];
  let rLight: ReactorLight | undefined;
  // The solar array's stands on a post under the panel's low front edge, inside its footprint.
  if (kind === 'solar') parts.push(part(new THREE.BoxGeometry(0.06, 1.0, 0.06), mats.get(PC.pole, { metal: 0.5, rough: 0.45 }), body, 0, 0.5, -1.0));
  plane = screenAt(body, mats, machineMount(kind), screen, kind === 'solar' ? parts : undefined);
  if (isReactor(kind)) rLight = reactorLight(body, mats, machineMount(kind));
  const d = MODULES[kind], leg = mats.get(C.trim, { metal: 0.4, rough: 0.5 });
  const legs = CORNERS.map(([sx, sz]) =>
    part(new THREE.CylinderGeometry(0.07, 0.09, 1, 6).translate(0, -0.5, 0), leg, root, sx * d.half.x * d.legs, 0, sz * d.half.z * d.legs));
  const model: ModuleModel = { root, body, legs };
  if (lights) model.lights = lights;
  if (socket) model.socket = socket;
  if (plane) model.screen = plane;
  if (rLight) model.reactorLight = rLight;
  if (kind === 'solar') model.screenParts = parts;
  if (cells) model.cells = cells;
  if (launcher) model.launcher = launcher;
  if (yard) {
    // It stands on its pad, on no legs.
    model.yard = yard;
    for (const l of legs) l.visible = false;
  }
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

/**
 * A power pole or lamp model (mines stage 2), plain shapes from the shared materials under one root, ready to be a
 * ghost. `wire` is a pole's insulator, whose middle is its wire point; `plate` a bracket's wall plate; `glass` a
 * lamp's glass, dark as built (`lampGlass` gives both materials).
 */
export interface PowerModel { root: THREE.Group; glass?: THREE.Mesh; wire?: THREE.Mesh; plate?: THREE.Mesh }

/** A lamp's lit glass (glowing) and its dark glass: two shared materials, so switching compiles nothing. */
export function lampGlass(mats: ModelMaterials): { lit: THREE.MeshStandardMaterial; dark: THREE.MeshStandardMaterial } {
  return { lit: mats.get(PC.glassLit, { glow: true }), dark: mats.get(PC.glassDark, { rough: 0.3 }) };
}

const DOWN = new THREE.Vector3(0, -1, 0);
/** Turns a bracket or wall lamp (built fixed to the cell's floor, −y) so it is fixed to side `face` of MOUNT_SIDES. */
export function mountOn(root: THREE.Object3D, face: number): void {
  const [x, y, z] = MOUNT_SIDES[face] ?? MOUNT_SIDES[0];
  root.quaternion.setFromUnitVectors(DOWN, new THREE.Vector3(x, y, z));
}

/** An insulator: a short pale cylinder standing at (0, y, 0). */
function insulator(g: THREE.Group, m: ModelMaterials, y: number): THREE.Mesh {
  const [r, h] = PM.insulator;
  return part(new THREE.CylinderGeometry(r, r * 1.2, h, 8), m.get(PC.insulator, { rough: 0.35 }), g, 0, y, 0);
}

/**
 * A power pole. A floor pole's origin is the middle of its cell's floor: a grey post up to poleHeight with a crossbar
 * under the insulator at the top. A bracket's origin is its cell's middle: a wall plate on the −y side and a short arm
 * up to the insulator at the middle (`mountOn` turns it to its wall).
 */
export function buildPole(mats: ModelMaterials, bracket: boolean): PowerModel {
  const root = new THREE.Group(), steel = mats.get(PC.pole, { metal: 0.5, rough: 0.45 }), [, ih] = PM.insulator;
  if (!bracket) {
    const h = T.power.poleHeight, w = T.power.poleWidth, post = h - ih / 2;
    part(new THREE.BoxGeometry(w, post, w), steel, root, 0, post / 2, 0);
    part(new THREE.BoxGeometry(PM.crossbar, 0.06, 0.06), steel, root, 0, h - 0.15, 0);
    return { root, wire: insulator(root, mats, h) };
  }
  const [side, t] = PM.plate, armLen = 0.5 - t - ih / 2;
  const plate = part(new THREE.BoxGeometry(side, t, side), steel, root, 0, -0.5 + t / 2, 0);
  part(new THREE.BoxGeometry(PM.arm, armLen, PM.arm), steel, root, 0, -0.5 + t + armLen / 2, 0);
  return { root, wire: insulator(root, mats, 0), plate };
}

/** A wall lamp: origin its cell's middle, a small housing on the −y side with a glass square on its open face. */
export function buildWallLamp(mats: ModelMaterials): PowerModel {
  const root = new THREE.Group(), [side, depth] = PM.lampBox, g = PM.lampGlass;
  part(new THREE.BoxGeometry(side, depth, side), mats.get(PC.housing, { metal: 0.3, rough: 0.5 }), root, 0, -0.5 + depth / 2, 0);
  const glass = part(new THREE.BoxGeometry(g, 0.02, g), lampGlass(mats).dark, root, 0, -0.5 + depth + 0.01, 0);
  return { root, glass };
}

/** A pole lamp: origin the middle of its cell's floor, a thin post up to a lamp head whose glass is at poleLampLight. */
export function buildPoleLamp(mats: ModelMaterials): PowerModel {
  const root = new THREE.Group(), y = T.power.poleLampLight, [side, h] = PM.lampHead, w = PM.lampPost, post = y - h / 2;
  const housing = mats.get(PC.housing, { metal: 0.3, rough: 0.5 });
  part(new THREE.BoxGeometry(w, post, w), mats.get(PC.pole, { metal: 0.5, rough: 0.45 }), root, 0, post / 2, 0);
  const glass = part(new THREE.BoxGeometry(side - 0.04, h, side - 0.04), lampGlass(mats).dark, root, 0, y, 0);
  part(new THREE.BoxGeometry(side, 0.06, side), housing, root, 0, y + h / 2 + 0.03, 0);
  part(new THREE.BoxGeometry(side, 0.03, side), housing, root, 0, y - h / 2 - 0.015, 0);
  return { root, glass };
}

/**
 * A lift's run (mines stage 4): four rails up the outer corners of its size × size column (1 or 2 cells a side: edit
 * and big lift, 4), `height` m tall. The origin is the middle of its bottom cells' floor. The rails are thinner than the
 * cage's posts, which slide over them, and nothing crosses the sides, so every stop's opening stays clear; built 1 m
 * tall and scaled up, it is the build ghost of any run of its size.
 */
export function buildLiftRun(mats: ModelMaterials, height: number, size = 1): THREE.Group {
  const root = new THREE.Group(), w = T.lift.post * 0.7, o = size / 2 - T.lift.post / 2, h = Math.max(0.01, height);
  const steel = mats.get(PC.pole, { metal: 0.5, rough: 0.45 });
  for (const [sx, sz] of CORNERS) part(new THREE.BoxGeometry(w, h, w), steel, root, sx * o, h / 2, sz * o);
  return root;
}

/**
 * A lift's cage (mines stage 4): `size` m square (1, or 2 for the big lift: edit and big lift, 4) and lift.cageHeight
 * tall over its floor, four outer corner posts in the warning colour, a dark floor lift.floor thick under its top, a top
 * frame and no door; a small panel with a lit mark on one post. The origin is the middle of its floor's top, which is
 * the cage's height; the drawn floor stands lift.deck over it, so at the bottom stop it is not level with the ground.
 */
export function buildLiftCage(mats: ModelMaterials, size = 1): THREE.Group {
  const root = new THREE.Group(), L = T.lift, p = L.post, h = L.cageHeight, o = size / 2 - p / 2;
  const posts = mats.get(C.warn), frame = mats.get(C.trim, { metal: 0.4, rough: 0.5 }), dark = mats.get(C.dark);
  part(new THREE.BoxGeometry(size, L.floor, size), dark, root, 0, L.deck - L.floor / 2, 0);
  for (const [sx, sz] of CORNERS) part(new THREE.BoxGeometry(p, h, p), posts, root, sx * o, h / 2, sz * o);
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(size, p, p), frame, root, 0, h - p / 2, s * o);
    part(new THREE.BoxGeometry(p, p, size - 2 * p), frame, root, s * o, h - p / 2, 0);
  }
  // The stops panel, on the inside of a post at chest height.
  part(new THREE.BoxGeometry(0.12, 0.18, 0.03), dark, root, -o + 0.08, 1.2, -o + p / 2 + 0.02);
  part(new THREE.BoxGeometry(0.06, 0.03, 0.01), mats.get(C.glow, { glow: true }), root, -o + 0.08, 1.24, -o + p / 2 + 0.04);
  return root;
}

/**
 * A lift's power tower (lift power tower): a mine headframe over the top of its shaft. Its origin is the middle of the
 * top stop's floor (y1), its footprint `size` m square like the run's.
 * - Four steel legs at the outer corners, the run's steel a little thicker (thinner than the cage's posts, which slide
 *   over them at the top stop), from 0 up to lift.tower.height.
 * - A ring of 4 beams at lift.tower.clear, over the cage and the head of anyone stepping out, and one at the top.
 * - X braces on each side between the two rings; below the lower ring only the legs, so the sides stay open.
 * - Two head beams across the top carrying a sheave wheel on its side (axle along z) in bearing blocks.
 * - A dark socket box round the +x/+z leg at lift.tower.socket (the wire point, `liftSocket`), with a lit mark on its
 *   two outer faces.
 * - Its status screen (equipment screens) beside the top stop's call button, at eye height, clear of the way out; over
 *   the lower ring until that is known (placeTowerScreen). Drawn with `screen` when given.
 * Only the run's and the cage's materials (and `screen`); no lights.
 */
export function buildLiftTower(mats: ModelMaterials, size = 1, screen?: THREE.Material): THREE.Group {
  const root = new THREE.Group(), L = T.lift, TW = L.tower, p = L.post, o = size / 2 - p / 2, h = TW.height;
  const steel = mats.get(PC.pole, { metal: 0.5, rough: 0.45 }), frame = mats.get(C.trim, { metal: 0.4, rough: 0.5 });
  const dark = mats.get(C.dark), glow = mats.get(C.glow, { glow: true });
  const b = 0.06, t = 0.04, span = 2 * o;
  // Between the rails' width and the cage's posts', so the cage at the top stop hides them (no faces in one plane).
  const leg = p * 0.85;
  for (const [sx, sz] of CORNERS) part(new THREE.BoxGeometry(leg, h, leg), steel, root, sx * o, h / 2, sz * o);
  // The two rings, their beams from leg to leg.
  for (const y of [TW.clear - b / 2, h - b / 2]) {
    for (const s of [-1, 1]) {
      part(new THREE.BoxGeometry(span, b, b), frame, root, 0, y, s * o);
      part(new THREE.BoxGeometry(b, b, span), frame, root, s * o, y, 0);
    }
  }
  // An X on each side between the rings' middles.
  const dy = h - TW.clear, len = Math.hypot(span, dy), a = Math.atan2(dy, span), my = (TW.clear + h - b) / 2;
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) {
      part(new THREE.BoxGeometry(len, t, t), frame, root, 0, my, s * o).rotation.z = d * a;
      part(new THREE.BoxGeometry(t, t, len), frame, root, s * o, my, 0).rotation.x = d * a;
    }
  }
  // The head frame: two beams along x on the top ring, bearing blocks on them, and the sheave wheel between.
  const hb = 0.1, gap = 0.08, r = 0.2 + 0.1 * size, wy = h + hb + 0.06;
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(span, hb, 0.06), frame, root, 0, h + hb / 2, s * gap);
    part(new THREE.BoxGeometry(0.1, 0.06, 0.07), frame, root, 0, h + hb + 0.03, s * gap);
  }
  part(new THREE.CylinderGeometry(r, r, 0.06, 16), dark, root, 0, wy, 0).rotation.x = Math.PI / 2;
  part(new THREE.CylinderGeometry(0.025, 0.025, 2 * gap + 0.07, 8), frame, root, 0, wy, 0).rotation.x = Math.PI / 2;
  // The socket box, round the +x/+z leg, and its lit mark on each outer face.
  const sb = 0.15, sc = size / 2 - p, so = sc + sb / 2 + 0.008;
  part(new THREE.BoxGeometry(sb, 0.2, sb), dark, root, sc, TW.socket, sc);
  part(new THREE.BoxGeometry(0.006, 0.04, 0.06), glow, root, so, TW.socket + 0.04, sc);
  part(new THREE.BoxGeometry(0.06, 0.04, 0.006), glow, root, sc, TW.socket + 0.04, so);
  // Its status screen (solid things): plate and plane in one group, moved by placeTowerScreen to the top stop's
  // opening once that is known; until then over the lower ring.
  const mount = new THREE.Group();
  mount.name = 'screenMount';
  root.add(mount);
  screenAt(mount, mats, { x: 0, y: 0, z: 0, yaw: 0 }, screen);
  placeTowerScreen(root, screenMount('lift', size));
  return root;
}

/** Moves a tower's screen (its plate and plane, the group 'screenMount') to a mount. */
export function placeTowerScreen(tower: THREE.Object3D, m: ScreenMount): void {
  const g = tower.getObjectByName('screenMount');
  if (!g) return;
  g.position.set(m.x, m.y, m.z);
  g.rotation.y = m.yaw;
}

/** The tower's screen plane (named 'screen'). */
export function towerScreen(tower: THREE.Group): THREE.Mesh | undefined {
  const s = tower.getObjectByName('screen');
  return s instanceof THREE.Mesh ? s : undefined;
}

/**
 * A lift's call button (mines stage 4): a small plate with a lit button, its back at the origin and its front facing
 * +z, so it is turned to face out of the shaft into a stop's opening.
 */
export function buildCallButton(mats: ModelMaterials): THREE.Group {
  const root = new THREE.Group();
  part(new THREE.BoxGeometry(0.14, 0.22, 0.03), mats.get(C.trim, { metal: 0.4, rough: 0.5 }), root, 0, 0, 0.015);
  part(new THREE.BoxGeometry(0.06, 0.06, 0.02), mats.get(C.glow, { glow: true }), root, 0, 0.03, 0.04);
  return root;
}

/** The ghost's one see-through material; its colour turns green or red (a uniform: no new program). */
export function ghostMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color: B.ghostOk, transparent: true, opacity: B.ghostOpacity, depthWrite: false });
}

/**
 * A storage yard's pad in its ghost (storage yard design): a flat square for each cell, row by row as the plan's `pad`,
 * seen through the ground so a cell to dig shows too. Each is painted green, red (dig) or yellow (fill).
 */
export function buildPadGhost(s: Pick<YardSpec, 'half' | 'z0' | 'z1'> = SMALL_YARD): { root: THREE.Group; cells: THREE.Mesh[]; looks: readonly THREE.MeshBasicMaterial[] } {
  const root = new THREE.Group(), geo = new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), h = s.half;
  const looks = [B.ghostOk, B.ghostBad, 0xffd23a].map((color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: B.ghostOpacity, depthWrite: false, depthTest: false }));
  const cells: THREE.Mesh[] = [];
  for (let z = s.z0; z <= s.z1; z++) for (let x = -h; x <= h; x++) cells.push(part(geo, looks[0], root, x, 0.03, z));
  return { root, cells, looks };
}

/** The ghost's planned wires' see-through line material, in the ghost's green (wires show only on a green ghost). */
export function ghostWireMaterial(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({ color: B.ghostOk, transparent: true, opacity: B.ghostOpacity, depthWrite: false });
}

/**
 * A lift's build ghost: its 1 m run (scaled up the run by the caller) and its power tower, unscaled, which the caller
 * lifts to the planned top stop. The origin is the middle of the bottom cells' floor.
 */
export function buildLiftGhost(mats: ModelMaterials, size = 1): { root: THREE.Group; run: THREE.Group; tower: THREE.Group } {
  const root = new THREE.Group(), run = buildLiftRun(mats, 1, size), tower = buildLiftTower(mats, size);
  root.add(run, tower);
  return { root, run, tower };
}

/** Draws every mesh of a model in the ghost's material, casting and taking no shadow. */
export function paintGhost(m: { root: THREE.Object3D }, mat: THREE.Material): void {
  m.root.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    c.material = mat;
    c.castShadow = c.receiveShadow = false;
  });
}
