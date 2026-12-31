import { HANGING, MAPS, RING, ROOMS, STREET, type Side } from '../../data/station';
import { BOARDS, STRETCH, streetWindows, WINDOW } from '../streetPlan';
import { FAR, MID, NEAR, wrap } from '../stationPlan';
import { BRASS, COPPER, furnish, INK, STEEL, WARM } from './furniture';
import { Pieces } from './pieces';
import { wains, type Lamp, type Made } from './rooms';

/** The street (station graphics design): a promenade of terrazzo and brass, cream walls over blue panels, dark posts. */
const WALL = 0xd8ccb8, LOW = 0x35506a, POST = 0x2a3644, CEIL = 0x9aa2aa, PINK = 0xff2a8a, CYAN = 0x2ad0ff, VIOLET = 0x8a3aff;
const S = { wood: 0x86604a, trim: BRASS, seat: 'leather', tops: 0x35302e } as const;
const BEAMS = 40, STEP = (Math.PI * 2 * RING.r) / BEAMS;
interface Hole { x0: number; x1: number; y0: number; y1: number }
interface Door { s: number; side: Side; colour: number; light: number }
const DOORS: readonly Door[] = [{ s: 0, side: 'near', colour: BRASS, light: 0xffe8c8 }, ...ROOMS.map((r) => ({ s: r.s, side: r.side, colour: r.colour, light: r.light }))];

export const streetId = (i: number): string => `street${i}`;

