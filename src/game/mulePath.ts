import { TUNING as T } from '../data/tuning';

const G = T.gear;

/**
 * The ground as the mule's route planner sees it (mule path design, 2): the top of the ground in the column at (x, z),
 * m; +∞ for a wall (a machine, or a column built higher than the planner looks), −∞ for a pit deeper than it looks.
 * Asked once per cell until the ground there changes, so it must be cheap: no solidity scans.
 */
export interface PathGround {
  height(x: number, z: number): number;
}

/** How the mule comes to a waypoint: driving, or a climb up or down one block on its front arms. */
export const WALK = 0;
export const UP = 1;
export const DOWN = 2;

/** A climb corridor's half width, and how far it reaches past each end of the climb's way, m. */
const CORRIDOR_W = G.muleWidth / 2 + G.muleClimbMargin;
const CORRIDOR_END = G.muleLength / 2;
/**
 * How far round a climb's start the footprint sweeps turning on the spot to line up, with the margin, m: hypot(1, 0.7)
 * + 0.3 ≈ 1.52, wider than the corridor (a refused turn may be what was blocked there).
 */
const TURN_REACH = Math.hypot(G.muleLength / 2, G.muleWidth / 2) + G.muleClimbMargin;

/**
 * Whether the box x0..x1, z0..z1 (a changed block's column) touches the ground a climb from (ax, az) to (bx, bz) uses:
 * the corridor along its way, muleWidth / 2 + muleClimbMargin either side, reaching a footprint's half length past
 * each end for the footing it leaves and lands on (mule path design, 3). A rectangle against a box, by their
 * separating axes.
 */
export function touchesClimb(x0: number, z0: number, x1: number, z1: number, ax: number, az: number, bx: number, bz: number): boolean {
  const len = Math.hypot(bx - ax, bz - az);
  // A climb of no length (never planned) faces nowhere in particular: along x.
  const ux = len > 0 ? (bx - ax) / len : 1, uz = len > 0 ? (bz - az) / len : 0;
  const hl = len / 2 + CORRIDOR_END, hw = CORRIDOR_W;
  // From the corridor's centre to the box's, and the box's half sides.
  const dx = (x0 + x1) / 2 - (ax + bx) / 2, dz = (z0 + z1) / 2 - (az + bz) / 2, ex = (x1 - x0) / 2, ez = (z1 - z0) / 2;
  if (Math.abs(dx) > ex + Math.abs(ux) * hl + Math.abs(uz) * hw) return false;
  if (Math.abs(dz) > ez + Math.abs(uz) * hl + Math.abs(ux) * hw) return false;
  if (Math.abs(dx * ux + dz * uz) > hl + ex * Math.abs(ux) + ez * Math.abs(uz)) return false;
  return Math.abs(dz * ux - dx * uz) <= hw + ex * Math.abs(uz) + ez * Math.abs(ux);
}

const CELL = G.mulePathCell;
/** Cells from the window's centre to its edge, its side, and all its cells. */
const R = Math.ceil(G.mulePathRange / CELL);
const N = 2 * R + 1;
const CELLS = N * N;
const MAX_SLOPE = Math.tan((G.muleSlope * Math.PI) / 180);
/** The radius round ground its tracks were blocked on that a plan leaves out, m. */
const AVOID = G.mulePathAvoid / 2;
/** The most a straight and a diagonal neighbour may lie above or below a drivable cell: a step, or the slope limit's rise. */
const RISE = Math.max(G.muleStep, CELL * MAX_SLOPE);
const RISE_DIAG = Math.max(G.muleStep, Math.SQRT2 * CELL * MAX_SLOPE);
/**
 * A climb from driving, in cells along its axis: from its start, TURN cells are level with it (the footprint turns on
 * the spot there), the edge is between TURN and EDGE_AT, the climb ends at END_AT (its rear just past the edge), and
 * what the planner reads of its landing reaches FOOT_TO (the footprint's front row there).
 */
const TURN = Math.ceil(Math.hypot(G.muleLength / 2, G.muleWidth / 2) / CELL);
const FRONT = Math.ceil(G.muleLength / 2 / CELL);
const EDGE_AT = TURN + 1;
const END_AT = EDGE_AT + FRONT;
const FOOT_TO = END_AT + FRONT;
/**
 * A climb chained on from the end of one along the same way (mule path design, 3, stair runs) starts square to the edge,
 * so needs no turn room: its edge may be CHAIN_FROM cells ahead (the edge between that cell and the one before), up to
 * EDGE_AT. Each climb lands FRONT cells past the edge cell, or one fewer when that puts the footprint's front against the
 * next step up (a step about as long as the mule, climbed up).
 */
const CHAIN_FROM = 2;
/**
 * Driven in straight along an axis this many cells it stands square too, so needs no turn room before a climb (a step
 * at the end of a narrow way, a 3-wide stair).
 */
const APPROACH = 3;
/**
 * How much more a route to a cell in sight of you (inSight) may cost than one to a cell within muleFollow of you across
 * a drop of more than a block from you, m: a way round a trench's end to your side; farther, it comes to the near side
 * (you down a pit: it comes to its rim, as near you as it can).
 */
const ALT_MORE = 20;
/** The cells (offsets) whose middles lie within TURN_REACH of a cell's middle: what turning on the spot there sweeps. */
const SWEPT: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [], n = Math.ceil(TURN_REACH / CELL);
  for (let p = -n; p <= n; p++) for (let q = -n; q <= n; q++) if (Math.hypot(p, q) * CELL <= TURN_REACH) out.push([p, q]);
  return out;
})();
/** The eight neighbours, the four straight ones first. */
const DI = [1, -1, 0, 0, 1, 1, -1, -1];
const DK = [0, 0, 1, -1, 1, -1, 1, -1];
const OPEN = 1;
const CLOSED = 2;
// Numeric method, not behaviour: slack on heights (m); the remembered heights are a SIDE × SIDE grid of slots wide
// enough for the window and every cell a plan reads past it (a neighbour, a climb's footing), so no two of them share
// a slot.
const EPS = 0.01;
const SIDE = 1 << Math.ceil(Math.log2(N + 2 * (FOOT_TO + 1)));
const slot = (i: number, k: number): number => (i & (SIDE - 1)) + (k & (SIDE - 1)) * SIDE;
/**
 * How far either side of a string-pulled line its cells must be drivable, in cells: half a cell less a hair, so a line
 * along a row of cell centres looks at that row alone, as the cells' straight legs do (mule path design, 2).
 */
