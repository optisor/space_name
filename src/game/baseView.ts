import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { buildArm, type ArmModel } from './armModel';
import { hatchYaw, wirePoint, type Base } from './base';
import { makeCanvas, paintScreen, paintWorldScreen } from './cockpit';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import { writeCable } from './solarRows';
import { liftTop, type StopOpening } from './lift';
import type { ScreenMount } from './screenMounts';
import { screenKind } from './pieceSettings';
import {
  buildCallButton, buildHatch, buildLiftCage, buildLiftRun, buildLiftTower, buildModule, buildPole, buildPoleLamp, buildWallLamp, lampGlass, mountOn, placeTowerScreen, setDust, setLegs, setReactorLight, setScreenShown, setStoreLight, setUnfold,
  type HatchModel, type ModuleModel, type PowerModel, type ReactorLook,
} from './moduleModels';
import type { Cell } from './rooms';
import type { Vec3 } from '../voxel/solidity';
import type { ScreenLine } from './screens';
import type { Yard, YardItem } from './yard';
import { poseYard, type YardModel } from './yardModel';
import type { Launcher } from './launcher';
import { poseLauncher } from './launcherModel';

const B = T.base, P = T.power;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/**
 * Every base mesh goes in under the figure's key: the machines' shared materials then keep the programs the figure
 * compiled, and the ghost's and the hatch screens' unlit materials are compiled with them before the first frame.
 */
export const MODULE_KEY = 'figure';

interface Screen { canvas: HTMLCanvasElement | null; texture: THREE.CanvasTexture | null; material: THREE.MeshBasicMaterial }
interface Shown { rails: number; id: number; model: ModuleModel; age: number; look?: ReactorLook }
/**
 * A call button's place: its stop's floor height, and the cell beside the lift's footprint it faces out into with the
 * side of the shaft that cell lies off (a LiftSide: x, z the cell, dx, dz outward).
 */
export type CallButton = StopOpening;
/**
 * An empty line mesh with room for `max` hanging wires (written by `writeWire`). Its points are world points that change
 * with the wires: no bounds kept up to date, so never culled.
 */
export function wireLines<M extends THREE.Material>(max: number, material: M): THREE.LineSegments<THREE.BufferGeometry, M> {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * P.wireSegments * 2 * 3), 3));
  geo.setDrawRange(0, 0);
  const lines = new THREE.LineSegments(geo, material);
  lines.frustumCulled = false;
  return lines;
}

/**
 * Writes one wire from `a` to `b` into a line mesh's positions from `k`: wireSegments straight pieces, the middle
 * hanging wireSag of the span below the straight line (a parabola). The next free index.
 */
export function writeWire(arr: Float32Array, k: number, a: Vec3, b: Vec3): number {
  const n = P.wireSegments, sag = P.wireSag * Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  // Each piece's two ends: point i/n of the curve goes out once for i = 0 and n, twice between.
  for (let v = 0; v < 2 * n; v++) {
    const t = ((v + 1) >> 1) / n;
    arr[k++] = a.x + (b.x - a.x) * t;
    arr[k++] = a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t);
    arr[k++] = a.z + (b.z - a.z) * t;
  }
  return k;
}

/** A lift as drawn: its rails, its power tower, its cage, and its call buttons with what they were built from. */
interface LiftShown { run: THREE.Group; tower: THREE.Group; cage: THREE.Group; buttons: THREE.Group | null; key: string }

/** A hatch screen's canvas, texture and unlit material, as the cockpit's (no canvas in node tests). */
function makeScreen(): Screen {
  const [w, h] = B.screenPx;
  const canvas = makeCanvas(w, h);
  const texture = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (texture) texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ color: texture ? 0xffffff : 0x0a1a10, map: texture, toneMapped: false });
  return { canvas, texture, material };
}

const LK = T.base.leak;

/**
 * The leak marker (base part 1b, 4): twelve thin bars outlining a cell, in one see-through red material of
 * the ghost's kind (no new program), pulsing. In the scene from the start, shown while the shaders warm.
 */
export class LeakMarker {
  readonly root = new THREE.Group();
  private readonly material = new THREE.MeshBasicMaterial({ color: LK.color, transparent: true, opacity: LK.high, depthWrite: false });
  private readonly geos: THREE.BufferGeometry[] = [];

