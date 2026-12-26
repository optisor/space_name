import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { escaped, Flight, fuelToLeave, judge, type FlightInput, type FlightWorld, type Touch, type Verdict } from './flight';
import type { Mark, ShipState } from './shipState';

const F = T.flight, L = T.landing;
const DEG = Math.PI / 180;

/** What flying needs of the game round it. */
export interface FlyingHost extends FlightWorld {
  /** Side of the surveyed land, m. */
  size: number;
  /** kg in the hold. */
  cargoKg(): number;
  /** 1/s the ship rights itself at by its pilot's hand; 0 for one who is no pilot. */
  help?(): number;
  /** Whether a ship could stand here: nothing of yours, nobody and no wreck in the way. */
  clear(x: number, z: number): boolean;
  say(text: string, warn?: boolean): void;
  /** The ship left the ground: its place there is empty now. */
  tookOff(): void;
  /** It came down on its feet; `state` says where. `bends`: a hard landing bent a leg that was whole. */
  landed(t: Touch, onMark: boolean, bends: boolean): void;
  /** It broke up where it is. */
  wrecked(t: Touch): void;
  /** It is away: a place to come down is to be chosen. */
  away(): void;
  /** The next lander is down. */
  arrived(): void;
}

/** Where the ship is: standing, flying, away with nowhere chosen, or not here yet (the next one is on its way down). */
export type FlyMode = 'ground' | 'up' | 'away' | 'next';

/** A place the instruments point at. */
export interface Place { name: string; kind: 'target' | 'base' | 'zone'; x: number; z: number; dist: number; bearing: number }

/** What the instruments show; one object, kept and written over. */
export interface FlightView {
  height: number;
  /** m/s, up positive. */
  climb: number;
  side: number;
  /** m/s ahead and to the right of the ship. */
  ahead: number;
  right: number;
  /** Degrees. */
  tilt: number;
  tiltF: number;
  tiltR: number;
  slope: number;
  fuel: number;
  /** Share of the tank it takes to get away. */
  leave: number;
  throttle: number;
  /** How much harder a landing its legs take than the table says. */
  legs: number;
  /** What touching down right now would do. */
  verdict: Verdict;
  places: Place[];
}

/** How a number stands against its two limits. */
export const gradeOf = (v: number, safe: number, hard: number): Verdict => (v <= safe ? 'safe' : v <= hard ? 'hard' : 'wreck');

/**
 * The ship and what it is doing (flight design, part 1): taking off, flying, coming down, bending a leg or breaking up,
 * getting away and starting down again. The session gives it keys and time, and does what its news means for the crew,
 * the cargo and the base.
 */
export class Flying {
  flight: Flight;
  mode: FlyMode = 'ground';
  /** The view from behind the ship; else from the seat. */
  outside = true;
  /** The black over the view while the ship gets away and as a way down starts, 0 to 1. */
  black = 0;
  private leaving = false;
  /** Where the ship is drawn: on the ground it settles there from where it touched. */
  readonly pose = { x: 0, y: 0, z: 0, yaw: 0, tiltF: 0, tiltR: 0 };
  private readonly from = { x: 0, y: 0, z: 0, yaw: 0, tiltF: 0, tiltR: 0 };
  private settling = 0;
  /** The ground under it: how it slopes and, near it, its height. */
  readonly plane: Vec3 = { x: 0, y: 0, z: 0 };
  readonly view: FlightView = {
    height: 0, climb: 0, side: 0, ahead: 0, right: 0, tilt: 0, tiltF: 0, tiltR: 0, slope: 0, fuel: 1, leave: 0, throttle: 0, legs: 1, verdict: 'safe', places: [],
  };
  private sinceSay = Infinity;
  private warnedFuel = false;
  private warnedEdge = false;
  private readonly spot: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(readonly state: ShipState, private readonly host: FlyingHost, private readonly zones: readonly { name: string; x: number; z: number }[]) {
    this.flight = new Flight(state.spec);
    this.rest();
    if (state.leg.kind === 'away') this.mode = 'away';
    else if (state.next !== null) this.mode = 'next';
  }

  /** In the air or away: nobody can board or leave it, and it takes nothing in. */
  get up(): boolean {
    return this.mode === 'up' || this.mode === 'away';
  }
  /** Standing here, to be boarded. */
  get here(): boolean {
    return this.mode === 'ground';
  }

