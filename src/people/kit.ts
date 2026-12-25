/**
 * The people kit (low-poly people design): the pack's parts, its one skeleton and the motions of both bodies
 * (public/people/people.glb), loaded once. It gives out people: each is a head, a top, trousers and shoes merged into one
 * skinned mesh with their colours in its vertices, on their own copy of the skeleton, all drawn with one shared material.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Looks } from '../data/people';
import { glassesPieces } from '../game/faces';
import { SUIT_LOOKS } from '../game/itemModels';
import { BONES, boneShare } from './bones';
import { baldHeads, choose, colours, gloves, merge, partFrom, partSet, type Body, type Part, type PartKind, type PartPrim, type PartSet } from './parts';
import { Person3D, type Worn } from './person3d';
import { WALK } from './moves';

export interface KitParts {
  /** The file's scene: the `CharacterArmature` (with the women's rest in its `userData.rest.woman`) and a group per part. */
  scene: THREE.Object3D;
  /** Both bodies' motions: the men's under plain names, the women's as `w:<name>`. */
  clips: THREE.AnimationClip[];
}
export type { Body };
/** One bone's local place, turn and size (glTF arrays). */
interface Rest { t: number[]; r: number[]; s: number[] }

const KINDS: readonly PartKind[] = ['head', 'top', 'legs', 'feet'];
/** The coats: a top from these characters, in `looks.cloth`. */
const COAT: Record<Body, string> = { man: 'm:Business Man:Body', woman: 'w:Suit:Body' };
/** The astronaut's parts. */
const ASTRONAUT = ['Head', 'Body', 'Legs', 'Feet'].map((k) => `a:Astronaut:${k}`);
/** The apron (m): the bib's width and height and how far below the chest bone its middle is; the skirt's width and length. */
const APRON = { bibWide: 0.3, bibHigh: 0.32, bibBelow: 0.155, skirtWide: 0.36, skirtLong: 0.55, skirtCols: 6, skirtRows: 8, skirtOff: 0.02, thick: 0.015, off: 0.01 };
/** Down the skirt (0 its top, 1 its hem): where it starts to follow the thighs, and where it follows them wholly. */
const SKIRT_FOLLOWS = [0, 0.35] as const;
/** Across the skirt, m either side of its middle over which the two thighs' shares cross. */
const SKIRT_SPLIT = 0.06;
const GLASSES = 0x2a2c30;
/** How far below the trousers' lowest point the shoes' top may stop, m. */
const GAP = 0.01;
/** The seat's bones: the hips and the thighs. */
const SEAT = /^(Body|Hips|UpperLeg[LR])$/;

