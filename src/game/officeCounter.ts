import * as THREE from 'three';

/** A sign of `w`×`h` px: `title` over `text`, or alone; the border and the text green when `ok` and amber when not. Null without a page to draw on. */
export function signPicture(title: string, text: string, ok: boolean, w = 1020, h = 225): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w;
  c.height = h;
  if (!g) return null;
  g.fillStyle = '#141a26';
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd27a';
  g.font = `700 ${Math.round(h * (text ? 0.42 : 0.56))}px 'Work Sans', system-ui, sans-serif`;
  g.fillText(title, w / 2, h * (text ? 0.33 : 0.53), w - 50);
  if (!text) return c;
  g.fillStyle = ok ? '#4fd27a' : '#ffb36b';
  g.font = `600 ${Math.round(h * 0.29)}px 'Work Sans', system-ui, sans-serif`;
  g.fillText(text, w / 2, h * 0.74, w - 50);
  return c;
}
/** What the counter's board shows: whose it is, and whether the flight is paid. */
export const boardPicture = (text: string, paid: boolean): HTMLCanvasElement | null => signPicture('FLIGHT OFFICE', text, paid);

/** m: how wide the office is outside, how far its walls reach behind the counter's middle, and before it. */
export const BOOTH = { half: 1.83, back: 2.0, front: 0.35 } as const;

/**
 * The flight office (flight office design): a counter facing +z between two side walls under a lit roof, its back to the
 * window, and over the roof its sign with whether the flight is paid. The clerk is one of the crowd, standing behind the
 * counter. The sign stands as it was built.
 */
export function officeCounter(): { root: THREE.Group; /** Hung by who builds it where it is never hidden: with another number of lamps every shader is another. */ lamp: THREE.PointLight; show(text: string, paid: boolean): void; dispose(): void } {
  const root = new THREE.Group(), made: { dispose(): void }[] = [];
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    root.add(m);
    made.push(geometry, material);
    return m;
  };
  const paint = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  // The counter: a top you lean on, and its front panel.
  put(new THREE.BoxGeometry(2.6, 1.05, 0.9), paint(0x5a6470), 0, 0.525, 0).name = 'counter';
  put(new THREE.BoxGeometry(2.7, 0.06, 1.0), paint(0xc3c8cf), 0, 1.08, 0);
  put(new THREE.BoxGeometry(2.62, 0.5, 0.03), paint(0xa9794a), 0, 0.62, 0.46);
  // Walls either side and a roof with two lamps in it.
  const deep = BOOTH.back + BOOTH.front, mid = (BOOTH.front - BOOTH.back) / 2;
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.16, 2.9, deep), paint(0x4a5563), s * (BOOTH.half - 0.08), 1.45, mid).name = 'side';
  put(new THREE.BoxGeometry(BOOTH.half * 2 + 0.1, 0.16, deep + 0.3), paint(0x4a5563), 0, 2.95, mid + 0.1);
  for (const z of [0.1, -1.2]) put(new THREE.BoxGeometry(3, 0.05, 0.25), new THREE.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false }), 0, 2.85, z);
  const lamp = new THREE.PointLight(0xffe2b0, 14, 7);
  lamp.position.set(0, 2.5, -0.4);
  put(new THREE.BoxGeometry(3.5, 0.85, 0.08), paint(0x3a414c), 0, 3.46, 0.4).name = 'board';
  const c = boardPicture('', false), map = c && new THREE.CanvasTexture(c);
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    made.push(map);
  }
  put(new THREE.PlaneGeometry(3.4, 0.75), new THREE.MeshBasicMaterial(map ? { map, toneMapped: false } : { color: 0x141a26 }), 0, 3.46, 0.45).name = 'screen';
  let shown = '';
  return {
    root,
    lamp,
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
