import * as THREE from 'three';
import { hullRadiusAt, SHIPS, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';

const L = T.flight.lights;

/**
 * A light that goes on by itself in the dark, and that its key turns off or on (lights design). What the key said holds
 * until day or night brings the light there by itself.
 */
export class LightSwitch {
  private dark = false;
  private wish: boolean | null = null;

  /** `day`: the daylight there, 0 to 1. */
  look(day: number): void {
    if (day < L.dark) this.dark = true;
    else if (day > L.bright) this.dark = false;
    if (this.wish === this.dark) this.wish = null;
  }

  press(): boolean {
    this.wish = !this.on;
    return this.on;
  }

  get on(): boolean {
    return this.wish ?? this.dark;
  }
}

/**
 * The lander's lights (lights design): four lamps between the legs that flood the ground under it, and one low on its
 * front that lights the land ahead. Two spotlights in all, in the scene for the whole visit and dark when off: a change
 * in the scene's lights rebuilds every shader.
 */
export class LanderLights {
  readonly down = new THREE.SpotLight(L.color, 0, 0, L.down.angle, L.penumbra, L.decay);
  readonly ahead = new THREE.SpotLight(L.color, 0, 0, L.ahead.angle, L.penumbra, L.decay);
  /** The lamps themselves; they stay out of sight while you look out of the cabin, the light does not. */
  readonly lamps = new THREE.Group();
  private readonly glass = new THREE.MeshBasicMaterial({ color: L.off, toneMapped: false });
  private readonly case = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.6, metalness: 0.4 });
  private out = 2;
  private front = 1.5;
  private readonly v = new THREE.Vector3();

  constructor(add: (o: THREE.Object3D, key: string) => void) {
    const lens = new THREE.SphereGeometry(0.11, 12, 8), can = new THREE.CylinderGeometry(0.12, 0.16, 0.2, 10);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(), c = new THREE.Mesh(can, this.case), b = new THREE.Mesh(lens, this.glass);
      c.position.y = 0.1;
      g.add(c, b);
      this.lamps.add(g);
    }
    for (const l of [this.down, this.ahead]) {
      l.castShadow = false;
      add(l, 'lander-light');
      add(l.target, 'lander-light-target');
    }
    add(this.lamps, 'lander-lamps');
  }

  /** The lamps sit where this ship has room for them. */
  setShip(id: ShipId): void {
    const s = SHIPS[id], y = s.shape.leg[1] * 0.8;
    this.out = s.footOut;
    this.front = Math.max(hullRadiusAt(s.shape, y) ?? 0, s.shape.leg[0] * 0.8) + 0.12;
    this.lamps.children.forEach((g, i) => {
      if (i === 4) {
        g.position.set(0, y, -this.front);
        g.rotation.x = Math.PI * 0.35;
        return;
      }
      const a = Math.PI / 4 + (i * Math.PI) / 2, r = s.shape.leg[0];
      g.position.set(Math.sin(a) * r, s.shape.leg[1] - 0.45, Math.cos(a) * r);
    });
  }

  /** On the ship where it is drawn; `up`: off the ground, where the light must reach far. */
  place(ship: THREE.Object3D, o: { on: boolean; seen: boolean; up: boolean }): void {
    const reach = o.up ? L.reach : L.standing, lit = o.on ? 1 : 0;
    this.lamps.position.copy(ship.position);
    this.lamps.quaternion.copy(ship.quaternion);
    this.lamps.visible = o.seen;
    this.glass.color.setHex(o.on ? L.color : L.off);
    this.down.intensity = L.down.intensity * lit;
    this.ahead.intensity = L.ahead.intensity * lit;
    this.down.distance = this.ahead.distance = reach;
    const put = (at: THREE.Vector3, x: number, y: number, z: number) => at.copy(this.v.set(x, y, z).applyQuaternion(ship.quaternion)).add(ship.position);
    // From over the legs, so the pool on the ground is wide when the ship stands; ahead is -z.
    put(this.down.position, 0, this.out * 1.5, 0);
    put(this.down.target.position, 0, -10, 0);
    put(this.ahead.position, 0, 2.4, -this.front);
    // Far enough ahead to show over the edge of the dashboard.
    put(this.ahead.target.position, 0, 2.4 - 6.2, -this.front - 18);
  }

  dispose(): void {
    this.lamps.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.glass.dispose();
    this.case.dispose();
  }
}
