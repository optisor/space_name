import { MODULES, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { liftSides, towerTop, type StopOpening } from './lift';
import { inSight, pickPieceT, rayBox, turn, type Base, type Box } from './base';
import type { ScreenKind } from './pieceSettings';
import type { Vec3 } from '../voxel/solidity';
import { SMALL_YARD, specOf } from './yard';
import { POST } from './yardPlace';

/**
 * Where each piece's status screen sits (equipment screens: which pieces, and where the screen is). Pure: no Three.js.
 * The plane is the hatch screen's size; its plate is 0.02 m thick.
 */

/** A screen's middle and facing in its piece's frame: a machine's (origin the middle of its floor, before its yaw) or a lift tower's (origin the middle of the top stop's floor). The plane faces +z turned by `yaw`. */
export interface ScreenMount { x: number; y: number; z: number; yaw: number }

const [SW, SH] = T.base.hatch.screenSize, THICK = 0.02;

const CRANE = specOf({ kind: 'railcrane' });
const MOUNTS: { readonly [K in ModuleKind]: ScreenMount } = {
  // The −x face, away from the mast on +x.
  battery: { x: -T.power.model.batteryBox / 2 - 0.01, y: 0.5, z: 0, yaw: -Math.PI / 2 },
  // The −x face, away from the pipe on +x.
  extractor: { x: -MODULES.extractor.half.x - 0.01, y: 1.0, z: 0, yaw: -Math.PI / 2 },
  generator: { x: -MODULES.generator.half.x - 0.01, y: 0.55, z: 0, yaw: -Math.PI / 2 },
  // The −z face, beside the light (which spans x ±0.31).
  storage: { x: -0.58, y: MODULES.storage.height / 2, z: -MODULES.storage.half.z - 0.01, yaw: Math.PI },
  // On its stand under the panel's low front edge (−z), inside the footprint.
  solar: { x: 0, y: 1.15, z: -1.05, yaw: Math.PI },
  // Reactors (reactors design): the SMR's on its control cabinet's −z face; the big reactor's on its turbine hall's −z face.
  smr: { x: -0.5, y: 1.3, z: -MODULES.smr.half.z - 0.01, yaw: Math.PI },
  bigreactor: { x: 0.25, y: 1.5, z: -3.01, yaw: Math.PI },
  // The enricher's −x face, away from its arm on +x.
  enricher: { x: -MODULES.enricher.half.x - 0.01, y: 1.0, z: 0, yaw: -Math.PI / 2 },
  // The vent tap's −x side, as the extractor's: just outside its hood's fin ring (tips at 1.02 m), the two fins either
  // side of −x behind it.
  venttap: { x: -1.03, y: 1.0, z: 0, yaw: -Math.PI / 2 },
  // The fuel maker's −z face, under its tanks.
  fuelmaker: { x: 0, y: 0.75, z: -MODULES.fuelmaker.half.z - 0.01, yaw: Math.PI },
  // The launcher's, on its hopper house's −z face.
  launcher: { x: 0, y: 1.2, z: -MODULES.launcher.half.z - 0.01, yaw: Math.PI },
  // The storage yard's, on its control post's +z face, at the pad's edge.
  yardarm: { x: SMALL_YARD.post.x, y: 1.36, z: SMALL_YARD.post.z + POST.half + 0.01, yaw: 0 },
  railcrane: { x: CRANE.post.x, y: 1.36, z: CRANE.post.z + POST.half + 0.01, yaw: 0 },
};

/** A machine's screen mount, by its kind (the two reactors share a screen kind but not a mount). */
export const machineMount = (kind: ModuleKind): ScreenMount => MOUNTS[kind];

/**
 * The screen's mount for a kind; a lift's (`size` 1 or 2) on its tower's −z face just above its ring of beams, centred:
 * above the cage and every opening, a hair proud of the footprint as the call buttons are.
 */
export function screenMount(kind: ScreenKind, size = 1): ScreenMount {
  if (kind === 'lift') return { x: 0, y: T.lift.tower.clear + 0.25, z: -size / 2 - 0.005, yaw: Math.PI };
  return MOUNTS[kind === 'reactor' ? 'smr' : kind === 'yard' ? 'yardarm' : kind];
}

/** Lift mounts by size, made once. */
const LIFT_MOUNTS = [screenMount('lift', 1), screenMount('lift', 2)] as const;

/** M the screen stands off the shaft's face, and in from the opening cell's side, so it touches neither. */
const OFF_FACE = 0.02, OFF_SIDE = 0.01;

/** A lift's screen mount in its tower's frame: beside the top stop's opening (`o`), or over the ring with none. Into `out`. */
export function liftScreenMount(l: { x: number; z: number; size: number; y1?: number }, o: StopOpening | null, out: ScreenMount): ScreenMount {
  const def = LIFT_MOUNTS[l.size === 2 ? 1 : 0];
  if (!o) {
    out.x = def.x; out.y = def.y; out.z = def.z; out.yaw = def.yaw;
    return out;
  }
  const half = l.size / 2;
  // The footprint cell beside the opening, from the footprint's middle, and the face's way along (as the view places
  // the button: on the side of the face away from the middle, or +along for a 1 m lift).
  const cx = o.x - o.dx + 0.5 - (l.x + half), cz = o.z - o.dz + 0.5 - (l.z + half), ax = -o.dz, az = o.dx;
  const at = cx * ax + cz * az, sgn = at < 0 ? -1 : 1, along = at + sgn * (0.5 - OFF_SIDE), out_ = half + OFF_FACE + SW / 2;
  out.x = o.dx * out_ + ax * along;
  out.z = o.dz * out_ + az * along;
  out.y = screenOver(o.y - ((l as { y1?: number }).y1 ?? o.y)) + (o.y - ((l as { y1?: number }).y1 ?? o.y));
  // It faces across the opening, away from the corner it stands at.
  out.yaw = Math.atan2(-sgn * ax, -sgn * az);
  return out;
}
/** M the screen's middle stands over a floor `dy` over the top stop's: eye height, lowered to keep its top edge under the tower's top. */
const screenOver = (dy: number): number => Math.min(T.lift.screenHeight, T.lift.tower.height - dy - SH / 2);
/** The least a screen's middle may be over its floor. */
const MIN_OVER = 0.5;

/**
 * The floor a lift's screen stands over: the highest standable cell beside its tower (open at y and y + 1, solid under;
 * `open` as the call buttons test it) from the top stop `l.y1` up to the highest floor with tower still above it, where the screen's middle can be at least 0.5 m over it. The top
 * stop's own floor gives `top` (its call button's opening). Null when none.
 */
export function liftScreenSpot(l: { x: number; z: number; size: number; y1: number }, top: StopOpening | null, open: (x: number, y: number, z: number) => boolean): StopOpening | null {
  for (let y = towerTop(l); y > l.y1; y--) {
    if (screenOver(y - l.y1) < MIN_OVER) continue;
    for (const { x, z, dx, dz } of liftSides(l)) {
      if (open(x, y, z) && open(x, y + 1, z) && !open(x, y - 1, z)) return { y, x, z, dx, dz };
    }
  }
  return top;
}
const LIFT_M: ScreenMount = { x: 0, y: 0, z: 0, yaw: 0 };

/** The mount, the frame's origin and its yaw for a piece; false for an id with no screen. Written into `o`. */
function frame(base: Base, id: number, o: { m: ScreenMount; x: number; y: number; z: number; yaw: number }): boolean {
  const mod = base.get(id);
  if (mod) {
    const kind = base.screenKindOf(id);
    if (!kind || kind === 'lift' || !base.screenShown(id)) return false;
    o.m = MOUNTS[mod.kind];
    o.x = mod.x; o.y = mod.y; o.z = mod.z; o.yaw = mod.yaw;
    return true;
  }
  const l = base.getLift(id);
  if (!l) return false;
  o.m = liftScreenMount(l, base.liftScreenSpot(l.id) ?? base.liftOpening(l.id), LIFT_M);
  o.x = l.x + l.size / 2; o.y = l.y1; o.z = l.z + l.size / 2; o.yaw = 0;
  return true;
}
const F = { m: MOUNTS.battery, x: 0, y: 0, z: 0, yaw: 0 };

/** The screen's middle in the world, written into out; null for an id with no screen. */
export function screenPoint(base: Base, id: number, out: Vec3): Vec3 | null {
  if (!frame(base, id, F)) return null;
  const [dx, dz] = turn(F.m.x, F.m.z, F.yaw);
  out.x = F.x + dx;
  out.y = F.y + F.m.y;
  out.z = F.z + dz;
  return out;
}

/** The screen's world box (its plate, 0.02 m thick), written into out; null for an id with no screen. */
export function screenBox(base: Base, id: number, out: Box): Box | null {
  if (!screenPoint(base, id, out.min)) return null;
  const yaw = F.yaw + F.m.yaw, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  const ex = c * SW / 2 + s * THICK / 2, ez = s * SW / 2 + c * THICK / 2, ey = SH / 2;
  const { min, max } = out;
  max.x = min.x + ex; max.y = min.y + ey; max.z = min.z + ez;
  min.x -= ex; min.y -= ey; min.z -= ez;
  return out;
}

const SB: Box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };
const O = [0, 0, 0], D = [0, 0, 0], LO = [0, 0, 0], HI = [0, 0, 0];

