import { HANGING, MAPS, CASES, RING, ROOMS, STREET, type Face, type RoomData, type RoomId, type Side, type Stand } from '../data/station';
import { HALLWAY, homeAt, HOMES } from '../data/homes';
import { HER_PARTS, type HerPart } from '../data/prices';
import { PART_IDS } from '../data/ships';
import { TUNING } from '../data/tuning';
import { PICTURES, WORLD_IDS, type WallWorld } from '../data/walls';
import { DOOR_WALL, GANGWAY, GATE_AT, HALL, type BayPlan, type Post, type Rect, type Target, type Thing } from './bayPlan';

/**
 * The station's inside as a flat map (station design, "The street"): x along the ring from the bay's door, y up and z
 * across, in the bay's own frame. Only the picture is bent: `frameAt` says where a flat place stands on the ring.
 */
export type ZoneId = 'bay' | 'street' | RoomId;
export type Flat = { x: number; z: number };

/** Once round, m. */
export const ROUND = Math.PI * 2 * RING.r;
/** The street's two walls, and the middle between them. */
export const NEAR = HALL.z1 + RING.wall, FAR = NEAR + RING.wide, MID = (NEAR + FAR) / 2;
/** A place on the ring as −half to +half a round. */
export const wrap = (x: number): number => x - ROUND * Math.floor(x / ROUND + 0.5);

/** A place in a room, by u and v; and one by the street's wall. */
export const inRoom = (r: Pick<RoomData, 's' | 'side'>, u: number, v: number): Flat => ({ x: r.s + u, z: r.side === 'near' ? HALL.z1 - v : FAR + RING.wall + v });
export const byWall = (side: Side, s: number, v: number): Flat => ({ x: s, z: side === 'near' ? NEAR + v : FAR - v });
/** Towards the inside of a room (or, on the street, from its wall): which way that is across. */
export const inward = (side: Side): 1 | -1 => (side === 'near' ? -1 : 1);

export interface Zone {
  id: ZoneId;
  name: string;
  /** The ring's place it is level with: that of its door. The street has none, being level with nothing. */
  s: number | null;
  /** Its floor. */
  floor: Rect;
  rects: Rect[];
  posts: Post[];
  /** Solid for you only. */
  gates: Rect[];
  targets: Target[];
}
export interface StationPlan { zones: Record<ZoneId, Zone>; }

const rectOf = (x: number, z: number, hx: number, hz: number): Rect => ({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz });
const SEAT = { chair: 0.55, sofa: 0.95, bench: 0.55 } as const;
/** How much floor a thing takes: half its size along the street and across it, a round one's radius, or nothing. */
export function footOf(t: Stand): { hx: number; hz: number } | { r: number } | null {
  if ((t.y ?? 0) > 0.5) return null;
  const turned = (f: Face, w: number, d: number) => (f === 'left' || f === 'right' ? { hx: d / 2, hz: w / 2 } : { hx: w / 2, hz: d / 2 });
  switch (t.kind) {
    case 'counter': return { hx: t.w / 2 + 0.06, hz: (t.d ?? 0.8) / 2 + 0.06 };
    case 'box': return t.soft ? null : { hx: t.w / 2, hz: t.d / 2 };
    case 'bed': return { hx: t.w / 2, hz: t.d / 2 };
    case 'table': return { r: t.r };
    case 'stool': return { r: 0.2 };
    case 'chair': return turned(t.face, 0.55, SEAT.chair);
    case 'sofa': case 'bench': return turned(t.face, t.w ?? 2, SEAT[t.kind]);
    case 'plant': return { r: 0.3 };
    case 'lamp': return { r: 0.18 };
    case 'crate': return { hx: 0.47, hz: 0.47 };
    case 'shelf': return turned(t.face, t.w, 0.5);
    case 'stall': return { hx: t.w / 2, hz: 0.75 };
    case 'cyl': return { r: t.r };
    case 'tree': return { r: 1 };
    case 'rug': case 'ores': case 'ball': case 'crop': case 'ring': return null;
  }
}

