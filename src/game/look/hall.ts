import { BUILD_KINDS } from '../../data/modules';
import { ARM_IDS } from '../../data/prices';
import { HULL_IDS } from '../../data/ships';
import { RING } from '../../data/station';
import { ARMS_AT, CRATES_AT, DOOR_WALL, GANGWAY, GATE_AT, HALL, HER_AT, HER_Z, HULL_Z, HULLS_AT, OFFICE_AT, RACK, RACK_AT } from '../bayPlan';
import { INK, STEEL } from './furniture';
import { Pieces } from './pieces';
import { wains, type Lamp, type Made } from './rooms';

/** The bay (station graphics design): a hangar of steel, its floor painted with ways and pads. All flat: it stands at the ring's 0. */
const WALL = 0x7e8a98, RIB = 0x333d4a, FLOOR = 0x7c848e, AMBER = 0xe8a828, CYAN = 0x2ad0ff, ORANGE = 0xff8a2a, BLUE = 0x3a6aff;

/** Where the gantry goes: its beam lies along the hall, between your ships and those for sale. */
export const GANTRY = { z: -2.2, half: 4.5, y: HALL.height - 2.5 } as const;

export function buildHall(): Made {
  const b = new Pieces(0, 5), { x: X, z0, z1, height: H } = HALL, D = z1 - z0, zm = (z0 + z1) / 2, lamps: Lamp[] = [];
  b.sheet('panel', -X, X, z0, z1, 0, 1, FLOOR, { floor: true });
  b.sheet('panel', -X, X, z0, z1, H, -1, 0x5a636e);
  // The way from the street to the gate, and one along the ships.
  const line = (x: number, z: number, w: number, d: number, c = AMBER) => b.box('paint', w, 0.006, d, x, 0, z, c, { r: 0 });
  for (const q of [-1, 1]) {
    line(q * 1.6, 13.4, 0.12, 7.1);
    line(0, -1.9 + q * 1.5, 56, 0.12);
    line((q * 1.6 + q * 28) / 2, 9.8, 26.4, 0.12);
  }
  line(-22, -9, 0.12, 11.2);
  for (let k = 0; k < 9; k++) b.box('paint', 0.5, 0.007, 0.14, -20.3 + k * 1.5, 0, -14.9, AMBER, { r: 0, ry: 0.6 });
  for (let x = -27; x <= 27; x += 2) line(x, -1.9, 0.9, 0.07, 0xd8dde2);

  // The walls: steel ribs, panels below.
  const door = RING.door / 2, top = RING.doorHigh;
  for (const q of [-1, 1]) {
    b.box('panel', 0.4, H, D, q * (X + 0.2), 0, zm, WALL, { r: 0 });
    b.box('panel', X - door, H, 0.2, q * (door + (X - door) / 2), 0, z1 + 0.1, WALL, { r: 0 });
    b.put(q * (door + 0.2 + (X - door - 0.2) / 2), 0, z1, Math.PI, () => wains(b, X - door - 0.2, 'panel', RIB, AMBER, 1.15));
    b.put(q * X, 0, zm, (-q * Math.PI) / 2, () => wains(b, D, 'panel', RIB, AMBER, 1.15));
    b.box('paint', 0.24, top + 0.12, 0.34, q * (door + 0.1), 0, z1, 0xc8a040, { r: 0.03 });
    b.box('neon', 0.04, top, 0.04, q * (door + 0.26), 0, z1 - 0.12, ORANGE, { k: 6 });
    b.box('neon', 0.04, 0.04, D - 0.6, q * (X - 0.3), 4.45, zm, q < 0 ? CYAN : ORANGE, { k: 5 });
    // Ducts along the side walls' heads.
    b.tube('steel', [[q * (X - 1.1), H - 1.2, z0 + 0.4], [q * (X - 1.1), H - 1.2, z1 - 0.2]], 0.42, STEEL);
    for (let z = z0 + 2; z < z1; z += 3) b.ring('steel', 0.44, 0.04, q * (X - 1.1), H - 1.2, z, STEEL, { rx: 0 });
  }
  b.box('panel', door * 2, H - top, 0.2, 0, top, z1 + 0.1, WALL, { r: 0 });
  b.box('paint', door * 2 + 0.44, 0.22, 0.34, 0, top, z1, 0xc8a040, { r: 0.03 });
  // The window wall: the sill stops at the door to the ship.
  const g0 = GATE_AT.x - GANGWAY.half - DOOR_WALL.w, g1 = GATE_AT.x + GANGWAY.half + DOOR_WALL.w;
  for (const [a, c] of [[-X, g0], [g1, X]]) {
    b.box('panel', c - a, 1.1, 0.5, (a + c) / 2, 0, z0, RIB, { r: 0.03 });
    b.box('steel', c - a, 0.05, 0.62, (a + c) / 2, 1.08, z0, STEEL);
    b.box('neon', c - a, 0.03, 0.03, (a + c) / 2, 1, z0 + 0.27, CYAN, { k: 5 });
  }
  b.box('panel', X * 2, 2.2, 0.5, 0, H - 2.2, z0, WALL, { r: 0.03 });
  b.box('neon', X * 2 - 16, 0.04, 0.04, 0, H - 2.24, z0 + 0.27, BLUE, { k: 6 });
  for (const q of [-1, 1]) b.box('panel', 8, H, 0.5, q * (X - 4), 0, z0, WALL, { r: 0.03 });
  for (let x = -X + 8; x <= X - 8; x += 8) {
    b.box('paint', 0.34, H, 0.6, x, 0, z0, RIB, { r: 0.05 });
    b.box('steel', 0.06, H - 3.4, 0.04, x, 1.15, z0 + 0.31, STEEL);
  }
  // Ribs, trusses and lamps.
  for (let z = z0 + 3, i = 0; z < z1; z += 6, i++) {
    for (const q of [-1, 1]) {
      b.box('paint', 0.5, H, 0.5, q * (X - 0.05), 0, z, RIB, { r: 0.05 });
      b.box('paint', 0.08, 1.1, 0.56, q * (X - 0.32), 0.1, z, AMBER, { r: 0.02 });
    }
    for (const y of [H - 0.3, H - 1.25]) for (const q of [-0.22, 0.22]) b.box('paint', X * 2, 0.1, 0.1, 0, y, z + q, RIB);
    for (let x = -X + 0.8, k = 0; x < X; x += 1.6, k++) b.box('paint', 0.07, 1.25, 0.07, x, H - 1.35, z, RIB, { rz: k % 2 ? 0.86 : -0.86 });
    for (const x of [-20, 0, 20]) {
      b.box('steel', 5.2, 0.18, 0.7, x, H - 1.48, z, INK, { r: 0.05 });
      b.box('glow', 5, 0.03, 0.54, x, H - 1.5, z, 0xfff0dc, { k: 3 });
      if (i % 2 === 1) lamps.push({ x, y: H - 1.7, z, day: 0xffecd4, p: 260, neon: 0x9ab8ff, np: 60, range: 26 });
    }
  }
  for (const [x, z, c] of [[-24, -13, CYAN], [24, -13, ORANGE], [-26, 9, ORANGE], [26, 9, CYAN], [0, -15, BLUE]]) lamps.push({ x, y: 6, z, day: 0, p: 0, neon: c, np: 190, range: 26 });
  // The rails the gantry runs on.
  for (const q of [-1, 1]) b.box('paint', 0.3, 0.34, 14, q * (X - 1.2), H - 2.3, GANTRY.z, AMBER, { r: 0.03 });

  furniture(b);
  return { id: 'bay', parts: b.done(), lamps };
}

