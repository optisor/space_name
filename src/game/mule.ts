import { MULE_KINDS, MULES, type MuleKind, type MuleSpec } from '../data/mules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { Cargo } from './cargo';
import { ARM_FOLD, restPose, climbPose, type ClimbPose } from './muleClimb';
import { ARRIVE, BACK_HOLD, PIVOT, Tracks, accel, cornerSpeed, stopReach, topSpeed, turn, turnRate } from './muleDrive';
import { PathPlanner, Route, UP, WALK, touchesClimb, type PathGround } from './mulePath';
import {
  BURIED, CLIMBING, IN_LIFT, JUMPING, MAX_MULE_JETS, MULE_JETS_FITTED, MuleJets, NO_JETS, TIPPED, coolingText, jetFlight, jetPath, jetSpots, jetTier, type JetPoint, type JetTier,
} from './muleJets';
import type { Solidity } from './player';

const G = T.gear;
const J = G.muleJets;
export type MuleMode = 'follow' | 'stay';

/** Half the footprint's length and width, m. */
const HALF_L = G.muleLength / 2;
const HALF_W = G.muleWidth / 2;
const W = T.weather;
/**
 * Ground samples as (along, across) offsets from the centre: five rows from the front back, each left, middle, right.
 * Besides the corners and centre they take the edges, so a block's corner pokes in at most half their spacing.
 */
const ROWS = 5;
/**
 * Samples are taken at the nearest point of a muleGrid grid (so they can be remembered), up to half a grid step off
 * along each axis. Those on the edge are pushed out by that much over √2, so the point taken is never inside the edge.
 */
const PAD = G.muleGrid / Math.SQRT2;
const PTS: readonly (readonly [number, number])[] = Array.from({ length: ROWS * 3 }, (_, i) => {
  const row = Math.floor(i / 3), col = i % 3 - 1;
  const a = HALF_L - row * ((2 * HALF_L) / (ROWS - 1)), b = col * HALF_W;
  return [a === 0 ? 0 : a + Math.sign(a) * (Math.abs(a) === HALF_L ? PAD : 0), b + col * PAD] as const;
});
const CENTRE = (ROWS - 1) / 2 * 3 + 1;
/** Each sample's distance from the centre, and the farthest, m. */
const DIST = PTS.map(([a, b]) => Math.hypot(a, b));
const REACH = Math.max(...DIST);
const BACK = (ROWS - 1) * 3;
/** The front and back rows' samples. */
const EDGE_ROWS = [0, 1, 2, BACK, BACK + 1, BACK + 2];
/** Headings along the planner's axes +x, −x, +z, −z (forward is (−sin h, −cos h)). */
const AXES = [-Math.PI / 2, Math.PI / 2, Math.PI, 0];
/**
 * How near an axis it faces, at rest, to count as square to a step along it (rad): lining up from there is a turn of at
 * most this, which the tracks check as they make it (a refused turn refuses the climb).
 */
const ON_AXIS = PIVOT;
const RAD = Math.PI / 180;
/** Steering offsets either side of the direct heading, then the back-off ones tried last. */
const TURNS = [...G.muleTurns, ...G.muleBackOff].map((d) => d * RAD);
const KEEP = G.muleKeep * RAD;
const MAX_SLOPE = Math.tan(G.muleSlope * RAD);
// Numeric method, not behaviour: slack on the step height (m), halvings of a scan cell, the unbury search
// increment (m), and the size of each remembered-column table (a power of two).
const EPS = 0.01;
/** How finely a surface is found within a scan cell, m: about the 4 mm the halvings below reach. */
const SCAN_PRECISION = 0.004;
const HALVINGS = Math.ceil(Math.log2(G.muleCell / SCAN_PRECISION));
const LIFT = 0.05;
const TABLE = 2048;
// Numeric method, not behaviour: the looks kept along a straight line (a power of two), the least spacing between two
// kept (m), and how near the line's heading and the line a move must be to count as on it (rad, m). Two kept looks lie
// at most SWEEP_GAP plus one step's move apart (about 5 cm, under one muleGrid step), so a move between them reads no
// sample column the looks did not: what lies between them is what they found, taken in proportion.
const SWEEP = 64;
const SWEEP_GAP = 0.02;
const ON_LINE = 1e-6;
/** What drive() did. */
const IDLE = 0;
const MOVED = 1;
const EDGE = 2;
/** At the end of a route that cannot reach the target: waiting there (mule path design, 2). */
const WAIT = 3;
// Numeric method, not behaviour: how far past muleFollow across it may come to rest and still be resting there (m).
const RIM_ACROSS = 0.25;
/** The cosine of the least turn of the route at a waypoint behind it for it to back to that waypoint: 60°. */
const BACK_TURN = 0.5;
// Numeric method, not behaviour: a waypoint this near behind is backed to whatever the route does past it (m).
const BACK_HOP = 1.5;
/** lineWay: how far off its leg it counts as off it, and how far along the leg past its nearest point it aims, m. */
const LINE_OFF = 0.1;
const LINE_AHEAD = 1.5;
/** m of travel the way back onto its leg is kept for once taken (lineWay). */
const LINE_HOLD = 1;
/** The widest side way (muleTurns); past it the back-off ways (muleBackOff), the first of them at sweep candidate BACK_OFF_I. */
const BACK_OFF = Math.max(...G.muleTurns) * (Math.PI / 180) + 1e-6;
const BACK_OFF_I = 2 + 2 * G.muleTurns.length;
/** The step its footprint is checked at round a turn on the spot (turnClear). */
const TURN_STEP = (15 * Math.PI) / 180;
/** m reversed out of a narrow place between looks whether it could turn round after all (cramped). */
const CRAMP_CHECK = 0.5;
/** The route of a mule with no planner yet: empty, with no buffers (shared, never written). */
const NO_ROUTE = new Route(0);
/** A climb's stages: turning square to the edge, looking at the ground past it, on its way. */
const ALIGN = 1;
const CHECK = 2;
const CLIMB = 3;
/** A block's side, m: a changed block's column is this wide. */
const BLOCK = 1;
/** Every candidate drive() may try: the direct heading, the kept steering heading, then each turn either side. */
const CANDIDATES = 2 + 2 * TURNS.length;
/** The footprint points a jump's path is checked clear at (mule jets design, 2): corners, edge middles and centre. */
const JET_PTS: readonly (readonly [number, number])[] = [HALF_L, 0, -HALF_L].flatMap((a) => [-HALF_W, 0, HALF_W].map((b) => [a, b] as const));
/** Heights over the path, m, checked at each of them: under the tracks, and the body's own (muleBody). */
const JET_BODY: readonly number[] = [0.2, ...G.muleBody];
/** Solidity calls one point of the path takes. */
const JET_CHECKS = JET_PTS.length * JET_BODY.length;
/** The steepest a landing's ground may slope, rise per m (mule jets design, 2). */
const LAND_GRADE = Math.tan(G.muleJets.landSlope * RAD);
/** Σa² and Σb² over the ground samples (they are symmetric about the centre), for the plane through them. */
const PTS_A2 = PTS.reduce((t, p) => t + p[0] * p[0], 0);
const PTS_B2 = PTS.reduce((t, p) => t + p[1] * p[1], 0);
/** The flood of what it can drive to (skipSpot): the widest lattice, cells across, and a cell's flags. */
const FLOOD_SIDE = 2 * Math.floor(Math.max(...G.muleJets.tiers.map((t) => t.across)) / G.muleJets.grid) + 1;
const READ = 1;
const BLOCKED = 2;
const REACHED = 4;
/** Numeric method, not behaviour: cells the flood spreads to between looks at the clock. */
const FLOOD_CHUNK = 16;

/** The distance from (x, z) to the segment from (ax, az) to (bx, bz). */
function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const u = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
  return Math.hypot(x - ax - dx * u, z - az - dz * u);
}

/**
 * Solidity calls made in the current step, the most allowed (muleCallBudget), and whether a call met unknown ground.
 * Module state: steps do not overlap. Work checks it can afford a whole column scan before starting one, so a step
 * never goes over.
 */
let spent = 0;
let cap = Infinity;
let unknown = false;

const solid = (s: Solidity, x: number, y: number, z: number): boolean => {
  spent++;
  const v = s(x, y, z);
  if (Number.isNaN(v)) unknown = true;
  return !(v <= 0);
};

/**
 * The surface height of the column at (x, z), searched from cell `top` down to cell `bottom` (cells muleCell tall): +∞
 * when the top cell is already rock (too high to climb), −∞ when there is no ground in reach. The result depends only on
 * the ground and the cells, not on the mule's exact height, so a resting mule does not jitter.
 */
function surface(s: Solidity, x: number, z: number, top: number, bottom: number): number {
  if (solid(s, x, top * G.muleCell, z)) return Infinity;
  return scanDown(s, x, z, top - 1, bottom);
}

