import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';

const UP = new THREE.Vector3(0, 1, 0);

/** A strut between two points: a thin cylinder turned from the y axis onto the line between them. */
function strut(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material): THREE.Mesh {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, d.length(), 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}

/**
 * A simple low-poly lander from primitives (on-foot design, 4.1): an eight-sided cabin on four splayed legs, about
 * 4 m wide and 4 m tall, with the hatch facing +z, where crew step out. The origin is on the pad between the feet.
 */
export function buildLander(): THREE.Group {
  const g = new THREE.Group();
  // Non-metallic, so the sky's hemisphere light shows the sides away from the sun (metal there went black).
  const hull = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.7, metalness: 0.15, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.75, metalness: 0.1, flatShading: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc8a040, roughness: 0.7, metalness: 0.3, flatShading: true });
  const lit = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });

  // Descent stage wrapped in foil, the cabin over it and a cone with the antenna on top.
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.1, 8), gold);
  stage.position.y = 1.75;
  const cabin = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.4, 1.3, 8), hull);
  cabin.position.y = 2.95;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.6, 8), hull);
  cone.position.y = 3.9;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 4), dark);
  mast.position.y = 4.4;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 0.5, 8), dark);
  nozzle.position.y = 0.95;
  g.add(stage, cabin, cone, mast, nozzle);

  // Hatch and a lit window on the +z side, and a ladder down the leg below the hatch.
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.12), dark);
  hatch.position.set(0, 2.85, 1.3);
  hatch.rotation.x = -0.1;
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.1), lit);
  pane.position.set(0, 3.25, 1.27);
  pane.rotation.x = -0.15;
  g.add(hatch, pane);

  // Four legs splayed out to round feet on the pad, at the diagonals so the hatch side stays clear.
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    const top = new THREE.Vector3(c * 1.3, 1.9, s * 1.3);
    const foot = new THREE.Vector3(c * 2.0, 0.12, s * 2.0);
    // Each leg hangs from its top, so a bent one can splay out (flight design).
    const leg = new THREE.Group();
    leg.name = `leg${i}`;
    leg.position.copy(top);
    g.add(leg);
    foot.sub(top);
    leg.add(strut(new THREE.Vector3(), foot, 0.08, hull));
    leg.add(strut(new THREE.Vector3(c * 1.45, 1.25, s * 1.45).sub(top), foot.clone().multiplyScalar(0.65), 0.05, dark));
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.1, 8), dark);
    pad.position.copy(foot).setY(0.05 - top.y);
    leg.add(pad);
  }
  for (let k = 0; k < 4; k++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), dark);
    rung.position.set(0, 0.5 + k * 0.4, 1.55 - k * 0.02);
    g.add(rung);
  }
  buildPort(g, hull, dark);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

/**
 * The loading port (logistics design, 1): a hull-coloured chute box with a dark door facing out, on a dark post, and a
 * dark pipe up to the descent stage. Under the lander's own materials, so nothing new compiles during play. The port's
 * origin is its middle at the foot, `offset` out along +x; the pipe hangs in the lander's frame so it can stretch.
 * Fitted to the pad's height until fitPort stands it on its ground.
 */
function buildPort(g: THREE.Group, hull: THREE.Material, dark: THREE.Material): void {
  const P = T.loadingPort, [w, h, d] = P.size, port = new THREE.Group();
  port.name = 'loadingPort';
  port.position.x = P.offset;
  const boxH = h * PORT_BOX;
  // Unit tall: fitPort stretches it from below the lowest ground under the port up to the box.
  const post = new THREE.Mesh(new THREE.BoxGeometry(w * 0.35, 1, d * 0.35), dark);
  post.name = 'loadingPortPost';
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, boxH, d), hull);
  box.position.y = h - boxH / 2;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.05, boxH * 0.7, d * 0.7), dark);
  door.position.set(w / 2 + 0.02, box.position.y, 0);
  port.add(post, box, door);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), dark);
  pipe.name = 'loadingPortPipe';
  // Together under one rig: it stands upright on its own ground when the ship leans, and is put away in flight.
  const rig = new THREE.Group();
  rig.name = 'loadingPortRig';
  rig.add(port, pipe);
  g.add(rig);
  fitPort(g, 0, -PORT_SINK);
}

