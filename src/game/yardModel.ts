import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { armLight, armSteel } from './armModel';
import { part, type ModelMaterials } from './itemModels';
import { LEG, SECTION, SMALL_YARD, specOf, type Yard, type YardItem, type YardSpec } from './yard';
import { MAST_HALF, POST, RAIL, TRAY_HEIGHT } from './yardPlace';

/**
 * A storage yard's tower arm (storage yard design): an engine house at the mast's foot, a lattice mast that rises out
 * of it, a collar that rides the mast with a two-link arm, a claw for nine blocks, the tray, the steel bin and the
 * control post. The origin is the middle of the foot's floor; the tray is on +z.
 * And its rail crane: two rails, a bridge that rolls on them, a trolley along the bridge and the same claw on cables; its
 * origin is the middle of the tray's floor. Only the shared kind of material.
 */
const Y = T.yard;
const C = { arm: 0xd9a441, hull: 0xd9dcd6, trim: 0x5a6068, dark: 0x2a2e35, steel: 0x8e979f, bin: 0x5f7d95, mark: 0xe2c230, glow: 0x5dff8f, warn: 0xffb030, insulator: T.power.colours.insulator } as const;
/** The tallest mast drawn, m. */
const MAST_MOST = SMALL_YARD.high + Y.clear + 1 + Y.shoulder + 3;
/** M from the mast's axis to the shoulder, and from the claw's plate up to the wrist. */
const SHOULDER_OUT = 0.85, WRIST_UP = 0.9;
/** Half the claw between its closed plates, and how much farther each stands open. */
const SHUT = 1.53, OPEN = 0.2;
/** The bin's height; the claw lets ore go over it. */
export const BIN_HEIGHT = 2.6;
const LAYER = 9, TRAY_SHOWN = 2 * LAYER;

type Bar = readonly [w: number, h: number, d: number, x: number, y: number, z: number, rx?: number, rz?: number];
/** Many boxes as one mesh's geometry. */
function bars(list: readonly Bar[]): THREE.BufferGeometry {
  const gs = list.map(([w, h, d, x, y, z, rx = 0, rz = 0]) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z));
  const out = mergeGeometries(gs);
  for (const g of gs) g.dispose();
  return out;
}

/** What both machines have. */
interface YardParts {
  claw: THREE.Group;
  jaws: [THREE.Mesh, THREE.Mesh];
  load: THREE.Mesh[];
  tray: THREE.Mesh[];
  bin: THREE.Group;
  ore: THREE.Mesh;
  green: THREE.Mesh;
  amber: THREE.Mesh;
  /** 0 open to 1 shut. */
  grip: number;
}
export interface CraneModel extends YardParts {
  /** Rolls along z, with the trolley, which runs along x; the claw hangs from that. */
  bridge: THREE.Group;
  trolley: THREE.Group;
  /** The cables from the trolley to the claw's head: 1 m long, stretched down. */
  cables: THREE.Mesh;
}
export type YardModel = ArmModel | CraneModel;
export interface ArmModel extends YardParts {
  /** The lattice, drawn from its top down to just under the foot's floor. */
  mast: THREE.Mesh;
  /** The mast's head, on its top. */
  cap: THREE.Mesh;
  /** The collar round the mast, turning; the links bend about x, along their +z. */
  collar: THREE.Group;
  upper: THREE.Group;
  fore: THREE.Group;
  /** The claw, kept level and square to the pad. */
  wrist: THREE.Group;
}

/** One metre of lattice: its four posts, a ring and a brace on each side; `PER` boxes, bottom metre first. */
const PER = 12;
function lattice(high: number): THREE.BufferGeometry {
  const list: Bar[] = [], o = MAST_HALF - 0.08, w = 2 * o, tilt = Math.atan2(1, w), long = Math.hypot(1, w);
  for (let i = 0; i <= high; i++) {
    const s = i % 2 ? 1 : -1;
    for (const x of [-o, o]) for (const z of [-o, o]) list.push([0.14, 1, 0.14, x, i + 0.5, z]);
    for (const k of [-o, o]) {
      list.push([w, 0.07, 0.07, 0, i, k], [0.07, 0.07, w, k, i, 0]);
      list.push([long, 0.06, 0.06, 0, i + 0.5, k, 0, s * tilt], [0.06, 0.06, long, k, i + 0.5, 0, s * tilt, 0]);
    }
  }
  return bars(list);
}

