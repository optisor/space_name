import type * as THREE from 'three';
import { BUILD_KINDS, type BuildKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { aimGround, dirFacing, hatchYaw, plan, planHatch, type Base, type HatchEnv, type HatchPlacement, type PlaceEnv, type Placement } from './base';
import { MODULE_KEY } from './baseView';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import { buildHatch, buildModule, ghostMaterial, paintGhost, setLegs, type ModuleModel } from './moduleModels';
import type { Solidity } from './player';
import type { Cell } from './rooms';

const B = T.base;
const STEP = (B.turnStep * Math.PI) / 180;
const QUARTER = Math.PI / 2;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/** A yaw held to the wheel's steps. */
export const snapYaw = (yaw: number): number => Math.round(yaw / STEP) * STEP;

export type BuildPlacement = Placement | HatchPlacement;
/** What the ghost needs: the machines' placing world, the hatches', and the cell a block would go into where you aim. */
export interface BuildEnv { place: PlaceEnv; hatch: HatchEnv; aimCell: () => Cell | null }

/**
 * Build mode (base part 1b, 5): the machine or hatch chosen from the strip, the ghost's turn, and the ghost standing
 * where you aim (a machine on its legs, a hatch in the aimed cell), green or red with the reason. The ghost is one model
 * painted in one see-through material, in the scene from the start of a visit (shown until the shaders are warmed) and
 * rebuilt only when the kind changes.
 */
export class BuildMode {
  open = false;
  chosen = 0;
  yaw = 0;
  placement: BuildPlacement | null = null;
  private readonly material = ghostMaterial();
  private ghostKind: Exclude<BuildKind, 'belt'> = 'solar';
  private ghost: { root: THREE.Object3D; model: ModuleModel | null };
  private since = Infinity;
  private readonly last = { x: NaN, y: NaN, z: NaN, yaw: NaN, kind: '', rev: -1 };

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {
    this.ghost = this.makeGhost(this.ghostKind);
  }

  get kind(): BuildKind {
    return BUILD_KINDS[this.chosen];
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

  /** 1 to 5, or a click on the strip; false for no such kind. */
  choose(i: number): boolean {
    if (!Number.isInteger(i) || i < 0 || i >= BUILD_KINDS.length) return false;
    this.chosen = i;
    return true;
  }

  /** Makes the next update work the placement out again whatever changed: before a click places, and after. */
  recheck(): void {
    this.since = Infinity;
  }

  /** The wheel: one step either way; a hatch a quarter turn, from the nearest quarter. */
  turn(step: number): void {
    if (!step) return;
    const s = Math.sign(step);
    this.yaw = this.kind === 'hatch' ? Math.round(this.yaw / QUARTER) * QUARTER + s * QUARTER : snapYaw(this.yaw + s * STEP);
  }

  /**
   * Each frame while open: a machine aims up to `reach` along the view against `solid`, a hatch at the cell in front of
   * the aimed face; the placement is worked out again when the aim, the kind, the turn or the base changed, or
   * `recheck` passed, and the ghost follows it.
   */
  update(dt: number, base: Base, eye: Vec3, dir: Vec3, solid: Solidity, env: BuildEnv): BuildPlacement | null {
    if (!this.open) return null;
    this.since += dt;
    const kind = this.kind;
    // Belts are not aimed or ghosted yet.
    if (kind === 'belt') {
      this.placement = null;
      this.hide();
      this.last.rev = -1;
      return null;
    }
    const hit: Vec3 | null = kind === 'hatch' ? env.aimCell() : aimGround(solid, eye, dir, B.reach);
    if (!hit) {
      this.placement = null;
      this.hide();
      this.last.rev = -1;
      return null;
    }
    const l = this.last;
    const moved = Math.hypot(hit.x - l.x, hit.y - l.y, hit.z - l.z) > 0.05;
    if (moved || this.yaw !== l.yaw || kind !== l.kind || base.revision !== l.rev || this.since >= B.recheck) {
      this.since = 0;
      l.x = hit.x;
      l.y = hit.y;
      l.z = hit.z;
      l.yaw = this.yaw;
      l.kind = kind;
      l.rev = base.revision;
      this.placement = kind === 'hatch' ? planHatch(base, hit, dirFacing(this.yaw), env.hatch) : plan(base, kind, hit, this.yaw, env.place);
      this.show(this.placement);
    }
    return this.placement;
  }

  dispose(): void {
    this.detach(this.ghost.root);
    disposeGeometry(this.ghost.root);
    this.material.dispose();
  }

  private show(p: BuildPlacement): void {
    const kind: BuildKind = p.kind;
    if (this.ghostKind !== kind) {
      this.detach(this.ghost.root);
      disposeGeometry(this.ghost.root);
      this.ghostKind = kind;
      this.ghost = this.makeGhost(kind);
    }
    const g = this.ghost;
    if (p.kind === 'hatch') {
      g.root.position.set(p.x + 0.5, p.y, p.z + 0.5);
      g.root.rotation.y = hatchYaw(p.dir);
    } else {
      g.root.position.set(p.x, p.y, p.z);
      g.root.rotation.y = p.yaw;
      if (g.model) setLegs(g.model, p.legs);
    }
    g.root.visible = true;
    this.material.color.setHex(p.why ? B.ghostBad : B.ghostOk);
  }

  private makeGhost(kind: Exclude<BuildKind, 'belt'>): { root: THREE.Object3D; model: ModuleModel | null } {
    const g = kind === 'hatch' ? { root: buildHatch(this.mats).root, model: null } : (() => {
      const m = buildModule(kind, this.mats);
      return { root: m.root, model: m };
    })();
    paintGhost(g, this.material);
    this.add(g.root, MODULE_KEY);
    return g;
  }
}