export function buildStreet(i: number): Made {
  const s = wrap((i + 0.5) * STRETCH), x0 = s - STRETCH / 2, x1 = s + STRETCH / 2, b = new Pieces(null, 700 + i), local = (x: number) => s + wrap(x - s), here = (x: number) => Math.abs(wrap(x - s)) < STRETCH / 2;
  const lamps: Lamp[] = [], windows = streetWindows(), H = RING.high, W = RING.wide;
  // The floor: terrazzo along the walls, a dark walk between lines of brass and light.
  for (const q of [-1, 1]) {
    b.sheet('stone', x0, x1, Math.min(MID + q * 1.9, MID + (q * W) / 2), Math.max(MID + q * 1.9, MID + (q * W) / 2), 0, 1, 0xb8aea0);
    b.box('steel', STRETCH, 0.012, 0.06, s, 0, MID + q * 1.87, BRASS);
    b.box('neon', STRETCH, 0.016, 0.03, s, 0, MID + q * 1.95, q < 0 ? PINK : CYAN, { k: 3.5 });
    // Pipes and a lit cove along the ceiling.
    b.box('paint', STRETCH, 0.24, 0.5, s, H - 0.24, MID + q * (W / 2 - 0.25), POST);
    b.box('steel', STRETCH, 0.03, 0.03, s, H - 0.25, MID + q * (W / 2 - 0.51), BRASS);
    b.box('glow', STRETCH, 0.03, 0.04, s, H - 0.17, MID + q * (W / 2 - 0.53), 0xffe0b4, { k: 2.4 });
    b.box('neon', STRETCH, 0.03, 0.03, s, H - 0.21, MID + q * (W / 2 - 0.53), q < 0 ? CYAN : PINK, { k: 5 });
    b.tube('steel', Array.from({ length: 17 }, (_, k) => [x0 + (k * STRETCH) / 16, H - 0.34, MID + q * (W / 2 - 0.16)] as const), 0.045, q < 0 ? COPPER : STEEL, { bend: 0.01 });
  }
  b.sheet('stone', x0, x1, MID - 1.9, MID + 1.9, 0.004, 1, 0x4a5058);
  for (let x = Math.ceil(x0 / 3) * 3; x < x1; x += 3) for (const q of [-1, 1]) b.box('steel', 0.02, 0.008, W / 2 - 1.9, x, 0, MID + q * (W / 4 + 0.95), BRASS);
  for (let x = Math.ceil(x0 / 6) * 6; x < x1; x += 6) {
    b.ring('steel', 0.8, 0.02, x, 0.004, MID, BRASS);
    b.ring('steel', 0.3, 0.014, x, 0.004, MID, BRASS);
  }
  b.sheet('panel', x0, x1, NEAR, FAR, H, -1, CEIL);

  for (const side of ['near', 'far'] as const) {
    const way = side === 'near' ? 1 : -1, face = side === 'near' ? NEAR : FAR;
    const doors: Hole[] = DOORS.filter((d) => d.side === side).map((d) => ({ x0: local(d.s) - RING.door / 2, x1: local(d.s) + RING.door / 2, y0: 0, y1: RING.doorHigh })), open = windows.filter((w) => w.side === side).map((w) => ({ x0: local(w.s) - WINDOW.w / 2, x1: local(w.s) + WINDOW.w / 2, y0: WINDOW.y0, y1: WINDOW.y1 }));
    b.byWall(0, face, way, () => {
      const T = RING.wall / 2, wall = (a: number, c: number, y0: number, y1: number) => c - a > 0.001 && y1 - y0 > 0.001 && b.box('plaster', c - a, y1 - y0, T, (a + c) / 2, y0, -T / 2, WALL, { r: 0 });
      let at = x0;
      for (const g of [...doors, ...open].sort((p, q) => p.x0 - q.x0)) {
        if (g.x1 <= x0 || g.x0 >= x1) continue;
        const l = Math.max(x0, g.x0), r = Math.min(x1, g.x1);
        wall(at, l, 0, H);
        wall(l, r, 0, g.y0);
        wall(l, r, g.y1, H);
        at = r;
      }
      wall(at, x1, 0, H);
      // The panels stop at the doors.
      let from = x0;
      for (const d of [...doors.sort((p, q) => p.x0 - q.x0), { x0: x1 + 0.18, x1: x1 + 1 }]) {
        const to = Math.min(x1, d.x0 - 0.18);
        if (to - from > 0.05) b.put((from + to) / 2, 0, 0, 0, () => wains(b, to - from, 'paint', LOW, BRASS));
        from = Math.max(from, d.x1 + 0.18);
      }
      for (let x = Math.ceil(x0 / 6) * 6; x < x1; x += 6) {
        if ([...doors, ...open].some((q) => x > q.x0 - 0.25 && x < q.x1 + 0.25) || MAPS.some((m) => m.side === side && Math.abs(wrap(x - m.s)) < 2)) continue;
        b.box('paint', 0.26, H, 0.12, x, 0, 0.05, POST, { r: 0.02 });
        b.box('steel', 0.03, H - 1.5, 0.02, x, 1.1, 0.115, BRASS);
        b.box('neon', 0.022, H - 1.5, 0.02, x + 0.07, 1.1, 0.112, VIOLET, { k: 4 });
        b.box('paint', 0.34, 0.14, 0.18, x, 0, 0.07, INK, { r: 0.02 });
      }
      for (const w of windows) if (w.side === side && here(w.s)) {
        const x = local(w.s), { y0, y1 } = WINDOW;
        for (const y of [y0 - 0.05, y1 - 0.05]) b.box('steel', WINDOW.w + 0.24, 0.1, 0.36, x, y, -0.1, INK);
        for (const q of [-1, 0, 1]) b.box('steel', q ? 0.1 : 0.05, y1 - y0, q ? 0.36 : 0.1, x + (q * WINDOW.w) / 2, y0, -0.1, INK, { r: 0.03 });
        b.box('steel', WINDOW.w + 0.1, 0.02, 0.03, x, y0 + 0.05, 0.08, BRASS);
        b.box('wood', WINDOW.w + 0.2, 0.05, 0.3, x, y0 - 0.1, 0.12, S.wood);
        lamps.push({ x, y: 2, z: face + way * 0.4, day: 0x8fc4ff, p: 2, neon: 0x5a80ff, np: 4, range: 6 });
      }
      for (const d of DOORS) if (d.side === side && here(d.s)) doorway(b, local(d.s), d.colour);
      for (const m of MAPS) if (m.side === side && here(m.s)) {
        b.box('wood', 3.44, 2.24, 0.08, local(m.s), 0.58, 0.05, S.wood, { r: 0.03 });
        b.box('glow', 3, 0.03, 0.05, local(m.s), 2.86, 0.12, WARM, { k: 3 });
      }
    });
    for (const t of STREET) if (t.side === side && here(t.u)) b.byWall(local(t.u), face, way, () => furnish(b, { ...t, u: 0 }, S));
    for (const d of DOORS) if (d.side === side && Math.abs(local(d.s) - s) < STRETCH / 2 + 5) lamps.push({ x: local(d.s), y: 2.2, z: face - way * 0.5, day: d.light, p: 9, neon: d.colour, np: 16, range: 8 });
    for (const t of STREET) if (t.kind === 'stall' && t.side === side && here(t.u)) lamps.push({ x: local(t.u), y: 2.2, z: face + way * 1.3, day: WARM, p: 7, neon: 0xffb060, np: 9, range: 6 });
  }
  for (let k = 0; k < BEAMS; k++) {
    const x = local((k + 0.5) * STEP), far = Math.abs(x - s);
    if (far < STRETCH / 2 + 8) lamps.push({ x, y: H - 0.45, z: MID, day: 0xffe6c8, p: 34, neon: k % 2 ? PINK : CYAN, np: 20, range: 12 });
    if (!here(x)) continue;
    b.box('glow', 0.34, 0.05, 3, x, H - 0.1, MID, 0xfff0d8, { k: 2.6 });
    b.box('steel', 0.46, 0.08, 3.14, x, H - 0.085, MID, BRASS, { r: 0.02 });
    const at = local(x + STEP / 2);
    b.box('paint', 0.22, 0.26, W, at, H - 0.26, MID, POST, { r: 0.02 });
    b.box('steel', 0.24, 0.02, W - 1.1, at, H - 0.275, MID, BRASS);
  }
  for (const h of HANGING) if (here(h)) {
    const x = local(h), B = BOARDS;
    b.box('paint', 0.1, 0.72, 2.6, x, B.way - 0.36, MID, INK, { r: 0.03 });
    b.box('steel', 0.12, 0.03, 2.64, x, B.way + 0.35, MID, BRASS);
    for (const q of [-1, 1]) b.cyl('steel', 0.018, 0.018, 0.6, x, 3.42, MID + q * 1.1, STEEL);
  }
  lamps.sort((p, q) => Math.max(0, Math.abs(p.x - s) - STRETCH / 2) - Math.max(0, Math.abs(q.x - s) - STRETCH / 2) || q.p - p.p);
  return { id: streetId(i), parts: b.done(), lamps };
}

