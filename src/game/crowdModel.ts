import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Hair } from '../data/people';
import { TUNING as T } from '../data/tuning';
import { doingOf, type Person } from './crowd';
import { applyPose, buildFigure, type Figure } from './figure';
import { newJoints, poseJoints, type Joints, type PoseInput } from './figurePose';
import { ModelMaterials, SUIT_LOOKS } from './itemModels';
import { frameAt, wrap, type Flat, type Frame, type StationPlan } from './stationPlan';

/**
 * The crowd, drawn: every limb of everyone is one instanced mesh, near ones from the astronaut's own figure with faces,
 * hair and clothes, far ones from a few plain blocks. Colours are per person.
 */
const NEAR = 9.5, FAR_SEEN = 40, MOST = 96;
/** What colours a face of a limb: itself, or the person's. */
const OWN = 0, CLOTH = 1, TRIM = 2, SKIN = 3, HAIR = 4, APRON = 5;
type Joint = 'hips' | 'torso' | 'head' | 'armR' | 'foreR' | 'armL' | 'foreL' | 'legR' | 'shinR' | 'legL' | 'shinL';
const nodes = (f: Figure): Record<Joint, THREE.Object3D> => ({
  hips: f.hips, torso: f.torso, head: f.head, armR: f.arms.right.up.pivot, foreR: f.arms.right.low.pivot, armL: f.arms.left.up.pivot, foreL: f.arms.left.low.pivot,
  legR: f.legs.right.up.pivot, shinR: f.legs.right.low.pivot, legL: f.legs.left.up.pivot, shinL: f.legs.left.low.pivot,
});

/** One kind of limb, for as many people as have it now. */
class Limbs {
  readonly mesh: THREE.InstancedMesh;
  private readonly tint: THREE.InstancedBufferAttribute[];
  n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly joint: Joint) {
    this.mesh = new THREE.InstancedMesh(geo, mat, MOST);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tint = ['iCloth', 'iTrim', 'iSkin', 'iHair', 'iApron'].map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    });
  }
  put(m: THREE.Matrix4, c: Float32Array): void {
    if (this.n >= MOST) return;
    this.mesh.setMatrixAt(this.n, m);
    this.tint.forEach((a, i) => (a.array as Float32Array).set(c.subarray(i * 3, i * 3 + 3), this.n * 3));
    this.n++;
  }
  done(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) for (const a of [this.mesh.instanceMatrix, ...this.tint]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = true;
    }
    this.n = 0;
  }
}

const C = new THREE.Color();
/** A piece of a limb, its colour the person's (`slot`) times `color`, or its own. */
function piece(geo: THREE.BufferGeometry, slot: number, color = 0xffffff, m?: THREE.Matrix4): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), n = g.attributes.position.count, c = new Float32Array(n * 3);
  if (m) g.applyMatrix4(m);
  g.deleteAttribute('uv');
  C.setHex(color);
  for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('slot', new THREE.BufferAttribute(new Float32Array(n).fill(slot), 1));
  return g;
}
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, slot: number, color?: number, rx = 0) => piece(new THREE.BoxGeometry(w, h, d), slot, color, at(x, y, z, rx));
const ball = (r: number, x: number, y: number, z: number, slot: number, color?: number, sx = 1, sy = 1, sz = 1) => piece(new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz), slot, color, at(x, y, z));