/** Bays' floor marks: a corner angle at each of their corners. */
function marks(bays: YardSpec['bays']): THREE.BufferGeometry {
  const list: Bar[] = [];
  for (const b of bays) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = b.x + sx * 1.56, z = b.z + sz * 1.56;
    list.push([0.5, 0.06, 0.08, x - sx * 0.21, 0, z], [0.08, 0.06, 0.5, x, 0, z - sz * 0.21]);
  }
  return bars(list);
}

const paints = (m: ModelMaterials) => ({
  steel: m.get(C.steel, { metal: 0.5, rough: 0.45 }), trim: m.get(C.trim, { metal: 0.4, rough: 0.5 }), hull: m.get(C.hull, { rough: 0.6 }),
  dark: m.get(C.dark), arm: m.get(C.arm, { rough: 0.6 }), yellow: m.get(C.mark, { rough: 0.5 }),
});

/** Builds the tower arm's parts into a machine's body. */
export function buildYard(g: THREE.Group, m: ModelMaterials): ArmModel {
  const { steel, trim, hull, dark, arm, yellow } = paints(m), d = MODULES.yardarm, w = 2 * d.half.x, S = SMALL_YARD;
  // The engine house round the mast's foot, with louvres on two sides.
  part(bars([[w, 0.3, w, 0, 0.15, 0], [w, 0.16, w, 0, d.height - 0.08, 0]]), trim, g);
  part(new THREE.BoxGeometry(w - 0.16, d.height - 0.4, w - 0.16), hull, g, 0, d.height / 2 + 0.05, 0);
  const slats: Bar[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) slats.push([0.05, 0.1, 1.6, s * (w / 2 - 0.06), 0.8 + i * 0.24, 0, 0, s * 0.5]);
  part(bars(slats), dark, g);
  part(bars([[w - 0.1, 0.22, 0.03, 0, 1.75, w / 2 - 0.07], [w - 0.1, 0.22, 0.03, 0, 1.75, -w / 2 + 0.07]]), arm, g);
  part(marks(S.bays), yellow, g);
  const mast = part(lattice(Math.ceil(MAST_MOST)), steel, g), cap = part(bars([[1.1, 0.16, 1.1, 0, 0.08, 0], [0.5, 0.3, 0.5, 0, 0.3, 0]]), trim, g);
  // The collar and the arm.
  const collar = new THREE.Group(), upper = new THREE.Group(), fore = new THREE.Group(), wrist = new THREE.Group(), claw = new THREE.Group();
  g.add(collar);
  part(new THREE.CylinderGeometry(0.78, 0.78, 1.0, 12), trim, collar);
  part(bars([[0.9, 0.7, 0.5, 0, 0, -1.0]]), dark, collar);
  part(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 12).rotateZ(Math.PI / 2), trim, collar, 0, 0, SHOULDER_OUT);
  upper.position.z = SHOULDER_OUT;
  collar.add(upper);
  const L = Y.link;
  armSteel(part(bars([[0.14, 0.5, L, -0.24, 0, L / 2], [0.14, 0.5, L, 0.24, 0, L / 2], [0.4, 0.12, 0.3, 0, 0.1, L * 0.3], [0.4, 0.12, 0.3, 0, 0.1, L * 0.7]]), arm, upper));
  armLight(new THREE.BoxGeometry(0.66, 0.1, L * 0.8), m, upper, 0, 0, L / 2);
  fore.position.z = L;
  upper.add(fore);
  part(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 12).rotateZ(Math.PI / 2), trim, fore);
  armSteel(part(bars([[0.3, 0.36, L, 0, 0, L / 2]]), arm, fore));
  armLight(new THREE.BoxGeometry(0.34, 0.08, L * 0.8), m, fore, 0, 0, L / 2);
  wrist.position.z = L;
  fore.add(wrist);
  part(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 12).rotateZ(Math.PI / 2), trim, wrist);
  wrist.add(claw);
  claw.position.y = -WRIST_UP;
  const parts = buildParts(g, m, S, claw, [[0.12, 0.08, S.post.z - 1.5, 2.42, 0.03, (S.post.z + 1.5) / 2], [1, 0.08, 0.12, 1.95, 0.03, 1.5]]);
  const model: ArmModel = { ...parts, mast, cap, collar, upper, fore, wrist };
  poseArm(model, 0, S.tray.z, Y.rest, Y.mastLeast);
  return model;
}