/** Drawn by the wall: z 0 is its face, into the street is +. */
function doorway(b: Pieces, x: number, c: number): void {
  const W = RING.door, H = RING.doorHigh, deep = RING.wall + 0.26, z = -RING.wall / 2;
  for (const q of [-1, 1]) {
    b.box('paint', 0.22, H + 0.1, deep, x + q * (W / 2 + 0.09), 0, z, c, { r: 0.03 });
    b.box('steel', 0.03, H, 0.03, x + q * (W / 2 - 0.02), 0.02, 0.12, BRASS);
    b.box('glow', 0.03, H - 0.1, 0.03, x + q * (W / 2 - 0.035), 0.03, 0.085, 0xffe0b4, { k: 2.4 });
    b.box('neon', 0.03, H + 0.1, 0.03, x + q * (W / 2 + 0.2), 0, 0.14, c, { k: 6 });
  }
  b.box('paint', W + 0.4, 0.2, deep, x, H, z, c, { r: 0.03 });
  b.box('neon', W + 0.43, 0.03, 0.03, x, H + 0.21, 0.14, c, { k: 6 });
  b.box('deck', W, 0.022, deep, x, 0, z, 0x5a626c, { r: 0 });
  // A canopy, so that a door is seen from afar, with its name under it.
  b.box('paint', W + 1, 0.08, 0.92, x, 3.58, 0.48, c, { r: 0.03 });
  b.box('steel', W + 1.02, 0.02, 0.94, x, 3.575, 0.48, BRASS);
  b.box('glow', W + 0.6, 0.02, 0.07, x, 3.555, 0.8, 0xfff0d8, { k: 3 });
  b.box('paint', 0.07, 0.46, 1.5, x + W / 2 + 0.5, 2.72, 0.85, INK, { r: 0.02 });
  b.box('paint', 2.4, 0.6, 0.08, x, 3, 0.04, INK, { r: 0.02 });
}
