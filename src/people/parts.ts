/**
 * A low-poly person's parts and colours (low-poly people design, "A person"): which head, top, trousers and shoes they
 * are, what colour each material takes, and the four merged into one skinned geometry. No loading and no WebGL.
 */
import * as THREE from 'three';
import { type Looks } from '../data/people';
import { hash3 } from '../core/random';
import { boneShare } from './bones';

export type Body = Looks['body'];
export type PartKind = 'head' | 'top' | 'legs' | 'feet';
/** One material of a part: its name, the pack's colour of it, and its triangles. */
export interface MaterialStat { material: string; colour: number; triangles: number }
export interface PartPrim extends MaterialStat { geometry: THREE.BufferGeometry }
export interface Part { /** The mesh's name in the file, `m:Business Man:Body`. */ name: string; body: Body; kind: PartKind; prims: readonly PartPrim[] }
export type PartSet = Record<Body, Record<PartKind, Part[]>>;
export interface Range { start: number; count: number }

const KINDS: Record<string, PartKind> = { Head: 'head', Body: 'top', Legs: 'legs', Feet: 'feet' };

/** A part from its mesh's raw name (`userData.name`; `a:` is the astronaut, on the man's skin); null for other names. */
export function partFrom(name: string, prims: readonly PartPrim[]): Part | null {
  const m = /^([mwa]):[^:]+:(Head|Body|Legs|Feet)$/.exec(name);
  return m ? { name, body: m[1] === 'w' ? 'woman' : 'man', kind: KINDS[m[2]], prims } : null;
}

/** The people's parts by body and kind, in the names' order; the astronaut's are nobody's to choose. */
export function partSet(parts: readonly Part[]): PartSet {
  const empty = (): Record<PartKind, Part[]> => ({ head: [], top: [], legs: [], feet: [] });
  const set: PartSet = { man: empty(), woman: empty() };
  for (const p of [...parts].sort((a, b) => (a.name < b.name ? -1 : 1))) if (!p.name.startsWith('a:')) set[p.body][p.kind].push(p);
  return set;
}

const has = (p: Part, material: RegExp): boolean => p.prims.some((q) => material.test(q.material));
const hat = (p: Part): boolean => has(p, /^(Worker_Yellow|Beige)$/);
/** The straw hat's band is red, so under it those other names are not hair. */
const hairy = (p: Part): boolean => has(p, /^Hair(_|$)/) || (!has(p, /^Beige$/) && has(p, /^(DarkBrown|Red|Red_Dark|Pink)$/));

/**
 * The heads that suit these looks: the style's (bald: neither hair nor hat), or every head when none fits; of those, the
 * moustached for a beard, and for a bald man without one the clean-shaven.
 */
function headsFor(heads: Part[], looks: Looks): Part[] {
  const bald = looks.style === 'bald', styled = heads.filter(bald ? (p) => !hairy(p) && !hat(p) : looks.style === 'cap' ? hat : (p) => hairy(p) && !hat(p));
  const fit = styled.length ? styled : heads, moustache = (p: Part) => has(p, /^Moustache$/);
  const bearded = looks.beard ? fit.filter(moustache) : bald ? fit.filter((p) => !moustache(p)) : [];
  return bearded.length ? bearded : fit;
}

/**
 * The men's bald heads, which the pack has none of (its Worker and Farmer are cut off under their hats, and the Worker's
 * `Eyebrows` are his cropped hair too): the Business Man's whole skull, eyes and brows without his hair, `m:Bald:Head`;
 * and for a beard `m:Bald Beard:Head`, the same with the Worker's moustache (made on the same face). Each only where
 * its heads are.
 */
export function baldHeads(parts: readonly Part[]): Part[] {
  const of = (name: string, re: RegExp) => parts.find((p) => p.name === name)?.prims.filter((q) => re.test(q.material)) ?? [];
  const bald = of('m:Business Man:Head', /^(Skin|Eyebrows|Eye)$/), moustache = of('m:Worker:Head', /^Moustache$/);
  if (!bald.some((q) => q.material === 'Skin')) return [];
  const head = (name: string, prims: PartPrim[]): Part => ({ name, body: 'man', kind: 'head', prims });
  return [head('m:Bald:Head', bald), ...(moustache.length ? [head('m:Bald Beard:Head', [...bald, ...moustache])] : [])];
}

