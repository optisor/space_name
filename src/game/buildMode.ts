import type * as THREE from 'three';
import { BUILD_KINDS, type BuildKind } from '../data/modules';
import { NO_VENT } from '../decor/build';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import {
  NEW_NODE, TOO_FULL, accessPoint, aimGround, liftSocket, polePoint, wirePoint, dirFacing, hatchYaw, pieceKind, plan, planBelt, planHatch, pickPieceT, inSight, planLamp, planLift, planPole, planSolar, planUpBelt, type Base, type BeltEnv, type BeltPlacement, type Dir, type HatchEnv,
  type HatchPlacement, type LampPlacement, type LiftEnv, type LiftPlacement, type Piece, type PlaceEnv, type Placement, type PolePlacement, type RailPlacement, type PowerEnv,
} from './base';
import { MODULE_KEY, wireLines, writeWire } from './baseView';
import { buildBeltMetre, buildFork, buildUpBeltMetre } from './beltView';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import { writeCable } from './solarRows';
import { liftTop } from './lift';
import { buildRailSection } from './yardModel';
import {
  buildHatch, buildLiftGhost, buildModule, buildPadGhost, buildPole, buildPoleLamp, buildWallLamp, ghostMaterial, ghostWireMaterial, mountOn, paintGhost, setLegs, setScreenShown, type ModuleModel,
} from './moduleModels';
import type { Solidity } from './player';
import type { Cell } from './rooms';
import { SECTION, SMALL_YARD, isYard, specOf, type YardSpec } from './yard';
import { toWorld } from './yardPlace';
import { planRail, planYard, snapYard, type YardEnv, type YardPlacement } from './yardPlan';

const B = T.base;
const STEP = (B.turnStep * Math.PI) / 180;
const QUARTER = Math.PI / 2;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/** A yaw held to the wheel's steps. */
export const snapYaw = (yaw: number): number => Math.round(yaw / STEP) * STEP;

export type BuildPlacement = Placement | RailPlacement | HatchPlacement | BeltPlacement | PolePlacement | LampPlacement | LiftPlacement;
/** Which ghost model a placement needs: a bracket's differs from a floor pole's. */
type GhostKind = BuildKind | 'bracket';
/** A ghost: its model, a machine's legs and body, and a lift's run (scaled up its shaft) and tower (lifted to its top). */
interface Ghost { root: THREE.Object3D; model: ModuleModel | null; pad?: ReturnType<typeof buildPadGhost>; run?: THREE.Object3D; tower?: THREE.Object3D }
/** The most planned wires a ghost shows. */
const GHOST_WIRES = 16;

/** Where a placement's planned wires start: a pole's wire point, a source's access point, a lift's socket; else null. */
function plannedWirePoint(p: BuildPlacement): Vec3 | null {
  if (p.kind === 'lift') return liftSocket(p);
  if (p.kind === 'pole') return polePoint(p);
  return 'legs' in p && p.wires ? accessPoint(p) : null;
}
/**
 * What the ghost needs: the machines' placing world, the hatches', the belts'; the cell in front of the aimed face (a
 * hatch's), and the cell a block would go into where you aim (a belt's: the aimed partial ground itself, as a block
 * would replace it); a lift's world (left out, no lift is planned), laid from that same cell, the floor cell aimed at.
 */
export interface BuildEnv {
  place: PlaceEnv; hatch: HatchEnv; belt: BeltEnv; power: PowerEnv; lift?: LiftEnv;
  aimCell: () => Cell | null; beltCell: () => Cell | null; upBeltCell?: () => Cell | null;
  /** Why decor refuses a placement the base allows (surface decor design, 9), or null. */
  decor?: (p: BuildPlacement) => string | null;
  /** The middle of the untapped vent a vent tap aimed at `at` snaps onto, or null (design, 8). */
  vent?: (at: Vec3) => Vec3 | null;
  /** How a storage yard's pad reads a cell (left out, no yard is planned level). */
  padCell?: YardEnv['cell'];
}

/**
 * A belt metre in a cell, or where its ground is too full for one, in the cell above standing on that ground when that
 * one can be laid (conveyor belts, 1); else the refusal for the aimed cell.
 */