/** 0..1 from a seed and a key. */
export function hashOf(seed: number, k = 0): number {
  let h = Math.imul((seed | 0) ^ 0x2545f491, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** A material's colours in tiers of the astronaut's suit (low-poly people design, "Your astronaut"). */
export function suitColours(tier: 0 | 1 | 2 | 3): Map<string, number> {
  const S = SUIT_LOOKS[tier];
  return new Map([
    ['SciFi_Light', S.suit],
    ['SciFi_Main', new THREE.Color(S.suit).multiplyScalar(0.55).getHex()],
    ['SciFi_MainDark', 0x2a2e34],
    ['SciFi_Light_Accent', S.trim],
  ]);
}

/** A geometry of position and a linear colour per vertex only, in one colour (sRGB hex). */
function plain(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) if (name !== 'position') out.deleteAttribute(name);
  const n = out.attributes.position.count, c = new THREE.Color(hex), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/**
 * The apron's skirt's joints and weights (it hangs in body space, the body facing +z, its left to +x): its top on the
 * hips; lower, a growing share on the thighs, the left one's on its left and the right one's on its right, both in its middle.
 */
function skirtWeights(g: THREE.BufferGeometry, top: number, long: number, bones: readonly string[]): void {
  const P = g.attributes.position, n = P.count, J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  const [hips, left, right] = [BONES.pelvis, BONES.upperLegL, BONES.upperLegR].map((b) => Math.max(0, bones.indexOf(b)));
  for (let i = 0; i < n; i++) {
    const down = THREE.MathUtils.clamp((top - P.getY(i)) / long, 0, 1), legs = THREE.MathUtils.smoothstep(down, SKIRT_FOLLOWS[0], SKIRT_FOLLOWS[1]);
    const l = THREE.MathUtils.clamp(0.5 + P.getX(i) / (2 * SKIRT_SPLIT), 0, 1);
    J.set([hips, left, right, 0], i * 4);
    W.set([1 - legs, legs * l, legs * (1 - l), 0], i * 4);
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
}

/** One of the two bodies: its skin (the bones' order, their inverses), its rest, its motions and what was measured on it. */
class BodyKit {
  /** Each bone's world matrix times its inverse, by bone, for the rest, standing still and sitting (body space). */
  private readonly posed = new Map<string, THREE.Matrix4[]>();
  /** How far the sitting motion puts the hips behind the feet's place, m. */
  back = 0;
  /** Lowest sole standing still per feet part, lowest seat sitting per legs part, glasses per head part. */
  private readonly soles = new Map<Part, number>();
  private readonly seats = new Map<Part, number>();
  private readonly glasses = new Map<Part, THREE.BufferGeometry>();
  private readonly fronts = new Map<string, number>();
  readonly walkSpeed: number;

  constructor(
    readonly name: Body,
    private readonly armature: THREE.Object3D,
    /** The armature's place in the file's scene. */
    private readonly armatureAt: THREE.Matrix4,
    readonly bones: readonly string[],
    private readonly inverses: readonly THREE.Matrix4[],
    readonly bindMatrix: THREE.Matrix4,
    private readonly rest: Map<string, Rest> | null,
    readonly clips: THREE.AnimationClip[],
    /** Its trousers and shoes: how high each goes is measured with the body. */
    private readonly lower: readonly Part[],
  ) {
    this.walkSpeed = this.measureWalk();
  }

  /** A copy of the skeleton at this body's rest, under a group at the body's origin. */
  rig(): { scene: THREE.Group; skeleton: THREE.Skeleton } {
    const scene = new THREE.Group(), arm = this.armature.clone(true), byName = new Map<string, THREE.Object3D>();
    this.armatureAt.decompose(arm.position, arm.quaternion, arm.scale);
    arm.traverse((o) => {
      byName.set(o.name, o);
      const r = this.rest?.get(o.name);
      if (r) {
        o.position.fromArray(r.t);
        o.quaternion.fromArray(r.r);
        o.scale.fromArray(r.s);
      }
    });
    scene.add(arm);
    scene.updateMatrixWorld(true);
    const bones = this.bones.map((n) => byName.get(n) as THREE.Bone);
    return { scene, skeleton: new THREE.Skeleton(bones, this.inverses as THREE.Matrix4[]) };
  }

  /** The bones' skin matrices with the body at rest (`clip` none) or in a clip at a time: made once for each. */
  private pose(clip?: string, t = 0): THREE.Matrix4[] {
    const key = clip ? `${clip}@${t}` : 'rest';
    let out = this.posed.get(key);
    if (!out) {
      const { scene, skeleton } = this.rig(), c = clip && this.clips.find((x) => x.name === clip);
      if (c) {
        const mixer = new THREE.AnimationMixer(scene);
        mixer.clipAction(c).play();
        mixer.update(t);
        scene.updateMatrixWorld(true);
      }
      out = skeleton.bones.map((b, i) => b.matrixWorld.clone().multiply(this.inverses[i]).multiply(this.bindMatrix));
      this.posed.set(key, out);
      if (c && clip === 'Sitting_Idle_Loop') this.back = -scene.worldToLocal(scene.getObjectByName(BONES.pelvis)!.getWorldPosition(new THREE.Vector3())).z;
    }
    return out;
  }

  /** Whether what every person of this body needs has been measured. */
  get ready(): boolean {
    return this.posed.has('rest') && this.posed.has('Idle@0') && this.posed.has('Sitting_Idle_Loop@0');
  }

  /** Measures what every person of this body needs, so that nobody is measured in a crowd's frame. */
  warm(): void {
    this.pose();
    this.pose('Idle');
    this.pose('Sitting_Idle_Loop');
    for (const p of this.lower) this.span(p);
  }

  /** Each vertex of a part's primitives as skinned by `m`, in body space, with its share on the bones matching `re`. */
  private each(part: Part, m: THREE.Matrix4[], re: RegExp | null, fn: (v: THREE.Vector3, share: number, i: number) => void): void {
    const v = new THREE.Vector3(), s = new THREE.Vector3(), out = new THREE.Vector3();
    for (const { geometry: g } of part.prims) {
      const P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, share = re ? boneShare(g, this.bones, re) : null;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        out.set(0, 0, 0);
        for (let k = 0; k < 4; k++) {
          const w = W.getComponent(i, k);
          if (w) out.addScaledVector(s.copy(v).applyMatrix4(m[J.getComponent(i, k)]), w);
        }
        fn(out, share ? share[i] : 1, i);
      }
    }
  }

  /** How far below y 0 a pair of shoes' soles go standing still (in the idle), m: the person is lifted by it. */
  sole(feet: Part): number {
    let low = this.soles.get(feet);
    if (low === undefined) {
      let y = Infinity;
      this.each(feet, this.pose('Idle'), null, (v) => (y = Math.min(y, v.y)));
      this.soles.set(feet, (low = isFinite(y) ? Math.max(0, -y) : 0));
    }
    return low;
  }

  /** The sitting motion's seat on a pair of trousers: their lowest point on the hips and thighs, m above the feet. */
  seat(legs: Part): number {
    let seat = this.seats.get(legs);
    if (seat === undefined) {
      let y = Infinity;
      this.each(legs, this.pose('Sitting_Idle_Loop'), SEAT, (v, share) => share >= 0.5 && (y = Math.min(y, v.y)));
      this.seats.set(legs, (seat = isFinite(y) ? y : 0.45));
    }
    return seat;
  }

  private readonly spans = new Map<Part, [number, number]>();
  /** How low and how high a part goes at rest, m (the trousers and shoes are measured by `warm`). */
  span(part: Part): [number, number] {
    let s = this.spans.get(part);
    if (!s) {
      let lo = Infinity, hi = -Infinity;
      this.each(part, this.pose(), null, (v) => ((lo = Math.min(lo, v.y)), (hi = Math.max(hi, v.y))));
      this.spans.set(part, (s = [lo, hi]));
    }
    return s;
  }

  /** How far forward a part reaches at rest between two heights, within `half` m of the middle (the body faces +z). */
  front(part: Part, y0: number, y1: number, half: number): number {
    const key = `${part.name}|${y0}|${y1}|${half}`;
    let z = this.fronts.get(key);
    if (z === undefined) {
      let most = -Infinity;
      this.each(part, this.pose(), null, (v) => v.y >= y0 && v.y <= y1 && Math.abs(v.x) <= half && (most = Math.max(most, v.z)));
      this.fronts.set(key, (z = isFinite(most) ? most : 0.12));
    }
    return z;
  }

  private bind?: THREE.Matrix4;
  /**
   * From body space at rest into the skins' bind space, where the parts' vertices are (the pack's units): a vertex put
   * there sits at its place at rest whichever bones it is on, as every bone's skin matrix at rest is the same.
   */
  toBind(): THREE.Matrix4 {
    return (this.bind ??= this.pose()[Math.max(0, this.bones.indexOf(BONES.pelvis))].clone().invert());
  }

  private restBones?: THREE.Object3D;
  /** Where a bone is at rest, body space (a copy). */
  boneAt(name: string): THREE.Matrix4 {
    this.restBones ??= this.rig().scene;
    return this.restBones.getObjectByName(name)!.matrixWorld.clone();
  }

  /**
   * Glasses for a head, in the Head bone's own space: today's glasses, turned to face +z, sized to the eyes (the
   * vertices `merge` marks as eyes) and set just in front of them.
   */
  glassesFor(head: Part): THREE.BufferGeometry {
    let g = this.glasses.get(head);
    if (!g) {
      const eyes = new THREE.Box3(), right = new THREE.Box3(), pos: THREE.Vector3[] = [];
      const { geometry } = merge([head], [new Map()]), eye = geometry.getAttribute('part');
      this.each({ ...head, prims: [{ ...head.prims[0], geometry }] }, this.pose(), null, (v, _share, i) => eye.getX(i) && pos.push(v.clone()));
      geometry.dispose();
      for (const v of pos) {
        eyes.expandByPoint(v);
        if (v.x > 0) right.expandByPoint(v);
      }
      if (eyes.isEmpty()) eyes.set(new THREE.Vector3(-0.05, 1.6, 0.08), new THREE.Vector3(0.05, 1.64, 0.1));
      const eyeY = (eyes.min.y + eyes.max.y) / 2, apart = right.isEmpty() ? 0.036 : (right.min.x + right.max.x) / 2, k = apart / 0.036;
      const at = new THREE.Matrix4().makeTranslation(0, eyeY - 0.012 * k, eyes.max.z - 0.112 * k + 0.012).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeScale(k, k, k));
      g = mergeGeometries(glassesPieces().map((p) => plain(p, GLASSES)))!.applyMatrix4(at).applyMatrix4(this.boneAt(BONES.head).invert());
      this.glasses.set(head, g);
    }
    return g;
  }

  /** The walk's speed over the ground: how far the hips go in a loop, or else how fast the planted foot slides back. */
  private measureWalk(): number {
    const clip = this.clips.find((c) => c.name === WALK);
    if (!clip) return 1.3;
    const { scene } = this.rig(), mixer = new THREE.AnimationMixer(scene), action = mixer.clipAction(clip).play();
    const N = 64, dt = clip.duration / N, hips = scene.getObjectByName(BONES.pelvis);
    const feet = [BONES.footL, BONES.footR].map((n) => scene.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o);
    const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
    const sample = (t: number) => {
      action.time = t;
      mixer.update(0);
      scene.updateMatrixWorld(true);
      return { hips: hips ? at(hips) : new THREE.Vector3(), feet: feet.map(at) };
    };
    const first = sample(0), last = sample(clip.duration - 1e-4);
    const travel = Math.hypot(last.hips.x - first.hips.x, last.hips.z - first.hips.z);
    if (travel > 0.05) return travel / clip.duration;
    if (feet.length < 2) return 1.3;
    // Each foot's own speed while it is the planted one (the lower of the two at both times), then both feet's mean:
    // a walk's two steps are seldom quite the same length.
    const s = Array.from({ length: N + 1 }, (_, i) => sample(i * dt)), perFoot: number[] = [];
    for (let f = 0; f < feet.length; f++) {
      const speeds: number[] = [];
      for (let i = 0; i < N; i++) {
        const a = s[i].feet[f], b = s[i + 1].feet[f];
        if (s[i].feet.every((o) => a.y <= o.y) && s[i + 1].feet.every((o) => b.y <= o.y)) speeds.push(Math.hypot(b.x - a.x, b.z - a.z) / dt);
      }
      speeds.sort((x, y) => x - y);
      if (speeds.length) perFoot.push(speeds[speeds.length >> 1]);
    }
    return perFoot.length ? perFoot.reduce((a, b) => a + b, 0) / perFoot.length : 1.3;
  }
}

/** A part's primitives: one per skinned mesh of its group. */
function primsOf(group: THREE.Object3D): PartPrim[] {
  const out: PartPrim[] = [];
  group.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    const m = o.material as THREE.MeshStandardMaterial, g = o.geometry;
    out.push({ material: m.name, colour: m.color.getHex(), triangles: (g.index ? g.index.count : g.attributes.position.count) / 3, geometry: g });
  });
  return out;
}

