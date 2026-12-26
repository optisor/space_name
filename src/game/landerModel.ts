import * as THREE from 'three';
import { AUTO_AT, hullRadiusAt, NO_PARTS, SHIPS, type Parts, type ShipId } from '../data/ships';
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

interface Paint { hull: THREE.Material; dark: THREE.Material; gold: THREE.Material; lit: THREE.Material; blue: THREE.Material; red: THREE.Material }
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, m: THREE.Material, n = 8): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  o.position.set(x, y, z);
  return o;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
};

/** The hull of each ship over its legs, the hatch facing +z, where crew step out; its sections are SHIPS' shape. */
const HULLS: Record<ShipId, (g: THREE.Group, p: Paint) => void> = {
  // An eight-sided cabin about 4 m tall over a descent stage wrapped in foil (on-foot design, 4.1).
  basic(g, { hull, dark, gold, lit }) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.6, 8), hull);
    cone.position.y = 3.9;
    g.add(cyl(1.5, 1.5, 1.1, 0, 1.75, 0, gold), cyl(1.15, 1.4, 1.3, 0, 2.95, 0, hull), cone, cyl(0.04, 0.04, 0.5, 0, 4.4, 0, dark, 4), cyl(0.35, 0.6, 0.5, 0, 0.95, 0, dark));
    const hatch = box(0.8, 1, 0.12, 0, 2.85, 1.3, dark), pane = box(0.5, 0.18, 0.1, 0, 3.25, 1.27, lit);
    hatch.rotation.x = -0.1;
    pane.rotation.x = -0.15;
    g.add(hatch, pane);
    ladder(g, 4, 1.55, dark);
  },
  // Slim, with two boosters.
  scout(g, { hull, dark, gold, lit, blue }) {
    g.add(cyl(0.75, 0.9, 0.8, 0, 1.6, 0, gold), cyl(0.55, 0.85, 1.5, 0, 2.75, 0, hull), cyl(0, 0.55, 1.1, 0, 4.05, 0, blue), cyl(0.3, 0.6, 0.65, 0, 0.88, 0, dark));
    for (const s of [-1, 1]) g.add(cyl(0.28, 0.28, 1.35, s * 1.05, 1.98, 0, hull), cyl(0.14, 0.27, 0.35, s * 1.05, 1.15, 0, dark), cyl(0, 0.28, 0.45, s * 1.05, 2.87, 0, blue), box(0.3, 0.16, 0.3, s * 0.85, 1.7, 0, dark));
    g.add(box(0.6, 0.9, 0.1, 0, 2.5, 0.78, dark), box(0.4, 0.16, 0.1, 0, 3.12, 0.68, lit));
    ladder(g, 4, 1, dark);
  },
  // Wide and round, a window for each seat.
  crew(g, { hull, dark, gold, lit, blue }) {
    g.add(cyl(2.1, 2.1, 1, 0, 1.8, 0, gold, 12), cyl(1.95, 2.05, 1.4, 0, 3, 0, hull, 12), cyl(1.35, 1.9, 1.3, 0, 4.35, 0, hull, 12), cyl(0.6, 1.3, 0.4, 0, 5.2, 0, blue, 12), cyl(0.3, 0.55, 0.5, 0, 1.05, 0, dark));
    for (const s of [-1, 1]) g.add(cyl(0.22, 0.4, 0.4, s * 1.1, 1.1, 0, dark));
    for (let i = 0; i < 4; i++) {
      const a = 0.62 + i * 0.64, w = box(0.55, 0.32, 0.12, Math.cos(a) * 1.62, 4.35, Math.sin(a) * 1.62, lit);
      w.rotation.y = Math.PI / 2 - a;
      g.add(w);
    }
    g.add(box(0.9, 1.1, 0.14, 0, 3, 1.98, dark));
    ladder(g, 5, 2.15, dark);
  },
  // A small cabin over four cargo boxes, hung on a frame.
  hauler(g, { hull, dark, gold, lit, red }) {
    g.add(cyl(2.4, 2.4, 0.5, 0, 2, 0, dark), cyl(1.2, 1.2, 2.4, 0, 3.45, 0, gold), cyl(1.05, 1.35, 1.3, 0, 5.3, 0, hull), cyl(0, 1.05, 0.5, 0, 6.2, 0, hull), box(0.9, 0.22, 0.12, 0, 5.5, 1.18, lit), cyl(0.5, 1, 0.85, 0, 1.33, 0, dark), cyl(0.04, 0.04, 0.6, 0, 6.6, 0, dark, 4));
    for (const [x, z, y0, y1] of SHIPS.hauler.shape.pods) {
      const q = new THREE.Group();
      q.add(box(2, y1 - y0, 2, 0, 0, 0, red), box(2.1, 0.18, 2.1, 0, 0.8, 0, dark), box(2.1, 0.18, 2.1, 0, -0.8, 0, dark));
      q.position.set(x, (y0 + y1) / 2, z);
      q.rotation.y = -Math.atan2(z, x);
      g.add(q);
    }
    g.add(box(0.8, 1, 0.12, 0, 5.05, 1.28, dark));
    ladder(g, 10, 1.4, dark);
  },
};
function ladder(g: THREE.Group, rungs: number, z: number, dark: THREE.Material): void {
  for (let k = 0; k < rungs; k++) g.add(box(0.5, 0.05, 0.05, 0, 0.5 + k * 0.4, z - k * 0.02, dark));
}