  /** The ship is another one, or has better parts: it flies as that from now on. */
  refit(): void {
    this.flight = new Flight(this.state.spec);
    this.rest();
  }

  /** On its feet where the state says. */
  private rest(): void {
    const s = this.state, f = this.flight;
    f.rest(s.at, s.yaw);
    f.tiltF = s.tiltF;
    f.tiltR = s.tiltR;
    f.fuel = s.fuel;
    this.settling = 0;
    this.copyPose();
    this.look();
  }

  private copyPose(): void {
    const p = this.pose, f = this.flight;
    p.x = f.x; p.y = f.y; p.z = f.z;
    p.yaw = f.yaw; p.tiltF = f.tiltF; p.tiltR = f.tiltR;
  }

  /** Starts down to a place, from the height and distance every way down starts at, over the land rather than off its edge. */
  descend(x: number, z: number): void {
    const s = this.state, f = this.flight, D = F.start, mid = this.host.size / 2;
    const d = Math.hypot(mid - x, mid - z), kx = d > 1 ? (mid - x) / d : 0, kz = d > 1 ? (mid - z) / d : 1;
    s.leg = { kind: 'descent', x, z };
    s.noFuelComes();
    const sx = x + kx * D.aside, sz = z + kz * D.aside;
    this.spot.x = sx;
    this.spot.z = sz;
    this.spot.y = Math.max(this.host.ground(x, z, 1e4), this.host.ground(sx, sz, 1e4)) + D.up;
    f.rest(this.spot, Math.atan2(kx, kz));
    f.landed = false;
    f.fuel = s.fuel;
    f.vx = -kx * D.side;
    f.vz = -kz * D.side;
    f.vy = -D.down;
    this.mode = 'up';
    this.leaving = false;
    this.black = 1;
    this.warnedFuel = this.warnedEdge = false;
    this.copyPose();
    this.look();
  }

  /** The next lander comes down by itself, onto a base's mark near by or clear flat ground; you wait for it. */
  callNext(x: number, z: number): void {
    const s = this.state, at = this.place(x, z);
    s.renew();
    s.leg = { kind: 'ground' };
    s.next = F.next;
    this.stand(at);
    this.mode = 'next';
    this.black = 0;
    this.leaving = false;
  }

  /** Another lander, away over the land: the next of the crew chooses where to bring it down. */
  awayAgain(): void {
    this.state.renew();
    this.away();
  }

  private away(): void {
    const s = this.state;
    s.leg = { kind: 'away' };
    s.next = null;
    s.noFuelComes();
    this.mode = 'away';
    this.leaving = false;
    this.black = 1;
    this.flight.throttle = 0;
    this.host.away();
  }

  private stand(m: Mark): void {
    const s = this.state, f = this.flight;
    f.rest(m, m.yaw);
    s.at.x = m.x;
    s.at.z = m.z;
    f.slope(this.host, this.plane);
    s.at.y = this.plane.y;
    s.yaw = m.yaw;
    s.tiltR = this.plane.x;
    s.tiltF = this.plane.z;
    this.rest();
  }

