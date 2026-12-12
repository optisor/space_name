import * as THREE from 'three';
import type { PlanetData } from '../planetgen/generate';
import type { Quality } from '../render/quality';
import { PlanetScene, type DigStats, type DigTool } from '../scene/planetScene';
import type { AimHit } from '../voxel/aim';
import type { BlockDamage } from '../voxel/damage';
import type { BlockGrids } from '../voxel/blocks';
import type { Stock } from '../voxel/stock';
import type { BlockPos, DigReport, PlaceResult, ToolId } from '../voxel/tools';
import { materialForKey } from './blockUi';
import type { ReportLine } from './digReport';
import type { OreCell, OrePalette } from './geoRender';
import { aimedPoint, TIER_NAMES } from './model';

export { rockSite, viewMode, type DigStats, type DigTool, type ViewMode } from '../scene/planetScene';

const BASE_SPEED = 40; // m/s
const LOOK = 0.0022; // radians per pixel
const TURN = 1.6; // radians per second with the arrow keys

export interface FlyStatus {
  x: number;
  z: number;
  /** Height above the ground (negative when underground). */
  above: number;
  speed: number;
  underground: boolean;
  /** Below the surface in open carvable space (a natural cave or a dug tunnel). */
  cave: boolean;
  target: { name: string; tier: string; grade: number; depth: number; dist: number; system: string | null } | null;
}

/** What block digging needs from the viewer: the planet blob (for the worker), its block grids, the stock and the block damage. */
export interface VoxelOptions {
  bytes: Uint8Array;
  blocks: BlockGrids;
  stock: Stock;
  damage: BlockDamage;
  log?: (message: string) => void;
}

/**
 * Free-flight 3D view of the whole planet, on top of the shared planet scene: the flying camera, the input, the
 * status line and the ore targets of the x-ray view.
 * Flying below the surface turns the ground into a faint ceiling so the buried ore can be seen.
 */
export class View3D {
  onStatus: (s: FlyStatus) => void = () => {};
  private readonly scene: PlanetScene;
  private planet: PlanetData | null = null;
  private readonly fwd = new THREE.Vector3();
  private readonly rightV = new THREE.Vector3();
  private readonly move = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private oreCells: OreCell[] = [];
  private describe: ((x: number, y: number, z: number) => string | null) | null = null;
  /** The deposit system of ore cells already aimed at, by index in oreCells. */
  private systemCache = new Map<number, string | null>();
  private orePalette: OrePalette = [];
  private yaw = 0;
  private pitch = -0.35;
  private speedMul = 1;
  private keys = new Set<string>();
  private dragging = false;
  /** The flying speed of the last frame, for the status line. */
  private speed = 0;
  private sinceStatus = 0;
  /** A break's report, or the running total of a borer shaft or a vehicle drive; `note` says why the borer stopped. */
  onDug: (r: DigReport, note?: ReportLine) => void = () => {};
  /** Chunks whose block grids changed (a break or a placement), for saving and the map. */
  onBlocks: (changed: string[]) => void = () => {};
  /** The stock changed (a pickup or a placement). */
  onStock: (stock: Stock) => void = () => {};
  /** Block damage changed (a tool wore a block down, or a block broke or was placed), for saving. */
  onDamage: () => void = () => {};
  /** The material chosen for placing changed (keys 1 to 9). */
  onMaterial: (material: number) => void = () => {};
  private stock: Stock | null = null;
  /** The material right-click places; 0 for none. */
  private placeMaterial = 0;
  /** A browser check holding the tool down without pointer lock (holdTool). */
  private held = false;
  private tool: DigTool = 'fly';

  constructor(host: HTMLElement) {
    const s = (this.scene = new PlanetScene(host));
    s.onFrame = (dt) => this.fly(dt);
    s.afterFrame = (dt) => this.report(dt);
    s.onDug = (r, note) => this.onDug(r, note);
    s.onBlocks = (changed) => this.onBlocks(changed);
    s.onDamage = () => this.onDamage();
  }

  /** The scene's camera (browser checks read its position). */
  get camera(): THREE.PerspectiveCamera {
    return this.scene.camera;
  }

  open(
    p: PlanetData, cx: number, cz: number, ghost: boolean, ore: OreCell[], palette: OrePalette, describe?: (x: number, y: number, z: number) => string | null,
    voxel?: VoxelOptions,
  ): void {
    this.close();
    this.describe = describe ?? null;
    this.systemCache.clear();
    this.planet = p;
    this.stock = voxel?.stock ?? null;
    this.oreCells = ore;
    this.orePalette = palette;
    const f = p.heights;
    this.scene.camera.position.set(cx - 60, f.height(cx, cz) + 45, cz + 60);
    this.yaw = -Math.PI / 4; // looking towards the chosen point
    this.pitch = -0.4;
    this.scene.open(p, {
      ghost, ore, palette, pads: true,
      voxel: voxel && { bytes: voxel.bytes, blocks: voxel.blocks, damage: voxel.damage, log: voxel.log },
    });
    const stock = this.stock;
    // Drops reaching the camera go to the stock, which never refuses one.
    this.scene.setPickup(stock ? (g) => (stock.add(g), this.onStock(stock), true) : null);
    this.bindInput(this.scene.canvas()!);
  }