function beltOrAbove(base: Base, cell: Cell, dir: Dir, env: BeltEnv, fork: boolean): BeltPlacement {
  const p = planBelt(base, cell, dir, env, fork);
  if (p.why !== TOO_FULL) return p;
  const up = planBelt(base, { x: cell.x, y: cell.y + 1, z: cell.z }, dir, env, fork);
  return up.why ? p : up;
}

/**
 * A pole or lamp in a cell, or where that cell is partial ground and the piece is refused there (the ground fills its
 * middle), in the cell above with that ground counting as its floor, when it can go there; else the aimed cell's refusal.
 */
function powerOrAbove<P extends { why: string | null }>(cell: Cell, env: BuildEnv, planAt: (c: Cell, e: PowerEnv) => P): P {
  const p = planAt(cell, env.power);
  if (!p.why || (env.belt.floorAt?.(cell) ?? null) === null) return p;
  const open = env.power.open;
  const fill: PowerEnv = { ...env.power, open: (x, y, z) => !(x === cell.x && y === cell.y && z === cell.z) && open(x, y, z) };
  const up = planAt({ x: cell.x, y: cell.y + 1, z: cell.z }, fill);
  return up.why ? p : up;
}

/**
 * The cell an upright belt aims at: the cell of an upright metre the view meets before the ground (so the next one
 * goes on top of it), else the ground's cell (`ground`, where a block would go). `groundDist` is how far along the
 * view the ground is met (Infinity when not): the metre wins only when the view enters it no farther than that.
 */
export function aimUpBeltCell(base: Base, eye: Vec3, dir: Vec3, reach: number, ground: Cell | null, groundDist: number): Cell | null {
  const hit = pickPieceT(base, eye, dir, reach);
  if (!hit || hit.piece.kind !== 'belt' || !hit.piece.belt.up || !inSight(hit.t, groundDist)) return ground;
  const b = hit.piece.belt;
  return { x: b.x, y: b.y, z: b.z };
}

/**
 * The middle of a storage yard's pad for an aimed point: the pad lies away from you from the aimed cell, the middle of
 * its near edge, at that cell's level, so you see all of it and don't stand on it. Where the middle of its frame goes.
 */
export function padAhead(aim: Vec3, dir: Vec3, s: YardSpec = SMALL_YARD, yaw = 0): Vec3 {
  const at = { x: 0, y: 0, z: 0, yaw }, a = toWorld(at, -s.half, 0, s.z0), b = toWorld(at, s.half, 0, s.z1);
  /** Along the way you look, its near edge on the aim; across it, its middle. */
  const put = (lo: number, hi: number, d: number, along: boolean): number => (!along ? -Math.round((lo + hi) / 2) : d > 0 ? -lo : -hi);
  const x = Math.abs(dir.x) > Math.abs(dir.z);
  return {
    x: aim.x + put(Math.min(a.x, b.x), Math.max(a.x, b.x), dir.x, x), y: aim.y, z: aim.z + put(Math.min(a.z, b.z), Math.max(a.z, b.z), dir.z, !x),
  };
}

/** A belt metre's direction from the build yaw: the way you face (the view's yaw turns −z, its heading being yaw + π). */
export const beltDir = (yaw: number): Dir => dirFacing(yaw + Math.PI);

/**
 * The build yaw a piece stood at, so its ghost is turned as it stood (edit and big lift, 3): a machine's own yaw, a
 * hatch's facing, a belt metre's carrying way (the opposite of `beltDir`'s heading), 0 for the rest.
 */
export function pieceYaw(p: Piece): number {
  if (p.kind === 'module') return p.module.yaw;
  if (p.kind === 'hatch') return hatchYaw(p.hatch.dir);
  if (p.kind === 'belt') return hatchYaw(((p.belt.dir + 2) % 4) as Dir);
  return 0;
}

/**
 * Build mode (base part 1b, 5): the machine, hatch or belt chosen on the build bar, the ghost's turn, and the ghost
 * standing where you aim (a machine on its legs, a hatch or a belt metre in the aimed cell), green or red with the
 * reason. The ghost is one model painted in one see-through material, in the scene from the start of a visit (shown
 * until the shaders are warmed) and rebuilt only when the kind changes.
 */