/**
 * The piece whose screen E would open (spec, the full screen): a battery, solar array, extractor, generator or storage
 * unit (a solar array that isn't its row's first panel has no screen) that is the first piece the view meets within reach (pickPieceT) in sight (inSight with `ground`); or a lift
 * whose screen box the view meets within reach, in sight and no farther than the first piece met (+0.05). Null else.
 */
export function screenLooked(base: Base, eye: Vec3, dir: Vec3, reach: number, ground: number): number | null {
  const hit = pickPieceT(base, eye, dir, reach);
  const first = hit ? hit.t : Infinity;
  O[0] = eye.x; O[1] = eye.y; O[2] = eye.z;
  D[0] = dir.x; D[1] = dir.y; D[2] = dir.z;
  let lift: number | null = null, liftT = Infinity;
  for (const l of base.lifts) {
    if (!screenBox(base, l.id, SB)) continue;
    LO[0] = SB.min.x; LO[1] = SB.min.y; LO[2] = SB.min.z;
    HI[0] = SB.max.x; HI[1] = SB.max.y; HI[2] = SB.max.z;
    const t = rayBox(O, D, LO, HI, reach);
    if (t < liftT && inSight(t, ground) && t <= first + 0.05) {
      lift = l.id;
      liftT = t;
    }
  }
  if (hit && hit.piece.kind === 'module' && hit.piece.section === undefined && hit.t < liftT && inSight(hit.t, ground)) {
    const id = hit.piece.module.id, kind = base.screenKindOf(id);
    if (kind && kind !== 'lift' && base.screenShown(id)) return id;
  }
  return lift;
}