/** What there is to work with in the rooms: where it is looked at. */
export const HOLO = { u: 0, v: 5.4, r: 1.15 } as const;
export const PART_SPOTS = PART_IDS.map((part, i) => ({ part, u: -7.35, v: 1.8 + i * 1.62 }));
export const HER_SPOTS = (Object.keys(HER_PARTS) as HerPart[]).map((part, i) => ({ part, u: 7.2, v: 1.5 + i * 2.1 }));

/** Where ore is sold: the scales on the trader's counter. And where ground surveys are, at the back of the library. */
export const DESK_AT = { u: -2.4, v: 7.4 } as const;
export const SURVEY_AT = { u: 0, v: 10.1 } as const;
/**
 * The board of work on the trading post's wall to the right of who comes in, four cards in a row and two rows; and your
 * own on the wall across from it. `v`: where the first card of a row begins, for one who reads it.
 */
export const BOARD = { w: 1.36, h: 1.68, gap: 0.12, y: [3.05, 1.25], card: { u: -6.42, v: 6.8, dir: -1, row: 4 }, job: { u: 6.42, v: 2.1, dir: 1, row: 2 } } as const;
/** Where the middle of a card is: one to take, or one of yours. */
export const cardSpot = (kind: 'card' | 'job', n: number): { u: number; v: number; y: number } => {
  const B = BOARD, k = B[kind];
  return { u: k.u, v: k.v + k.dir * (B.w / 2 + (n % k.row) * (B.w + B.gap)), y: B.y[Math.floor(n / k.row)] };
};
/** Special work on the wall beside the door, facing in: to take on the one side, yours on the other with who trusts you under it. */
export const SPECIAL_WALL = { v: 0.07, u: 2.1, trust: { u: 2.1 + (1.36 + 0.12) / 2, y: 1.25, w: 1.36 * 2 + 0.12, h: 1.68 } } as const;
export const specialSpot = (kind: 'special' | 'duty', n: number): { u: number; v: number; y: number } => {
  const u = SPECIAL_WALL.u + (n % 2) * (BOARD.w + BOARD.gap);
  return { u: kind === 'special' ? -u : u, v: SPECIAL_WALL.v, y: BOARD.y[Math.floor(n / 2)] };
};
export const SPECIALS = { special: TUNING.special.places, duty: TUNING.special.most } as const;
export const CARDS = { card: TUNING.contracts.needs.length, job: TUNING.contracts.most } as const;

/** The simulator's seats, and the figure of light between them (simulator design). */
export const SIM_SEATS = [{ ship: 'lander', u: -3.6, v: 5.2 }, { ship: 'her', u: 3.6, v: 5.2 }] as const;
export const SIM_FIGURE = { u: 0, v: 6.6 } as const;

/**
 * How high a thing is to stand on (station walls design), or undefined for one that always stops you: it is higher than
 * a jump, something grows or swims on it, or there is a board over it at the height of your body.
 */
export function topOf(t: Stand, things: readonly Stand[]): number | undefined {
  const y = t.y ?? 0;
  switch (t.kind) {
    case 'counter': return (t.h ?? 1) + 0.08;
    case 'table': return (t.h ?? 0.78) + 0.03;
    case 'stool': return 0.79;
    case 'chair': case 'bench': return 0.475;
    case 'sofa': return 0.44;
    case 'bed': return 0.63;
    case 'crate': return y + 0.92;
    case 'box': {
      const top = y + t.h;
      if (top > 1.3) return undefined;
      const over = things.some((o) => {
        if (o === t || Math.abs(o.u - t.u) > t.w / 2 || Math.abs(o.v - t.v) > t.d / 2) return false;
        const from = (o.y ?? 0) - top;
        return o.kind === 'crop' || (o.kind === 'box' && ((o.glow && from > -0.1 && from < 0.1 && o.w > 1.5) || (from > 0.3 && from < 1.8 && o.w > t.w / 2)));
      });
      return over ? undefined : top;
    }
    default: return undefined;
  }
}

function solidsOf(things: readonly Stand[], at: (t: Stand) => Flat): { rects: Rect[]; posts: Post[] } {
  const rects: Rect[] = [], posts: Post[] = [];
  for (const t of things) {
    // A crate on another is solid too, for who stands on the lower one.
    const f = footOf(t) ?? (t.kind === 'crate' ? { hx: 0.47, hz: 0.47 } : null), p = at(t), top = topOf(t, things), high = top === undefined ? {} : { top };
    if (!f) continue;
    if ('r' in f) posts.push({ ...p, r: f.r, ...high });
    else rects.push({ ...rectOf(p.x, p.z, f.hx, f.hz), ...high });
  }
  return { rects, posts };
}

