import { HALLWAY } from '../data/homes';
import { hash3, mulberry32 } from '../core/random';
import { CLOTHES, HAIRS, NAMED, NODS, OTHERS, peopleOut, SKINS, SPOTS, TRIMS, type Doing, type Hair, type Looks, type Named, type Spot } from '../data/people';
import { ROOMS, type RoomId } from '../data/station';
import type { Post } from './bayPlan';
import { byWall, inRoom, MID, pushOut, walkIn, wrap, zoneAt, type Flat, type StationPlan, type Zone, type ZoneId } from './stationPlan';

/** Somebody on the station: where they are on the flat plan and what they are at. */
export interface Person {
  n: number;
  who: Named | null;
  looks: Looks;
  home: RoomId;
  /** False while at home, out of sight. */
  out: boolean;
  x: number;
  z: number;
  /** As the player's: 0 looks to less z. */
  yaw: number;
  /** m/s now, m walked, and how fast they like to go. */
  speed: number;
  walked: number;
  pace: number;
  /** At their spot, doing what it is for; else on the way. */
  there: boolean;
  spot: Spot | null;
  /** 0 standing to 1 sitting. */
  sat: number;
  /** Radians the head is turned towards somebody, to its left. */
  head: number;
  /** Somebody to talk to is there. */
  talks: boolean;
  /** s until they get up and go; and how long you have been leaning on them. */
  wait: number;
  leant: number;
  way: Flat[];
  /** The point of the way they go for now; from `free` on they go to a seat, through what is solid. */
  k: number;
  free: number;
  lane: number;
  /** s without coming nearer, and the nearest they came to the point. */
  slow: number;
  best: number;
  seen: number;
}

const R = 0.26, CELL = 0.4, STEP_ASIDE = 1.05;
/** m along a hall of homes to the lift at its end, by which people come and go. */
const HOME_V = HALLWAY.d - 0.75;
/** Sets the draw of a nameless one's body apart from other hashes of the same seed. */
const BODY = 0xb0d7;
const roomOf = (id: ZoneId) => (id === 'bay' ? { s: 0, side: 'near' as const } : ROOMS.find((r) => r.id === id)!);
export function spotAt(s: Spot, u = s.u, v = s.v): Flat {
  return s.zone === 'street' ? byWall(s.side!, u, v) : inRoom(roomOf(s.zone), u, v);
}
const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
const turned = (a: number): number => a - Math.PI * 2 * Math.floor(a / (Math.PI * 2) + 0.5);

/** The free floor of a room in squares, and the ways through it. */
class Floor {
  private readonly nx: number;
  private readonly nz: number;
  private readonly free: Uint8Array;
  private readonly fields = new Map<number, Float32Array>();