/** The claw, the tray, the bin and the control post, with what they show hidden; `cable`: the post's floor conduit. */
function buildParts(g: THREE.Group, m: ModelMaterials, S: YardSpec, claw: THREE.Group, cable: readonly Bar[]): YardParts {
  const { steel, trim, hull, dark, yellow } = paints(m);
  part(new THREE.CylinderGeometry(0.14, 0.2, WRIST_UP - 0.2, 10), steel, claw, 0, WRIST_UP / 2 + 0.05, 0);
  part(bars([[3, 0.16, 0.2, 0, 0.1, -0.9], [3, 0.16, 0.2, 0, 0.1, 0.9], [0.24, 0.2, 2.4, 0, 0.14, 0], [0.16, 0.16, 2.6, -1.3, 0.1, 0], [0.16, 0.16, 2.6, 1.3, 0.1, 0]]), trim, claw);
  const jaws = [-1, 1].map((s) => part(bars([[0.06, 0.8, 0.4, 0, -0.28, -0.9], [0.06, 0.8, 0.4, 0, -0.28, 0.9], [0.06, 0.16, 2.4, 0, 0.06, 0]]), dark, claw, s * SHUT, 0, 0)) as [THREE.Mesh, THREE.Mesh];
  const cube = new THREE.BoxGeometry(0.98, 0.98, 0.98), load: THREE.Mesh[] = [], tray: THREE.Mesh[] = [];
  for (let i = 0; i < LAYER; i++) load.push(part(cube, dark, claw, (i % 3) - 1, -0.5, Math.floor(i / 3) - 1));
  // The tray: a slab with a rim, at most TRAY_HEIGHT high.
  const tz = S.tray.z, r = 1.46;
  part(new THREE.BoxGeometry(2.96, 0.1, 2.96), dark, g, 0, 0.05, tz);
  part(bars([[3, TRAY_HEIGHT, 0.08, 0, TRAY_HEIGHT / 2, tz - r], [3, TRAY_HEIGHT, 0.08, 0, TRAY_HEIGHT / 2, tz + r], [0.08, TRAY_HEIGHT, 3, -r, TRAY_HEIGHT / 2, tz], [0.08, TRAY_HEIGHT, 3, r, TRAY_HEIGHT / 2, tz]]), yellow, g);
  for (let i = 0; i < TRAY_SHOWN; i++) tray.push(part(cube, dark, g, (i % 3) - 1, 0.64 + Math.floor(i / LAYER), tz + (Math.floor(i / 3) % 3) - 1));
  // The steel ore bin, moved to its bay by poseYard.
  const bin = new THREE.Group(), plate = m.get(C.bin, { metal: 0.5, rough: 0.5 });
  g.add(bin);
  part(bars([[3, BIN_HEIGHT, 0.1, 0, BIN_HEIGHT / 2, -1.45], [3, BIN_HEIGHT, 0.1, 0, BIN_HEIGHT / 2, 1.45], [0.1, BIN_HEIGHT, 2.8, -1.45, BIN_HEIGHT / 2, 0], [0.1, BIN_HEIGHT, 2.8, 1.45, BIN_HEIGHT / 2, 0], [2.8, 0.1, 2.8, 0, 0.05, 0]]), plate, bin);
  const rim: Bar[] = [[3.12, 0.12, 0.16, 0, BIN_HEIGHT, -1.47], [3.12, 0.12, 0.16, 0, BIN_HEIGHT, 1.47], [0.16, 0.12, 3.12, -1.47, BIN_HEIGHT, 0], [0.16, 0.12, 3.12, 1.47, BIN_HEIGHT, 0]];
  part(bars(rim), trim, bin);
  const ore = part(new THREE.BoxGeometry(2.78, 0.1, 2.78), dark, bin);
  // The control post: the screen goes on its +z face, its light over that, the wire's insulator on its top.
  const px = S.post.x, pz = S.post.z, pw = 2 * POST.half;
  part(new THREE.BoxGeometry(pw - 0.06, POST.height - 0.1, pw - 0.06), hull, g, px, (POST.height - 0.1) / 2, pz);
  part(bars([[pw, 0.12, pw, px, 0.06, pz], [pw, 0.1, pw, px, POST.height - 0.05, pz], ...cable]), trim, g);
  const [ir, ih] = T.power.model.insulator;
  part(new THREE.CylinderGeometry(ir, ir * 1.2, ih, 8), m.get(C.insulator, { rough: 0.35 }), g, px, POST.height + POST.wire, pz);
  part(new THREE.CylinderGeometry(0.03, 0.03, POST.wire, 6), trim, g, px, POST.height + POST.wire / 2, pz);
  const lamp = (c: number) => part(new THREE.BoxGeometry(0.36, 0.09, 0.03), m.get(c, { glow: true }), g, px, 1.68, pz + POST.half - 0.02);
  const model: YardParts = { claw, jaws, load, tray, bin, ore, green: lamp(C.glow), amber: lamp(C.warn), grip: 0 };
  setYardLight(model, 'off');
  for (const l of [...load, ...tray]) l.visible = false;
  bin.visible = false;
  setJaws(model, 0);
  return model;
}