export class Kit {
  /** The men's walk's own speed, m/s. */
  readonly walkSpeed: number;
  /** Each body's walk's own speed (the woman's stride is her own), at `tall` 1. */
  readonly walkSpeeds: Record<Body, number>;
  /** Everybody's: the colours are in the vertices. */
  readonly material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly bodies: Record<Body, BodyKit>;
  private readonly set: PartSet;
  private readonly byName = new Map<string, Part>();

  constructor(parts: KitParts) {
    const scene = parts.scene;
    scene.updateMatrixWorld(true);
    const armature = scene.getObjectByName('CharacterArmature');
    if (!armature) throw new Error('people: no CharacterArmature');
    const toScene = scene.matrixWorld.clone().invert(), armatureAt = armature.matrixWorld.clone().premultiply(toScene);
    const all: Part[] = [], skins: Partial<Record<Body, THREE.SkinnedMesh>> = {};
    scene.traverse((o) => {
      const name = o.userData.name as string | undefined;
      if (typeof name !== 'string') return;
      let skin: THREE.SkinnedMesh | undefined;
      o.traverse((m) => !skin && m instanceof THREE.SkinnedMesh && (skin = m));
      const found = partFrom(name, primsOf(o)), part = found && skin ? gloves(found, skin.skeleton.bones.map((b) => b.name)) : found;
      if (!part || !part.prims.length) return;
      all.push(part);
      this.byName.set(name, part);
      const body: Body = name.startsWith('w:') ? 'woman' : 'man';
      if (!skins[body]) o.traverse((m) => !skins[body] && m instanceof THREE.SkinnedMesh && (skins[body] = m));
    });
    for (const head of baldHeads(all)) {
      all.push(head);
      this.byName.set(head.name, head);
    }
    this.set = partSet(all);
    const restOf = (body: Body): Map<string, Rest> | null => {
      const r = (armature.userData.rest as Record<string, Record<string, Rest>> | undefined)?.[body];
      return r ? new Map(Object.entries(r).map(([k, v]) => [THREE.PropertyBinding.sanitizeNodeName(k), v])) : null;
    };
    const clipsOf = (body: Body): THREE.AnimationClip[] =>
      body === 'man'
        ? parts.clips.filter((c) => !c.name.startsWith('w:'))
        : parts.clips.filter((c) => c.name.startsWith('w:')).map((c) => new THREE.AnimationClip(c.name.slice(2), c.duration, c.tracks));
    const make = (body: Body): BodyKit => {
      const skin = skins[body] ?? skins.man;
      if (!skin) throw new Error('people: no skinned parts');
      return new BodyKit(body, armature, armatureAt, skin.skeleton.bones.map((b) => b.name), skin.skeleton.boneInverses, skin.bindMatrix.clone(), body === 'woman' ? restOf(body) : null, clipsOf(body), [...this.set[body].legs, ...this.set[body].feet]);
    };
    this.bodies = { man: make('man'), woman: make('woman') };
    this.walkSpeeds = { man: this.bodies.man.walkSpeed, woman: this.bodies.woman.walkSpeed };
    this.walkSpeed = this.walkSpeeds.man;
  }