/** What the wares stand on. */
function furniture(b: Pieces): void {
  const shelf = (w: number, d: number, x: number, y: number, z: number, q: number) => {
    b.box('steel', w, 0.05, d, x, y - 0.05, z, STEEL);
    b.box('glow', 0.02, 0.025, d - 0.1, x + (q * w) / 2, y - 0.045, z, 0xffd8a8, { k: 2 });
  };
  const R = RACK_AT, len = (RACK.length - 1) * R.step + 1.4, mid = R.z + ((RACK.length - 1) * R.step) / 2;
  b.box('panel', 0.03, 2.86, len, R.x - 0.44, 0, mid, 0x3a4654, { r: 0 });
  for (const y of [...R.y, 2.8]) shelf(0.9, len, R.x, y, mid, 1);
  for (let i = 0; i <= RACK.length; i++) b.box('paint', 0.9, 2.8, 0.05, R.x, 0, R.z + (i - 0.5) * R.step, RIB);
  const C = CRATES_AT, rows = Math.ceil(BUILD_KINDS.length / 2);
  for (let i = 0; i <= rows; i++) for (const q of [-0.92, 0.92]) b.box('paint', 0.1, 4.4, 0.1, C.x + q, 0, C.z + (i - 0.5) * C.step, AMBER);
  for (let i = 0; i < rows; i++) for (const y of C.y) shelf(2, C.step - 0.12, C.x, y, C.z + i * C.step, -1);
  const L = ARMS_AT, long = ARM_IDS.length * L.step + 0.1, middle = L.z + ((ARM_IDS.length - 1) * L.step) / 2;
  b.box('stone', 0.97, 0.07, long, L.x, L.shelf - 0.07, middle, 0x3a424c, { r: 0.02 });
  b.box('paint', 0.72, L.shelf - 0.07, long, L.x, 0, middle, RIB, { r: 0.02 });
  b.box('glow', 0.02, 0.025, long - 0.1, L.x + 0.44, L.shelf - 0.09, middle, 0xffd8a8, { k: 2 });
  for (const x of Object.values(HER_AT)) {
    b.box('paint', 1.9, 0.4, 1.9, x, 0.1, HER_Z, 0x2e3844, { r: 0.05 });
    b.box('steel', 1.7, 0.1, 1.7, x, 0, HER_Z, INK);
    b.box('steel', 1.94, 0.05, 1.94, x, 0.47, HER_Z, STEEL);
    b.box('neon', 1.7, 0.03, 0.02, x, 0.4, HER_Z + 0.955, CYAN, { k: 5 });
  }
  for (const id of HULL_IDS) {
    b.box('paint', 2.4, 0.92, 1.6, HULLS_AT[id], 0.04, HULL_Z, 0x2e3844, { r: 0.05 });
    b.box('stone', 2.46, 0.06, 1.66, HULLS_AT[id], 0.96, HULL_Z, 0x4a5460, { r: 0.02 });
    b.box('steel', 2.2, 0.06, 1.4, HULLS_AT[id], 0, HULL_Z, INK);
  }
  // A carpet before the office.
  b.box('cloth', 4.6, 0.012, 2.4, OFFICE_AT.x, 0, OFFICE_AT.z + 1.9, 0x35506a, { r: 0.003 });
  b.box('cloth', 4.3, 0.015, 2.1, OFFICE_AT.x, 0, OFFICE_AT.z + 1.9, 0x5a7890, { r: 0.003 });
}