/** Where the walls of the street are open: the middle of every doorway. */
export const DOORWAYS: readonly { s: number; side: Side; zone: ZoneId }[] = [{ s: 0, side: 'near', zone: 'bay' }, ...ROOMS.map((r) => ({ s: r.s, side: r.side, zone: r.id }))];

function streetZone(): Zone {
  const rects: Rect[] = [], half = ROUND / 2;
  for (const side of ['near', 'far'] as const) {
    const z = side === 'near' ? NEAR - RING.wall / 2 : FAR + RING.wall / 2;
    let from = -half - 12;
    for (const d of [...DOORWAYS.filter((k) => k.side === side).map((k) => k.s).sort((a, b) => a - b), Infinity]) {
      const to = Math.min(d - RING.door / 2, half + 12);
      rects.push({ x0: from, x1: to, z0: z - RING.wall / 2, z1: z + RING.wall / 2 });
      from = d + RING.door / 2;
    }
  }
  const s = solidsOf(STREET, (t) => byWall((t as (typeof STREET)[number]).side, t.u, t.v)), targets: Target[] = [];
  const onWall = (thing: Thing, side: Side, x: number, w: number, y0: number, y1: number, reach: number) => {
    const p = byWall(side, x, 0);
    targets.push({ thing, lo: [x - w / 2, y0, p.z - 0.12], hi: [x + w / 2, y1, p.z + 0.12], reach });
  };
  for (const m of MAPS) onWall({ kind: 'map' }, m.side, m.s, 3.2, 0.7, 2.7, 5);
  return { id: 'street', name: 'The street', s: null, floor: { x0: -half, x1: half, z0: NEAR, z1: FAR }, rects: [...rects, ...s.rects], posts: s.posts, gates: [], targets };
}

