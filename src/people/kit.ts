/**
 * The people kit: the two bodies, the hair and the recorded motions (public/people/*.glb), loaded once. From them it
 * makes, on first use, the shaped and dressed variants of each body (three builds each, shared by everybody of that
 * body and build) and gives out people: a skinned copy with the person's colours, hair and what they wear.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Looks } from '../data/people';
import { apronPieces, coatPieces, OWN, TRIM } from '../game/crowdModel';
import { glassesPieces } from '../game/faces';
import { SUIT_LOOKS } from '../game/itemModels';
import { boneShare, coverall, gloves, reshape, SKIN_BONES, underClothes, type Build } from './shape';
import { Person3D, type Worn } from './person3d';

export interface KitParts {
  man: THREE.Group;
  woman: THREE.Group;
  /** Per hair mesh name (SimpleParted, Long, Buns, Buzzed, BuzzedFemale, Beard), a group that holds the skinned mesh of that name. */
  hair: Record<string, THREE.Group>;
  clips: THREE.AnimationClip[];
  /** The clips' own skeleton at rest (moves.glb's scene), for its pelvis height; without it, the library's 0.917 m. */
  moves?: THREE.Object3D;
}
type Body = 'man' | 'woman';

/** The builds: lean, average, heavy. */
const BUILDS: Record<Body, readonly Build[]> = {
  man: [{ slim: 1, belly: 0 }, { slim: 0.5, belly: 0 }, { slim: 0.2, belly: 0.9 }],
  woman: [{ slim: 1, belly: 0 }, { slim: 0.5, belly: 0 }, { slim: 0.2, belly: 0.8 }],
};
/** The library mannequin's pelvis height at rest, m (moves.glb). */
const CLIP_PELVIS = 0.917;
/** The skin's average where the texture cannot be read (in tests): a tan, sRGB. */
const TAN = new THREE.Color().setRGB(0.78, 0.55, 0.42, THREE.SRGBColorSpace);
const ARMS = /arm|clavicle|hand|index|middle|pinky|ring|thumb/i;
/** The crowd's figure: its hips and torso frames above the feet, and its head (half height, eyes and their front). */
const FIGURE = { hips: 0.95, torso: 1.03, headTop: 0.129, eyeY: 0.0138, eyeFront: -0.102 };

