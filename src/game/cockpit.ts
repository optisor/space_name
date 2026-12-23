import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { CABIN_HALF_WIDTH, DASH_IDS, focusPose, pickScreen, screenRects, toCabin, type ScreenId, type ScreenRect } from './cockpitLayout';
import type { ItemId } from '../data/items';
import type { ScreenLine } from './screens';
import { worldScreenLayout } from './screenMounts';

export { clampLook, type ScreenId } from './cockpitLayout';

const DEG = Math.PI / 180;
/** Cabin shell, m from the eye: floor, ceiling, the front arc's radius and reach, the window's sill and top, the back wall. */
const SHELL = { floor: -1.05, ceil: 0.7, front: 1.3, frontArc: 67 * DEG, window: 50 * DEG, pillar: 24 * DEG, sill: -0.32, top: 0.5, back: 0.95 };
/** The cabin lamp: warm and dim so the screens read clearly; candela when shown. */
const LAMP = { color: 0xffc890, intensity: 1.6, range: 4, at: new THREE.Vector3(0, 0.55, 0.15) };
/** Screen colours: text and bar green on dark, amber for a warning. */
const INK = { bg: '#04140b', text: '#5dff8f', title: '#b4ffcb', warn: '#ffb030', track: '#0f3a1f', warnTrack: '#3a2a0c', rule: '#1d5a33' };
const FONT = '"Pixelify Sans", monospace';

interface Screen {
  rect: ScreenRect;
  canvas: HTMLCanvasElement | null;
  texture: THREE.CanvasTexture | null;
  material: THREE.MeshBasicMaterial;
}

/** Whether a picture can be drawn: an image still loading or broken would throw. */
function imageReady(img: CanvasImageSource): boolean {
  return !(typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement) || (img.complete && img.naturalWidth > 0);
}

/** A canvas when there is a page to make one (none in node tests). */
export function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Paints a screen's lines onto a canvas (the first line is the title): the cockpit's screens and the hatch
 * screens. False when the canvas gives no 2D context.
 */
export function paintScreen(canvas: HTMLCanvasElement, lines: readonly ScreenLine[], icons: Readonly<Partial<Record<ItemId, CanvasImageSource>>> | null): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const W = canvas.width, H = canvas.height, pad = Math.round(H * 0.06);
  ctx.fillStyle = INK.bg;
  ctx.fillRect(0, 0, W, H);
  // Each line takes a row; a line with a bar takes a little more for the bar under it, one with pictures
  // the label's row, the pictures (1.6 rows) and a gap (0.2).
  const units = lines.reduce((n, l) => n + (l.pics ? 2.8 : l.bar !== undefined ? 1.5 : 1), 0) || 1;
  const row = Math.min(H * 0.12, (H - 2 * pad) / units);
  const px = Math.max(8, Math.floor(row * 0.78));
  const width = W - 2 * pad;
  ctx.textBaseline = 'top';
  let y = pad;
  lines.forEach((l, i) => {
    const title = i === 0;
    ctx.font = `${title ? 700 : 500} ${px}px ${FONT}`;
    ctx.fillStyle = l.warn ? INK.warn : title ? INK.title : INK.text;
    ctx.fillText(l.text, pad, y + (row - px) / 2, width);
    y += row;
    if (title) {
      ctx.fillStyle = INK.rule;
      ctx.fillRect(pad, y - 2, width, 2);
    }
    if (l.bar !== undefined) {
      const bh = Math.max(4, Math.round(row * 0.3)), share = Math.max(0, Math.min(1, Number.isFinite(l.bar) ? l.bar : 0));
      ctx.fillStyle = l.warn ? INK.warnTrack : INK.track;
      ctx.fillRect(pad, y, width, bh);
      ctx.fillStyle = l.warn ? INK.warn : INK.text;
      ctx.fillRect(pad, y, Math.round(width * share), bh);
      y += row * 0.5;
    }
    if (l.pics) {
      const size = Math.min(row * 1.6, width / l.pics.length - 6);
      l.pics.forEach((id, k) => {
        const x = pad + k * (size + 6);
        ctx.fillStyle = INK.track;
        ctx.fillRect(x, y, size, size);
        const img = id ? icons?.[id] : null;
        if (img && imageReady(img)) ctx.drawImage(img, x, y, size, size);
        else {
          ctx.strokeStyle = INK.rule;
          ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
        }
      });
      y += size + row * 0.2;
    }
  });
  return true;
}

