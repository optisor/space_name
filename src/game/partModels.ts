import * as THREE from 'three';
import type { HerPart } from '../data/prices';
import type { PartId } from '../data/ships';
import type { ModelMaterials } from './itemModels';

type Put = (geo: THREE.BufferGeometry, color: number, x?: number, y?: number, z?: number, rx?: number, rz?: number) => void;
const GOLD = 0xc8a040, DARK = 0x474e5a, WHITE = 0xdfe3e8, CYAN = 0x7ff3ff;

function made(m: ModelMaterials, draw: (put: Put) => void): THREE.Group {
  const g = new THREE.Group();
  draw((geo, color, x = 0, y = 0, z = 0, rx = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m.get(color));
    o.position.set(x, y, z);
    o.rotation.set(rx, 0, rz);
    g.add(o);
  });
  return g;
}

/** What makes the mothership better, each as the thing it is; about 1.6 m big. */
export function herPartModel(part: HerPart, m: ModelMaterials): THREE.Group {
  return made(m, (put) => {
    if (part === 'hold') {
      put(new THREE.BoxGeometry(1.7, 1.2, 1.2), 0xb8642c);
      for (const x of [-0.75, 0.75]) put(new THREE.BoxGeometry(0.14, 1.28, 1.28), DARK, x);
    } else if (part === 'tank') {
      put(new THREE.SphereGeometry(0.8, 24, 16), WHITE);
      put(new THREE.TorusGeometry(0.81, 0.05, 6, 32), GOLD, 0, 0, 0, Math.PI / 2);
    } else if (part === 'engine') {
      put(new THREE.CylinderGeometry(0.3, 0.85, 1.1, 20, 1), DARK);
      put(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 16), GOLD, 0, 0.75);
    } else if (part === 'autopilot') {
      // A box that thinks, with the ring it steers by standing on it.
      put(new THREE.BoxGeometry(1.2, 0.9, 0.8), DARK);
      put(new THREE.BoxGeometry(0.9, 0.5, 0.05), 0x5f7d95, 0, 0.05, 0.4);
      put(new THREE.BoxGeometry(0.08, 0.4, 0.08), GOLD, 0, 0.6);
      put(new THREE.TorusGeometry(0.3, 0.05, 8, 28), CYAN, 0, 1.05);
    } else {
      put(new THREE.TorusGeometry(0.7, 0.14, 10, 28), GOLD, 0, 0.8);
      put(new THREE.TorusGeometry(0.5, 0.05, 8, 28), CYAN, 0, 0.8);
      put(new THREE.BoxGeometry(0.2, 0.2, 0.2), DARK);
    }
  });
}

/** The parts of a shuttle there are steps for, as they lie on the workshop's benches (station design); about 1.2 m big. */
export function shipPartModel(part: PartId, m: ModelMaterials): THREE.Group {
  return made(m, (put) => {
    if (part === 'engine') {
      put(new THREE.CylinderGeometry(0.2, 0.52, 0.75, 18, 1, true), DARK, 0, 0.38);
      put(new THREE.CylinderGeometry(0.16, 0.47, 0.7, 18), 0xb8642c, 0, 0.36);
      put(new THREE.CylinderGeometry(0.3, 0.24, 0.3, 14), GOLD, 0, 0.9);
      for (const a of [0, 2.1, 4.2]) put(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8), WHITE, Math.cos(a) * 0.3, 0.75, Math.sin(a) * 0.3, 0.2);
    } else if (part === 'tank') {
      for (const x of [-0.33, 0.33]) {
        put(new THREE.CapsuleGeometry(0.29, 0.6, 6, 16), WHITE, x, 0.62);
        for (const y of [0.4, 0.84]) put(new THREE.TorusGeometry(0.295, 0.025, 6, 20), GOLD, x, y, 0, Math.PI / 2);
      }
    } else if (part === 'legs') {
      put(new THREE.CylinderGeometry(0.07, 0.07, 1.15, 10), WHITE, 0.12, 0.62, 0, 0, 0.4);
      put(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 10), GOLD, -0.06, 0.95, 0, 0, 0.4);
      put(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 8), DARK, -0.1, 0.45, 0, 0, 1.05);
      put(new THREE.CylinderGeometry(0.3, 0.36, 0.09, 16), DARK, 0.35, 0.05);
    } else if (part === 'hold') {
      put(new THREE.BoxGeometry(1, 0.75, 0.75), 0x5f7d95, 0, 0.4);
      for (const x of [-0.42, 0.42]) put(new THREE.BoxGeometry(0.09, 0.81, 0.81), DARK, x, 0.4);
      put(new THREE.BoxGeometry(0.3, 0.12, 0.05), GOLD, 0, 0.5, 0.39);
    } else if (part === 'autopilot') {
      // The mothership's, small: a box that thinks, with a screen and the ring it listens with.
      put(new THREE.BoxGeometry(0.85, 0.6, 0.6), DARK, 0, 0.32);
      put(new THREE.BoxGeometry(0.62, 0.34, 0.04), 0x5f7d95, 0, 0.36, 0.3);
      put(new THREE.BoxGeometry(0.06, 0.25, 0.06), GOLD, 0, 0.72);
      put(new THREE.TorusGeometry(0.2, 0.035, 8, 24), CYAN, 0, 1.03);
    } else {
      // Four small nozzles round a block, and the wheel that turns inside.
      put(new THREE.BoxGeometry(0.36, 0.36, 0.36), WHITE, 0, 0.6);
      for (const [x, y, rx, rz] of [[0.32, 0, 0, Math.PI / 2], [-0.32, 0, 0, -Math.PI / 2], [0, 0.32, Math.PI, 0], [0, -0.32, 0, 0]]) put(new THREE.CylinderGeometry(0.06, 0.15, 0.28, 12), DARK, x, 0.6 + y, 0, rx, rz);
      put(new THREE.TorusGeometry(0.52, 0.035, 8, 30), GOLD, 0, 0.6);
      put(new THREE.TorusGeometry(0.24, 0.03, 8, 24), CYAN, 0, 0.6, 0.2);
    }
  });
}
