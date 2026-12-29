import * as THREE from 'three';
import { Cabin, type CabinSeen } from '../dash/cabin';
import { DashView, dropDeck, type Lit } from '../dash/dashView';
import type { Deck } from '../dash/deck';
import type { DownSeen } from '../dash/seen';
import { SHUTTLE_DECKS } from '../dash/shuttles';
import type { ShipId } from '../data/ships';
import type { Vec3 } from '../voxel/solidity';
import { focusPose, pickThing, toCabin, type ScreenId } from './cockpitLayout';
import { ModelMaterials } from './itemModels';
import type { ScreenLine } from './screens';

export { clampLook, type ScreenId } from './cockpitLayout';

/** From outside the instruments float here in front of the eye, m, seen by a camera of their own. */
const OUT = { at: [0, -0.5, -0.6] as const, fov: 62 };

/**
 * The lander's cockpit (cockpit design; ship looks design): the ship's own dashboard and cabin round the seated eye, drawn
 * over the finished picture, and her instruments alone under the view from outside. In cabin space: the eye is the origin.
 */
export class Cockpit {
  private readonly view = new DashView();
  private readonly mats = new ModelMaterials();
  private readonly cam = new THREE.PerspectiveCamera(65, 1, 0.02, 60);
  private readonly at: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly turn = new THREE.Quaternion();
  private readonly back = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private yaw = 0;
  private mode: 'in' | 'out' | null = null;
  private id: ShipId | null = null;
  private deck!: Deck<DownSeen>;
  private cabin!: Cabin;
  private lines: Partial<Record<ScreenId, readonly ScreenLine[]>> = {};
  private told: { id: ScreenId | null; lines: readonly ScreenLine[] | null } = { id: null, lines: null };

  constructor(id: ShipId) {
    this.setShip(id);
  }

  /** Another ship has another cabin. True when it was built anew. */
  setShip(id: ShipId): boolean {
    if (id === this.id) return false;
    this.drop();
    this.id = id;
    const d = (this.deck = SHUTTLE_DECKS[id]());
    this.cabin = new Cabin(id, d.c1, d.c2, d.shell.color.getHex(), this.mats);
    d.settle();
    this.cabin.deck.settle();
    this.told = { id: null, lines: null };
    this.arrange();
    return true;
  }
  private drop(): void {
    if (!this.id) return;
    this.cabin.dispose();
    dropDeck(this.deck.cab, this.deck.light, this.cabin.deck.cab, this.cabin.deck.light);
  }

  /** Sets the seated eye's world position and the cabin's facing (the lander's yaw; straight ahead is that yaw's forward). */
  place(at: Vec3, yaw: number, turn?: THREE.Quaternion): void {
    this.at.x = at.x;
    this.at.y = at.y;
    this.at.z = at.z;
    this.yaw = yaw;
    // Flying, the cabin leans with the ship (`turn`, its yaw included); standing, its floor is level.
    if (turn) this.turn.copy(turn);
    else this.turn.setFromAxisAngle(this.up, yaw);
  }

  /** The camera's position when seated. */
  seatEye(): Vec3 {
    return { ...this.at };
  }

  /** Inside: the cabin with all in it; from outside only the instruments; null: nothing. */
  show(mode: 'in' | 'out' | null): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.arrange();
  }
  private arrange(): void {
    const { deck: d, cabin: c } = this, out = this.mode === 'out';
    if (out) d.light.position.set(...OUT.at);
    else d.light.position.set(0, 0, 0);
    this.view.set(out ? [] : [d.cab, c.deck.cab], out ? [d.light] : [d.light, c.deck.light], d.c1);
  }

  /** The exact figures of one of the things; the first line is its name. */
  draw(id: ScreenId, lines: readonly ScreenLine[]): void {
    this.lines[id] = lines;
  }

  /** The nearest thing a world ray meets, or null (also while you are not in the cabin). */
  pick(origin: Vec3, dir: Vec3): ScreenId | null {
    if (this.mode !== 'in' || !this.id) return null;
    return pickThing(this.id, toCabin(origin, this.at, this.yaw), toCabin(dir, { x: 0, y: 0, z: 0 }, this.yaw));
  }

  /** The world eye, yaw and pitch of the camera looking closely at a thing. */
  focusPose(id: ScreenId): { eye: Vec3; yaw: number; pitch: number } {
    return focusPose(this.id!, id, this.at, this.yaw);
  }

  /** What everything shows; `focus`: the thing looked at closely, and how far you are there. */
  update(down: DownSeen, cabin: CabinSeen, focus: ScreenId | null, k: number, dt: number): void {
    if (!this.mode) return;
    this.deck.update(down, dt);
    if (this.mode !== 'in') return;
    this.cabin.update(cabin, dt);
    const lines = focus ? this.lines[focus] ?? null : null, same = this.told.id === focus && this.told.lines === lines;
    this.cabin.tell(focus, same ? null : lines, k);
    this.told = { id: focus, lines };
  }

  /** Compiles what is drawn inside, which has all that is drawn outside, before it is first seen. */
  warm(r: THREE.WebGLRenderer): void {
    this.view.warm(r, this.cam);
  }

  /** Draws it over the picture that `main` saw. `lit.sun` is the way to the sun in the world. */
  render(r: THREE.WebGLRenderer, main: THREE.PerspectiveCamera, lit: Readonly<Lit>, dt: number): void {
    if (!this.mode) return;
    const c = this.cam;
    c.fov = this.mode === 'in' ? main.fov : OUT.fov;
    c.aspect = main.aspect;
    this.back.copy(this.turn).invert();
    if (this.mode === 'in') {
      c.position.copy(main.position).sub(this.at as THREE.Vector3).applyQuaternion(this.back);
      c.quaternion.copy(this.back).multiply(main.quaternion);
    } else {
      c.position.set(0, 0, 0);
      c.quaternion.identity();
    }
    c.updateProjectionMatrix();
    this.sunIn.day = lit.day;
    this.sunIn.glow = lit.glow;
    this.sunIn.sun.copy(lit.sun).applyQuaternion(this.back);
    this.view.draw(r, c, this.sunIn, dt);
  }
  private readonly sunIn: Lit = { day: 0, sun: new THREE.Vector3(), glow: true };

  dispose(): void {
    this.drop();
    this.view.dispose();
    this.mode = null;
  }
}