/**
 * Paints a piece's world screen (equipment screens): the title and its status lines as 4 rows filling the canvas
 * (`worldScreenLayout`), each line's text shrunk to fit the width, a bar thin under its row's text. Big enough to read
 * from a few metres. False when the canvas gives no 2D context.
 */
export function paintWorldScreen(canvas: HTMLCanvasElement, lines: readonly ScreenLine[]): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const W = canvas.width, H = canvas.height, L = worldScreenLayout(W, H, 4);
  ctx.fillStyle = INK.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'top';
  lines.slice(0, 4).forEach((l, i) => {
    const title = i === 0, top = L.pad + i * L.row, weight = title ? 700 : 500;
    let px = title ? L.titlePx : L.px;
    ctx.font = `${weight} ${px}px ${FONT}`;
    const fitted = L.fit(px, ctx.measureText(l.text).width);
    if (fitted !== px) ctx.font = `${weight} ${(px = fitted)}px ${FONT}`;
    ctx.fillStyle = l.warn ? INK.warn : title ? INK.title : INK.text;
    // Without a bar the text sits in the middle of its row; with one, over the bar at the row's foot.
    const textTop = l.bar !== undefined ? top + L.gap : top + (L.row - px) / 2;
    ctx.fillText(l.text, L.pad, textTop, L.width);
    if (title) {
      ctx.fillStyle = INK.rule;
      ctx.fillRect(L.pad, top + L.row - 2, L.width, 2);
    }
    if (l.bar !== undefined) {
      const share = Math.max(0, Math.min(1, Number.isFinite(l.bar) ? l.bar : 0)), by = top + L.row - L.gap - L.bar;
      ctx.fillStyle = l.warn ? INK.warnTrack : INK.track;
      ctx.fillRect(L.pad, by, L.width, L.bar);
      ctx.fillStyle = l.warn ? INK.warn : INK.text;
      ctx.fillRect(L.pad, by, Math.round(L.width * share), L.bar);
    }
  });
  return true;
}

/**
 * The lander's cockpit (cockpit design, 2 and 3): a low-poly cabin around the seated eye with a curved front window
 * between two pillars, a dashboard of four screens, a screen on each side wall, a seat and an overhead strip of lights.
 * Built once and hidden while nobody is aboard. Its lamp stays in the scene for good and is only dimmed to nothing,
 * since adding a light later would recompile every lit material.
 */
export class Cockpit {
  private readonly root = new THREE.Group();
  private readonly lamp = new THREE.PointLight(LAMP.color, 0, LAMP.range, 2);
  private readonly screens = new Map<ScreenId, Screen>();
  private readonly rects = screenRects();
  private readonly at: Vec3 = { x: 0, y: 0, z: 0 };
  private yaw = 0;
  private shown = false;
  private icons: Readonly<Partial<Record<ItemId, CanvasImageSource>>> | null = null;

  constructor(
    private readonly add: (o: THREE.Object3D, key: string) => void,
    private readonly remove: (o: THREE.Object3D) => void,
  ) {
    this.root.rotation.order = 'YXZ';
    this.build();
    this.root.visible = false;
    this.add(this.root, 'cockpit');
    this.add(this.lamp, 'cockpit-lamp');
  }

  /** Sets the seated eye's world position and the cabin's facing (the lander's yaw; straight ahead is that yaw's forward). */
  place(at: Vec3, yaw: number, turn?: THREE.Quaternion): void {
    this.at.x = at.x;
    this.at.y = at.y;
    this.at.z = at.z;
    this.yaw = yaw;
    this.root.position.set(at.x, at.y, at.z);
    // Flying, the cabin leans with the ship (`turn`, its yaw included); standing, its floor is level.
    if (turn) this.root.quaternion.copy(turn);
    else this.root.rotation.set(0, yaw, 0);
    this.root.updateMatrixWorld();
    this.lamp.position.copy(LAMP.at).applyMatrix4(this.root.matrixWorld);
  }