/** 0..1 from a seed and a key. */
export function hashOf(seed: number, k = 0): number {
  let h = Math.imul((seed | 0) ^ 0x2545f491, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Which build somebody has: 0 lean (30 %), 1 average (40 %), 2 heavy (30 %). */
export function buildOf(seed: number): 0 | 1 | 2 {
  const u = hashOf(seed, 7);
  return u < 0.4 ? 1 : u < 0.7 ? 0 : 2;
}

/** The biggest skinned mesh in a scene: the body. */
function bodyMesh(o: THREE.Object3D): THREE.SkinnedMesh {
  let best: THREE.SkinnedMesh | undefined;
  o.traverse((m) => {
    if (m instanceof THREE.SkinnedMesh && (!best || m.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = m;
  });
  if (!best) throw new Error('no skinned body');
  return best;
}

/** An sRGB byte as linear light, 0..1 (the averages are taken in light, not in the picture's numbers). */
const LINEAR = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/**
 * The average colour of a texture where the geometry's chosen vertices take it from, averaged in linear light and
 * given as linear; null if its picture cannot be read.
 */
export function textureAverage(tex: THREE.Texture | null | undefined, geo: THREE.BufferGeometry, pick: (i: number) => boolean): THREE.Color | null {
  const img = tex?.image as CanvasImageSource & { width?: number; height?: number } | undefined, uv = geo.attributes.uv;
  if (!img || !uv || !(img.width! > 0)) return null;
  const S = 64;
  let ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;
  try {
    if (typeof OffscreenCanvas !== 'undefined') ctx = new OffscreenCanvas(S, S).getContext('2d');
    else if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = c.height = S;
      ctx = c.getContext('2d');
    }
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, S, S);
    const px = ctx.getImageData(0, 0, S, S).data, sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < uv.count; i++) {
      if (!pick(i)) continue;
      const u = uv.getX(i) - Math.floor(uv.getX(i)), v = uv.getY(i) - Math.floor(uv.getY(i));
      // glTF textures are not flipped: v 0 is the picture's top row.
      const at = (Math.min(S - 1, Math.floor(v * S)) * S + Math.min(S - 1, Math.floor(u * S))) * 4;
      for (let k = 0; k < 3; k++) sum[k] += LINEAR[px[at + k]];
      n++;
    }
    return n ? new THREE.Color().setRGB(sum[0] / n, sum[1] / n, sum[2] / n, THREE.LinearSRGBColorSpace) : null;
  } catch {
    return null;
  }
}

/** A body's shaped and dressed geometry for one build, shared by everybody built so. */
export interface Variant {
  body: THREE.BufferGeometry;
  cover: THREE.BufferGeometry;
  /** Worn over the coverall, fitted to this build and skinned to the body's skeleton: the apron, the coat, the coat's skirt. */
  apron: THREE.BufferGeometry;
  coat: THREE.BufferGeometry;
  coatSkirt: THREE.BufferGeometry;
  /** Height of the sitting motion's seat above the feet, m, before `tall`. */
  seat: number;
  /** How far the sitting motion puts the hips behind the feet's place, m, before `tall`. */
  back: number;
  /** How far the body is lifted so the boots' soles stand on y 0 (standing still), m, before `tall`. */
  lift: number;
}

/** One of the two bodies, with what was measured on it once. */
class BodyKit {
  readonly mesh: THREE.SkinnedMesh;
  readonly names: string[];
  readonly metres: number;
  readonly front = new THREE.Vector3(0, 0, 1);
  /** Model space to the body mesh's geometry space (bind pose). */
  readonly toGeo = new THREE.Matrix4();
  readonly clips: THREE.AnimationClip[];
  readonly pelvis: number;
  readonly skin: THREE.Color;
  readonly variants: (Variant | undefined)[] = [];
  private readonly gloves: (THREE.BufferGeometry | undefined)[] = [];
  /** Cap and glasses, skinned to the head. */
  readonly cap: THREE.BufferGeometry;
  readonly glasses: THREE.BufferGeometry;

  constructor(readonly name: Body, readonly scene: THREE.Group, clips: readonly THREE.AnimationClip[], clipPelvis: number) {
    scene.updateMatrixWorld(true);
    this.mesh = bodyMesh(scene);
    this.names = this.mesh.skeleton.bones.map((b) => b.name);
    const toModel = this.mesh.matrixWorld.clone().premultiply(scene.matrixWorld.clone().invert());
    this.toGeo.copy(toModel).invert();
    this.metres = 1 / new THREE.Vector3().setFromMatrixScale(toModel).x;
    this.front.transformDirection(this.toGeo);
    const pelvis = scene.getObjectByName('pelvis');
    this.pelvis = pelvis ? pelvis.getWorldPosition(new THREE.Vector3()).applyMatrix4(scene.matrixWorld.clone().invert()).y : CLIP_PELVIS;
    const k = this.pelvis / clipPelvis;
    // Only how the bones turn, and where the root and the pelvis go (the pelvis to this body's size): the clips' bone
    // lengths are the library mannequin's and would reshape the body.
    this.clips = clips.map((c) => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'root.position' || t.name === 'pelvis.position').map((t) => {
      if (t.name !== 'pelvis.position') return t;
      const s = t.clone();
      for (let i = 0; i < s.values.length; i++) s.values[i] *= k;
      return s;
    })));
    const geo = this.mesh.geometry, skinShare = boneShare(geo, this.names, SKIN_BONES);
    const mat = this.mesh.material as THREE.MeshStandardMaterial;
    this.skin = textureAverage(mat.map, geo, (i) => skinShare[i] > 0.5) ?? TAN;

    // The head, measured: the top, and the eyes (their height, their front, how far apart).
    const P = geo.attributes.position, head = boneShare(geo, this.names, /^Head$/), v = new THREE.Vector3();
    let top = -Infinity;
    for (let i = 0; i < P.count; i++) if (head[i] > 0.5) top = Math.max(top, v.fromBufferAttribute(P, i).applyMatrix4(toModel).y);
    const eyes = new THREE.Box3();
    scene.traverse((m) => {
      if (m instanceof THREE.SkinnedMesh && /eye/i.test(m.name) && !/brow/i.test(m.name)) {
        const toM = m.matrixWorld.clone().premultiply(scene.matrixWorld.clone().invert()), Q = m.geometry.attributes.position;
        for (let i = 0; i < Q.count; i++) eyes.expandByPoint(v.fromBufferAttribute(Q, i).applyMatrix4(toM));
      }
    });
    if (eyes.isEmpty()) eyes.set(new THREE.Vector3(-0.05, 1.6, 0.08), new THREE.Vector3(0.05, 1.64, 0.1));
    if (!isFinite(top)) top = 1.75;
    const eyeY = (eyes.min.y + eyes.max.y) / 2, r = (eyes.max.y - eyes.min.y) / 2, apart = eyes.max.x - r;
    const hs = (top - eyeY) / (FIGURE.headTop - FIGURE.eyeY);
    // The crowd's head frame (face to −z) onto this head (face to +z).
    const toHead = (s: number, x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeScale(s, s, s));
    const headAt = toHead(hs, 0, eyeY - FIGURE.eyeY * hs, eyes.max.z + FIGURE.eyeFront * hs);
    const g = apart / 0.036;
    const glassesAt = toHead(g, 0, eyeY - 0.012 * g, eyes.max.z - 0.112 * g + 0.012);
    const headBone = this.names.indexOf('Head');
    this.cap = this.onBone(capPieces().map((p) => p.applyMatrix4(headAt)), headBone);
    this.glasses = this.onBone(glassesPieces().map((p) => tinted(p, 0x2a2c30).applyMatrix4(glassesAt)), headBone);
  }

  /** Pieces in model space, merged, put into the body's geometry space, all on one bone. */
  private onBone(pieces: THREE.BufferGeometry[], bone: number): THREE.BufferGeometry {
    const g = mergeGeometries(pieces)!.applyMatrix4(this.toGeo), n = g.attributes.position.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = Math.max(0, bone);
      sw[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    return g;
  }

  variant(b: 0 | 1 | 2): Variant {
    return (this.variants[b] ??= this.make(BUILDS[this.name][b]));
  }

  /** A suit's gloves for a build's hands (made on first use). */
  glovesOf(b: 0 | 1 | 2): THREE.BufferGeometry {
    return (this.gloves[b] ??= gloves(this.variant(b).body, this.names, this.metres));
  }

  /** Whether the gloves for a build have been made yet. */
  hasGloves(b: 0 | 1 | 2): boolean {
    return !!this.gloves[b];
  }

  private make(build: Build): Variant {
    const body = this.mesh.geometry.clone();
    reshape(body, this.names, build, this.metres, this.front);
    const cover = coverall(body, this.names, this.metres);
    underClothes(body, this.names, this.metres);
    const worn = new Fitted(this, cover), lift = this.soleOf(cover);
    const [coat, coatSkirt] = worn.coat();
    return { body, cover, apron: worn.apron(), coat, coatSkirt, seat: this.seatOf(cover) + lift, back: this.backOf(), lift };
  }

  /** How far below y 0 the boots' soles go, standing still. */
  private soleOf(cover: THREE.BufferGeometry): number {
    const clip = this.clips.find((c) => c.name === 'Idle_Loop');
    if (!clip) return 0;
    const P = posed(this.scene, clip, 0), mesh = bodyMesh(P), feet = boneShare(cover, this.names, /foot|ball/), v = new THREE.Vector3();
    let low = Infinity;
    for (let i = 0; i < cover.attributes.position.count; i++) if (feet[i] >= 0.5) low = Math.min(low, skinnedAt(mesh, cover, i, v).y);
    return isFinite(low) ? Math.max(0, -low) : 0;
  }

  /** How far behind the feet's place the sitting motion puts the pelvis (the body faces +z here). */
  private backOf(): number {
    const clip = this.clips.find((c) => c.name === 'Sitting_Idle_Loop'), P = clip && posed(this.scene, clip, 0), pelvis = P?.getObjectByName('pelvis');
    return pelvis ? -P!.worldToLocal(pelvis.getWorldPosition(new THREE.Vector3())).z : 0;
  }

  /** Where the sitting motion's seat is, on this shell: its lowest hip or thigh point. */
  private seatOf(cover: THREE.BufferGeometry): number {
    const clip = this.clips.find((c) => c.name === 'Sitting_Idle_Loop');
    if (!clip) return 0.45;
    const P = posed(this.scene, clip, 0), mesh = bodyMesh(P), hips = boneShare(cover, this.names, /pelvis|thigh/);
    let seat = Infinity;
    const v = new THREE.Vector3();
    for (let i = 0; i < cover.attributes.position.count; i++) if (hips[i] >= 0.5) seat = Math.min(seat, skinnedAt(mesh, cover, i, v).y);
    // Above y 0, where the feet stand (the sitting motion keeps its feet on the floor).
    return isFinite(seat) ? seat : 0.45;
  }
}

