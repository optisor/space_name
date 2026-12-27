import * as THREE from 'three';
import { DOOR_WALL, GANGWAY } from './bayPlan';
import { signPicture } from './officeCounter';

const TALL = 2.6, GREEN = 0x4fd27a, AMBER = 0xffb36b;
/** m/s a leaf slides, and from how near the open door is seen to open. */
const SLIDE = 1.6, NEAR = 7;

/**
 * The door to the ship in the window wall, and the glass gangway behind it to the dock on her nose (flight office design,
 * "The door"). Its middle on the floor is the root's place; it faces +z, the gangway runs to −z. `open`: the flight is
 * paid, so its frame is green and it slides open to who comes near. The sign stands as it was built.
 */
export function shipDoor(): { root: THREE.Group; show(open: boolean): void; step(dt: number, away: number): void; dispose(): void } {
  const root = new THREE.Group(), made: { dispose(): void }[] = [], half = GANGWAY.half;
  const paint = (color: number, rough = 0.7) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough });
    made.push(m);
    return m;
  };
  const glow = (color: number) => {
    const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    made.push(m);
    return m;
  };
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = root) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.receiveShadow = true;
    to.add(o);
    made.push(g);
    return o;
  };
  const steel = paint(0x8a929e), dark = paint(0x3a414c), gold = paint(0xc8a040), warm = glow(0xffd9a0), edge = glow(AMBER);
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  // The frame, and its lit edge towards the hall.
  const D = DOOR_WALL;
  for (const s of [-1, 1]) {
    put(box(D.w, TALL + 0.7, D.deep), steel, s * (half + D.w / 2), (TALL + 0.7) / 2, 0).name = 'door-wall';
    put(box(0.07, TALL, 0.04), edge, s * (half + 0.035), TALL / 2, D.deep / 2 + 0.01);
  }
  put(box(half * 2, 0.7, D.deep), steel, 0, TALL + 0.35, 0);
  put(box(half * 2 + 0.14, 0.07, 0.04), edge, 0, TALL + 0.03, D.deep / 2 + 0.01).name = 'door-edge';
  // Two leaves with round windows, that slide into the frame.
  const shape = new THREE.Shape(), hole = new THREE.Path(), lw = half / 2;
  shape.moveTo(-lw, 0).lineTo(lw, 0).lineTo(lw, TALL).lineTo(-lw, TALL).closePath();
  hole.absarc(0, 1.62, 0.34, 0, Math.PI * 2);
  shape.holes.push(hole);
  const leaves = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.name = 'door-leaf';
    g.position.x = s * lw;
    put(new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false, curveSegments: 28 }), paint(0xb9c0c9), 0, 0, -0.04, g);
    put(new THREE.TorusGeometry(0.35, 0.035, 8, 32), dark, 0, 1.62, 0.05, g);
    put(box(lw * 2 - 0.1, 0.16, 0.02), gold, 0, 0.5, 0.05, g);
    root.add(g);
    return { g, s };
  });
  const c = signPicture('TO YOUR SHIP', '', true, 1040, 200), map = c && new THREE.CanvasTexture(c);
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    made.push(map);
  }
  const face = new THREE.MeshBasicMaterial(map ? { map, toneMapped: false } : { color: 0x141a26 });
  made.push(face);
  put(new THREE.PlaneGeometry(2.6, 0.5), face, 0, TALL + 0.39, D.deep / 2 + 0.03).name = 'door-sign';
  // The gangway: a floor, a rail of light at each side, rings, and glass round it.
  const from = -D.deep / 2, to = GANGWAY.z1 - GANGWAY.z0, long = from - to, mid = (from + to) / 2, up = 1.2, r = Math.hypot(half, up);
  put(box(half * 2, 0.1, long), paint(0x6b7078, 0.9), 0, -0.05, mid);
  for (const s of [-1, 1]) put(box(0.06, 0.05, long), warm, s * (half - 0.05), 0.03, mid);
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, roughness: 0.2 });
  made.push(glass);
  put(new THREE.CylinderGeometry(r, r, long, 24, 1, true).rotateX(Math.PI / 2), glass, 0, up, mid).name = 'gangway';
  const ring = new THREE.TorusGeometry(r + 0.05, 0.08, 8, 32);
  for (let i = 0, n = Math.round(long / 3.6); i <= n; i++) put(ring, i % 2 ? steel : gold, 0, up, from - (long * i) / n);
  // Its end: a round room her nose docks at, with the hatch into her.
  put(new THREE.SphereGeometry(2.3, 28, 18), steel, 0, up, to - 2.25).name = 'gangway-end';
  put(new THREE.CircleGeometry(1.15, 32), dark, 0, up + 0.1, to + 0.12);
  put(new THREE.TorusGeometry(1.15, 0.06, 8, 40), glow(GREEN), 0, up + 0.1, to + 0.14);
  put(new THREE.TorusGeometry(0.28, 0.05, 8, 24), gold, 0, up + 0.1, to + 0.16);
  let open = false, at = 0;
  return {
    root,
    show(v) {
      open = v;
      edge.color.set(v ? GREEN : AMBER);
    },
    step(dt, away) {
      const want = open && away < NEAR ? 1 : 0, d = (dt * SLIDE) / (lw * 2);
      at += Math.max(-d, Math.min(d, want - at));
      for (const { g, s } of leaves) {
        g.position.x = s * lw * (1 + 2 * at);
        // Slid away it is inside the frame, which is narrower than it.
        g.scale.x = 1 - at * (1 - (D.w - 0.06) / (lw * 2));
        g.position.x -= s * at * (lw - (D.w - 0.06) / 2);
      }
    },
    dispose() {
      for (const d of made) d.dispose();
    },
  };
}
