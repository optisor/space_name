import * as THREE from 'three';
import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';

/**
 * The 3D model of every item (equipment design, 2 and 6), as approved in the equipment mockup. Front is −z and the
 * origin is where the item attaches. Shapes and colours live here, as the lander's and the mule's do in their models.
 * Every material comes from one ModelMaterials: flat-shaded MeshStandardMaterial only, so any item drawn later uses a
 * shader program already compiled.
 */
export const COLOURS = { dark: 0x23272c, metal: 0x7d848c, skin: 0xc8946e, hair: 0x3a2a1e, flame: 0xffa040 } as const;

/** Shared materials by colour and finish, made once and freed together. */
export class ModelMaterials {
  private readonly cache = new Map<string, THREE.MeshStandardMaterial>();

  get(color: number, o: { metal?: number; rough?: number; glow?: boolean } = {}): THREE.MeshStandardMaterial {
    const metal = o.metal ?? 0.05, rough = o.rough ?? 0.7, glow = !!o.glow;
    const key = `${color}:${metal}:${rough}:${glow ? 1 : 0}`;
    let mat = this.cache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, flatShading: true });
      if (glow) {
        mat.emissive.setHex(color);
        mat.emissiveIntensity = 1.6;
      }
      this.cache.set(key, mat);
    }
    return mat;
  }

  size(): number {
    return this.cache.size;
  }

  dispose(): void {
    for (const m of this.cache.values()) m.dispose();
    this.cache.clear();
  }
}

/** A suit's look: colours, girth (r) and its marks (spec 6). Index 0 is the dark undersuit with no suit worn. */
export interface SuitLook { suit: number; trim: number; trimMetal: number; joint: number; r: number; bands: boolean; armour: boolean; segments: boolean }
export const SUIT_LOOKS: Readonly<Record<0 | 1 | 2 | 3, SuitLook>> = {
  0: { suit: 0x3b4048, trim: 0x2a2e33, trimMetal: 0.05, joint: 0x2a2e33, r: 0.85, bands: false, armour: false, segments: false },
  1: { suit: 0xc9ccd0, trim: 0xe0702a, trimMetal: 0.05, joint: 0x4a5058, r: 0.9, bands: true, armour: false, segments: false },
  2: { suit: 0xc98a32, trim: 0x4b4f55, trimMetal: 0.5, joint: 0x3a3d42, r: 1.1, bands: false, armour: true, segments: false },
  3: { suit: 0xe9e6dd, trim: 0x9aa0a6, trimMetal: 0.4, joint: 0xcfcac0, r: 1.25, bands: false, armour: false, segments: true },
};

/** A mesh of a shared material, placed in its parent. */
export function part(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Frees the geometry under an object; its materials are shared and stay, and so does a real body's (the people kit's). */
export function disposeGeometry(o: THREE.Object3D): void {
  o.traverse((c) => {
    if (c instanceof THREE.Mesh && !(c instanceof THREE.SkinnedMesh)) c.geometry.dispose();
  });
}

/** The grey of an ore lump's rock (hold design, 1). */
export const ORE_ROCK = 0x57524c;
/** Where an ore lump's flecks sit, just inside its rock. */
const FLECKS = [[0.3, 0.3, 0.25], [-0.2, 0.38, 0.22], [0.38, -0.05, 0.3], [0.05, 0.1, 0.48], [-0.35, 0.05, 0.33]] as const;

/** An ore lump as pictured on the store tabs (hold design, 1): a grey rock with flecks of its commodity's colour. */
export function buildOreLump(color: number, mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  part(new THREE.IcosahedronGeometry(0.5, 0), mats.get(ORE_ROCK, { rough: 0.9 }), g);
  const fleck = new THREE.IcosahedronGeometry(0.12, 0), m = mats.get(color, { metal: 0.3, rough: 0.5 });
  for (const [x, y, z] of FLECKS) part(fleck, m, g, x, y, z);
  return g;
}

const metal = (m: ModelMaterials) => m.get(COLOURS.metal, { metal: 0.6, rough: 0.4 });
const dark = (m: ModelMaterials) => m.get(COLOURS.dark);

