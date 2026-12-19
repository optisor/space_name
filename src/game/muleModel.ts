import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { ARM_FOLD } from './muleClimb';

const G = T.gear;

/** The load drawn in the bed: how many block shapes show, the last one's scale, and the stack each shape takes its colour from. */
export interface LoadBoxes {
  count: number;
  /** Scale of the last shape shown, (0, 1]: the tonnage between whole shapes. */
  last: number;
  /** For each shown shape, the index of the stack it is coloured by. */
  stack: number[];
}

/**
 * Splits a load over `boxes` block shapes, each a share of the limit: as many as the tonnage fills (the last one
 * scaled to its part), coloured by the stacks in proportion to their mass, heaviest share first in stack order.
 */
export function loadBoxes(kgs: readonly number[], limitKg: number, boxes: number, out: LoadBoxes = { count: 0, last: 1, stack: [] }): LoadBoxes {
  let total = 0;
  for (const k of kgs) total += k;
  const fill = Math.max(0, Math.min(1, total / limitKg)) * boxes;
  out.count = total > 0 ? Math.max(1, Math.ceil(fill - 1e-9)) : 0;
  out.last = out.count ? Math.max(0.35, Math.min(1, fill - (out.count - 1))) : 1;
  out.stack.length = out.count;
  let i = 0, upTo = kgs[0] ?? 0;
  for (let b = 0; b < out.count; b++) {
    const at = ((b + 0.5) / out.count) * total;
    while (at > upTo && i < kgs.length - 1) upTo += kgs[++i];
    out.stack[b] = i;
  }
  return out;
}

/** A point round a belt: its height and its place along, from the belt's middle, and the tilt (rad, about x) of a link there. */
export interface BeltPoint {
  y: number;
  z: number;
  tilt: number;
}

/**
 * The point `u` m round a belt (mule tracks design, 2) whose top and bottom runs are `straight` m long, with half circles
 * of `radius` at the ends, centred on the origin: from the top's rear end forward (−z), down round the front, back
 * along the bottom and up round the rear, so a track running forward carries its links along the top toward the front.
 */
export function beltAt(u: number, straight: number, radius: number, out: BeltPoint): BeltPoint {
  const half = straight / 2, arc = Math.PI * radius, round = 2 * (straight + arc);
  let v = u - round * Math.floor(u / round);
  if (v < straight) {
    out.y = radius;
    out.z = half - v;
    out.tilt = 0;
    return out;
  }
  v -= straight;
  if (v < arc) {
    const a = v / radius;
    out.y = radius * Math.cos(a);
    out.z = -half - radius * Math.sin(a);
    out.tilt = -a;
    return out;
  }
  v -= arc;
  if (v < straight) {
    out.y = -radius;
    out.z = -half + v;
    out.tilt = Math.PI;
    return out;
  }
  const a = (v - straight) / radius;
  out.y = -radius * Math.cos(a);
  out.z = half + radius * Math.sin(a);
  out.tilt = Math.PI - a;
  return out;
}

/** Tread links (mule tracks design, 2): how many round each main track and each flipper arm, and a link's size (m). */
const LINKS = 24;
const ARM_LINKS = 10;
const LINK_T = 0.03;
const LINK_L = 0.09;

/** A belt's links as one mesh, and a call that runs them round the belt by a distance. */
interface Tread {
  mesh: THREE.Mesh;
  setRun(run: number): void;
}

/**
 * `links` link boxes `w` wide spaced evenly round a belt (beltAt), as one mesh in `m` (one draw call, BoxGeometry's
 * attributes, so the material's program is the one it already has). setRun moves the links' vertices in place: no
 * allocation, and nothing to upload when the run has not changed.
 */
function tread(links: number, straight: number, radius: number, w: number, m: THREE.Material): Tread {
  const link = new THREE.BoxGeometry(w, LINK_T, LINK_L);
  const lp = link.getAttribute('position').array as Float32Array, ln = link.getAttribute('normal').array as Float32Array;
  const lu = link.getAttribute('uv').array as Float32Array, li = link.getIndex()!.array, n = lp.length / 3;
  const pos = new Float32Array(links * lp.length), nor = new Float32Array(links * ln.length), uv = new Float32Array(links * lu.length);
  const index: number[] = [];
  // The normals stay as the unturned box's, never rotated with the links round the belt: the material is flat-shaded,
  // so its faces are lit by normals worked out from the positions and these are never read.
  for (let k = 0; k < links; k++) {
    nor.set(ln, k * ln.length);
    uv.set(lu, k * lu.length);
    for (let j = 0; j < li.length; j++) index.push(li[j] + k * n);
  }
  link.dispose();
  const geo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3);
  at.setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(index);
  geo.setAttribute('position', at);
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // The links never leave the belt: bound it once.
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), straight / 2 + radius + LINK_L);
  const mesh = new THREE.Mesh(geo, m), p: BeltPoint = { y: 0, z: 0, tilt: 0 };
  const pitch = (2 * (straight + Math.PI * radius)) / links;
  let last = NaN;
  const setRun = (run: number) => {
    if (run === last) return;
    last = run;
    for (let k = 0; k < links; k++) {
      beltAt(k * pitch + run, straight, radius, p);
      const c = Math.cos(p.tilt), s = Math.sin(p.tilt), o = k * lp.length;
      for (let j = 0; j < lp.length; j += 3) {
        const y = lp[j + 1], z = lp[j + 2];
        pos[o + j] = lp[j];
        pos[o + j + 1] = p.y + y * c - z * s;
        pos[o + j + 2] = p.z + y * s + z * c;
      }
    }
    at.needsUpdate = true;
  };
  setRun(0);
  return { mesh, setRun };
}

