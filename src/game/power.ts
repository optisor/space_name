// The power solver (mines design, stage 2): pure, no world and no Three.js.
// Wires group nodes into networks; users join the nearest node in reach; a shortage
// switches off the users furthest along the wires first; batteries fill from spare solar.
import { TUNING } from '../data/tuning';

export interface PowerTuning {
  readonly area: number;
  readonly batteryKWh: number;
  readonly batteryKW: number;
}

/**
 * A node: a pole, a lift's socket, a solar array (`kw`, 0 at night) or a battery. A battery never gives when `give` is
 * false and never charges when `take` is false; its `rank` (0 high, 1 normal, 2 low; 1 when left out) orders it among
 * the batteries of its network, for giving and for charging.
 */
export interface PowerNode { id: number; x: number; y: number; z: number; kw?: number; battery?: boolean; give?: boolean; take?: boolean; rank?: 0 | 1 | 2 }
/**
 * A user of a network. A `probe` (a standing lift) takes nothing: it asks only whether it could be served now, as a
 * fixed user in its place along the wires, and is listed in `ready` when it could. A user with a `node` (a lift, wired
 * at its tower's socket) joins exactly that node, at its place, and none other: unjoined when the node is missing.
 */
export interface PowerUser { id: number; x: number; y: number; z: number; kw: number; flexible?: boolean; probe?: boolean; node?: number }
export interface PowerInput {
  nodes: PowerNode[];
  wires: readonly { a: number; b: number }[];
  users: PowerUser[];
  charge: Map<number, number>;
}
export interface PowerNet {
  id: number; inKW: number; usedKW: number; batteryKWh: number; batteryMaxKWh: number;
  /** How many fixed users (lamps, lifts) are off, and their ids. */
  off: number;
  offUsers: number[];
  /** Whether it has a source at all: a solar array (even giving nothing at night) or a battery. */
  source: boolean;
  /** How many users are joined to it, probes included. */
  users: number;
}
export interface PowerResult {
  networks: PowerNet[];
  on: Set<number>;
  /** kW given to each user that was served; every joined flexible user is listed, at 0 when it got nothing. */
  granted: Map<number, number>;
  unjoined: number[];
  /** The probes that could be served now. */
  ready: Set<number>;
  /** Fixed users off and probes not ready on a network whose sources give something now, only not enough. */
  short: Set<number>;
  /** kW each battery node gave (positive) or took (negative) this step; every battery of a listed network, 0 when idle. */
  battery: Map<number, number>;
  /** kW each solar node gave this step: its share (by its kw) of what its network used from solar, charging included. */
  solar: Map<number, number>;
  /** The network id (PowerNet.id) of every node of a listed network. */
  netOf: Map<number, number>;
}

const EPS = 1e-9;
const rankOf = (nd: PowerNode): number => nd.rank ?? 1;