  setGhost(on: boolean): void {
    this.scene.setGhost(on);
  }

  close(): void {
    this.unbind?.();
    this.unbind = null;
    this.scene.close();
    this.held = false;
    this.stock = null;
    this.oreCells = [];
    this.planet = null;
    this.keys.clear();
  }

  /**
   * Deals `amount` damage points to blocks with a tool at a tier (the toolbar's by default), breaking those worn
   * through: block grids, re-meshes, rocks, drops, and the report (emitted unless `emit` is false). Browser checks can
   * pass Infinity to break blocks outright. Null when digging is not available.
   */
  hitBlocks(tool: ToolId, at: BlockPos[], amount: number, emit = true, tier = this.scene.currentTier()): DigReport | null {
    const dig = this.scene.dig;
    if (!this.planet || !dig) return null;
    const report = dig.hit(tool, at, amount, tier);
    if (emit) this.onDug(report);
    return report;
  }

  /** Places the chosen material in front of the aimed face (right click). Null when nothing is aimed or chosen. */
  placeAimed(): PlaceResult | null {
    const s = this.stock;
    if (!s) return null;
    const r = this.scene.placeAimed(this.placeMaterial, s);
    if (r?.ok) this.onStock(s);
    return r;
  }

  /** Chooses the material right-click places (0 for none). */
  selectMaterial(m: number): void {
    this.placeMaterial = m;
    this.onMaterial(m);
  }

  digStats(): DigStats {
    return this.scene.digStats();
  }

  setTool(t: DigTool): void {
    this.tool = t;
    this.scene.setTool(t);
  }

  setTier(n: number): void {
    this.scene.setTier(n);
  }

  /** Charge sphere diameter in blocks, kept within the charge's size range. */
  setChargeSize(n: number): void {
    this.scene.setChargeSize(n);
  }

  /**
   * Fires the selected tool once at the crosshair: a charge is set on the aimed block with a fuse; the borer starts
   * on the aimed block's column, or stops when it is already boring. The laser breaks by holding.
   */
  useTool(): void {
    this.scene.useTool();
  }