/** The drawn mule: its root (placed by the owner) and a call that shows a load in the bed. */
export interface MuleModel {
  root: THREE.Group;
  /** The bed floor's centre: bodies lie here. */
  bed: THREE.Group;
  /** Shows the load: one colour (0xRRGGBB) and mass per stack, against the mule's limit. */
  setLoad(colours: readonly number[], kgs: readonly number[], limitKg: number): void;
  /** Sets the front flipper arms' angle up from forward (rad): ARM_FOLD while driving, a climb's pose on a climb. */
  setArms(angle: number): void;
  /**
   * Runs each track's tread links round its belt by the distance that track has run (m, + forward; left and right as it
   * faces), and turns that side's road wheels, its flipper arm's links and the arm's tip wheel with it.
   */
  setTracks(left: number, right: number): void;
  /** The jet flames under the body (mule jets design, 7): 0 none, up to 1 full; scaled, never hidden. */
  setJets(power: number): void;
}

/**
 * A low-poly tracked carrier (gear design, 5): two tracks whose tread runs round them, with road wheels that turn, a chassis, an open bed and a sensor head
 * at the front, and two front flipper arms on the front axle, about 2 m long and 1.4 m wide. The origin is the footprint's centre on the ground; forward is −z, as
 * the player's yaw, so the owner sets rotation.y to the mule's heading.
 */