/** Rails along z from z0 to z1 with their ties and, at an end, a stop. */
function rails(z0: number, z1: number, stops: readonly number[]): { rail: THREE.BufferGeometry; bed: THREE.BufferGeometry; stop: THREE.BufferGeometry | null } {
  const rail: Bar[] = [], bed: Bar[] = [], stop: Bar[] = [], long = z1 - z0, mid = (z0 + z1) / 2, x = specOf({ kind: 'railcrane' }).half;
  for (const s of [-x, x]) {
    rail.push([0.14, 0.1, long, s, RAIL.height - 0.05, mid]);
    bed.push([2 * RAIL.half, 0.08, long, s, 0.04, mid]);
    for (let z = z0 + 0.5; z < z1; z++) bed.push([0.8, 0.06, 0.22, s, 0.05, z]);
    for (const z of stops) stop.push([0.4, 0.5, 0.18, s, 0.25, z]);
  }
  return { rail: bars(rail), bed: bars(bed), stop: stop.length ? bars(stop) : null };
}

/** M over the pad of the bridge's beams, and the trolley's floor on them. */
const BEAM = { y: 17.1, h: 0.9, z: 0.75 } as const, DECK = BEAM.y + BEAM.h / 2;

/** Builds a rail crane's parts into a machine's body. */
export function buildCrane(g: THREE.Group, m: ModelMaterials, S: YardSpec): CraneModel {
  const { steel, trim, hull, dark, arm, yellow } = paints(m), x = S.half, far = S.z0 - 0.5, near = S.z1 + 0.5;
  const r = rails(far, near, [far + 0.1, near - 0.1]);
  part(r.rail, steel, g);
  part(r.bed, trim, g);
  part(r.stop!, yellow, g);
  part(marks(S.bays), yellow, g);
  const bridge = new THREE.Group(), trolley = new THREE.Group(), claw = new THREE.Group();
  g.add(bridge);
  // Each leg: a bogie on its rail, two posts leaning together, and braces between them.
  const legs: Bar[] = [], bogies: Bar[] = [], wheels: THREE.BufferGeometry[] = [], foot = 0.75, top = BEAM.y - BEAM.h / 2, lean = Math.atan2(LEG.z - 0.3 - BEAM.z, top - foot), long = Math.hypot(LEG.z - 0.3 - BEAM.z, top - foot);
  for (const s of [-x, x]) {
    bogies.push([0.5, 0.42, 2 * LEG.z, s, 0.56, 0], [0.56, 0.3, 0.6, s, 0.9, 0]);
    for (const z of [-0.95, -0.4, 0.4, 0.95]) wheels.push(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 12).rotateZ(Math.PI / 2).translate(s, RAIL.height + 0.22, z));
    for (const k of [-1, 1]) legs.push([0.34, long, 0.34, s, (foot + top) / 2, (k * (LEG.z - 0.3 + BEAM.z)) / 2, -k * lean]);
    for (let i = 0; i < 6; i++) {
      const y = foot + 1.2 + i * 2.5, w = 2 * (LEG.z - 0.3 - Math.tan(lean) * (y - foot)), t = Math.atan2(2.5, w);
      legs.push([0.16, 0.16, w, s, y, 0]);
      if (i < 5) legs.push([0.1, 0.1, Math.hypot(2.5, w) - 0.2, s, y + 1.25, 0, (i % 2 ? 1 : -1) * t]);
    }
  }
  part(bars(bogies), trim, bridge);
  part(mergeGeometries(wheels), dark, bridge);
  for (const w of wheels) w.dispose();
  armSteel(part(bars(legs), arm, bridge));
  // The bridge: two beams with the cables between them, their rails on top, tied at the ends; its name plate's stripe.
  const span = 2 * x + 1, beams: Bar[] = [[0.5, 0.5, 2 * BEAM.z, -x, BEAM.y, 0], [0.5, 0.5, 2 * BEAM.z, x, BEAM.y, 0]], tops: Bar[] = [], stripe: Bar[] = [];
  for (const z of [-BEAM.z, BEAM.z]) {
    beams.push([span, BEAM.h, 0.3, 0, BEAM.y, z]);
    tops.push([span, 0.08, 0.12, 0, DECK + 0.04, z]);
    for (let i = -4; i <= 4; i++) stripe.push([0.35, BEAM.h - 0.3, 0.03, i, BEAM.y, z + Math.sign(z) * 0.16]);
  }
  armSteel(part(bars(beams), arm, bridge));
  armLight(bars([-1, 1].map((s): Bar => [span - 0.6, 0.1, 0.05, 0, BEAM.y - BEAM.h / 2 + 0.08, s * (BEAM.z + 0.16)])), m, bridge);
  part(bars(tops), steel, bridge);
  part(bars(stripe), dark, bridge);
  bridge.add(trolley);
  part(bars([[1.7, 0.22, 2.1, 0, DECK + 0.32, 0]]), trim, trolley);
  part(bars([[0.6, 0.5, 0.7, 0.5, DECK + 0.6, 0.55], [0.6, 0.5, 0.7, 0.5, DECK + 0.6, -0.55]]), hull, trolley);
  part(new THREE.CylinderGeometry(0.3, 0.3, 1.3, 14).rotateX(Math.PI / 2), dark, trolley, -0.35, DECK + 0.66, 0);
  const cables = part(bars([-0.2, 0.2].flatMap((cx) => [-0.3, 0.3].map((cz): Bar => [0.05, 1, 0.05, cx, -0.5, cz]))), dark, trolley, 0, DECK + 0.3, 0);
  trolley.add(claw);
  // The block the cables end at.
  armSteel(part(bars([[0.7, 0.3, 0.9, 0, WRIST_UP - 0.1, 0]]), arm, claw));
  const parts = buildParts(g, m, S, claw, [[0.12, 0.08, S.post.z - 1, S.post.x, 0.03, S.post.z / 2 + 0.5], [S.post.x - 1.5, 0.08, 0.12, S.post.x / 2 + 0.75, 0.03, 1]]);
  const model: CraneModel = { ...parts, bridge, trolley, cables };
  poseCrane(model, 0, 0, Y.rest);
  return model;
}