  /** For browser checks: puts the camera at a point, looking along yaw and pitch (radians). */
  setCamera(x: number, y: number, z: number, yaw: number, pitch: number): void {
    const camera = this.scene.camera;
    camera.position.set(x, y, z);
    this.yaw = yaw;
    this.pitch = pitch;
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  /** For browser checks: holds the tool down (and F for the vehicle) without pointer lock; false lets go. */
  holdTool(on: boolean): void {
    this.held = on;
    this.scene.setFiring(on);
    if (on && this.tool === 'vehicle') this.keys.add('KeyF');
    if (!on) this.keys.delete('KeyF');
  }

  /** For browser checks: the aimed block now, the ground height under the camera, the stock and the drops lying. */
  probe(): { aimed: AimHit | null; ground: number; stock: Record<number, number>; drops: number } {
    const stock: Record<number, number> = {};
    for (const m of this.stock?.materials() ?? []) stock[m] = this.stock!.count(m);
    const s = this.scene.probe();
    return { aimed: s.aimed, ground: s.ground, stock, drops: s.drops };
  }

  /** For browser checks: a block's state (0 untouched, 1 broken, 2 + material placed); −1 without digging. */
  blockState(x: number, y: number, z: number): number {
    return this.scene.blockState(x, y, z);
  }

  setQuality(qn: Quality): void {
    this.scene.setQuality(qn);
  }

  // ---------- input and movement ----------

  private unbind: (() => void) | null = null;

  private bindInput(el: HTMLCanvasElement): void {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      this.keys.add(e.code);
      // Keys 1 to 9 choose the material to place, from the stock in material order.
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit && this.stock) this.selectMaterial(materialForKey(this.stock, Number(digit[1])));
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => this.keys.delete(e.code);
    const look = (dx: number, dy: number) => {
      this.yaw -= dx * LOOK;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - dy * LOOK));
    };
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement === el || this.dragging) look(e.movementX, e.movementY);
    };
    const press = (e: MouseEvent) => {
      el.focus();
      if (e.button === 2 && document.pointerLockElement === el) {
        this.placeAimed();
        return;
      }
      if (e.button !== 0) return;
      if (document.pointerLockElement === el && this.tool !== 'fly') {
        this.scene.setFiring(true);
        this.useTool();
        return;
      }
      if (document.pointerLockElement !== el) {
        this.dragging = true;
        Promise.resolve(el.requestPointerLock?.()).catch(() => {});
      }
    };
    const release = (e: MouseEvent) => {
      this.dragging = false;
      if (e.button === 0) this.scene.setFiring(false);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      this.speedMul = Math.max(0.1, Math.min(10, this.speedMul * Math.exp(-e.deltaY * 0.001)));
    };
    // Freeing the mouse or leaving the window stops the tools; block damage stays (block-digging design, 4).
    const stopTools = () => this.scene.stopTools();
    const menu = (e: MouseEvent) => e.preventDefault();
    const blur = () => {
      this.keys.clear();
      stopTools();
    };
    const lockChange = () => {
      if (document.pointerLockElement !== el) stopTools();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('pointerlockchange', lockChange);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', release);
    el.addEventListener('mousedown', press);
    el.addEventListener('contextmenu', menu);
    el.addEventListener('wheel', wheel, { passive: false });
    this.unbind = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('pointerlockchange', lockChange);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', release);
      el.removeEventListener('mousedown', press);
      el.removeEventListener('contextmenu', menu);
      el.removeEventListener('wheel', wheel);
    };
  }

  /** Each frame before the scene steps: flies the camera, and tells the scene whether the tools may act and drive. */
  private fly(dt: number): void {
    const p = this.planet!;
    const f = p.heights;
    const k = this.keys;
    const camera = this.scene.camera;
    const fwd = this.fwd.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = this.rightV.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const v = this.move.set(0, 0, 0);
    if (k.has('KeyW')) v.add(fwd);
    if (k.has('KeyS')) v.sub(fwd);
    if (k.has('KeyD')) v.add(right);
    if (k.has('KeyA')) v.sub(right);
    // Arrow keys look around, for use without the mouse.
    if (k.has('ArrowLeft')) this.yaw += TURN * dt;
    if (k.has('ArrowRight')) this.yaw -= TURN * dt;
    if (k.has('ArrowUp')) this.pitch = Math.min(1.5, this.pitch + TURN * dt);
    if (k.has('ArrowDown')) this.pitch = Math.max(-1.5, this.pitch - TURN * dt);
    if (k.has('Space') || k.has('KeyE')) v.y += 1;
    if (k.has('KeyC') || k.has('KeyQ')) v.y -= 1;
    // Slower underground, where everything is close.
    const speed = (this.speed = BASE_SPEED * this.speedMul * (k.has('ShiftLeft') || k.has('ShiftRight') ? 5 : 1) * (this.scene.isUnderground() ? 0.25 : 1));
    if (v.lengthSq() > 0) camera.position.addScaledVector(v.normalize(), speed * dt);
    const cam = camera.position;
    const { min } = f.minMax();
    const pad = 3000;
    cam.x = Math.max(-pad, Math.min(f.size + pad, cam.x));
    cam.z = Math.max(-pad, Math.min(f.size + pad, cam.z));
    cam.y = Math.max(min - 40, Math.min(3000, cam.y));
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    // The mouse is captured by the 3D view (or a browser check holds the tool), as breaking and the vehicle need.
    const el = this.scene.canvas();
    this.scene.setActive(this.held || (!!el && document.pointerLockElement === el));
    this.scene.setDriving(k.has('KeyF'));
  }

  /** Each frame after the scene stepped: the status line, every 0.1 s. */
  private report(dt: number): void {
    this.sinceStatus += dt;
    if (this.sinceStatus > 0.1) {
      this.sinceStatus = 0;
      this.onStatus(this.status(this.speed));
    }
  }

  private systemOf(i: number): string | null {
    if (!this.describe) return null;
    if (!this.systemCache.has(i)) {
      const o = this.oreCells[i];
      this.systemCache.set(i, this.describe(o.x, o.y, o.z));
    }
    return this.systemCache.get(i)!;
  }

  private status(speed: number): FlyStatus {
    const p = this.planet!;
    const camera = this.scene.camera;
    const cam = camera.position;
    const underground = this.scene.isUnderground();
    let target: FlyStatus['target'] = null;
    if (underground || this.scene.isGhost()) {
      const dir = camera.getWorldDirection(this.aim);
      const i = aimedPoint(this.oreCells, cam, dir, 80, 0.06);
      if (i >= 0) {
        const o = this.oreCells[i];
        target = {
          name: this.orePalette[o.slot - 1].name,
          tier: TIER_NAMES[this.orePalette[o.slot - 1].tier],
          grade: o.grade,
          depth: p.heights.height(o.x, o.z) - o.y,
          dist: Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z),
          system: this.systemOf(i),
        };
      }
    }
    return { x: cam.x, z: cam.z, above: cam.y - p.heights.height(cam.x, cam.z), speed, underground, cave: this.scene.inCave(), target };
  }
}