const PULL_W = 0.49;
/**
 * The most cells a check that it could come back up from a climb down floods (escapes): ground with more drivable cells
 * than this, level with the landing, is open ground (16 m²) where it can turn; and the most climbs down it follows on:
 * a way on that goes deeper still is taken to lead out (unknown is yes), so a long stair you can leave is followed.
 */
const ESCAPE_CELLS = 64;
const ESCAPE_DEPTH = 8;
/** How far off a start it cannot stand on a plan may go straight to a drivable cell, in cells along each axis (leave). */
const LEAVE = 2;
// Numeric method, not behaviour: points looked at per cell's length along a string-pulled line.
const PULL_SAMPLES = 4;
/**
 * Numeric method, not behaviour: the most cells a plan's string-pull looks at, so its cost in the step a plan finishes
 * is bounded (about 0.1 ms on a 40 m route); past it the bends left are kept as the cells' route has them.
 */
export const PULL_LOOKS = 6000;
/** Numeric method, not behaviour: height reads between looks at the clock while a cell's heights are read ahead. */
const READS = 8;
/**
 * A cell's expansion reads the heights this many cells round it: its neighbours' neighbours, and theirs for whether a
 * neighbour lies beside an edge (mulePathEdge).
 */
const AROUND = 3;

/** The centre of cell i along an axis, m. */
const centre = (i: number): number => (i + 0.5) * CELL;

/**
 * A planned route: waypoints (cell centres on the ground) and how each is reached. Its buffers are reused. Made with
 * room for a whole window's waypoints, or `size` (0: an empty route with no buffers, for a mule with no planner yet).
 */
export class Route {
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly z: Float64Array;
  readonly kind: Uint8Array;
  length = 0;
  /** The start cell's centre: where the first leg begins. */
  sx = NaN;
  sz = NaN;
  /** The target it was planned for. */
  tx = NaN;
  tz = NaN;
  /** It ends within muleFollow of the target. */
  reached = false;
  /** The target's follow distance lay inside the window, so a route that does not reach it means there is no way. */
  whole = false;
  /** Planned from a start with no room to turn (mule path design, 3, narrow places): its end is not turned at. */
  locked = false;

  constructor(size: number = CELLS) {
    this.x = new Float64Array(size);
    this.y = new Float64Array(size);
    this.z = new Float64Array(size);
    this.kind = new Uint8Array(size);
  }
}

/**
 * The mule's route planner (mule path design, 2): A* over a grid of ground cells (mulePathCell) out to mulePathRange
 * round where the plan starts. A cell is drivable when its 8 neighbours are within muleStep of it and the slope across
 * it is within muleSlope; moves go to drivable neighbours (diagonally only past two drivable sides) and cost their
 * length plus mulePathUphill per metre climbed. A one-block step crossed square to an axis is a climb up or down (mulePathClimbCost); a drop of more is never taken. The goal is any drivable cell within muleFollow of the target; with
 * none reachable the route goes to the reachable cell nearest it. The work is spread over calls (work), each doing as
 * many cells as it is allowed, and gives the same route however it is split. Heights are remembered per cell until
 * forgotten. Every buffer is made here, once.
 */
export class PathPlanner {
  /** A plan is under way. */
  busy = false;
  /** Cells looked at by the plan under way (or the last one). */
  expanded = 0;
  /** Cells the last plan's string-pull looked at (at most PULL_LOOKS). */
  pulled = 0;
  private out = new Route();
  private ground: PathGround | null = null;
  // Remembered heights by cell, valid while their generation is the current one.
  private readonly hi = new Int32Array(SIDE * SIDE);
  private readonly hk = new Int32Array(SIDE * SIDE);
  private readonly hg = new Uint32Array(SIDE * SIDE);
  private readonly hv = new Float64Array(SIDE * SIDE);
  private gen = 1;
  // The plan under way: its start cell, the window's low corner, the target, and its stamp (what is valid this plan).
  private si = 0;
  private sk = 0;
  private i0 = 0;
  private k0 = 0;
  private tx = 0;
  private ty = 0;
  private tz = 0;
  private stamp = 0;
  private readonly seen = new Uint32Array(CELLS);
  private readonly state = new Uint8Array(CELLS);
  private readonly g = new Float64Array(CELLS);
  private readonly f = new Float64Array(CELLS);
  private readonly parent = new Int32Array(CELLS);
  private readonly via = new Uint8Array(CELLS);
  /** The open set: a binary heap of cells, and each cell's place in it. */
  private readonly heap = new Int32Array(CELLS);
  private readonly at = new Int32Array(CELLS);
  private size = 0;
  /** Whether a cell is drivable (1 yes, 2 no), found once a plan. */
  private readonly dseen = new Uint32Array(CELLS);
  /** escapes(): the cells it flooded (a stamp per call) and its queue. */
  private readonly eseen = new Uint32Array(CELLS);
  private estamp = 0;
  private readonly equeue = new Int32Array(ESCAPE_CELLS * ESCAPE_DEPTH);
  /** escapes() as found once a plan for a landing cell (the ground it is to come back up to with it): 1 yes, 2 no. */
  private readonly xseen = new Uint32Array(CELLS);
  private readonly xtop = new Float64Array(CELLS);
  private readonly xd = new Int8Array(CELLS);
  private readonly xres = new Uint8Array(CELLS);
  private readonly drive = new Uint8Array(CELLS);
  private readonly trail = new Int32Array(CELLS);
  private trailN = 0;
  private best = -1;
  private bestD = Infinity;
  private goal = -1;
  /** The cheapest cell within muleFollow of you found with a step of more than a block between (inSight): −1 none. */
  private alt = -1;
  /**
   * Climb legs refused on the spot (start and end cells, four numbers each, oldest first), left out until the ground
   * changes near them.
   */
  private readonly refused = new Int32Array(4 * G.mulePathRefused);
  private refusedN = 0;
  /**
   * Ground its tracks were blocked on along a route this planner called drivable (the map reads it gentler than the
   * rock is): the middles (x, z) of discs mulePathAvoid across, oldest first, left out until the ground changes there.
   */
  private readonly avoided = new Float64Array(2 * G.mulePathRefused);
  private avoidedN = 0;
  /** Heights read ahead for the cell being readied. */
  private reads = 0;
  /** The axis (0..3, as DI/DK) the mule stands square along at the start, just off a climb; −1 when none. */
  private face = -1;
  /**
   * The window slot standing for the start when it stands square along `face` with no room to turn there (a narrow
   * way, a 3-wide stair): −1 when none. The window's corner, outside the disc a plan looks at; the start cell itself is
   * then left unseen, so a route may come back to it facing another way (down a stair to turn room and back up).
   */
  private vs = -1;
  /** Whether a cell has room for the footprint to turn on the spot (turnRoom), found once a plan: 1 yes, 2 no. */
  private readonly tseen = new Uint32Array(CELLS);
  private readonly troom = new Uint8Array(CELLS);
  /** The cells along its axis from its start that the last climb() found ends at. */
  private climbEnd = END_AT;