export class BuildMode {
  open = false;
  chosen = 0;
  yaw = 0;
  /** The kind of the piece being moved (edit and big lift, 3), planned in place of the chosen kind; null when none. */
  moving: BuildKind | null = null;
  /** The ghost's turn before the move, given back when it ends. */
  private yawBefore = 0;
  placement: BuildPlacement | null = null;
  private readonly material = ghostMaterial();
  /** The wires the placement would make (lift power tower), in the ghost's colours, drawn as the base's wires hang. */
  readonly wires = wireLines(GHOST_WIRES + 1, ghostWireMaterial());
  private ghostKind: GhostKind = 'solar';
  /** How many rail sections a crane's ghost has. */
  private ghostRails = 0;
  private ghost: Ghost;
  private since = Infinity;
  private readonly last = { x: NaN, y: NaN, z: NaN, yaw: NaN, kind: '', rev: -1 };

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {
    this.ghost = this.makeGhost(this.ghostKind);
    // In the scene (shown, empty) from the start too, so its material compiles while the shaders warm.
    add(this.wires, MODULE_KEY);
  }

  get kind(): BuildKind {
    return this.moving ?? BUILD_KINDS[this.chosen];
  }

  /** B: opens with the ghost turned to the view, in wheel steps. */
  start(viewYaw: number): void {
    this.open = true;
    this.yaw = snapYaw(viewYaw);
    this.placement = null;
    this.last.rev = -1;
  }

  close(): void {
    this.endMove();
    this.open = false;
    this.placement = null;
    this.hide();
  }

  /** M: the ghost becomes the picked-up piece, of its kind and turned as it stood, planned by the same planners. */
  startMove(p: Piece): void {
    if (!this.moving) this.yawBefore = this.yaw;
    this.moving = pieceKind(p);
    this.yaw = pieceYaw(p);
    this.placement = null;
    this.last.rev = -1;
    this.recheck();
  }

  /** The move ended (set down or put back): the chosen kind and its turn again. */
  endMove(): void {
    if (!this.moving) return;
    this.moving = null;
    this.yaw = this.yawBefore;
    this.placement = null;
    this.last.rev = -1;
    this.recheck();
    this.hide();
  }

  hide(): void {
    this.ghost.root.visible = false;
    this.wires.visible = false;
  }

  /** Choose the kind at this index of BUILD_KINDS; false for no such kind. */
  choose(i: number): boolean {
    if (!Number.isInteger(i) || i < 0 || i >= BUILD_KINDS.length) return false;
    this.chosen = i;
    return true;
  }

  /** Makes the next update work the placement out again whatever changed: before a click places, and after. */
  recheck(): void {
    this.since = Infinity;
  }

  /** The wheel (or R): one step either way; a hatch or a belt a quarter turn, from the nearest quarter. */
  turn(step: number): void {
    if (!step) return;
    const s = Math.sign(step);
    this.yaw = this.kind === 'hatch' || this.kind === 'belt' || this.kind === 'fork' || this.kind === 'upbelt' || isYard(this.kind) || this.kind === 'rail' ? Math.round(this.yaw / QUARTER) * QUARTER + s * QUARTER : snapYaw(this.yaw + s * STEP);
  }