  constructor(private readonly zone: Zone) {
    const f = zone.floor;
    this.nx = Math.ceil((f.x1 - f.x0) / CELL);
    this.nz = Math.ceil((f.z1 - f.z0) / CELL);
    this.free = new Uint8Array(this.nx * this.nz);
    for (let k = 0; k < this.free.length; k++) this.free[k] = this.clear(this.at(k)) ? 1 : 0;
  }
  private at(k: number): Flat {
    return { x: this.zone.floor.x0 + ((k % this.nx) + 0.5) * CELL, z: this.zone.floor.z0 + (Math.floor(k / this.nx) + 0.5) * CELL };
  }
  private clear(p: Flat): boolean {
    return !pushOut({ ...p }, R + 0.02, this.zone.rects, this.zone.posts);
  }
  /** The free square nearest to a place. */
  private near(p: Flat): number {
    let best = -1, d = Infinity;
    for (let k = 0; k < this.free.length; k++) {
      if (!this.free[k]) continue;
      const q = this.at(k), e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (e < d) {
        d = e;
        best = k;
      }
    }
    return best;
  }
  /** How far every square is from one, by the free floor. */
  private field(to: number): Float32Array {
    let f = this.fields.get(to);
    if (f) return f;
    f = new Float32Array(this.free.length).fill(Infinity);
    f[to] = 0;
    // Rings outward; a square is looked at again when a shorter way to it is found.
    let ring = [to];
    while (ring.length) {
      const next: number[] = [];
      for (const k of ring) this.around(k, (q, d) => {
        if (f![k] + d + 1e-4 >= f![q]) return;
        f![q] = f![k] + d;
        next.push(q);
      });
      ring = next;
    }
    this.fields.set(to, f);
    return f;
  }
  private around(k: number, go: (q: number, d: number) => void): void {
    const x = k % this.nx, z = (k - x) / this.nx, ok = (a: number, b: number) => a >= 0 && b >= 0 && a < this.nx && b < this.nz && this.free[b * this.nx + a] === 1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz || !ok(x + dx, z + dz) || dx && dz && !(ok(x + dx, z) && ok(x, z + dz))) continue;
      go((z + dz) * this.nx + x + dx, dx && dz ? 1.414 : 1);
    }
  }
  private straight(a: Flat, b: Flat): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.15);
    for (let i = 1; i < n; i++) if (!this.clear({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })) return false;
    return true;
  }
  /** The points of a way between two places, the ends moved to free floor; null when there is none. */
  way(from: Flat, to: Flat): Flat[] | null {
    const a = this.near(from), b = this.near(to), f = this.field(b);
    if (a < 0 || f[a] === Infinity) return null;
    const all: Flat[] = [this.at(a)];
    for (let k = a; k !== b;) {
      let best = k;
      this.around(k, (q) => {
        if (f[q] < f[best]) best = q;
      });
      if (best === k) return null;
      all.push(this.at(k = best));
    }
    // Only the corners stay.
    const out = [all[0]];
    for (let i = 0; i < all.length - 1;) {
      let j = Math.min(all.length - 1, i + 24);
      while (j > i + 1 && !this.straight(all[i], all[j])) j--;
      out.push(all[(i = j)]);
    }
    return out;
  }
}

/**
 * Everyone on the station but you (station design, "The crowd"): the named ones keep their hours and places, the others
 * go from place to place. They walk on the flat plan, on the right side of the street, step out of your way, and never
 * stay stuck: who comes no nearer for a while passes through what holds them.
 */
export class Crowd {
  readonly people: Person[] = [];
  private readonly rnd: () => number;
  private readonly taken = new Map<string, Person>();
  private floors = new Map<ZoneId, Floor>();
  private hour = 12;
  /** Days of some people that are not as written in `people.ts`: those who come and go, by id; null: they are not here. */
  private readonly days = new Map<string, Named['day'] | null>();
  /** Whom you talk with: they stay, and turn to you. */
  with: Person | null = null;

  constructor(private plan: StationPlan, seed = 1) {
    const rnd = (this.rnd = mulberry32(seed)), pick = <A>(of: readonly A[]): A => of[Math.floor(rnd() * of.length)], styles: Hair[] = ['short', 'short', 'long', 'bun', 'curly', 'cap', 'bald'];
    for (const w of NAMED) this.add(w, w.looks, w.home);
    for (let i = 0; i < OTHERS; i++) {
      const suit = rnd() < 0.12 ? 1 : rnd() < 0.12 ? 2 : undefined;
      // A hash of its own, not `rnd`: one draw more from the shared stream would change everybody after.
      this.add(null, { body: hash3(i, seed, BODY) < 0.5 ? 'man' : 'woman', cloth: suit === 1 ? 0xc9ccd0 : suit === 2 ? 0xc98a32 : pick(CLOTHES), trim: suit === 1 ? 0xe0702a : pick(TRIMS), skin: pick(SKINS), hair: pick(HAIRS), style: pick(styles), coat: !suit && rnd() < 0.25, suit, tall: 0.92 + rnd() * 0.14 }, i % 2 ? 'homes1' : 'homes2');
    }
  }

  private add(who: Named | null, looks: Looks, home: RoomId): void {
    const rnd = this.rnd;
    this.people.push({
      n: this.people.length, who, looks, home, out: false, x: 0, z: 0, yaw: 0, speed: 0, walked: rnd(), pace: 1.05 + rnd() * 0.5, there: false, spot: null, sat: 0, head: 0, talks: false, wait: 0, leant: 0, way: [], k: 0, free: 0, lane: 0.45 + rnd() * 1.2, slow: 0, best: Infinity, seen: Infinity,
    });
  }