  /** Begins a plan from (x, z) to the target (its feet), dropping any under way. The window is centred on the start. */
  start(x: number, z: number, tx: number, ty: number, tz: number, face = -1): void {
    this.stamp++;
    this.face = face;
    this.vs = -1;
    this.si = Math.floor(x / CELL);
    this.sk = Math.floor(z / CELL);
    this.i0 = this.si - R;
    this.k0 = this.sk - R;
    this.tx = tx;
    this.ty = ty;
    this.tz = tz;
    this.size = 0;
    this.best = -1;
    this.bestD = Infinity;
    this.goal = -1;
    this.alt = -1;
    this.expanded = 0;
    this.busy = true;
    const s = this.local(this.si, this.sk);
    this.seen[s] = this.stamp;
    this.g[s] = 0;
    this.parent[s] = -1;
    this.via[s] = WALK;
    this.state[s] = OPEN;
    this.f[s] = this.toGo(this.si, this.sk);
    this.push(s);
  }

  /**
   * Goes on with the plan: at most `max` cells, while `more()` allows (asked before each). True when it finished in
   * this call (swap() hands over the route); false while it goes on, or with no plan under way.
   */
  work(ground: PathGround, max: number, more: () => boolean): boolean {
    if (!this.busy) return false;
    if (ground !== this.ground) {
      this.ground = ground;
      this.forgetAll();
    }
    for (let n = 0; n < max && this.size > 0; n++) {
      if (!more()) return false;
      // The next cell's heights are read first, a few at a time between looks at the clock, so one cell cannot run
      // long past the plan's time; then its expansion reads none.
      const top = this.heap[0];
      if (!this.ready(this.wi(top), this.wk(top), more)) return false;
      // A goal in sight of you costing up to ALT_MORE more is taken over one across a drop from you; none: that one.
      if (this.alt >= 0 && this.f[this.heap[0]] > this.g[this.alt] + ALT_MORE) {
        this.goal = this.alt;
        break;
      }
      let c = this.pop();
      this.state[c] = CLOSED;
      this.expanded++;
      const i = this.wi(c), k = this.wk(c);
      if (this.parent[c] < 0 && c !== this.vs && this.face >= 0 && !this.turnRoom(i, k)) c = this.lock(c);
      // Only the start may be undrivable (it stands where it stands): it is left, never reached.
      const ok = this.drivable(i, k);
      if (ok) {
        const d = Math.hypot(centre(i) - this.tx, this.height(i, k) - this.ty, centre(k) - this.tz);
        if (d <= G.muleFollow) {
          if (this.inSight(i, k)) {
            this.goal = c;
            break;
          }
          if (this.alt < 0) this.alt = c;
        }
        if (d < this.bestD - 1e-9) {
          this.bestD = d;
          this.best = c;
        }
      }
      this.expand(c, i, k, ok);
    }
    if (this.goal < 0 && this.size > 0) return false;
    if (this.goal < 0) this.goal = this.alt;
    this.finish();
    return true;
  }

  /**
   * Whether the ground runs on from cell (i, k) to the target with no step of more than a block (muleClimbMax) between
   * points half a cell apart: a cell within muleFollow of you but across a deep trench or down a pit from you is no
   * goal, so with you walking on past a trench the plan goes round it to your side at once rather than to its near rim,
   * where it would have to back off and go round later (mule path design, 2). With none such within ALT_MORE more, the
   * cheapest within muleFollow is the goal as before (you down a pit: its rim).
   */
  private inSight(i: number, k: number): boolean {
    const x = centre(i), z = centre(k), dx = this.tx - x, dz = this.tz - z;
    const n = Math.max(1, Math.ceil((2 * Math.hypot(dx, dz)) / CELL));
    let was = this.height(i, k);
    for (let j = 1; j <= n; j++) {
      const h = this.height(Math.floor((x + (dx * j) / n) / CELL), Math.floor((z + (dz * j) / n) / CELL));
      if (!(Math.abs(h - was) <= G.muleClimbMax + EPS)) return false;
      was = h;
    }
    return true;
  }

  /** A window slot's cell along x (the start's for the slot standing for it), and along z. */
  private wi(c: number): number {
    return c === this.vs ? this.si : this.i0 + (c % N);
  }

  private wk(c: number): number {
    return c === this.vs ? this.sk : this.k0 + ((c / N) | 0);
  }

  /**
   * The start c, standing square with no room to turn, moves to the slot vs (mule path design, 3, narrow places): from
   * there it goes on only along its axis, ahead or back, and the start cell is left to be reached again.
   */
  private lock(c: number): number {
    const v = (this.vs = 0);
    this.seen[v] = this.stamp;
    this.g[v] = 0;
    this.f[v] = this.f[c];
    this.parent[v] = -1;
    this.via[v] = WALK;
    this.state[v] = CLOSED;
    this.seen[c] = 0;
    return v;
  }