function buildHelmet(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const r = [0, 0.15, 0.17, 0.19][t];
  const shell = t === 1 ? m.get(0xd5d8dc) : t === 2 ? m.get(0x5a5f66, { metal: 0.3 }) : m.get(0xeeebe4);
  const visor = t === 1 ? m.get(0x1a2430, { metal: 0.6, rough: 0.1 }) : t === 2 ? m.get(0x22303a, { metal: 0.7, rough: 0.15 })
    : m.get(0xc9962e, { metal: 0.9, rough: 0.2 });
  const segs = [0, 16, 7, 16][t];
  part(new THREE.SphereGeometry(r, segs, Math.max(5, segs - 4)), shell, g, 0, 0.02, 0.01);
  part(new THREE.SphereGeometry(r + 0.006, segs, 8, Math.PI * 1.2, Math.PI * 0.6, Math.PI * 0.25, Math.PI * 0.4), visor, g, 0, 0.02, 0.01);
  part(new THREE.TorusGeometry(r * 0.72, 0.02, 6, 16), dark(m), g, 0, -r * 0.62, 0.01).rotation.x = Math.PI / 2;
  {
    // One small lamp on the plain one, two on the better ones.
    for (const x of t === 1 ? [0] : [-0.08, 0.08]) {
      part(new THREE.CylinderGeometry(0.026, 0.026, 0.045, 8), m.get(0xfff2c0, { glow: true }), g, x, r * 0.9, -0.07).rotation.x = Math.PI / 2.3;
    }
  }
  if (t === 3) {
    part(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), metal(m), g, 0.12, r + 0.08, 0.05);
    part(new THREE.BoxGeometry(0.05, 0.08, 0.1), m.get(0x9aa0a6), g, r + 0.01, 0.02, 0);
    part(new THREE.BoxGeometry(0.012, 0.05, 0.07), m.get(0x6fd3ff, { glow: true }), g, r + 0.04, 0.02, 0);
  }
  return g;
}

function buildBreath(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const h = [0, 0.34, 0.4, 0.46][t];
  part(new THREE.BoxGeometry(0.32, h, 0.1), m.get([0, 0xb9bdc2, 0x8c6a3a, 0xdedad2][t]), g, 0, 0, 0.05);
  const xs = t === 1 ? [0] : t === 2 ? [-0.075, 0.075] : [-0.1, 0, 0.1];
  for (const x of xs) {
    part(new THREE.CylinderGeometry(0.048, 0.048, h - 0.04, 10), metal(m), g, x, 0, 0.15);
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), m.get(0x3a7bd5), g, x, h / 2 - 0.005, 0.15);
  }
  part(new THREE.BoxGeometry(0.08, 0.05, 0.02), m.get(t === 3 ? 0x6fd3ff : 0x5fd08a, { glow: true }), g, 0.09, h / 2 - 0.07, 0);
  return g;
}

/** The jetpack; `k` is the suit's girth, so the tanks clear the shoulders. Its flames are hidden until it fires. */
export function buildJet(t: number, m: ModelMaterials, k = 1): THREE.Group {
  const g = new THREE.Group();
  const s = [0, 0.8, 1.0, 1.2][t];
  const x0 = 0.25 * k + 0.03 * s;
  part(new THREE.BoxGeometry(0.42 * k, 0.05, 0.05), dark(m), g, 0, 0.12 * s, 0.03);
  for (const side of [-1, 1]) {
    part(new THREE.BoxGeometry(0.1 * s, 0.32 * s, 0.12 * s), m.get([0, 0xe0702a, 0x6f8aa3, 0xd9dde2][t], { metal: 0.4 }), g, side * x0, 0, 0.03);
    for (const z of t === 3 ? [-0.025, 0.025] : [0]) {
      part(new THREE.CylinderGeometry(0.03 * s, 0.045 * s, 0.07 * s, 8), dark(m), g, side * x0, -0.19 * s, 0.03 + z * s);
    }
    const flame = part(new THREE.ConeGeometry(0.035 * s, T.figure.flame, 8), m.get(COLOURS.flame, { glow: true }), g,
      side * x0, -0.225 * s - T.figure.flame / 2, 0.03);
    flame.rotation.x = Math.PI; // pointing down
    flame.name = 'flame';
    flame.visible = false;
  }
  return g;
}

function buildBackpack(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const s = [0, 1, 1.3, 1.6][t];
  part(new THREE.BoxGeometry(0.32, 0.22 * s, 0.16 * s), m.get([0, 0x5d6650, 0x6a5a40, 0x4a5a6a][t]), g, 0, 0, 0.08 * s);
  part(new THREE.BoxGeometry(0.34, 0.03, 0.17 * s + 0.02), dark(m), g, 0, 0.06 * s, 0.08 * s);
  for (const x of [-0.1, 0.1]) part(new THREE.BoxGeometry(0.03, 0.22 * s + 0.01, 0.01), dark(m), g, x, 0, 0.16 * s + 0.005);
  return g;
}