export function buildMule(): MuleModel {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const L = G.muleLength, W = G.muleWidth;
  const body = new THREE.MeshStandardMaterial({ color: 0xd6a23a, roughness: 0.7, metalness: 0.15, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2f3238, roughness: 0.85, metalness: 0.1, flatShading: true });
  const grey = new THREE.MeshStandardMaterial({ color: 0x8a8e96, roughness: 0.7, metalness: 0.2, flatShading: true });
  const lit = new THREE.MeshBasicMaterial({ color: 0x9fe6ff });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    root.add(b);
    return b;
  };

  // Tracks (mule tracks design, 2): each a belt round two end rollers, its tread links running round it with the track,
  // and four road wheels on its outer face that turn with it (a hub bar on each shows the turn). All in the tracks' and
  // wheels' own materials, so nothing new compiles in play.
  // The track stands on its links: its rollers' axles are a link's thickness higher than their radius, so the bottom
  // run's links lie on the ground.
  const trackW = 0.34, trackH = 0.42, side = G.muleGauge / 2, r = trackH / 2, straight = L - trackH, wheelR = 0.15, axle = r + LINK_T;
  const treads: Tread[] = [], wheels: THREE.Mesh[][] = [[], []];
  for (const s of [-1, 1]) {
    box(trackW, trackH, straight, dark, s * side, axle, 0);
    for (const e of [-1, 1]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(r, r, trackW, 12), dark);
      roller.rotation.z = Math.PI / 2;
      roller.position.set(s * side, axle, (e * straight) / 2);
      root.add(roller);
    }
    const t = tread(LINKS, straight, r + LINK_T / 2, trackW + 0.02, grey);
    t.mesh.name = 'tread';
    t.mesh.position.set(s * side, axle, 0);
    root.add(t.mesh);
    treads.push(t);
    for (let k = 0; k < 4; k++) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.06, 8), grey);
      wheel.name = 'wheel';
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(s * (W / 2 + 0.01), 0.19, -L / 2 + 0.3 + (k * (L - 0.6)) / 3);
      wheel.add(new THREE.Mesh(new THREE.BoxGeometry(wheelR * 1.6, 0.07, 0.05), dark));
      root.add(wheel);
      wheels[s < 0 ? 0 : 1].push(wheel);
    }
  }
  // Chassis between the tracks, the bed's floor and its four low walls (open on top).
  const floorY = 0.62, wallH = 0.32, bedL = L - 0.5, bedW = W - 0.1, bedZ = 0.2, t = 0.06;
  box(W - 2 * trackW + 0.02, 0.3, L - 0.2, grey, 0, 0.35, 0);
  box(bedW, t, bedL, body, 0, floorY, bedZ);
  box(bedW, wallH, t, body, 0, floorY + wallH / 2, bedZ + bedL / 2);
  box(bedW, wallH, t, body, 0, floorY + wallH / 2, bedZ - bedL / 2);
  box(t, wallH, bedL, body, -bedW / 2, floorY + wallH / 2, bedZ);
  box(t, wallH, bedL, body, bedW / 2, floorY + wallH / 2, bedZ);
  const bed = new THREE.Group();
  bed.position.set(0, floorY + t / 2, bedZ);
  root.add(bed);
  // Sensor head at the front with a lit eye.
  box(0.7, 0.32, 0.36, body, 0, floorY + 0.2, -L / 2 + 0.2);
  box(0.4, 0.08, 0.02, lit, 0, floorY + 0.24, -L / 2 + 0.01);

  // Front flipper arms (mule path design, 3): a short track each side, outside the road wheels, pivoting on the front
  // axle; folded forward while driving. They use the tracks' and wheels' materials, so nothing new compiles in play.
  // Each arm's belt runs round the pivot (its rear end) and the tip wheel (its front end, centred on the wheel), its links
  // at armBelt from those axles; the tip wheel turns as the links go round it, at that radius, so neither slips.
  const armW = 0.14, armH = 0.2, armR = 0.1, axleZ = -L / 2 + 0.3, armBelt = armH / 2 + LINK_T / 2;
  const arms: THREE.Group[] = [], armTreads: Tread[] = [], tips: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.name = 'arm';
    pivot.position.set(s * (W / 2 + 0.04 + armW / 2), G.muleArmPivot, axleZ);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(armW, armH, G.muleArmLength), dark);
    arm.position.z = -G.muleArmLength / 2;
    pivot.add(arm);
    const tipWheel = new THREE.Mesh(new THREE.CylinderGeometry(armR, armR, armW + 0.02, 8), grey);
    tipWheel.rotation.z = Math.PI / 2;
    tipWheel.position.z = -G.muleArmLength;
    pivot.add(tipWheel);
    tipWheel.add(new THREE.Mesh(new THREE.BoxGeometry(armR * 1.6, armW + 0.03, 0.04), dark));
    // The arm's own belt, run with its side's track.
    const at = tread(ARM_LINKS, G.muleArmLength - armR, armBelt, armW + 0.02, grey);
    at.mesh.name = 'armTread';
    at.mesh.position.z = -(G.muleArmLength + armR) / 2;
    pivot.add(at.mesh);
    armTreads.push(at);
    tips.push(tipWheel);
    pivot.rotation.x = ARM_FOLD;
    root.add(pivot);
    arms.push(pivot);
  }

  // The load: block shapes in a 3 × 2 grid per layer, layers stacked; each its own material for its colour.
  const across = 3, along = 2, size = 0.36;
  const geo = new THREE.BoxGeometry(size, size, size);
  const shapes: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>[] = [];
  for (let i = 0; i < G.muleBoxes; i++) {
    const layer = Math.floor(i / (across * along)), j = i % (across * along);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }));
    m.position.set(((j % across) - (across - 1) / 2) * (size + 0.04), floorY + t / 2 + size / 2 + layer * size, bedZ + (Math.floor(j / across) - (along - 1) / 2) * (size + 0.1));
    m.visible = false;
    root.add(m);
    shapes.push(m);
  }
  const split: LoadBoxes = { count: 0, last: 1, stack: [] };

  // Jet flames (mule jets design, 7): front and back under the chassis, a cone pointing down from each group's origin.
  // An unlit material like the eye's, so no new shader compiles at the first jump; scaled to nothing, never hidden.
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa040 });
  const flameGeo = new THREE.ConeGeometry(0.16, 0.9, 8);
  const flames = [-0.55, 0.55].map((z) => {
    const g = new THREE.Group();
    g.name = 'jet';
    g.position.set(0, 0.3, z);
    const cone = new THREE.Mesh(flameGeo, flameMat);
    cone.rotation.x = Math.PI;
    cone.position.y = -0.45;
    g.add(cone);
    g.scale.set(0.001, 0.001, 0.001);
    root.add(g);
    return g;
  });

  return {
    root,
    bed,
    setTracks(left, right) {
      for (let i = 0; i < 2; i++) {
        const run = i === 0 ? left : right, ws = wheels[i];
        treads[i].setRun(run);
        armTreads[i].setRun(run);
        for (let k = 0; k < ws.length; k++) ws[k].rotation.x = -run / wheelR;
        tips[i].rotation.x = -run / armBelt;
      }
    },
    setArms(angle) {
      for (const a of arms) a.rotation.x = angle;
    },
    setJets(power) {
      const p = Math.max(0.001, Math.min(1, power));
      for (const g of flames) g.scale.set(0.6 + 0.4 * p, p, 0.6 + 0.4 * p);
    },
    setLoad(colours, kgs, limitKg) {
      loadBoxes(kgs, limitKg, shapes.length, split);
      shapes.forEach((m, i) => {
        m.visible = i < split.count;
        if (!m.visible) return;
        m.material.color.setHex(colours[split.stack[i]] ?? 0x888888);
        const s = i === split.count - 1 ? split.last : 1;
        m.scale.set(s, s, s);
        m.position.y = floorY + t / 2 + (size * s) / 2 + Math.floor(i / (across * along)) * size;
      });
    },
  };
}