/** The head's own scale: a little bigger than life, or a face cannot be read. */
const HEAD = 1.15;
function face(): THREE.BufferGeometry[] {
  const out = [piece(new THREE.SphereGeometry(0.1, 14, 10).scale(0.92, 1.12, 0.98), SKIN), piece(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 8), SKIN, 0xe8e8e8, at(0, -0.1, 0.005))];
  for (const e of [-1, 1]) {
    out.push(ball(0.0145, e * 0.036, 0.012, -0.0885, OWN, 0xe6e2da, 1, 0.62, 0.6), ball(0.0085, e * 0.036, 0.0115, -0.0955, OWN, 0x1a1a1e, 1, 1, 0.6), box(0.034, 0.009, 0.016, e * 0.036, 0.0235, -0.0905, SKIN, 0xd2ccc8));
    out.push(box(0.034, 0.007, 0.012, e * 0.037, 0.043, -0.092, HAIR, 0xb0b0b0), ball(0.02, e * 0.092, 0.002, 0.005, SKIN, 0xe0e0e0, 0.5, 1, 0.8));
  }
  out.push(box(0.018, 0.034, 0.024, 0, -0.008, -0.101, SKIN, 0xe6e0dc), box(0.04, 0.007, 0.01, 0, -0.045, -0.0925, SKIN, 0xa06a62));
  return out.map((g) => g.scale(HEAD, HEAD, HEAD));
}
function hair(style: Hair): THREE.BufferGeometry[] {
  const cap = (r: number, down: number, slot = HAIR, color?: number) => piece(new THREE.SphereGeometry(r, 12, 7, 0, Math.PI * 2, 0, Math.PI / down).scale(0.95, 1.12, 1), slot, color, at(0, 0.008, 0.012, 0.28));
  const all: Record<Hair, () => THREE.BufferGeometry[]> = {
    short: () => [cap(0.109, 2.1)],
    long: () => [cap(0.112, 1.95), box(0.19, 0.2, 0.06, 0, -0.08, 0.075, HAIR), box(0.03, 0.17, 0.1, 0.092, -0.06, 0.035, HAIR), box(0.03, 0.17, 0.1, -0.092, -0.06, 0.035, HAIR)],
    bun: () => [cap(0.11, 2), ball(0.05, 0, 0.09, 0.09, HAIR)],
    bald: () => [ball(0.055, 0, -0.072, -0.052, HAIR, undefined, 1.25, 0.85, 0.75), box(0.17, 0.05, 0.1, 0, 0, 0.05, HAIR)],
    cap: () => [cap(0.116, 2.2, TRIM, 0xffffff), box(0.13, 0.014, 0.09, 0, 0.045, -0.12, TRIM, 0xd0d0d0, 0.12), box(0.17, 0.06, 0.05, 0, -0.01, 0.075, HAIR)],
    curly: () => [[0, 0.1, 0.02], [0.075, 0.07, 0.02], [-0.075, 0.07, 0.02], [0, 0.07, 0.08], [0.06, 0.02, 0.075], [-0.06, 0.02, 0.075], [0, 0, 0.09], [0.045, 0.1, -0.035], [-0.045, 0.1, -0.035], [0.095, 0.02, 0.03], [-0.095, 0.02, 0.03]].map(([x, y, z]) => piece(new THREE.IcosahedronGeometry(0.052, 1), HAIR, undefined, at(x, y, z))),
  };
  return all[style]().map((g) => g.scale(HEAD, HEAD, HEAD));
}

/** The limbs of the astronaut's figure in a suit, or in plain clothes (0), each merged in its joint's frame. */
function limbsOf(suit: 0 | 1 | 2): Map<Joint, THREE.BufferGeometry> {
  const m = new ModelMaterials(), L = SUIT_LOOKS[suit], f = buildFigure(suit ? { suit: suit === 1 ? 'suit1' : 'suit2' } : {}, m), joints = nodes(f), byNode = new Map<THREE.Object3D, Joint>(Object.entries(joints).map(([k, o]) => [o, k as Joint]));
  const slots = new Map<number, number>([[L.suit, CLOTH], [L.trim, TRIM], [L.joint, suit ? TRIM : CLOTH]]), lists = new Map<Joint, THREE.BufferGeometry[]>(), inv = new THREE.Matrix4();
  f.root.updateMatrixWorld(true);
  f.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    let j: THREE.Object3D | null = o.parent;
    while (j && !byNode.has(j)) j = j.parent;
    if (!j || byNode.get(j) === 'head') return;
    const hex = (o.material as THREE.MeshStandardMaterial).color.getHex(), slot = slots.get(hex) ?? OWN, name = byNode.get(j)!;
    // Bare hands with plain clothes.
    const hand = !suit && (name === 'foreR' || name === 'foreL') && o.parent !== joints[name];
    const g = piece(o.geometry, hand ? SKIN : slot, slot === OWN && !hand ? hex : slot === CLOTH && hex === L.joint && !suit ? 0xe0e0e0 : 0xffffff, inv.copy(j.matrixWorld).invert().multiply(o.matrixWorld).clone());
    lists.set(name, [...(lists.get(name) ?? []), g]);
  });
  m.dispose();
  if (!suit) {
    // A collar and a seam, shoes, and shoulders a little broader than the undersuit's.
    lists.get('torso')!.push(box(0.018, 0.42, 0.02, 0, 0.3, -0.155, TRIM), box(0.3, 0.09, 0.17, 0, 0.5, 0, CLOTH));
    for (const s of ['shinR', 'shinL'] as const) lists.get(s)!.push(box(0.1, 0.085, 0.24, 0, -0.44, -0.04, OWN, 0x2a2622));
  }
  return new Map([...lists].map(([k, g]) => [k, mergeGeometries(g)!]));
}

