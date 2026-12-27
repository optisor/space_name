import * as THREE from 'three';
import { ROOMS } from '../data/station';
import type { SimShip } from '../data/lessons';
import type { Kit } from '../people/kit';
import { buildFigure } from './figure';
import type { ModelMaterials } from './itemModels';
import { inRoom, SIM_FIGURE, SIM_SEATS } from './stationPlan';

const COLOUR: Readonly<Record<SimShip, number>> = { lander: 0xff9a3c, her: 0x4fd0e8 };
const LIGHT = 0x59d8ff;
/** The screens stand this far round a seat, their middle; and how high, how wide round (rad), in how many flat pieces. */
const SCREEN = { r: 2.35, h: 1.75, y: 1.62, round: 1.9, parts: 7 } as const;

/**
 * What stands in the simulator's room (simulator design): two seats on round plates, each before its curved screen, and
 * the instructor, a figure of light. Placed flat, as the plan has it.
 */
export class SimulatorRoom {
  readonly root = new THREE.Group();
  private readonly figure = new THREE.Group();
  private readonly glow = new THREE.MeshBasicMaterial({ color: LIGHT, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });

  constructor(private readonly mats: ModelMaterials, pictures: string) {
    const room = ROOMS.find((r) => r.id === 'simulator')!;
    for (const s of SIM_SEATS) {
      const at = inRoom(room, s.u, s.v), g = new THREE.Group();
      g.position.set(at.x, 0, at.z);
      this.root.add(g);
      this.seat(g, s.ship, `${pictures}screen-${s.ship}.jpg`);
    }
    const at = inRoom(room, SIM_FIGURE.u, SIM_FIGURE.v), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.22, 32), mats.get(0x2d333c)), lit = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.03, 32), new THREE.MeshBasicMaterial({ color: 0xd8f8ff }));
    foot.position.set(at.x, 0.11, at.z);
    lit.position.set(at.x, 0.235, at.z);
    this.figure.position.set(at.x, 0.26, at.z);
    this.root.add(foot, lit, this.figure);
    this.stand();
  }

  /** The figure of light, made again once the real people have loaded. */
  stand(kit?: Kit): void {
    this.figure.clear();
    const f = buildFigure({ suit: 'suit1' }, this.mats, kit);
    f.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = this.glow;
      o.castShadow = o.receiveShadow = false;
    });
    this.figure.add(f.root);
  }

  /** It turns to whoever is there, `x`, `z` flat, and flickers a little. */
  update(x: number, z: number, time: number): void {
    const p = this.figure.position;
    this.figure.rotation.y = Math.atan2(p.x - x, p.z - z);
    this.glow.opacity = 0.42 + 0.03 * Math.sin(time * 7) + 0.02 * Math.sin(time * 23);
  }

  /** Looking towards more z: a seat with its back to the door, its screen before it. */
  private seat(g: THREE.Group, ship: SimShip, picture: string): void {
    const M = this.mats, dark = M.get(0x2d333c), black = M.get(0x3a414c), steel = M.get(0x8a929e), own = M.get(ship === 'lander' ? 0xe0702a : 0x35a0c0);
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      g.add(o);
      return o;
    };
    put(new THREE.CylinderGeometry(1.7, 1.8, 0.16, 48), dark, 0, 0.08, 0);
    put(new THREE.TorusGeometry(1.62, 0.035, 8, 64), new THREE.MeshBasicMaterial({ color: COLOUR[ship] }), 0, 0.17, 0, Math.PI / 2);
    put(new THREE.CylinderGeometry(0.14, 0.24, 0.36, 16), steel, 0, 0.34, 0);
    put(new THREE.BoxGeometry(0.72, 0.16, 0.7), black, 0, 0.58, 0);
    put(new THREE.BoxGeometry(0.62, 0.08, 0.6), own, 0, 0.69, 0.02);
    put(new THREE.BoxGeometry(0.72, 1.05, 0.14), black, 0, 1.12, -0.38, -0.12);
    put(new THREE.BoxGeometry(0.4, 0.24, 0.12), own, 0, 1.72, -0.46, -0.12);
    for (const q of [-1, 1]) {
      put(new THREE.BoxGeometry(0.14, 0.08, 0.62), own, q * 0.46, 0.92, 0.05);
      put(new THREE.BoxGeometry(0.08, 0.3, 0.1), steel, q * 0.46, 0.76, -0.1);
      put(new THREE.CylinderGeometry(0.025, 0.03, 0.2, 8), steel, q * 0.46, 1.05, 0.28);
      put(new THREE.SphereGeometry(0.045, 12, 8), own, q * 0.46, 1.17, 0.28);
    }
    // The screen, a piece of a drum seen from inside; its frame a little behind it.
    const S = SCREEN, map = new THREE.TextureLoader().load(picture), wide = S.round, from = -wide / 2;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    // Seen from inside, a drum's picture is mirrored: turned back.
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.x = -1;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(S.r, S.r, S.h, S.parts * 4, 1, true, from, wide), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, toneMapped: false }));
    face.position.y = S.y;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(S.r + 0.05, S.r + 0.05, S.h + 0.16, S.parts * 4, 1, true, from - 0.03, wide + 0.06), new THREE.MeshStandardMaterial({ color: 0x1a1f28, side: THREE.DoubleSide, roughness: 0.8 }));
    back.position.y = S.y;
    g.add(face, back);
    for (const a of [-0.6, 0, 0.6]) put(new THREE.CylinderGeometry(0.05, 0.05, S.y, 10), steel, Math.sin(a) * (S.r + 0.12), S.y / 2, Math.cos(a) * (S.r + 0.12));
  }
}