/** m from the axis to a ship's side at a height, along x or z. */
const sideAt = (id: ShipId, y: number): number => hullRadiusAt(SHIPS[id].shape, y) ?? 1;
/** What the bought steps look like: over the head of whoever walks round it, but for the bells under the engine. */
function dressParts(g: THREE.Group, id: ShipId, parts: Readonly<Parts>, p: Paint): void {
  const S = SHIPS[id].shape, H = SHIPS[id].height;
  // Blue tanks behind, on the left and on the right.
  for (let i = 0; i < parts.tank; i++) {
    const a = [-Math.PI / 2, Math.PI, 0][i], r = sideAt(id, 2.5) + 0.27, x = Math.cos(a) * r, z = Math.sin(a) * r;
    g.add(cyl(0.3, 0.3, 0.95, x, 2.5, z, p.blue), cyl(0.12, 0.3, 0.2, x, 3.07, z, p.blue), cyl(0.3, 0.12, 0.12, x, 1.97, z, p.dark));
  }
  // Small bells round the big one.
  const bells = parts.engine ? parts.engine + 1 : 0;
  for (let i = 0; i < bells; i++) {
    const a = (i / bells) * Math.PI * 2 + 0.4, r = S.flame[1] * 0.62 + 0.32, y = S.flame[0] + 0.4;
    g.add(cyl(0.12, 0.25, 0.4, Math.cos(a) * r, y, Math.sin(a) * r, p.dark), cyl(0.15, 0.15, 0.08, Math.cos(a) * r, y + 0.22, Math.sin(a) * r, p.gold));
  }
  // Red boxes: on the hauler a layer over each of its own, else over the legs.
  if (id === 'hauler') {
    for (let i = 0; i < parts.hold; i++) for (const [x, z, , y1] of S.pods) {
      const b = box(1.9, 0.24, 1.9, x, y1 + 0.16 + i * 0.28, z, p.red);
      b.rotation.y = -Math.atan2(z, x);
      g.add(b);
    }
  } else {
    for (let i = 0; i < parts.hold * 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2, y = 2.2 + Math.floor(i / 4) * 0.42, r = sideAt(id, y) + 0.14, b = box(0.42, 0.38, 0.62, Math.cos(a) * r, y, Math.sin(a) * r, p.red);
      b.rotation.y = -a;
      g.add(b);
    }
  }
  // Steering help: four little thrusters under the tip.
  if (parts.steering) {
    const y = H * 0.8, r = sideAt(id, y) + 0.06;
    for (let i = 0; i < 4; i++) g.add(cyl(0.05, 0.13, 0.24, Math.cos((i * Math.PI) / 2) * r, y, Math.sin((i * Math.PI) / 2) * r, p.gold));
  }
  // The chute what is thrown out leaves by (throwing away design), away from the loading port.
  {
    const y = SHIPS[id].shape.pipe[1], r = sideAt(id, y), lip = box(0.5, 0.05, 0.62, -r - 0.38, y - 0.3, 0, p.gold);
    lip.rotation.z = 0.5;
    g.add(box(0.36, 0.6, 0.7, -r - 0.08, y, 0, p.dark), lip);
  }
  // The autopilot: a box on the side by the hatch, with the ring it listens with on its face.
  if (parts.autopilot) {
    const y = H * AUTO_AT.up, r = sideAt(id, y), at = new THREE.Group(), ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 8, 24), p.gold);
    ring.position.z = 0.17;
    at.add(box(0.44, 0.3, 0.3, 0, 0, 0, p.dark), ring);
    at.position.set(Math.sin(AUTO_AT.round) * (r + 0.08), y, Math.cos(AUTO_AT.round) * (r + 0.08));
    at.rotation.y = AUTO_AT.round;
    g.add(at);
  }
}