function roomZone(r: RoomData, open: ReadonlySet<string>): Zone {
  const T = 2, a = inRoom(r, -r.w / 2, 0), b = inRoom(r, r.w / 2, r.d), floor = { x0: a.x, x1: b.x, z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) }, s = solidsOf(r.things, (t) => inRoom(r, t.u, t.v)), targets: Target[] = [];
  const back = r.side === 'near' ? { x0: a.x - T, x1: b.x + T, z0: floor.z0 - T, z1: floor.z0 } : { x0: a.x - T, x1: b.x + T, z0: floor.z1, z1: floor.z1 + T };
  // The side walls end at the street's own wall.
  const rects = [back, { x0: floor.x0 - T, x1: floor.x0, z0: floor.z0, z1: floor.z1 }, { x0: floor.x1, x1: floor.x1 + T, z0: floor.z0, z1: floor.z1 }, ...s.rects], posts = s.posts, gates: Rect[] = [];
  const seen = (thing: Thing, u: number, v: number, hu: number, hv: number, y0: number, y1: number, reach: number) => {
    const p = inRoom(r, u, v);
    targets.push({ thing, lo: [p.x - hu, y0, p.z - hv], hi: [p.x + hu, y1, p.z + hv], reach });
  };
  if (r.homes) for (const home of HOMES.filter((k) => k.hall === r.id)) {
    const { q, v } = homeAt(home), u = q * HALLWAY.half, p = inRoom(r, u, v);
    if (home.who && open.has(home.who)) seen({ kind: 'keep', who: home.who }, q * (HALLWAY.half + 4.2), v + 1.5, 0.3, 0.3, 0.75, 1.3, 4);
    else {
      gates.push(rectOf(p.x, p.z, 0.1, HALLWAY.door / 2));
      seen({ kind: 'door', n: HOMES.indexOf(home) }, u, v, 0.12, HALLWAY.door / 2, 0, 2.3, 3);
    }
  }
  if (r.id === PICTURES.room) PICTURES.v.forEach((v, i) => seen({ kind: 'world', id: WORLD_IDS[i] }, r.w / 2 - 0.06, v, 0.08, PICTURES.w / 2, PICTURES.y0, PICTURES.y1, 5));
  if (r.id === 'gardens') seen({ kind: 'basket' }, 0, 9.3, 1.1, 0.45, 0.6, 1.3, 4);
  if (r.id === 'store') seen({ kind: 'shelves' }, -4.6, 4, 1.8, 0.5, 0.6, 1.7, 4.5);
  if (r.id === 'school') seen({ kind: 'class' }, 1.8, 10.8, 3.8, 0.2, 1, 2.9, 5);
  if (r.id === 'machine') seen({ kind: 'wants' }, 0, 4.6, 2.3, 0.5, 0.6, 1.7, 4.5);
  if (r.id === 'council') seen({ kind: 'laws' }, 4.6, 10.8, 2.3, 0.2, 0.9, 3.3, 5);
  if (r.id === 'library') for (const v of CASES) seen({ kind: 'cases' }, 6.3, v, 0.5, 0.65, 0.6, 1.7, 4);
  if (r.id === 'library') {
    for (const u of [-4.6, 4.6]) seen({ kind: 'books' }, u, 10.6, 2.1, 0.35, 0.3, 2.4, 4);
    seen({ kind: 'survey' }, SURVEY_AT.u, SURVEY_AT.v, 1.6, 0.6, 0, 2.4, 4);
    const p = inRoom(r, SURVEY_AT.u, SURVEY_AT.v);
    rects.push(rectOf(p.x, p.z, 1.6, 0.6));
    seen({ kind: 'books' }, -6.6, 5.4, 0.35, 4.3, 0.3, 2.4, 3);
  }
  if (r.id === 'theatre') seen({ kind: 'stage' }, 0, 12.1, 5.6, 1.7, 0, 4.5, 14);
  if (r.id === 'baths') seen({ kind: 'pool' }, 0, 7.6, 4.2, 3.7, 0, 0.6, 9);
  if (r.id === 'trade') {
    seen({ kind: 'desk' }, DESK_AT.u, DESK_AT.v, 1.1, 0.5, 0.3, 2.3, 4.5);
    seen({ kind: 'counter' }, 1.15, 7.9, 2.35, 1, 0.6, 2, 4.5);
    for (const kind of ['card', 'job'] as const) for (let n = 0; n < CARDS[kind]; n++) {
      const c = cardSpot(kind, n);
      seen(kind === 'card' ? { kind, slot: n } : { kind, n }, c.u, c.v, 0.06, BOARD.w / 2, c.y - BOARD.h / 2, c.y + BOARD.h / 2, 7);
    }
    for (const kind of ['special', 'duty'] as const) for (let n = 0; n < SPECIALS[kind]; n++) {
      const c = specialSpot(kind, n);
      seen(kind === 'special' ? { kind, slot: n } : { kind, n }, c.u, c.v, BOARD.w / 2, 0.06, c.y - BOARD.h / 2, c.y + BOARD.h / 2, 7);
    }
  }
  if (r.id === 'simulator') {
    posts.push({ ...inRoom(r, SIM_FIGURE.u, SIM_FIGURE.v), r: 0.55 });
    for (const s of SIM_SEATS) {
      seen({ kind: 'seat', ship: s.ship }, s.u, s.v, 0.75, 0.75, 0.1, 2, 5);
      posts.push({ ...inRoom(r, s.u, s.v), r: 0.7 });
      // The screen round it.
      for (let a = -0.9; a <= 0.91; a += 0.3) posts.push({ ...inRoom(r, s.u + Math.sin(a) * 2.4, s.v + Math.cos(a) * 2.4), r: 0.3 });
    }
  }
  if (r.id === 'workshop') {
    seen({ kind: 'smith' }, 0, 9.7, 2.7, 1, 0.5, 2, 4.5);
    posts.push({ ...inRoom(r, HOLO.u, HOLO.v), r: HOLO.r });
    for (const k of PART_SPOTS) {
      seen({ kind: 'part', part: k.part }, k.u, k.v, 0.8, 0.8, 0.2, 2.2, 5);
      const p = inRoom(r, k.u, k.v);
      rects.push(rectOf(p.x, p.z, 0.8, 0.75));
    }
    for (const k of HER_SPOTS) {
      seen({ kind: 'her', part: k.part }, k.u, k.v, 0.95, 0.95, 0.2, 2.5, 5);
      const p = inRoom(r, k.u, k.v);
      rects.push(rectOf(p.x, p.z, 0.95, 0.95));
    }
  }
  const bed = r.id === 'room' && r.things.find((t) => t.kind === 'bed');
  if (bed && bed.kind === 'bed') seen({ kind: 'bed' }, bed.u, bed.v, bed.w / 2, bed.d / 2, 0, 1, 4);
  return { id: r.id, name: r.name, s: r.s, floor, rects, posts, gates, targets };
}