  /**
   * Whether the footprint may turn on the spot at cell (i, k): nothing in the disc it sweeps (SWEPT) higher than a step
   * over the cell at a step or wall (a cell not level: the tracks' footprint check would refuse the turn, mule path
   * design, 3). A hillside rising as much is driven on, turning: on natural ground rising half a metre within 1.5 m
   * the start was taken for a narrow place and it could not turn there (seen in the browser, 2026-12-25). Found once a
   * plan.
   */
  private turnRoom(i: number, k: number): boolean {
    const c = this.local(i, k);
    if (c >= 0 && this.tseen[c] === this.stamp) return this.troom[c] === 1;
    const a = this.height(i, k);
    let ok = Number.isFinite(a);
    for (let j = 0; j < SWEPT.length && ok; j++) {
      const p = i + SWEPT[j][0], q = k + SWEPT[j][1];
      ok = this.height(p, q) <= a + G.muleStep + EPS || this.level(p, q);
    }
    if (c >= 0) {
      this.tseen[c] = this.stamp;
      this.troom[c] = ok ? 1 : 2;
    }
    return ok;
  }

  /** Hands over the finished route and takes `old` as the buffer for the next. */
  swap(old: Route): Route {
    const r = this.out;
    this.out = old;
    return r;
  }

  /** Drops the plan under way. */
  cancel(): void {
    this.busy = false;
  }

  /** Forgets the heights of the cells whose centres lie in x0..x1, z0..z1 (a changed block's column). */
  forget(x0: number, z0: number, x1: number, z1: number): void {
    for (let i = Math.ceil(x0 / CELL - 0.5); centre(i) <= x1; i++)
      for (let k = Math.ceil(z0 / CELL - 0.5); centre(k) <= z1; k++) {
        const s = slot(i, k);
        if (this.hi[s] === i && this.hk[s] === k) this.hg[s] = 0;
      }
    // A refused climb is planned again only when the change touches its own ground: the corridor the mule checks
    // (touchesClimb), 1 m either side of its way and 1 m past each end, and the disc its footprint sweeps turning on the
    // spot at the start (TURN_REACH, 1.52 m), since a blocked turn refuses it too. That covers all the planner reads
    // for it (its cells to the footing 1 m past its end, each with its neighbours, 0.75 m either side), and leaves out a
    // block dug 2 m to the side of its way. It was every cell within 4.5 m of its span, sideways too.
    let n = 0;
    for (let j = 0; j < this.refusedN; j++) {
      const o = 4 * j, ax = centre(this.refused[o]), az = centre(this.refused[o + 1]);
      const nx = Math.max(x0, Math.min(x1, ax)) - ax, nz = Math.max(z0, Math.min(z1, az)) - az;
      if (nx * nx + nz * nz <= TURN_REACH * TURN_REACH
        || touchesClimb(x0, z0, x1, z1, ax, az, centre(this.refused[o + 2]), centre(this.refused[o + 3]))) continue;
      if (n !== j) this.refused.copyWithin(4 * n, o, o + 4);
      n++;
    }
    this.refusedN = n;
    // Avoided ground is driven again once the change touches its disc.
    n = 0;
    for (let j = 0; j < this.avoidedN; j++) {
      const ax = this.avoided[2 * j], az = this.avoided[2 * j + 1];
      const nx = Math.max(x0, Math.min(x1, ax)) - ax, nz = Math.max(z0, Math.min(z1, az)) - az;
      if (nx * nx + nz * nz <= AVOID * AVOID) continue;
      this.avoided[2 * n] = ax;
      this.avoided[2 * n + 1] = az;
      n++;
    }
    this.avoidedN = n;
  }

  /** Forgets every height: the ground changed everywhere, or it is other ground. */
  forgetAll(): void {
    this.gen++;
    this.refusedN = 0;
    this.avoidedN = 0;
  }

  /**
   * Reads ahead every height expanding cell (i, k) needs (its neighbours' neighbours, and the footing of each climb its
   * rise allows from a drivable cell), looking at the clock every READS reads it makes: false when time ran out first
   * (what was read is remembered, so the next call goes on from there).
   */
  private ready(i: number, k: number, more: () => boolean): boolean {
    this.reads = 0;
    for (let a = -AROUND; a <= AROUND; a++)
      for (let b = -AROUND; b <= AROUND; b++) if (!this.fetch(i + a, k + b, more)) return false;
    const ok = this.drivable(i, k), chain = this.chained(this.local(i, k));
    if (!ok && chain < 0) return true;
    const h = this.height(i, k);
    for (let d = 0; d < 4; d++) {
      if (!ok && d !== chain) continue;
      const di = DI[d], dk = DK[d];
      // The climb's ends first: past the climb window, nothing more is read this way.
      let any = false;
      for (let e = CHAIN_FROM + FRONT - 1; e <= END_AT; e++) {
        if (!this.fetch(i + di * e, k + dk * e, more)) return false;
        const rise = Math.abs(this.height(i + di * e, k + dk * e) - h);
        any ||= rise > G.muleStep + EPS && rise <= G.muleClimbMax + EPS;
      }
      if (!any) continue;
      for (let j = 1; j <= FOOT_TO; j++)
        for (let side = -2; side <= 2; side++) if (!this.fetch(i + di * j + dk * side, k + dk * j + di * side, more)) return false;
    }
    return true;
  }

  /** Reads a cell's height ahead unless remembered, first looking at the clock after every READS reads: false when out. */
  private fetch(i: number, k: number, more: () => boolean): boolean {
    if (this.known(i, k)) return true;
    if (this.reads > 0 && this.reads % READS === 0 && !more()) return false;
    this.height(i, k);
    this.reads++;
    return true;
  }

  /** Whether a cell's height is remembered. */
  private known(i: number, k: number): boolean {
    const s = slot(i, k);
    return this.hg[s] === this.gen && this.hi[s] === i && this.hk[s] === k;
  }

  /** The ground's height at a cell, remembered. */
  private height(i: number, k: number): number {
    const s = slot(i, k);
    if (this.hg[s] === this.gen && this.hi[s] === i && this.hk[s] === k) return this.hv[s];
    const v = this.ground!.height(centre(i), centre(k));
    this.hi[s] = i;
    this.hk[s] = k;
    this.hg[s] = this.gen;
    this.hv[s] = Number.isNaN(v) ? Infinity : v;
    return this.hv[s];
  }

  /** A cell's index in the plan's window, or −1 outside it. */
  private local(i: number, k: number): number {
    const a = i - this.i0, b = k - this.k0;
    return a < 0 || b < 0 || a >= N || b >= N ? -1 : a + b * N;
  }

