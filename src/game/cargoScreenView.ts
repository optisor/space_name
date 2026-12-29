import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { CARGO_H, CARGO_W, drawAfar, drawNear, type CargoState, type CargoUi } from './cargoScreen';
import { makeCanvas } from './screenPaint';
import type { Pose } from './cockpitView';
import type { OrderItem } from './orders';

/** The cargo screen on the port: its canvas on the ship's model, how the view stands before it, and where a point falls on it. */
export class CargoScreenView {
  private readonly canvas = makeCanvas(CARGO_W * T.loadingPort.screen.sharp, CARGO_H * T.loadingPort.screen.sharp);
  private readonly texture = this.canvas ? new THREE.CanvasTexture(this.canvas) : null;
  private readonly material = new THREE.MeshBasicMaterial({ color: this.texture ? 0xffffff : 0x0a1a20, map: this.texture, toneMapped: false });
  private readonly caster = new THREE.Raycaster();
  private readonly at = new THREE.Vector3();
  private readonly out = new THREE.Vector3();
  private readonly ndc = new THREE.Vector2();
  private mesh: THREE.Mesh | null = null;
  private shown = '';
  private readonly images = new Map<string, HTMLImageElement>();

  constructor(private readonly picture: (i: OrderItem) => { src: string | undefined; colour: string }) {
    if (!this.texture) return;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  /** Shows on this ship's port from now on. */
  attach(ship: THREE.Object3D | null): void {
    const m = ship?.getObjectByName('cargoScreen');
    this.mesh = m instanceof THREE.Mesh ? m : null;
    if (this.mesh) this.mesh.material = this.material;
  }

  private readonly pic = (i: OrderItem): CanvasImageSource | string => {
    const p = this.picture(i);
    if (!p.src) return p.colour;
    let img = this.images.get(p.src);
    if (!img) {
      this.images.set(p.src, (img = new Image()));
      // Drawn once more when it has loaded.
      img.onload = () => (this.shown = '');
      img.src = p.src;
    }
    return img.complete && img.naturalWidth > 0 ? img : p.colour;
  };

  /** Draws the pictures, or with no `ui` the view from afar, if they changed. */
  draw(s: CargoState, ui: CargoUi | null): void {
    const key = ui ? JSON.stringify([s, ui]) : `${(s.kg / 1000).toFixed(1)}/${s.limitKg}`;
    const x = key === this.shown ? null : this.canvas?.getContext('2d');
    if (!x || !this.texture) return;
    this.shown = key;
    const k = T.loadingPort.screen.sharp;
    x.setTransform(k, 0, 0, k, 0, 0);
    if (ui) drawNear(x, s, ui, this.pic);
    else drawAfar(x, s.kg, s.limitKg);
    this.texture.needsUpdate = true;
  }

  /** The view square on to the screen, from where it all just fits. */
  pose(cam: THREE.PerspectiveCamera): Pose | null {
    const m = this.mesh;
    if (!m) return null;
    m.updateWorldMatrix(true, false);
    const c = m.getWorldPosition(this.at), n = m.getWorldDirection(this.out), [w, h] = T.loadingPort.screen.size;
    const d = (Math.max(h, w / cam.aspect) * T.loadingPort.screen.margin) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    return { eye: { x: c.x + n.x * d, y: c.y + n.y * d, z: c.z + n.z * d }, yaw: Math.atan2(n.x, n.z), pitch: Math.asin(-n.y) };
  }

  /** Where a point of the page falls on the screen, in its own units; null beside it. */
  point(cam: THREE.PerspectiveCamera, e: { x: number; y: number }, page: { left: number; top: number; width: number; height: number }): { x: number; y: number } | null {
    if (!this.mesh) return null;
    this.ndc.set(((e.x - page.left) / page.width) * 2 - 1, 1 - ((e.y - page.top) / page.height) * 2);
    this.caster.setFromCamera(this.ndc, cam);
    const uv = this.caster.intersectObject(this.mesh, false)[0]?.uv;
    return uv ? { x: uv.x * CARGO_W, y: (1 - uv.y) * CARGO_H } : null;
  }

  dispose(): void {
    this.texture?.dispose();
    this.material.dispose();
    this.mesh = null;
  }
}
