import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HullId } from '../data/ships';
import { Kit, paintsOf, plates, std, TAU, V, type P3, type Look, type Paints } from './kit';

/** What of her is told apart: what turns, what comes and goes with her cargo, and the shuttles on her deck. */
interface Parts { k: Kit; P: Paints; spin: Kit; boxes: Kit[]; bays: Kit[]; /** The middle of what turns, along her. */ at: { spin: number } }
interface HerLook {
  look: Look;
  /** Her engines: x, y, how far back their mouths are, and how wide. */
  bells: readonly (readonly [number, number, number, number])[];
  build(m: Parts): void;
}

const red = () => std(0x7a2a1c, 0.2, 0.6, { emissive: 0x2a0800 });
const crate = (cols: number, rows: number, colours: readonly string[], dirt: number) => colours.map((c) => std(0xffffff, 0.12, 0.62, { map: plates(cols, rows, c, dirt) }));
/** What is drawn with up as ahead, laid along −z. */
const AHEAD: P3 = [-Math.PI / 2, 0, 0];
const BACK: P3 = [-Math.PI / 2, 0, 0];
const box = (l: Kit[]): Kit => {
  const k = new Kit();
  l.push(k);
  return k;
};

/** In metres, her nose −z. */
export const MOTHERSHIPS: Record<HullId, HerLook> = {
  /** The one you began with: her dock, turning cabins, ten boxes, eight tanks and the wings that shed the reactor's heat. */
  standard: {
    look: 'expedition', bells: [[0, 0, 61, 4.4]],
    build({ k, P, spin, boxes, at }) {
      const wing = red(), paint = crate(10, 3, ['#b8642c', '#3f6f8f', '#8a8f3c', '#a3a8ae'], 0.25);
      k.at([0, 0, 0], AHEAD, () => {
        k.cyl(1.5, 1.9, 2, P.steel, [0, 63, 0]);
        k.ring(1.6, 0.22, P.accent, [0, 64, 0]);
        k.turn([[2, 62], [3.4, 60.5], [4.4, 57], [4.6, 53], [4.6, 49], [3, 46.5], [2.4, 44]], P.hull);
        k.turn([[4.02, 58.7], [4.62, 56.9], [4.66, 55.6], [4.62, 55.5]], P.glass);
        k.ring(4.65, 0.12, P.accent, [0, 52, 0]);
        k.round(8, () => k.box(0.5, 2.4, 0.4, P.second, [0, 50, 4.55]));
        k.round(12, () => k.box(0.16, 1.9, 0.2, P.steel, [0, 57.6, 4.42], [-0.3, 0, 0], 0.03));
        k.cyl(3, 3, 5, P.foil, [0, 42.5, 0]);
        // The spine: four long beams and what holds them together.
        for (let i = 0; i < 4; i++) {
          const a = ((i + 0.5) * TAU) / 4, b = a + TAU / 4, x = Math.cos(a) * 2.5, z = Math.sin(a) * 2.5, x1 = Math.cos(b) * 2.5, z1 = Math.sin(b) * 2.5;
          k.rod(V(x, 40, z), V(x, -34, z), 0.24, P.steel);
          for (let j = 0; j < 18; j++) {
            const y = 40 - j * 4.1;
            k.rod(V(x, y, z), V(x1, y, z1), 0.12, P.steel, 5);
            k.rod(V(x, y, z), V(x1, y - 4.1, z1), 0.1, P.dark, 5);
          }
        }
        for (const y of [-7, -18]) k.round(4, () => {
          k.ball(5, P.hull, [0, y, 7.4]);
          k.ring(5.04, 0.2, P.foil, [0, y, 7.4]);
          k.ring(5.04, 0.12, P.steel, [0, y, 7.4], [0, 0, 0]);
        });
        k.both(() => {
          for (let j = 0; j < 4; j++) {
            k.box(15, 5.2, 0.16, wing, [11, -28 - j * 5.7, 0], null, 0.05);
            for (let q = 0; q < 5; q++) k.box(0.18, 5.2, 0.3, P.dark, [5 + q * 3.2, -28 - j * 5.7, 0], null, 0.05);
          }
          k.box(15.4, 0.5, 0.5, P.steel, [11, -25.1, 0], null, 0.1);
        });
        k.cyl(3.2, 5.4, 1.8, P.second, [0, -31, 0]);
        k.cyl(2.8, 2.8, 14, P.foil, [0, -41, 0]);
        for (const y of [-38, -44]) k.ring(2.9, 0.3, P.steel, [0, y, 0]);
        k.bell(4.4, 10, P, [0, -51, 0]);
        k.round(4, () => k.rod(V(0, -34, 2.6), V(0, -52, 1.9), 0.22, P.steel));
        k.dish(3, P, [0, 34, 7], [1.3, 0, 0]);
      });
      // Two rings of five boxes, filled so that she stays in balance.
      for (let i = 0; i < 5; i++) for (const y of [26, 12]) {
        const b = box(boxes);
        b.at([0, 0, 0], AHEAD, () => b.at([0, 0, 0], [0, 0.3 + (i / 5) * TAU, 0], () => {
          b.box(6, 12, 6, paint[(i + (y > 20 ? 0 : 1)) % 4], [0, y, 6.7], null, 0.25);
          for (const e of [-1, 1]) b.box(6.4, 0.6, 6.4, P.dark, [0, y + e * 5.2, 6.7], null, 0.1);
        }));
      }
      at.spin = -42.5;
      const s = spin;
      s.ring(24, 1.9, P.hull, [0, 0, 0], [0, 0, 0], 72);
      for (let i = 0; i < 4; i++) s.at([0, 0, 0], [0, 0, (i * TAU) / 4], () => {
        s.cyl(0.9, 0.9, 20, P.steel, [0, 13, 0]);
        s.box(9, 3.8, 5.6, P.hull, [0, 24.4, 0], null, 1.1);
        for (let q = -1; q < 2; q++) s.box(1.6, 0.9, 5.8, P.lamp, [q * 2.6, 25, 0], null, 0.2);
      });
      for (let i = 0; i < 36; i++) s.at([0, 0, 0], [0, 0, (i * TAU) / 36], () => s.box(1.1, 0.5, 4.2, P.lamp, [0, 24, 0], null, 0.1));
    },
  },

  /** A worked beast: a square head, containers and tanks in a frame, four engines behind and four that push back. */
  ox: {
    look: 'machine', bells: [[4, 4, 61, 3.3], [-4, 4, 61, 3.3], [-4, -4, 61, 3.3], [4, -4, 61, 3.3]],
    build({ k, P, boxes }) {
      k.box(13, 11, 26, P.hull, [0, 0, -46], null, 2.6);
      k.box(9, 6, 8, P.second, [0, 0, -60], null, 1.5);
      k.cyl(1.9, 1.9, 3, P.steel, [0, 0, -64], [Math.PI / 2, 0, 0]);
      k.box(10, 1.7, 5, P.glass, [0, 4.2, -56.5], [0.25, 0, 0], 0.4);
      k.box(7, 4, 11, P.second, [0, 7.4, -42], null, 0.9);
      k.box(6.4, 1.3, 1, P.glass, [0, 8, -47.4], null, 0.2);
      // The four that brake her, beside her head.
      for (const x of [-1, 1]) for (const y of [-1, 1]) k.bell(1.9, 4, P, [x * 8.4, y * 3, -51.5], [Math.PI / 2, 0, 0]);
      k.box(5, 5, 78, P.second, [0, 0, 0], null, 0.6);
      for (const x of [-1, 1]) for (const y of [-1, 1]) k.box(0.8, 0.8, 80, P.steel, [x * 6.4, y * 6.4, -2], null, 0.1);
      for (let j = 0; j < 5; j++) {
        const z = -26 + j * 13;
        for (const y of [6.4, -6.4]) k.box(15, 1.3, 1.3, P.dark, [0, y, z - 6.4]);
        for (const x of [-1, 1]) {
          if (j < 3) {
            const b = box(boxes);
            b.box(6, 10, 11.4, j % 2 ? P.hull : P.second, [x * 7, 0, z], null, 0.5);
            b.box(0.4, 7, 8, P.hazard, [x * 10, 0, z], null, 0.1);
          } else for (const y of [-1, 1]) {
            k.cyl(3, 3, 11, P.foil, [x * 6, y * 3.6, z], [Math.PI / 2, 0, 0]);
            k.ring(3.05, 0.25, P.accent, [x * 6, y * 3.6, z], [0, 0, 0]);
          }
        }
      }
      const wing = red();
      for (const x of [-1, 1]) {
        for (let q = 0; q < 3; q++) k.box(13, 0.35, 7, wing, [x * 16, 0, 26 + q * 7.6], null, 0.1);
        k.box(8, 7, 14, P.second, [x * 11, 0, -38], null, 1.4);
        k.box(0.4, 4, 9, P.hazard, [x * 15.1, 0, -38], null, 0.1);
        for (let q = -2; q < 3; q++) k.box(0.5, 0.8, 1.3, P.lamp, [x * 15.1, 2.8, -38 + q * 2.3], null, 0.1);
      }
      k.box(15, 14, 16, P.hull, [0, 0, 45], null, 2);
      for (const x of [-1, 1]) for (const y of [-1, 1]) k.bell(3.3, 7, P, [x * 4, y * 4, 54], BACK);
      k.dish(3, P, [-4, 11.5, -38], [-0.5, 0, 0.4]);
      k.rod(V(3, 9, -38), V(3, 19, -36), 0.15, P.steel);
    },
  },

  /** A pearl arrow with swept wings, an engine on each and a big one behind. */
  clipper: {
    look: 'pearl', bells: [[0, 0, 44, 4], [27, 0, 48, 2], [-27, 0, 48, 2]],
    build({ k, P, spin, at }) {
      k.at([0, 0, 0], AHEAD, () => {
        k.at([0, 0, 0], null, () => {
          k.turn([[0.01, 64], [2.2, 62], [6, 50], [8.5, 34], [9.5, 10], [8, -20], [6, -38], [4.8, -44]], P.hull, undefined, null, 64);
          k.turn([[6.2, 49.6], [7.2, 44.5], [7.25, 44]], P.glass, undefined, null, 64);
          k.turn([[8.62, 34], [9.6, 10], [9.45, 2]], P.second, undefined, null, 64);
        }, [1.25, 1, 0.62]);
        k.both(() => {
          k.slab([[8, 18], [30, -22], [33, -46], [26, -42], [9, -30]], 1.2, P.hull, [0, 0, 0], null, 0.35);
          k.slab([[12, 9], [29.5, -23], [31.5, -40], [30.5, -38], [28, -23], [12, 5]], 1.9, P.lamp, [0, 0, 0], null, 0.02);
          k.at([27, -34, 0], null, () => {
            k.turn([[2.2, -14], [3.2, -8], [3.4, 2], [2.2, 10], [0.01, 14]], P.second);
            k.ring(3.42, 0.15, P.lamp, [0, 0, 0]);
            k.ring(2.3, 0.25, P.engine, [0, -14, 0]);
            k.disc(2, P.engine, [0, -13, 0], [Math.PI / 2, 0, 0]);
          });
          k.ring(1, 0.1, P.lamp, [7, 40, 0]);
        });
        k.slab([[4, -16], [15, -40], [15, -48], [4, -40]], 0.9, P.hull, [0, 0, 0], [0, -Math.PI / 2, 0], 0.2);
        k.ring(4.6, 0.4, P.engine, [0, -44, 0]);
        k.disc(4.2, P.engine, [0, -43, 0], [Math.PI / 2, 0, 0]);
        for (let j = 0; j < 9; j++) k.box(2.8, 0.4, 0.3, P.lamp, [0, 32 - j * 5, 6 - Math.abs(j - 5) * 0.08], null, 0.1);
        k.cyl(1.6, 1.6, 1.6, P.steel, [0, 63.6, 0]);
        k.ring(1.6, 0.2, P.lamp, [0, 64.2, 0]);
      });
      at.spin = -14;
      spin.ring(17, 1.1, P.hull, [0, 0, 0], [0, 0, 0], 72);
      spin.ring(17, 0.25, P.lamp, [0, 0, -1.1], [0, 0, 0], 72);
      for (let i = 0; i < 3; i++) spin.at([0, 0, 0], [0, 0, (i * TAU) / 3 + Math.PI / 2], () => spin.box(1.4, 12, 2.4, P.second, [0, 11.5, 0], null, 0.4));
    },
  },

  /** A long train of containers behind a hammerhead bridge, four engines. */
  freighter: {
    look: 'expedition', bells: [[20, 0, 68, 4], [-20, 0, 68, 4], [0, 3.6, 65, 3.6], [0, -3.6, 65, 3.6]],
    build({ k, P, boxes }) {
      const yellow = std(0xffffff, 0.2, 0.62, { map: plates(6, 5, '#d39a2c', 0.4) }), paint = crate(12, 2, ['#a8452e', '#2f6f8a', '#8a8f3c', '#c9cdd2', '#c98a2a'], 0.3);
      k.box(34, 6.5, 11, P.hull, [0, 0, -66], null, 1.8);
      k.box(35, 1.6, 6, yellow, [0, -0.2, -66], null, 0.4);
      k.box(26, 1.8, 1.4, P.glass, [0, 1.6, -71.2], [0.2, 0, 0], 0.35);
      for (let i = -6; i < 7; i++) k.box(0.3, 2, 1.6, P.steel, [i * 2, 1.6, -71.2], [0.2, 0, 0], 0.05);
      k.cyl(1.8, 2.2, 5, P.steel, [0, 0, -73], [Math.PI / 2, 0, 0]);
      k.ring(1.9, 0.25, P.accent, [0, 0, -75.6], [0, 0, 0]);
      k.box(9, 5, 12, P.hull, [0, 5, -60], null, 1.2);
      k.box(6, 1.2, 0.8, P.glass, [0, 6, -66], null, 0.2);
      k.dish(2.6, P, [6, 7.5, -62], [-0.4, 0, -0.5]);
      k.box(5, 5, 100, P.second, [0, 0, -8], null, 0.5);
      for (let j = 0; j < 6; j++) for (const y of [-1, 1]) for (const x of [-1, 1]) {
        if (j === 5 && y > 0) continue;
        const z = -49 + j * 14, b = box(boxes);
        b.box(8.2, 7.2, 12.6, paint[(j * 3 + (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)) % 5], [x * 7.2, y * 4.2, z], null, 0.25);
        for (const e of [-1, 1]) b.box(8.5, 7.5, 0.6, P.dark, [x * 7.2, y * 4.2, z + e * 5.4], null, 0.1);
      }
      for (let j = 0; j < 7; j++) for (const y of [8.3, -8.3]) k.box(24, 0.7, 0.9, yellow, [0, y, -56 + j * 14], null, 0.1);
      for (const x of [-1, 1]) {
        k.ball(5.4, P.hull, [x * 6.4, 3, 40]);
        k.ring(5.5, 0.25, P.foil, [x * 6.4, 3, 40], [0, 0, 0]);
        k.at([x * 20, 0, 48], null, () => {
          k.cyl(4.4, 4.4, 22, P.hull, [0, 0, 0], [Math.PI / 2, 0, 0]);
          k.ball(4.4, P.second, [0, 0, -11], [1, 1, 0.8]);
          k.ring(4.5, 0.4, yellow, [0, 0, -4], [0, 0, 0]);
          k.bell(4, 8, P, [0, 0, 12], BACK);
        });
        k.box(16, 3, 9, P.second, [x * 11, 0, 48], null, 0.6);
      }
      k.box(12, 12, 16, P.hull, [0, 0, 50], null, 1.6);
      for (const y of [-1, 1]) k.bell(3.6, 7, P, [0, y * 3.6, 58], BACK);
    },
  },

  /** A wide deck with a place for each of five shuttles, a command tower and two engine halls. */
  carrier: {
    look: 'expedition', bells: [[13, -2, 78, 3.7], [21, -2, 78, 3.7], [-13, -2, 78, 3.7], [-21, -2, 78, 3.7]],
    build({ k, P, bays }) {
      const blue = std(0x2f6fb8, 0.15, 0.42), flat: P3 = [Math.PI / 2, 0, 0], wing = red();
      k.slab([[-9, -78], [9, -78], [24, -44], [30, 30], [22, 52], [-22, 52], [-30, 30], [-24, -44]], 8, P.hull, [0, 0, 0], flat, 1.2);
      k.slab([[-7, -80], [7, -80], [20, -44], [25, 40], [-25, 40], [-20, -44]], 3, P.second, [0, -7, 0], flat, 0.8);
      k.slab([[-3, -70], [3, -70], [8, -40], [8, 44], [-8, 44], [-8, -40]], 0.5, P.second, [0, 5.6, 0], flat, 0.1);
      for (let j = 0; j < 12; j++) k.box(0.7, 0.2, 3, P.lamp, [0, 6.05, -62 + j * 8.5], null, 0.05);
      for (const s of [-1, 1]) k.slab([[s * 25, -40], [s * 20.5, -40], [s * 26.5, 28], [s * 31, 28]], 0.4, blue, [0, 5.2, 0], flat, 0.05);
      for (const [x, z] of [[-15, -24], [15, -24], [-16.5, 0], [16.5, 0], [-17, 24]]) {
        k.box(13.5, 1, 17, P.dark, [x, 5.6, z], null, 0.3);
        k.ring(4.4, 0.22, P.lamp, [x, 6.25, z]);
        for (const e of [-1, 1]) k.box(13, 0.4, 0.8, P.hazard, [x, 6.2, z + e * 7.8], null, 0.05);
        const b = box(bays);
        b.at([x, 6.1, z], null, () => {
          b.cyl(1.55, 1.55, 1, P.foil, [0, 1.65, 0], null, 8);
          b.cyl(0.9, 1.35, 1.6, P.hull, [0, 2.9, 0], null, 8);
          b.cyl(0.3, 0.9, 0.5, P.accent, [0, 3.9, 0], null, 8);
          b.round(4, () => b.rod(V(0, 1.9, 1.4), V(0, 0.1, 2.4), 0.09, P.steel), Math.PI / 4);
        }, 1.55);
      }
      k.box(12, 9, 18, P.hull, [16, 9.5, 27], null, 1.6);
      k.box(10, 6, 12, P.hull, [16, 16, 27], null, 1.4);
      k.box(10.6, 2, 9, P.glass, [16, 17, 24], null, 0.5);
      k.box(8, 1.2, 8, P.second, [16, 19.6, 27], null, 0.4);
      k.dish(3.4, P, [13, 22.5, 30], [-0.6, 0, 0.3]);
      k.rod(V(19, 20, 28), V(19, 32, 28), 0.2, P.steel);
      for (let q = -3; q < 4; q++) k.box(0.3, 0.8, 1.4, P.lamp, [22.05, 10, 27 + q * 2.2], null, 0.05);
      k.box(12, 1.4, 1.2, P.glass, [0, 1.2, -79.2], null, 0.3);
      k.cyl(1.8, 2.2, 5, P.steel, [0, 0, -80], flat);
      k.ring(1.9, 0.25, P.accent, [0, 0, -82.6], [0, 0, 0]);
      for (const x of [-1, 1]) {
        k.box(17, 13, 26, P.hull, [x * 17, -2, 58], null, 2.4);
        k.box(17.4, 2.2, 10, P.second, [x * 17, -2, 56], null, 0.4);
        for (const q of [-1, 1]) k.bell(3.7, 7, P, [x * 17 + q * 4, -2, 71], BACK);
        for (let j = 0; j < 3; j++) k.box(12, 0.3, 6, wing, [x * 32, -2, 48 + j * 6.8], null, 0.1);
      }
    },
  },
};