  constructor(add: Add, private readonly detach: Detach) {
    const b = LK.bar;
    for (const a of [0, 1, 2])
      for (const u of [0, 1])
        for (const v of [0, 1]) {
          const size: number[] = [b, b, b], pos = [0, 0, 0], [o1, o2] = [0, 1, 2].filter((k) => k !== a);
          size[a] = 1 + b;
          pos[a] = 0.5;
          pos[o1] = u;
          pos[o2] = v;
          const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
          this.geos.push(g);
          const m = new THREE.Mesh(g, this.material);
          m.position.set(pos[0], pos[1], pos[2]);
          m.renderOrder = 2;
          this.root.add(m);
        }
    add(this.root, MODULE_KEY);
  }

  warmed(): void {
    this.root.visible = false;
  }

  /** Outlines a cell (by its low corner), its opacity pulsing at `hz` with the time; hidden for null. */
  show(cell: Cell | null, time: number): void {
    if (!cell) {
      this.root.visible = false;
      return;
    }
    this.root.position.set(cell.x, cell.y, cell.z);
    this.material.opacity = LK.low + (LK.high - LK.low) * (0.5 + 0.5 * Math.sin(2 * Math.PI * LK.hz * time));
    this.root.visible = true;
  }

  dispose(): void {
    this.detach(this.root);
    for (const g of this.geos) g.dispose();
    this.material.dispose();
  }
}

/**
 * The base in the scene (base part 1b): machines on their legs, unfolding when new; each extractor's and storage unit's
 * arm (posed by the session) and each storage unit's light; the loading port's arm; hatches with their status screens;
 * the leak marker; power poles, lamps (lit or dark glass) and the wires (mines stage 2). A hatch-screen stand-in (with a
 * speck of lit and dark lamp glass), the marker, the port's arm and the wire lines are shown until the scene's shaders
 * are warmed.
 */
