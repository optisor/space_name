import * as THREE from 'three';
import { MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Base, Module } from './base';
import { makeCanvas, paintScreen } from './cockpit';
import { disposeGeometry, type ModelMaterials } from './itemModels';
import { buildModule, setLegs, setUnfold, type ModuleModel } from './moduleModels';
import type { ScreenLine } from './screens';

const B = T.base, L = B.lamp;
type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/**
 * Every base mesh goes in under the figure's key: the modules' shared materials then keep the programs the figure
 * compiled, and the ghost's and the wall screens' unlit materials are compiled with them before the first frame.
 */
export const MODULE_KEY = 'figure';

interface Screen { canvas: HTMLCanvasElement | null; texture: THREE.CanvasTexture | null; material: THREE.MeshBasicMaterial }
interface Shown { model: ModuleModel; age: number; screen: Screen | null }

/** A wall screen's canvas, texture and unlit material, as the cockpit's (no canvas in node tests). */
function makeScreen(): Screen {
  const [w, h] = B.screenPx;
  const canvas = makeCanvas(w, h);
  const texture = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (texture) texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ color: texture ? 0xffffff : 0x0a1a10, map: texture, toneMapped: false });
  return { canvas, texture, material };
}

/**
 * The built modules in the scene (base design, 4 and 7): their models on their legs, unfolding when new, doors shown
 * shut or open, the habitats' wall screens, and one lamp for the module you are in. The lamp is added once, dark,
 * and a wall-screen stand-in is shown until the scene's shaders are warmed, so nothing here compiles in play.
 */
export class BaseView {
  readonly lamp = new THREE.PointLight(L.color, 0, L.range, L.decay);
  private readonly shown = new Map<number, Shown>();
  private readonly standInScreen = makeScreen();
  private readonly standIn = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), this.standInScreen.material);
  private doorsRev = -1;
  private lastLines = '';

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {
    add(this.lamp, 'base-lamp');
    add(this.standIn, MODULE_KEY);
  }

  /** The scene's shaders are compiled: the stand-in goes out of sight. */
  warmed(): void {
    this.standIn.visible = false;
  }

  modelOf(id: number): ModuleModel | undefined {
    return this.shown.get(id)?.model;
  }

  hasScreens(): boolean {
    for (const s of this.shown.values()) if (s.screen) return true;
    return false;
  }

  /** Models for modules new since the last call (unfolding from flat when `unfold`); those taken down are freed. */
  sync(base: Base, unfold: boolean): void {
    const ids = new Set(base.modules.map((m) => m.id));
    for (const [id, s] of this.shown) {
      if (ids.has(id)) continue;
      this.drop(s);
      this.shown.delete(id);
    }
    for (const m of base.modules) {
      if (this.shown.has(m.id)) continue;
      const screen = m.kind === 'habitat' ? makeScreen() : null;
      const model = buildModule(m.kind, this.mats, screen?.material);
      model.root.position.set(m.x, m.y, m.z);
      model.root.rotation.y = m.yaw;
      setLegs(model, m.legs);
      setUnfold(model, unfold ? 0 : 1);
      model.root.traverse((c) => {
        if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
      });
      this.add(model.root, MODULE_KEY);
      this.shown.set(m.id, { model, age: unfold ? 0 : B.unfold, screen });
    }
    this.doorsRev = -1;
    this.lastLines = '';
  }

  /** Each frame: unfolding, the doors when the base changed, and the lamp over the floor of the room you are in, under its ceiling. */
  update(base: Base, dt: number, room: Module | null): void {
    for (const s of this.shown.values()) {
      if (s.age >= B.unfold) continue;
      s.age = Math.min(B.unfold, s.age + dt);
      setUnfold(s.model, s.age / B.unfold);
    }
    if (base.revision !== this.doorsRev) {
      this.doorsRev = base.revision;
      const shapes = base.shapeModules();
      base.modules.forEach((m, i) => {
        this.shown.get(m.id)?.model.doors.forEach((d, k) => {
          d.visible = !shapes[i].open[k];
        });
      });
    }
    if (room) {
      const up = Math.min(L.up, MODULES[room.kind].height - B.wall - L.ceiling);
      this.lamp.position.set(room.x, room.y + up, room.z);
      this.lamp.intensity = L.intensity;
    } else this.lamp.intensity = 0;
  }

  /** Redraws every habitat's wall screen when its lines changed. */
  drawScreens(lines: readonly ScreenLine[]): void {
    const sig = JSON.stringify(lines);
    if (sig === this.lastLines) return;
    this.lastLines = sig;
    for (const s of this.shown.values()) {
      const scr = s.screen;
      if (scr?.canvas && scr.texture && paintScreen(scr.canvas, lines, null)) scr.texture.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const s of this.shown.values()) this.drop(s);
    this.shown.clear();
    this.detach(this.lamp);
    this.lamp.dispose();
    this.detach(this.standIn);
    this.standIn.geometry.dispose();
    this.freeScreen(this.standInScreen);
  }

  /** Takes a model out and frees its geometry and screen; the shared materials stay. */
  private drop(s: Shown): void {
    this.detach(s.model.root);
    disposeGeometry(s.model.root);
    if (s.screen) this.freeScreen(s.screen);
  }

  private freeScreen(s: Screen): void {
    s.texture?.dispose();
    s.material.dispose();
  }
}