/** What sets the parts' draws apart from each other and from other hashes of the same seed. */
const SALT = 0x9a27;

/** The four parts of a person: those named in `looks.parts`, the rest by the seed, each kind by itself. */
export function choose(set: PartSet, looks: Looks, seed: number): Record<PartKind, Part> {
  const of = set[looks.body];
  const pick = (kind: PartKind, i: number, pool: Part[]): Part =>
    of[kind].find((p) => p.name === looks.parts?.[kind]) ?? pool[Math.floor(hash3(seed, i, SALT) * pool.length)];
  return { head: pick('head', 0, headsFor(of.head, looks)), top: pick('top', 1, of.top), legs: pick('legs', 2, of.legs), feet: pick('feet', 3, of.feet) };
}

const SKIN = /^Skin(_Darker)?$/;
/** The hands' bones: the wrists and the fingers; and the fingers alone. */
const HANDS = /^(Wrist|Thumb|Index|Middle|Ring|Pinky)/;
const FINGERS = /^(Thumb|Index|Middle|Ring|Pinky)/;
/** A material is gloves on that many triangles of fingers: the Farmer's 1826, the Sci Fi woman's 840; a hoodie's cuff over the knuckles 16. */
const GLOVED = 100;
/** How a material's triangles on the hands are named once split off: the gloves. */
export const GLOVES = ':Gloves';

/**
 * A top with its gloves apart: of each material but skin that covers the fingers, the triangles that lie on the hands (by
 * their joints' weights, `bones` the skin's joint names) become a primitive of their own, `<material>:Gloves`, which
 * keeps the pack's colour. The Farmer's brown is his shirt and his gloves, the Sci Fi woman's black her suit and hers:
 * only the cloth is dyed. A sleeve's cuff over the wrist or the knuckles stays with its sleeve. The astronaut's suit is
 * coloured by its own materials, its gloves too.
 */
export function gloves(part: Part, bones: readonly string[]): Part {
  if (part.kind !== 'top' || part.name.startsWith('a:')) return part;
  const prims = part.prims.flatMap((q): PartPrim[] => {
    if (SKIN.test(q.material)) return [q];
    const g = q.geometry, share = boneShare(g, bones, HANDS), finger = boneShare(g, bones, FINGERS), I = g.getIndex(), n = I ? I.count : g.attributes.position.count;
    const on: number[] = [], off: number[] = [];
    let fingers = 0;
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (I ? I.getX(t + k) : t + k));
      (share[a] + share[b] + share[c] >= 1.5 ? on : off).push(a, b, c);
      if (finger[a] + finger[b] + finger[c] >= 1.5) fingers++;
    }
    if (fingers < GLOVED) return [q];
    const piece = (index: number[]): THREE.BufferGeometry => {
      const out = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
      return out.setIndex(index);
    };
    const hands: PartPrim = { material: q.material + GLOVES, colour: q.colour, triangles: on.length / 3, geometry: piece(on) };
    return off.length ? [{ ...q, triangles: off.length / 3, geometry: piece(off) }, hands] : [hands];
  });
  return { ...part, prims };
}
const dim = (hex: number, k: number): number => new THREE.Color(hex).multiplyScalar(k).getHex();

/**
 * The colour of each material of a part of this kind. The women's heads name some hair `DarkBrown` or `Red`; dyed
 * punks and all else keep the pack's colour, gloves too (they are not counted for the top's cloth).
 */
export function colours(looks: Looks, kind: PartKind, materials: readonly MaterialStat[]): Map<string, number> {
  const area = new Map<string, number>(), out = new Map<string, number>();
  for (const m of materials) if (!SKIN.test(m.material) && !m.material.endsWith(GLOVES)) area.set(m.material, (area.get(m.material) ?? 0) + m.triangles);
  const main = [...area].sort((a, b) => b[1] - a[1])[0]?.[0];
  const hair = looks.body === 'woman' ? /^(Hair(_.*)?|Moustache|DarkBrown|Red)$/ : /^(Hair(_.*)?|Moustache)$/;
  for (const { material: m, colour } of materials) {
    let c = colour;
    if (m === 'Skin') c = looks.skin;
    else if (m === 'Skin_Darker') c = dim(looks.skin, 0.88);
    else if (m === 'Eyebrows') c = dim(looks.hair, 0.8);
    else if (kind === 'head' && hair.test(m)) c = looks.hair;
    else if (m === main && kind === 'top') c = looks.cloth;
    else if (m === main && kind === 'legs') c = looks.trim;
    out.set(m, c);
  }
  return out;
}