/** True at most hz times a second: `step(dt)` adds dt and, once 1/hz has passed, resets and is true. */
export class ScreenPacer {
  private t = 0;
  private readonly every: number;
  constructor(hz: number) {
    this.every = 1 / hz;
  }
  step(dt: number): boolean {
    this.t += dt;
    if (this.t < this.every - 1e-9) return false;
    this.t = 0;
    return true;
  }
}

/**
 * A world screen's layout (equipment screens): `rows` rows filling the canvas between a pad, the status text big in
 * each (the title a little smaller), a thin bar under a row's text, and `fit` to shrink a font whose text, `measured`
 * px wide at that size, would overrun the width. Read from a few metres, unlike the hatch screens' many small lines.
 */
export interface WorldScreenLayout {
  pad: number; row: number; px: number; titlePx: number; bar: number; gap: number; width: number;
  fit(px: number, measured: number): number;
}
export function worldScreenLayout(w: number, h: number, rows: number): WorldScreenLayout {
  const pad = Math.round(h * 0.05), row = (h - 2 * pad) / Math.max(1, rows), width = w - 2 * pad;
  const bar = Math.max(3, Math.round(row * 0.1)), gap = Math.max(2, Math.round(row * 0.06));
  const px = Math.floor(row - bar - 2 * gap), titlePx = Math.floor(px * 0.82);
  return {
    pad, row, px, titlePx, bar, gap, width,
    fit: (size, measured) => (measured > width ? Math.max(8, Math.floor(size * width / measured)) : size),
  };
}