/** A copy of the scene posed by the clip at time t, its matrices up to date. */
function posed(scene: THREE.Object3D, clip: THREE.AnimationClip, t: number): THREE.Object3D {
  const c = cloneSkinned(scene), mixer = new THREE.AnimationMixer(c);
  mixer.clipAction(clip).play();
  mixer.update(t);
  c.updateMatrixWorld(true);
  return c;
}
/** Vertex i of `geo` skinned by `mesh`'s skeleton as it stands now, in the mesh's scene space. */
function skinnedAt(mesh: THREE.SkinnedMesh, geo: THREE.BufferGeometry, i: number, out: THREE.Vector3): THREE.Vector3 {
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, base = new THREE.Vector3().fromBufferAttribute(geo.attributes.position, i).applyMatrix4(mesh.bindMatrix), m = new THREE.Matrix4(), p = new THREE.Vector3();
  out.set(0, 0, 0);
  for (let k = 0; k < 4; k++) {
    const w = sw.getComponent(i, k);
    if (!w) continue;
    const j = si.getComponent(i, k);
    m.multiplyMatrices(mesh.skeleton.bones[j].matrixWorld, mesh.skeleton.boneInverses[j]);
    out.addScaledVector(p.copy(base).applyMatrix4(m), w);
  }
  return out.applyMatrix4(mesh.bindMatrixInverse).applyMatrix4(mesh.matrixWorld);
}

