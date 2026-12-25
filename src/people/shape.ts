/**
 * A body shaped and dressed, as geometry only: skinned bind-pose meshes in, moved vertices out. Sizes are metres times
 * `metres`, the geometry units that make a metre. `boneNames[i]` names skin joint i.
 */
import * as THREE from 'three';

/** Which bones count as skin (never clothed, never pulled in): head, neck, hands and fingers. */
export const SKIN_BONES = /hand|index|middle|pinky|ring|thumb|Head|neck/i;
const FOOT_BONES = /foot|ball/i;
/** How a body is built, each 0..1. */
export interface Build { slim: number; belly: number }

/** Per-vertex sums of skin weight to the bones matching `re`. */
export function boneShare(geo: THREE.BufferGeometry, boneNames: readonly string[], re: RegExp): Float32Array {
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const match = boneNames.map((n) => re.test(n));
  const share = new Float32Array(si.count);
  for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (match[si.getComponent(i, k)]) share[i] += sw.getComponent(i, k);
  return share;
}

/** For each vertex, a number shared by all vertices at the same place (to 1e-4 units). */
function places(geo: THREE.BufferGeometry): { of: Int32Array; count: number } {
  const P = geo.attributes.position, seen = new Map<string, number>(), of = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const key = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`;
    let at = seen.get(key);
    if (at === undefined) seen.set(key, (at = seen.size));
    of[i] = at;
  }
  return { of, count: seen.size };
}

const corners = (geo: THREE.BufferGeometry): ArrayLike<number> => geo.index?.array ?? Uint32Array.from({ length: geo.attributes.position.count }, (_, i) => i);

/** Normals averaged over vertices at the same place (seams stay closed when pushed along them). */
export function weldNormals(geo: THREE.BufferGeometry): void {
  geo.computeVertexNormals();
  const N = geo.attributes.normal, { of, count } = places(geo);
  const sum = Array.from({ length: count }, () => new THREE.Vector3()), n = new THREE.Vector3();
  for (let i = 0; i < N.count; i++) sum[of[i]].add(n.fromBufferAttribute(N, i));
  for (const s of sum) s.normalize();
  for (let i = 0; i < N.count; i++) N.setXYZ(i, sum[of[i]].x, sum[of[i]].y, sum[of[i]].z);
  N.needsUpdate = true;
}

/** Each vertex moved `by(i)` units along the normals `N`. */
function push(geo: THREE.BufferGeometry, N: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, by: (i: number) => number): void {
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const d = by(i);
    P.setXYZ(i, P.getX(i) + N.getX(i) * d, P.getY(i) + N.getY(i) * d, P.getZ(i) + N.getZ(i) * d);
  }
  P.needsUpdate = true;
  geo.boundingBox = geo.boundingSphere = null;
}

/** The body reshaped in place: slim pulls in, belly pushes out on the side `front` points to (a unit vector in the geometry's space). */
export function reshape(geo: THREE.BufferGeometry, boneNames: readonly string[], b: Build, metres: number, front: THREE.Vector3): void {
  const limb = boneShare(geo, boneNames, /upperarm|lowerarm|clavicle/);
  const chest = boneShare(geo, boneNames, /spine_03/);
  const belly = boneShare(geo, boneNames, /spine_01|spine_02|pelvis/);
  const thigh = boneShare(geo, boneNames, /thigh|calf/);
  weldNormals(geo);
  const N = geo.attributes.normal;
  push(geo, N, (i) => {
    const f = Math.max(0, N.getX(i) * front.x + N.getY(i) * front.y + N.getZ(i) * front.z);
    const slim = 0.016 * limb[i] + 0.012 * chest[i] + 0.008 * thigh[i];
    const fat = 0.11 * belly[i] * f * f + 0.035 * belly[i] + 0.025 * thigh[i] + 0.012 * limb[i];
    return (b.belly * fat - b.slim * slim) * metres;
  });
  weldNormals(geo);
}

/** Taubin smoothing: a pass in, a pass out, so lumps go and the size stays. Skin vertices hold still. */
function smooth(geo: THREE.BufferGeometry, skin: Float32Array): void {
  const P = geo.attributes.position, idx = corners(geo), { of, count } = places(geo);
  const near = Array.from({ length: count }, () => new Set<number>());
  for (let t = 0; t < idx.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = of[idx[t + e]], b = of[idx[t + ((e + 1) % 3)]];
      if (a !== b) { near[a].add(b); near[b].add(a); }
    }
  }
  let pos = new Float32Array(count * 3), next = new Float32Array(count * 3);
  const held = new Uint8Array(count);
  for (let i = 0; i < P.count; i++) {
    pos.set([P.getX(i), P.getY(i), P.getZ(i)], of[i] * 3);
    if (skin[i] >= 0.5) held[of[i]] = 1;
  }
  for (let pass = 0; pass < 24; pass++) {
    const step = pass % 2 ? -0.63 : 0.6;
    next.set(pos);
    for (let w = 0; w < count; w++) {
      if (held[w] || !near[w].size) continue;
      for (let a = 0; a < 3; a++) {
        let sum = 0;
        for (const q of near[w]) sum += pos[q * 3 + a];
        next[w * 3 + a] += (sum / near[w].size - pos[w * 3 + a]) * step;
      }
    }
    [pos, next] = [next, pos];
  }
  for (let i = 0; i < P.count; i++) P.setXYZ(i, pos[of[i] * 3], pos[of[i] * 3 + 1], pos[of[i] * 3 + 2]);
}

/**
 * A coverall shell over the cloth part of the body: smoothed, loosened, boots on the feet. A new geometry sharing the
 * body's skin attributes, with `boot` 0..1 per vertex for the colouring. Make it before `underClothes` moves the body.
 */
export function coverall(geo: THREE.BufferGeometry, boneNames: readonly string[], metres: number): THREE.BufferGeometry {
  const skin = boneShare(geo, boneNames, SKIN_BONES), foot = boneShare(geo, boneNames, FOOT_BONES);
  const idx = corners(geo);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', geo.attributes.position.clone());
  out.setAttribute('skinIndex', geo.attributes.skinIndex);
  out.setAttribute('skinWeight', geo.attributes.skinWeight);
  out.setAttribute('boot', new THREE.BufferAttribute(foot.map((f) => THREE.MathUtils.clamp((f - 0.3) * 3, 0, 1)), 1));
  out.setIndex(Array.from(idx));
  smooth(out, skin);
  // Normals while the skin's triangles are still there, so the edge at neck and wrists is shaded as the body is.
  weldNormals(out);
  push(out, out.attributes.normal, (i) => (0.016 + 0.014 * Math.min(1, foot[i] * 2)) * metres);
  const cloth: number[] = [], neck = boneShare(geo, boneNames, NECK_BONES), byNeck = new Set<number>();
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]];
    if (tri.every((i) => skin[i] < 0.5)) cloth.push(...tri);
    // A cloth corner of a triangle cut away for the neck's skin is on the neckline.
    else if (tri.some((i) => neck[i] >= 0.5)) for (const i of tri) if (skin[i] < 0.5) byNeck.add(i);
  }
  out.setIndex(cloth);
  hem(out);
  collar(out, byNeck, metres);
  return out;
}

/** The neck's bones (its skin is cut away for the collar's opening). */
const NECK_BONES = /neck|Head/i;
/** How far down from the neckline the collar band goes, m. */
export const COLLAR = 0.025;

/**
 * A narrow collar band at the neckline in the boots' colour (the trim, as the spec has it): `boot` 1 on the cloth within
 * `COLLAR` of a neckline vertex.
 */
function collar(geo: THREE.BufferGeometry, neckline: Set<number>, metres: number): void {
  if (!neckline.size) return;
  const P = geo.attributes.position, boot = geo.attributes.boot, ring = [...neckline].map((i) => new THREE.Vector3().fromBufferAttribute(P, i));
  const r2 = (COLLAR * metres) ** 2, v = new THREE.Vector3();
  for (const i of new Set(Array.from(corners(geo)))) {
    v.fromBufferAttribute(P, i);
    if (ring.some((p) => p.distanceToSquared(v) <= r2)) boot.setX(i, 1);
  }
  boot.needsUpdate = true;
}

/** The hands' bones, down to the fingers. */
const HAND_BONES = /hand|index|middle|pinky|ring|thumb/i;
/** How far gloves stand off the skin, m. */
const GLOVE_GAP = 0.004;

/**
 * Gloves (a suit's): the body's hand triangles, a little out from the skin, every vertex `boot` 1 so they take the boots'
 * colour in the coverall's material. A triangle with any corner mostly on a hand is in, so the cuff meets the sleeve.
 */
export function gloves(geo: THREE.BufferGeometry, boneNames: readonly string[], metres: number): THREE.BufferGeometry {
  const hand = boneShare(geo, boneNames, HAND_BONES), idx = corners(geo), out = new THREE.BufferGeometry();
  out.setAttribute('position', geo.attributes.position.clone());
  out.setAttribute('skinIndex', geo.attributes.skinIndex);
  out.setAttribute('skinWeight', geo.attributes.skinWeight);
  out.setAttribute('boot', new THREE.BufferAttribute(new Float32Array(hand.length).fill(1), 1));
  out.setIndex(Array.from(idx));
  weldNormals(out);
  push(out, out.attributes.normal, () => GLOVE_GAP * metres);
  const tris: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]];
    if (tri.some((i) => hand[i] >= 0.5)) tris.push(...tri);
  }
  out.setIndex(tris);
  return out;
}

/**
 * The open edges (neck, wrists) drawn smooth: cut along whole triangles they go in steps, so each edge vertex is moved
 * towards its two neighbours along the edge, a few times over. Averaging alone pulls a ring in (a wrist lost a third of
 * its width, into the skin), so each ring's vertices are then put back out from its middle: to their own distance or
 * the ring's smoothed one, whichever is more; and none goes under the surface's plane where it was (by `normal`, if there is one).
 */
export function hem(geo: THREE.BufferGeometry, passes = HEM_PASSES): void {
  const N = geo.attributes.normal;
  const P = geo.attributes.position, idx = corners(geo), { of, count } = places(geo), edges = new Map<string, number>();
  const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) {
    const k = key(of[idx[t + e]], of[idx[t + ((e + 1) % 3)]]);
    edges.set(k, (edges.get(k) ?? 0) + 1);
  }
  const along = new Map<number, number[]>();
  for (const [k, n] of edges) {
    if (n !== 1) continue;
    const [a, b] = k.split(',').map(Number);
    if (!along.has(a)) along.set(a, []);
    if (!along.has(b)) along.set(b, []);
    along.get(a)!.push(b);
    along.get(b)!.push(a);
  }
  let pos = new Float32Array(count * 3);
  for (let i = 0; i < P.count; i++) pos.set([P.getX(i), P.getY(i), P.getZ(i)], of[i] * 3);
  const was = pos.slice();
  let next = pos.slice();
  for (let pass = 0; pass < passes; pass++) {
    next.set(pos);
    for (const [w, two] of along) {
      if (two.length !== 2) continue;
      for (let a = 0; a < 3; a++) next[w * 3 + a] = pos[w * 3 + a] * 0.5 + (pos[two[0] * 3 + a] + pos[two[1] * 3 + a]) * 0.25;
    }
    [pos, next] = [next, pos];
  }
  for (const ring of rings(along)) widen(ring, was, pos, along, passes);
  // Nor in under where it was: never below the surface's plane at its old place.
  if (N) for (let i = 0; i < P.count; i++) {
    const w = of[i];
    if (!along.has(w)) continue;
    let d = 0;
    for (let a = 0; a < 3; a++) d += (pos[w * 3 + a] - was[w * 3 + a]) * N.getComponent(i, a);
    if (d < 0) for (let a = 0; a < 3; a++) pos[w * 3 + a] -= d * N.getComponent(i, a);
  }
  for (let i = 0; i < P.count; i++) if (along.has(of[i])) P.setXYZ(i, pos[of[i] * 3], pos[of[i] * 3 + 1], pos[of[i] * 3 + 2]);
  P.needsUpdate = true;
  geo.boundingBox = geo.boundingSphere = null;
}

/** The closed rings among the open edges, each in order round it (rings where an edge vertex has other than two neighbours are left out). */
function rings(along: Map<number, number[]>): number[][] {
  const out: number[][] = [], seen = new Set<number>();
  for (const start of along.keys()) {
    if (seen.has(start)) continue;
    const ring = [start];
    let ok = along.get(start)!.length === 2, prev = -1, at = start;
    seen.add(start);
    for (;;) {
      const two = along.get(at)!;
      if (two.length !== 2) ok = false;
      const go = two.find((w) => w !== prev && !seen.has(w));
      if (go === undefined) break;
      seen.add(go);
      ring.push(go);
      [prev, at] = [at, go];
    }
    if (ok && ring.length >= 3 && along.get(at)!.includes(start)) out.push(ring);
  }
  return out;
}

/** A smoothed ring put back out from its middle (about its own axis) to each vertex's old distance or the smoothed old distances, whichever is more. */
function widen(ring: number[], was: Float32Array, pos: Float32Array, along: Map<number, number[]>, passes: number): void {
  const v = (a: Float32Array, i: number) => new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
  const mid = new THREE.Vector3(), axis = new THREE.Vector3();
  for (const i of ring) mid.add(v(was, i));
  mid.divideScalar(ring.length);
  // Newell's normal of the old ring: its axis.
  ring.forEach((i, k) => {
    const a = v(was, i).sub(mid), b = v(was, ring[(k + 1) % ring.length]).sub(mid);
    axis.add(a.cross(b));
  });
  if (axis.lengthSq() < 1e-20) return;
  axis.normalize();
  const flat = (p: THREE.Vector3) => p.sub(mid).addScaledVector(axis, -p.dot(axis));
  const old = new Map(ring.map((i) => [i, flat(v(was, i)).length()]));
  // The old distances smoothed along the ring as the places were.
  let r = new Map(old);
  for (let pass = 0; pass < passes; pass++) {
    const n = new Map<number, number>();
    for (const i of ring) {
      const [a, b] = along.get(i)!;
      n.set(i, r.get(i)! * 0.5 + (r.get(a)! + r.get(b)!) * 0.25);
    }
    r = n;
  }
  for (const i of ring) {
    const p = v(pos, i), out = flat(p.clone()), d = out.length();
    if (d < 1e-12) continue;
    p.addScaledVector(out, Math.max(old.get(i)!, r.get(i)!) / d - 1);
    pos.set([p.x, p.y, p.z], i * 3);
  }
}
/** How many times the open edges are smoothed. */
const HEM_PASSES = 12;

/** Moves the body's cloth part inside along its normals by 0.012 m, so it never shows through; the normals are kept. */
export function underClothes(geo: THREE.BufferGeometry, boneNames: readonly string[], metres: number): void {
  const skin = boneShare(geo, boneNames, SKIN_BONES);
  // Welded normals on a copy, to move by: seams stay closed and the body keeps its own shading.
  const copy = new THREE.BufferGeometry().setAttribute('position', geo.attributes.position.clone()).setIndex(geo.index);
  weldNormals(copy);
  push(geo, copy.attributes.normal, (i) => -0.012 * metres * (1 - THREE.MathUtils.smoothstep(skin[i], 0.3, 0.7)));
}
