import * as THREE from 'three';
import { MODULES } from '../data/modules';
import { LAUNCHER } from './baseShape';
import { part, type ModelMaterials } from './itemModels';
import type { Launcher } from './launcher';

const C = { steel: 0x8a919b, dark: 0x2a2f36, white: 0xdfe3e8, orange: 0xe0702a, blue: 0x58d8ff, off: 0x1d3a46, funnel: 0xe8b33a } as const;
const RINGS = 10, FIRST = 4.2, STEP = 1.4, SEAT = 3.6;

/** What of a launcher moves: its lights, ring by ring, and the pod. */
export interface LauncherModel {
  rings: THREE.Mesh[];
  lit: THREE.Material;
  off: THREE.Material;
  pod: THREE.Group;
  /** s since the pod left; Infinity with none on its way. */
  flown: number;
  shots: number;
}

/** The cargo launcher (cargo launcher design): a plinth belts run up to, a drum, and a tower of magnet rings with a pod in it. */
export function buildLauncher(g: THREE.Group, m: ModelMaterials): LauncherModel {
  const { half, height } = MODULES.launcher, w = 2 * half.x, K = LAUNCHER;
  const steel = m.get(C.steel, { metal: 0.5, rough: 0.45 }), dark = m.get(C.dark, { metal: 0.4, rough: 0.5 }), white = m.get(C.white, { rough: 0.6 }), orange = m.get(C.orange, { rough: 0.6 });
  const lit = m.get(C.blue, { glow: true }), off = m.get(C.off, { rough: 0.3 });
  part(new THREE.BoxGeometry(w, K.plinth - 0.12, w), dark, g, 0, (K.plinth - 0.12) / 2, 0);
  part(new THREE.BoxGeometry(w - 0.1, 0.12, w - 0.1), steel, g, 0, K.plinth - 0.06, 0);
  // A mouth on each side, for belts from anywhere.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, mouth = part(new THREE.BoxGeometry(1.5, 0.12, 0.7), m.get(C.funnel), g, Math.sin(a) * (half.x - 0.36), K.plinth + 0.05, Math.cos(a) * (half.z - 0.36));
    mouth.rotation.y = a;
  }
  part(new THREE.CylinderGeometry(K.drum * 0.85, K.drum, K.drumTop - K.plinth, 8), steel, g, 0, (K.drumTop + K.plinth) / 2, 0);
  // The screen's house, on the −z side.
  part(new THREE.BoxGeometry(1.5, 1.7, 0.7), steel, g, 0, 0.85, -half.z + 0.36);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) part(new THREE.BoxGeometry(0.2, height - K.drumTop, 0.2), steel, g, x * 0.85, (height + K.drumTop) / 2, z * 0.85);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5, from = new THREE.Vector3(Math.cos(a) * 2.1, K.plinth, Math.sin(a) * 2.1), to = new THREE.Vector3(Math.cos(a) * 1.05, 8.6, Math.sin(a) * 1.05);
    const leg = part(new THREE.BoxGeometry(0.22, from.distanceTo(to), 0.22), steel, g, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  }
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < RINGS; i++) {
    part(new THREE.TorusGeometry(1.02, 0.2, 6, 20), i % 2 ? white : orange, g, 0, FIRST + i * STEP, 0).rotation.x = Math.PI / 2;
    const r = part(new THREE.TorusGeometry(1.02, 0.08, 6, 20), off, g, 0, FIRST + 0.33 + i * STEP, 0);
    r.rotation.x = Math.PI / 2;
    rings.push(r);
  }
  const pod = new THREE.Group();
  part(new THREE.CylinderGeometry(0.55, 0.55, 1.7, 14), white, pod);
  part(new THREE.CylinderGeometry(0.12, 0.55, 0.7, 14), orange, pod, 0, 1.2, 0);
  part(new THREE.CylinderGeometry(0.58, 0.58, 0.25, 14), orange, pod, 0, -0.5, 0);
  pod.position.y = SEAT;
  g.add(pod);
  return { rings, lit, off, pod, flown: Infinity, shots: 0 };
}

/** m over its seat a pod is, `t` s after it left: thrown up the tower in half a second, then away at what it got. */
export function podHeight(t: number): number {
  const run = MODULES.launcher.height - SEAT, k = 0.5;
  return t < k ? run * (t / k) ** 2 : run + ((2 * run) / k) * (t - k) * (1 + (t - k) * 0.6);
}
/** s for which a pod is seen to fly, and before the next one is up in its place. */
const FLIGHT = 5;

/** Shows how far its coils are charged, ring by ring; and a pod it has shot, flying up out of sight. */
export function poseLauncher(m: LauncherModel, l: Launcher, dt: number): void {
  if (l.shots !== m.shots) {
    m.shots = l.shots;
    m.flown = 0;
  } else m.flown += dt;
  const t = m.flown, up = t < FLIGHT, h = up ? podHeight(t) : 0;
  m.pod.position.y = SEAT + h;
  const need = l.need(), share = need > 0 ? Math.min(1, l.charge / need) : 0;
  for (let i = 0; i < m.rings.length; i++) {
    // While it flies the light runs up the tower with it.
    const on = up && t < 0.7 ? Math.abs(i * STEP - h) < 2.2 : i < Math.round(share * m.rings.length);
    m.rings[i].material = on ? m.lit : m.off;
  }
}