  /** Whether a body has been measured (the crowd waits for it; `person` measures it if not). */
  ready(body: Body): boolean {
    return this.bodies[body].ready;
  }

  /** Measures the next body not measured yet, one a call; false when both were. */
  warm(): boolean {
    for (const body of ['man', 'woman'] as const) if (!this.ready(body)) {
      this.bodies[body].warm();
      return true;
    }
    return false;
  }

  /**
   * The four parts a person of these looks and seed is made of (a coat is a top). Shoes that stop below where the
   * trousers stop (low shoes under the women's knee-length ones) leave the shins out: then other shoes by the seed,
   * of those that reach, unless the shoes are named.
   */
  partsOf(looks: Looks, seed: number): Record<PartKind, Part> {
    const p = choose(this.set, looks, seed), coat = looks.coat ? this.byName.get(COAT[looks.body]) : undefined, B = this.bodies[looks.body];
    if (coat) p.top = coat;
    const reach = (feet: Part) => B.span(feet)[1] >= B.span(p.legs)[0] - GAP;
    if (!looks.parts?.feet && !reach(p.feet)) {
      const pool = this.set[looks.body].feet.filter(reach);
      if (pool.length) p.feet = pool[Math.floor(hashOf(seed, 11) * pool.length)];
    }
    return p;
  }