/**
 * A cap for the real head, near enough to be looked at, in the crowd's head frame (eyes at y 0.0138, the face to −z):
 * a smooth crown down to the brow at the front and the neck behind, and a curved peak; the person's trim colour.
 */
function capPieces(): THREE.BufferGeometry[] {
  const R = { x: CAP.wide, y: CAP.high, z: CAP.deep }, crown = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(R.x, R.y, R.z);
  // The peak: from the crown's front edge out, widest in the middle, bent down a little at its sides.
  const n = 24, pos: number[] = [], ring = (a: number, out: number): [number, number, number] => {
    const w = out * CAP.peak * Math.cos(a * 1.05) ** 0.7, sx = Math.sin(a), cz = -Math.cos(a);
    return [sx * (R.x + w * 0.6), -CAP.droop * sx * sx * out - w * CAP.slope, cz * (R.z + w)];
  };
  for (let i = 0; i < n; i++) {
    const a0 = (i / n - 0.5) * 2 * CAP.round, a1 = ((i + 1) / n - 0.5) * 2 * CAP.round, p = [ring(a0, 0), ring(a1, 0), ring(a0, 1), ring(a1, 1)];
    pos.push(...p[0], ...p[2], ...p[1], ...p[1], ...p[2], ...p[3]);
  }
  const peak = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  peak.computeVertexNormals();
  const at = new THREE.Matrix4().makeRotationX(CAP.tilt).setPosition(0, CAP.y, CAP.z);
  return [tinted(crown, 0xffffff, TRIM).applyMatrix4(at), tinted(peak, 0xd0d0d0, TRIM).applyMatrix4(at)];
}
/** The cap's crown (half-axes, m), its peak's reach, fall and bend, how far round the front it goes, and how it sits. */
const CAP = { wide: 0.104, high: 0.11, deep: 0.135, peak: 0.08, slope: 0.3, droop: 0.012, round: 1.1, tilt: 0.15, y: 0.034, z: -0.004 };

/** A geometry given the crowd pieces' colour and `slot` (its own colour). */
function tinted(g: THREE.BufferGeometry, hex: number, slot = OWN): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  out.deleteAttribute('uv');
  const n = out.attributes.position.count, c = new THREE.Color(hex), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('slot', new THREE.BufferAttribute(new Float32Array(n).fill(slot), 1));
  return out;
}

/** The apron and the coat fitted over one shell, each vertex skinned as the shell's nearest cloth (not the arms). */
class Fitted {
  private readonly pos: THREE.Vector3[] = [];
  private readonly ids: number[] = [];
  private readonly ys: number;