/** The whole station with the bay as it is now; `open`: whose homes are open to you; `toShip`: the door to the ship is. */
export function planStation(bay: BayPlan, open: ReadonlySet<string> = new Set(), toShip = false): StationPlan {
  const T = 3, X = HALL.x, zones = { street: streetZone(), bay: bayZone(bay) } as Record<ZoneId, Zone>;
  function bayZone(p: BayPlan): Zone {
    const walls: Rect[] = [{ x0: -X - T, x1: -X, z0: HALL.z0 - T, z1: HALL.z1 }, { x0: X, x1: X + T, z0: HALL.z0 - T, z1: HALL.z1 }, 
      // The window wall and the gangway behind the door in it, closed at its end.
      { x0: -X - T, x1: GATE_AT.x - GANGWAY.half, z0: GANGWAY.z1 - T, z1: HALL.z0 }, { x0: GATE_AT.x + GANGWAY.half, x1: X + T, z0: GANGWAY.z1 - T, z1: HALL.z0 },
      { x0: GATE_AT.x - GANGWAY.half - T, x1: GATE_AT.x + GANGWAY.half + T, z0: GANGWAY.z1 - T, z1: GANGWAY.z1 },
    ];
    // Shut, the door is solid to its frame's back.
    const gates: Rect[] = toShip ? [] : [{ x0: GATE_AT.x - GANGWAY.half, x1: GATE_AT.x + GANGWAY.half, z0: GANGWAY.z1, z1: GATE_AT.z + DOOR_WALL.deep / 2 - 0.3 }];
    return { id: 'bay', name: 'The bay', s: 0, floor: { x0: -X, x1: X, z0: HALL.z0, z1: HALL.z1 }, rects: [...walls, ...p.rects], posts: p.posts, gates, targets: p.targets };
  }
  for (const r of ROOMS) zones[r.id] = roomZone(r, open);
  return { zones };
}

/** The zone a place is in; a doorway counts as the street from the middle of the wall on. */
export function zoneAt(plan: StationPlan, at: Flat): Zone {
  if (at.z > NEAR - RING.wall / 2 && at.z < FAR + RING.wall / 2) return plan.zones.street;
  const near = at.z < MID;
  for (const d of DOORWAYS) {
    const z = plan.zones[d.zone];
    if ((d.side === 'near') === near && at.x > z.floor.x0 - 0.6 && at.x < z.floor.x1 + 0.6) return z;
  }
  return plan.zones.street;
}

/** Whether one whose feet are so high is over a thing. */
const over = (o: { top?: number }, feet: number): boolean => o.top !== undefined && feet >= o.top - 0.02;
/** Pushes a round thing out of what it stands in, once over; whether it stood in anything. `feet`: how high it is. */
export function pushOut(at: Flat, r: number, rects: readonly Rect[], posts: readonly Post[], feet = 0): boolean {
  let hit = false;
  for (const p of posts) {
    if (over(p, feet)) continue;
    const x = at.x - p.x, z = at.z - p.z, d = Math.hypot(x, z), m = p.r + r;
    if (d >= m) continue;
    hit = true;
    at.x = p.x + (d > 1e-6 ? x / d : 1) * m;
    at.z = p.z + (d > 1e-6 ? z / d : 0) * m;
  }
  for (const q of rects) {
    if (over(q, feet)) continue;
    if (at.x <= q.x0 - r || at.x >= q.x1 + r || at.z <= q.z0 - r || at.z >= q.z1 + r) continue;
    hit = true;
    const a = at.x - q.x0 + r, b = q.x1 + r - at.x, c = at.z - q.z0 + r, d = q.z1 + r - at.z, m = Math.min(a, b, c, d);
    if (m === a) at.x = q.x0 - r;
    else if (m === b) at.x = q.x1 + r;
    else if (m === c) at.z = q.z0 - r;
    else at.z = q.z1 + r;
  }
  return hit;
}