/** One boot, its origin at the ankle. */
export function buildBoot(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const bm = m.get([0, 0xd5d8dc, 0x4b4f55, 0xeeebe4][t]);
  part(new THREE.BoxGeometry(0.12, 0.1, 0.26), bm, g, 0, -0.04, -0.05);
  part(new THREE.CylinderGeometry(0.068, 0.072, 0.2, 8), bm, g, 0, 0.08, 0.02);
  part(new THREE.CylinderGeometry(0.074, 0.074, 0.025, 8), dark(m), g, 0, 0.17, 0.02);
  part(new THREE.SphereGeometry(0.062, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), bm, g, 0, 0.01, -0.15).scale.set(0.95, 0.8, 1);
  part(new THREE.BoxGeometry(0.13, 0.03, 0.28), dark(m), g, 0, -0.09, -0.05);
  if (t >= 2) for (let i = 0; i < 4; i++) part(new THREE.BoxGeometry(0.135, 0.02, 0.025), m.get(0x15181b), g, 0, -0.11, -0.16 + i * 0.075);
  if (t === 3) {
    part(new THREE.BoxGeometry(0.1, 0.02, 0.2), m.get(0xb33a2a, { metal: 0.6 }), g, 0, -0.125, -0.05);
    part(new THREE.BoxGeometry(0.15, 0.03, 0.03), m.get(0x6fd3ff, { glow: true }), g, 0, 0.14, 0.02);
  }
  return g;
}

/** The laser; its child 'muzzle' is where the beam starts. */
function buildLaser(t: number, m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  const L = 0.2 + 0.05 * t;
  part(new THREE.BoxGeometry(0.06 + 0.01 * t, 0.085, L), dark(m), g, 0, 0, -L / 2 + 0.05);
  part(new THREE.BoxGeometry(0.035, 0.1, 0.04), dark(m), g, 0, -0.07, 0.02).rotation.x = -0.3;
  part(new THREE.CylinderGeometry(0.02, 0.026, 0.12, 8), metal(m), g, 0, 0.01, -L).rotation.x = Math.PI / 2;
  const c = [0, 0x3fb8ff, 0x5fe07a, 0xb26bff][t];
  part(new THREE.BoxGeometry(0.045, 0.045, 0.08), m.get(c, { glow: true }), g, 0, 0.06, -L / 2 + 0.05);
  part(new THREE.SphereGeometry(0.018, 8, 6), m.get(c, { glow: true }), g, 0, 0.01, -L - 0.065);
  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle';
  muzzle.position.set(0, 0.01, -L - 0.085);
  g.add(muzzle);
  return g;
}

function buildCharge(m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z] of [[0, 0], [0.08, 0.02], [-0.08, 0.02], [0.04, -0.07], [-0.04, -0.07]]) {
    part(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 10), m.get(0xb33a2a), g, x, 0, z);
    part(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6), metal(m), g, x, 0.09, z);
    part(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 10), m.get(0xe2b955), g, x, 0.03, z);
  }
  return g;
}

/** The fuel canister (reactors design): a yellow cylinder 0.12 m round, 0.28 m tall, a dark band and a trefoil disc on its side. */
function buildFuel(m: ModelMaterials): THREE.Group {
  const g = new THREE.Group(), dk = m.get(0x23262b);
  part(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 14), m.get(0xe2c230), g);
  part(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 14), dk, g, 0, 0.1, 0);
  part(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 14), dk, g, 0, -0.1, 0);
  part(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 12), dk, g, 0, 0.0, 0.06).rotation.x = Math.PI / 2;
  return g;
}

function buildPack(m: ModelMaterials): THREE.Group {
  const g = new THREE.Group();
  part(new THREE.BoxGeometry(0.1, 0.16, 0.06), m.get(0x2f353c), g);
  part(new THREE.BoxGeometry(0.06, 0.12, 0.005), m.get(0x5fd08a, { glow: true }), g, 0, -0.005, -0.031);
  part(new THREE.BoxGeometry(0.04, 0.02, 0.03), metal(m), g, 0, 0.09, 0);
  return g;
}

/** An item's model; boots come as a pair. Null for a suit: the figure wearing it is its model. */
export function buildItem(id: ItemId, m: ModelMaterials, k = 1): THREE.Group | null {
  const d = ITEMS[id], t = d.tier;
  switch (d.slot) {
    case 'suit': return null;
    case 'helmet': return buildHelmet(t, m);
    case 'breath': return buildBreath(t, m);
    case 'jet': return buildJet(t, m, k);
    case 'backpack': return buildBackpack(t, m);
    case 'boots': {
      const g = new THREE.Group();
      const a = buildBoot(t, m), b = buildBoot(t, m);
      a.position.x = -0.09;
      b.position.x = 0.09;
      g.add(a, b);
      return g;
    }
    case 'hand': return id === 'pack' ? buildPack(m) : id === 'charge' ? buildCharge(m) : id === 'fuel' ? buildFuel(m) : buildLaser(t, m);
  }
}