  constructor(private readonly kit: BodyKit, private readonly cover: THREE.BufferGeometry) {
    const toModel = kit.toGeo.clone().invert(), P = cover.attributes.position, skin = boneShare(cover, kit.names, SKIN_BONES), arm = boneShare(cover, kit.names, ARMS);
    for (let i = 0; i < P.count; i++) {
      if (skin[i] >= 0.5 || arm[i] >= 0.3) continue;
      this.pos.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(toModel));
      this.ids.push(i);
    }
    this.ys = kit.pelvis / FIGURE.hips;
  }

  /** The crowd's piece, from its frame `y` m above the feet (face to −z) into this body (face to +z). */
  private placed(g: THREE.BufferGeometry, y: number): THREE.BufferGeometry {
    return g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, y * this.ys, 0).multiply(new THREE.Matrix4().makeScale(this.ys, this.ys, this.ys)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
  }

  /** How far the shell reaches between two heights: its side, front and back. */
  private band(y0: number, y1: number): { side: number; front: number; back: number } {
    const b = { side: 0.1, front: 0.1, back: -0.1 };
    for (const p of this.pos) {
      if (p.y < y0 || p.y > y1) continue;
      b.side = Math.max(b.side, Math.abs(p.x));
      b.front = Math.max(b.front, p.z);
      b.back = Math.min(b.back, p.z);
    }
    return b;
  }

  /** A flat piece laid down the front, each row just clear of the shell at its height (over the chest, the belly, the thighs). */
  private onFront(g: THREE.BufferGeometry, gap = 0.008): THREE.BufferGeometry {
    g.computeBoundingBox();
    const box = g.boundingBox!, P = g.attributes.position, shift = new Map<number, number>(), key = (y: number) => Math.round(y * 1000);
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), k = key(y);
      if (shift.has(k)) continue;
      let front = 0.05;
      for (const p of this.pos) if (Math.abs(p.y - y) < 0.03 && Math.abs(p.x) < box.max.x) front = Math.max(front, p.z);
      shift.set(k, front + gap - box.min.z);
    }
    for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + shift.get(key(P.getY(i)))!);
    g.computeVertexNormals();
    return g;
  }

  /**
   * A ring (a band, a coat) laid round the shell at each height, just clear of it: each vertex goes out from the middle
   * as far as the shell reaches that way (so it spans hollows, as cloth does), plus `gap`, plus `flare` at the bottom.
   */
  private round(g: THREE.BufferGeometry, gap = 0.012, flare = 0): THREE.BufferGeometry {
    const P = g.attributes.position, key = (y: number) => Math.round(y * 1000), at = new Map<number, THREE.Vector2[]>();
    g.computeBoundingBox();
    const top = g.boundingBox!.max.y, low = g.boundingBox!.min.y, dir = new THREE.Vector2(), d = new THREE.Vector2();
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), k = key(y);
      if (at.has(k)) continue;
      const near = this.pos.filter((p) => Math.abs(p.y - y) < 0.04).map((p) => new THREE.Vector2(p.x, p.z));
      at.set(k, near);
    }
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), near = at.get(key(y))!;
      const mid = near.length ? near.reduce((m, p) => m + p.y, 0) / near.length : 0;
      dir.set(P.getX(i), P.getZ(i) - (g.boundingBox!.min.z + g.boundingBox!.max.z) / 2);
      if (dir.lengthSq() < 1e-9) continue;
      dir.normalize();
      let reach = 0.05;
      for (const p of near) reach = Math.max(reach, d.set(p.x, p.y - mid).dot(dir));
      const r = reach + gap + (flare * (top - y)) / Math.max(top - low, 1e-3);
      P.setXYZ(i, dir.x * r, y, mid + dir.y * r);
    }
    g.computeVertexNormals();
    return g;
  }

  /** Each vertex on the bones of the nearest points of the shell (the 12 nearest, the nearer counting more), so it bends as the shell does. */
  private skinned(g: THREE.BufferGeometry): THREE.BufferGeometry {
    const K = 12, n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = new THREE.Vector3();
    const SI = this.cover.attributes.skinIndex, SW = this.cover.attributes.skinWeight, near: [number, number][] = [], bones = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.attributes.position, i);
      near.length = 0;
      for (let k = 0; k < this.pos.length; k++) {
        const e = this.pos[k].distanceToSquared(v);
        if (near.length < K || e < near[K - 1][0]) {
          near.push([e, this.ids[k]]);
          near.sort((a, b) => a[0] - b[0]);
          if (near.length > K) near.pop();
        }
      }
      bones.clear();
      for (const [e, id] of near) {
        const w = 1 / (Math.sqrt(e) + 0.01);
        for (let k = 0; k < 4; k++) bones.set(SI.getComponent(id, k), (bones.get(SI.getComponent(id, k)) ?? 0) + w * SW.getComponent(id, k));
      }
      const top = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((t, b) => t + b[1], 0);
      top.forEach(([b, w], k) => {
        si[i * 4 + k] = b;
        sw[i * 4 + k] = w / sum;
      });
    }
    g.applyMatrix4(this.kit.toGeo);
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    return g;
  }

  /** Corners shared and normals averaged, so a piece shades as cloth rather than as card. */
  private soft(g: THREE.BufferGeometry): THREE.BufferGeometry {
    const m = mergeVertices(g.deleteAttribute('normal'), 1e-4);
    m.computeVertexNormals();
    return m;
  }

  apron(): THREE.BufferGeometry {
    const [bib, skirt, belt] = apronPieces(8).map((p) => this.placed(p, FIGURE.torso));
    return this.skinned(mergeGeometries([this.soft(this.onFront(bib)), this.soft(this.onFront(skirt)), this.soft(this.round(belt, 0.006))])!);
  }

  /** The coat above the waist, and its skirt (which comes off when sitting). */
  coat(): [THREE.BufferGeometry, THREE.BufferGeometry] {
    const [skirt, top] = coatPieces(20, 10).map((p) => this.placed(p, FIGURE.hips));
    return [this.skinned(this.soft(this.round(top, 0.014))), this.skinned(this.soft(this.round(skirt, 0.02, 0.07)))];
  }
}