  /** Within mulePathRange of the start cell. */
  private inDisc(i: number, k: number): boolean {
    const a = i - this.si, b = k - this.sk;
    return a * a + b * b <= R * R;
  }

  /** A lower bound on the cost from a cell to a goal: its distance from the target on the ground, less muleFollow. */
  private toGo(i: number, k: number): number {
    return Math.max(0, Math.hypot(centre(i) - this.tx, centre(k) - this.tz) - G.muleFollow);
  }

  /** Whether the footprint can stand on a cell, found once a plan. */
  private drivable(i: number, k: number): boolean {
    const c = this.local(i, k);
    if (c >= 0 && this.dseen[c] === this.stamp) return this.drive[c] === 1;
    const ok = this.level(i, k) && !this.avoids(i, k);
    if (c >= 0) {
      this.dseen[c] = this.stamp;
      this.drive[c] = ok ? 1 : 2;
    }
    return ok;
  }

  /**
   * Each neighbour within muleStep of the cell (a step the tracks take), or no steeper from it than muleSlope (a hillside
   * steeper than a step over a diagonal), and the slope across it within muleSlope. A wall (+∞) or hole (−∞) here or
   * beside it is neither.
   */
  private level(i: number, k: number): boolean {
    const h = this.height(i, k);
    if (!Number.isFinite(h)) return false;
    for (let d = 0; d < 8; d++) if (!(Math.abs(this.height(i + DI[d], k + DK[d]) - h) <= (d < 4 ? RISE : RISE_DIAG) + EPS)) return false;
    const gx = (this.height(i + 1, k) - this.height(i - 1, k)) / (2 * CELL);
    const gz = (this.height(i, k + 1) - this.height(i, k - 1)) / (2 * CELL);
    return Math.hypot(gx, gz) <= MAX_SLOPE + EPS;
  }

  /**
   * Whether a cell lies beside one the footprint cannot stand on (a wall, a hole, a step, too steep): entering it costs
   * mulePathEdge more, so a route keeps off walls and rims where there is room, and still takes a narrow way.
   */
  private besideEdge(i: number, k: number): boolean {
    for (let d = 0; d < 8; d++) if (!this.drivable(i + DI[d], k + DK[d])) return true;
    return false;
  }

  /** Relaxes every move out of cell c at (i, k): walking, and (from a drivable cell) climbs along the axes. */
  private expand(c: number, i: number, k: number, ok: boolean): void {
    const h = this.height(i, k), gc = this.g[c];
    const lock = c === this.vs ? this.face : -1;
    for (let d = 0; d < 8; d++) {
      // With no room to turn at the start, only straight on along its axis, ahead or back.
      if (lock >= 0 && (d >= 4 || (DI[d] !== 0) !== (DI[lock] !== 0))) continue;
      const ni = i + DI[d], nk = k + DK[d];
      if (!this.inDisc(ni, nk) || !this.drivable(ni, nk)) continue;
      // Diagonally only past two drivable sides, so no corner is cut.
      if (d >= 4 && !(this.drivable(ni, k) && this.drivable(i, nk))) continue;
      const len = d >= 4 ? Math.SQRT2 * CELL : CELL;
      const edge = this.besideEdge(ni, nk) ? G.mulePathEdge : 0;
      this.relax(c, ni, nk, gc + len + G.mulePathUphill * Math.max(0, this.height(ni, nk) - h) + edge, WALK);
    }
    if (!ok) this.leave(c, i, k, h, lock);
    const chain = this.chained(c);
    if (!ok && chain < 0) return;
    for (let d = 0; d < 4; d++) {
      // Off a climb (or square along an axis at the start) only straight on; from where it can turn, any way.
      if (!ok && d !== chain) continue;
      const kind = this.climb(i, k, DI[d], DK[d], d === chain);
      if (kind === WALK) continue; // no climb this way
      const e = this.climbEnd, ni = i + DI[d] * e, nk = k + DK[d] * e;
      if (!this.inDisc(ni, nk) || this.isRefused(i, k, ni, nk)) continue;
      // Never down where it could not come back up (mule path design, 3: never trapped).
      if (kind === DOWN && !this.escapes(ni, nk, h, d, 0)) continue;
      this.relax(c, ni, nk, gc + G.mulePathClimbCost, kind);
    }
  }

  /**
   * The axis (as DI/DK, 0..3) window cell c stands square along without turning: the way the climb that reached it went,
   * or at the start the way the mule faces when that is along an axis; −1 when neither (mule path design, 3, stair runs).
   */
  private chained(c: number): number {
    if (c < 0 || this.seen[c] !== this.stamp) return -1;
    const p = this.parent[c];
    if (p < 0) return this.face;
    const di = Math.sign(this.wi(c) - this.wi(p)), dk = Math.sign(this.wk(c) - this.wk(p)), step = di + dk * N;
    let d = 0;
    while (d < 4 && (DI[d] !== di || DK[d] !== dk)) d++;
    if (d === 4) return -1;
    if (this.via[c] !== WALK) return d;
    // Backed or driven straight along its axis from a start with no room to turn (lock), it still faces that way.
    if (this.vs >= 0) {
      let q = c;
      while (q !== this.vs && this.via[q] === WALK && this.parent[q] >= 0
        && (DI[this.face] === 0 ? this.wi(q) === this.wi(this.parent[q]) : this.wk(q) === this.wk(this.parent[q]))) q = this.parent[q];
      if (q === this.vs) return this.face;
    }
    // Driven straight in along the axis for APPROACH cells (a narrow way, where the cells' route and its pulled legs
    // run along the axis), it comes to the climb square to it.
    let q = p;
    for (let n = 1; n < APPROACH; n++) {
      if (q < 0 || this.via[q] !== WALK || this.parent[q] < 0 || q - this.parent[q] !== step) return -1;
      q = this.parent[q];
    }
    return d;
  }