/** The share of the port's height that is its box; the post is the rest. */
const PORT_BOX = 0.55;
/** m the post reaches below the lowest ground under the port, so it never shows a gap. */
const PORT_SINK = 0.1;

/**
 * Stands the drawn port on its ground (logistics design, 1): `foot` is the highest ground under it and `low` the
 * lowest, both up from the lander's pad. The post reaches down past the lowest; the pipe stretches from the box's top
 * to the descent stage's side.
 */
export function fitPort(lander: THREE.Object3D, foot: number, low: number): void {
  const P = T.loadingPort, [w, h] = P.size, port = lander.getObjectByName('loadingPort'), pipe = lander.getObjectByName('loadingPortPipe');
  if (!port || !pipe) return;
  port.position.y = foot;
  const post = port.getObjectByName('loadingPortPost')!, bottom = Math.min(0, low - foot) - PORT_SINK, top = h * (1 - PORT_BOX);
  post.scale.y = top - bottom;
  post.position.y = (top + bottom) / 2;
  const a = new THREE.Vector3(P.offset - w / 4, foot + h - 0.05, 0), b = new THREE.Vector3(1.45, 1.6, 0);
  const dir = new THREE.Vector3().subVectors(b, a);
  pipe.position.copy(a).addScaledVector(dir, 0.5);
  pipe.scale.y = dir.length();
  pipe.quaternion.setFromUnitVectors(UP, dir.normalize());
}

/** Bends leg `bent` out (−1: all straight). */
export function setLegs(lander: THREE.Object3D, bent: number): void {
  for (let i = 0; i < 4; i++) {
    const leg = lander.getObjectByName(`leg${i}`);
    if (!leg) continue;
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    // About the level line square to the leg, so its foot swings outward and up.
    leg.quaternion.setFromAxisAngle(SPLAY.set(-Math.sin(a), 0, Math.cos(a)), i === bent ? 0.55 : 0);
  }
}
const SPLAY = new THREE.Vector3();

/** How a ship leaning `tiltF` ahead and `tiltR` to its right, facing `yaw`, is turned. */
export function shipTurn(yaw: number, tiltF: number, tiltR: number, out: THREE.Quaternion): THREE.Quaternion {
  const a = Math.hypot(tiltF, tiltR);
  if (a > 1e-9) LEAN.setFromAxisAngle(SPLAY.set(-tiltF / a, 0, -tiltR / a), a);
  else LEAN.identity();
  return out.setFromAxisAngle(UP, yaw).multiply(LEAN);
}
const LEAN = new THREE.Quaternion();

/** A lander that broke up (flight design): on its side in its own dirt, its legs splayed and its cabin split off. */
export function buildWreck(): THREE.Group {
  const g = new THREE.Group(), ship = buildLander();
  ship.getObjectByName('loadingPortRig')!.removeFromParent();
  const seen = new Set<THREE.Material>();
  ship.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || seen.has(o.material)) return;
    seen.add(o.material);
    // Scorched; its lights are out.
    o.material.color.multiplyScalar(o.material instanceof THREE.MeshBasicMaterial ? 0.08 : 0.45);
  });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    ship.getObjectByName(`leg${i}`)!.quaternion.setFromAxisAngle(SPLAY.set(-Math.sin(a), 0, Math.cos(a)), [0.9, -0.5, 1.4, 0.3][i]);
  }
  ship.rotation.set(0.35, 0, 0.75);
  ship.position.set(0.6, -0.35, 0);
  g.add(ship);
  return g;
}