/** Somebody far off: eleven joints are six blocks. */
function blocks(): [Joint, THREE.BufferGeometry][] {
  const one = (...g: THREE.BufferGeometry[]) => mergeGeometries(g)!;
  return [
    ['torso', one(box(0.36, 0.56, 0.24, 0, 0.27, 0, CLOTH), box(0.29, 0.16, 0.22, 0, -0.08, 0, TRIM), box(0.2, 0.25, 0.2, 0, 0.71, 0, SKIN), box(0.22, 0.13, 0.23, 0, 0.82, 0.02, HAIR))],
    ['armR', one(box(0.11, 0.55, 0.11, 0, -0.26, 0, CLOTH), box(0.09, 0.1, 0.09, 0, -0.58, 0, SKIN))], ['armL', one(box(0.11, 0.55, 0.11, 0, -0.26, 0, CLOTH), box(0.09, 0.1, 0.09, 0, -0.58, 0, SKIN))],
    ['legR', one(box(0.14, 0.44, 0.15, 0, -0.21, 0, CLOTH, 0xd0d0d0))], ['legL', one(box(0.14, 0.44, 0.15, 0, -0.21, 0, CLOTH, 0xd0d0d0))],
    ['shinR', one(box(0.12, 0.46, 0.13, 0, -0.2, 0, CLOTH, 0xd0d0d0), box(0.11, 0.09, 0.24, 0, -0.43, -0.04, OWN, 0x2a2622))], ['shinL', one(box(0.12, 0.46, 0.13, 0, -0.2, 0, CLOTH, 0xd0d0d0), box(0.11, 0.09, 0.24, 0, -0.43, -0.04, OWN, 0x2a2622))],
  ];
}

function clothes(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float slot;\nattribute vec3 iCloth;\nattribute vec3 iTrim;\nattribute vec3 iSkin;\nattribute vec3 iHair;\nattribute vec3 iApron;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= slot < 0.5 ? vec3(1.0) : slot < 1.5 ? iCloth : slot < 2.5 ? iTrim : slot < 3.5 ? iSkin : slot < 4.5 ? iHair : iApron;');
  };
  return m;
}