/**
 * The vertices of a geometry's two smallest pieces (a piece: triangles that touch, by place): of Animated Woman 2's
 * one `Brown`, her eyes and not her brows, which are longer. Every vertex when there are no more than two pieces.
 */
function twoSmallest(g: THREE.BufferGeometry): (v: number) => boolean {
  const P = g.getAttribute('position'), I = g.getIndex(), n = I ? I.count : P.count, at = new Map<string, number>(), of: number[] = [], up: number[] = [];
  const root = (a: number): number => (up[a] === a ? a : (up[a] = root(up[a])));
  for (let v = 0; v < P.count; v++) {
    const k = `${P.getX(v).toFixed(5)},${P.getY(v).toFixed(5)},${P.getZ(v).toFixed(5)}`;
    let i = at.get(k);
    if (i === undefined) at.set(k, (i = up.push(up.length) - 1));
    of.push(i);
  }
  for (let t = 0; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => of[I ? I.getX(t + k) : t + k]);
    up[root(a)] = root(b);
    up[root(b)] = root(c);
  }
  const boxes = new Map<number, THREE.Box3>(), p = new THREE.Vector3();
  for (let v = 0; v < P.count; v++) {
    const r = root(of[v]);
    if (!boxes.has(r)) boxes.set(r, new THREE.Box3());
    boxes.get(r)!.expandByPoint(p.fromBufferAttribute(P, v));
  }
  const size = (b: THREE.Box3): number => b.max.distanceTo(b.min);
  const small = new Set([...boxes].sort((a, b) => size(a[1]) - size(b[1])).slice(0, 2).map(([r]) => r));
  return (v) => small.has(root(of[v]));
}

/** Which vertices of a primitive are eyes: the men's `Eye`; of the women's heads, the eyes among their `Brown`. */
function eyesOf(p: Part, q: PartPrim): (v: number) => boolean {
  if (q.material === 'Eye') return () => true;
  return p.body === 'woman' && p.kind === 'head' && q.material === 'Brown' ? twoSmallest(q.geometry) : () => false;
}

/**
 * The parts, of one body, as one geometry for one draw: joints and weights as they were, a colour per vertex from
 * `maps[i]` for `parts[i]`, `part` 1 on the eyes (for the blink), and where each material's vertices are.
 * No normals: people are drawn flat shaded.
 */
export function merge(parts: readonly Part[], maps: readonly ReadonlyMap<string, number>[]): { geometry: THREE.BufferGeometry; ranges: Record<string, Range[]> } {
  const position: number[] = [], skinIndex: number[] = [], skinWeight: number[] = [], color: number[] = [], eye: number[] = [], index: number[] = [];
  const ranges: Record<string, Range[]> = {}, c = new THREE.Color();
  parts.forEach((p, i) => {
    for (const prim of p.prims) {
      const { material, colour, geometry } = prim, isEye = eyesOf(p, prim);
      const P = geometry.getAttribute('position'), J = geometry.getAttribute('skinIndex'), W = geometry.getAttribute('skinWeight'), I = geometry.getIndex();
      c.setHex(maps[i].get(material) ?? colour);
      const start = eye.length;
      // Primitives may share one vertex buffer: only what this one's triangles use is taken.
      const moved = new Map<number, number>();
      for (let k = 0, n = I ? I.count : P.count; k < n; k++) {
        const v = I ? I.getX(k) : k;
        let to = moved.get(v);
        if (to === undefined) {
          moved.set(v, (to = eye.length));
          position.push(P.getX(v), P.getY(v), P.getZ(v));
          skinIndex.push(J.getX(v), J.getY(v), J.getZ(v), J.getW(v));
          skinWeight.push(W.getX(v), W.getY(v), W.getZ(v), W.getW(v));
          color.push(c.r, c.g, c.b);
          eye.push(isEye(v) ? 1 : 0);
        }
        index.push(to);
      }
      (ranges[material] ??= []).push({ start, count: eye.length - start });
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(eye, 1));
  g.setIndex(index);
  g.addGroup(0, index.length, 0);
  g.computeBoundingSphere();
  return { geometry: g, ranges };
}