export class Kit {
  /** The clip's own walking speed, m/s (root or pelvis travel over the Walk_Loop, or the foot's ground speed if it walks in place). */
  readonly walkSpeed: number;
  /** The same for each body (the woman's stride is a little shorter), at `tall` 1. */
  readonly walkSpeeds: Record<Body, number>;
  private readonly bodies: Record<Body, BodyKit>;
  private readonly hairs = new Map<string, THREE.SkinnedMesh>();
  private readonly hairAverage = new Map<THREE.Texture | null, THREE.Color>();

  constructor(parts: KitParts) {
    const rest = parts.moves?.getObjectByName('pelvis');
    let clipPelvis = CLIP_PELVIS;
    if (rest && parts.moves) {
      parts.moves.updateMatrixWorld(true);
      clipPelvis = rest.getWorldPosition(new THREE.Vector3()).applyMatrix4(parts.moves.matrixWorld.clone().invert()).y;
    }
    this.bodies = { man: new BodyKit('man', parts.man, parts.clips, clipPelvis), woman: new BodyKit('woman', parts.woman, parts.clips, clipPelvis) };
    for (const [name, g] of Object.entries(parts.hair)) {
      const m = g.getObjectByName(name);
      if (m instanceof THREE.SkinnedMesh) this.hairs.set(name, m);
    }
    this.walkSpeeds = { man: walkSpeedOf(this.bodies.man), woman: walkSpeedOf(this.bodies.woman) };
    this.walkSpeed = this.walkSpeeds.man;
  }

  /** The body variant for a body and build (made on first use). */
  variant(body: Body, build: 0 | 1 | 2): Variant {
    return this.bodies[body].variant(build);
  }

  /** A suit's gloves for a body and build (made on first use, shared). */
  gloves(body: Body, build: 0 | 1 | 2): THREE.BufferGeometry {
    return this.bodies[body].glovesOf(build);
  }

  /** Whether a body's variant for a build has been made yet. */
  ready(body: Body, build: 0 | 1 | 2): boolean {
    return !!this.bodies[body].variants[build];
  }

  /**
   * Makes the next variant not made yet, one a call (each takes a tenth of a second or so), then the astronaut's gloves
   * (the man's, average build); false when all were made.
   */
  warm(): boolean {
    for (const body of ['man', 'woman'] as const) for (const b of [0, 1, 2] as const) if (!this.ready(body, b)) {
      this.variant(body, b);
      return true;
    }
    if (!this.bodies.man.hasGloves(1)) {
      this.bodies.man.glovesOf(1);
      return true;
    }
    return false;
  }

