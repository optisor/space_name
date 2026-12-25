import {
  BASALT, BIF, BRECCIA, CRYO_ICE, DOLERITE, GABBRO, GOSSAN, GRANITE, GRAVEL, ICE_CRUST, ICY_ROCK, IMPACT_MELT, INTRUSION, IRON_NICKEL, KIMBERLITE,
  LATERITE, LEUCOGRANITE, LIMESTONE, material, METHANE_ICE, PALLASITE, PERIDOTITE, PHYLLIC, POTASH, POTASSIC, PROPYLITIC, REGOLITH, SALT,
  SANDSTONE, SHALE, SILTSTONE, SKARN, STAINED_ICE, VEIN_QUARTZ,
} from '../geology/materials';

/**
 * Drawings for the geology books (geology books design). Rocks have the colours they have in the ground of the game, and the marks geologists
 * put on real sections: bricks for limestone, dots for sandstone, dashes for shale, crosses for granite. A drawing is the inside of an SVG,
 * 1000 wide and 420 high.
 */
const MARK: Readonly<Record<string, string>> = {
  cross: '<path d="M8 4v8M4 8h8M22 18v8M18 22h8"/>', vee: '<path d="M4 5l4 7 4-7M18 19l4 7 4-7"/>', brick: '<path d="M0 1H28M0 15H28M7 1V15M21 15V29"/>',
  dash: '<path d="M2 7H14M16 21H28"/>', dot: '<path d="M6 6h.1M20 8h.1M12 18h.1M25 22h.1M3 24h.1" stroke-width="3.4" stroke-linecap="round"/>', square: '<path d="M5 5h8v8H5zM18 18h7v7h-7z"/>',
  line: '<path d="M0 4H28M0 18H28" stroke-width="6"/>', stone: '<ellipse cx="8" cy="8" rx="6" ry="4"/><ellipse cx="21" cy="20" rx="6" ry="4.5"/><circle cx="22" cy="5" r="2"/>',
  tri: '<path d="M4 12l5-9 5 9zM17 25l4-8 6 7z"/>', diag: '<path d="M0 28L28 0M-7 7L7 -7M21 35L35 21"/>', grit: '<path d="M4 9l4-3M18 6l3 3M10 21l4 2M22 22l3-3" stroke-width="2.4"/>', drop: '<circle cx="8" cy="8" r="4" fill="#0005"/><circle cx="21" cy="21" r="5" fill="#0005"/>',
};
const MARKS = new Map<number, string>([
  [GRANITE, 'cross'], [LEUCOGRANITE, 'cross'], [INTRUSION, 'cross'], [GABBRO, 'vee'], [PERIDOTITE, 'vee'], [BASALT, 'vee'], [DOLERITE, 'vee'], [LIMESTONE, 'brick'], [SHALE, 'dash'], [SILTSTONE, 'dash'],
  [SANDSTONE, 'dot'], [SALT, 'square'], [POTASH, 'square'], [BIF, 'line'], [GRAVEL, 'stone'], [LATERITE, 'stone'], [BRECCIA, 'tri'], [KIMBERLITE, 'tri'], [IMPACT_MELT, 'grit'], [REGOLITH, 'dot'], [GOSSAN, 'grit'],
  [SKARN, 'drop'], [PROPYLITIC, 'grit'], [PHYLLIC, 'grit'], [POTASSIC, 'cross'], [PALLASITE, 'drop'], [IRON_NICKEL, 'diag'], [ICE_CRUST, 'diag'], [METHANE_ICE, 'drop'], [CRYO_ICE, 'diag'], [STAINED_ICE, 'grit'], [ICY_ROCK, 'grit'],
]);
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export const SKY = '#1b2740', SPACE = '#070a12', RIVER = '#3b7fa8', GOLD = '#ffd24a', INK = '#2b241b', ORE = '#ffb347', FLUID = '#ff7a59', COLD = '#6fc3ff';

