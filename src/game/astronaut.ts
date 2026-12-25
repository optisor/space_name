import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { Look } from './equipment';
import { applyPose, buildFigure, disposeFigure, type Figure } from './figure';
import { DEAD, Gait, newJoints, poseJoints, type PoseInput } from './figurePose';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import { onKit } from '../people/kitNow';

type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;
/** Every figure goes in under one key, so its shared materials keep one shader program. */
const KEY = 'figure';

/** Where the player's figure stands and what it is doing this frame (the session fills one and reuses it). */
export interface FigureState {
  x: number; y: number; z: number; yaw: number; speed: number; onGround: boolean; jetting: boolean; firing: boolean; aim: number; time: number;
}

/** The player's figure in the shoulder view (equipment design, 6): rebuilt only when what it wears changes. */
export class Astronaut {
  figure: Figure | null = null;
  private key = '';
  private shown = true;
  /** Takes back the wait for the real people. */
  private off: (() => void) | null = null;
  private readonly gait = new Gait();
  private readonly joints = newJoints();
  private readonly pose: PoseInput = {
    time: 0, phase: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, right: false, left: false, dead: false,
  };

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {}

  get visible(): boolean {
    return this.shown;
  }

  set visible(v: boolean) {
    this.shown = v;
    if (this.figure) this.figure.root.visible = v;
  }

  setLook(look: Look): void {
    const key = JSON.stringify(look);
    if (key === this.key && this.figure) return;
    this.key = key;
    this.show(this.build(look));
    this.off ??= onKit(() => this.realBody());
  }

  /** A new figure, not shown yet (the old one stays until it is). */
  private build(look: Look): Figure {
    const f = buildFigure(look, this.mats);
    f.root.traverse((c) => {
      if (c instanceof THREE.Mesh) c.castShadow = true;
    });
    f.root.visible = this.shown;
    return f;
  }

  /** Shows a figure built in place of the old one, which is freed. */
  private show(f: Figure): void {
    this.drop();
    this.figure = f;
    this.add(f.root, KEY);
  }

  /** The real people have come: the same figure again with the real body, where and as it stood. */
  private realBody(): void {
    const old = this.figure;
    if (!old || old.rig) return;
    // Built before the old one goes: if it cannot be, the old one stays.
    const f = this.build(old.look);
    this.show(f);
    f.root.position.copy(old.root.position);
    f.root.rotation.copy(old.root.rotation);
    applyPose(f, this.joints);
  }

  update(dt: number, s: Readonly<FigureState>): void {
    const f = this.figure;
    if (!f) return;
    const p = this.pose;
    p.time = s.time;
    p.phase = this.gait.step(dt, s.onGround ? s.speed : 0);
    p.speed = s.speed;
    p.onGround = s.onGround;
    p.jetting = s.jetting;
    p.firing = s.firing;
    p.aim = s.aim;
    p.right = !!f.look.right;
    p.left = !!f.look.left;
    applyPose(f, poseJoints(p, this.joints));
    f.root.position.set(s.x, s.y, s.z);
    f.root.rotation.y = s.yaw;
  }

  /** The held laser's muzzle in the world; false with no laser in the right hand. */
  muzzle(out: THREE.Vector3): boolean {
    const m = this.figure?.muzzle;
    if (!m) return false;
    m.getWorldPosition(out);
    return true;
  }

  dispose(): void {
    this.off?.();
    this.off = null;
    this.drop();
    this.key = '';
  }

  private drop(): void {
    if (!this.figure) return;
    this.detach(this.figure.root);
    disposeFigure(this.figure);
    this.figure = null;
  }
}

/** The beacon's materials are basic, not standard, so they keep a shader key of their own. */
const BEACON_KEY = 'body-beacon';

/** Fallen crew (equipment design, 6 and 7): each lying in its kit where it fell, under a glowing column. */
export class BodyMarks {
  private marks: THREE.Object3D[] = [];
  /** The figures among the marks, by their root (freed with their real bodies). */
  private readonly figures = new Map<THREE.Object3D, Figure>();
  /** What is drawn, to draw it again when the real people come; and what takes back that wait. */
  private last: Parameters<BodyMarks['set']> = [[], null];
  private off: (() => void) | null = null;
  private readonly column = new THREE.MeshBasicMaterial({ color: 0xff6a3d, transparent: true, opacity: 0.45, depthWrite: false });
  private readonly lamp = new THREE.MeshBasicMaterial({ color: 0xff8a5c });

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {}

  /** Redraws every body; x, y, z are the ground under it. */
  set(bodies: readonly { x: number; y: number; z: number; look: Look; onMule: boolean }[], bed: THREE.Object3D | null): void {
    this.clear();
    this.last = [bodies, bed];
    const H = T.onFoot.bodyBeacon;
    for (const b of bodies) {
      if (b.onMule && !bed) continue;
      const f = buildFigure(b.look, this.mats);
      this.figures.set(f.root, f);
      applyPose(f, DEAD);
      if (b.onMule) {
        // The lying figure spans the bed, head toward the back; no column or lamp.
        f.root.position.set(0, 0, -0.9);
        this.add(f.root, KEY);
        bed!.add(f.root);
        this.marks.push(f.root);
        continue;
      }
      f.root.position.set(b.x, b.y, b.z);
      this.add(f.root, KEY);
      const beacon = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, H, 6, 1, true), this.column);
      col.position.y = H / 2;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), this.lamp);
      lamp.position.y = 0.6;
      beacon.add(col, lamp);
      beacon.position.set(b.x, b.y, b.z);
      this.add(beacon, BEACON_KEY);
      this.marks.push(f.root, beacon);
    }
    this.off ??= onKit(() => {
      if ([...this.figures.values()].some((f) => !f.rig)) this.set(...this.last);
    });
  }

  dispose(): void {
    this.off?.();
    this.off = null;
    this.clear();
    this.column.dispose();
    this.lamp.dispose();
  }

  private clear(): void {
    for (const g of this.marks) {
      this.detach(g);
      const f = this.figures.get(g);
      if (f) disposeFigure(f);
      else disposeGeometry(g);
    }
    this.marks = [];
    this.figures.clear();
  }
}