/** One rail section on its own, its frame's middle on its row nearest the crane: its rails and its two places' marks. */
export function buildRailSection(m: ModelMaterials): THREE.Group {
  const g = new THREE.Group(), { steel, trim, yellow } = paints(m), r = rails(0.5 - SECTION, 0.5, [0.6 - SECTION]);
  part(r.rail, steel, g);
  part(r.bed, trim, g);
  part(r.stop!, yellow, g);
  part(marks([{ x: -2, z: -2 }, { x: 2, z: -2 }]), yellow, g);
  return g;
}

/** A rail section as it is pictured and sold: its two rails lying side by side, for 11 m apart they would be two threads. */
export function buildRailBundle(m: ModelMaterials): THREE.Group {
  const g = new THREE.Group(), { steel, hull, yellow } = paints(m), long = SECTION, x = 0.7, beds: Bar[] = [], tops: Bar[] = [], stops: Bar[] = [];
  for (let z = 0.4 - long / 2; z < long / 2; z += 0.8) beds.push([2.3, 0.16, 0.34, 0, 0.08, z]);
  for (const s of [-x, x]) {
    tops.push([0.42, 0.1, long, s, 0.21, 0], [0.16, 0.3, long, s, 0.4, 0], [0.32, 0.14, long, s, 0.6, 0]);
    stops.push([0.6, 0.8, 0.26, s, 0.6, -long / 2 + 0.13]);
  }
  part(bars(beds), hull, g);
  part(bars(tops), steel, g);
  part(bars(stops), yellow, g);
  return g;
}

/** The bridge to z, the trolley to x, the claw down to h on its cables. */
function poseCrane(m: CraneModel, x: number, z: number, h: number): void {
  m.bridge.position.z = z;
  m.trolley.position.x = x;
  m.claw.position.y = h;
  m.cables.scale.y = Math.max(0.1, DECK + 0.3 - h - WRIST_UP);
}

export type YardLight = 'ok' | 'warn' | 'off';
/** The post's light: green at work or waiting, amber when it needs something, dark when switched off. */
export function setYardLight(m: YardParts, l: YardLight): void {
  m.green.visible = l === 'ok';
  m.amber.visible = l === 'warn';
}

function setJaws(m: YardParts, grip: number): void {
  m.grip = grip;
  const x = SHUT + OPEN * (1 - grip);
  m.jaws[0].position.x = -x;
  m.jaws[1].position.x = x;
}

