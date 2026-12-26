import * as THREE from 'three';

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

/** What the desk's screen shows: whose it is, and the line of the bill under it, red when `warn`. Null without a page to draw on. */
export function deskPicture(text: string, warn: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = W;
  c.height = H;
  if (!g) return null;
  g.fillStyle = '#141a26';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = warn ? '#ff9a8a' : '#3a4360';
  g.lineWidth = 8;
  g.strokeRect(4, 4, W - 8, H - 8);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd27a';
  g.font = "700 52px 'Work Sans', system-ui, sans-serif";
  g.fillText('THE LENDER', W / 2, 58, W - 40);
  g.fillStyle = warn ? '#ff8a7a' : '#e6edf3';
  // A long line, with a debt and misses on it, is set smaller until it fits.
  let size = 40, lines: string[];
  do {
    g.font = `600 ${size}px 'Work Sans', system-ui, sans-serif`;
    lines = wrap(g, text, W - 48);
  } while (lines.length * size * 1.25 > H - 130 && (size -= 4) >= 20);
  lines.forEach((l, i) => g.fillText(l, W / 2, 205 + (i - (lines.length - 1) / 2) * size * 1.25, W - 48));
  return c;
}

/**
 * The lender's desk (leasing design): a desk with an upright screen on it, facing +z, where you come in, and the same
 * words on the back of its board, facing the ships. The screens stand as they were built; only their words change.
 */
export function lenderDesk(): { root: THREE.Group; show(text: string, warn: boolean): void; dispose(): void } {
  const root = new THREE.Group(), made: { dispose(): void }[] = [];
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    root.add(m);
    made.push(geometry, material);
    return m;
  };
  const paint = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  put(new THREE.BoxGeometry(2.6, 0.9, 1.2), paint(0x8a929e), 0, 0.45, 0);
  // The screen's post and the board it is set in.
  put(new THREE.BoxGeometry(0.16, 0.3, 0.08), paint(0x3a414c), 0, 1.05, -0.05);
  put(new THREE.BoxGeometry(1.5, 0.9, 0.08), paint(0x3a414c), 0, 1.6, -0.05).name = 'board';
  const first = deskPicture('', false), map = first && new THREE.CanvasTexture(first);
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    made.push(map);
  }
  const face = new THREE.MeshBasicMaterial(map ? { map, toneMapped: false } : { color: 0x141a26 });
  put(new THREE.PlaneGeometry(1.4, 0.8), face, 0, 1.6, -0.006).name = 'screen';
  // Its back, turned once as it is built: read from the ships' side of the hall.
  const back = put(new THREE.PlaneGeometry(1.4, 0.8), face, 0, 1.6, -0.094);
  back.name = 'screen-back';
  back.rotation.y = Math.PI;
  let shown = '';
  return {
    root,
    show(text, warn) {
      const key = `${warn}${text}`;
      if (!map || key === shown) return;
      const picture = deskPicture(text, warn);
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
