import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { buildArm, type ArmModel } from './armModel';
import { MODULE_KEY } from './baseView';
import { disposeGeometry, part, type ModelMaterials } from './itemModels';

const BU = T.base.builder;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;
/** Colours: the orange-yellow body, trim, the darker hopper, the blue solar cells, the tray and the status light. */
const C = { body: 0xd9a441, trim: 0x5a6068, hopper: 0x8a6a2e, cell: 0x2f55a8, tray: 0x3a3e45, glow: 0x5dff8f } as const;

/**
 * The builder unit (base part 1b, 3): a box with a hopper on top, an output tray on the front, a small solar panel and
 * a status light, all inside its 2 × 1.6 × 1.4 m collision box. The origin is its floor's middle; the front is +z.
 */
export function buildBuilder(mats: ModelMaterials): THREE.Group {
  const g = new THREE.Group(), [w, h, d] = BU.size, bodyH = 1.1, bodyD = d - 0.3;
  part(new THREE.BoxGeometry(w, bodyH, bodyD), mats.get(C.body, { rough: 0.6 }), g, 0, bodyH / 2, -0.15);
  part(new THREE.BoxGeometry(w, 0.08, bodyD), mats.get(C.trim), g, 0, bodyH + 0.04, -0.15);
  part(new THREE.CylinderGeometry(0.5, 0.25, h - bodyH - 0.08, 4), mats.get(C.hopper, { metal: 0.4, rough: 0.5 }), g, -0.45, bodyH + 0.08 + (h - bodyH - 0.08) / 2, -0.2)
    .rotation.y = Math.PI / 4;
  const panel = part(new THREE.BoxGeometry(0.8, 0.04, 0.6), mats.get(C.cell, { metal: 0.15, rough: 0.35 }), g, 0.5, bodyH + 0.3, -0.2);
  panel.rotation.x = -0.35;
  part(new THREE.BoxGeometry(0.06, 0.25, 0.06), mats.get(C.trim), g, 0.5, bodyH + 0.16, -0.2);
  part(new THREE.BoxGeometry(1.0, 0.08, 0.28), mats.get(C.tray), g, 0, 0.45, d / 2 - 0.15);
  part(new THREE.BoxGeometry(0.16, 0.08, 0.02), mats.get(C.glow, { glow: true }), g, 0.7, bodyH - 0.15, d / 2 - 0.29);
  g.traverse((c) => {
    if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
  });
  return g;
}

/**
 * The builder unit in the scene. Its model goes in at the start of a visit, shown while the shaders warm so nothing
 * here compiles in play, then shown only once the lander has unloaded it; its arm with it (the session poses it).
 */
export class BuilderView {
  readonly model: THREE.Group;
  readonly arm: ArmModel;
  private warm = true;
  private placed = false;

  constructor(add: Add, private readonly detach: Detach, mats: ModelMaterials) {
    this.model = buildBuilder(mats);
    add(this.model, MODULE_KEY);
    // Its arm (machine arms design, 2) goes in now too, so its meshes are in the scene when the shaders warm.
    this.arm = buildArm(mats);
    add(this.arm.root, MODULE_KEY);
  }

  sync(b: { x: number; y: number; z: number; yaw: number } | null): void {
    this.placed = !!b;
    if (b) {
      this.model.position.set(b.x, b.y, b.z);
      this.model.rotation.y = b.yaw;
    }
    this.model.visible = this.warm || this.placed;
    this.arm.root.visible = this.model.visible;
  }

  warmed(): void {
    this.warm = false;
    this.model.visible = this.placed;
    this.arm.root.visible = this.model.visible;
  }

  dispose(): void {
    this.detach(this.model);
    disposeGeometry(this.model);
    this.detach(this.arm.root);
    disposeGeometry(this.arm.root);
  }
}