  /**
   * Moves off the start c at (i, k), height h, where the footprint cannot stand by the cells' rule (it drove up to a rim,
   * its centre in the band beside it that the rule leaves out, and maybe every neighbour too): straight to any drivable
   * cell up to LEAVE cells off along each axis, over ground level with it all the way (no hole crossed), as the steering
   * drives it off. Else a mule parked at a rim had no route at all, and waited there for good. With no room to turn
   * (`lock`) only along its axis; none that way, any way (it curves off as it drives, or the steering backs and turns):
   * stopped beside the lander's legs, square along them, it found no way off along them and said "Can't reach you" for
   * good, spinning (seen in the browser on a slow page, 2026-12-26). Gives how many cells it may leave to.
   */
  private leave(c: number, i: number, k: number, h: number, lock = -1): number {
    if (!Number.isFinite(h)) return 0;
    let left = 0;
    for (let a = -LEAVE; a <= LEAVE; a++)
      for (let b = -LEAVE; b <= LEAVE; b++) {
        if (lock >= 0 && (DI[lock] === 0 ? a !== 0 : b !== 0)) continue;
        const ni = i + a, nk = k + b;
        if (Math.max(Math.abs(a), Math.abs(b)) < 2 || !this.inDisc(ni, nk) || !this.drivable(ni, nk)) continue;
        let flat = true;
        const n = Math.ceil(Math.hypot(a, b) * PULL_SAMPLES);
        for (let j = 1; j <= n && flat; j++)
          flat = Math.abs(this.height(i + Math.round((a * j) / n), k + Math.round((b * j) / n)) - h) <= G.muleStep + EPS;
        if (!flat) continue;
        const edge = this.besideEdge(ni, nk) ? G.mulePathEdge : 0;
        this.relax(c, ni, nk, this.g[c] + CELL * Math.hypot(a, b) + G.mulePathUphill * Math.max(0, this.height(ni, nk) - h) + edge, WALK);
        left++;
      }
    return left > 0 || lock < 0 ? left : this.leave(c, i, k, h);
  }

  /**
   * A climb from cell (i, k) along axis (di, dk) (a block's faces lie along the axes): UP or DOWN when the ground rises
   * (falls) by more than muleStep and at most muleClimbMax at a face (the rise over muleStep lies between two cells side
   * by side: a smooth slope rising as much over the climb's length is driven, never climbed); else WALK (none). Where it
   * ends is left in climbEnd. From driving (a drivable start) the edge is EDGE_AT cells ahead, the cells before it level
   * with the start for the footprint to turn on the spot square to it. Chained on from a climb the same way (`chain`) it
   * stands square already: the edge may be CHAIN_FROM cells ahead, the cells before it level with the start. The landing
   * (mule path design, 3, stair runs) is room for the footprint only: the cells from the edge to one past the end level
   * with the end, the footprint's front and back rows (two cells off the end) no higher than a step over it (they may hang
   * over a lower step); each cell from the start to past the end has its neighbours across the way level with it (the
   * edge is square across the footprint). It lands FRONT cells past the edge cell, else one fewer (a step about as
   * long as the mule, climbed up: its front would meet the next step).
   */
  private climb(i: number, k: number, di: number, dk: number, chain: boolean): number {
    const a = this.height(i, k);
    if (!Number.isFinite(a)) return WALK;
    let j = EDGE_AT;
    if (chain) {
      for (j = CHAIN_FROM; j < EDGE_AT; j++) if (!(Math.abs(this.height(i + di * j, k + dk * j) - a) <= G.muleStep + EPS)) break;
    }
    // A block face, not a smooth slope: the rise over muleStep lies between the two cells either side of the edge.
    const step = this.height(i + di * j, k + dk * j) - this.height(i + di * (j - 1), k + dk * (j - 1));
    if (!(Math.abs(step) > G.muleStep + EPS)) return WALK;
    // Turning on the spot to line up sweeps a disc (turnRoom; mule path design, 3, stair runs): read after the rise,
    // which most cells fail, and once a cell for its four ways.
    if (!chain && !this.turnRoom(i, k)) return WALK;
    for (let m = 1; m < j; m++) if (!this.square(i + di * m, k + dk * m, di, dk, a)) return WALK;
    for (let e = j + FRONT; e >= j + FRONT - 1; e--) {
      const b = this.height(i + di * e, k + dk * e), rise = b - a;
      if (!(Math.abs(rise) > G.muleStep + EPS && Math.abs(rise) <= G.muleClimbMax + EPS) || Math.sign(step) !== Math.sign(rise)) continue;
      let fits = true;
      for (let m = j; m <= e + 1 && fits; m++) fits = this.square(i + di * m, k + dk * m, di, dk, b);
      // The footprint's middle rows stand on ground across its whole width: its sides reach into the cells two across.
      for (let m = e - 1; m <= e + 1 && fits; m++)
        fits = Math.abs(this.height(i + di * m + 2 * dk, k + dk * m + 2 * di) - b) <= G.muleStep + EPS
          && Math.abs(this.height(i + di * m - 2 * dk, k + dk * m - 2 * di) - b) <= G.muleStep + EPS;
      // The rows two cells off the end may hang over lower ground, never stand on higher: across their middle and
      // the corners two across.
      for (let side = -2; side <= 2 && fits; side += 2) {
        if (e - 2 < j) fits = this.height(i + di * (e - 2) + dk * side, k + dk * (e - 2) + di * side) <= b + G.muleStep + EPS;
        if (fits) fits = this.height(i + di * (e + 2) + dk * side, k + dk * (e + 2) + di * side) <= b + G.muleStep + EPS;
      }
      // It lands where it can stand and turn as the cells' rule has it (on a 2 m step its middle cells are), so it is
      // never left where no climb or way leads on (a rough mined floor, its holes all round).
      if (!fits || !this.drivable(i + di * e, k + dk * e)) continue;
      this.climbEnd = e;
      return rise > 0 ? UP : DOWN;
    }
    return WALK;
  }

  /**
   * Whether, landed by a climb down along axis `d` at cell (i, k), it could come back up to ground at `top` (mule path
   * design, 3: never trapped). Driving from there over drivable cells it reaches ground within a step of `top`, or a cell
   * with a climb up (a fresh one needs room to turn and a run-up; straight on along `d` from the landing, chained), or a
   * climb down to ground that escapes so (past ESCAPE_DEPTH climbs down, taken to); or there is more drivable ground than ESCAPE_CELLS
   * (open ground). A stair of 2 m steps with no room at its foot does not: down its first step it could neither turn nor
   * climb back facing down, and waited there for good after you came back up (seen in the browser, 2026-12-26).
   * Rare (a climb down), so it may read past what ready() read.
   */
  private escapes(i: number, k: number, top: number, d: number, depth: number): boolean {
    const first = this.local(i, k);
    if (first < 0 || !this.drivable(i, k)) return false;
    if (this.xseen[first] === this.stamp && this.xtop[first] === top && this.xd[first] === d) return this.xres[first] === 1;
    const out = this.flood(first, i, k, top, d, depth);
    this.xseen[first] = this.stamp;
    this.xtop[first] = top;
    this.xd[first] = d;
    this.xres[first] = out ? 1 : 2;
    return out;
  }

