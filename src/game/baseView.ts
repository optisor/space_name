import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { buildArm, type ArmModel } from './armModel';
import { hatchYaw, type Base } from './base';
import { makeCanvas, paintScreen } from './cockpit';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import { buildHatch, buildModule, setLegs, setStoreLight, setUnfold, type HatchModel, type ModuleModel } from './moduleModels';
import type { Cell } from './rooms';
import type { ScreenLine } from './screens';

const B = T.base;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/**
 * Every base mesh goes in under the figure's key: the machines' shared materials then keep the programs the figure
 * compiled, and the ghost's and the hatch screens' unlit materials are compiled with them before the first frame.
 */
export const MODULE_KEY = 'figure';

interface Screen { canvas: HTMLCanvasElement | null; texture: THREE.CanvasTexture | null; material: THREE.MeshBasicMaterial }
interface Shown { model: ModuleModel; age: number }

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
 * the leak marker. A hatch-screen stand-in, the marker and the port's arm are shown until the scene's shaders are warmed.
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
  private roomsRev = -1;
  private lastLines = '';

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {
    add(this.standIn, MODULE_KEY);
    this.leak = new LeakMarker(add, detach);
    this.portArm = buildArm(mats);
    add(this.portArm.root, MODULE_KEY);
  }

  /** The scene's shaders are compiled: the stand-in goes out of sight. */
  warmed(): void {
    this.standIn.visible = false;
    this.leak.warmed();
    // Out of sight until the session poses it, so it never shows at the origin.
    this.portArm.root.visible = false;
  }

  modelOf(id: number): ModuleModel | undefined {
    return this.shown.get(id)?.model;
  }

  /** An extractor's or a storage unit's arm model, by its machine's id. */
  armOf(id: number): ArmModel | undefined {
    return this.arms.get(id);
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
    for (const [id, s] of this.shown) {
      if (ids.has(id)) continue;
      this.drop(s);
      this.shown.delete(id);
    }
    for (const [id, a] of this.arms) {
      if (ids.has(id)) continue;
      this.freeArm(a);
      this.arms.delete(id);
    }
    for (const m of base.modules) {
      if (this.shown.has(m.id)) continue;
      const model = buildModule(m.kind, this.mats);
      model.root.position.set(m.x, m.y, m.z);
      model.root.rotation.y = m.yaw;
      setLegs(model, m.legs);
      setUnfold(model, unfold ? 0 : 1);
      model.root.traverse((c) => {
        if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
      });
      this.add(model.root, MODULE_KEY);
      this.shown.set(m.id, { model, age: unfold ? 0 : B.unfold });
      // A water extractor's or a storage unit's arm (machine arms design, 2; logistics design, 3), from the shared
      // materials the builder's arm compiled.
      if (m.kind === 'extractor' || m.kind === 'storage') {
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
    this.roomsRev = -1;
    this.lastLines = '';
  }

  /** Each frame: unfolding, and the hatch screens when the rooms changed. */
  update(base: Base, dt: number): void {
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