export class BaseView {
  private readonly shown = new Map<number, Shown>();
  private readonly arms = new Map<number, ArmModel>();
  private readonly standInScreen = makeScreen();
  private readonly standIn = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), this.standInScreen.material);
  readonly leak: LeakMarker;
  /** The loading port's arm (conveyor belts, 9): made at load, posed by the session once the port has its arm. */
  readonly portArm: ArmModel;
  private readonly hatchShown = new Map<number, { model: HatchModel; screen: Screen }>();
  /**
   * Each machine's, power piece's and lift's status screen (equipment screens) by piece id: its canvas, the key of the
   * lines last painted and how many times it was painted.
   */
  private readonly pieceScreens = new Map<number, { screen: Screen; key: string; paints: number }>();
  private roomsRev = -1;
  private lastLines = '';
  private readonly poleShown = new Map<number, PowerModel>();
  private readonly lampShown = new Map<number, PowerModel>();
  private readonly liftShown = new Map<number, LiftShown>();
  /** Lit and dark lamp glass, fetched once at the start of the visit: a lamp switching only swaps which one it uses. */
  private readonly glass: ReturnType<typeof lampGlass>;
  /** Every wire in one line mesh with room for maxWires, rewritten only when the base's revision changes. */
  readonly wireLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private wireRev = -1;
  private powerRev = -1;
  private isWarmed = false;

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {
    this.glass = lampGlass(mats);
    for (const m of [this.glass.lit, this.glass.dark]) this.standIn.add(new THREE.Mesh(this.standIn.geometry, m));
    add(this.standIn, MODULE_KEY);
    this.leak = new LeakMarker(add, detach);
    this.portArm = buildArm(mats);
    add(this.portArm.root, MODULE_KEY);
    this.wireLines = wireLines(P.maxWires + T.base.solarRow.maxCables, new THREE.LineBasicMaterial({ color: P.colours.wire }));
    add(this.wireLines, MODULE_KEY);
  }

  /** The scene's shaders are compiled: the stand-in goes out of sight. */
  warmed(): void {
    this.standIn.visible = false;
    this.leak.warmed();
    // Out of sight until the session poses it, so it never shows at the origin.
    this.portArm.root.visible = false;
    this.isWarmed = true;
    this.wireLines.visible = this.wireLines.geometry.drawRange.count > 0;
  }

  /** A lift's rails, power tower, cage and call buttons, by its id. */
  liftModel(id: number): { run: THREE.Group; tower: THREE.Group; cage: THREE.Group; buttons: THREE.Group | null } | undefined {
    return this.liftShown.get(id);
  }

  /**
   * A lift's call buttons (mines stage 4), one at each stop's opening, a small box on the shaft's side facing out of it
   * at chest height. Built again only when the list changed (the stops follow the dug blocks).
   */
  setLiftButtons(id: number, buttons: readonly CallButton[], screen: ScreenMount): void {
    const s = this.liftShown.get(id);
    if (!s) return;
    placeTowerScreen(s.tower, screen);
    const key = buttons.map((b) => `${b.y},${b.x},${b.z},${b.dx},${b.dz}`).join('|');
    if (key === s.key) return;
    s.key = key;
    if (s.buttons) {
      this.detach(s.buttons);
      disposeGeometry(s.buttons);
      s.buttons = null;
    }
    if (!buttons.length) return;
    const g = new THREE.Group(), base = s.run.position;
    for (const b of buttons) {
      const m = buildCallButton(this.mats);
      // On the shaft's face toward the opening (the footprint cell inside it, its middle half a cell out), beside the
      // outer corner rail of that face, a hair proud of it.
      const cx = b.x - b.dx + 0.5 + b.dx * 0.5, cz = b.z - b.dz + 0.5 + b.dz * 0.5;
      const ax = -b.dz, az = b.dx, along = (cx - base.x) * ax + (cz - base.z) * az;
      const sgn = along < 0 ? -1 : 1, side = (0.5 - T.lift.post - 0.1) * sgn;
      m.position.set(cx + ax * side, b.y + T.lift.button, cz + az * side);
      m.rotation.y = Math.atan2(b.dx, b.dz);
      g.add(m);
    }
    g.traverse((c) => {
      if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
    });
    this.add(g, MODULE_KEY);
    s.buttons = g;
  }

  /** A power pole's model, by its id. */
  poleModel(id: number): PowerModel | undefined {
    return this.poleShown.get(id);
  }

  /** A lamp's model, by its id. */
  lampModel(id: number): PowerModel | undefined {
    return this.lampShown.get(id);
  }

  modelOf(id: number): ModuleModel | undefined {
    return this.shown.get(id)?.model;
  }

  /** An extractor's or a storage unit's arm model, by its machine's id. */
  armOf(id: number): ArmModel | undefined {
    return this.arms.get(id);
  }

  /** Poses a storage yard's arm, its load, its tray and its bin as they are now. */
  poseYard(id: number, y: Yard, dt: number, colour: (i: YardItem) => number): void {
    const m = this.yardOf(id);
    if (m) poseYard(m, y, dt, colour, this.mats);
  }

  /** Shows a cargo launcher as it is now: its coils' charge, and the pod it shot. */
  poseLauncher(id: number, l: Launcher, dt: number): void {
    const m = this.shown.get(id)?.model.launcher;
    if (m) poseLauncher(m, l, dt);
  }

  /** A machine's whole model, by its id. */
  rootOf(id: number): THREE.Object3D | undefined {
    return this.shown.get(id)?.model.root;
  }

  /** A storage yard's moving parts, by its id. */
  yardOf(id: number): YardModel | undefined {
    return this.shown.get(id)?.model.yard;
  }

  /** A storage unit's light (logistics design, 3): amber when `full`, else green; nothing for another id. */
  setStoreFull(id: number, full: boolean): void {
    const l = this.shown.get(id)?.model.lights;
    if (l) setStoreLight(l, full);
  }

  /** Whether a machine is still unfolding (its arm waits, out of sight, until it is done). */
  unfolding(id: number): boolean {
    const s = this.shown.get(id);
    return !!s && s.age < B.unfold;
  }

  hatchModel(id: number): HatchModel | undefined {
    return this.hatchShown.get(id)?.model;
  }

  hasScreens(): boolean {
    return this.hatchShown.size > 0;
  }

  /** Models for machines new since the last call (unfolding from flat when `unfold`); those taken down are freed. */
  sync(base: Base, unfold: boolean): void {
    const ids = new Set(base.modules.map((m) => m.id));
    // A crane made longer or shorter is drawn anew, standing.
    const grown = new Set(base.modules.filter((m) => (this.shown.get(m.id)?.rails ?? 0) !== (m.rails?.length ?? 0) && this.shown.has(m.id)).map((m) => m.id));
    for (const id of grown) ids.delete(id);
    for (const [id, s] of this.shown) {
      if (ids.has(id)) continue;
      this.drop(s);
      this.shown.delete(id);
      this.freePieceScreen(id);
    }
    for (const id of grown) ids.add(id);
    for (const [id, a] of this.arms) {
      if (ids.has(id)) continue;
      this.freeArm(a);
      this.arms.delete(id);
    }
    for (const m of base.modules) {
      if (this.shown.has(m.id)) continue;
      const model = buildModule(m.kind, this.mats, screenKind(m.kind) ? this.newPieceScreen(m.id) : undefined, m.rails?.length);
      model.root.position.set(m.x, m.y, m.z);
      model.root.rotation.y = m.yaw;
      setLegs(model, m.legs);
      const age = unfold && !grown.has(m.id) ? 0 : B.unfold;
      setUnfold(model, age ? 1 : 0);
      model.root.traverse((c) => {
        if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
      });
      if (m.kind === 'solar') setScreenShown(model, base.screenShown(m.id));
      this.add(model.root, MODULE_KEY);
      this.shown.set(m.id, { id: m.id, model, age, rails: m.rails?.length ?? 0 });
      // A water extractor's or a storage unit's arm (machine arms design, 2; logistics design, 3), from the shared
      // materials the builder's arm compiled.
      if (m.kind === 'extractor' || m.kind === 'storage' || m.kind === 'enricher') {
        const arm = buildArm(this.mats);
        // Out of sight until the session poses it (and its machine has unfolded), so it never shows at the origin.
        arm.root.visible = false;
        this.add(arm.root, MODULE_KEY);
        this.arms.set(m.id, arm);
      }
    }
    const hids = new Set(base.hatches.map((h) => h.id));
    for (const [id, s] of this.hatchShown) {
      if (hids.has(id)) continue;
      this.detach(s.model.root);
      disposeGeometry(s.model.root);
      this.freeScreen(s.screen);
      this.hatchShown.delete(id);
    }
    for (const h of base.hatches) {
      if (this.hatchShown.has(h.id)) continue;
      const screen = makeScreen(), model = buildHatch(this.mats, screen.material);
      model.root.position.set(h.x + 0.5, h.y, h.z + 0.5);
      model.root.rotation.y = hatchYaw(h.dir);
      model.root.traverse((c) => {
        if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
      });
      this.add(model.root, MODULE_KEY);
      this.hatchShown.set(h.id, { model, screen });
    }
    this.syncPower(base);
    this.syncLifts(base);
    this.roomsRev = -1;
    this.lastLines = '';
  }

  /** Models for poles and lamps new since the last call; those taken back are freed. */
  private syncPower(base: Base): void {
    const pids = new Set(base.poles.map((p) => p.id)), lids = new Set(base.lamps.map((l) => l.id));
    for (const [id, m] of this.poleShown) if (!pids.has(id)) this.freePower(this.poleShown, id, m);
    for (const [id, m] of this.lampShown) if (!lids.has(id)) this.freePower(this.lampShown, id, m);
    for (const p of base.poles) {
      if (this.poleShown.has(p.id)) continue;
      const m = buildPole(this.mats, p.bracket);
      if (p.bracket) {
        m.root.position.set(p.x + 0.5, p.y + 0.5, p.z + 0.5);
        mountOn(m.root, p.face);
      } else m.root.position.set(p.x + 0.5, p.y, p.z + 0.5);
      this.showPower(this.poleShown, p.id, m);
    }
    for (const l of base.lamps) {
      if (this.lampShown.has(l.id)) continue;
      let m: PowerModel;
      if (l.kind === 'polelamp') {
        m = buildPoleLamp(this.mats);
        m.root.position.set(l.x + 0.5, l.y, l.z + 0.5);
      } else {
        m = buildWallLamp(this.mats);
        m.root.position.set(l.x + 0.5, l.y + 0.5, l.z + 0.5);
        mountOn(m.root, l.face);
      }
      if (m.glass) m.glass.material = base.lampOn(l.id) ? this.glass.lit : this.glass.dark;
      this.showPower(this.lampShown, l.id, m);
    }
  }

  /** Rails, a power tower and a cage for lifts new since the last call; those taken back are freed. */
  private syncLifts(base: Base): void {
    for (const [id, s] of this.liftShown) {
      if (base.getLift(id)) continue;
      this.freeLift(s);
      this.liftShown.delete(id);
      this.freePieceScreen(id);
    }
    for (const l of base.lifts) {
      if (this.liftShown.has(l.id)) continue;
      // A big lift's rails and cage span its 2 × 2 (edit and big lift, 4), from its footprint's middle.
      const n = l.size, run = buildLiftRun(this.mats, liftTop(l) + 1 - l.y0, n), cage = buildLiftCage(this.mats, n);
      // The power tower stands on the top stop's floor, over the run (lift power tower).
      const tower = buildLiftTower(this.mats, n, this.newPieceScreen(l.id));
      run.position.set(l.x + n / 2, l.y0, l.z + n / 2);
      tower.position.set(l.x + n / 2, l.y1, l.z + n / 2);
      cage.position.set(l.x + n / 2, l.cage, l.z + n / 2);
      for (const o of [run, tower, cage]) {
        o.traverse((c) => {
          if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
        });
        this.add(o, MODULE_KEY);
      }
      this.liftShown.set(l.id, { run, tower, cage, buttons: null, key: '' });
    }
  }

  /** A new status screen for a piece, kept by its id (freeing any it had); its material. */
  private newPieceScreen(id: number): THREE.MeshBasicMaterial {
    this.freePieceScreen(id);
    const screen = makeScreen();
    this.pieceScreens.set(id, { screen, key: '', paints: 0 });
    return screen.material;
  }

  private freePieceScreen(id: number): void {
    const s = this.pieceScreens.get(id);
    if (!s) return;
    this.freeScreen(s.screen);
    this.pieceScreens.delete(id);
  }

  /** Paints a piece's screen with `lines` when `key` differs from the last painted key; whether the key changed. */
  drawPieceScreen(id: number, lines: readonly ScreenLine[], key: string): boolean {
    const s = this.pieceScreens.get(id);
    if (!s || s.key === key) return false;
    s.key = key;
    s.paints++;
    const scr = s.screen;
    if (scr.canvas && scr.texture && paintWorldScreen(scr.canvas, lines)) scr.texture.needsUpdate = true;
    return true;
  }

  /** Browser checks: how many times each piece's screen was painted. */
  screenPaints(id: number): number {
    return this.pieceScreens.get(id)?.paints ?? 0;
  }

  private freeLift(s: LiftShown): void {
    for (const o of [s.run, s.tower, s.cage, s.buttons]) {
      if (!o) continue;
      this.detach(o);
      disposeGeometry(o);
    }
  }

  private showPower(map: Map<number, PowerModel>, id: number, m: PowerModel): void {
    m.root.traverse((c) => {
      if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
    });
    this.add(m.root, MODULE_KEY);
    map.set(id, m);
  }

  private freePower(map: Map<number, PowerModel>, id: number, m: PowerModel): void {
    this.detach(m.root);
    disposeGeometry(m.root);
    map.delete(id);
  }

  /**
   * Writes every wire into the line mesh: wireSegments straight pieces from end to end, the middle hanging wireSag of
   * the span below the straight line (a parabola). Wires past maxWires are not drawn.
   */
  private drawWires(base: Base): void {
    const pos = this.wireLines.geometry.getAttribute('position') as THREE.BufferAttribute, arr = pos.array as Float32Array;
    let k = 0, drawn = 0;
    for (const w of base.wires) {
      if (drawn >= P.maxWires) break;
      const a = wirePoint(base, w.a), b = wirePoint(base, w.b);
      if (!a || !b) continue;
      k = writeWire(arr, k, a, b);
      drawn++;
    }
    // Each row's cables (solar rows), on the ground, after the wires, in the wires' colour.
    let cables = 0;
    for (const c of base.rows().cables) {
      if (cables >= T.base.solarRow.maxCables) break;
      const a = base.get(c.a), b = base.get(c.b);
      if (!a || !b) continue;
      k = writeCable(arr, k, a, b);
      cables++;
    }
    pos.needsUpdate = true;
    this.wireLines.geometry.setDrawRange(0, k / 3);
    this.wireLines.visible = !this.isWarmed || k > 0;
  }

  /** Each frame: unfolding, the hatch screens when the rooms changed, the wires when the base changed, and lamp glass. */
  update(base: Base, dt: number): void {
    if (base.revision !== this.wireRev) {
      this.wireRev = base.revision;
      this.drawWires(base);
      // Only a row's first panel shows its screen (solar rows).
      for (const m of base.modules) {
        const s = m.kind === 'solar' ? this.shown.get(m.id) : undefined;
        if (s) setScreenShown(s.model, base.screenShown(m.id));
      }
    }
    if (base.powerRevision !== this.powerRev) {
      this.powerRev = base.powerRevision;
      for (const [id, m] of this.lampShown) if (m.glass) m.glass.material = base.lampOn(id) ? this.glass.lit : this.glass.dark;
    }
    // Each cage at its floor's height (moved by the session's lift step).
    for (const l of base.lifts) {
      const s = this.liftShown.get(l.id);
      if (s && s.cage.position.y !== l.cage) s.cage.position.y = l.cage;
    }
    // Dust on the panels (day and night design, 7).
    for (const s of this.shown.values()) if (s.model.cells) setDust(s.model, this.mats, base.dustOf(s.id));
    // A reactor's light, written only when its look changed.
    for (const [id, s] of this.shown) {
      const l = s.model.reactorLight;
      if (!l) continue;
      const look = base.reactorLook(id);
      if (look === s.look) continue;
      s.look = look;
      setReactorLight(l, look);
    }
    for (const s of this.shown.values()) {
      if (s.age >= B.unfold) continue;
      s.age = Math.min(B.unfold, s.age + dt);
      setUnfold(s.model, s.age / B.unfold);
    }
    if (base.roomsRevision !== this.roomsRev) {
      this.roomsRev = base.roomsRevision;
      for (const h of base.hatches) {
        this.hatchShown.get(h.id)?.model.screens.forEach((s, side) => {
          s.visible = base.rooms.some((r) => r.sides.some((q) => q.id === h.id && q.side === side));
        });
      }
    }
  }

  /** Redraws every hatch screen when its lines changed. */
  drawScreens(lines: readonly ScreenLine[]): void {
    const sig = JSON.stringify(lines);
    if (sig === this.lastLines) return;
    this.lastLines = sig;
    for (const s of this.hatchShown.values()) {
      const scr = s.screen;
      if (scr.canvas && scr.texture && paintScreen(scr.canvas, lines, null)) scr.texture.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const s of this.shown.values()) this.drop(s);
    this.shown.clear();
    for (const a of this.arms.values()) this.freeArm(a);
    this.arms.clear();
    for (const s of this.hatchShown.values()) {
      this.detach(s.model.root);
      disposeGeometry(s.model.root);
      this.freeScreen(s.screen);
    }
    this.hatchShown.clear();
    for (const [id, m] of this.poleShown) this.freePower(this.poleShown, id, m);
    for (const [id, m] of this.lampShown) this.freePower(this.lampShown, id, m);
    for (const s of this.liftShown.values()) this.freeLift(s);
    this.liftShown.clear();
    for (const s of this.pieceScreens.values()) this.freeScreen(s.screen);
    this.pieceScreens.clear();
    this.detach(this.wireLines);
    this.wireLines.geometry.dispose();
    this.wireLines.material.dispose();
    this.freeArm(this.portArm);
    this.leak.dispose();
    this.detach(this.standIn);
    this.standIn.geometry.dispose();
    this.freeScreen(this.standInScreen);
  }

  /** Takes a model out and frees its geometry; the shared materials stay. */
  private drop(s: Shown): void {
    this.detach(s.model.root);
    disposeGeometry(s.model.root);
  }

  private freeArm(a: ArmModel): void {
    this.detach(a.root);
    disposeGeometry(a.root);
  }

  private freeScreen(s: Screen): void {
    s.texture?.dispose();
    s.material.dispose();
  }
}