  /** escapes()' flood from window cell `first` at (i, k). */
  private flood(first: number, i: number, k: number, top: number, d: number, depth: number): boolean {
    const stamp = ++this.estamp, q = this.equeue, base = depth * ESCAPE_CELLS, keep = this.climbEnd;
    let n = 0, head = 0;
    this.eseen[first] = stamp;
    q[base + n++] = first;
    let out = false;
    while (head < n && !out) {
      const c = q[base + head++], ci = this.i0 + (c % N), ck = this.k0 + ((c / N) | 0), h = this.height(ci, ck);
      if (h >= top - G.muleStep - EPS) out = true;
      for (let a = 0; a < 4 && !out; a++) {
        // Straight on from the landing it stands square along d: a chained climb; anywhere else, a fresh one.
        const kind = this.climb(ci, ck, DI[a], DK[a], a === d && (ci - i) * DK[d] === (ck - k) * DI[d]);
        if (kind === UP) out = true;
        else if (kind === DOWN) {
          // Deeper than it looks: taken to lead out, never read as a trap.
          const e = this.climbEnd;
          out = depth + 1 >= ESCAPE_DEPTH || this.escapes(ci + DI[a] * e, ck + DK[a] * e, top, a, depth + 1);
        }
      }
      for (let a = 0; a < 4 && !out; a++) {
        const ni = ci + DI[a], nk = ck + DK[a], o = this.local(ni, nk);
        if (o < 0 || this.eseen[o] === stamp || !this.drivable(ni, nk)) continue;
        if (n === ESCAPE_CELLS) out = true;
        else {
          this.eseen[o] = stamp;
          q[base + n++] = o;
        }
      }
    }
    this.climbEnd = keep;
    return out;
  }

  /** Whether cell (i, k) is within muleStep of `h`, and its neighbours across axis (di, dk) within muleStep of it. */
  private square(i: number, k: number, di: number, dk: number, h: number): boolean {
    const c = this.height(i, k);
    return Math.abs(c - h) <= G.muleStep + EPS
      && Math.abs(this.height(i + dk, k + di) - c) <= G.muleStep + EPS && Math.abs(this.height(i - dk, k - di) - c) <= G.muleStep + EPS;
  }

  /** A climb from (ax, az) to (bx, bz) was refused on the spot: left out of plans until the ground changes near it. */
  refuse(ax: number, az: number, bx: number, bz: number): void {
    // Full: the oldest makes room.
    if (this.refusedN === G.mulePathRefused) this.refused.copyWithin(0, 4, 4 * this.refusedN--);
    const o = 4 * this.refusedN++;
    this.refused[o] = Math.floor(ax / CELL);
    this.refused[o + 1] = Math.floor(az / CELL);
    this.refused[o + 2] = Math.floor(bx / CELL);
    this.refused[o + 3] = Math.floor(bz / CELL);
  }

  /**
   * Its tracks were blocked on its route at (x, z), ground this planner called drivable: the cells within mulePathAvoid /
   * 2 of it are left out of plans until the ground changes there, so the next plan goes another way.
   */
  avoid(x: number, z: number): void {
    // Full: the oldest makes room.
    if (this.avoidedN === G.mulePathRefused) this.avoided.copyWithin(0, 2, 2 * this.avoidedN--);
    const o = 2 * this.avoidedN++;
    this.avoided[o] = x;
    this.avoided[o + 1] = z;
  }

  /** Whether cell (i, k) lies in ground its tracks were blocked on (avoid). */
  private avoids(i: number, k: number): boolean {
    for (let j = 0; j < this.avoidedN; j++) {
      const dx = centre(i) - this.avoided[2 * j], dz = centre(k) - this.avoided[2 * j + 1];
      if (dx * dx + dz * dz <= AVOID * AVOID) return true;
    }
    return false;
  }

  private isRefused(ai: number, ak: number, bi: number, bk: number): boolean {
    for (let j = 0; j < this.refusedN; j++) {
      const o = 4 * j;
      if (this.refused[o] === ai && this.refused[o + 1] === ak && this.refused[o + 2] === bi && this.refused[o + 3] === bk) return true;
    }
    return false;
  }

  /** A move from cell `from` to (i, k) at total cost g, reached by `kind`: kept when cheaper than what it had. */
  private relax(from: number, i: number, k: number, g: number, kind: number): void {
    const n = this.local(i, k);
    // A start with no room to turn is come back to only by a climb, facing the way it climbs (lock).
    if (this.vs >= 0 && kind === WALK && i === this.si && k === this.sk) return;
    if (this.seen[n] !== this.stamp) {
      this.seen[n] = this.stamp;
      this.state[n] = 0;
      this.g[n] = Infinity;
    }
    if (this.state[n] === CLOSED || g >= this.g[n]) return;
    this.g[n] = g;
    this.parent[n] = from;
    this.via[n] = kind;
    this.f[n] = g + this.toGo(i, k);
    if (this.state[n] === OPEN) this.up(this.at[n]);
    else {
      this.state[n] = OPEN;
      this.push(n);
    }
  }

  /** Whether cell a leaves the open set before b: lower f, then farther along (higher g), then the lower index. */
  private before(a: number, b: number): boolean {
    if (this.f[a] !== this.f[b]) return this.f[a] < this.f[b];
    if (this.g[a] !== this.g[b]) return this.g[a] > this.g[b];
    return a < b;
  }

  private push(c: number): void {
    this.heap[this.size] = c;
    this.at[c] = this.size;
    this.up(this.size++);
  }

  private pop(): number {
    const top = this.heap[0], last = this.heap[--this.size];
    if (this.size > 0) {
      this.heap[0] = last;
      this.at[last] = 0;
      this.down(0);
    }
    return top;
  }