  /**
   * A person dressed and coloured for these looks, built from the shared shaped variant for their body and build.
   * `opts.build` picks the build instead of the seed; `opts.boot` colours the coverall's boots instead of the looks;
   * `opts.gloves` covers the hands in gloves of the boots' colour (a suit's).
   */
  person(looks: Looks, seed: number, opts: { build?: 0 | 1 | 2; boot?: number; gloves?: boolean } = {}): Person3D {
    const build = opts.build ?? buildOf(seed), B = this.bodies[looks.body], v = B.variant(build), own: THREE.Material[] = [];
    const scene = cloneSkinned(B.scene) as THREE.Group, bones = new Map<string, THREE.Bone>();
    scene.traverse((o) => o instanceof THREE.Bone && bones.set(o.name, o));
    const body = bodyMesh(scene), skeleton = body.skeleton, skeletons = new Set<THREE.Skeleton>([skeleton]);
    body.geometry = v.body;
    const skinMat = (body.material as THREE.MeshStandardMaterial).clone();
    skinMat.color.copy(ratio(looks.skin, B.skin));
    body.material = skinMat;
    own.push(skinMat);
    const hairHex = looks.hair;
    scene.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh) || o === body) return;
      // One skeleton for the whole body: the eyes and the brows share the body's skin.
      const same = o.skeleton.bones.length === skeleton.bones.length && o.skeleton.bones.every((b, i) => b.name === skeleton.bones[i].name);
      if (same) o.bind(skeleton, o.bindMatrix);
      else skeletons.add(o.skeleton);
      if (/brow/i.test(o.name)) {
        const m = (o.material as THREE.MeshStandardMaterial).clone();
        m.color.copy(ratio(hairHex, this.hairAverageOf(m.map, o.geometry)));
        o.material = m;
        own.push(m);
      }
    });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.SkinnedMesh(geo, mat);
      m.position.copy(body.position);
      m.quaternion.copy(body.quaternion);
      m.scale.copy(body.scale);
      m.bind(skeleton, body.bindMatrix);
      body.parent!.add(m);
      return m;
    };
    const S = looks.suit ? SUIT_LOOKS[looks.suit] : undefined;
    const cloth = clothMaterial(S ? S.suit : looks.cloth, opts.boot ?? (S ? S.joint : new THREE.Color(looks.trim).multiplyScalar(0.6).getHex()));
    own.push(cloth);
    add(v.cover, cloth);
    if (opts.gloves) add(B.glovesOf(build), cloth);

    // Hair and beard, bound to this body's bones by name with the hair's own inverse binds.
    const style = looks.style, woman = looks.body === 'woman';
    const hairName = ({ short: 'SimpleParted', long: 'Long', bun: 'Buns', curly: woman ? 'BuzzedFemale' : 'Buzzed', cap: woman ? 'BuzzedFemale' : 'Buzzed', bald: '' } as const)[style];
    for (const name of [hairName, looks.beard ? 'Beard' : '']) {
      const h = name ? this.hairs.get(name) : undefined;
      if (!h) continue;
      const mat = (h.material as THREE.MeshStandardMaterial).clone();
      mat.color.copy(ratio(hairHex, this.hairAverageOf(mat.map, h.geometry)));
      own.push(mat);
      const m = new THREE.SkinnedMesh(h.geometry, mat);
      m.name = name;
      m.position.copy(h.position);
      m.quaternion.copy(h.quaternion);
      m.scale.copy(h.scale);
      const hairBones = new THREE.Skeleton(h.skeleton.bones.map((b) => bones.get(b.name) ?? skeleton.bones[0]), h.skeleton.boneInverses);
      skeletons.add(hairBones);
      m.bind(hairBones, h.bindMatrix);
      body.parent!.add(m);
    }

    const worn: Worn[] = [];
    if (style === 'cap' || looks.glasses || looks.apron !== undefined || looks.coat) {
      const mat = wornMaterial(looks);
      own.push(mat);
      if (style === 'cap') add(B.cap, mat);
      if (looks.glasses) add(B.glasses, mat);
      if (looks.apron !== undefined) add(v.apron, mat);
      if (looks.coat) {
        add(v.coat, mat);
        worn.push({ mesh: add(v.coatSkirt, mat), hideSat: 0.3 });
      }
    }
    return new Person3D({ scene, clips: B.clips, materials: own, skeletons: [...skeletons], seat: v.seat * looks.tall, back: v.back * looks.tall, lift: v.lift, tall: looks.tall, seed, worn });
  }

  private hairAverageOf(map: THREE.Texture | null, geo: THREE.BufferGeometry): THREE.Color {
    let c = this.hairAverage.get(map);
    if (!c) this.hairAverage.set(map, (c = textureAverage(map, geo, () => true) ?? new THREE.Color(0.5, 0.5, 0.5)));
    return c;
  }
}