/** The fill of a rock, with its marks. */
export const rock = (m: number): string => `url(#rk${m})`;
/** A whole drawing, with the rocks it uses. */
export function drawing(body: string, cls = ''): string {
  const used = [...new Set([...body.matchAll(/url\(#rk(\d+)\)/g)].map((m) => Number(m[1])))];
  const defs = used.map((m) => `<pattern id="rk${m}" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="${hex(material(m).color)}"/><g fill="none" stroke="#000" stroke-opacity=".2" stroke-width="1.8">${MARK[MARKS.get(m) ?? 'grit']}</g></pattern>`).join('');
  return `<svg viewBox="0 0 1000 420" class="${cls}"><defs>${defs}</defs>${body}</svg>`;
}

type F = (x: number) => number;
const run = (f: F, a: number, b: number) => Array.from({ length: 41 }, (_, i) => a + ((b - a) * i) / 40).map((x) => `${x.toFixed(0)},${f(x).toFixed(1)}`);
export const flat = (y: number): F => () => y;
export const hill = (y: number, h: number, x0 = 500, w = 210): F => (x) => y - h * Math.exp(-(((x - x0) / w) ** 2)) - 4 * Math.sin(x / 43);
/** What lies between two lines, from `a` to `b`. */
export const between = (top: F, low: F, fill: string, a = 0, b = 1000): string => `<polygon points="${run(top, a, b).join(' ')} ${run(low, a, b).reverse().join(' ')}" fill="${fill}"/>`;
/** All of the ground below a line. */
export const below = (top: F, fill: string, a = 0, b = 1000): string => between(top, flat(424), fill, a, b);
export const sky = (c = SKY): string => `<rect width="1000" height="420" fill="${c}"/>`;
export const shape = (d: string, fill: string, more = ''): string => `<path d="${d}" fill="${fill}" ${more}/>`;
export const line = (d: string, c: string, w = 3, more = ''): string => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" ${more}/>`;
export const text = (x: number, y: number, t: string, at: 'start' | 'middle' | 'end' = 'middle'): string => `<text x="${x}" y="${y}" text-anchor="${at}" class="lb">${t}</text>`;
export const arrow = (x0: number, y0: number, x1: number, y1: number, c: string, w = 5): string => {
  const a = Math.atan2(y1 - y0, x1 - x0), h = 9 + w, p = (q: number) => `${(x1 - h * Math.cos(a + q)).toFixed(1)},${(y1 - h * Math.sin(a + q)).toFixed(1)}`;
  return `<path d="M${x0},${y0}L${x1},${y1}M${p(0.5)}L${x1},${y1}L${p(-0.5)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
};
/** Grains strewn in a round or flat patch, always the same for the same place. */
export function grains(x: number, y: number, rx: number, ry: number, n: number, c: string, r = 4): string {
  let s = '', k = Math.abs(Math.round(x * 7 + y * 13 + n)) + 1;
  const next = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const a = next() * 6.283, q = Math.sqrt(next());
    s += `<circle cx="${(x + rx * q * Math.cos(a)).toFixed(1)}" cy="${(y + ry * q * Math.sin(a)).toFixed(1)}" r="${(r * (0.6 + 0.7 * next())).toFixed(1)}"/>`;
  }
  return `<g fill="${c}">${s}</g>`;
}
/** The same picture seen from the other side: an exercise is not the picture you have just read. */
export const mirror = (body: string): string => `<g transform="translate(1000) scale(-1 1)">${body}</g>`;

export type Look = 'grains' | 'fine' | 'sheets' | 'sand' | 'bands' | 'holes' | 'pebbles' | 'glass' | 'bits' | 'metal' | 'gems' | 'sugar' | 'big';
/** A piece of rock in the hand, drawn by how it looks close up. */
export function stone(colour: number, look: Look, second = '#ffffff', third = '#22252b'): string {
  const c = hex(colour), out = 'M14 62Q8 40 26 26Q42 8 66 14Q92 12 104 34Q118 52 106 74Q96 96 66 94Q28 98 14 62Z', g = (x: number, y: number, rx: number, ry: number, n: number, f: string, r: number) => grains(x, y, rx, ry, n, f, r);
  const facets = (n: number, r: number) => Array.from({ length: n }, (_, i) => {
    const a = i * 2.4, q = Math.sqrt((i + 0.5) / n), x = 61 + 44 * q * Math.cos(a), y = 54 + 38 * q * Math.sin(a), t = i * 1.3;
    return `<polygon points="${[0, 1, 2, 3, 4].map((k) => `${(x + r * (0.7 + 0.4 * ((k * 7 + i) % 3) / 2) * Math.cos(t + k * 1.26)).toFixed(1)},${(y + r * Math.sin(t + k * 1.26)).toFixed(1)}`).join(' ')}" fill="${[second, third, c, c][((i * 7919 + i * i * 31) % 97) % 4]}"/>`;
  }).join('');
  const inside: Record<Look, string> = {
    grains: facets(46, 6.5), big: facets(16, 12), fine: g(61, 54, 46, 40, 40, '#ffffff22', 1.4), sugar: g(61, 54, 48, 42, 130, second, 2.6) + g(63, 52, 48, 42, 60, '#0002', 2.2),
    sheets: [24, 34, 43, 53, 62, 72, 82].map((y, i) => `<path d="M0 ${y}Q60 ${y - 5 + i} 122 ${y + 2}" stroke="#0006" stroke-width="2" fill="none"/>`).join(''),
    sand: g(61, 54, 48, 42, 150, second, 1.9) + g(58, 57, 48, 42, 80, '#0004', 1.7), bands: [18, 32, 46, 60, 74, 88].map((y) => `<path d="M0 ${y}Q40 ${y - 8} 70 ${y}T124 ${y - 4}" stroke="${second}" stroke-width="7" fill="none"/>`).join(''),
    holes: g(61, 54, 46, 40, 34, '#0007', 5), pebbles: g(61, 54, 44, 38, 24, second, 8) + g(55, 58, 44, 38, 14, third, 5), glass: '<path d="M30 30L58 22L46 52ZM70 24L96 40L72 48ZM40 66L70 60L58 86ZM80 60L100 66L84 82Z" fill="#fff8"/>',
    bits: '<path d="M24 40l18-12 10 16-14 10zM62 24l20 4-4 18-18-4zM34 66l20-8 8 18-22 8zM74 56l24 2-8 22-18-6z" fill="' + second + '"/><path d="M52 50l12-2 2 12-12 2zM88 40l10 4-6 8z" fill="' + third + '"/>',
    metal: [-20, 0, 20, 40, 60, 80].map((x) => `<path d="M${x} 0L${x + 60} 110M${x + 60} 0L${x} 110" stroke="${second}" stroke-width="3.5" opacity=".5"/>`).join(''), gems: g(61, 54, 42, 36, 18, second, 10) + g(60, 52, 42, 36, 10, '#fff7', 3),
  };
  const id = `st${colour.toString(16)}${look}`;
  return `<svg viewBox="0 0 122 106" class="stone"><defs><clipPath id="${id}"><path d="${out}"/></clipPath></defs><path d="${out}" fill="${c}"/><g clip-path="url(#${id})">${inside[look]}<path d="M14 62Q28 98 66 94Q96 96 106 74L122 106H0Z" fill="#0003"/></g><path d="${out}" fill="none" stroke="#0006" stroke-width="2"/></svg>`;
}
