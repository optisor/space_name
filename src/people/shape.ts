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
  const cloth: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]];
    if (tri.every((i) => skin[i] < 0.5)) cloth.push(...tri);
  }
  out.setIndex(cloth);
  hem(out);
  return out;
}

/**
 * The open edges (neck, wrists) drawn smooth: cut along whole triangles they go in steps, so each edge vertex is moved
 * towards its two neighbours along the edge, a few times over.
 */
export function hem(geo: THREE.BufferGeometry, passes = HEM_PASSES): void {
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
  let next = pos.slice();
  for (let pass = 0; pass < passes; pass++) {
    next.set(pos);
    for (const [w, two] of along) {
      if (two.length !== 2) continue;
      for (let a = 0; a < 3; a++) next[w * 3 + a] = pos[w * 3 + a] * 0.5 + (pos[two[0] * 3 + a] + pos[two[1] * 3 + a]) * 0.25;
    }
    [pos, next] = [next, pos];
  }
  for (let i = 0; i < P.count; i++) if (along.has(of[i])) P.setXYZ(i, pos[of[i] * 3], pos[of[i] * 3 + 1], pos[of[i] * 3 + 2]);
  P.needsUpdate = true;
  geo.boundingBox = geo.boundingSphere = null;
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