export interface HerModel {
  body: THREE.Group;
  /** What turns round her for weight. */
  spin: THREE.Group;
  /** Her cargo boxes, in the order they are filled. */
  boxes: THREE.Group[];
  /** The shuttles on her deck. */
  bays: THREE.Group[];
  /** What burns behind her engines, long along z: its size along z is its length. */
  flame: THREE.Mesh;
}
export function buildHer(hull: HullId): HerModel {
  const L = MOTHERSHIPS[hull], body = new THREE.Group(), spin = new THREE.Group(), m: Parts = { k: new Kit(), P: paintsOf(L.look), spin: new Kit(), boxes: [], bays: [], at: { spin: 0 } };
  L.build(m);
  m.k.into(body);
  m.spin.into(spin);
  spin.position.z = m.at.spin;
  body.add(spin);
  const groups = (l: Kit[]) => l.map((k) => {
    const g = new THREE.Group();
    k.into(g);
    body.add(g);
    return g;
  });
  const boxes = groups(m.boxes), bays = groups(m.bays), mouth = Math.max(...L.bells.map((b) => b[2])) - 2;
  const cones = L.bells.map(([x, y, z, r]) => new THREE.ConeGeometry(r * 0.82, r * 12.5, 16, 1, true).rotateX(Math.PI / 2).translate(x, y, z - mouth - 1 + r * 6.25));
  const flame = new THREE.Mesh(mergeGeometries(cones), new THREE.MeshBasicMaterial({ color: L.look === 'machine' ? 0xffb36b : 0x8fdcff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.position.z = mouth;
  body.add(flame);
  return { body, spin, boxes, bays, flame };
}