/** One step of `hours`: mutates `input.charge` (battery kWh) and returns who got power. */
export function stepPower(input: PowerInput, hours: number, cfg: PowerTuning = TUNING.power): PowerResult {
  const result: PowerResult = { networks: [], on: new Set(), granted: new Map(), unjoined: [], ready: new Set(), short: new Set(), battery: new Map(), solar: new Map(), netOf: new Map() };
  const h = hours > 0 ? hours : 1e-9;

  // Nodes in id order, so "in node id order" and "lower id wins" fall out of the index.
  const nodes = input.nodes.slice().sort((p, q) => p.id - q.id);
  const n = nodes.length;
  const index = new Map<number, number>();
  for (let i = 0; i < n; i++) index.set(nodes[i].id, i);

  // Networks: union-find over the wires.
  const parent = new Array<number>(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i: number): number => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const edges: { a: number; b: number; len: number }[] = [];
  for (const w of input.wires) {
    const a = index.get(w.a), b = index.get(w.b);
    if (a === undefined || b === undefined || a === b) continue;
    const len = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y, nodes[a].z - nodes[b].z);
    edges.push({ a, b, len });
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); // the root is the lowest index (lowest id)
  }

  // Sources, and the wire distance from the nearest one (relaxed along the wires).
  const isSource = (i: number): boolean => (nodes[i].kw ?? 0) > 0 || !!nodes[i].battery;
  const dist = new Array<number>(n).fill(Infinity);
  for (let i = 0; i < n; i++) if (isSource(i)) dist[i] = 0;
  for (let pass = 0; pass < n; pass++) {
    let changed = false;
    for (const e of edges) {
      if (dist[e.a] + e.len < dist[e.b]) { dist[e.b] = dist[e.a] + e.len; changed = true; }
      if (dist[e.b] + e.len < dist[e.a]) { dist[e.a] = dist[e.b] + e.len; changed = true; }
    }
    if (!changed) break;
  }

  // Networks with a source: a solar array (even at night) or a battery among their nodes.
  const sourced = new Set<number>();
  for (let i = 0; i < n; i++) if (nodes[i].kw !== undefined || nodes[i].battery) sourced.add(find(i));

  // Joining: a user with its own node takes that one, or none. Every other user takes the nearest node within the area
  // of a network with a source; only with none in reach, the nearest node of any network (so it is counted off there).
  // The lower id wins a tie.
  const reach2 = cfg.area * cfg.area;
  const users = input.users;
  const userNode = new Array<number>(users.length).fill(-1);
  const userDist = new Array<number>(users.length).fill(0);
  for (let u = 0; u < users.length; u++) {
    const own = users[u].node;
    if (own !== undefined) {
      const i = index.get(own);
      if (i === undefined) { result.unjoined.push(users[u].id); continue; }
      userNode[u] = i;
      userDist[u] = dist[i];
      continue;
    }
    let best = -1, bestD2 = Infinity;
    for (const withSource of [true, false]) {
      for (let i = 0; i < n; i++) {
        if (withSource && !sourced.has(find(i))) continue;
        const dx = nodes[i].x - users[u].x, dy = nodes[i].y - users[u].y, dz = nodes[i].z - users[u].z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 <= reach2 && d2 < bestD2 - EPS) { best = i; bestD2 = d2; }
      }
      if (best >= 0) break;
    }
    if (best < 0) { result.unjoined.push(users[u].id); continue; }
    userNode[u] = best;
    userDist[u] = dist[best] + Math.sqrt(bestD2);
  }

  // Group nodes and users by network (the root's index).
  const rootNodes = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    const list = rootNodes.get(r);
    if (list) list.push(i); else rootNodes.set(r, [i]);
  }
  const rootUsers = new Map<number, number[]>();
  for (let u = 0; u < users.length; u++) {
    if (userNode[u] < 0) continue;
    const r = find(userNode[u]);
    const list = rootUsers.get(r);
    if (list) list.push(u); else rootUsers.set(r, [u]);
  }

  // Roots are the lowest index of their network, so ascending root = ascending lowest node id.
  const roots = [...rootNodes.keys()].sort((p, q) => p - q);
  for (const root of roots) {
    const members = rootNodes.get(root)!; // already in id order
    const joined = rootUsers.get(root) ?? [];
    let solar = 0, giveCap = 0, batteries = 0, panels = 0;
    for (const i of members) {
      const nd = nodes[i];
      if (nd.kw !== undefined) panels++;
      if ((nd.kw ?? 0) > 0) solar += nd.kw!;
      if (nd.battery) batteries++;
    }
    // A network with a solar array is listed even at night (kw 0), so the numbers stay the same from day to night.
    if (panels === 0 && batteries === 0 && joined.length === 0) continue;

    // Battery limits for this step.
    const give = new Map<number, number>();
    const kwhOf = (i: number): number => Math.min(cfg.batteryKWh, Math.max(0, input.charge.get(nodes[i].id) ?? 0));
    for (const i of members) {
      if (!nodes[i].battery) continue;
      result.battery.set(nodes[i].id, 0);
      if (nodes[i].give === false) continue;
      const g = Math.min(cfg.batteryKW, kwhOf(i) / h);
      give.set(i, g);
      giveCap += g;
    }

    const net: PowerNet = {
      id: result.networks.length + 1, inKW: solar, usedKW: 0, batteryKWh: 0, batteryMaxKWh: batteries * cfg.batteryKWh, off: 0, offUsers: [],
      source: panels > 0 || batteries > 0, users: joined.length,
    };
    for (const i of members) result.netOf.set(nodes[i].id, net.id);
    const hasSource = solar > 0 || batteries > 0;

    // Fixed users, nearest along the wires first; drop from the far end until the rest fit.
    const fixed = joined.filter((u) => !users[u].flexible && !users[u].probe)
      .sort((p, q) => userDist[p] - userDist[q] || users[p].id - users[q].id);
    let wanted = 0;
    for (const u of fixed) wanted += users[u].kw;
    let kept = hasSource ? fixed.length : 0;
    if (hasSource) {
      while (kept > 0 && wanted > solar + giveCap + EPS) wanted -= users[fixed[--kept]].kw;
    }
    // A probe would be kept when the fixed users nearer along the wires (the lower id first at the same distance) and
    // it fit in what the sources can give now.
    if (solar + giveCap > EPS) {
      for (const u of joined) {
        if (!users[u].probe) continue;
        let before = users[u].kw;
        for (const f of fixed) if (userDist[f] < userDist[u] || (userDist[f] === userDist[u] && users[f].id < users[u].id)) before += users[f].kw;
        result[before <= solar + giveCap + EPS ? 'ready' : 'short'].add(users[u].id);
      }
      for (let k = kept; k < fixed.length; k++) result.short.add(users[fixed[k]].id);
    }
    net.off = fixed.length - kept;
    for (let k = kept; k < fixed.length; k++) net.offUsers.push(users[fixed[k]].id);
    let served = 0;
    for (let k = 0; k < kept; k++) {
      const u = fixed[k];
      served += users[u].kw;
      result.on.add(users[u].id);
      result.granted.set(users[u].id, users[u].kw);
    }
    const fromSolar = Math.min(solar, served);
    const fromBattery = served - fromSolar;
    let solarLeft = solar - fromSolar;
    // Drawn tier by tier, high batteries first: a tier gives all it can before the next gives anything. Within a tier
    // the draw is shared by each battery's give limit.
    let draw = fromBattery;
    for (let rank = 0; rank <= 2 && draw > EPS; rank++) {
      let tierCap = 0;
      for (const [i, g] of give) if (rankOf(nodes[i]) === rank) tierCap += g;
      if (tierCap <= 0) continue;
      const take = Math.min(draw, tierCap);
      for (const [i, g] of give) {
        if (rankOf(nodes[i]) !== rank) continue;
        const share = take * (g / tierCap);
        input.charge.set(nodes[i].id, Math.max(0, kwhOf(i) - share * h));
        result.battery.set(nodes[i].id, share);
      }
      draw -= take;
    }
    net.usedKW = served;

    // Flexible users, in the order given, from solar only.
    for (const u of joined) {
      if (!users[u].flexible || users[u].probe) continue;
      if (!hasSource) { result.granted.set(users[u].id, 0); continue; }
      const g = Math.min(users[u].kw, solarLeft);
      solarLeft -= g;
      result.granted.set(users[u].id, g);
      net.usedKW += g;
      if (g > 0) result.on.add(users[u].id);
    }

    // Batteries fill from what solar is left, high ones first, then in id order.
    for (let rank = 0; rank <= 2; rank++) {
      for (const i of members) {
        const nd = nodes[i];
        if (!nd.battery || nd.take === false || rankOf(nd) !== rank) continue;
        const kwh = kwhOf(i);
        const take = Math.min(cfg.batteryKW, (cfg.batteryKWh - kwh) / h, solarLeft);
        if (take > 0) {
          solarLeft -= take;
          input.charge.set(nd.id, Math.min(cfg.batteryKWh, kwh + take * h));
          result.battery.set(nd.id, -take);
        }
      }
    }
    for (const i of members) if (nodes[i].battery) net.batteryKWh += kwhOf(i);

    // Each panel's share, by its kW, of the solar used.
    const usedSolar = solar - solarLeft;
    for (const i of members) {
      const kw = nodes[i].kw;
      if (kw === undefined) continue;
      result.solar.set(nodes[i].id, solar > 0 && kw > 0 ? (usedSolar * kw) / solar : 0);
    }

    result.networks.push(net);
  }
  return result;
}