/** How somebody holds themselves: walking as the astronaut does, or at what their spot is for. */
export function poseOf(p: Person, time: number, j: Joints, input: PoseInput): Joints {
  const F = T.figure, doing = doingOf(p), own = p.n * 1.7, t = time + own, sin = Math.sin;
  input.time = t;
  input.phase = (p.walked / F.stride) % 1;
  input.speed = p.speed;
  poseJoints(input, j);
  if (p.speed > 0.15) return j;
  const s = p.sat;
  j.head = sin(t * 0.37) * 0.05;
  if (doing === 'lean') {
    j.torso = 0.2;
    j.head = -0.1;
    for (const a of [j.armR, j.armL]) {
      a.up = 0.55;
      a.fore = 1.15;
      a.out = 0.16;
    }
  } else if (doing === 'work') {
    const k = sin(t * 2.6), l = sin(t * 1.9 + 1);
    j.torso = 0.1;
    j.head = -0.22;
    j.armR.up = 0.62 + k * 0.16;
    j.armR.fore = 0.95 + l * 0.2;
    j.armL.up = 0.62 - l * 0.13;
    j.armL.fore = 1 + k * 0.16;
  } else if (doing === 'look') {
    // Hands behind the back, or a hand at the chin.
    if (p.n % 3) {
      for (const a of [j.armR, j.armL]) {
        a.up = -0.32;
        a.fore = 0.35;
        a.out = 0.2;
      }
    } else {
      j.armR.up = 0.75;
      j.armR.fore = 2.15;
      j.armR.out = -0.12;
      j.armL.up = 0.3;
      j.armL.fore = 1.35;
      j.armL.out = -0.15;
    }
    j.head = 0.06 + sin(t * 0.3) * 0.1;
  } else if (doing === 'stand' && !p.talks) {
    j.legR.hip = 0.05;
    j.armL.up += sin(t * 0.5) * 0.04;
    // Some with their arms folded.
    if (p.n % 4 === 0) for (const a of [j.armR, j.armL]) {
      a.up = 0.5;
      a.fore = 1.75;
      a.out = -0.32;
    }
  }
  if (s > 0) {
    for (const l of [j.legR, j.legL]) {
      l.hip += (1.46 - l.hip) * s;
      l.knee += (-1.46 - l.knee) * s;
    }
    for (const a of [j.armR, j.armL]) {
      a.up += (0.52 - a.up) * s;
      a.fore += (0.72 - a.fore) * s;
    }
    // A sip now and then at the bar.
    const sip = p.spot?.zone === 'bar' ? Math.max(0, sin(t * 0.35) * 6 - 5) : 0;
    j.armR.up += sip * 0.75;
    j.armR.fore += sip * 1.25;
  }
  if (p.talks) {
    // They take turns: the hands of the one who speaks go along.
    const turn = Math.max(0, Math.min(1, sin(time * 0.45 + (p.n % 2) * Math.PI) * 3)), g = sin(t * 3.1);
    j.armR.up += turn * (0.45 + g * 0.18);
    j.armR.fore += turn * (0.75 + sin(t * 4.3) * 0.25);
    j.armL.up += turn * 0.2;
    j.armL.fore += turn * (0.4 + g * 0.2);
    j.head += turn * sin(t * 2.2) * 0.07 - (1 - turn) * Math.max(0, sin(t * 1.4)) * 0.08;
  }
  return j;
}

const AXIS = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

export class CrowdModel {
  readonly root = new THREE.Group();
  private readonly mat = clothes();
  private readonly plain: Limbs[][];
  private readonly heads: Limbs;
  private readonly hairs: Record<Hair, Limbs>;
  private readonly apron: Limbs;
  private readonly coat: Limbs;
  private readonly far: Limbs[];
  private readonly puppet: Figure;
  private readonly bones: Record<Joint, THREE.Object3D>;
  private readonly shade: THREE.InstancedMesh;
  private readonly joints = newJoints();
  private readonly input: PoseInput = { time: 0, phase: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, right: false, left: false, dead: false };
  private readonly frame: Frame = { a: 0, x: 0, y: 0 };
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();
  private readonly tint = new Float32Array(15);
  /** How many were drawn last, near and far. */
  readonly drawn = { near: 0, far: 0 };
  /** Draws everyone there is, wherever (for checks). */
  all = false;