  /** The camera's position when seated. */
  seatEye(): Vec3 {
    return { ...this.at };
  }

  /** The item pictures the Equip screen draws (none until they are decoded). */
  setIcons(images: Readonly<Partial<Record<ItemId, CanvasImageSource>>> | null): void {
    this.icons = images;
  }

  show(on: boolean): void {
    this.shown = on;
    this.root.visible = on;
    this.lamp.intensity = on ? LAMP.intensity : 0;
  }

  /** Redraws one screen's canvas from its lines; the first line is the title. The caller decides how often. */
  draw(id: ScreenId, lines: readonly ScreenLine[]): void {
    const s = this.screens.get(id);
    if (!s || !s.canvas || !s.texture) return;
    if (paintScreen(s.canvas, lines, this.icons)) s.texture.needsUpdate = true;
  }

  /** The nearest screen a world ray meets, or null (also while hidden). */
  pick(origin: Vec3, dir: Vec3): ScreenId | null {
    if (!this.shown) return null;
    return pickScreen(this.rects, toCabin(origin, this.at, this.yaw), toCabin(dir, { x: 0, y: 0, z: 0 }, this.yaw));
  }

  /** The world eye, yaw and pitch of the camera looking square at a screen. */
  focusPose(id: ScreenId): { eye: Vec3; yaw: number; pitch: number } {
    return focusPose(this.rects.find((r) => r.id === id)!, this.at, this.yaw);
  }

