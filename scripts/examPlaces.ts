/**
 * Finds the places of the shuttles' exams on the real ground (ship exams design) and writes src/data/examPlaces.ts.
 *   npx tsx scripts/examPlaces.ts <set> <folder>    one set, into <folder>/<set>.json; several at once if you like
 *   npx tsx scripts/examPlaces.ts write <folder>    all of them, into the file
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { blobToPlanet } from '../src/blob/planetBlob';

type P = { x: number; z: number };
type H = (x: number, z: number) => number;
const deg = (v: number) => (Math.atan(v) * 180) / Math.PI;
const slope = (h: H, x: number, z: number, d = 2) => deg(Math.hypot(h(x + d, z) - h(x - d, z), h(x, z + d) - h(x, z - d)) / (2 * d));
/** Whether the slope is under `most` everywhere in a circle; the middle first, as most places fail there. */
const under = (h: H, p: P, r: number, most: number): boolean => {
  for (let q = 0; q <= r; q += r / 5) for (let a = 0; a < 6.28; a += q ? 0.5 : 7) if (slope(h, p.x + Math.cos(a) * q, p.z + Math.sin(a) * q) >= most) return false;
  return true;
};
const flat = (r: number, most = 9) => (h: H, p: P) => under(h, p, r, most);
/** A small ledge on a hillside: hill above it and below. The Bulldog's legs take 44 degrees. */
const sloped = (h: H, p: P) => {
  const s = slope(h, p.x, p.z, 5);
  if (s < 10 || s > 22 || !under(h, p, 6, 27)) return false;
  const y = h(p.x, p.z), rise = Array.from({ length: 16 }, (_, i) => h(p.x + Math.cos(i * 0.393) * 40, p.z + Math.sin(i * 0.393) * 40) - y);
  return Math.max(...rise) > 9 && Math.min(...rise) < -9;
};
/** Walls on two sides that face each other, and ground to stand on between. */
const canyon = (h: H, p: P) => {
  if (!under(h, p, 5, 17)) return false;
  const y = h(p.x, p.z), wall = (a: number) => [18, 24, 30, 36].some((d) => h(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d) - y > 11);
  return Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 16).some((a) => wall(a) && wall(a + Math.PI));
};
const far = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);

const [set, folder] = process.argv.slice(2);
async function find(name: string, world: string, kind: (h: H, p: P) => boolean, near: readonly [number, number] | null, want: number, first: ((h: H, p: P) => boolean) = kind): Promise<void> {
  const p = await blobToPlanet(new Uint8Array(readFileSync(`planets/${world}.planet`))), S = p.meta.size, h: H = (x, z) => p.heights.height(x, z);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, at = (c?: P, lo = 0, hi = 0): P => {
    if (!c) return { x: Math.round(500 + rnd() * (S - 1000)), z: Math.round(500 + rnd() * (S - 1000)) };
    const a = rnd() * 6.283, d = lo + rnd() * (hi - lo);
    return { x: Math.round(c.x + Math.cos(a) * d), z: Math.round(c.z + Math.sin(a) * d) };
  };
  const inside = (q: P) => Math.min(q.x, q.z) > 420 && Math.max(q.x, q.z) < S - 420;
  const got: P[][] = [];
  for (let i = 0; i < 3_000_000 && got.length < want; i++) {
    const b = at();
    if (got.some((g) => far(g[0], b) < 250) || !kind(h, b)) continue;
    if (!near) {
      got.push([b]);
      continue;
    }
    let c: P | null = null, a: P | null = null;
    for (let k = 0; k < 400 && !c; k++) {
      const q = at(b, 60, 120);
      if (inside(q) && kind(h, q)) c = q;
    }
    for (let k = 0; c && k < 400 && !a; k++) {
      const q = at(b, near[0], near[1]);
      if (inside(q) && far(q, c) > 60 && first(h, q)) a = q;
    }
    if (a && c) got.push([b, c, a]);
  }
  console.log(name, got.length);
  writeFileSync(`${folder}/${name}.json`, JSON.stringify(got));
}
const SETS: Record<string, () => Promise<void>> = {
  moon: () => find('moon', 'moon-1001', flat(9), [130, 220], 8),
  ice: () => find('ice', 'ice-1005', flat(9), [330, 400], 6),
  storm: () => find('storm', 'storm-1002', flat(8, 14), [180, 260], 6, () => true),
  slope: () => find('slope', 'giant-1004', sloped, [60, 110], 6, () => true),
  canyon: () => find('canyon', 'storm-1002', canyon, null, 6),
};
if (set !== 'write') await SETS[set]();
else writeFileSync('src/data/examPlaces.ts', `/**
 * Places for the shuttles' exams, found on the real ground by scripts/examPlaces.ts: the place to land, another near it for when that is
 * blocked, and one to begin at or land at first. In the canyon the first only.
 */
export interface Spot { x: number; z: number }
export const EXAM_PLACES: Readonly<Record<'moon' | 'ice' | 'storm' | 'slope' | 'canyon', readonly (readonly Spot[])[]>> = {
${Object.keys(SETS).map((k) => `  ${k}: [\n${(JSON.parse(readFileSync(`${folder}/${k}.json`, 'utf8')) as P[][]).map((g) => `    [${g.map((q) => `{ x: ${q.x}, z: ${q.z} }`).join(', ')}],`).join('\n')}\n  ],`).join('\n')}
};
`);