  /** The bay stands otherwise now: the ways through it are found anew. */
  setPlan(plan: StationPlan): void {
    this.plan = plan;
    this.floors.delete('bay');
    for (const p of this.people) if (p.out && !p.there && p.spot && (p.spot.zone === 'bay' || zoneAt(plan, p).id === 'bay')) this.go(p, p.spot);
  }

  private floor(id: ZoneId): Floor {
    let f = this.floors.get(id);
    if (!f) this.floors.set(id, (f = new Floor(this.plan.zones[id])));
    return f;
  }

  // ---------- where they go ----------

  /** Where a named one belongs at an hour: a spot, or null for home. */
  static placeOf(w: Named, hour: number, day = w.day): Spot | null {
    let at = day[day.length - 1][1];
    for (const [from, id] of day) if (hour >= from) at = id;
    return SPOTS.find((s) => s.id === at) ?? null;
  }
  private place(w: Named, hour: number): Spot | null {
    const d = this.days.get(w.id);
    return d === null ? null : Crowd.placeOf(w, hour, d ?? w.day);
  }
  /**
   * Those who are here for a while: your crew, and who looks for work, each with the spots of their day. A named one
   * among them has this day instead of their own; `away`: named ones who are not on the station at all.
   */
  guests(list: readonly { who: Named; day: Named['day'] }[], away: readonly string[] = []): void {
    for (const p of this.people.slice(NAMED.length + OTHERS)) this.days.set(p.who!.id, null);
    for (const p of this.people.slice(0, NAMED.length)) {
      p.who = NAMED[p.n];
      this.days.delete(p.who.id);
    }
    for (const { who, day } of list) {
      const p = this.people.find((q) => q.who?.id === who.id);
      if (p) p.who = who;
      else this.add(who, who.looks, who.home);
      this.days.set(who.id, day);
    }
    for (const id of away) this.days.set(id, null);
    // They set out at once.
    for (const p of this.people) if (p.who && p.out && p !== this.with && this.place(p.who, this.hour) !== p.spot) p.wait = Math.min(p.wait, 0.5);
  }
  /** Whether a named one stands at a spot of theirs now. */
  isAt(who: string, spot: string): boolean {
    return this.people.some((p) => p.who?.id === who && p.out && p.there && p.spot?.id === spot);
  }

  private leaveSpot(p: Person): void {
    if (p.spot && this.taken.get(p.spot.id) === p) this.taken.delete(p.spot.id);
    p.spot = null;
    p.there = false;
  }
  /** A spot nobody has or keeps, nearer ones rather than far ones. */
  private anySpot(p: Person): Spot | null {
    let best: Spot | null = null, most = -1;
    for (const s of SPOTS) {
      if (s.own || this.taken.has(s.id) || s.hours && (this.hour < s.hours[0] || this.hour >= s.hours[1])) continue;
      const d = Math.abs(wrap(spotAt(s).x - p.x)), other = s.talk && SPOTS.some((q) => q !== s && q.talk === s.talk && this.taken.has(q.id));
      const k = this.rnd() * (1 + (other ? 0.5 : 0)) * (d > 90 ? 0.75 : 1);
      if (k > most) {
        most = k;
        best = s;
      }
    }
    return best;
  }