/** The mast to its height, the collar to the claw's, and the two links to reach it, elbow up. */
function poseArm(m: ArmModel, a: number, r: number, h: number, mast: number): void {
  // The lattice rises out of the foot: whole metres of it from the top down, the last one partly in the floor.
  const top = Math.ceil(MAST_MOST) + 1, from = Math.max(0, Math.min(top - 1, Math.floor(top - mast)));
  m.mast.position.y = mast - top;
  m.mast.geometry.setDrawRange(from * PER * 36, (top - from) * PER * 36);
  m.cap.position.y = mast;
  m.collar.position.y = h + Y.shoulder;
  m.collar.rotation.y = a;
  const z = r - SHOULDER_OUT, y = WRIST_UP - Y.shoulder, dist = Math.min(2 * Y.link - 1e-3, Math.hypot(z, y));
  const at = Math.atan2(y, z), bend = Math.acos(dist / (2 * Y.link));
  m.upper.rotation.x = -(at + bend);
  m.fore.rotation.x = 2 * bend;
  m.wrist.rotation.x = at - bend;
  m.claw.rotation.y = -a;
}

/** Shows items as cubes, ore as smaller lumps. */
function showItems(cubes: readonly THREE.Mesh[], n: number, itemAt: (i: number) => YardItem, colour: (i: YardItem) => number, mats: ModelMaterials): void {
  for (let i = 0; i < cubes.length; i++) {
    const c = cubes[i];
    c.visible = i < n;
    if (i >= n) continue;
    const item = itemAt(i);
    c.scale.setScalar(item.kind === 'ore' ? 0.55 : 1);
    c.material = mats.get(colour(item), { rough: 0.85 });
  }
}

/** Poses the model as the yard stands now. */
export function poseYard(m: YardModel, y: Yard, dt: number, colour: (i: YardItem) => number, mats: ModelMaterials): void {
  if ('bridge' in m) poseCrane(m, y.a, y.r, y.h);
  else poseArm(m, y.a, y.r, y.h, y.mast);
  const goal = y.claw.length ? 1 : 0, step = dt / Y.grip;
  setJaws(m, goal > m.grip ? Math.min(goal, m.grip + step) : Math.max(goal, m.grip - step));
  showItems(m.load, y.claw.length, (i) => y.claw[i], colour, mats);
  showItems(m.tray, y.tray.length, (i) => y.tray[i].item, colour, mats);
  m.bin.visible = y.binBay >= 0;
  if (y.binBay < 0) return;
  const b = y.spec.bays[y.binBay], s = y.bin.stacks[0];
  m.bin.position.set(b.x, 0, b.z);
  m.ore.visible = !!s;
  if (!s) return;
  m.ore.position.y = 0.15 + (BIN_HEIGHT - 0.4) * Math.min(1, y.bin.kg() / Y.binKg);
  if (s.item.kind === 'ore') m.ore.material = mats.get(colour({ kind: 'ore', slot: s.item.slot, material: 0, tonnes: 1 }), { rough: 0.85 });
}

const TOWERS = [0x9a9186, 0x7d6b5c, 0xa8683f, 0xb9b2a0] as const;
/** For the build menu's picture: the claw over the tray with a layer of stone in it, the mast short. */
export function poseSample(m: YardModel, mats: ModelMaterials, colour: number): void {
  const stone = mats.get(colour, { rough: 0.85 });
  for (const l of m.load) {
    l.visible = true;
    l.material = stone;
  }
  setJaws(m, 1);
  setYardLight(m, 'ok');
  if ('bridge' in m) {
    for (const o of [...m.tray, m.bin]) o.removeFromParent();
    poseCrane(m, -2, -4, 8.2);
    // Its towers, half built: it is they that tell what it is.
    [6, 9, 12, 11, 7, 5].forEach((h, i) => {
      const b = specOf({ kind: 'railcrane' }).bays[i];
      part(new THREE.BoxGeometry(2.96, h, 2.96), mats.get(TOWERS[i % TOWERS.length], { rough: 0.85 }), m.bridge.parent!, b.x, h / 2, b.z);
    });
    return;
  }
  poseArm(m, 0.5, 5, 3.4, 8);
  // Only the mast that shows, so the picture is framed round the machine and not the length under its foot.
  m.mast.geometry.dispose();
  m.mast.geometry = lattice(7);
  m.mast.position.y = 0;
  for (const o of [...m.tray, m.bin]) o.removeFromParent();
}