/** Whether the street's things and walls are near a place that is in `z`. */
const byStreet = (z: Zone, street: Zone, at: Flat, r: number): boolean => z === street || (at.z > NEAR - RING.wall - r - 1 && at.z < FAR + RING.wall + r + 1);
/** What one stands on there, m over the floor: the highest thing under the feet that is not over them. */
export function groundAt(plan: StationPlan, at: Flat, feet: number, r = 0.2): number {
  const z = zoneAt(plan, at), street = plan.zones.street;
  let high = 0;
  for (const k of z !== street && byStreet(z, street, at, r) ? [z, street] : [z]) {
    for (const p of k.posts) if (over(p, feet) && Math.hypot(at.x - p.x, at.z - p.z) < p.r + r) high = Math.max(high, p.top!);
    for (const q of k.rects) if (over(q, feet) && at.x > q.x0 - r && at.x < q.x1 + r && at.z > q.z0 - r && at.z < q.z1 + r) high = Math.max(high, q.top!);
  }
  return high;
}
/** How high it is there up to what is overhead, m. */
export function headroom(plan: StationPlan, at: Flat): number {
  if ((at.z > HALL.z1 - 0.4 && at.z < NEAR + 0.4) || (at.z > FAR - 0.4 && at.z < FAR + RING.wall + 0.4)) return RING.doorHigh;
  const z = zoneAt(plan, at);
  return z.id === 'street' ? RING.high - 0.25 : z.id === 'bay' ? (at.z < HALL.z0 ? 2.6 : HALL.height - 1) : ROOMS.find((r) => r.id === z.id)!.h - 0.1;
}

/** A step along the floor, sliding along whatever is in the way; the ring closes on itself. `extra`: round things that are there for now; `feet`: how high you are. */
export function walkIn(plan: StationPlan, at: Flat, dx: number, dz: number, r = 0.35, you = true, extra: readonly Post[] = [], feet = 0): void {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r / 2))), street = plan.zones.street;
  for (let i = 0; i < n; i++) {
    at.x += dx / n;
    at.z += dz / n;
    const z = zoneAt(plan, at);
    // Twice: a push out of one thing may be a push into the next.
    for (let k = 0; k < 3; k++) {
      let hit = extra.length > 0 && pushOut(at, r, [], extra);
      // The street's walls are the rooms' front walls too.
      if (byStreet(z, street, at, r)) hit = pushOut(at, r, street.rects, street.posts, feet) || hit;
      if (z !== street) hit = pushOut(at, r, z.rects, z.posts, feet) || hit;
      if (you && z.gates.length) hit = pushOut(at, r, z.gates, []) || hit;
      if (!hit) break;
    }
    at.x = wrap(at.x);
  }
}

// ---------- the bent picture ----------

/** Where a flat place's floor is on the ring, and how far round it is turned. */
export interface Frame { a: number; x: number; y: number }
/** `out`: the frame at a place; through a doorway the street's curve goes over into the room's flat floor without a step. */
export function frameAt(plan: StationPlan, at: Flat, out: Frame = { a: 0, x: 0, y: 0 }): Frame {
  const z = zoneAt(plan, at);
  let s = z.s, k = 0;
  if (s === null) {
    // Between the walls all of the curve; in a doorway part of it.
    const into = Math.max(NEAR - at.z, at.z - FAR), d = into > -0.5 ? DOORWAYS.find((w) => (w.side === 'near') === at.z < MID && Math.abs(at.x - w.s) < RING.door / 2 + 0.01) : undefined;
    k = 1;
    s = at.x;
    if (d) {
      s = d.s;
      k = Math.min(1, Math.max(0, (RING.wall / 2 - into) / 0.7));
    }
  }
  return ringFrame(s, at.x - s, k, out);
}
/** `off` m along from the ring's place `s`: `curve` 1 follows the ring, 0 goes straight on. */
export function ringFrame(s: number, off: number, curve: number, out: Frame = { a: 0, x: 0, y: 0 }): Frame {
  const a = (s + off * curve) / RING.r, straight = off * (1 - curve);
  out.a = a;
  out.x = Math.sin(a) * RING.r + Math.cos(a) * straight;
  out.y = RING.r - Math.cos(a) * RING.r + Math.sin(a) * straight;
  return out;
}

