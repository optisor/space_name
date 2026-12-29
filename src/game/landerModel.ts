import * as THREE from 'three';
import { Kit, legInto, paintsOf, std, type Paints } from '../ships/kit';
import { SHUTTLES } from '../ships/shuttles';
import { AUTO_AT, hullRadiusAt, NO_PARTS, SHIPS, type Parts, type ShipId, type ShipShape } from '../data/ships';
import { TUNING as T } from '../data/tuning';

const UP = new THREE.Vector3(0, 1, 0);

/** A ship's own paints, and the two that show what was bought. */
type Paint = Paints & { blue: THREE.Material; red: THREE.Material };
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, m: THREE.Material, n = 20): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  o.position.set(x, y, z);
  return o;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
};

/** m from the axis to a ship's side at a height, along x or z. */
const sideAt = (id: ShipId, y: number): number => hullRadiusAt(SHIPS[id].shape, y) ?? 1;
/** What the bought steps look like: over the head of whoever walks round it, but for the bells under the engine. */
function dressParts(g: THREE.Group, id: ShipId, parts: Readonly<Parts>, p: Paint): void {
  const S: ShipShape = SHIPS[id].shape, H = SHIPS[id].height;
  // Blue tanks behind, on the left and on the right.
  for (let i = 0; i < parts.tank; i++) {
    // Not where she has something of her own at her sides.
    const a = (S.pods.length ? [-Math.PI / 2, -Math.PI * 0.72, -Math.PI * 0.28] : [-Math.PI / 2, Math.PI, 0])[i], r = sideAt(id, 2.5) + 0.27, x = Math.cos(a) * r, z = Math.sin(a) * r;
    g.add(cyl(0.3, 0.3, 0.95, x, 2.5, z, p.blue), cyl(0.12, 0.3, 0.2, x, 3.07, z, p.blue), cyl(0.3, 0.12, 0.12, x, 1.97, z, p.dark));
  }
  // Small bells round the big one.
  const bells = parts.engine ? parts.engine + 1 : 0, [bx, bz] = S.bells?.[0] ?? [0, 0];
  for (let i = 0; i < bells; i++) {
    const a = (i / bells) * Math.PI * 2 + 0.4, r = S.flame[1] * 0.5 + 0.28, y = S.flame[0] + 0.45, x = bx + Math.cos(a) * r, z = bz + Math.sin(a) * r;
    g.add(cyl(0.1, 0.2, 0.36, x, y, z, p.dark), cyl(0.13, 0.13, 0.08, x, y + 0.2, z, p.foil));
  }
  // Red boxes: on the hauler a layer over each of its own, else over the legs.
  if (id === 'hauler') {
    for (let i = 0; i < parts.hold; i++) for (const x of [-1.27, 1.27]) for (const z of [-1.27, 1.27]) g.add(box(1.7, 0.1, 1.7, x, 4.42 + i * 0.12, z, p.red));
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
    for (let i = 0; i < 4; i++) g.add(cyl(0.05, 0.13, 0.24, Math.cos((i * Math.PI) / 2) * r, y, Math.sin((i * Math.PI) / 2) * r, p.foil));
  }
  // The chute what is thrown out leaves by (throwing away design), away from the loading port.
  {
    const y = SHIPS[id].shape.pipe[1], r = sideAt(id, y), lip = box(0.5, 0.05, 0.62, -r - 0.38, y - 0.3, 0, p.foil);
    lip.rotation.z = 0.5;
    g.add(box(0.36, 0.6, 0.7, -r - 0.08, y, 0, p.dark), lip);
  }
  // The autopilot: a box on the side by the hatch, with the ring it listens with on its face.
  if (parts.autopilot) {
    const y = H * AUTO_AT.up, r = sideAt(id, y), at = new THREE.Group(), ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 8, 24), p.foil);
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
  const look = SHUTTLES[id], P: Paint = { ...paintsOf(look.look), blue: std(0x4f7fa8, 0.2, 0.4), red: std(0xb5553a, 0.1, 0.6) }, kit = new Kit();
  look.build(kit, P);
  // What was bought goes into the same few draws.
  const bought = new THREE.Group();
  dressParts(bought, id, parts, P);
  bought.updateMatrixWorld(true);
  bought.traverse((o) => {
    if (o instanceof THREE.Mesh) kit.put(o.geometry.applyMatrix4(o.matrixWorld), o.material as THREE.Material);
  });
  kit.into(g);

  // Four legs splayed out to round feet on the pad, at the diagonals so the hatch side stays clear.
  const [out, up, w] = S.leg;
  legInto(kit, P, { out, up, foot: ship.footOut, w, shape: look.legs, from: S.brace, sleeves: parts.legs });
  const one = new THREE.Group();
  kit.into(one);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, leg = new THREE.Group(), l = one.clone();
    // Each leg hangs from its top, so a bent one can splay out (flight design).
    leg.name = `leg${i}`;
    leg.position.set(Math.cos(a) * out, up, Math.sin(a) * out);
    l.position.copy(leg.position).negate();
    l.rotation.y = Math.PI / 2 - a;
    leg.add(l);
    g.add(leg);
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
