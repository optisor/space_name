import type * as THREE from 'three';
import { MODULE_KINDS, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { aimGround, plan, type Base, type PlaceEnv, type Placement } from './base';
import { MODULE_KEY } from './baseView';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import { buildModule, ghostMaterial, paintGhost, setLegs, type ModuleModel } from './moduleModels';
import type { Solidity } from './player';

const B = T.base;
const STEP = (B.turnStep * Math.PI) / 180;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/** A yaw held to the wheel's steps. */
export const snapYaw = (yaw: number): number => Math.round(yaw / STEP) * STEP;

/**
 * Build mode (base design, 5): the module chosen from the strip, the ghost's turn, and the ghost standing where you
 * aim, green or red with the placement's reason. The ghost is one model painted in one see-through material, in the
 * scene from the start of a visit (shown until the shaders are warmed) and rebuilt only when the module changes.
 */
export class BuildMode {
  open = false;
  chosen = 0;
  yaw = 0;
  /** The last placement worked out; null while nothing is aimed at. */
  placement: Placement | null = null;
  private readonly material = ghostMaterial();
  private ghostKind: ModuleKind = MODULE_KINDS[0];
  private ghost: ModuleModel;
  private since = Infinity;
  private readonly last = { x: NaN, y: NaN, z: NaN, yaw: NaN, kind: '', rev: -1 };

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {
    this.ghost = this.makeGhost(this.ghostKind);
  }

  get kind(): ModuleKind {
    return MODULE_KINDS[this.chosen];
  }

  /** B: opens with the ghost turned to the view, in wheel steps. */
  start(viewYaw: number): void {
    this.open = true;
    this.yaw = snapYaw(viewYaw);
    this.placement = null;
    this.last.rev = -1;
  }

  close(): void {
    this.open = false;
    this.placement = null;
    this.hide();
  }

  hide(): void {
    this.ghost.root.visible = false;
  }

  /** 1 to 6, or a click on the strip; false for no such module. */
  choose(i: number): boolean {
    if (!Number.isInteger(i) || i < 0 || i >= MODULE_KINDS.length) return false;
    this.chosen = i;
    return true;
  }

  /** Makes the next update work the placement out again whatever changed: before a click builds, and after. */
  recheck(): void {
    this.since = Infinity;
  }

  /** The wheel: one step either way. */
  turn(step: number): void {
    if (step) this.yaw = snapYaw(this.yaw + Math.sign(step) * STEP);
  }

  /**
   * Each frame while open: aims up to `reach` along the view against `solid` (the world with the base), works the
   * placement out again when the aim moved, the module, turn or base changed, or `recheck` passed, and shows the ghost.
   */
  update(dt: number, base: Base, eye: Vec3, dir: Vec3, solid: Solidity, env: PlaceEnv): Placement | null {
    if (!this.open) return null;
    this.since += dt;
    const hit = aimGround(solid, eye, dir, B.reach);
    if (!hit) {
      this.placement = null;
      this.hide();
      this.last.rev = -1;
      return null;
    }
    const l = this.last, kind = this.kind;
    const moved = Math.hypot(hit.x - l.x, hit.y - l.y, hit.z - l.z) > 0.05;
    if (moved || this.yaw !== l.yaw || kind !== l.kind || base.revision !== l.rev || this.since >= B.recheck) {
      this.since = 0;
      l.x = hit.x;
      l.y = hit.y;
      l.z = hit.z;
      l.yaw = this.yaw;
      l.kind = kind;
      l.rev = base.revision;
      this.placement = plan(base, kind, hit, this.yaw, env);
      this.show(this.placement);
    }
    return this.placement;
  }

  dispose(): void {
    this.detach(this.ghost.root);
    disposeGeometry(this.ghost.root);
    this.material.dispose();
  }

  private show(p: Placement): void {
    if (this.ghostKind !== p.kind) {
      this.detach(this.ghost.root);
      disposeGeometry(this.ghost.root);
      this.ghostKind = p.kind;
      this.ghost = this.makeGhost(p.kind);
    }
    const g = this.ghost;
    g.root.position.set(p.x, p.y, p.z);
    g.root.rotation.y = p.yaw;
    setLegs(g, p.legs);
    g.root.visible = true;
    this.material.color.setHex(p.why ? B.ghostBad : B.ghostOk);
  }

  private makeGhost(kind: ModuleKind): ModuleModel {
    const m = buildModule(kind, this.mats);
    paintGhost(m, this.material);
    this.add(m.root, MODULE_KEY);
    return m;
  }
}