// ---------- signs ----------

/** The places a sign or the map tells of. */
export const PLACES: readonly { name: string; s: number; side: Side; colour: number }[] = [{ name: 'Bay', s: 0, side: 'near', colour: 0xc8a040 }, ...ROOMS.filter((r) => !r.homes).map((r) => ({ name: r.name, s: r.s, side: r.side, colour: r.colour }))];
/** What a hanging sign at `s` says to those who walk towards more x (`dir` 1) or less: the next places that way and how far. */
export function signAt(s: number, dir: 1 | -1): { name: string; m: number }[] {
  return PLACES.map((p) => ({ name: p.name, m: Math.round((((p.s - s) * dir) % ROUND + ROUND) % ROUND) })).filter((p) => p.m <= ROUND / 2 + 10).sort((a, b) => a.m - b.m).slice(0, 3);
}
export { HANGING };

/** The hour a journey begins at, on the station; a day there has 24. */
const FIRST_HOUR = 9;
const W = TUNING.stationWalls;
/** The station's hours since the midnight before the journey began, and back to s of its clock. */
const hoursAt = (clock: number): number => FIRST_HOUR + (clock * 24) / W.daySeconds;
export const stationHour = (clock: number): number => ((hoursAt(clock) % 24) + 24) % 24;
/** The station's day, counted from the first; one begins at dawn, when its walls change. */
export const stationDay = (clock: number): number => Math.floor((hoursAt(clock) - W.dawn) / 24);
/** s from now until it is this hour, once `least` s have gone by. */
export function untilHour(clock: number, hour: number, least = 0): number {
  const h = stationHour(clock + least);
  return least + (((hour - h + 24) % 24) * W.daySeconds) / 24;
}
const ease = (h: number, a: number, b: number): number => {
  const k = Math.min(1, Math.max(0, (h - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** How much of the night there is at an hour, 0 to 1; and how much of the red of dawn or dusk. */
export const nightAt = (h: number): number => 1 - ease(h, 5, 7.5) + ease(h, 18.5, 21);
export const duskAt = (h: number): number => Math.min(1, Math.max(0, 1 - Math.abs(h - 6.4) / 1.5) + Math.max(0, 1 - Math.abs(h - 19.2) / 1.7));
/** The world on the walls on a day: one after the other, from the one that was paid for last. */
export function worldOn(day: number, paid?: { day: number; world: WallWorld }): WallWorld {
  const n = WORLD_IDS.length, k = paid && day >= paid.day ? WORLD_IDS.indexOf(paid.world) + day - paid.day : day;
  return WORLD_IDS[((k % n) + n) % n];
}

/** Something to be led to on foot: a seat of the simulator, the door to the ship, or the bar. */
export type LeadTo = 'lander' | 'her' | 'gate' | 'bar';
/** Where the arrow points now, on the way there: out by your room's door, along the street, in by the other. */
export function wayTo(zone: Pick<Zone, 'id'>, to: LeadTo): Flat {
  const goal: ZoneId = to === 'gate' ? 'bay' : to === 'bar' ? 'bar' : 'simulator', door = (z: ZoneId) => DOORWAYS.find((d) => d.zone === z)!;
  if (zone.id === goal && to === 'bar') return inRoom(ROOMS.find((r) => r.id === 'bar')!, 4.1, 10);
  if (zone.id === goal) {
    const seat = SIM_SEATS.find((s) => s.ship === to);
    return seat ? inRoom(ROOMS.find((r) => r.id === 'simulator')!, seat.u, seat.v) : { x: GATE_AT.x, z: GATE_AT.z };
  }
  if (zone.id !== 'street') return { x: door(zone.id).s, z: MID };
  const d = door(goal);
  return { x: d.s, z: d.side === 'near' ? HALL.z1 - 1.5 : FAR + RING.wall + 1.5 };
}
/** rad to turn an arrow that points up, clockwise, so that it shows the way from `at` for one who looks along `yaw`. */
export const arrowTurn = (at: Flat, yaw: number, to: Flat): number => yaw - Math.atan2(-wrap(to.x - at.x), at.z - to.z);