  /** The way to a spot, or (null) home. */
  private go(p: Person, spot: Spot | null): void {
    if (p.spot !== spot) this.leaveSpot(p);
    p.there = false;
    p.spot = spot;
    if (spot) this.taken.set(spot.id, p);
    const way: Flat[] = [], from = zoneAt(this.plan, p).id, home = roomOf(p.home), to: ZoneId = spot ? spot.zone : p.home, end = spot ? spotAt(spot) : inRoom(home, 0, HOME_V);
    const through = (id: ZoneId, a: Flat, b: Flat) => way.push(...(this.floor(id).way(a, b) ?? [b]));
    // On the right through every doorway: `k` 1 on the way in.
    const door = (id: ZoneId, v: number, k: 1 | -1): Flat => {
      const r = roomOf(id), side = (r.side === 'near' ? 1 : -1) * k * 0.55;
      return inRoom(r, side, v);
    };
    if (from !== 'street' && from === to) through(from, p, end);
    else {
      if (from !== 'street') {
        through(from, p, door(from, 0.9, -1));
        way.push(door(from, 0.1, -1), door(from, -1.5, -1));
      } else if (p.z !== MID && Math.abs(p.z - MID) > 2.1) way.push({ x: p.x, z: MID + Math.sign(p.z - MID) * 2.05 });
      const a = way[way.length - 1] ?? p, open = spot && to === 'street' ? spot.via?.map(([u, v]) => spotAt(spot, u, v)) ?? [spotAt(spot, spot.u, Math.max(1.9, spot.v))] : [], b = to === 'street' ? open[0] : door(to, -1.5, 1), d = wrap(b.x - a.x), dir = Math.sign(d) || 1;
      if (Math.abs(d) > 3.5) {
        const lane = MID + dir * p.lane;
        // In pieces, or the way round would be taken for the way back.
        for (let k = 1.2; k < Math.abs(d) - 1.2; k += 12) way.push({ x: wrap(a.x + dir * k), z: lane });
        way.push({ x: wrap(b.x - dir * 1.2), z: lane });
      }
      way.push(b, ...open.slice(1));
      if (to !== 'street') {
        way.push(door(to, 0.1, 1), door(to, 0.9, 1));
        through(to, door(to, 0.9, 1), end);
      }
    }
    p.free = way.length;
    way.push(end);
    p.way = way;
    p.k = 0;
    p.slow = 0;
    p.best = Infinity;
  }

  private next(p: Person): void {
    if (p.who) {
      const s = this.place(p.who, this.hour);
      if (s !== p.spot || !s) this.go(p, s);
      p.wait = 5;
      return;
    }
    const out = this.people.reduce((n, q) => n + (q.out && !(q.spot === null && !q.there) ? 1 : 0), 0);
    if (out > peopleOut(this.hour) + 1) return this.go(p, null);
    this.go(p, this.anySpot(p));
  }

  private arrive(p: Person): void {
    if (!p.spot) {
      p.out = false;
      p.there = false;
      p.wait = 8 + this.rnd() * 30;
      return;
    }
    p.there = true;
    p.wait = p.who ? 4 + this.rnd() * 4 : p.spot.doing === 'sit' ? 40 + this.rnd() * 90 : 14 + this.rnd() * 45;
  }

  /** Everyone where they would be at an hour: at their spots, and some on the way between two. */
  settle(hour: number): void {
    this.hour = hour;
    this.taken.clear();
    const many = peopleOut(hour);
    let out = 0;
    for (const p of this.people) {
      p.spot = null;
      p.out = p.there = false;
      p.speed = p.sat = p.head = p.leant = 0;
      p.wait = 5 + this.rnd() * 40;
      const s = p.who ? this.place(p.who, hour) : out < many ? this.anySpot(p) : null;
      if (!s) continue;
      out++;
      this.put(p, s);
      p.wait = this.rnd() * (p.who ? 5 : 70);
    }
    // Two in five are already on their way.
    for (const p of this.people) if (p.out && !p.who && this.rnd() < 0.4) {
      this.go(p, this.anySpot(p) ?? p.spot);
      const n = Math.floor(this.rnd() * p.way.length * 0.8);
      const at = p.way[Math.min(n, p.free - 1)];
      p.x = at.x;
      p.z = at.z;
      p.k = Math.min(n + 1, p.way.length - 1);
      p.sat = 0;
    }
  }
  private put(p: Person, s: Spot): void {
    const at = spotAt(s), to = spotAt(s, s.to[0], s.to[1]);
    this.taken.set(s.id, p);
    p.spot = s;
    p.out = p.there = true;
    p.x = wrap(at.x);
    p.z = at.z;
    p.yaw = yawTo(wrap(to.x - at.x), to.z - at.z);
    p.sat = s.doing === 'sit' ? 1 : 0;
  }

  // ---------- a moment of it ----------