  /** Takes the cabin and its lamp out of the scene and frees their geometry, materials and screen textures. */
  dispose(): void {
    this.remove(this.root);
    this.remove(this.lamp);
    this.lamp.dispose();
    const mats = new Set<THREE.Material>();
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      mats.add(o.material as THREE.Material);
    });
    for (const m of mats) m.dispose();
    for (const s of this.screens.values()) s.texture?.dispose();
    this.screens.clear();
  }

  private build(): void {
    const g = this.root;
    // Matte throughout: metal inside went black where the lamp does not reach.
    const matte = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, flatShading: true });
    const panel = matte(0x8c9099);
    const trim = matte(0x4a4f58);
    const dark = matte(0x2a2e35);
    const seat = matte(0x3d4654);
    const floor = matte(0x33363c);
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.rotation.set(rx, ry, 0, 'YXZ');
      b.castShadow = b.receiveShadow = true;
      g.add(b);
      return b;
    };
    const S = SHELL, R = S.front, hw = CABIN_HALF_WIDTH;

    // Floor, ceiling, side walls and the back wall with its hatch.
    const depth = S.back + R;
    box(2 * hw, 0.06, depth, floor, 0, S.floor - 0.03, (S.back - R) / 2);
    box(2 * hw, 0.06, depth, panel, 0, S.ceil + 0.03, (S.back - R) / 2);
    const wallFrom = -R * Math.cos(S.frontArc), wallLen = S.back - wallFrom, wallH = S.ceil - S.floor;
    for (const sx of [-1, 1]) box(0.06, wallH, wallLen, panel, sx * (hw + 0.03), (S.ceil + S.floor) / 2, (S.back + wallFrom) / 2);
    box(2 * hw, wallH, 0.06, panel, 0, (S.ceil + S.floor) / 2, S.back + 0.03);
    box(0.8, 1.3, 0.04, trim, 0, S.floor + 0.75, S.back - 0.01);

    // The front: an arc of segments, solid beyond the window and below its sill and above its top, open between.
    const segs = 10, step = (2 * S.frontArc) / segs, chord = 2 * R * Math.sin(step / 2) + 0.02, mid = R * Math.cos(step / 2);
    for (let k = 0; k < segs; k++) {
      const a = -S.frontArc + (k + 0.5) * step;
      const x = mid * Math.sin(a), z = -mid * Math.cos(a);
      const open = Math.abs(a) < S.window;
      if (!open) box(chord, wallH, 0.06, panel, x, (S.ceil + S.floor) / 2, z, 0, -a);
      else {
        box(chord, S.sill - S.floor, 0.06, panel, x, (S.sill + S.floor) / 2, z, 0, -a);
        box(chord, S.ceil - S.top, 0.06, panel, x, (S.ceil + S.top) / 2, z, 0, -a);
        // The sill shelf between the dashboard and the window.
        box(chord * 0.85, 0.04, 0.32, trim, 0.84 * x, S.sill - 0.02, 0.84 * z, 0, -a);
      }
    }
    // Window frame: the two pillars and a lip along the top and the sill edge.
    for (const a of [-S.pillar, S.pillar]) box(0.09, S.top - S.sill, 0.1, trim, (R - 0.02) * Math.sin(a), (S.top + S.sill) / 2, -(R - 0.02) * Math.cos(a), 0, -a);
    for (const a of [-S.window, S.window]) box(0.07, S.top - S.sill, 0.08, trim, (R - 0.02) * Math.sin(a), (S.top + S.sill) / 2, -(R - 0.02) * Math.cos(a), 0, -a);

    // Dashboard: four tilted panels under the window, each carrying a screen, on a front below them.
    const rects = this.rects;
    for (const r of rects) {
      const back = (d: number) => ({ x: r.c.x - r.n.x * d, y: r.c.y - r.n.y * d, z: r.c.z - r.n.z * d });
      if (DASH_IDS.includes(r.id)) {
        const p = back(0.04);
        box(0.52, 0.5, 0.05, dark, p.x, p.y, p.z, r.rx, r.ry);
        const a = -r.ry;
        box(0.52, -0.7 - S.floor, 0.05, trim, 0.76 * Math.sin(a), (S.floor - 0.7) / 2, -0.76 * Math.cos(a), 0, -a);
      }
      // A bezel behind every screen.
      const b = back(0.018);
      box(r.w + 0.05, r.h + 0.05, 0.03, dark, b.x, b.y, b.z, r.rx, r.ry);
    }

    // The screens: unlit planes showing their canvases.
    const [cw, ch] = T.cockpit.screenPx;
    for (const r of rects) {
      const canvas = makeCanvas(cw, ch);
      const texture = canvas ? new THREE.CanvasTexture(canvas) : null;
      if (texture) texture.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.MeshBasicMaterial({ color: texture ? 0xffffff : 0x0a1a10, map: texture, toneMapped: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), material);
      m.position.set(r.c.x, r.c.y, r.c.z);
      m.rotation.set(r.rx, r.ry, 0, 'YXZ');
      g.add(m);
      this.screens.set(r.id, { rect: r, canvas, texture, material });
      if (canvas) this.draw(r.id, [{ text: r.id.toUpperCase() }]);
    }

    // The seat: cushion, back, headrest and armrests, below and behind the eye.
    box(0.56, 0.12, 0.55, seat, 0, -0.72, 0.12);
    box(0.56, 0.82, 0.1, seat, 0, -0.28, 0.44, -0.12);
    box(0.32, 0.2, 0.08, seat, 0, 0.22, 0.47, -0.12);
    for (const sx of [-1, 1]) box(0.08, 0.06, 0.42, trim, sx * 0.33, -0.48, 0.1);
    box(0.3, -0.78 - S.floor, 0.3, trim, 0, (S.floor - 0.78) / 2, 0.15);

    // Overhead strip with small lit buttons.
    box(0.5, 0.06, 1.1, dark, 0, S.ceil - 0.03, -0.05);
    const lights = [0x5dff8f, 0xffb030, 0xbfe8ff, 0x5dff8f, 0xff6a5a, 0x5dff8f];
    const glow = new Map<number, THREE.MeshBasicMaterial>();
    lights.forEach((c, i) => {
      if (!glow.has(c)) glow.set(c, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
      for (const sx of [-1, 1]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.035), glow.get(c)!);
        l.position.set(sx * 0.12, S.ceil - 0.065, -0.45 + i * 0.16);
        g.add(l);
      }
    });
  }
}