/** The first rock going down from cell `from` to cell `bottom`, found within its cell by halving, or −∞; sets `found`. */
function scanDown(s: Solidity, x: number, z: number, from: number, bottom: number): number {
  const cell = G.muleCell;
  for (let n = from; n >= bottom; n--) {
    if (!solid(s, x, n * cell, z)) continue;
    found = n;
    let lo = n * cell, hi = (n + 1) * cell;
    for (let k = 0; k < HALVINGS; k++) {
      const mid = (lo + hi) / 2;
      if (solid(s, x, mid, z)) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  return -Infinity;
}

/** The cell surface() last found rock in. */
let found = 0;

/** The scan's top cell for a mule at height y: the first cell above muleStep over it. */
const topCell = (y: number): number => Math.floor((y + G.muleStep) / G.muleCell) + 1;
const bottomCell = (floor: number): number => Math.floor(floor / G.muleCell);
/** The most calls one surface() scan from y down to `floor` can make. */
const scanCost = (y: number, floor: number): number => topCell(y) - bottomCell(floor) + 1 + HALVINGS;

/** A ground sample with no ground in reach counts as level with `c`. */
const level = (h: number, c: number): number => (h === -Infinity ? c : h);

/**
 * The tracked carrier (gear design, 5): a 2 m × 1.4 m footprint that rests on the ground and follows a target point,
 * steering round what it cannot climb. It moves as a tracked vehicle (mule tracks design): the steering chooses a way,
 * and its tracks turn toward it at their rate and move it along the heading they face, easing its speed and slowing in
 * time for where it must stop. A point it must stop on exactly a short way behind it (a climb's start) it reverses to
 * rather than turning round; you behind it, it turns on the spot to face. x, y, z is the footprint's centre on the
 * ground; forward is (−sin heading, −cos heading), as the player's yaw. Solid is > 0; unknown (NaN) counts as solid.
 *
 * Following, it plans a route to the target (mule path design, 2) and drives it waypoint by waypoint with this
 * steering; with no way, it drives to the spot nearest the target it can reach and waits there.
 *
 * Each step makes at most muleCallBudget solidity calls. Work that does not fit (settling, the escape search, a steering
 * sweep, unburying) carries over to the next step, where it goes on from where it stopped; meanwhile the mule holds its
 * place and height.
 */
export class Mule {
  heading = 0;
  mode: MuleMode = 'follow';
  /** Solid things: what else blocks a move (the arms where they stand, you when you can't be nudged); null for nothing. */
  blockers: ((x: number, y: number, z: number, heading: number) => boolean) | null = null;
  readonly cargo: Cargo;
  /** What its kind can do (mules design). */
  private readonly spec: MuleSpec;
  /** Has not closed on the target for muleStuck seconds while following, or is buried with no room above. */
  stuck = false;
  /**
   * Waiting where it cannot reach the target: at the end of a route to the spot nearest it, or at the rim of a drop with
   * the target below. Not stuck.
   */
  waiting = false;
  /** Its tracks (mule tracks design, 2): its speed, how it turns, and how far each track has run, for drawing. */
  readonly tracks = new Tracks();
  private vy = 0;
  private onGround = false;
  /** Inside rock with no free footprint within muleUnstickMax above. */
  private buried = false;
  /** The ground may differ from what it last rested on, or a settle did not fit in a step: settle next step. */
  private dirty = true;
  /** This step ran out of solidity calls: the work under way stops and carries over. */
  private out = false;
  /** Ground heights at the samples of the last footprint tested. */
  private readonly h = new Float64Array(PTS.length);
  /** The last rest() found the footprint's centre in rock or unknown ground (too high to climb). */
  private centreInRock = false;
  /** The last rest() stopped at a centre lower than asked for. */
  private centreLow = false;
  /** A passable() since this was cleared failed for ground more than muleStep below. */
  private dropSeen = false;
  /** A passable() since the last progress (or the last avoidAhead) failed for ground steeper than muleSlope. */
  private steepSeen = false;
  /**
   * The ground's rise per metre forward along the footprint and to its right, where it stands (from its last settle or
   * move), for slowing uphill; and the same from the last passable() check, with its rest height and centre ground.
   */
  private gA = 0;
  private gR = 0;
  private checkA = 0;
  private checkR = 0;
  private checkRest = 0;
  private checkCentre = 0;
  /** The ground under the centre where it last settled (y is the footprint's highest point); NaN before it has. */
  private base = NaN;
  /** Seconds without progress, and net closing on what it drives at since then, m (below 0 after moving away). */
  private stall = 0;
  private gain = 0;
  /** Which side steering tries first (+1 turns the heading up), and when it next swaps. */
  private side = 1;
  private leg: number = G.muleFlip;
  private nextFlip: number = G.muleFlip;
  /** The heading it is steering round something on, NaN when it drives straight at the target. */
  private steer = NaN;
  /** Seconds before steering is tried again after every heading was blocked. */
  private retry = 0;
  /** The next candidate heading of a steering sweep cut short by the budget (0 when none is under way). */
  private sweep = 0;
  /** The next lift (in LIFT steps) of an unburying search cut short by the budget. */
  private lift = 1;
  /** Driving off undermined ground to (escapeX, escapeZ), holding its height until there; seconds left to get there. */
  private escaping = false;
  private escapeX = 0;
  private escapeZ = 0;
  private escapeLeft = 0;
  /**
   * Looking for a spot to escape to, muleEscapeBudget spots a step, from where the search began (it holds still and
   * holds its height meanwhile): the ring (counted from 1) and the spot on it to try next, and spots tried so far.
   */
  private searching = false;
  private searchRing = 1;
  private searchSpot = 0;
  private searched = 0;
  /** How far it has driven escaping, m. */
  private escapeDriven = 0;
  /** The ground changed during a search or escape: look at the centre again, and search afresh if still undermined. */
  private rethink = false;
  /** Time from steps cut short by a budget before anything moved, s, made up on the next whole step (muleCatchUp). */
  private owed = 0;
  /** This step moved it or let it fall, so its time is spent even if the step is cut short later. */
  private used = false;
  /** The escape failed: the next settle lets it fall. */
  private giveUp = false;
  /**
   * The route it drives and the planner working out the next (mule path design, 2). Both are made on its first follow
   * step (a mule only decoded and encoded for a save makes neither), once; until then the route is an empty one.
   */
  private planner: PathPlanner | null = null;
  private route: Route = NO_ROUTE;
  /** The next waypoint of the route. */
  private wp = 0;
  /** It has a route (false: it holds still until a plan is done). */
  private planned = false;
  /** A new plan is wanted: the ground changed near the route, it is blocked, the target moved, or it is time. */
  private replan = true;
  /** Seconds since the route was planned, and blocked on it. */
  private sincePlan = 0;
  private blocked = 0;
  /** A plan was taken since it last made progress (a stall is "stuck" only after planning again). */
  private replanned = false;
  /** Plans started (browser checks). */
  plans = 0;
  /** Where the plan last started from (planStart). */
  private startX = 0;
  private startZ = 0;
  /**
   * Whether the plan may go on this step: mulePathMs of the clock from when it began this step, its own time beside the
   * driving's muleMsBudget (bound once, no allocation per step).
   */
  private readonly planMore = (): boolean => Mule.clock() - this.planFrom < G.mulePathMs;
  /** When the plan began this step, on the clock, ms. */
  private planFrom = 0;
  /** The climb under way (mule path design, 3): 0 none, else ALIGN, CHECK or CLIMB. */
  private climbStage = 0;
  /**
   * Its fixed path: from where it began to the leg's end (lining up and looking, the leg's start and end), the rise
   * found, how long it takes and has taken.
   */
  private fromX = 0;
  private fromY = 0;
  private fromZ = 0;
  private toX = 0;
  private toZ = 0;
  private climbRise = 0;
  private climbFor = 0;
  private climbTime = 0;
  /**
   * For drawing: the climb's pose; after a climb stopped, its pitch and arms easing back to rest (see settling); else
   * level with the arms folded.
   */
  readonly pose: ClimbPose = restPose({ along: 0, lift: 0, pitch: 0, arm: 0 });
  /** Seconds left of a stopped climb's pose easing back to rest (muleClimbEase). */
  private easeLeft = 0;

  get climbing(): boolean {
    return this.climbStage === CLIMB;
  }

  /**
   * The share of a stopped climb's easing still to go, 1 down to 0 (0 when none): the pose's pitch is that share of the
   * pitch it stopped at, and the drawing tilts it to the ground by the rest.
   */
  get settling(): number {
    return this.easeLeft / G.muleClimbEase;
  }

  /** The clock the time budget is measured on, ms. Tests put a fake one here. */
  static clock: () => number = () => performance.now();

  /**
   * Remembered ground columns, until the ground changes (a new generation). Each sample of the footprint has its own grid
   * (muleGrid, offset by a fifteenth of it per sample) so that, moving, the samples reach new columns at different
   * steps rather than all at once. A column is keyed by its grid position and sample; it keeps the cells known clear
   * from `top` down, and below them the rock found (its cell and surface height, ±∞ as surface() gives) or, for −∞, the
   * lowest cell looked at. A later scan with another window reuses that, looking only at cells it does not cover. Body
   * samples are kept the same way in a second table, keyed also by height. Anything that met unknown ground is not kept.
   */
  private readonly cx = new Int32Array(TABLE);
  private readonly cz = new Int32Array(TABLE);
  private readonly cs = new Int32Array(TABLE);
  private readonly cg = new Int32Array(TABLE);
  private readonly ctop = new Int32Array(TABLE);
  private readonly ccell = new Int32Array(TABLE);
  private readonly cv = new Float64Array(TABLE);
  private readonly bx = new Int32Array(TABLE);
  private readonly bz = new Int32Array(TABLE);
  private readonly bs = new Int32Array(TABLE);
  private readonly bh = new Int32Array(TABLE);
  private readonly bg = new Int32Array(TABLE);
  private readonly bv = new Uint8Array(TABLE);
  private gen = 1;
  /** The solidity function last stepped with: another one is other ground. */
  private lastSolid: Solidity | null = null;
  /** When this step started on the clock, ms. */
  private started = 0;
  /**
   * The clock this step's plan took, ms. The plan makes no solidity calls and has its own time (mulePathMs), so this is
   * left out of the driving's: a planning step may take up to muleMsBudget + mulePathMs in all.
   */
  private planTook = 0;
  /** drive() was called this step (it moved, or slowed meanwhile): else following slows it to a stop (coast). */
  private drove = false;
  /** This step's own time, s (without time carried over from cut steps). */
  private frame = 0;
  /** The way it is turning on the spot toward (while tracks.spinning). */
  private spinWay = NaN;
  /** m of travel left keeping the side way the steering picked at a refusal (muleSteerHold) before the direct way. */
  private steerHold = 0;
  /** The first way of this sweep whose turn was refused where it stands; NaN when none. */
  private turnBlocked = NaN;
  /**
   * A waypoint behind it whose turn on the spot was refused where it stood (mule path design, 3, narrow places: wedged
   * between machines and a pit you dug): it reverses to it, turning as it goes, rather than turn round. NaN when none.
   */
  private crampX = NaN;
  private crampZ = NaN;
  /**
   * Reversing out of a place it cannot turn round in (crampX): kept over new routes and as you move, while what it
   * heads for stays behind it, so the reverse never stops and starts again with each plan or each step you take.
   */
  private crampOn = false;
  /** Where it last looked whether it could turn round after all, reversing out (cramped). */
  private crampAtX = NaN;
  private crampAtZ = NaN;
  /** turnClear's last answer: the world's gen, where it stood (x, z, heading), toward, and 1 clear or 0. */
  private readonly clearMemo = new Float64Array([NaN, NaN, NaN, NaN, NaN, 0]);
  /**
   * A waypoint it was reversing to when every way back was blocked: turned to (or backed up from) as one ahead, never
   * reversed to again on this route. NaN when none.
   */
  private backNoX = NaN;
  private backNoZ = NaN;
  /** Where the leg it drives along toward its waypoint begins (the waypoint before, or the route's start); NaN when none. */
  private legX = NaN;
  private legZ = NaN;
  /** m left to back straight up to make room for the turn toward backWay (a three-point turn), 0 when not backing. */
  private backLeft = 0;
  private backWay = NaN;
  /** Back-ups started since it last made progress (muleBackUps at most), and how far they took it back, m. */
  private backUps = 0;
  /** The back-up under way pulls ahead instead (no room behind). */
  private backFwd = false;
  private backed = 0;
  /** The sweep under way tries the kept side way before the direct one (muleSteerHold). */
  private hold = false;
  /**
   * The looks that passed while it drove straight along one line (heading sweepH from (sweepX, sweepZ), in this ground
   * generation): each at sweepS m along it, with what it found (rest height, ground under the centre, slope along and
   * across), oldest first in a ring of SWEEP from sweepFrom, sweepN of them. A move along that line between two of them
   * lies in ground the looks have swept, so it is not checked again (mule tracks design, 2).
   */
  private readonly sweepS = new Float64Array(SWEEP);
  private readonly sweepR = new Float64Array(SWEEP);
  private readonly sweepC = new Float64Array(SWEEP);
  private readonly sweepA = new Float64Array(SWEEP);
  private readonly sweepRR = new Float64Array(SWEEP);
  private sweepFrom = 0;
  private sweepN = 0;
  private sweepH = NaN;
  private sweepX = 0;
  private sweepZ = 0;
  private sweepGen = 0;

  constructor(public x: number, public y: number, public z: number, readonly kind: MuleKind = 'machine') {
    this.spec = MULES[kind];
    this.cargo = new Cargo(this.spec.kg);
  }

  /** The id of the big lift it is parked in (edit and big lift, 4), or null. */
  parkedOn: number | null = null;
  /** It rode a cage: the first step after, its planner forgets the heights it read there and plans again. */
  private rode = false;
  /** Its jets (mule jets design): the tier, the cooldown, a look for a landing spot and a jump under way. */
  readonly jets = new MuleJets();
  /** Why no jump may start now, set by the session each frame (you stand on it); null when nothing stops one. */
  jetVeto: string | null = null;
  /** Where a jump may not land (mule jets design, 2), set by the session; null when nowhere is ruled out. */
  noLand: ((x: number, z: number) => boolean) | null = null;
  /** Seconds it has waited, following, where it cannot reach the target (mule jets design, 1). */
  private waitFor = 0;
  /** Where the jump under way has it this step. */
  private readonly jetAt: JetPoint = { x: 0, y: 0, z: 0, heading: 0 };
  /** The look under way was started by itself because it is stuck: every spot may be tried (mule jets design, 1). */
  lookStuck = false;
  /**
   * The flood of the lattice the look's spots lie on (skipSpot): its half width in cells and its centre; per cell the
   * route map's height and its flags (READ, BLOCKED, REACHED); the queue of reached cells and how far it has got; done
   * once it has spread everywhere it can. Made once, reused by every look.
   */
  private floodN = 0;
  private floodX = 0;
  private floodZ = 0;
  private floodBusy = false;
  private floodDone = false;
  private readonly floodH = new Float64Array(FLOOD_SIDE * FLOOD_SIDE);
  private readonly floodF = new Uint8Array(FLOOD_SIDE * FLOOD_SIDE);
  private readonly floodQ = new Int32Array(FLOOD_SIDE * FLOOD_SIDE);
  private floodHead = 0;
  private floodTail = 0;
  /** The look's lattice cell of (x, z), or −1 off it. */
  private floodCell(x: number, z: number): number {
    const n = this.floodN, side = 2 * n + 1;
    const i = Math.round((x - this.floodX) / J.grid) + n, k = Math.round((z - this.floodZ) / J.grid) + n;
    return i >= 0 && i < side && k >= 0 && k < side ? i * side + k : -1;
  }
  /** The route map jetSpots reads, while it runs: the heights the flood read, else the map's own. */
  private floodMap: PathGround | null = null;
  private readonly floodGround: PathGround = {
    height: (x, z) => {
      const c = this.floodCell(x, z);
      return c >= 0 && (this.floodF[c] & READ) !== 0 ? this.floodH[c] : this.floodMap!.height(x, z);
    },
  };
  /** The next lattice cell the look reads the map at once the flood is done (every cell is read, for skipSpot). */
  private floodFill = 0;
  /**
   * The spots jetSpots leaves out, before its cap (mule jets design, 2), from the lattice's map heights alone: those it
   * can drive to (unless stuck), those the session rules out, and those where the map, from the cell and its four
   * neighbours (1 m round), slopes more than landSlope or bends more than `flat`, each with `slack` to spare, or has no
   * height (a wall, a drop, a cliff). Bound once.
   */
  private readonly skipSpot = (x: number, z: number): boolean => {
    const c = this.floodCell(x, z), F = this.floodF, H = this.floodH;
    if (c < 0 || (!this.lookStuck && (F[c] & REACHED) !== 0) || this.noLand?.(x, z)) return true;
    const side = 2 * this.floodN + 1, i = Math.floor(c / side), k = c - i * side, hc = H[c];
    if (!Number.isFinite(hc)) return true;
    const at = (ni: number, nk: number): number =>
      ni >= 0 && ni < side && nk >= 0 && nk < side && (F[ni * side + nk] & READ) !== 0 ? H[ni * side + nk] : NaN;
    let grade = 0;
    for (let axis = 0; axis < 2; axis++) {
      const p = axis === 0 ? at(i + 1, k) : at(i, k + 1), q = axis === 0 ? at(i - 1, k) : at(i, k - 1);
      if (p === Infinity || p === -Infinity || q === Infinity || q === -Infinity) return true;
      const hp = Number.isNaN(p) ? hc : p, hq = Number.isNaN(q) ? hc : q;
      if (!(Math.abs(hc - (hp + hq) / 2) <= J.flat + J.slack)) return true;
      const g = (hp - hq) / ((Number.isNaN(p) ? 0 : J.grid) + (Number.isNaN(q) ? 0 : J.grid) || 1);
      grade += g * g;
    }
    // Half `slack` a grid step to spare on the slope (about 40° in all), so the walls of a crater stay out.
    return !(Math.sqrt(grade) <= LAND_GRADE + J.slack / (2 * J.grid));
  };
  /** The time a step may take, ms: muleMsBudget, or lookMs while it looks for a landing spot. */
  private msCap: number = G.muleMsBudget;
  /** The route map's lowest and highest under the footprint last found flat on the map (mapFlat). */
  private mapLo = 0;
  private mapHi = 0;

  get following(): boolean {
    return this.mode === 'follow' && this.tipped === 0;
  }

  get parked(): boolean {
    return this.parkedOn !== null;
  }

  /**
   * Boards a big lift (edit and big lift, 4): parked at (x, y, z), its cage floor's middle, facing `heading`. Parked it
   * does nothing of its own (no settle, no route, never stuck or buried; its body may overlap the cage's sides) and is
   * carried with the cage until it is set down off it (unpark).
   */
  park(lift: number, x: number, y: number, z: number, heading: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.heading = heading;
    this.parkedOn = lift;
    this.gusted = false;
    this.climbStage = 0;
    this.endManoeuvre();
    this.searching = this.escaping = this.buried = this.giveUp = false;
    this.jets.stop();
    this.vy = 0;
    this.onGround = true;
    this.dirty = false;
    this.base = y;
    this.waiting = false;
    this.progress();
    this.tracks.halt();
    this.gen++;
  }

  /** The platform move: the cage it is parked in carries it `dy` up or down, its ground with it. */
  carry(dy: number): void {
    this.y += dy;
    if (Number.isFinite(this.base)) this.base += dy;
    this.fromY += dy;
    this.vy = 0;
    this.gen++;
    this.rode = true;
    this.progress();
    this.tracks.halt();
  }

  /** Steps off a big lift (edit and big lift, 4): set down at (x, y, z) on a stop's floor, facing `heading`, and goes on. */
  unpark(x: number, y: number, z: number, heading: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.heading = heading;
    this.parkedOn = null;
    this.base = y;
    this.vy = 0;
    this.onGround = true;
    this.progress();
    this.tracks.halt();
    this.rode = true;
    this.lookAgain();
  }

  /** The table slot for a key. */
  private static slot(ix: number, iz: number, sh: number, h: number): number {
    return (Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663) ^ Math.imul(sh + 1, 83492791) ^ Math.imul(h, 2654435761)) & (TABLE - 1);
  }

  /**
   * The surface of sample `sh`'s grid column nearest (x, z), scanned from cell `top` down to cell `bottom`: exactly what
   * surface() gives there. What is remembered of the column is reused: cells above those known clear are looked at
   * (one call each), and a column with no rock found so far is looked at further down only below where it was looked
   * at before. Anything else not covered (the top at or under rock found before, rock above the new top) is scanned
   * afresh.
   */
  private column(s: Solidity, sh: number, x: number, z: number, top: number, bottom: number): number {
    const g = G.muleGrid, off = (sh * g) / PTS.length, cell = G.muleCell;
    const ix = Math.round((x + off) / g), iz = Math.round((z + off) / g), px = ix * g - off, pz = iz * g - off;
    const i = Mule.slot(ix, iz, sh, 0);
    if (this.cg[i] === this.gen && this.cx[i] === ix && this.cz[i] === iz && this.cs[i] === sh) {
      const v = this.cv[i], known = this.ctop[i], low = this.ccell[i];
      if (v === Infinity) {
        if (top === known) return Infinity;
        if (top > known) {
          // Rock in cell `known`, a window reaching higher: look at the cells above it (the top cell first) and find the
          // surface in the first rock going down, which is no lower than cell `known`.
          unknown = false;
          if (solid(s, px, top * cell, pz)) {
            if (!unknown) this.ctop[i] = this.ccell[i] = top;
            return Infinity;
          }
          const w = scanDown(s, px, pz, top - 1, known);
          if (!unknown) {
            this.ctop[i] = top;
            this.ccell[i] = found;
            this.cv[i] = w;
          }
          return found >= bottom ? w : -Infinity;
        }
      } else if (v !== -Infinity && top <= low) {
        // At or under the rock found before: its top cell is that rock, as surface() would find; below it, unknown.
        if (top === low) return Infinity;
      } else if (v === -Infinity && top < low) {
        // Under all that was looked at: scan afresh.
      } else {
        unknown = false;
        let clear = true;
        for (let n = known + 1; n <= top; n++) {
          if (solid(s, px, n * cell, pz)) {
            clear = false;
            break;
          }
        }
        if (clear) {
          if (top > known && !unknown) this.ctop[i] = top;
          if (v !== -Infinity) return low >= bottom ? v : -Infinity;
          if (bottom >= low) return -Infinity;
          // No rock down to `low`: look on down to `bottom`.
          unknown = false;
          const w = scanDown(s, px, pz, low - 1, bottom);
          if (!unknown) {
            this.ccell[i] = w === -Infinity ? bottom : found;
            this.cv[i] = w;
          }
          return w;
        }
      }
    }
    unknown = false;
    const v = surface(s, px, pz, top, bottom);
    if (!unknown) {
      this.cx[i] = ix;
      this.cz[i] = iz;
      this.cs[i] = sh;
      this.cg[i] = this.gen;
      this.ctop[i] = top;
      this.ccell[i] = v === -Infinity ? bottom : v === Infinity ? top : found;
      this.cv[i] = v;
    }
    return v;
  }

  /**
   * Whether sample `sh`'s grid column nearest (x, z) is rock at height y, rounded to a scan cell (close enough for
   * clearance): free when the column's scan already found that cell clear, else remembered.
   */
  private rockAt(s: Solidity, sh: number, x: number, y: number, z: number): boolean {
    const g = G.muleGrid, off = (sh * g) / PTS.length;
    const ix = Math.round((x + off) / g), iz = Math.round((z + off) / g), t = Math.round(y / G.muleCell);
    const c = Mule.slot(ix, iz, sh, 0);
    if (this.cg[c] === this.gen && this.cx[c] === ix && this.cz[c] === iz && this.cs[c] === sh && this.cv[c] !== Infinity
      && t <= this.ctop[c] && t > this.ccell[c]) return false;
    const i = Mule.slot(ix, iz, sh, t);
    if (this.bg[i] === this.gen && this.bx[i] === ix && this.bz[i] === iz && this.bs[i] === sh && this.bh[i] === t) return this.bv[i] === 1;
    unknown = false;
    const v = solid(s, ix * g - off, t * G.muleCell, iz * g - off);
    if (!unknown) {
      this.bx[i] = ix;
      this.bz[i] = iz;
      this.bs[i] = sh;
      this.bh[i] = t;
      this.bg[i] = this.gen;
      this.bv[i] = v ? 1 : 0;
    }
    return v;
  }

  /** m/s on the flat, by its load. */
  speed(): number {
    return topSpeed(this.load(), this.spec);
  }

  /** Its load's share of the cargo limit, 0 to 1. */
  private load(): number {
    return Math.min(1, this.cargo.kg() / this.cargo.limitKg);
  }

  /** m/s it may go along the heading it faces (backward when `back`): speed() slowed uphill, to its uphill share at most. */
  private top(back: boolean): number {
    const grade = back ? -this.gA : this.gA;
    // A head wind slows it (day and night design, 7).
    const head = (this.wind.x * Math.sin(this.heading) + this.wind.z * Math.cos(this.heading)) * (back ? -1 : 1);
    const blown = 1 - this.spec.head * Math.max(0, Math.min(1, head / W.muleHold[0]));
    return this.speed() * blown * Math.max(this.spec.uphill, Math.min(1, 1 - grade / MAX_SLOPE));
  }

  /** The wind on it now, m/s², set by the session before each step (0 under a roof) (day and night design, 7). */
  readonly wind = { x: 0, z: 0 };
  /** Whether it is waiting out a gust too strong to drive in. */
  gusted = false;
  /** Which side it lies on: 1 its right, -1 its left, 0 standing. Saved. */
  tipped: -1 | 0 | 1 = 0;
  /** s the gust and the slope have been past muleTip; under 0, s left that it holds after being righted. */
  private tipFor = 0;

  /**
   * The wind each step: it stops in gusts past muleHold and goes on once they drop (an expedition drives on); a gust pushing it down a side slope,
   * together past muleTip for muleTipFor s, tips it over.
   */
  private stepWind(dt: number, gravity: number): void {
    const w = this.wind, blow = Math.hypot(w.x, w.z);
    this.gusted = this.spec.waits && blow > W.muleHold[this.gusted ? 1 : 0];
    if (this.tipped !== 0) return;
    const side = (w.x * Math.cos(this.heading) - w.z * Math.sin(this.heading)) / Math.max(0.1, gravity);
    // Toward its right: the gust that way, and the ground falling that way. The slope alone never tips it.
    const lean = side - this.gR, past = this.onGround && blow > 0 && side * lean > 0 && Math.abs(lean) > W.muleTip * this.spec.steady;
    this.tipFor = this.tipFor < 0 ? Math.min(0, this.tipFor + dt) : past ? this.tipFor + dt : 0;
    if (this.tipFor < W.muleTipFor) return;
    this.tipped = lean > 0 ? 1 : -1;
    this.tipFor = 0;
    this.endManoeuvre();
    this.climbStage = 0;
    if (this.jets.looking) this.jets.stop();
  }

  /** Back on its tracks: it holds for muleRighted s, so you have time to lead it off the slope. */
  right(): void {
    this.tipped = 0;
    this.tipFor = -W.muleRighted;
    this.dirty = true;
  }

  /**
   * The session calls this when blocks change (with their low corners) or the base's shapes do (with none: anywhere);
   * for anything else, lookAgain().
   * An idle mule looks at the ground again; the planner forgets those columns' heights, and a change near the mule or
   * its route (or anywhere, or during a plan) has it plan again.
   */
  groundChanged(at?: readonly { x: number; z: number }[]): void {
    this.dirty = true;
    this.gen++;
    // A change of the ground a climb uses (its corridor; a base change, anywhere) stops a climb under way (mule path
    // design, 3) and has one being lined up or looked at lined up again; a change elsewhere touches neither.
    if (this.climbStage !== 0 && (!at || at.some((b) => touchesClimb(b.x, b.z, b.x + BLOCK, b.z + BLOCK, this.fromX, this.fromZ, this.toX, this.toZ)))) {
      if (this.climbStage === CLIMB) this.stopClimb();
      else this.climbStage = 0;
    }
    if (this.searching || this.escaping) this.rethink = true;
    // A look for a landing spot starts again on the changed ground (mule jets design, 2).
    if (this.jets.looking) this.restartLook();
    if (!at) {
      this.planner?.forgetAll();
      this.replan = true;
      return;
    }
    for (const b of at) {
      this.planner?.forget(b.x, b.z, b.x + BLOCK, b.z + BLOCK);
      if (this.planner?.busy || this.nearRoute(b.x + BLOCK / 2, b.z + BLOCK / 2)) this.replan = true;
    }
  }

  /**
   * The session calls this when the ground did not change but the mule should look at it again: its cargo was unloaded,
   * the crew was lost, its ground was loaded again, a visit began. It settles again (and a search or escape looks at the
   * centre again); a climb goes on and the planner keeps every height it read.
   */
  lookAgain(): void {
    this.dirty = true;
    this.gen++;
    if (this.searching || this.escaping) this.rethink = true;
  }

  /** Whether (x, z) is within mulePathNear of the mule or of what is left of its route. */
  private nearRoute(x: number, z: number): boolean {
    if (Math.hypot(x - this.x, z - this.z) <= G.mulePathNear) return true;
    const r = this.route;
    let px = this.x, pz = this.z;
    for (let i = this.wp; i < r.length; i++) {
      if (segDist(x, z, px, pz, r.x[i], r.z[i]) <= G.mulePathNear) return true;
      px = r.x[i];
      pz = r.z[i];
    }
    return false;
  }

  /**
   * Whether `n` more solidity calls fit in this step, in calls and in time (at the time a call has taken so far this
   * step); when not, the step is out of budget. The time is the driving's: the plan's (planTook) is left out of both
   * the total and the time per call.
   */
  private afford(n: number): boolean {
    const took = Mule.clock() - this.started - this.planTook;
    if (this.out || spent + n > cap || took + (spent > 0 ? (took / spent) * n : 0) > this.msCap) {
      this.out = true;
      return false;
    }
    return true;
  }

  /**
   * How far down the ground matters: muleStep, and the fall of its steepest slope out to the farthest sample, under the
   * ground it stands on (lower is a hole it will not drive into, and holds on over); else, before it has stood
   * anywhere, muleDown under y. Falling scans deeper (see settle).
   */
  private shallow(): number {
    return Number.isFinite(this.base) ? this.base - G.muleStep - EPS - REACH * MAX_SLOPE - G.muleCell : this.y - G.muleDown;
  }

  /**
   * The footprint at (x, z) facing `heading` comes to rest at this height (+∞ when a column is too high), the ground
   * scanned from muleStep above y down to `floor`. With `need`, it stops early (−∞, `centreLow` set) when the ground under
   * the centre is lower than that. NaN, with `out` set, when the budget runs out first.
   */
  private rest(s: Solidity, x: number, z: number, heading: number, y: number, floor: number, need = -Infinity): number {
    const fx = -Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
    const cost = scanCost(y, floor), from = topCell(y), to = bottomCell(floor);
    // The centre first: when it is in rock, so is any footprint here, whichever way it faces.
    this.centreInRock = false;
    this.centreLow = false;
    let top = -Infinity;
    for (let j = 0; j < PTS.length; j++) {
      if (!this.afford(cost)) return NaN;
      const i = j === 0 ? CENTRE : j === CENTRE ? 0 : j;
      const a = PTS[i][0], b = PTS[i][1];
      const v = this.column(s, i, x + fx * a + rx * b, z + fz * a + rz * b, from, to);
      this.h[i] = v;
      if (v === Infinity) {
        this.centreInRock = i === CENTRE;
        return Infinity;
      }
      if (j === 0 && v < need) {
        this.centreLow = true;
        return -Infinity;
      }
      if (v > top) top = v;
    }
    return top;
  }

  /** Whether the body standing at `base` on the footprint at (x, z) facing `heading` is clear of rock (false when out). */
  private clear(s: Solidity, x: number, z: number, heading: number, base: number): boolean {
    const fx = -Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
    for (let i = 0; i < PTS.length; i++) {
      if (!this.afford(G.muleBody.length)) return false;
      const px = x + fx * PTS[i][0] + rx * PTS[i][1], pz = z + fz * PTS[i][0] + rz * PTS[i][1];
      for (const b of G.muleBody) if (this.rockAt(s, i, px, base + b, pz)) return false;
    }
    return true;
  }

  /**
   * Whether the footprint can move to (x, z) facing `heading`: a climb of at most muleStep, a slope of at most muleSlope,
   * room for the body, and ground under its centre at most muleStep below where it is now (a drop is a wall: it stops at
   * the rim of a pit), except while escaping undermined ground, when it holds on over the hole. Sets the check* fields.
   * False with `out` set when the budget ran out.
   */
  private passable(s: Solidity, x: number, z: number, heading: number): boolean {
    const need = this.escaping ? -Infinity : this.base - G.muleStep - EPS;
    let r = this.rest(s, x, z, heading, this.y, this.shallow(), need);
    if (this.out) return false;
    if (this.centreLow) this.dropSeen = true;
    // Escaping, it holds on at its height even where there is no ground under the footprint in reach.
    if (this.escaping && r === -Infinity) r = this.y;
    if (r === Infinity || r === -Infinity || r - this.y > G.muleStep + EPS) return false;
    this.checkRest = r;
    this.checkCentre = level(this.h[CENTRE], r);
    if (!this.tilt(r)) {
      this.steepSeen = true;
      return false;
    }
    return this.clear(s, x, z, heading, r);
  }

  /**
   * The slope of the footprint just sampled (resting at r): false when the plane fitted through all its samples is
   * steeper than muleSlope (so a bump under one sample, a real hillside's fine detail, does not tip the verdict), or its
   * middle lies more than muleStep under that plane (a gap it would bridge, standing on its rims; escaping undermined
   * ground, it holds on over the hole). A step up is the step rule's (passable). Sets checkA and checkR. A sample in a
   * hole (lower than muleStep and its steepest slope out to it under where it stands) is no slope: it counts as level
   * with the centre.
   */
  private tilt(r: number): boolean {
    const h = this.h, hole = this.base - G.muleStep - EPS;
    for (let i = 0; i < PTS.length; i++) if (h[i] < hole - DIST[i] * MAX_SLOPE) h[i] = -Infinity;
    const c = level(h[CENTRE], r);
    // The rise from the back row to the front, and from the left column to the right, for its pitch and roll.
    let front = 0, back = 0, left = 0, right = 0;
    for (let k = 0; k < 3; k++) {
      front += level(h[k], c);
      back += level(h[BACK + k], c);
    }
    for (let i = 0; i < ROWS; i++) {
      left += level(h[i * 3], c);
      right += level(h[i * 3 + 2], c);
    }
    this.checkA = (front - back) / 3 / (2 * HALF_L);
    this.checkR = (right - left) / ROWS / (2 * HALF_W);
    // The plane's rise per m along and across (the samples are symmetric about the centre: least squares by sums).
    let sum = 0, ga = 0, gb = 0;
    for (let i = 0; i < PTS.length; i++) {
      const v = level(h[i], c);
      sum += v;
      ga += PTS[i][0] * v;
      gb += PTS[i][1] * v;
    }
    ga /= PTS_A2;
    gb /= PTS_B2;
    if (!(Math.hypot(ga, gb) <= MAX_SLOPE)) return false;
    // Escaping undermined ground, it holds on over the hole.
    if (this.escaping) return true;
    // Its middle (the centre sample, where the plane's offsets are 0) no more than muleStep under that plane: it never
    // bridges a gap standing on the rims. An edge or corner over a drop is no gap: it may turn or back away from it.
    return c >= sum / PTS.length - G.muleStep - EPS;
  }

  /** passable() for the footprint `look` m along `h`, facing `face`, as if it stood `rise` m higher (its slope carried on). */
  private lookFrom(s: Solidity, h: number, look: number, face: number, rise: number): boolean {
    const y = this.y, base = this.base;
    this.y = y + rise;
    this.base = base + rise;
    const ok = this.passable(s, this.x - Math.sin(h) * look, this.z - Math.cos(h) * look, face);
    this.y = y;
    this.base = base;
    return ok;
  }

  /**
   * Tries heading `h` as the way to go (mule tracks design, 2). It looks first at the footprint as far along it as it
   * needs to stop from top speed (stopReach, or to the stop point if nearer), facing it (facing back from it while
   * reversing), with the climb and drop it allows carried on along the slope it stands on. When that look fails but the
   * footprint one step along passes (the look it always had), it still goes that way, but no faster than it can stop
   * within that step. Then it makes this step's move (Tracks.plan): turned toward h by at most its turn rate, along the
   * heading it then faces. That move refused, it goes straight on without turning, or else turns on the spot. Moves
   * only once a check passes, so a check cut short by the budget changes nothing. False when no move could be made.
   */
  private tryWay(s: Solidity, h: number, dt: number, room: number, exit: number, tx: number, tz: number, keep: number): boolean {
    const tr = this.tracks, load = this.load(), face = tr.back ? h + Math.PI : h;
    // Its stopping reach at this step's own time, not the time a cut step carried over: a look that moved on with that
    // time would read new ground on every cut step and never finish.
    const far = Math.min(stopReach(load, this.frame, this.spec), room);
    // The plane's rise along h where it stands, carried on to the look.
    const d = h - this.heading, grade = this.gA * Math.cos(d) - this.gR * Math.sin(d);
    let way = room;
    const passed = this.lookFrom(s, h, far, face, grade * far);
    if (passed && !tr.back && !this.escaping && Math.abs(turn(h - this.heading)) <= ON_LINE) this.keepLook(far);
    if (!passed) {
      if (this.out) return false;
      const near = Math.min(topSpeed(load, this.spec) * dt, room);
      // A drop at the rim is judged by the near look alone, as before.
      this.dropSeen = false;
      if (!this.passable(s, this.x - Math.sin(h) * near, this.z - Math.cos(h) * near, face)) return false;
      way = near;
    }
    // Turning on the spot is toward one way: the steering choosing another within PIVOT of its heading (the turn toward
    // the first refused where it stands), it drives toward that instead. A way whose move is refused leaves all as it was.
    const spun = tr.spinning, side = tr.spinSide, was = this.spinWay;
    if (spun && h !== was && Math.abs(turn(face - this.heading)) <= PIVOT) tr.spinning = false;
    // A soft stop point (keep over 0: the follow distance, a waypoint's reach) coming nearer faster than it can brake
    // (you walking toward it, a nearer waypoint) is braked for at its acceleration and may be rolled past; only a hard
    // one (keep 0: a climb's start, an escape spot) is never passed. A near look's way stays hard.
    let to0 = way;
    if (keep > 0 && way === room) {
      const a = accel(load, this.spec), v1 = Math.max(0, Math.abs(tr.speed) - a * this.frame);
      to0 = Math.max(room, v1 * dt + (v1 * v1) / (2 * a));
    }
    // It turns and changes speed by this step's own time's worth, its move covering dt (more when it makes up cut steps).
    tr.plan(this.heading, h, this.frame, this.top(tr.back), accel(load, this.spec), turnRate(load), to0, way < room ? 0 : exit, dt);
    const to = tr.turnTo;
    if (tr.spinning) this.spinWay = h;
    // Once a turn was refused where it stands this sweep, only a way it can drive along is taken: turning on the spot
    // the other way instead would swing back and forth between the two, so it backs up for the first (drive).
    const spin = Number.isNaN(this.turnBlocked);
    if ((spin || tr.dist !== 0) && this.place(s, dt, tr.landed && keep === 0 && way === room, tx, tz)) return true;
    if (!this.out && to !== this.heading && tr.dist !== 0) {
      tr.straightOn(this.heading);
      if (this.place(s, dt, false, tx, tz)) return true;
    }
    if (!this.out && spin && to !== this.heading) {
      tr.onTheSpot(to);
      if (this.place(s, dt, false, tx, tz)) return true;
      // No room to turn toward it where it stands: a way to back up for, should every way be blocked.
      if (!this.out && Number.isNaN(this.turnBlocked)) this.turnBlocked = h;
    }
    tr.spinning = spun;
    tr.spinSide = side;
    this.spinWay = was;
    return false;
  }

  /** Whether (x, z) facing h lies on the swept line; its distance along it in `along`. */
  private onSweep(x: number, z: number, h: number): boolean {
    if (this.sweepN === 0 || this.sweepGen !== this.gen || !(Math.abs(turn(h - this.sweepH)) <= ON_LINE)) return false;
    const fx = -Math.sin(this.sweepH), fz = -Math.cos(this.sweepH), dx = x - this.sweepX, dz = z - this.sweepZ;
    this.along = dx * fx + dz * fz;
    return Math.abs(dz * fx - dx * fz) <= ON_LINE;
  }

  /** onSweep's distance along the line. */
  private along = 0;

  /** Keeps the look that just passed, `far` m along the heading it stands facing; a new line starts the record afresh. */
  private keepLook(far: number): void {
    if (!this.onSweep(this.x, this.z, this.heading)) {
      this.sweepN = 0;
      this.sweepFrom = 0;
      this.sweepH = this.heading;
      this.sweepX = this.x;
      this.sweepZ = this.z;
      this.sweepGen = this.gen;
      this.along = 0;
    }
    const at = this.along + far;
    if (this.sweepN > 0) {
      const last = (this.sweepFrom + this.sweepN - 1) & (SWEEP - 1);
      // Only onward, and spaced out: a look short of the last (a nearer stop point) starts afresh from here.
      if (at < this.sweepS[last] - ON_LINE) {
        this.sweepN = 0;
        this.sweepFrom = 0;
      } else if (at < this.sweepS[last] + SWEEP_GAP) return;
    }
    if (this.sweepN === SWEEP) {
      this.sweepFrom = (this.sweepFrom + 1) & (SWEEP - 1);
      this.sweepN--;
    }
    const j = (this.sweepFrom + this.sweepN) & (SWEEP - 1);
    this.sweepS[j] = at;
    this.sweepR[j] = this.checkRest;
    this.sweepC[j] = this.checkCentre;
    this.sweepA[j] = this.checkA;
    this.sweepRR[j] = this.checkR;
    this.sweepN++;
  }

  /**
   * Whether the footprint at (x, z) facing h lies between two kept looks along the swept line, and rests within a step
   * of where it stands with no drop under its centre: then the check* fields are set from those looks (in proportion)
   * and the move needs no check of its own.
   */
  private swept(x: number, z: number, h: number): boolean {
    if (this.escaping || !this.onSweep(x, z, h)) return false;
    const u = this.along;
    for (let n = 0; n + 1 < this.sweepN; n++) {
      const a = (this.sweepFrom + n) & (SWEEP - 1), b = (a + 1) & (SWEEP - 1);
      const sa = this.sweepS[a], sb = this.sweepS[b];
      if (u < sa || u > sb) continue;
      const k = sb > sa ? (u - sa) / (sb - sa) : 0;
      const r = this.sweepR[a] + (this.sweepR[b] - this.sweepR[a]) * k;
      const c = this.sweepC[a] + (this.sweepC[b] - this.sweepC[a]) * k;
      if (r - this.y > G.muleStep + EPS || c < this.base - G.muleStep - EPS) return false;
      this.checkRest = r;
      this.checkCentre = c;
      this.checkA = this.sweepA[a] + (this.sweepA[b] - this.sweepA[a]) * k;
      this.checkR = this.sweepRR[a] + (this.sweepRR[b] - this.sweepRR[a]) * k;
      return true;
    }
    return false;
  }

  /**
   * Makes the move the tracks worked out (onto (tx, tz) itself with `snap`, when it comes to rest there) if the footprint
   * there is passable; it then rests on the ground the check found, and the tracks count what they ran.
   */
  private place(s: Solidity, dt: number, snap: boolean, tx: number, tz: number): boolean {
    const tr = this.tracks, h = tr.turnTo;
    const x = snap ? tx : this.x - Math.sin(h) * tr.dist, z = snap ? tz : this.z - Math.cos(h) * tr.dist;
    if (x === this.x && z === this.z && h === this.heading) {
      tr.commit(h, dt);
      return true;
    }
    if (this.blockers?.(x, this.y, z, h)) return false;
    // Along the line its looks swept, the ground is known: no check of its own.
    if (!(Math.abs(turn(h - this.heading)) <= ON_LINE && this.swept(x, z, h)) && !this.passable(s, x, z, h)) return false;
    const from = this.heading;
    this.x = x;
    this.z = z;
    this.heading = h;
    tr.commit(from, dt);
    // Rest on what the check found: no second look at the ground.
    const r = this.checkRest;
    if (this.escaping) {
      if (r > this.y) this.y = r;
    } else if (r >= this.y || this.y - r <= G.muleStep + EPS) {
      this.y = r;
      this.base = this.checkCentre;
      this.gA = this.checkA;
      this.gR = this.checkR;
    } else this.dirty = true;
    return true;
  }

  /**
   * No way taken this step: it slows to a stop along the heading it faces at its acceleration (mule tracks design, 2),
   * standing once stopped; a move refused meanwhile stops it dead.
   */
  private coast(s: Solidity, dt: number): void {
    const tr = this.tracks;
    if (tr.speed === 0) return;
    tr.brake(this.heading, this.frame, accel(this.load(), this.spec), dt);
    if (!this.place(s, dt, false, 0, 0) && !this.out) tr.halt();
  }

  /**
   * Drives toward (tx, tz) until `keep` from it, steering round what it cannot pass: the steering chooses the way (the
   * direct heading, the kept steering heading, then each turn either side) and the tracks turn toward it and move along
   * the heading they face (tryWay). It comes to rest `keep` from the point, slowing in time, or with `exit` over 0
   * passes it at that speed (a waypoint on its way). With `edge`, a direct way refused for a drop stops it there instead
   * (EDGE). Every way blocked: it waits muleRetry before trying again. Meanwhile, and once there, it slows to a stop
   * (coast). A sweep cut short by the budget goes on next step from the heading it stopped at. `wp`: a waypoint it may
   * reverse to; `way`: a waypoint of its route (one it cannot turn round to face it reverses to: crampX).
   */
  private drive(s: Solidity, dt: number, tx: number, tz: number, keep: number, edge: boolean, exit = 0, wp = false, way = wp): number {
    this.drove = true;
    const room = Math.hypot(tx - this.x, tz - this.z) - keep;
    if (room <= 0 || (room <= ARRIVE && this.tracks.speed === 0)) {
      this.sweep = 0;
      this.backLeft = 0;
      // There: a turn on the spot it was making toward the point ends (else, stopped beside you after a refused turn,
      // its tracks went on running opposite ways for good: seen in the browser, 2026-12-25).
      this.tracks.stopSpin();
      this.coast(s, dt);
      return IDLE;
    }
    if (this.backLeft > 0) return this.backUp(s, dt);
    if (this.retry > 0) {
      this.retry -= dt;
      this.coast(s, dt);
      return this.waiting && edge ? EDGE : IDLE;
    }
    const direct = Math.atan2(-(tx - this.x), -(tz - this.z)), x0 = this.x, z0 = this.z;
    // A point it must stop on exactly (keep 0: a climb's start, an escape spot) or a waypoint of its route (`wp`: a
    // hole dug ahead, mule path design, 3) a short way behind it is reversed to (mule tracks design, 2): the ways it
    // tries then face back. You it turns to face.
    // A waypoint it could not turn round to face (crampX) is reversed to however far: along a narrow way it backs out
    // until a new plan finds it room to turn (wedged facing away from you between the lander and the builder, the way
    // round 7 m back, it was stuck for good; found by the channel sweep, 2026-12-26).
    const cramp = wp && Math.hypot(tx - this.crampX, tz - this.crampZ) <= G.mulePathReach;
    const back = this.tracks.reverse(this.heading, direct, cramp ? Math.min(room, G.muleReverse) : room, keep === 0 || wp, wp);
    // A waypoint sharply off its way while it still drives on (a plan made as a hole was dug ahead): it brakes
    // straight to a stop first, so a waypoint behind it is then backed to rather than turned to twice (mule path
    // design, 3). A sharp corner reached with speed left is braked for alike: kept to waypoints behind it only, it came
    // along a 2-wide trench in 12.4 s, not 9.3 s, and round a trench past a cover 2 s later (measured 2026-12-25).
    if (wp && !back && this.tracks.speed > 0 && Math.abs(turn(direct - this.heading)) > PIVOT) {
      this.sweep = 0;
      this.coast(s, dt);
      return this.tracks.speed > 0 ? MOVED : IDLE;
    }
    // The direct heading, the kept steering heading, then the nearest turns either side: kept while it stays passable
    // (choosing afresh each step dithers between the two sides along a wall). A side way picked at a refusal is tried
    // before the direct one for muleSteerHold of travel, so it cannot dither between the two either.
    // Decided as a sweep starts, and kept through a sweep the budget cut short.
    if (this.sweep === 0) {
      const refused = !Number.isNaN(this.turnBlocked);
      this.turnBlocked = NaN;
      // A back-off way (more than a right angle off), or any side way just after a turn was refused, is not tried before
      // a waypoint of its route behind it it has not given up reversing to: where it cannot turn round it reverses
      // (crampX) rather than creep on along it away from the waypoint (at 0.15 m/s for 25 s along the channel by the
      // builder; found by the channel sweep, 2026-12-26). Otherwise side ways are kept as ever.
      this.hold = this.steerHold > 0 && Math.abs(turn(this.steer - direct)) <= KEEP
        && !(way && (refused || Math.abs(turn(this.steer - direct)) > BACK_OFF) && !this.backNo(tx, tz)
          && Math.abs(turn(direct - this.heading - Math.PI)) < BACK_HOLD);
    }
    for (; this.sweep < CANDIDATES; this.sweep++) {
      const i = this.hold && this.sweep < 2 ? 1 - this.sweep : this.sweep;
      // A waypoint behind it it could not turn round to face where it stands, nor take a side way toward (no room:
      // between the lander, the builder and a pit, seen in the browser 2026-12-26), is reversed to from the next step,
      // turning as it goes, however far (Tracks.reverse is asked with the room capped at muleReverse). The back-off ways
      // left would carry it forward, away from it, into the corner it is wedged in: it crept there at 0.1 m/s and stayed
      // stuck. Only with room behind it to reverse into; on open ground a side way takes it as before.
      if (i === BACK_OFF_I && way && !back && !Number.isNaN(this.turnBlocked)
        && Math.abs(turn(direct - this.heading - Math.PI)) < BACK_HOLD
        && !this.backNo(tx, tz) && this.roomBehind(s, 1) > 0 && !this.turnClear(s, direct)) {
        this.crampX = tx;
        this.crampZ = tz;
        this.crampOn = true;
        this.crampAtX = this.x;
        this.crampAtZ = this.z;
        // The refused turn on the spot is dropped, so the reverse may begin (Tracks.reverse never swaps one under way).
        this.tracks.stopSpin();
        this.sweep = 0;
        this.coast(s, dt);
        return IDLE;
      }
      if (this.out) return IDLE;
      let h: number, line = false;
      if (i === 0) {
        // Within ARRIVE of its stop point the way to it is noise: it holds its heading for the last millimetre (reversing,
        // the way straight back).
        h = room <= ARRIVE ? (back ? this.heading + Math.PI : this.heading) : direct;
        this.dropSeen = false;
      } else if (i === 1) {
        if (Math.abs(turn(this.steer - direct)) <= KEEP) h = this.steer;
        else {
          // No side way kept: the way back onto its route's leg (lineWay), before the side ways.
          h = this.lineWay(tx, tz);
          if (Number.isNaN(h)) continue;
          line = true;
        }
      } else h = direct + ((i - 2) % 2 === 0 ? this.side : -this.side) * TURNS[(i - 2) >> 1];
      const ok = this.tryWay(s, h, dt, room, exit, tx, tz, keep);
      if (this.out) return IDLE;
      if (ok) {
        if (i === 0) {
          this.steer = NaN;
          this.steerHold = 0;
        } else if (i >= 2 || line) {
          // Kept for muleSteerHold (the way back onto its leg for LINE_HOLD), so it does not dither between it and the
          // direct way round something on open ground.
          this.steer = h;
          this.steerHold = line ? LINE_HOLD : G.muleSteerHold;
        } else this.steerHold -= Math.hypot(this.x - x0, this.z - z0);
        this.sweep = 0;
        return MOVED;
      }
      if (this.out) return IDLE;
      if (i === 0 && edge && this.dropSeen) {
        this.retry = G.muleRetry;
        this.coast(s, dt);
        return EDGE;
      }
    }
    // Reversing to a waypoint (cramped, or a short hop back) and every way back blocked: it gives the reverse up for that
    // waypoint and turns to it as to one ahead from the next step (a turn, a back-up, or a new plan), rather than wait on
    // ways that stay shut (wedged by the lander's legs and the builder, it waited there for good).
    if (back && wp && keep > 0) {
      this.backNoX = tx;
      this.backNoZ = tz;
      this.crampX = this.crampZ = NaN;
      this.crampOn = false;
      this.sweep = 0;
      this.coast(s, dt);
      return IDLE;
    }
    // Every way blocked. Stopped, with a way it could not turn toward where it stands, it backs straight up to make room
    // (a three-point turn) when the way back is passable; else it waits before sweeping again, slowing meanwhile.
    // At most muleBackUps back-ups between moments of progress: past that the spot is blocked, and waiting, planning
    // again and the side flip act. Reversing, backing up would carry it on toward its point: it waits instead.
    if (!Number.isNaN(this.turnBlocked) && !back && this.tracks.speed === 0 && this.backUps < G.muleBackUps) {
      // No room behind (a wall or a boulder there): it pulls straight ahead instead, then turns.
      let behind = this.roomBehind(s, 1);
      this.backFwd = false;
      if (!this.out && behind === 0) {
        behind = this.roomBehind(s, -1);
        this.backFwd = behind > 0;
      }
      if (this.out) return IDLE;
      if (behind > 0) {
        this.sweep = 0;
        this.backLeft = behind;
        this.backUps++;
        this.backWay = this.turnBlocked;
        return this.backUp(s, dt);
      }
    }
    this.sweep = 0;
    this.retry = G.muleRetry;
    this.coast(s, dt);
    return IDLE;
  }

  /** A back-up under way and a kept side way end: the way they served no longer holds (a new route, a search, a toggle). */
  private endManoeuvre(): void {
    this.backLeft = 0;
    this.steerHold = 0;
    this.hold = false;
    this.crampX = this.crampZ = this.backNoX = this.backNoZ = NaN;
    this.crampOn = false;
  }

  /**
   * How far straight back (`way` 1; −1: straight ahead) it may move to make room (muleBackUp, or a half or a quarter of
   * it): the footprint there passable; else 0.
   */
  private roomBehind(s: Solidity, way = 1): number {
    const h = this.heading;
    for (let d = G.muleBackUp; d >= G.muleBackUp / 4 - 1e-9; d /= 2) {
      if (this.passable(s, this.x + Math.sin(h) * d * way, this.z + Math.cos(h) * d * way, h)) return d;
      if (this.out) return 0;
    }
    return 0;
  }

  /**
   * Backs straight up along its heading (mule tracks design, 2), at muleReverseSpeed of its speed, easing into it and
   * coming to rest backLeft m back. At rest there it keeps the way it could not turn toward (muleSteerHold) and tries the
   * turn again. A move refused stops it dead, and the turn is tried from there after muleRetry.
   */
  private backUp(s: Solidity, dt: number): number {
    const tr = this.tracks, load = this.load(), x0 = this.x, z0 = this.z;
    tr.backStraight(this.heading, this.frame, this.top(true), accel(load, this.spec), this.backLeft, dt, this.backFwd);
    const ok = this.place(s, dt, false, 0, 0);
    if (this.out) return IDLE;
    const went = Math.hypot(this.x - x0, this.z - z0);
    this.backLeft -= went;
    this.backed += went;
    if (!ok) {
      // Refused: it waits before sweeping again, as when every way is blocked.
      tr.halt();
      this.retry = G.muleRetry;
    }
    if (!ok || tr.speed === 0 || this.backLeft <= ARRIVE) {
      this.backLeft = 0;
      this.steer = this.backWay;
      this.steerHold = G.muleSteerHold;
    }
    return ok ? MOVED : IDLE;
  }

  /**
   * Moves the footprint by (dx, dz), keeping its heading, where it is passable and no blocker (an arm, or you with no
   * room to be nudged) holds it; false (it stays) otherwise, or while parked or climbing.
   */
  carryAlong(s: Solidity, dx: number, dz: number): boolean {
    if (this.parkedOn !== null || this.climbStage === CLIMB || this.jets.flight !== null || (dx === 0 && dz === 0)) return false;
    if (s !== this.lastSolid) {
      this.lastSolid = s;
      this.gen++;
    }
    spent = 0;
    // No budget here, in calls or in time: the clock still runs from the mule's last step, which a slow frame leaves long ago.
    cap = Infinity;
    this.msCap = Infinity;
    this.out = false;
    const x = this.x + dx, z = this.z + dz;
    if (this.blockers?.(x, this.y, z, this.heading)) return false;
    if (!this.passable(s, x, z, this.heading)) return false;
    this.x = x;
    this.z = z;
    this.y = this.checkRest;
    this.base = this.checkCentre;
    this.gA = this.checkA;
    this.gR = this.checkR;
    // A look under way starts again from where it was carried to: its spots and plan were from the old place.
    if (this.jets.looking) this.restartLook();
    return true;
  }

  /**
   * Follow: drives its route over `ground` toward the target until within muleFollow of it (see follow), and waits where
   * it cannot reach it. Escaping undermined ground comes first, in either mode. It settles onto the ground (digs out, or falls) first
   * when the ground changed or it is in the air, and again after a move.
   */
  step(dt: number, target: Vec3, s: Solidity, ground: PathGround, gravity: number = G.muleFall): void {
    spent = 0;
    cap = G.muleCallBudget;
    this.msCap = G.muleMsBudget;
    this.out = false;
    this.used = false;
    this.started = Mule.clock();
    this.planTook = 0;
    this.frame = dt;
    this.tracks.still();
    this.drove = false;
    this.jets.cool(dt);
    if (s !== this.lastSolid) {
      this.lastSolid = s;
      this.gen++;
    }
    if (this.parkedOn !== null) {
      // Parked in a big lift's cage (edit and big lift, 4): held still, nothing checked; the lift carries it.
      this.owed = 0;
      this.waiting = false;
      this.stuck = false;
      cap = Infinity;
      return;
    }
    if (this.rode) {
      this.rode = false;
      this.planner?.forgetAll();
      this.replan = true;
    }
    if (this.jets.flight) {
      // A jump goes on along its path; it does nothing else meanwhile (mule jets design, 3).
      this.flyOn(dt);
      this.owed = 0;
      this.waiting = false;
      cap = Infinity;
      return;
    }
    if (this.climbStage === CLIMB) {
      // A climb goes on along its fixed path; it does nothing else meanwhile (mule path design, 3).
      this.climbOn(dt);
      this.owed = 0;
      this.waiting = false;
      this.progress();
      cap = Infinity;
      return;
    }
    if (this.easeLeft > 0) this.ease(dt);
    // The time of steps cut short before anything moved is made up now (at most muleCatchUp), so a mule over budget
    // keeps its pace and falls at the right speed.
    const t = Math.min(dt + this.owed, G.muleCatchUp);
    this.stepWind(dt, gravity);
    // Waiting out a gust, or on its side, it does not follow.
    const following = this.mode === 'follow' && !this.gusted && this.tipped === 0;
    // Held by a gust, what it counts toward stuck and waiting stands still: it goes on from there after it.
    const held = this.mode === 'follow' && this.gusted && this.tipped === 0;
    // Progress is measured toward what it drives at: the next waypoint, or the target.
    const route = this.route, wp = this.wp, before = this.aim(target);
    if (this.rethink) this.recheck(s);
    if (!this.out && (this.dirty || !this.onGround)) this.settle(s, t, gravity);
    const x0 = this.x, z0 = this.z, h0 = this.heading;
    if (this.searching && !this.out && this.tipped === 0) {
      this.waiting = false;
      this.searchSome(s);
    }
    if (this.tipped !== 0 || this.searching || this.out || this.dirty || !this.onGround || this.easeLeft > 0) {
      // Still looking, out of budget, not yet settled, in the air, or a stopped climb still easing to rest: holds still
      // (its speed kept for the next step; its tracks stand while it falls or settles, mule tracks design, 2).
    } else if (this.escaping) {
      this.waiting = false;
      this.drive(s, t, this.escapeX, this.escapeZ, 0, false);
      if (!this.out) {
        this.escapeLeft -= t;
        this.escapeDriven += Math.hypot(this.x - x0, this.z - z0);
        const there = Math.hypot(this.escapeX - this.x, this.escapeZ - this.z) < 1e-6;
        const firm = this.firm(s, this.x, this.z);
        if (!this.out && (there || firm || this.escapeLeft <= 0 || this.escapeDriven > G.muleEscape + 1)) {
          // There, or on firm ground; or too long or too far: it stops holding on, and settles (or falls).
          this.escaping = false;
          this.giveUp = !there && !firm;
          this.dirty = true;
        }
      }
    } else if (this.jets.looking) {
      // Looking for a landing spot: it holds still (mule jets design, 1).
      this.waiting = false;
      // A look is rare: it has its own, larger share of the step (lookMs, lookCalls).
      cap = J.lookCalls;
      this.msCap = J.lookMs;
      this.lookSome(s, ground);
    } else if (following && !this.buried) {
      const r = this.follow(s, t, target, ground);
      // Waiting at its route's end, lining up, or with no route yet: it slows to a stop.
      if (!this.drove && !this.out) this.coast(s, t);
      if (!this.out) this.waiting = r === EDGE || r === WAIT;
    } else {
      if (!held) this.waiting = false;
      // Staying: it slows to a stop where it is.
      if (!this.buried) this.coast(s, t);
    }
    const moved = this.x !== x0 || this.z !== z0 || this.heading !== h0;
    const after = this.aim(target), off = Math.hypot(target.x - this.x, target.z - this.z);
    if (moved) this.used = true;

    if (moved && this.dirty && !this.out) this.settle(s, t, gravity);
    // Falling, buried or looking for firm ground: its tracks stop (mule tracks design, 2).
    if (!this.onGround || this.buried || this.searching) this.tracks.halt();

    const whole = !this.out || this.used;
    this.owed = whole ? 0 : t;
    // A cut step's time is counted on the next whole step (t then carries it), not on each cut step again.
    if (whole && following) this.sincePlan += t;
    // Stuck (mule path design, 2): no progress along its own route (closing on its waypoint, or reaching one) for
    // muleStuck seconds, having planned again since (blocked for mulePathBlocked seconds, it plans again), while
    // following with a route and far, neither waiting nor escaping; lining up and looking at a climb (and climbing)
    // count as progress. Counted on whole steps only.
    if (whole && !held) {
      if (following && this.planned && this.climbStage === 0 && off > G.muleFollow + 1 && !this.waiting && !this.escaping && !this.searching) {
        if (this.route !== route) {
          // A new route: its distances are to another point, so this step counts neither way.
        } else if (this.wp !== wp) this.progress();
        else {
          // Net closing since it last made progress: what it moved away (backing up, a side way, a turn round) must be made
          // up first, so going back and forth is never progress (mule tracks design, 2).
          this.gain += before - after;
          if (this.gain >= G.muleGain) this.progress();
          else {
            this.stall += t;
            // A deliberate turn on the spot (toward a passable way) is not blocked.
            if (this.x !== x0 || this.z !== z0 || this.heading === h0) this.blocked += t;
            if (this.blocked >= G.mulePathBlocked) {
              this.blocked = 0;
              this.replan = true;
              this.avoidAhead();
            }
            if (this.stall >= this.nextFlip) {
              this.side = -this.side;
              this.steer = NaN;
              this.leg *= 2;
              this.nextFlip += this.leg;
            }
            if (this.stall >= G.muleStuck && this.replanned) this.stuck = true;
          }
        }
      } else this.progress();
    }
    if (this.buried) this.stuck = true;
    // Jets (mule jets design, 1): stuck, or waiting waitAuto seconds where it cannot reach the target, it jumps by
    // itself when it can (else as before); after nowhere to land it looks again `retry` seconds later. That it said
    // "nowhere to land" is forgotten only once it no longer looks, waits to look again, waits or is stuck.
    if (whole && !held) this.waitFor = following && this.waiting ? this.waitFor + t : 0;
    const j = this.jets;
    // After a jump by itself it jumps by itself again only once it is latchClose m nearer you than where that jump came down, or you have moved on.
    if (j.latched && (this.mode !== 'follow' || off <= G.muleFollow + 1 || off <= j.ld - J.latchClose || Math.hypot(target.x - j.lx, target.z - j.lz) > J.latchMove)) j.latched = false;
    if (following && (this.stuck || this.waitFor >= J.waitAuto)) {
      if (j.tier > 0 && !j.looking && !j.flight && j.retry <= 0 && j.wait <= 0 && !j.latched && this.jump(target, true) === null) {
        this.lookStuck = this.stuck;
      }
    } else if (!held && !j.looking && j.retry <= 0 && !this.waiting && !this.stuck) j.told = false;
    cap = Infinity;
  }

  /**
   * Starts a jump toward `target` (mule jets design, 1): it holds still and looks for a landing spot, and jumps once it
   * finds one. Null when it starts looking; else why not (section 6). `auto`: it starts by itself.
   */
  jump(target: Vec3, auto = false): string | null {
    const j = this.jets;
    if (j.tier <= 0) return NO_JETS;
    if (j.looking || j.flight) return JUMPING;
    if (this.parkedOn !== null) return IN_LIFT;
    if (this.climbStage === CLIMB) return CLIMBING;
    if (this.buried) return BURIED;
    if (this.tipped !== 0) return TIPPED;
    if (this.jetVeto) return this.jetVeto;
    if (j.wait > 0) return coolingText(j.wait);
    // A climb being lined up is dropped: it jumps instead.
    this.climbStage = 0;
    this.endManoeuvre();
    j.look(target, auto);
    this.lookStuck = false;
    this.floodBusy = this.floodDone = false;
    return null;
  }

  /** The look starts again from its first spot (the ground changed, or it was carried): its flood too. */
  private restartLook(): void {
    this.jets.restart();
    this.floodBusy = this.floodDone = false;
  }

  /**
   * Goes on looking for a landing spot (mule jets design, 2). The spots are those skipSpot leaves in (not drivable
   * from where it stands, unless stuck; flat enough on the map's lattice), shortest jump first; it tries them in turn:
   * flat on the map under the footprint (mapFlat, no solidity), then where it would land, then along the path there.
   * It does up to perStep landing checks, within the look's budget (lookMs, lookCalls). The first spot that passes is
   * jumped to. With none, it gives up.
   */
  private lookSome(s: Solidity, ground: PathGround): void {
    const j = this.jets, tier = jetTier(j.tier);
    // No jets, you on it, or buried: the look stops, nothing said or spent (mule jets design, 6).
    if (!tier || this.jetVeto || this.buried) {
      j.stop();
      return;
    }
    if (!j.spots) {
      // The lattice's map heights first (flood: what it can drive to, unless stuck, its map being wrong where it
      // stands); then the spots, those skipSpot rules out left out before the cap.
      if (!this.flood(tier, ground)) return;
      this.floodMap = ground;
      j.spots = jetSpots(tier, this.x, this.y, this.z, j.tx, j.ty, j.tz, this.floodGround, this.skipSpot);
      this.floodMap = null;
      this.floodBusy = this.floodDone = false;
    }
    let left = J.perStep;
    for (; j.next < j.spots.length; j.next += 2) {
      if (!j.plan) {
        const x = j.spots[j.next], z = j.spots[j.next + 1];
        // The footprint's map heights first (no solidity): a spot not flat on the map is not checked, nor counted.
        if (!this.afford(0)) return;
        if (!this.mapFlat(ground, x, z)) continue;
        if (left-- <= 0) return;
        const r = this.landing(s, tier, x, z);
        if (this.out) return;
        if (r === -Infinity) continue;
        j.plan = jetFlight(this.x, this.y, this.z, this.heading, x, r, z);
        j.arc = 1;
      }
      const ok = this.pathClear(s);
      if (this.out) return;
      if (ok) {
        this.takeOff();
        return;
      }
      j.plan = null;
    }
    j.nowhere();
  }

  /**
   * Spreads over the look's lattice (jetSpots' grid round where it stands, out to the tier's reach) from its own cell,
   * to the four neighbours of each cell reached, the route map's height there within muleStep of the cell it comes from
   * and no blocker there (mule jets design, 2); stuck, it does not spread. Then it reads the map at every other cell.
   * Each cell's height is read once: at most one height read and one blocker call per cell. No solidity calls, no
   * allocation. It goes on from where it stopped when this step's time runs out: true once done.
   */
  private flood(tier: JetTier, ground: PathGround): boolean {
    if (this.floodDone) return true;
    const n = Math.floor(tier.across / J.grid), side = 2 * n + 1, H = this.floodH, F = this.floodF, Q = this.floodQ;
    if (!this.floodBusy) {
      this.floodBusy = true;
      this.floodN = n;
      this.floodX = this.x;
      this.floodZ = this.z;
      F.fill(0, 0, side * side);
      const c = n * side + n;
      H[c] = this.y;
      F[c] = READ | REACHED;
      Q[0] = c;
      this.floodHead = 0;
      // Stuck, it does not spread: every spot may be tried.
      this.floodTail = this.lookStuck ? 0 : 1;
      this.floodFill = 0;
    }
    const step = G.muleStep + EPS;
    let chunk = 0;
    while (this.floodHead < this.floodTail) {
      if (++chunk % FLOOD_CHUNK === 0 && !this.afford(0)) return false;
      const c = Q[this.floodHead++], ci = Math.floor(c / side), ck = c - ci * side, hc = H[c];
      for (let d = 0; d < 4; d++) {
        const i = ci + (d === 0 ? 1 : d === 1 ? -1 : 0), k = ck + (d === 2 ? 1 : d === 3 ? -1 : 0);
        if (i < 0 || i >= side || k < 0 || k >= side) continue;
        const e = i * side + k;
        let f = F[e];
        if (f & REACHED) continue;
        if (!(f & READ)) {
          const dx = (i - n) * J.grid, dz = (k - n) * J.grid, px = this.floodX + dx, pz = this.floodZ + dz;
          const h = ground.height(px, pz);
          H[e] = h;
          f = READ | (this.blockers?.(px, h, pz, Math.atan2(-dx, -dz)) ? BLOCKED : 0);
        }
        if (!(f & BLOCKED) && Math.abs(H[e] - hc) <= step) {
          f |= REACHED;
          Q[this.floodTail++] = e;
        }
        F[e] = f;
      }
    }
    // Then the map at every cell it did not reach, for skipSpot and jetSpots: each cell is read once in all.
    for (const cells = side * side; this.floodFill < cells; this.floodFill++) {
      if (F[this.floodFill] & READ) continue;
      if (++chunk % FLOOD_CHUNK === 0 && !this.afford(0)) return false;
      const i = Math.floor(this.floodFill / side), k = this.floodFill - i * side;
      H[this.floodFill] = ground.height(this.floodX + (i - n) * J.grid, this.floodZ + (k - n) * J.grid);
      F[this.floodFill] = READ;
    }
    this.floodDone = true;
    return true;
  }

  /**
   * Whether the footprint landing on (x, z), facing away from where it stands, is flat enough on the route map: its
   * corners and centre within `flat` of the plane through the corners, and that plane no steeper than landSlope (with a
   * little to spare, the map being coarse), all with a height. Sets mapLo and mapHi. Map reads only, no solidity.
   */
  private mapFlat(ground: PathGround, x: number, z: number): boolean {
    const h = Math.atan2(this.x - x, this.z - z), fx = -Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const c = ground.height(x, z), k = this.mapK;
    let lo = c, hi = c;
    for (let q = 0; q < 4; q++) {
      const a = q < 2 ? HALF_L : -HALF_L, b = q % 2 === 0 ? HALF_W : -HALF_W;
      const v = ground.height(x + fx * a + rx * b, z + fz * a + rz * b);
      k[q] = v;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    this.mapLo = lo;
    this.mapHi = hi;
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return false;
    // The plane through the corners: its slope along and across, its height at the centre; the corners' twist off it.
    const along = (k[0] + k[1] - k[2] - k[3]) / (4 * HALF_L), across = (k[0] + k[2] - k[1] - k[3]) / (4 * HALF_W);
    const mid = (k[0] + k[1] + k[2] + k[3]) / 4, twist = Math.abs(k[0] - k[1] - k[2] + k[3]) / 4;
    return Math.abs(c - mid) <= J.flat + EPS && twist <= J.flat + EPS && Math.hypot(along, across) <= LAND_GRADE + 0.1;
  }

  /** mapFlat's corner heights (scratch). */
  private readonly mapK = new Float64Array(4);

  /**
   * Whether the footprint just rested (rest, at the ground samples in `h`) is flat enough to land on: every sample has
   * ground; the plane fitted through them all slopes at most landSlope; and set down on that plane raised to touch the
   * highest, no sample lies more than `flat` under it (no bump or step; mule jets design, 2).
   */
  private landFlat(): boolean {
    const h = this.h;
    let sum = 0, sa = 0, sb = 0;
    for (let i = 0; i < PTS.length; i++) {
      const v = h[i];
      if (!Number.isFinite(v)) return false;
      sum += v;
      sa += PTS[i][0] * v;
      sb += PTS[i][1] * v;
    }
    const mean = sum / PTS.length, ga = sa / PTS_A2, gb = sb / PTS_B2;
    if (!(Math.hypot(ga, gb) <= LAND_GRADE)) return false;
    // Resting on that plane raised to its highest sample, no sample lies more than `flat` under it.
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < PTS.length; i++) {
      const d = h[i] - (mean + ga * PTS[i][0] + gb * PTS[i][1]);
      if (d < lo) lo = d;
      if (d > hi) hi = d;
    }
    return hi - lo <= J.flat;
  }

  /**
   * The height the footprint would land at on (x, z), facing away from where it stands (mule jets design, 2). −∞ when
   * it may not land there: ruled out by the session, out of the tier's reach up or down, not flat (a sample more than
   * `flat` under the highest, or no ground), no room for the body, or a blocker there. NaN, with `out` set, when the
   * budget ran out first.
   */
  private landing(s: Solidity, tier: JetTier, x: number, z: number): number {
    if (this.noLand?.(x, z)) return -Infinity;
    const h = Math.atan2(this.x - x, this.z - z);
    // The ground is looked for only round its map height (mapFlat): from `slack` over the highest to `flat` and
    // `slack` under the lowest, within the tier's reach. Ground outside that (the map wrong there) is no landing.
    const top = Math.min(this.mapHi + J.slack, this.y + tier.up), floor = Math.max(this.mapLo - J.flat - J.slack, this.y - tier.down - G.muleStep);
    if (!(top > floor)) return -Infinity;
    const r = this.rest(s, x, z, h, top - G.muleStep, floor);
    if (this.out) return NaN;
    if (!Number.isFinite(r) || r - this.y > tier.up + EPS || this.y - r > tier.down + EPS) return -Infinity;
    if (!this.landFlat()) return -Infinity;
    const ok = this.clear(s, x, z, h, r);
    if (this.out) return NaN;
    return ok && !this.blockers?.(x, r, z, h) ? r : -Infinity;
  }

  /**
   * Whether the body is clear of rock along the planned jump's path (mule jets design, 2): every `step` m of it, at
   * each JET_PTS of the footprint, JET_BODY over the path. It goes on from the check it stopped at. False with `out`
   * set when the budget ran out first.
   */
  private pathClear(s: Solidity): boolean {
    const j = this.jets, f = j.plan;
    if (!f) return false;
    const n = Math.max(2, Math.ceil(f.len / J.step)), p = this.jetAt;
    for (; j.arc < n; j.arc++) {
      if (!this.afford(JET_CHECKS)) return false;
      jetPath(f, j.arc / n, p);
      const fx = -Math.sin(p.heading), fz = -Math.cos(p.heading), rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
      for (let q = 0; q < JET_PTS.length; q++) {
        const a = JET_PTS[q][0], b = JET_PTS[q][1], px = p.x + fx * a + rx * b, pz = p.z + fz * a + rz * b;
        for (const up of JET_BODY) if (solid(s, px, p.y + up, pz)) return false;
      }
    }
    return true;
  }

  /** Takes off on the planned jump (mule jets design, 3): what it was doing stops. */
  private takeOff(): void {
    this.jets.fly();
    this.endManoeuvre();
    this.climbStage = 0;
    this.steer = NaN;
    this.waiting = false;
    this.tracks.halt();
  }

  /**
   * The jump goes on dt seconds (mule jets design, 3). Down, it settles onto the ground there, forgets its route and
   * plans afresh from where it is.
   */
  private flyOn(dt: number): void {
    const p = this.jetAt, down = this.jets.flyOn(dt, p);
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
    this.heading = p.heading;
    this.tracks.halt();
    if (!down) return;
    this.vy = 0;
    this.onGround = true;
    this.dirty = true;
    this.base = p.y;
    this.gen++;
    this.steer = NaN;
    this.planner?.cancel();
    this.planned = false;
    this.replan = true;
    this.waitFor = 0;
    this.progress();
  }
  /** How far it is from what it drives at: the next waypoint, or the target (no route, or on a reaching route's last leg). */
  private aim(target: Vec3): number {
    const r = this.route, i = this.wp;
    if (!this.planned || i >= r.length || (r.reached && i === r.length - 1)) return Math.hypot(target.x - this.x, target.z - this.z);
    return Math.hypot(r.x[i] - this.x, r.z[i] - this.z);
  }

  /**
   * Following (mule path design, 2): within muleFollow of the target it waits as before (with the target below, it
   * plans on, and waits as unable to reach it when its route says there is no way, or at a rim: atRim). Else it plans when a plan is
   * wanted and none is under way, goes on with the plan within its share of the step, and drives the route it has
   * meanwhile: waypoint by waypoint with the steering; a reaching route's last leg straight at the target, stopping
   * muleFollow short (and at the rim of a drop with the target below), as before; at the end of a route that cannot
   * reach the target, or on its last leg at a drop or blocked near its end (lastLeg), it waits (WAIT). With no route
   * yet it holds still.
   */
  private follow(s: Solidity, t: number, target: Vec3, ground: PathGround): number {
    const edge = target.y < this.y - G.muleStep;
    const near = Math.hypot(target.x - this.x, target.z - this.z) <= G.muleFollow;
    if (near) {
      this.climbStage = 0;
      // With you up on a ledge over it: resting below the rim is waiting too (atRim).
      if (!edge) return this.atRim(this.drive(s, t, target.x, target.z, G.muleFollow, false), target, ground);
    }
    const p = this.planner ?? this.makePlanner(), old = this.route;
    if (!p.busy && this.climbStage === 0 && (!this.planned || this.sincePlan * this.spec.speed >= G.mulePathEvery * G.muleSpeed
      || Math.hypot(target.x - old.tx, target.z - old.tz) > G.mulePathMoved
      || (this.wp >= old.length && !old.reached && !old.whole))) this.replan = true;
    if (this.replan && !p.busy && this.climbStage === 0) {
      this.planStart(ground);
      p.start(this.startX, this.startZ, target.x, target.y, target.z, this.square());
      this.replan = false;
      this.plans++;
    }
    if (p.busy) {
      this.planFrom = Mule.clock();
      if (p.work(ground, G.mulePathExpand, this.planMore)) this.take(p);
      this.planTook += Mule.clock() - this.planFrom;
    }
    if (near) {
      // Over you with you below it: there as before, but where its route says there is no way down to you, waiting.
      const res = this.drive(s, t, target.x, target.z, G.muleFollow, edge), r = this.route;
      return res === IDLE && !this.out && this.planned && r.whole && !r.reached ? WAIT : this.atRim(res, target, ground);
    }
    if (!this.planned) return IDLE;
    const r = this.route;
    while (this.wp < r.length && r.kind[this.wp] === WALK && Math.hypot(r.x[this.wp] - this.x, r.z[this.wp] - this.z) <= G.mulePathReach + ARRIVE) this.wp++;
    // From a start with no room to turn it never turns to face you at the end: it stops at the route's end.
    if (this.wp >= r.length) return r.reached ? this.atRim(r.locked ? IDLE : this.toYou(s, t, target, edge), target, ground) : r.whole ? WAIT : IDLE;
    if (r.kind[this.wp] !== WALK) return this.climbLeg(s, t, r);
    // Planned from where it has no room to turn (locked, and its footprint truly cannot turn round there either way:
    // the planner's room to turn is wider), toward a first waypoint behind it: it reverses to it from the start, not
    // grinds round a few degrees a second against what hems it in (facing out of the channel by the builder, 10 s;
    // found by the channel sweep, 2026-12-26).
    if (r.locked && this.wp === 0 && Number.isNaN(this.crampX) && !this.backNo(r.x[0], r.z[0])
      && Math.abs(turn(Math.atan2(-(r.x[0] - this.x), -(r.z[0] - this.z)) - this.heading - Math.PI)) < BACK_HOLD
      && !this.turnClear(s, Math.atan2(-(r.x[0] - this.x), -(r.z[0] - this.z)))) {
      this.crampX = r.x[0];
      this.crampZ = r.z[0];
      this.crampOn = true;
      this.crampAtX = this.x;
      this.crampAtZ = this.z;
      this.tracks.stopSpin();
    }
    if (r.reached && this.wp === r.length - 1 && !r.locked) return this.atRim(this.toYou(s, t, target, edge), target, ground);
    if (r.whole && this.wp === r.length - 1) return this.lastLeg(s, t, r);
    // A waypoint on its way (mule tracks design, 2): passed at the speed the route's turn there allows, slowing for it
    // from mulePathReach short (where it counts as there), so at a sharp turn it stops there and turns on the spot. A
    // climb's start it drives right to and stops on, the brake going on unbroken into the climb's leg.
    const climb = this.wp + 1 < r.length && r.kind[this.wp + 1] !== WALK;
    const x = r.x[this.wp], z = r.z[this.wp];
    this.legX = this.wp > 0 ? r.x[this.wp - 1] : r.sx;
    this.legZ = this.wp > 0 ? r.z[this.wp - 1] : r.sz;
    const res = this.drive(s, t, x, z, climb ? 0 : G.mulePathReach, false, climb ? 0 : this.exitSpeed(r), !this.backNo(x, z) && (this.cramped(s, x, z) || this.backTo(r)), true);
    this.legX = this.legZ = NaN;
    return res;
  }

  /**
   * Drives at you along the last of its route: you behind it where it cannot turn round to face you (crampX), it
   * reverses toward you (in the channel by the lander and the builder, you a few metres off behind it, it crept away
   * from you along a back-off way for 25 s; found by the channel sweep, 2026-12-26).
   */
  private toYou(s: Solidity, t: number, target: Vec3, edge: boolean): number {
    return this.drive(s, t, target.x, target.z, G.muleFollow, edge, 0, !this.backNo(target.x, target.z) && this.cramped(s, target.x, target.z), true);
  }

  /**
   * The heading toward a point LINE_AHEAD along the leg from legX to (tx, tz) past the nearest point of it to the mule,
   * when it stands off that leg (by more than LINE_OFF): NaN when on it, near its end, or with no leg. Tried when the way
   * straight at the waypoint is blocked: off the route's line in a narrow way (the channel by the builder), the straight
   * way to a far waypoint grazed the builder's corner, and the side ways took it nose first into that corner (found by
   * the channel sweep, 2026-12-26).
   */
  private lineWay(tx: number, tz: number): number {
    const ax = this.legX, az = this.legZ, bx = tx - ax, bz = tz - az, len = Math.hypot(bx, bz);
    if (!(len > 0)) return NaN;
    const along = Math.min(len, Math.max(0, ((this.x - ax) * bx + (this.z - az) * bz) / len));
    const qx = ax + (bx / len) * along, qz = az + (bz / len) * along;
    if (Math.hypot(this.x - qx, this.z - qz) <= LINE_OFF || len - along <= LINE_AHEAD / 2) return NaN;
    const ahead = Math.min(LINE_AHEAD, len - along), cx = qx + (bx / len) * ahead, cz = qz + (bz / len) * ahead;
    return Math.atan2(-(cx - this.x), -(cz - this.z));
  }

  /**
   * Whether it could turn on the spot from its heading to `to` one way or the other, its footprint clear at every
   * TURN_STEP between: no, and it is truly hemmed in (a narrow place), where it reverses to a waypoint behind it; yes
   * (a boulder on one side, on open ground), and it backs up and takes side ways as ever.
   */
  private turnClear(s: Solidity, to: number): boolean {
    // Found once where it stands, facing as it does, toward about that way (up to 24 footprint checks): remembered.
    const c = this.clearMemo;
    if (c[0] === this.gen && Math.hypot(this.x - c[1], this.z - c[2]) < 1e-3 && Math.abs(turn(this.heading - c[3])) < 1e-3
      && Math.abs(turn(to - c[4])) < 0.02) return c[5] === 1;
    const want = turn(to - this.heading), right = want >= 0 ? want : want + 2 * Math.PI;
    let out = false;
    for (const [side, span] of [[1, right], [-1, 2 * Math.PI - right]] as const) {
      let clear = true;
      for (let a = TURN_STEP; a < span && clear; a += TURN_STEP) clear = this.passable(s, this.x, this.z, this.heading + side * a);
      // The budget ran out: taken to be clear (as it was before, it turns), and not remembered.
      if (this.out) return true;
      if (clear) {
        out = true;
        break;
      }
    }
    c[0] = this.gen;
    c[1] = this.x;
    c[2] = this.z;
    c[3] = this.heading;
    c[4] = to;
    c[5] = out ? 1 : 0;
    return out;
  }

  /** Whether waypoint (x, z) is one it found every way back to blocked (backNoX): it is not reversed to. */
  private backNo(x: number, z: number): boolean {
    return Math.hypot(x - this.backNoX, z - this.backNoZ) <= G.mulePathReach;
  }

  /** Whether waypoint (x, z) is one it could not turn round to face where it stood, so reverses to (crampX); another ends that. */
  private cramped(s: Solidity, x: number, z: number): boolean {
    // Every CRAMP_CHECK m reversed it looks again: once it could turn round to face it, it turns (on open ground a
    // boulder by it is backed off a metre, as a three-point turn did; out of a narrow way only at its end).
    if (this.crampOn && Math.hypot(this.x - this.crampAtX, this.z - this.crampAtZ) >= CRAMP_CHECK) {
      this.crampAtX = this.x;
      this.crampAtZ = this.z;
      if (this.turnClear(s, Math.atan2(-(x - this.x), -(z - this.z)))) {
        this.crampX = this.crampZ = NaN;
        this.crampOn = false;
        return false;
      }
    }
    if (Math.hypot(x - this.crampX, z - this.crampZ) <= G.mulePathReach) return true;
    // Reversing out (crampOn) toward what is still behind it: kept, re-keyed to (x, z) (a new waypoint, or you moved).
    if (this.crampOn && Math.abs(turn(Math.atan2(-(x - this.x), -(z - this.z)) - this.heading - Math.PI)) < BACK_HOLD) {
      this.crampX = x;
      this.crampZ = z;
      return true;
    }
    this.crampX = this.crampZ = NaN;
    this.crampOn = false;
    return false;
  }

  /**
   * What driving at the target came to (`res`), as the HUD is told it (mule path design, 4): resting the follow distance
   * across from you (muleFollow counts across) yet more than muleRimWait farther in 3D, with a step it cannot drive (a
   * rise or drop of more than muleStep between ground mulePathCell apart) on the straight way to you, it is high on a
   * rim over you down in a pit, or under a ledge you stand on: waiting (WAIT), never "following" (and, as anywhere it
   * waits, with jets it jumps to you after waitAuto). Farther across than RIM_ACROSS past muleFollow it is not resting
   * there but blocked (drive gives IDLE then too), which counts toward stuck: res is kept. Its route may still
   * say it reaches you (the planner's goal counts in 3D). Ground on a hillside it could drive is no rim: following.
   */
  private atRim(res: number, target: Vec3, ground: PathGround): number {
    if (res !== IDLE || this.out) return res;
    const dx = target.x - this.x, dz = target.z - this.z, across = Math.hypot(dx, dz);
    // Only resting at its follow distance: IDLE farther off is every way blocked (drive), which is stuck, not waiting.
    if (across > G.muleFollow + RIM_ACROSS) return res;
    // Within muleRimWait past the follow distance in 3D only a wall or drop of more than a block counts (a 1 m dip
    // beside it is no rim: following); farther, any step it cannot drive.
    const most = Math.hypot(across, target.y - this.y) <= G.muleFollow + G.muleRimWait ? G.muleClimbMax : G.muleStep;
    const n = Math.max(1, Math.ceil(across / G.mulePathCell));
    let was = ground.height(this.x, this.z);
    for (let j = 1; j <= n; j++) {
      const h = ground.height(this.x + (dx * j) / n, this.z + (dz * j) / n);
      if (!(Math.abs(h - was) <= most + EPS)) return WAIT;
      was = h;
    }
    return res;
  }

  /**
   * Where a plan starts (startX, startZ): where it stands, or, when the ground at the middle of the planner cell it stands
   * in lies more than muleStep from the ground under its centre (it stands on the cell's edge at a rim, the cell's middle
   * over the drop), the middle of the nearest cell round it whose ground is level with its own. So a plan from a rim
   * starts on the rim, never down in the hole it cannot drive into.
   */
  private planStart(ground: PathGround): void {
    const c = G.mulePathCell, i = Math.floor(this.x / c), k = Math.floor(this.z / c), own = this.base;
    this.startX = this.x;
    this.startZ = this.z;
    if (!Number.isFinite(own) || Math.abs(ground.height((i + 0.5) * c, (k + 0.5) * c) - own) <= G.muleStep + EPS) return;
    let best = Infinity;
    for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) {
      const x = (i + di + 0.5) * c, z = (k + dk + 0.5) * c, d = Math.hypot(x - this.x, z - this.z);
      if ((di !== 0 || dk !== 0) && d < best && Math.abs(ground.height(x, z) - own) <= G.muleStep + EPS) {
        best = d;
        this.startX = x;
        this.startZ = z;
      }
    }
  }

  /**
   * Whether waypoint wp may be backed to (mule path design, 3: a hole dug ahead): within BACK_HOP of it, or the route
   * turns there by more than 60° from the way back to it (or a climb starts there), so it backs to the waypoint and
   * drives on forward. One the route runs on past the same way is driven to forward, turning round once: else it backed
   * from waypoint to waypoint round a trench's end and its turn at the last was blocked.
   */
  private backTo(r: Route): boolean {
    const i = this.wp;
    if (i + 1 >= r.length) return false;
    if (r.kind[i + 1] !== WALK) return true;
    const ax = r.x[i] - this.x, az = r.z[i] - this.z, bx = r.x[i + 1] - r.x[i], bz = r.z[i + 1] - r.z[i];
    if (Math.hypot(ax, az) <= BACK_HOP) return true;
    return ax * bx + az * bz < BACK_TURN * Math.hypot(ax, az) * Math.hypot(bx, bz);
  }

  /**
   * m/s it may pass waypoint wp at: what the route's turn there allows (none where a climb follows), and no more than lets
   * it slow along the next leg for the waypoint after: to rest on it when a climb starts there (the brake begins where wp
   * counts as passed, mulePathReach short of it, so at least the leg less that from it) or it ends a route that cannot
   * reach (resting where that counts as reached: the leg less twice mulePathReach), else to the speed its own turn allows
   * by where it counts as passed. So a short leg into a climb's start or a sharp corner is never run in too fast.
   */
  private exitSpeed(r: Route): number {
    const i = this.wp, j = i + 1;
    if (j >= r.length || r.kind[j] !== WALK) return 0;
    const into = Math.atan2(-(r.x[i] - this.x), -(r.z[i] - this.z));
    const out = Math.atan2(-(r.x[j] - r.x[i]), -(r.z[j] - r.z[i]));
    const top = this.top(false), corner = cornerSpeed(turn(out - into), top);
    const leg = Math.hypot(r.x[j] - r.x[i], r.z[j] - r.z[i]), reach = G.mulePathReach;
    let next = 0, room = leg - 2 * reach;
    if (j + 1 < r.length && r.kind[j + 1] !== WALK) room = leg - reach;
    else if (j + 1 < r.length) next = cornerSpeed(turn(Math.atan2(-(r.x[j + 1] - r.x[j]), -(r.z[j + 1] - r.z[j])) - out), top);
    // A reaching route's last waypoint is not where it stops: its last leg runs on to the target.
    else if (r.reached) return corner;
    // As Tracks.plan: v·dt + (v² − next²)/2a ≤ room.
    const a = accel(this.load(), this.spec), ad = a * this.frame;
    return Math.min(corner, -ad + Math.sqrt(ad * ad + 2 * a * Math.max(0, room) + next * next));
  }

  /**
   * The last leg of a route that cannot reach the target: its last cell may lie nearer a drop than the footprint's
   * centre comes, so within muleLength of the cell a move refused for a drop, or being blocked, is there (WAIT).
   * Farther off (a route planned from elsewhere) it drives on, and plans again when blocked.
   */
  private lastLeg(s: Solidity, t: number, r: Route): number {
    const i = r.length - 1, close = Math.hypot(r.x[i] - this.x, r.z[i] - this.z) <= G.muleLength;
    // Its end, stopping where it counts as reached (mule tracks design, 2).
    const res = this.drive(s, t, r.x[i], r.z[i], G.mulePathReach, close, 0, !this.backNo(r.x[i], r.z[i]) && this.cramped(s, r.x[i], r.z[i]), true);
    return close && !this.out && (res === EDGE || res === IDLE) ? WAIT : res;
  }

  /**
   * The climb leg into waypoint wp (mule path design, 3): it drives to the leg's start, turns on the spot square to the
   * edge (at its tracks' turn rate), then looks with the solidity: at the end every footprint sample finds ground, the
   * rise is over muleStep and at most muleClimbMax, the slope is within muleSlope, and the body has room there and over
   * the edge midway at the higher level. Then it climbs. A turn or a look that fails refuses the leg.
   */
  private climbLeg(s: Solidity, t: number, r: Route): number {
    const ax = this.wp > 0 ? r.x[this.wp - 1] : r.sx, az = this.wp > 0 ? r.z[this.wp - 1] : r.sz;
    const bx = r.x[this.wp], bz = r.z[this.wp], heading = Math.atan2(-(bx - ax), -(bz - az));
    if (this.climbStage === 0) {
      // To the leg's start, coming to rest on it before it lines up (mule tracks design, 2).
      if (Math.hypot(ax - this.x, az - this.z) > G.mulePathAlign || this.tracks.speed !== 0) return this.drive(s, t, ax, az, 0, false);
      this.climbStage = ALIGN;
      // The leg's ground, for groundChanged while it lines up and looks.
      this.fromX = ax;
      this.fromZ = az;
      this.toX = bx;
      this.toZ = bz;
    }
    if (this.climbStage === ALIGN) {
      // On the spot at its turn rate, its tracks running opposite ways (mule tracks design, 2).
      const tr = this.tracks;
      // By this step's own time's worth, not the time it makes up for cut steps.
      tr.pivot(this.heading, heading, this.frame, turnRate(this.load()));
      const h = tr.turnTo;
      if (!this.passable(s, this.x, this.z, h)) return this.out ? IDLE : this.refuse(ax, az, bx, bz);
      const from = this.heading;
      this.heading = h;
      tr.commit(from, t);
      // A step it turned in is a step of lining up: it looks, and climbs, from the next (its tracks then run alike).
      if (h !== from) return MOVED;
      this.climbStage = CHECK;
    }
    const up = r.kind[this.wp] === UP, keep = this.base;
    // The footing is judged on its own: no hole relative to where it stands now.
    this.base = NaN;
    const g = this.rest(s, bx, bz, heading, up ? this.y + G.muleClimbMax : this.y, up ? this.y + G.muleStep : this.y - G.muleClimbMax - G.muleCell);
    const rise = g - this.y;
    const ok = !this.out && Math.abs(rise) > G.muleStep && Math.abs(rise) <= G.muleClimbMax + EPS && this.footed() && this.tilt(g)
      && this.clear(s, bx, bz, heading, g) && this.clear(s, (ax + bx) / 2, (az + bz) / 2, heading, Math.max(this.y, g));
    this.base = keep;
    if (this.out) return IDLE;
    if (!ok) return this.refuse(ax, az, bx, bz);
    this.fromX = this.x;
    this.fromY = this.y;
    this.fromZ = this.z;
    this.toX = bx;
    this.toZ = bz;
    this.climbRise = rise;
    this.climbFor = up ? G.muleClimbUp : G.muleClimbDown;
    this.climbTime = 0;
    this.climbStage = CLIMB;
    this.easeLeft = 0;
    // Lined up: no turn on the spot is under way while it climbs.
    this.tracks.stopSpin();
    return MOVED;
  }

  /**
   * The footprint just rested stands on what it found in the scan: every sample but the front and back rows found
   * ground, and those found ground or none (they hang over a lower step: mule path design, 3, stair runs). A column too
   * high (+∞) has already refused it.
   */
  private footed(): boolean {
    for (let i = 3; i < BACK; i++) if (!Number.isFinite(this.h[i])) return false;
    for (const i of EDGE_ROWS) if (Number.isNaN(this.h[i])) return false;
    return true;
  }

  /**
   * The axis (0..3: +x, −x, +z, −z, the planner's order) it faces along, at rest (exactly where a climb ends; within
   * ON_AXIS after it moved on a step), so a plan from here may climb straight on without turn room (mule path design,
   * 3); −1 when not.
   */
  private square(): number {
    const c = G.mulePathCell;
    // At rest; the plan may start in the next cell when it stands on a rim (planStart).
    if (this.tracks.speed !== 0 || Math.abs(this.startX - this.x) > c || Math.abs(this.startZ - this.z) > c) return -1;
    for (let d = 0; d < 4; d++) if (Math.abs(turn(this.heading - AXES[d])) <= ON_AXIS) return d;
    return -1;
  }

  /**
   * Blocked on its route driving toward a waypoint, ground too steep among what it was refused (the planner's map read
   * it gentler than the rock is): the planner leaves out the ground just ahead that way, mulePathAvoid across, its
   * middle that far plus half its length from its centre (clear of the cell it stands in), so the plan it makes next
   * goes another way rather than the same one until it is stuck. A wall or step the map shows itself: left as it was.
   */
  private avoidAhead(): void {
    const r = this.route, steep = this.steepSeen;
    this.steepSeen = false;
    if (!steep || !this.planner || this.wp >= r.length || r.kind[this.wp] !== WALK) return;
    const dx = r.x[this.wp] - this.x, dz = r.z[this.wp] - this.z, d = Math.hypot(dx, dz);
    if (!(d > 0)) return;
    const at = HALF_L + G.mulePathAvoid / 2;
    this.planner.avoid(this.x + (dx / d) * at, this.z + (dz / d) * at);
  }

  /** The climb from (ax, az) to (bx, bz) cannot be made here: the planner leaves it out, and it plans again. */
  private refuse(ax: number, az: number, bx: number, bz: number): number {
    this.planner?.refuse(ax, az, bx, bz);
    this.climbStage = 0;
    this.planned = false;
    this.replan = true;
    return IDLE;
  }

  /** Makes the planner and its own route buffer: on the first follow step, once. */
  private makePlanner(): PathPlanner {
    this.route = new Route();
    return (this.planner = new PathPlanner());
  }

  /**
   * Moves along the climb's fixed path; at its end it stands level on the new ground and settles there, and a plan
   * under way is begun afresh.
   */
  private climbOn(dt: number): void {
    const x = this.x, y = this.y, z = this.z;
    this.climbTime += dt;
    const u = Math.min(1, this.climbTime / this.climbFor);
    climbPose(u, this.climbRise, this.pose);
    this.x = this.fromX + (this.toX - this.fromX) * this.pose.along;
    this.z = this.fromZ + (this.toZ - this.fromZ) * this.pose.along;
    this.y = this.fromY + this.pose.lift;
    // Its tracks run as it moves along the climb's path, and the arms' with them (mule tracks design, 2).
    this.tracks.roll(Math.hypot(this.x - x, this.y - y, this.z - z), dt);
    if (u < 1) return;
    this.climbStage = 0;
    this.base = this.y;
    this.gA = 0;
    this.gR = 0;
    this.vy = 0;
    this.onGround = true;
    this.dirty = true;
    this.wp++;
    restPose(this.pose);
    this.dropPlan();
  }

  /**
   * A plan under way when a climb began froze during it, and was begun from below the edge: it is dropped and begun
   * afresh from where the climb ended (or stopped).
   */
  private dropPlan(): void {
    if (!this.planner?.busy) return;
    this.planner.cancel();
    this.replan = true;
  }

  /**
   * The ground changed under the climb: it stops where it is and settles as after any change (under gravity onto what
   * is there), then plans again. The pose is not snapped: its pitch and arms ease back to rest over muleClimbEase.
   */
  private stopClimb(): void {
    this.climbStage = 0;
    this.pose.along = 0;
    this.pose.lift = 0;
    this.easeLeft = G.muleClimbEase;
    this.onGround = false;
    this.vy = 0;
    this.tracks.halt();
    this.planned = false;
    this.replan = true;
    this.dropPlan();
  }

  /** Eases a stopped climb's pitch and arms toward rest, evenly over what is left of muleClimbEase. */
  private ease(dt: number): void {
    if (dt >= this.easeLeft) {
      this.easeLeft = 0;
      restPose(this.pose);
      return;
    }
    const k = dt / this.easeLeft;
    this.pose.pitch -= this.pose.pitch * k;
    this.pose.arm += (ARM_FOLD - this.pose.arm) * k;
    this.easeLeft -= dt;
  }

  /**
   * Takes the finished plan's route; the waypoints it has driven past since the plan began are skipped. A climb being
   * lined up or looked at goes on when the new route takes the same climb from here (start and end within
   * mulePathReach): it drives on from that leg. Another route drops it (a plan begun before it can end meanwhile, and
   * the stage must not be left over from a leg the route no longer has): on the new route it lines up afresh.
   */
  private take(p: PathPlanner): void {
    this.route = p.swap(this.route);
    // Reversing out of a narrow place goes on along the new route (cramped re-keys it to the new waypoint).
    const cramp = this.crampOn;
    this.endManoeuvre();
    this.crampOn = cramp;
    this.planned = true;
    this.sincePlan = 0;
    this.blocked = 0;
    // Its closing is measured toward the new route's waypoints: what it moved away on the old one is not owed on this,
    // but for the way it backed up (three-point turns) since it last made progress, which it must make up again. So
    // driving back over that ground is never progress, and a stuck spot still runs out of back-ups (muleBackUps).
    this.gain = 0 - Math.min(this.backed, Math.max(0, -this.gain));
    this.replanned = true;
    this.wp = 0;
    const r = this.route;
    if (this.climbStage !== 0) {
      const i = this.sameClimb(r);
      if (i >= 0) {
        // Its leg as the new route has it; a look under way facing another way (by up to mulePathReach) turns again.
        this.wp = i;
        const ax = i > 0 ? r.x[i - 1] : r.sx, az = i > 0 ? r.z[i - 1] : r.sz;
        if (this.climbStage === CHECK && Math.atan2(-(r.x[i] - ax), -(r.z[i] - az)) !== this.heading) this.climbStage = ALIGN;
        this.fromX = ax;
        this.fromZ = az;
        this.toX = r.x[i];
        this.toZ = r.z[i];
        return;
      }
      this.climbStage = 0;
    }
    while (this.wp + 1 < r.length && r.kind[this.wp] === WALK && r.kind[this.wp + 1] === WALK
      && Math.hypot(r.x[this.wp + 1] - this.x, r.z[this.wp + 1] - this.z) < Math.hypot(r.x[this.wp + 1] - r.x[this.wp], r.z[this.wp + 1] - r.z[this.wp])) this.wp++;
  }

  /**
   * The waypoint the leg being lined up (fromX, fromZ to toX, toZ) comes to on route r: a climb leg starting within
   * mulePathReach of its start and of where the mule stands, and ending within it of its end; −1 when there is none.
   */
  private sameClimb(r: Route): number {
    const reach = G.mulePathReach;
    for (let i = 0; i < r.length; i++) {
      if (r.kind[i] === WALK) continue;
      const ax = i > 0 ? r.x[i - 1] : r.sx, az = i > 0 ? r.z[i - 1] : r.sz;
      if (Math.hypot(ax - this.fromX, az - this.fromZ) <= reach && Math.hypot(ax - this.x, az - this.z) <= reach
        && Math.hypot(r.x[i] - this.toX, r.z[i] - this.toZ) <= reach) return i;
    }
    return -1;
  }

  /** The ground changed while searching or escaping: firm under the centre again, it stops; else a search starts over. */
  private recheck(s: Solidity): void {
    const firm = this.firm(s, this.x, this.z);
    if (this.out) return;
    this.rethink = false;
    if (firm) {
      this.searching = false;
      this.escaping = false;
      this.dirty = true;
    } else if (this.searching) {
      this.searchRing = 1;
      this.searchSpot = 0;
      this.searched = 0;
    }
  }

  /**
   * Whether the ground under (x, z) itself, not the nearest grid column, is at most muleStep below where it settled
   * last: one column, not remembered (false when out of budget).
   */
  private firm(s: Solidity, x: number, z: number): boolean {
    const floor = this.shallow();
    if (!this.afford(scanCost(this.y, floor))) return false;
    return surface(s, x, z, topCell(this.y), bottomCell(floor)) >= this.base - G.muleStep - EPS;
  }

  /**
   * Goes on looking for the nearest spot within muleEscape, in rings outward, where the footprint (facing as it is) is
   * passable from here and rests within muleStep of its height: up to muleEscapeBudget spots this step (fewer if the
   * call budget runs out), at most muleEscapeSamples in all. Found, it starts escaping there; none, it gives up so the
   * next settle lets it fall.
   */
  private searchSome(s: Solidity): void {
    let budget = G.muleEscapeBudget;
    for (; this.searchRing * G.muleEscapeRing <= G.muleEscape + 1e-9; this.searchRing++, this.searchSpot = 0) {
      const r = this.searchRing * G.muleEscapeRing;
      const count = Math.max(G.muleEscapeRingMin, Math.ceil((2 * Math.PI * r) / G.muleEscapeArc));
      for (; this.searchSpot < count; this.searchSpot++) {
        if (budget <= 0) return;
        if (this.searched >= G.muleEscapeSamples) break;
        // Starting ahead, then alternately either side.
        const k = this.searchSpot;
        const a = this.heading + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * ((2 * Math.PI) / count);
        const x = this.x - Math.sin(a) * r, z = this.z - Math.cos(a) * r;
        const ok = this.passable(s, x, z, this.heading) && this.firm(s, x, z);
        if (this.out) return;
        budget--;
        this.searched++;
        if (ok) {
          this.searching = false;
          this.escaping = true;
          this.escapeX = x;
          this.escapeZ = z;
          // Its time to get there, and to turn on the spot to face it first (mule tracks design, 2).
          this.escapeLeft = G.muleEscapeTime + Math.abs(turn(a - this.heading)) / turnRate(this.load());
          this.escapeDriven = 0;
          this.steer = NaN;
          this.retry = 0;
          this.sweep = 0;
          return;
        }
      }
      if (this.searched >= G.muleEscapeSamples) break;
    }
    this.searching = false;
    this.giveUp = true;
    this.dirty = true;
  }

  /**
   * Ground-bound: rest on the surface, follow it down a step, move up out of rock, or fall. It scans the ground only as
   * deep as matters (see shallow) unless it falls. Cut short by the budget, it stays dirty and goes on next step.
   */
  private settle(s: Solidity, dt: number, gravity: number): void {
    const deep = !this.onGround || this.giveUp || !Number.isFinite(this.base);
    const fall = Math.max(G.muleDown, (this.vy + gravity * dt) * dt + 0.1);
    const floor = deep ? this.y - fall : this.shallow();
    let g = this.rest(s, this.x, this.z, this.heading, this.y, floor);
    if (this.out) return;
    if (g !== Infinity && g !== -Infinity && g >= this.y) {
      const ok = this.clear(s, this.x, this.z, this.heading, g);
      if (this.out) return;
      if (!ok) g = Infinity;
    }
    if (g === Infinity) {
      // Inside rock: the first footprint above with ground to rest on and room for the body, as the player unsticks.
      for (; this.lift * LIFT <= G.muleUnstickMax + 1e-9; this.lift++) {
        const y = this.y + this.lift * LIFT, r = this.rest(s, this.x, this.z, this.heading, y, y - G.muleDown);
        if (this.out) return;
        if (r !== Infinity && r !== -Infinity) {
          const ok = this.clear(s, this.x, this.z, this.heading, r);
          if (this.out) return;
          if (ok) {
            this.lift = 1;
            this.buried = false;
            this.dirty = false;
            this.rested(r);
            return;
          }
        }
      }
      this.lift = 1;
      this.vy = 0;
      this.buried = true;
      this.onGround = true;
      this.dirty = false;
      return;
    }
    this.buried = false;
    if (this.escaping || this.searching) {
      // Holding on over the hole: it may climb, never sink.
      if (g !== -Infinity && g > this.y) this.y = g;
      this.dirty = false;
      return;
    }
    // The ground under its middle was dug away: look for firm ground nearby to drive to rather than drop in.
    const c = this.h[CENTRE];
    if (this.dirty && this.onGround && !this.giveUp && !(c >= this.base - G.muleStep - EPS)) {
      // A climb being lined up is dropped (a guard: the change under it has already dropped it): it drives elsewhere.
      this.climbStage = 0;
      this.searching = true;
      this.endManoeuvre();
      this.searchRing = 1;
      this.searchSpot = 0;
      this.searched = 0;
      this.dirty = false;
      return;
    }
    if (!deep && g === -Infinity) {
      // Nothing in the shallow scan (it moved off an edge while holding on): look deeper next step.
      this.onGround = false;
      return;
    }
    this.giveUp = false;
    this.dirty = false;
    if (g !== -Infinity && (g >= this.y || (this.onGround && this.y - g <= G.muleStep + EPS))) {
      this.rested(g);
      return;
    }
    this.onGround = false;
    this.used = true;
    this.vy += gravity * dt;
    const y = this.y - this.vy * dt;
    if (g !== -Infinity && y <= g) this.rested(g);
    else this.y = y;
  }

  /** Comes to rest at g on the footprint just sampled. */
  private rested(g: number): void {
    this.y = g;
    this.base = level(this.h[CENTRE], g);
    this.vy = 0;
    this.onGround = true;
    this.tilt(g);
    this.gA = this.checkA;
    this.gR = this.checkR;
  }

  private progress(): void {
    this.gain = 0;
    this.stall = 0;
    this.blocked = 0;
    this.replanned = false;
    this.stuck = false;
    this.leg = G.muleFlip;
    this.nextFlip = G.muleFlip;
    this.backUps = 0;
    this.backed = 0;
    this.steepSeen = false;
  }

  /**
   * For drawing it tilted: the ground's rise, m, from the middle of the footprint's back edge to the middle of its front
   * edge, searched from muleStep above the body down to what its steepest slope and a step span; an edge with no ground
   * there (or in rock) counts as level with the body.
   */
  rise(s: Solidity): number {
    const fx = -Math.sin(this.heading), fz = -Math.cos(this.heading), floor = this.y - G.muleLength * MAX_SLOPE - G.muleStep;
    const t = topCell(this.y), bt = bottomCell(floor);
    const f = surface(s, this.x + fx * HALF_L, this.z + fz * HALF_L, t, bt);
    const b = surface(s, this.x - fx * HALF_L, this.z - fz * HALF_L, t, bt);
    const at = (h: number) => (Number.isFinite(h) ? Math.min(h, this.y) : this.y);
    return at(f) - at(b);
  }

  toggle(): MuleMode {
    this.mode = this.mode === 'follow' ? 'stay' : 'follow';
    this.endManoeuvre();
    // Staying, it never jumps by itself (mule jets design, 1): a look it started stops; one you asked for goes on.
    if (this.jets.looking && this.jets.auto) this.jets.stop();
    // Staying it plans nothing; following again it plans afresh (mule path design, 2).
    this.planner?.cancel();
    if (this.climbStage !== CLIMB) this.climbStage = 0;
    this.planned = false;
    this.replan = true;
    return this.mode;
  }

  near(p: Vec3, reach: number): boolean {
    return Math.hypot(p.x - this.x, p.y - this.y, p.z - this.z) <= reach;
  }

  toJSON(): { v: 1; x: number; y: number; z: number; heading: number; mode: MuleMode; cargo: unknown; jets: number; jetWait: number; tipped?: number; kind?: MuleKind } {
    // Mid-jump it is saved where it lands, facing the way it jumped (mule jets design, 5).
    const f = this.jets.flight;
    return {
      v: 1, x: f ? f.x1 : this.x, y: f ? f.y1 : this.y, z: f ? f.z1 : this.z, heading: f ? f.h1 : this.heading, mode: this.mode,
      cargo: this.cargo.toJSON(), jets: this.jets.tier, jetWait: this.jets.wait, ...(this.tipped ? { tipped: this.tipped } : {}), ...(this.kind === 'machine' ? {} : { kind: this.kind }),
    };
  }

  /** A new mule as you have it for now: fitted with jets (mule jets design, 4). */
  static fitted(x: number, y: number, z: number): Mule {
    const m = new Mule(x, y, z);
    m.jets.tier = MULE_JETS_FITTED;
    return m;
  }

  static fromJSON(j: unknown): Mule {
    const o = j as Record<string, unknown> | null;
    const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    if (!o || typeof o !== 'object' || o.v !== 1 || !num(o.x) || !num(o.y) || !num(o.z) || !num(o.heading)
      || (o.mode !== 'follow' && o.mode !== 'stay')) throw new Error('Mule is corrupt');
    // A record from before jets is the mule you have: fitted for now (mule jets design, 4 and 5).
    const jets = o.jets === undefined ? MULE_JETS_FITTED : o.jets, wait = o.jetWait === undefined ? 0 : o.jetWait;
    if (!num(jets) || !Number.isInteger(jets) || jets < 0 || jets > MAX_MULE_JETS || !num(wait) || wait < 0) throw new Error('Mule is corrupt');
    const cargo = Cargo.fromJSON(o.cargo);
    // One from before there were others is a machine.
    const kind = o.kind === undefined ? 'machine' : MULE_KINDS.find((k) => k === o.kind);
    if (!kind || cargo.limitKg !== MULES[kind].kg) throw new Error('Mule is corrupt');
    const m = new Mule(o.x, o.y, o.z, kind);
    m.heading = o.heading;
    m.mode = o.mode;
    m.jets.tier = jets;
    m.jets.wait = Math.min(wait, J.cooldown);
    // Older records have none: it stands.
    if (o.tipped === 1 || o.tipped === -1) m.tipped = o.tipped;
    for (const st of cargo.stacks) m.cargo.stacks.push(st);
    return m;
  }
}