  /** `you`: where you stand, or null. */
  step(dt: number, hour: number, you: Flat | null): void {
    this.hour = hour;
    let out = 0;
    for (const p of this.people) if (p.out) out++;
    for (const p of this.people) {
      p.seen = you ? Math.hypot(wrap(p.x - you.x), p.z - you.z) : Infinity;
      if (p === this.with) p.wait = Math.max(p.wait, 3);
      if ((p.wait -= dt) <= 0 && (!p.out || p.there)) {
        if (p.out) this.next(p);
        else if (p.who ? this.place(p.who, hour) : out < peopleOut(hour)) {
          // Out of their door, from round its corner.
          const at = inRoom(roomOf(p.home), 0, HOME_V);
          p.x = at.x;
          p.z = at.z;
          p.out = true;
          out++;
          this.next(p);
        } else p.wait = 6 + this.rnd() * 20;
      }
      if (!p.out) continue;
      if (p.there) this.stay(p, dt, you);
      else this.walk(p, dt, you);
      if (p.seen > 0.75) p.leant = Math.max(0, p.leant - dt);
    }
  }

  /** At their spot: turned to what it is for, or to you when you are near; a step aside when you come too close, and back. */
  private stay(p: Person, dt: number, you: Flat | null): void {
    const s = p.spot!, at = spotAt(s), to = spotAt(s, s.to[0], s.to[1]), sits = s.doing === 'sit';
    let x = 0, z = 0;
    if (you && !sits && p.seen < STEP_ASIDE && Math.hypot(wrap(p.x - at.x), p.z - at.z) < 1.1) {
      const d = Math.max(0.05, p.seen);
      x = (wrap(p.x - you.x) / d) * 1.5;
      z = ((p.z - you.z) / d) * 1.5;
    } else if (p.seen > STEP_ASIDE + 0.45 || sits) {
      x = wrap(at.x - p.x) * 2;
      z = (at.z - p.z) * 2;
      const l = Math.hypot(x, z);
      if (l > 1) {
        x /= l;
        z /= l;
      }
    }
    p.speed = Math.hypot(x, z);
    if (p.speed > 0.02) {
      if (sits || s.via) {
        p.x = wrap(p.x + x * dt);
        p.z += z * dt;
      } else walkIn(this.plan, p, x * dt, z * dt, R - 0.06, false);
      p.walked += p.speed * dt;
    } else p.speed = 0;
    p.sat += ((sits ? 1 : 0) - p.sat) * Math.min(1, dt * 5);
    const want = p === this.with && you && !sits ? yawTo(wrap(you.x - p.x), you.z - p.z) : yawTo(wrap(to.x - at.x), to.z - at.z);
    p.yaw = turned(p.yaw + turned(want - p.yaw) * Math.min(1, dt * 5));
    p.talks = !!s.talk && this.others(s).length > 0;
    const look = you && (p.seen < 2.8 || p === this.with) ? turned(yawTo(wrap(you.x - p.x), you.z - p.z) - p.yaw) : 0;
    this.turnHead(p, Math.abs(look) < 1.9 ? look : 0, dt);
  }
  /** Who is there to talk to at a spot. */
  private others(s: Spot): Person[] {
    const out: Person[] = [];
    for (const q of SPOTS) if (q !== s && q.talk === s.talk) {
      const p = this.taken.get(q.id);
      if (p?.there) out.push(p);
    }
    return out;
  }
  private turnHead(p: Person, to: number, dt: number): void {
    p.head += (Math.max(-1.1, Math.min(1.1, to)) - p.head) * Math.min(1, dt * 5);
  }