  /**
   * Each frame while open: a machine aims up to `reach` along the view against `solid`, a hatch at the cell in front of
   * the aimed face, a belt metre at the cell a block would go into, pointing the way you face, a pole or a lamp at that
   * cell too (planPole / planLamp, which choose a floor pole or a bracket, and the side it is fixed to), a lift from that
   * cell as its floor cell, its ghost the whole run (planLift), a solar array snapped into a row's slot when aimed
   * near its end (planSolar); the placement is worked
   * out again when the aim, the kind, the turn or the base changed, or `recheck` passed, and the ghost follows it.
   */
  update(dt: number, base: Base, eye: Vec3, dir: Vec3, solid: Solidity, env: BuildEnv): BuildPlacement | null {
    if (!this.open) return null;
    this.since += dt;
    const kind = this.kind;
    const isLift = kind === 'lift' || kind === 'biglift';
    const inCell = isLift || kind === 'belt' || kind === 'fork' || kind === 'upbelt' || kind === 'pole' || kind === 'lamp' || kind === 'polelamp';
    let hit: Vec3 | null = kind === 'hatch' ? env.aimCell() : kind === 'upbelt' && env.upBeltCell ? env.upBeltCell() : inCell ? env.beltCell() : aimGround(solid, eye, dir, B.reach);
    // Aiming at an upright metre, an upright belt goes on top of it.
    if (hit && kind === 'upbelt' && base.beltAt(hit.x, hit.y, hit.z)?.up) hit = { x: hit.x, y: hit.y + 1, z: hit.z };
    if (!hit || (isLift && !env.lift)) {
      this.placement = null;
      this.hide();
      this.last.rev = -1;
      return null;
    }
    // A yard is planned again only when the aim reaches another cell: it reads the ground under its whole pad.
    const moves = base.moving?.piece, rails = moves?.kind === 'module' ? moves.module.rails : undefined;
    if (isYard(kind)) hit = snapYard(padAhead(hit, dir, specOf({ kind, rails }), this.yaw), this.yaw);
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
      // A vent tap snaps onto the untapped vent near the aim, and stands nowhere else (surface decor design, 8).
      if (kind === 'venttap') {
        const v = env.vent?.(hit) ?? null;
        if (!v) {
          this.placement = { ...plan(base, kind, hit, this.yaw, env.place), why: NO_VENT };
          this.show(this.placement, base);
          return this.placement;
        }
        hit = v;
      }
      this.placement = kind === 'hatch' ? planHatch(base, hit, dirFacing(this.yaw), env.hatch)
        : kind === 'belt' || kind === 'fork' ? beltOrAbove(base, hit, beltDir(this.yaw), env.belt, kind === 'fork')
        : kind === 'upbelt' ? planUpBelt(base, hit, beltDir(this.yaw), env.belt)
        : kind === 'pole' ? powerOrAbove(hit, env, (c, e) => planPole(base, c, e))
        : kind === 'lamp' || kind === 'polelamp' ? powerOrAbove(hit, env, (c, e) => planLamp(base, kind, c, e))
        // A big lift's 2 × 2 lies away from you from the aimed cell (edit and big lift, 4).
        : isLift ? planLift(base, hit, env.lift!, kind === 'biglift' ? 2 : 1, dir)
        // A solar array near a row's end snaps into line (solar rows), built or moved.
        : kind === 'solar' ? planSolar(base, hit, this.yaw, env.place)
        // A storage yard on its pad, in quarter turns (storage yard design).
        : isYard(kind) ? planYard(base, hit, this.yaw, this.yardOf(env), kind, rails)
        // A rail section against a crane's far end.
        : kind === 'rail' ? planRail(base, hit, this.yaw, this.yardOf(env))
        : plan(base, kind, hit, this.yaw, env.place);
      if (this.placement && !this.placement.why && env.decor) {
        const why = env.decor(this.placement);
        if (why) this.placement = { ...this.placement, why } as BuildPlacement;
      }
      this.show(this.placement, base);
    }
    return this.placement;
  }

  private yardOf(env: BuildEnv): YardEnv {
    return { ...env.place, cell: env.padCell ?? (() => 'unknown') };
  }

  dispose(): void {
    this.freeGhost();
    this.material.dispose();
    this.detach(this.wires);
    this.wires.geometry.dispose();
    this.wires.material.dispose();
  }

  private show(p: BuildPlacement, base: Base): void {
    const kind: GhostKind = p.kind === 'pole' && p.bracket ? 'bracket' : p.kind === 'belt' && p.up ? 'upbelt' : p.kind === 'belt' && p.fork ? 'fork'
      : p.kind === 'lift' && p.size === 2 ? 'biglift' : p.kind;
    const rails = 'legs' in p ? p.rails?.length ?? 0 : 0;
    if (this.ghostKind !== kind || this.ghostRails !== rails) {
      this.freeGhost();
      this.ghostKind = kind;
      this.ghostRails = rails;
      this.ghost = this.makeGhost(kind, rails);
    }
    const g = this.ghost;
    g.root.scale.set(1, 1, 1);
    if (p.kind === 'lift') {
      // The whole run: the 1 m rails of its size (a big lift's at its 2 × 2's outer corners) stretched from the bottom
      // cells' floor to the top of the cage's room; the power tower, unscaled, on the planned top stop's floor.
      g.root.position.set(p.x + p.size / 2, p.y0, p.z + p.size / 2);
      g.root.quaternion.identity();
      g.run!.scale.set(1, liftTop(p) + 1 - p.y0, 1);
      g.tower!.position.y = p.y1 - p.y0;
    } else if (p.kind === 'hatch' || p.kind === 'belt') {
      // (An upright metre's placement is a belt's, with `up`.)
      // A belt metre's ghost rests on its floor.
      g.root.position.set(p.x + 0.5, p.y + (p.kind === 'belt' ? p.floor : 0), p.z + 0.5);
      g.root.rotation.y = hatchYaw(p.dir);
    } else if ('face' in p) {
      // A floor pole and a pole lamp stand on their cell's floor; a bracket and a wall lamp hang at its middle, turned
      // to the side they are fixed to.
      const hangs = p.kind === 'lamp' || (p.kind === 'pole' && p.bracket);
      g.root.position.set(p.x + 0.5, p.y + (hangs ? 0.5 : 0), p.z + 0.5);
      if (hangs) mountOn(g.root, p.face);
      else g.root.quaternion.identity();
    } else {
      g.root.position.set(p.x, p.y, p.z);
      g.root.rotation.y = p.yaw;
      if (g.model) {
        if ('legs' in p) setLegs(g.model, p.legs);
        // A panel joining a row is never its first.
        setScreenShown(g.model, p.kind !== 'solar' || !('next' in p) || p.next === undefined);
      }
    }
    if (g.pad && 'pad' in p) (p as YardPlacement | RailPlacement).pad.forEach((look, i) => (g.pad!.cells[i].material = g.pad!.looks[look]));
    g.root.visible = true;
    this.material.color.setHex(p.why ? B.ghostBad : B.ghostOk);
    this.showWires(p, base);
  }

  /**
   * The wires a green placement would make (lift power tower), each from its wire point to the node's, hanging as the
   * base's wires do; none for a red one or a piece that makes none.
   */
  private showWires(p: BuildPlacement, base: Base): void {
    const lines = this.wires, pos = lines.geometry.getAttribute('position'), arr = pos.array as Float32Array;
    const wires = !p.why && 'wires' in p ? p.wires : undefined, from = wires ? plannedWirePoint(p) : null;
    let k = 0, drawn = 0;
    if (wires && from) {
      for (const w of wires) {
        if (drawn >= GHOST_WIRES) break;
        const to = wirePoint(base, w.a === NEW_NODE ? w.b : w.a);
        if (!to) continue;
        k = writeWire(arr, k, from, to);
        drawn++;
      }
    }
    // A snapped solar array's cable to the panel it touches (solar rows), in the ghost's green.
    if (!p.why && 'legs' in p && p.next !== undefined) {
      const nb = base.get(p.next);
      if (nb) k = writeCable(arr, k, nb, { id: NEW_NODE, x: p.x, y: p.y, z: p.z, yaw: p.yaw, legs: p.legs });
    }
    pos.needsUpdate = true;
    lines.geometry.setDrawRange(0, k / 3);
    lines.visible = k > 0;
  }

  private freeGhost(): void {
    this.detach(this.ghost.root);
    disposeGeometry(this.ghost.root);
    for (const m of this.ghost.pad?.looks ?? []) m.dispose();
  }

  private makeGhost(kind: GhostKind, rails = 0): Ghost {
    const g: Ghost = kind === 'hatch' ? { root: buildHatch(this.mats).root, model: null } : kind === 'belt' ? { root: buildBeltMetre(this.mats), model: null }
      : kind === 'fork' ? { root: buildFork(this.mats), model: null }
      : kind === 'upbelt' ? { root: buildUpBeltMetre(this.mats), model: null }
      : kind === 'pole' || kind === 'bracket' ? { root: buildPole(this.mats, kind === 'bracket').root, model: null }
      : kind === 'lamp' ? { root: buildWallLamp(this.mats).root, model: null }
      : kind === 'polelamp' ? { root: buildPoleLamp(this.mats).root, model: null }
      : kind === 'lift' || kind === 'biglift' ? { ...buildLiftGhost(this.mats, kind === 'biglift' ? 2 : 1), model: null } : (() => {
      if (kind === 'rail') return { root: buildRailSection(this.mats), model: null };
      const m = buildModule(kind, this.mats, undefined, rails);
      return { root: m.root, model: m };
    })();
    paintGhost(g, this.material);
    const s = isYard(kind) ? specOf({ kind, rails: new Array<boolean>(rails).fill(true) }) : null;
    if (s || kind === 'rail') g.root.add((g.pad = buildPadGhost(s ?? { half: specOf({ kind: 'railcrane' }).half, z0: 1 - SECTION, z1: 0 })).root);
    this.add(g.root, MODULE_KEY);
    return g;
  }
}