/** A ship with its parts, from primitives. The origin is on the pad between the feet; the hatch faces +z. */
export function buildLander(id: ShipId = 'basic', parts: Readonly<Parts> = NO_PARTS()): THREE.Group {
  const g = new THREE.Group(), ship = SHIPS[id], S = ship.shape;
  // Non-metallic, so the sky's hemisphere light shows the sides away from the sun (metal there went black).
  const paint = (color: number, metalness: number, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });
  const P: Paint = {
    hull: paint(0xc9ccd2, 0.15), dark: paint(0x3a3e46, 0.1, 0.75), gold: paint(0xc8a040, 0.3), lit: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), blue: paint(0x4f7fa8, 0.15), red: paint(0xb5553a, 0.1),
  };
  HULLS[id](g, P);
  dressParts(g, id, parts, P);

  // Four legs splayed out to round feet on the pad, at the diagonals so the hatch side stays clear.
  const [out, up, w] = S.leg, [bo, bu] = S.brace, thick = w * (1 + 0.3 * parts.legs);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    const top = new THREE.Vector3(c * out, up, s * out);
    const foot = new THREE.Vector3(c * ship.footOut, 0.12, s * ship.footOut);
    // Each leg hangs from its top, so a bent one can splay out (flight design).
    const leg = new THREE.Group();
    leg.name = `leg${i}`;
    leg.position.copy(top);
    g.add(leg);
    foot.sub(top);
    leg.add(strut(new THREE.Vector3(), foot, thick, P.hull));
    leg.add(strut(new THREE.Vector3(c * bo, bu, s * bo).sub(top), foot.clone().multiplyScalar(0.65), thick * 0.62, P.dark));
    // A gold sleeve for each step stronger.
    for (let k = 0; k < parts.legs; k++) leg.add(strut(foot.clone().multiplyScalar(0.2 + k * 0.22), foot.clone().multiplyScalar(0.32 + k * 0.22), thick * 1.6, P.gold));
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.1, 8), P.dark);
    pad.position.copy(foot).setY(0.05 - top.y);
    leg.add(pad);
  }
  g.userData.ship = id;
  buildPort(g, P.hull, P.dark);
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
  // The cargo screen on its top, leaning back, facing out (outside cargo screen): the session draws on it.
  const V = P.screen, [sw, sh] = V.size, desk = new THREE.Group();
  desk.name = 'cargoDesk';
  desk.position.set(V.at[0], V.at[1], 0);
  desk.rotation.set(-V.tilt, Math.PI / 2, 0, 'YXZ');
  const back = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.08, sh + 0.08, 0.08), dark), screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), dark);
  back.position.z = -0.045;
  screen.name = 'cargoScreen';
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.4), dark);
  stand.position.set(V.at[0] - 0.09, h + 0.1, 0);
  desk.add(back, screen);
  port.add(desk, stand);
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
  const a = new THREE.Vector3(P.offset - w / 4, foot + h - 0.05, 0), into = SHIPS[(lander.userData.ship as ShipId | undefined) ?? 'basic'].shape.pipe, b = new THREE.Vector3(into[0], into[1], 0);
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
export function buildWreck(id: ShipId = 'basic', parts?: Readonly<Parts>): THREE.Group {
  const g = new THREE.Group(), ship = buildLander(id, parts);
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