  constructor(shade: THREE.Texture) {
    const limbs = (geo: THREE.BufferGeometry, j: Joint) => {
      const l = new Limbs(geo, this.mat, j);
      this.root.add(l.mesh);
      return l;
    };
    this.plain = ([0, 1, 2] as const).map((s) => [...limbsOf(s)].map(([j, g]) => limbs(g, j)));
    this.heads = limbs(mergeGeometries(face())!, 'head');
    this.hairs = Object.fromEntries((['short', 'long', 'bun', 'bald', 'cap', 'curly'] as const).map((s) => [s, limbs(mergeGeometries(hair(s))!, 'head')])) as Record<Hair, Limbs>;
    this.apron = limbs(mergeGeometries([box(0.27, 0.36, 0.02, 0, 0.24, -0.166, APRON), box(0.3, 0.42, 0.02, 0, -0.16, -0.15, APRON, 0xf0f0f0), box(0.32, 0.035, 0.31, 0, 0.05, 0, APRON, 0xb0b0b0)])!, 'torso');
    this.coat = limbs(mergeGeometries([piece(new THREE.CylinderGeometry(0.165, 0.235, 0.52, 10, 1, true, Math.PI + 0.22, Math.PI * 2 - 0.44), CLOTH, 0xf0f0f0, at(0, -0.18, 0)), piece(new THREE.CylinderGeometry(0.185, 0.165, 0.5, 10, 1, true), CLOTH, 0xf0f0f0, at(0, 0.32, 0))])!, 'hips');
    this.far = blocks().map(([j, g]) => limbs(g, j));
    this.puppet = buildFigure({}, new ModelMaterials());
    this.bones = nodes(this.puppet);
    const meshes: THREE.Object3D[] = [];
    this.puppet.root.traverse((o) => o instanceof THREE.Mesh && meshes.push(o));
    for (const o of meshes) o.removeFromParent();
    // Only the joints stay, and what carries them.
    const keep = new Set<THREE.Object3D>();
    for (const b of Object.values(this.bones)) for (let o: THREE.Object3D | null = b; o; o = o.parent) keep.add(o);
    const spare: THREE.Object3D[] = [];
    this.puppet.root.traverse((o) => !keep.has(o) && spare.push(o));
    for (const o of spare) o.removeFromParent();
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shade, color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MOST);
    this.shade.frustumCulled = false;
    this.shade.renderOrder = 2;
    this.root.add(this.shade);
  }

  update(people: readonly Person[], plan: StationPlan, you: Flat, look: { x: number; z: number }, time: number): void {
    const d = this.drawn;
    d.near = d.far = 0;
    let n = 0;
    for (const p of people) {
      if (!p.out) continue;
      const dx = wrap(p.x - you.x), dz = p.z - you.z, away = Math.hypot(dx, dz);
      // Behind you, or past where the ceiling hides them: not at all.
      if (!this.all && (away > FAR_SEEN && Math.abs(dx) > 34 || away > 70 || (away > 3 && (dx * look.x + dz * look.z) / away < 0.35))) continue;
      const near = away < NEAR, f = frameAt(plan, p, this.frame), root = this.puppet.root, s = p.looks.tall, seat = p.spot?.seat ?? 0.47;
      poseOf(p, time, this.joints, this.input);
      applyPose(this.puppet, this.joints);
      this.puppet.head.rotation.y = p.head * 0.75;
      this.puppet.torso.rotation.y = p.sat > 0.5 ? p.head * 0.25 : 0;
      const up = (seat - 0.83 * s) * p.sat + 0.005;
      root.position.set(f.x - Math.sin(f.a) * up, f.y + Math.cos(f.a) * up, p.z);
      root.quaternion.setFromAxisAngle(AXIS, f.a).multiply(this.q.setFromAxisAngle(UP, p.yaw));
      root.scale.setScalar(s);
      root.updateMatrixWorld(true);
      const L = p.looks;
      [L.cloth, L.trim, L.skin, L.hair, L.apron ?? 0].forEach((hex, i) => C.setHex(hex).toArray(this.tint, i * 3));
      const put = (l: Limbs) => l.put(this.bones[l.joint].matrixWorld, this.tint);
      if (near) {
        d.near++;
        for (const l of this.plain[L.suit ?? 0]) put(l);
        put(this.heads);
        put(this.hairs[L.style]);
        if (L.apron !== undefined) put(this.apron);
        if (L.coat && p.sat < 0.3) put(this.coat);
      } else {
        d.far++;
        for (const l of this.far) put(l);
      }
      if (n < MOST && p.sat < 0.5) {
        this.m.compose(root.position, root.quaternion, root.scale);
        this.shade.setMatrixAt(n++, this.m);
      }
    }
    for (const l of [...this.plain.flat(), this.heads, ...Object.values(this.hairs), this.apron, this.coat, ...this.far]) l.done();
    this.shade.count = n;
    this.shade.instanceMatrix.needsUpdate = true;
  }
}