  private walk(p: Person, dt: number, you: Flat | null): void {
    if (p === this.with && you) {
      // Spoken to on the way: they stand still for it.
      p.speed = 0;
      p.yaw = turned(p.yaw + turned(yawTo(wrap(you.x - p.x), you.z - p.z) - p.yaw) * Math.min(1, dt * 6));
      return this.turnHead(p, 0, dt);
    }
    // Up from the seat first.
    if (p.sat > 0.08) {
      p.sat -= p.sat * Math.min(1, dt * 6);
      if (p.sat > 0.4) return;
    } else p.sat = 0;
    p.talks = false;
    const last = p.k >= p.free, t = p.way[p.k], dx = wrap(t.x - p.x), dz = t.z - p.z, d = Math.hypot(dx, dz);
    if (d < (last ? 0.06 : 0.4)) {
      p.slow = 0;
      p.best = Infinity;
      if (++p.k >= p.way.length) return this.arrive(p);
      return;
    }
    if (d < p.best - 0.05) {
      p.best = d;
      p.slow = 0;
    } else p.slow += dt;
    // Past patience they go straight through, whatever it is.
    const through = last || p.slow > 3;
    if (p.slow > 5.5) {
      p.slow = 3.01;
      p.best = d;
    }
    let x = dx / d, z = dz / d;
    // Never past the point they go to, however long the moment.
    const pace = Math.min(p.pace, last ? 0.35 + d * 2 : 9, d / Math.max(1e-6, dt));
    if (!last) {
      let sx = 0, sz = 0;
      const shy = (ox: number, oz: number, wide: number, k: number) => {
        const a = wrap(p.x - ox), b = p.z - oz, e = Math.hypot(a, b);
        if (e >= wide || e < 1e-3) return;
        const w = (k * (wide - e)) / wide;
        // Aside rather than back: to the right of the way when it is right ahead.
        const ahead = -(a * x + b * z) / e;
        sx += (a / e) * w - z * w * Math.max(0, ahead) * 0.9;
        sz += (b / e) * w + x * w * Math.max(0, ahead) * 0.9;
      };
      if (p.slow < 3) for (const q of this.people) if (q !== p && q.out && Math.abs(q.z - p.z) < 0.85 && Math.abs(wrap(q.x - p.x)) < 0.85 && !(q.there && q.sat > 0.5)) shy(q.x, q.z, 0.85, 1.1);
      if (you && p.seen < 1.6) shy(you.x, you.z, 1.6, 2.4);
      x += sx;
      z += sz;
      const l = Math.hypot(x, z);
      if (l > 1) {
        x /= l;
        z /= l;
      }
    }
    const x0 = p.x, z0 = p.z;
    if (through) {
      p.x = wrap(p.x + x * pace * dt);
      p.z += z * pace * dt;
    } else walkIn(this.plan, p, x * pace * dt, z * pace * dt, R - 0.03, false);
    const mx = wrap(p.x - x0), mz = p.z - z0, m = Math.hypot(mx, mz);
    p.speed += (m / Math.max(1e-6, dt) - p.speed) * Math.min(1, dt * 8);
    p.walked += m;
    if (m > 0.15 * dt) p.yaw = turned(p.yaw + turned(yawTo(mx, mz) - p.yaw) * Math.min(1, dt * 7));
    const look = you && p.seen < 2.4 ? turned(yawTo(wrap(you.x - p.x), you.z - p.z) - p.yaw) : 0;
    this.turnHead(p, Math.abs(look) < 1.6 ? look * 0.7 : 0, dt);
  }

  // ---------- you among them ----------

  /** Those you cannot walk through now; who has nowhere to step lets you past after a moment. */
  inWay(you: Flat, dt: number, out: Post[]): Post[] {
    out.length = 0;
    for (const p of this.people) {
      if (!p.out || p.sat > 0.5) continue;
      const d = Math.hypot(wrap(p.x - you.x), p.z - you.z);
      if (d > 1.2) continue;
      if (d < 0.62) p.leant = Math.min(1.2, p.leant + dt * 2);
      // Not across the seam of the plan either.
      if (p.leant < 0.8) out.push({ x: you.x + wrap(p.x - you.x), z: p.z, r: 0.2 });
    }
    return out;
  }

  /** Whom you see before you, for the look and for E: within reach and in the same room. */
  near(you: Flat, reach: number): Person[] {
    const z = zoneAt(this.plan, you).id;
    return this.people.filter((p) => p.out && Math.hypot(wrap(p.x - you.x), p.z - you.z) < reach && zoneAt(this.plan, p).id === z);
  }

  /** What they say when you greet them, and they stay for it. */
  greet(p: Person): string {
    p.wait = Math.max(p.wait, 6);
    return p.who ? p.who.hello : NODS[p.n % NODS.length];
  }
}
export const doingOf = (p: Pick<Person, 'there' | 'spot'>): Doing | 'walk' => (p.there && p.spot ? p.spot.doing : 'walk');
