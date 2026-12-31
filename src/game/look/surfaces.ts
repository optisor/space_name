/**
 * What the station is made of (station graphics design): small pictures that repeat, worked out from noise. The colour is
 * the piece's own; a picture says how light a spot is, which way it leans and how rough it is.
 */
export type Surf = 'plank' | 'wood' | 'steel' | 'leather' | 'cloth' | 'plaster' | 'stone' | 'tile' | 'panel' | 'deck' | 'paint' | 'leaf' | 'brick';
const S = 512;
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Noise that repeats after `px`, `py` cells. */
function vn(u: number, v: number, px: number, py: number, s: number): number {
  const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  const a = ((i % px) + px) % px, b = (a + 1) % px, c = ((j % py) + py) % py, d = (c + 1) % py;
  return (hash(a, c, s) * (1 - f) + hash(b, c, s) * f) * (1 - g) + (hash(a, d, s) * (1 - f) + hash(b, d, s) * f) * g;
}
const fb = (u: number, v: number, px: number, py: number, s: number) => vn(u, v, px, py, s) * 0.5 + vn(u, v, px * 2, py * 2, s + 1) * 0.3 + vn(u, v, px * 4, py * 4, s + 2) * 0.2;
/** Cells: how near the nearest middle, how near the edge between two, and whose cell. */
function cells(u: number, v: number, n: number, s: number): [number, number, number] {
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
    const m = (((i + p) % n) + n) % n, k = (((j + q) % n) + n) % n, dx = i + p + hash(m, k, s) - x, dy = j + q + hash(m, k, s + 1) - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < a) { b = a; a = d; id = hash(m, k, s + 2); } else if (d < b) b = d;
  }
  return [a, b - a, id];
}
const st = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Each gives: colour (times the piece's), height, roughness. `m`: how many metres it covers; `n`: how strong its relief is. */
const LOOK: Readonly<Record<Surf, { m: number; n: number; metal: number; f: (u: number, v: number) => [number, number, number] }>> = {
  plank: { m: 2.4, n: 0.5, metal: 0, f: (u, v) => {
    const row = Math.floor(v * 14), w = v * 14 - row, off = hash(row, 3, 9), q = (u + off) * 1, seg = Math.floor(q * 2), e = q * 2 - seg, id = hash(row, ((seg % 2) + 2) % 2, 4);
    const g = vn(u + id, v, 5, 230, 11) * 0.55 + vn(u, v + id * 0.1, 14, 128, 12) * 0.45, ring = vn(u + id * 3, v, 3, 42, 14), gap = Math.min(st(0, 0.045, w), st(1, 0.955, w), st(0, 0.012, e), st(1, 0.988, e));
    return [(0.62 + 0.5 * id) * (0.72 + 0.4 * g) * (0.86 + 0.24 * ring) * (0.3 + 0.7 * gap), gap * 0.8 + g * 0.13, mix(0.8, 0.34 + 0.2 * g, gap)];
  } },
  wood: { m: 1.3, n: 0.35, metal: 0, f: (u, v) => {
    const b = fb(u, v, 2, 5, 21), r = 0.5 + 0.5 * Math.sin((v * 9 + b * 2.2) * 6.283), g = vn(u, v, 8, 256, 23);
    return [(0.72 + 0.3 * r) * (0.8 + 0.28 * g), g * 0.25, 0.3 + 0.14 * g];
  } },
  steel: { m: 1, n: 0.25, metal: 1, f: (u, v) => {
    const g = vn(u, v, 6, 256, 31) * 0.6 + vn(u, v, 3, 128, 32) * 0.4, k = fb(u, v, 5, 5, 33);
    return [0.86 + 0.14 * g, g * 0.5, 0.2 + 0.2 * g + 0.22 * st(0.45, 0.75, k)];
  } },
  leather: { m: 0.55, n: 0.3, metal: 0, f: (u, v) => {
    const [, e, id] = cells(u, v, 44, 41), k = fb(u, v, 4, 4, 44), h = st(0, 0.28, e);
    return [(0.72 + 0.28 * h) * (0.82 + 0.3 * k) * (0.95 + 0.1 * id), h * 0.6 + k * 0.3, 0.36 + 0.2 * (1 - h) + 0.15 * k];
  } },
  cloth: { m: 0.34, n: 0.6, metal: 0, f: (u, v) => {
    const a = Math.sin(u * 6.283 * 48), b = Math.sin(v * 6.283 * 48), o = (Math.floor(u * 48) + Math.floor(v * 48)) % 2, h = o ? Math.abs(a) : Math.abs(b), k = fb(u, v, 6, 6, 51);
    return [(0.7 + 0.3 * h) * (0.85 + 0.25 * k), h * 0.5, 0.95];
  } },
  plaster: { m: 2.6, n: 0.7, metal: 0, f: (u, v) => { const a = fb(u, v, 5, 5, 61), b = fb(u, v, 32, 32, 62); return [0.88 + 0.12 * a + 0.04 * b, a * 0.5 + b * 0.35, 0.86]; } },
  stone: { m: 1.6, n: 0.12, metal: 0, f: (u, v) => {
    const [d, e, id] = cells(u, v, 34, 71), on = id > 0.42 ? st(0.02, 0.1, e) * st(0.62, 0.5, d) : 0, [d2, , i2] = cells(u, v, 90, 74), k = i2 > 0.6 ? st(0.4, 0.3, d2) : 0;
    return [mix(mix(0.84, 0.55 + 0.5 * i2, k * 0.6), 0.45 + 0.85 * id, on), 0.5, 0.2 + 0.08 * on];
  } },
  tile: { m: 1.2, n: 1.2, metal: 0, f: (u, v) => {
    const x = u * 8, y = v * 8, i = Math.floor(x), j = Math.floor(y), a = Math.min(x - i, 1 - x + i, y - j, 1 - y + j), g = st(0.015, 0.06, a), id = hash(i, j, 81);
    return [mix(0.55, 0.88 + 0.16 * id, g), g * 0.7 + 0.06 * vn(u, v, 24, 24, 83), mix(0.9, 0.14, g)];
  } },
  panel: { m: 2.4, n: 1.6, metal: 0.25, f: (u, v) => {
    const x = u * 2, y = v * 3, i = Math.floor(x), j = Math.floor(y), a = Math.min((x - i) * 1.5, (1 - x + i) * 1.5, y - j, 1 - y + j), g = st(0.008, 0.022, a), id = hash(i, j, 91), k = fb(u, v, 6, 6, 92), s = vn(u, v, 4, 220, 93);
    const rx = Math.abs(Math.abs(x - i - 0.5) - 0.44) * 1.5, ry = Math.abs(Math.abs(y - j - 0.5) - 0.42), rv = st(0.02, 0.012, Math.hypot(rx, ry));
    return [mix(0.4, 0.86 + 0.1 * id + 0.08 * k, g) * (0.94 + 0.06 * s), g * 0.6 + rv * 0.35, mix(0.8, 0.36 + 0.24 * k, g)];
  } },
  deck: { m: 1.2, n: 0.8, metal: 0.75, f: (u, v) => {
    const x = u * 16, y = v * 16, i = Math.floor(x), j = Math.floor(y), a = (i + j) % 2 ? 0.785 : -0.785, p = x - i - 0.5, q = y - j - 0.5, l = p * Math.cos(a) + q * Math.sin(a), t = -p * Math.sin(a) + q * Math.cos(a), b = st(0.12, 0.05, Math.abs(t)) * st(0.44, 0.34, Math.abs(l)), k = fb(u, v, 4, 4, 101), e = Math.min(u, 1 - u, v, 1 - v), g = st(0.002, 0.006, e);
    return [(0.62 + 0.3 * b + 0.3 * k) * (0.4 + 0.6 * g), b * 0.6 + g * 0.5, 0.5 - 0.18 * b + 0.2 * k];
  } },
  paint: { m: 1.1, n: 0.35, metal: 0, f: (u, v) => { const k = fb(u, v, 7, 7, 111), s = st(0.72, 0.8, vn(u, v, 5, 180, 112)) * st(0.5, 0.7, k), o = vn(u, v, 200, 200, 113); return [0.93 + 0.07 * k + 0.12 * s, 0.4 - s * 0.3 + o * 0.12, 0.38 + 0.18 * k + 0.2 * s]; } },
  brick: { m: 1.5, n: 1.3, metal: 0, f: (u, v) => {
    const y = v * 18, j = Math.floor(y), x = u * 6 + (j % 2) * 0.5, i = Math.floor(x), a = Math.min((x - i) * 3, (1 - x + i) * 3, y - j, 1 - y + j), g = st(0.04, 0.12, a), id = hash(((i % 6) + 6) % 6, j, 131), k = fb(u, v, 24, 24, 132);
    return [mix(0.6, 0.62 + 0.45 * id, g) * (0.8 + 0.3 * k), g * 0.6 + 0.3 * k, 0.88];
  } },
  leaf: { m: 0.3, n: 0.6, metal: 0, f: (u, v) => { const k = fb(u, v, 5, 5, 121); return [0.8 + 0.35 * k, k * 0.4, 0.42]; } },
};

export const SURFS = Object.keys(LOOK) as Surf[];
/** How many metres a picture covers, and how much of a metal it is. */
export const sizeOf = (s: Surf): number => LOOK[s].m;
export const metalOf = (s: Surf): number => LOOK[s].metal;
export const PICTURE = S;

/** The picture of one: its lean (x, y), its roughness, and the root of its lightness, a byte each. */
export function drawSurface(s: Surf): Uint8Array<ArrayBuffer> {
  const L = LOOK[s], out = new Uint8Array(S * S * 4), h = new Float32Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const k = j * S + i, [c, e, r] = L.f((i + 0.5) / S, (j + 0.5) / S);
    h[k] = e;
    out[k * 4 + 2] = Math.min(255, r * 255);
    out[k * 4 + 3] = Math.min(255, Math.sqrt(Math.max(0, c) / 1.5) * 255);
  }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (h[j * S + ((i + 1) % S)] - h[j * S + ((i + S - 1) % S)]) * -4 * L.n, y = (h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i]) * -4 * L.n, l = 1 / Math.sqrt(x * x + y * y + 1), k = (j * S + i) * 4;
    out[k] = (x * l * 0.5 + 0.5) * 255;
    out[k + 1] = (y * l * 0.5 + 0.5) * 255;
  }
  return out;
}
