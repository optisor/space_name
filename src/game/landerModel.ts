import * as THREE from 'three';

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
    g.add(strut(top, foot, 0.08, hull));
    g.add(strut(new THREE.Vector3(c * 1.45, 1.25, s * 1.45), foot.clone().lerp(top, 0.35), 0.05, dark));
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.1, 8), dark);
    pad.position.copy(foot).setY(0.05);
    g.add(pad);
  }
  for (let k = 0; k < 4; k++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), dark);
    rung.position.set(0, 0.5 + k * 0.4, 1.55 - k * 0.02);
    g.add(rung);
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

/** The astronaut seen in the shoulder view: a capsule body, a helmet with a dark visor facing −z, and a backpack. Origin at the feet. */
export function buildAstronaut(height: number, radius: number): THREE.Group {
  const g = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.7, flatShading: true });
  const visor = new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.3, metalness: 0.3 });
  const pack = new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.6, flatShading: true });
  const helmetR = radius * 0.7;
  const len = height - 2 * helmetR - 2 * radius * 0.9;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.9, Math.max(0.2, len), 4, 8), suit);
  body.position.y = radius * 0.9 + Math.max(0.2, len) / 2;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(helmetR, 12, 8), suit);
  helmet.position.y = height - helmetR;
  const face = new THREE.Mesh(new THREE.SphereGeometry(helmetR * 0.8, 10, 6, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.3, Math.PI * 0.35), visor);
  face.position.copy(helmet.position);
  face.scale.setScalar(1.18);
  const back = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.4, height * 0.33, radius * 0.6), pack);
  back.position.set(0, height * 0.6, radius * 0.95);
  g.add(body, helmet, face, back);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return g;
}

/** A fallen crew member: a capsule lying on the ground with its helmet, and a thin glowing column so it can be found. Origin at the ground. */
export function buildBody(height: number, radius: number, beacon: number): THREE.Group {
  const g = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ color: 0xb8b4aa, roughness: 0.8, flatShading: true });
  const len = height - 2 * radius * 0.9 - radius * 1.4;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.9, len, 4, 8), suit);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, radius * 0.9, 0);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.7, 10, 8), suit);
  helmet.position.set(len / 2 + radius * 1.3, radius * 0.75, 0);
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, beacon, 6, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff6a3d, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  column.position.y = beacon / 2;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a5c }));
  lamp.position.set(0, radius * 1.9, 0);
  g.add(body, helmet, column, lamp);
  body.castShadow = helmet.castShadow = true;
  return g;
}

/**
 * The hand laser seen in first person: a dark barrel, hung on the camera at the bottom right of the view. Its child
 * `tip` sits at the end facing away from the camera, where the beam starts.
 */
export function buildLaserTool(): { tool: THREE.Group; tip: THREE.Object3D } {
  const tool = new THREE.Group();
  const length = 0.42;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.05, length, 10),
    new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.2, roughness: 0.6 }),
  );
  const tip = new THREE.Object3D();
  tip.position.y = -length / 2;
  barrel.add(tip);
  // Lying along the view, its far end low, leaning in toward the middle.
  barrel.position.set(0.28, -0.24, -0.55);
  barrel.rotation.set(Math.PI / 2 - 0.12, 0, 0.18);
  tool.add(barrel);
  return { tool, tip };
}