/**
 * The colour that turns a texture of average `avg` (linear) into one of average `hex`: both linear (a hex is sRGB,
 * made linear by Color), as the material multiplies its colour with the texture's in linear light.
 */
function ratio(hex: number, avg: THREE.Color): THREE.Color {
  const c = new THREE.Color(hex);
  return c.setRGB(c.r / Math.max(avg.r, 1e-3), c.g / Math.max(avg.g, 1e-3), c.b / Math.max(avg.b, 1e-3));
}

/** The coverall's: the cloth colour, the boots' colour by the `boot` attribute. */
function clothMaterial(cloth: number, boot: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88 }), u = { cloth: { value: new THREE.Color(cloth) }, bootColor: { value: new THREE.Color(boot) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float boot;\nvarying float vBoot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBoot = boot;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cloth;\nuniform vec3 bootColor;\nvarying float vBoot;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(cloth, bootColor, vBoot);');
  };
  m.customProgramCacheKey = () => 'people-cloth';
  return m;
}

/** What is worn over the clothes: the crowd's pieces, each face its own colour or the person's by its `slot`. */
function wornMaterial(L: Looks): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const u = Object.fromEntries((['cloth', 'trim', 'skin', 'hair', 'apron'] as const).map((k) => [`u_${k}`, { value: new THREE.Color(L[k] ?? 0xffffff) }]));
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float slot;\nuniform vec3 u_cloth;\nuniform vec3 u_trim;\nuniform vec3 u_skin;\nuniform vec3 u_hair;\nuniform vec3 u_apron;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= slot < 0.5 ? vec3(1.0) : slot < 1.5 ? u_cloth : slot < 2.5 ? u_trim : slot < 3.5 ? u_skin : slot < 4.5 ? u_hair : u_apron;');
  };
  m.customProgramCacheKey = () => 'people-worn';
  return m;
}

/** The walk's speed over the ground: how far the root or pelvis goes in a loop, or else how fast the planted foot slides back. */
function walkSpeedOf(B: BodyKit): number {
  const clip = B.clips.find((c) => c.name === 'Walk_Loop');
  if (!clip) return 1.3;
  const c = cloneSkinned(B.scene), mixer = new THREE.AnimationMixer(c), action = mixer.clipAction(clip).play();
  const N = 64, dt = clip.duration / N, root = c.getObjectByName('pelvis');
  const feet = ['ball_l', 'ball_r'].map((n) => c.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o);
  const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  const sample = (t: number) => {
    action.time = t;
    mixer.update(0);
    c.updateMatrixWorld(true);
    return { pelvis: root ? at(root) : new THREE.Vector3(), feet: feet.map(at) };
  };
  const first = sample(0), last = sample(clip.duration - 1e-4);
  const travel = Math.hypot(last.pelvis.x - first.pelvis.x, last.pelvis.z - first.pelvis.z);
  if (travel > 0.05) return travel / clip.duration;
  if (feet.length < 2) return 1.3;
  const s = Array.from({ length: N + 1 }, (_, i) => sample(i * dt)), low = Math.min(...s.flatMap((x) => x.feet.map((f) => f.y))), speeds: number[] = [];
  for (let i = 0; i < N; i++) {
    for (let f = 0; f < feet.length; f++) {
      const a = s[i].feet[f], b = s[i + 1].feet[f];
      // Planted: near the ground at both times.
      if (a.y < low + 0.02 && b.y < low + 0.02) speeds.push(Math.hypot(b.x - a.x, b.z - a.z) / dt);
    }
  }
  if (!speeds.length) return 1.3;
  speeds.sort((x, y) => x - y);
  return speeds[speeds.length >> 1];
}

/** Hair meshes in hair.glb. */
const HAIRS = ['SimpleParted', 'Long', 'Buns', 'Buzzed', 'BuzzedFemale', 'Beard'];
/** Loads public/people/*.glb once (GLTFLoader). */
export async function loadKit(base = '/people/'): Promise<Kit> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const L = new GLTFLoader();
  const [man, woman, hair, moves] = await Promise.all(['man', 'woman', 'hair', 'moves'].map((n) => L.loadAsync(`${base}${n}.glb`)));
  return new Kit({ man: man.scene, woman: woman.scene, hair: Object.fromEntries(HAIRS.map((n) => [n, hair.scene])), clips: moves.animations, moves: moves.scene });
}