  /** A person of these looks: their parts by seed (or by name), coloured as they look, with what they wear. */
  person(looks: Looks, seed: number): Person3D {
    const B = this.bodies[looks.body], parts = this.partsOf(looks, seed), list = KINDS.map((k) => parts[k]);
    const { geometry } = merge(list, KINDS.map((k) => colours(looks, k, parts[k].prims)));
    return this.make(B, geometry, list, looks, seed);
  }

  /** The astronaut: the pack's Astronaut in a suit tier's colours. */
  astronaut(tier: 0 | 1 | 2 | 3): Person3D {
    const list = ASTRONAUT.map((n) => this.byName.get(n)).filter((p): p is Part => !!p);
    if (list.length < 4) throw new Error('people: no astronaut');
    const map = suitColours(tier), { geometry } = merge(list, list.map(() => map));
    const S = SUIT_LOOKS[tier];
    return this.make(this.bodies.man, geometry, list, { body: 'man', cloth: S.suit, trim: S.trim, skin: 0, hair: 0, style: 'bald', tall: 1 }, 0);
  }

  private make(B: BodyKit, geometry: THREE.BufferGeometry, [head, top, legs, feet]: Part[], looks: Looks, seed: number): Person3D {
    if (!B.ready) B.warm();
    const { scene, skeleton } = B.rig(), mesh = new THREE.SkinnedMesh(geometry, this.material), geometries = [geometry], worn: Worn[] = [];
    mesh.name = 'person';
    scene.add(mesh);
    scene.updateMatrixWorld(true);
    mesh.bind(skeleton, B.bindMatrix);
    const on = (bone: string, g: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(g, this.material);
      scene.getObjectByName(bone)!.add(m);
      return m;
    };
    if (looks.glasses) on(BONES.head, B.glassesFor(head)).name = 'glasses';
    if (looks.apron !== undefined) {
      // Two flat panels laid on at rest: a bib on the chest and a skirt on the hips, each just clear of the clothes.
      const A = APRON, chest = new THREE.Vector3().setFromMatrixPosition(B.boneAt(BONES.spine3)), mid = chest.y - A.bibBelow;
      const bibZ = B.front(top, mid - A.bibHigh / 2, mid + A.bibHigh / 2, A.bibWide / 2) + A.off;
      const top0 = mid - A.bibHigh / 2 + 0.005, skirtZ = Math.max(B.front(top, top0 - A.skirtLong, top0, A.skirtWide / 2), B.front(legs, top0 - A.skirtLong, top0, A.skirtWide / 2)) + A.skirtOff;
      const panel = (w: number, h: number, y: number, z: number, bone: string) => {
        const g = plain(new THREE.BoxGeometry(w, h, A.thick).translate(0, y, z + A.thick / 2), looks.apron!).applyMatrix4(B.boneAt(bone).invert());
        geometries.push(g);
        return on(bone, g);
      };
      panel(A.bibWide, A.bibHigh, mid, bibZ, BONES.spine3).name = 'apron';
      // The skirt is skinned: its top to the hips, further down more and more to the thigh on its side, so a stride
      // carries the cloth before the leg instead of the leg through it. Sitting, it would stand through the lap: it comes off.
      const g = plain(new THREE.BoxGeometry(A.skirtWide, A.skirtLong, A.thick, A.skirtCols, A.skirtRows, 1).translate(0, top0 - A.skirtLong / 2, skirtZ + A.thick / 2), looks.apron);
      skirtWeights(g, top0, A.skirtLong, B.bones);
      g.applyMatrix4(B.toBind());
      geometries.push(g);
      const skirt = new THREE.SkinnedMesh(g, this.material);
      skirt.name = 'apron';
      scene.add(skirt);
      skirt.bind(skeleton, B.bindMatrix);
      worn.push({ mesh: skirt, hideSat: 0.5 });
    }
    const lift = B.sole(feet);
    return new Person3D({
      scene, clips: B.clips, materials: [], geometries, skeletons: [skeleton],
      seat: (B.seat(legs) + lift) * looks.tall, back: B.back * looks.tall, lift, tall: looks.tall, seed, worn,
    });
  }
}

/** Loads public/people/people.glb once (GLTFLoader, with meshopt). */
export async function loadKit(base = '/people/'): Promise<Kit> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
  const L = new GLTFLoader();
  L.setMeshoptDecoder(MeshoptDecoder);
  const g = await L.loadAsync(`${base}people.glb`);
  return new Kit({ scene: g.scene, clips: g.animations });
}
