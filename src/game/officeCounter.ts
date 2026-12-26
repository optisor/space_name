import * as THREE from 'three';
import { GATE_WALL } from './bayPlan';

const W = 560, H = 320;

/** The words of `text` on as few lines as keep each no wider than `max`. */
function wrap(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.length - 1, joined = last < 0 ? word : `${lines[last]} ${word}`;
    if (last >= 0 && g.measureText(joined).width <= max) lines[last] = joined;
    else lines.push(word);
  }
  return lines;
}

/** A sign of `w`×`h` px: `title` over `text`, the border green when `ok` and amber when not. Null without a page to draw on. */
function signPicture(title: string, text: string, ok: boolean, w = W, h = H): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w;
  c.height = h;
  if (!g) return null;
  g.fillStyle = '#141a26';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = ok ? '#4fd27a' : '#ffb36b';
  g.lineWidth = 8;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd27a';
  g.font = "700 52px 'Work Sans', system-ui, sans-serif";
  g.fillText(title, w / 2, text ? 58 : h / 2, w - 40);
  if (!text) return c;
  g.fillStyle = '#e6edf3';
  let size = 40, lines: string[];
  do {
    g.font = `600 ${size}px 'Work Sans', system-ui, sans-serif`;
    lines = wrap(g, text, w - 48);
  } while (lines.length * size * 1.25 > h - 130 && (size -= 4) >= 20);
  lines.forEach((l, i) => g.fillText(l, w / 2, 205 + (i - (lines.length - 1) / 2) * size * 1.25, w - 48));
  return c;
}
/** What the counter's board shows: whose it is, and whether the flight is paid. */
export const boardPicture = (text: string, paid: boolean): HTMLCanvasElement | null => signPicture('FLIGHT OFFICE', text, paid);

/**
 * The flight office (flight office design): a counter with a board on a post, facing +z where you come in, the same
 * words on the board's back towards the ships; and 2.8 m along +x the door to the ship, a lit frame with a closed door
 * and its sign, a short wall either side and the dark doorway behind. The clerk is one of the crowd, standing behind the
 * counter. Signs stand as they were built.
 */
export function officeCounter(): { root: THREE.Group; show(text: string, paid: boolean): void; dispose(): void } {
  const root = new THREE.Group(), made: { dispose(): void }[] = [];
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root): THREE.Mesh => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    made.push(geometry, material);
    return m;
  };
  const paint = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const texture = (c: HTMLCanvasElement | null) => {
    const t = c && new THREE.CanvasTexture(c);
    if (t) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      made.push(t);
    }
    return t;
  };
  // The counter: a top you lean on, and its front panel.
  put(new THREE.BoxGeometry(2.6, 1.05, 0.9), paint(0x5a6470), 0, 0.525, 0).name = 'counter';
  put(new THREE.BoxGeometry(2.7, 0.06, 1.0), paint(0xc3c8cf), 0, 1.08, 0);
  // The board on two posts at its sides, over the counter's back edge: between them you see the clerk's face.
  for (const x of [-0.65, 0.65]) put(new THREE.BoxGeometry(0.12, 0.9, 0.08), paint(0x3a414c), x, 1.5, -0.4);
  put(new THREE.BoxGeometry(1.5, 0.9, 0.08), paint(0x3a414c), 0, 2.3, -0.4).name = 'board';
  const map = texture(boardPicture('', false));
  const face = new THREE.MeshBasicMaterial(map ? { map, toneMapped: false } : { color: 0x141a26 });
  put(new THREE.PlaneGeometry(1.4, 0.8), face, 0, 2.3, -0.356).name = 'screen';
  const back = put(new THREE.PlaneGeometry(1.4, 0.8), face, 0, 2.3, -0.444);
  back.name = 'screen-back';
  back.rotation.y = Math.PI;
  // The door to the ship: a frame with a lit edge and a closed door, its sign over it.
  const gate = new THREE.Group();
  gate.name = 'gate';
  gate.position.set(2.8, 0, 0);
  root.add(gate);
  const frame = paint(0x474e5a), lit = new THREE.MeshBasicMaterial({ color: 0x4fd27a });
  for (const x of [-0.75, 0.75]) {
    put(new THREE.BoxGeometry(0.14, 2.5, 0.3), frame, x, 1.25, 0, gate);
    put(new THREE.BoxGeometry(0.05, 2.43, 0.02), lit, x, 1.215, 0.16, gate);
  }
  put(new THREE.BoxGeometry(1.64, 0.14, 0.3), frame, 0, 2.43, 0, gate);
  put(new THREE.BoxGeometry(1.55, 0.05, 0.02), lit, 0, 2.43, 0.16, gate);
  put(new THREE.BoxGeometry(1.36, 2.36, 0.08), paint(0xa8b0ba), 0, 1.18, 0, gate).name = 'gate-door';
  // A short piece of wall either side and a dark panel filling the doorway behind the door: a door in a wall.
  for (const x of [-GATE_WALL.x, GATE_WALL.x]) put(new THREE.BoxGeometry(GATE_WALL.w, GATE_WALL.h, 0.2), paint(0x5a6470), x, GATE_WALL.h / 2, 0, gate).name = 'gate-wall';
  put(new THREE.BoxGeometry(1.5, 2.43, 0.03), paint(0x1a1f27), 0, 1.215, -0.12, gate).name = 'gate-dark';
  put(new THREE.BoxGeometry(1.36, 0.04, 0.1), lit, 0, 0.02, 0.05, gate);
  const signMap = texture(signPicture('TO YOUR SHIP', '', true, 560, 140));
  const sign = put(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial(signMap ? { map: signMap, toneMapped: false } : { color: 0x141a26 }), 0, 2.75, 0.02, gate);
  sign.name = 'gate-sign';
  let shown = '';
  return {
    root,
    show(text, paid) {
      const key = `${paid}${text}`;
      if (!map || key === shown) return;
      const picture = boardPicture(text, paid);
      if (!picture) return;
      shown = key;
      map.image = picture;
      map.needsUpdate = true;
    },
    dispose() {
      for (const d of made) d.dispose();
    },
  };
}