  private up(j: number): void {
    const h = this.heap, c = h[j];
    while (j > 0) {
      const p = (j - 1) >> 1;
      if (!this.before(c, h[p])) break;
      h[j] = h[p];
      this.at[h[j]] = j;
      j = p;
    }
    h[j] = c;
    this.at[c] = j;
  }

  private down(j: number): void {
    const h = this.heap, c = h[j];
    for (;;) {
      let m = 2 * j + 1;
      if (m >= this.size) break;
      if (m + 1 < this.size && this.before(h[m + 1], h[m])) m++;
      if (!this.before(h[m], c)) break;
      h[j] = h[m];
      this.at[h[j]] = j;
      j = m;
    }
    h[j] = c;
    this.at[c] = j;
  }

  /**
   * Whether the straight line from trail cell a to trail cell b (b nearer the end, a walk with no climb between) may
   * stand for the cells' route between them: every cell the strip PULL_W either side of it touches is one this plan
   * judged drivable (the start cell excepted: it stands where it stands), so its centre keeps as far off a rim or wall
   * as the cells' own straight legs, and the tracks' footprint has the room the cells' route gave it; where that route
   * kept off cells beside an edge from a to b (mulePathEdge), so does the line's middle. A drivable cell lies within a
   * step, or the slope limit, of each neighbour and its slope is within muleSlope (level), so the line rises and falls
   * only as the cells' route may. It reads no heights: a cell the plan never judged is not clear.
   */
  private pullable(a: number, b: number): boolean {
    const t = this.trail, start = t[this.trailN - 1];
    let edge = false;
    for (let j = b; j < a && !edge; j++) edge = this.beside(t[j]);
    const ax = this.wi(t[a]) - this.i0 + 0.5, az = this.wk(t[a]) - this.k0 + 0.5, bx = this.wi(t[b]) - this.i0 + 0.5, bz = this.wk(t[b]) - this.k0 + 0.5;
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), steps = Math.ceil(len * PULL_SAMPLES);
    const ox = (-dz / len) * PULL_W, oz = (dx / len) * PULL_W;
    // The last cell looked at along each of the three lines (either side and the middle), so each is looked at once.
    let l0 = -1, l1 = -1, l2 = -1;
    for (let s = 0; s <= steps; s++) {
      const x = ax + (dx * s) / steps, z = az + (dz * s) / steps;
      for (let o = -1; o <= 1; o++) {
        const ci = Math.floor(x + o * ox), ck = Math.floor(z + o * oz);
        if (ci < 0 || ck < 0 || ci >= N || ck >= N) return false;
        const c = ci + ck * N;
        if (c === (o < 0 ? l0 : o > 0 ? l2 : l1)) continue;
        if (o < 0) l0 = c;
        else if (o > 0) l2 = c;
        else l1 = c;
        if (c === start || (this.vs >= 0 && c === this.local(this.si, this.sk))) continue;
        if (this.pulled >= PULL_LOOKS) return false;
        this.pulled++;
        if (this.dseen[c] !== this.stamp || this.drive[c] !== 1 || (o === 0 && !edge && this.beside(c))) return false;
      }
    }
    return true;
  }

  /** Whether window cell c lies beside a cell this plan judged undrivable, or did not judge (besideEdge, reading nothing). */
  private beside(c: number): boolean {
    const ci = c % N, ck = (c / N) | 0;
    for (let d = 0; d < 8; d++) {
      const ni = ci + DI[d], nk = ck + DK[d];
      if (ni < 0 || nk < 0 || ni >= N || nk >= N) return true;
      const n = ni + nk * N;
      if (this.dseen[n] !== this.stamp || this.drive[n] !== 1) return true;
    }
    return false;
  }

  /**
   * Writes the route to the goal, else to the reachable cell nearest the target, else none, into `out`. Its walking
   * legs are string-pulled (mule path design, 2): of the cells where the cells' route changes direction, one is left
   * out while the straight line from the last waypoint kept to the next stays on ground the plan already judged
   * drivable (pullable). A climb's start and end are always kept, and a line never runs past either, so a climb is
   * driven to and left as planned. The cells' route on 0.5 m cells with 8 neighbours bends between 0° and 45° every
   * cell or two off the axes and diagonals; the tracks stop and turn on the spot at a bend of 45° or more, so a route
   * left like that is driven a metre at a time.
   */
  private finish(): void {
    const start = this.vs >= 0 ? this.vs : this.local(this.si, this.sk);
    const end = this.goal >= 0 ? this.goal : this.best >= 0 ? this.best : start;
    let n = 0;
    for (let c = end; c >= 0; c = this.parent[c]) this.trail[n++] = c;
    this.trailN = n;
    this.pulled = 0;
    const r = this.out;
    r.length = 0;
    // trail[n − 1] is the start; the last waypoint kept is trail[a].
    let a = n - 1;
    for (let j = n - 2; j >= 0; j--) {
      const c = this.trail[j], prev = this.trail[j + 1], next = j > 0 ? this.trail[j - 1] : -1;
      if (this.via[c] === WALK && next >= 0 && this.via[next] === WALK) {
        // Straight on through c: nothing to pull. A bend: pulled past while the line from the last kept waypoint to the
        // next bend (or the cell before a climb, or the end) is clear.
        if (c - prev === next - c) continue;
        let b = j - 1;
        while (b > 0 && this.via[this.trail[b - 1]] === WALK && this.trail[b] - this.trail[b + 1] === this.trail[b - 1] - this.trail[b]) b--;
        if (this.pullable(a, b)) continue;
      }
      const i = this.wi(c), k = this.wk(c);
      r.x[r.length] = centre(i);
      r.y[r.length] = this.height(i, k);
      r.z[r.length] = centre(k);
      r.kind[r.length++] = this.via[c];
      a = j;
    }
    r.sx = centre(this.si);
    r.sz = centre(this.sk);
    r.tx = this.tx;
    r.tz = this.tz;
    r.reached = this.goal >= 0;
    r.locked = this.vs >= 0;
    r.whole = Math.hypot(this.tx - r.sx, this.tz - r.sz) <= G.mulePathRange - G.muleFollow;
    this.busy = false;
  }
}