  /** Where the next lander stands: a free mark within 400 m, else the flattest clear place 14 to 80 m off. */
  private place(x: number, z: number): Mark {
    const h = this.host;
    let best: Mark | null = null, bestD = 400;
    for (const m of this.state.marks) {
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < bestD && h.clear(m.x, m.z)) {
        best = m;
        bestD = d;
      }
    }
    if (best) return { ...best };
    const f = this.flight, p = { x: 0, y: 0, z: 0 };
    let bestS = Infinity;
    for (let r = 14; r <= 80; r += 6) for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (px < 10 || pz < 10 || px > h.size - 10 || pz > h.size - 10 || !h.clear(px, pz)) continue;
      f.rest({ x: px, y: h.ground(px, pz, 1e4) + 3, z: pz }, 0);
      const s = f.slope(h, p) + r * 0.05;
      if (s < bestS) {
        bestS = s;
        best = { x: px, y: p.y, z: pz, yaw: 0 };
      }
    }
    return best ?? { x, y: h.ground(x, z, 1e4), z, yaw: 0 };
  }

  /** `input` is the keys held; `seated` whether somebody is aboard to hold them. */
  step(dt: number, input: Readonly<FlightInput>, seated: boolean): void {
    this.sinceSay += dt;
    const s = this.state;
    if (this.mode === 'next') {
      s.next = Math.max(0, (s.next ?? 0) - dt);
      const k = s.next / F.next;
      this.copyPose();
      // Slower and slower: it stops as it touches down.
      this.pose.y = s.at.y + T.flight.start.up * 0.6 * k * k;
      this.flight.throttle = k < 0.9 ? 0.8 : 0;
      if (s.next <= 0) this.arriveNow();
      return;
    }
    if (this.mode === 'away') return;
    this.black = Math.max(0, Math.min(1, this.black + (this.leaving ? dt : -dt) / 0.8));
    if (this.mode === 'ground') this.stepGround(dt, input, seated);
    else this.stepUp(dt, input);
    // Nobody reads the instruments of an empty ship on the ground.
    if (this.up || seated) this.look();
    else this.view.leave = fuelToLeave(s.spec, this.host.gravity, this.host.cargoKg());
  }

  /** The next lander is down now, not in a while. */
  arriveNow(): void {
    if (this.mode !== 'next') return;
    this.state.next = null;
    this.mode = 'ground';
    this.rest();
    this.host.arrived();
  }

  private stepGround(dt: number, input: Readonly<FlightInput>, seated: boolean): void {
    const s = this.state, f = this.flight;
    if (this.settling > 0) {
      this.settling = Math.max(0, this.settling - dt);
      const k = this.settling / F.settle, e = k * k * (3 - 2 * k), p = this.pose, o = this.from;
      p.x = f.x + (o.x - f.x) * e; p.y = f.y + (o.y - f.y) * e; p.z = f.z + (o.z - f.z) * e;
      p.yaw = f.yaw + (o.yaw - f.yaw) * e; p.tiltF = f.tiltF + (o.tiltF - f.tiltF) * e; p.tiltR = f.tiltR + (o.tiltR - f.tiltR) * e;
      return;
    }
    this.stepRelief(dt);
    let keys = input;
    if (!seated) keys = IDLE;
    else if (input.engine && (s.bent >= 0 || f.fuel <= 0)) {
      this.say(s.bent >= 0 ? 'A leg is bent: mend it before you take off' : 'The tank is empty');
      keys = IDLE;
    }
    if (input.engine && keys !== IDLE && !this.warnedFuel && f.fuel < this.view.leave) {
      this.warnedFuel = true;
      this.host.say('There is not enough fuel to get away: a short hop at most', true);
    }
    f.step(dt, keys, this.host, this.host.cargoKg());
    if (f.landed) {
      s.fuel = f.fuel;
      return;
    }
    // Off the ground: the state keeps the place it rose from.
    this.mode = 'up';
    this.warnedEdge = false;
    this.host.tookOff();
  }

  /** The ship stands with too little fuel to get away. */
  get short(): boolean {
    return this.mode === 'ground' && this.flight.fuel < this.view.leave;
  }

  /** Calls the mothership for fuel (flight design, part 4): enough to get away, a while later, near by. */
  callFuel(): void {
    const s = this.state;
    if (s.relief !== null || s.pod || s.carried || !this.short) return;
    s.relief = F.relief;
    this.host.say(`The mothership sends fuel, enough to get away. It is down in ${Math.round(F.relief / 60)} minutes`);
  }

  /** More fuel in the tank, as a share of a full one. */
  refuel(share: number): void {
    this.state.fuel = this.flight.fuel = Math.max(0, Math.min(1, this.flight.fuel + share));
    if (!this.short) this.warnedFuel = false;
  }

  /** The fuel you brought goes into the tank: enough to get away with what is in the hold now. */
  pour(): void {
    if (!this.state.carried || this.mode !== 'ground') return;
    this.state.carried = false;
    this.refuel(Math.max(0, this.view.leave * 1.2 - this.flight.fuel));
    this.host.say(`The fuel is in the tank: ${Math.round(this.flight.fuel * 100)}%`);
  }

  private stepRelief(dt: number): void {
    const s = this.state;
    if (s.relief === null) return;
    s.relief = Math.max(0, s.relief - dt);
    if (s.relief > 0) return;
    s.relief = null;
    s.pod = this.podSpot();
    this.host.say(`The fuel is down, ${Math.round(Math.hypot(s.pod.x - s.at.x, s.pod.z - s.at.z))} m from the ship. Fetch it: follow the green arrow`);
  }

  /** The flattest of some places round the ship, clear of everything. */
  private podSpot(): { x: number; z: number } {
    const at = this.state.at, h = this.host, [near, far] = F.podOut;
    let best = { x: at.x + near, z: at.z }, least = Infinity;
    for (let i = 0; i < 24; i++) {
      const a = i * 2.399 + at.x, r = near + ((far - near) * i) / 23, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      if (x < 20 || z < 20 || x > h.size - 20 || z > h.size - 20 || !h.clear(x, z)) continue;
      const y = h.ground(x, z, 1e4), rough = Math.max(...[[2, 0], [-2, 0], [0, 2], [0, -2]].map(([i2, k]) => Math.abs(h.ground(x + i2, z + k, 1e4) - y))) + Math.abs(y - at.y) * 0.02;
      if (rough < least) {
        least = rough;
        best = { x, z };
      }
    }
    return best;
  }

  private stepUp(dt: number, input: Readonly<FlightInput>): void {
    const f = this.flight, h = this.host, t = f.step(dt, input, h, h.cargoKg());
    if (t) {
      this.leaving = false;
      if (t.verdict === 'wreck') h.wrecked(t);
      else this.touchDown(t);
      return;
    }
    this.copyPose();
    if (this.leaving) {
      if (this.black >= 1) {
        const s = this.state;
        // What is left in the tank comes aboard with it.
        s.fuel = f.fuel;
        s.renew();
        this.away();
      }
      return;
    }
    const inside = Math.min(f.x, f.z, h.size - f.x, h.size - f.z);
    if (inside < F.edge && !this.warnedEdge) {
      this.warnedEdge = true;
      h.say('The surveyed land ends ahead: turn back, or go up and away', true);
    } else if (inside > F.edge * 1.3) this.warnedEdge = false;
    if (inside < 0 || escaped(f.y - h.ground(f.x, f.z, f.y), f.vy)) this.leaving = true;
  }

  private touchDown(t: Touch): void {
    const s = this.state, f = this.flight, o = this.from;
    this.copyPose();
    Object.assign(o, this.pose);
    const mark = s.marks.find((m) => Math.hypot(m.x - f.x, m.z - f.z) <= F.mark), bends = t.verdict === 'hard' && s.bent < 0;
    if (t.verdict === 'hard') {
      s.bent = this.lowLeg();
      s.mended = 0;
    }
    if (mark) {
      f.x = mark.x;
      f.z = mark.z;
      // Turned onto the mark the short way round.
      f.yaw = mark.yaw + Math.round((f.yaw - mark.yaw) / (2 * Math.PI)) * 2 * Math.PI;
      f.y = Math.max(f.y, mark.y);
    }
    f.slope(this.host, this.plane);
    f.y = this.plane.y;
    f.tiltR = this.plane.x;
    f.tiltF = this.plane.z;
    s.at.x = f.x; s.at.y = f.y; s.at.z = f.z;
    s.yaw = f.yaw; s.tiltF = f.tiltF; s.tiltR = f.tiltR;
    s.fuel = f.fuel;
    s.leg = { kind: 'ground' };
    this.mode = 'ground';
    this.settling = F.settle;
    this.warnedFuel = false;
    this.host.landed(t, !!mark, bends);
  }

  /** The leg that took the blow: the lowest one. */
  private lowLeg(): number {
    let low = 0, lowY = Infinity;
    for (let i = 0; i < 4; i++) {
      const y = this.foot(i, this.spot).y;
      if (y < lowY) {
        lowY = y;
        low = i;
      }
    }
    return low;
  }

  /** Where foot i is, as the model numbers them. */
  foot(i: number, out: Vec3): Vec3 {
    const a = Math.PI / 4 + (i * Math.PI) / 2, r = this.state.spec.footOut;
    return this.flight.toWorld(Math.cos(a) * r, 0, Math.sin(a) * r, out);
  }

  /** Whether somebody at `p` stands at the bent leg. */
  atLeg(p: Vec3): boolean {
    if (!this.here || this.state.bent < 0) return false;
    const f = this.foot(this.state.bent, this.spot);
    return Math.hypot(p.x - f.x, p.z - f.z) <= F.mendReach && Math.abs(p.y - f.y) < 2.5;
  }
  /** Seconds of mending a leg takes with what is aboard. */
  mendSeconds(): number {
    return F.mend[this.state.kits > 0 ? 0 : 1];
  }
  /** Mends on; true when the leg is straight again. */
  mend(dt: number): boolean {
    const s = this.state;
    s.mended += dt;
    if (s.mended < this.mendSeconds()) return false;
    s.bent = -1;
    s.mended = 0;
    if (s.kits > 0) s.kits--;
    return true;
  }

  private say(text: string): void {
    if (this.sinceSay < 3) return;
    this.sinceSay = 0;
    this.host.say(text, true);
  }

  /** The instruments. */
  private look(): void {
    const f = this.flight, v = this.view, h = this.host, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
    v.slope = f.slope(h, this.plane);
    v.height = Math.max(0, f.y - Math.max(this.plane.y, h.ground(f.x, f.z, f.y)));
    v.climb = f.vy;
    v.side = f.side();
    v.ahead = -f.vx * s - f.vz * c;
    v.right = f.vx * c - f.vz * s;
    v.tilt = f.tilt() / DEG;
    v.tiltF = f.tiltF / DEG;
    v.tiltR = f.tiltR / DEG;
    v.fuel = f.fuel;
    v.leave = fuelToLeave(this.state.spec, h.gravity, h.cargoKg());
    v.throttle = f.throttle;
    v.legs = f.spec.legs;
    v.verdict = judge(Math.max(0, -f.vy), v.side, v.tilt, v.slope, v.legs);
    this.lookPlaces();
  }

  /** The place chosen, your bases, and the nearest landing zone, with bearings from straight ahead. */
  private lookPlaces(): void {
    const v = this.view, f = this.flight, leg = this.state.leg;
    let n = 0;
    const put = (name: string, kind: Place['kind'], x: number, z: number) => {
      const p = v.places[n] ?? (v.places[n] = { name, kind, x, z, dist: 0, bearing: 0 });
      n++;
      const dx = x - f.x, dz = z - f.z, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
      p.name = name; p.kind = kind; p.x = x; p.z = z;
      p.dist = Math.hypot(dx, dz);
      p.bearing = Math.atan2(dx * c - dz * s, -dx * s - dz * c);
    };
    const marks = this.state.marks;
    const onMark = (x: number, z: number) => marks.some((m) => Math.hypot(m.x - x, m.z - z) < 30);
    if (leg.kind === 'descent' && !onMark(leg.x, leg.z)) put('Chosen place', 'target', leg.x, leg.z);
    for (let i = 0; i < marks.length && i < 4; i++) put(marks.length > 1 ? `Base ${i + 1}` : 'Your base', 'base', marks[i].x, marks[i].z);
    let near = -1, nearD = Infinity;
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i], d = Math.hypot(z.x - f.x, z.z - f.z);
      if (d < nearD && !onMark(z.x, z.z) && !(leg.kind === 'descent' && Math.hypot(leg.x - z.x, leg.z - z.z) < 30)) {
        near = i;
        nearD = d;
      }
    }
    if (near >= 0) put(this.zones[near].name, 'zone', this.zones[near].x, this.zones[near].z);
    v.places.length = n;
  }

  /** The instruments as the cockpit's two middle screens show them. */
  screens(): [{ text: string; bar?: number; warn?: boolean }[], { text: string; bar?: number; warn?: boolean }[]] {
    const v = this.view, down = Math.max(0, -v.climb), p = v.places[0], k = v.legs;
    return [[
      { text: 'FLIGHT' },
      { text: `Height ${v.height.toFixed(v.height < 100 ? 1 : 0)} m` },
      { text: v.climb > 0.05 ? `Up ${v.climb.toFixed(1)} m/s` : `Down ${down.toFixed(1)} m/s`, bar: down / (L.hardDown * k), warn: down > L.maxDown * k },
      { text: `Sideways ${v.side.toFixed(1)} m/s`, bar: v.side / (L.hardSide * k), warn: v.side > L.maxSide * k },
      { text: `Tilt ${v.tilt.toFixed(0)}°`, bar: v.tilt / (L.hardTilt * k), warn: v.tilt > L.maxTilt * k },
    ], [
      { text: 'FUEL AND GROUND' },
      { text: `Fuel ${Math.round(v.fuel * 100)}%`, bar: v.fuel, warn: v.fuel < v.leave },
      { text: `To get away ${Math.round(v.leave * 100)}%` },
      { text: `Ground slopes ${v.slope.toFixed(0)}°`, bar: v.slope / 45, warn: v.slope > L.maxSlope * k },
      ...(p ? [{ text: `${p.name} ${Math.round(p.dist)} m` }] : []),
    ]];
  }
}
const IDLE: Readonly<FlightInput> = { engine: false, forward: 0, right: 0, left: 0 };
