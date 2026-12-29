import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import { MAPS, RING, ROOMS, type Side } from '../data/station';
import { TUNING } from '../data/tuning';
import { PICTURES, ROOM_WALLS, WALL_WORLDS, WORLD_IDS, type WallPart, type WallWorld } from '../data/walls';
import { HALL } from './bayPlan';
import { CHUNK, nameBoard, streetWindows, type StationModel } from './stationModel';
import { DOORWAYS, FAR, inRoom, inward, MID, NEAR, ringFrame, ROUND, wrap, type ZoneId } from './stationPlan';
import { col, lifeMat, LOOKS, type Look, type Sort } from './wallLife';
import { FLOORS, SCENES, VERT, VERT_UP } from './wallShaders';

const W = TUNING.stationWalls;
/** How high the street's pictures begin and end: over its rail, under the pipes. */
const Y0 = 1.16, Y1 = 3.66;

/** A stretch of the street's wall with nothing on it. */
export interface Span { side: Side; x0: number; x1: number }
export function streetSpans(): Span[] {
  const out: Span[] = [], end = ROUND / 2, windows = streetWindows();
  for (const side of ['near', 'far'] as const) {
    const cut: [number, number][] = [], no = (s: number, half: number) => {
      for (const k of [-ROUND, 0, ROUND]) cut.push([s + k - half, s + k + half]);
    };
    for (const d of [...DOORWAYS, ...windows, ...MAPS]) if (d.side === side) no(d.s, 1.95);
    // The posts.
    for (let x = -144; x <= 144; x += 6) no(x, 0.24);
    let x = -end;
    for (const [a, b] of cut.sort((p, q) => p[0] - q[0])) {
      if (a > end) break;
      if (a - x > 0.7) out.push({ side, x0: x, x1: a });
      x = Math.max(x, b);
    }
    if (end - x > 0.7) out.push({ side, x0: x, x1: end });
  }
  return out;
}

// ---------- the sheets the pictures are on ----------

/** A sheet of `nx` pieces; `at` gives for a corner (0 to 1 both ways) its place, and what the shader is told of it. */
function sheet(nx: number, at: (i: number, k: number) => { p: readonly [number, number, number]; a: readonly [number, number, number, number] }): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, nx, 1), p = g.attributes.position, a = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const c = at(p.getX(i) + 0.5, p.getY(i) + 0.5);
    p.setXYZ(i, ...c.p);
    a.set(c.a, i * 4);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g.setAttribute('aAt', new THREE.BufferAttribute(a, 4));
  return g;
}
/** How the picture lies on a sheet: `size` 3 shows everything three times as large, `foot` m of it is at `y`. */
interface Lie { size: number; y: number; foot: number }
const PLAIN: Lie = { size: 1, y: 0, foot: 0 }, GREAT: Lie = { size: 3, y: 1.2, foot: 0.75 };
const pieces = (m: number) => Math.max(1, Math.ceil(m / 0.8));
/** On a wall along the street that faces +z (`n` 1) or −z; bent with the ring, or level with its place `level`. */
const along = (x0: number, x1: number, y0: number, y1: number, z: number, n: 1 | -1, level: number | null, lie = PLAIN) => sheet(level === null ? pieces(x1 - x0) : 1, (i, k) => {
  const x = x0 + i * (x1 - x0), y = y0 + k * (y1 - y0), f = level === null ? ringFrame(x, 0, 1) : ringFrame(level, x - level, 0);
  return { p: [f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z], a: [f.a, n, x / lie.size, lie.foot + (y - lie.y) / lie.size] };
});
/** On a wall across the street, at x, on the side `q` of its room. */
const across = (level: number, x: number, z0: number, z1: number, y0: number, y1: number, q: number, lie = PLAIN) => sheet(1, (i, k) => {
  const z = z0 + i * (z1 - z0), y = y0 + k * (y1 - y0), f = ringFrame(level, x - level, 0);
  return { p: [f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z], a: [f.a, q * 2, z / lie.size, lie.foot + (y - lie.y) / lie.size] };
});
/** Over the street, or on its floor. */
const flat = (x0: number, x1: number, z0: number, z1: number, y: number) => sheet(pieces(x1 - x0), (i, k) => {
  const x = x0 + i * (x1 - x0), f = ringFrame(x, 0, 1);
  return { p: [f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z0 + k * (z1 - z0)], a: [f.a, 1, x, y] };
});

function roomSheet(id: string, p: WallPart): THREE.BufferGeometry {
  const r = ROOMS.find((k) => k.id === id)!, off = 0.03;
  if (p.on === 'front') return along(r.s + p.from, r.s + p.to, p.y0, p.y1, inRoom(r, 0, off).z, inward(r.side), r.s);
  // Left and right as one comes in: a near room is entered towards −z.
  const q = (p.on === 'left') === (r.side === 'near') ? -1 : 1, a = inRoom(r, 0, p.from).z, b = inRoom(r, 0, p.to).z;
  return across(r.s, r.s + q * (r.w / 2 - off), Math.min(a, b), Math.max(a, b), p.y0, p.y1, q);
}
/** The hall's great walls: beside the street's door, and over the racks. */
const hallSheets = (): THREE.BufferGeometry[] => [
  ...[[-31.6, -2.4], [2.4, 31.6]].map(([a, b]) => along(a, b, 1.2, 10.2, HALL.z1 - 0.05, -1, 0, GREAT)),
  ...[-1, 1].map((q) => across(0, q * (HALL.x - 0.05), HALL.z0 + 1, HALL.z1 - 0.3, 4.6, 10.2, q, GREAT)),
];

// ---------- one world ----------

type Shared = Record<'uT' | 't' | 'night' | 'dusk', THREE.IUniform>;
const STRETCHES = Math.round(ROUND / CHUNK), LONG = ROUND / STRETCHES, LAMPS = 40;
const stretchOf = (x: number): number => Math.min(STRETCHES - 1, Math.max(0, Math.floor((x + ROUND / 2) / LONG)));
const MODES = { float: 0, fish: 1, wings: 2, jelly: 3 } as const;

class World {
  readonly root = new THREE.Group();
  readonly share = { value: 0 };
  /** 1 while another world grows over this one: then `share` is that one's. */
  readonly old = { value: 0 };
  /** Its shaders are made: it can be shown without a halt. */
  ready = false;
  private readonly stretches: THREE.Group[] = Array.from({ length: STRETCHES }, () => new THREE.Group());
  private readonly rooms = new Map<ZoneId, THREE.Mesh>();
  private readonly life: { s: Sort; m: THREE.InstancedMesh; ph: THREE.InstancedBufferAttribute; at: Float32Array }[] = [];
  private readonly edge = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
  private readonly look: Look;

  constructor(readonly id: WallWorld, private readonly shared: Shared, spans: readonly Span[]) {
    const look = (this.look = LOOKS[id]()), u = { ...shared, share: this.share, old: this.old };
    const mat = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });
    const wall = mat(VERT, SCENES[id][0]), over = mat(VERT_UP, SCENES[id][1]), floor = mat(VERT_UP, FLOORS[id].replace('MIDZ', MID.toFixed(2)), { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const join = (g: THREE.BufferGeometry[], m: THREE.Material, to: THREE.Object3D) => {
      if (!g.length) return null;
      const o = new THREE.Mesh(mergeGeometries(g)!, m);
      for (const k of g) k.dispose();
      o.matrixAutoUpdate = false;
      to.add(o);
      return o;
    };
    const rnd = mulberry32(77), grown = look.grow.map((g) => lifeMat(u, 0, g.sway)), bay = ROUND / LAMPS;
    this.stretches.forEach((to, n) => {
      const x0 = -ROUND / 2 + n * LONG, here = spans.filter((s) => stretchOf((s.x0 + s.x1) / 2) === n), rims: THREE.BufferGeometry[] = [];
      join(here.map((s) => along(s.x0, s.x1, Y0, Y1, zOf(s, 0.035), out(s), null)), wall, to);
      for (const s of here) for (const [a, b, c, d] of [[s.x0, s.x1, Y0 - 0.03, Y0], [s.x0, s.x1, Y1, Y1 + 0.03], [s.x0 - 0.03, s.x0, Y0, Y1], [s.x1, s.x1 + 0.03, Y0, Y1]]) rims.push(along(a, b, c, d, zOf(s, 0.039), out(s), null));
      join(rims, this.edge, to);
      join([flat(x0, x0 + LONG, NEAR, FAR, 0.022)], floor, to);
      // The ceiling between its beams.
      const roof: THREE.BufferGeometry[] = [];
      for (let k = 0; k < LAMPS; k++) {
        const a = wrap(k * bay), from = a + 0.14, mid = a + bay / 2;
        if (stretchOf(mid) === n) roof.push(flat(from, mid - 0.3, MID - 3.3, MID + 3.3, 3.955), flat(mid + 0.3, a + bay - 0.14, MID - 3.3, MID + 3.3, 3.955));
      }
      join(roof, over, to);
      look.grow.forEach((g, i) => {
        const at = this.places(here, g, rnd);
        if (!at.length) return;
        const m = new THREE.InstancedMesh(g.geo.clone(), grown[i], at.length);
        at.forEach((k, j) => m.setMatrixAt(j, k));
        m.geometry.setAttribute('aPh', new THREE.InstancedBufferAttribute(Float32Array.from(at, () => rnd() * 9), 1));
        to.add(m);
      });
      this.root.add(to);
    });
    for (const g of look.grow) g.geo.dispose();
    for (const [room, parts] of Object.entries(ROOM_WALLS)) this.rooms.set(room as ZoneId, join(parts.map((p) => roomSheet(room, p)), wall, this.root)!);
    this.rooms.set('bay', join(hallSheets(), wall, this.root)!);
    for (const s of look.life) this.life.push(this.creatures(s, u, rnd));
  }

  /** Where one kind of thing grows along some stretches of wall: more of it near their ends. */
  private places(spans: readonly Span[], g: Look['grow'][number], rnd: () => number): THREE.Matrix4[] {
    const at: THREE.Matrix4[] = [], q = new THREE.Matrix4();
    for (const s of spans) {
      const w = s.x1 - s.x0, n = Math.max(1, Math.round(w / (g.every * 1.5)));
      for (let i = 0; i < n; i++) {
        const e = rnd() ** 2 / 2, x = s.x0 + 0.15 + (w - 0.3) * (i % 2 ? 1 - e : e), y = g.at === 'foot' ? 1.1 + rnd() * 0.05 : 3.72, k = g.size[0] + rnd() * (g.size[1] - g.size[0]), f = ringFrame(x, 0, 1);
        const m = new THREE.Matrix4().makeRotationZ(f.a).setPosition(f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, zOf(s, 0.03));
        at.push(m.multiply(q.makeRotationY((s.side === 'near' ? 0 : Math.PI) + (rnd() - 0.5) * 0.5)).multiply(q.makeScale(k, k, k)));
      }
    }
    return at;
  }

  private creatures(s: Sort, u: Record<string, THREE.IUniform>, rnd: () => number): World['life'][number] {
    const at = new Float32Array(s.n * 6), herd = s.flock ?? 1, geo = s.geo, ph = new THREE.InstancedBufferAttribute(new Float32Array(s.n), 1), within = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    let c = [0, 0, 0, 1];
    for (let i = 0; i < s.n; i++) {
      if (i % herd === 0) c = [rnd() * ROUND, s.y[0] + rnd() * (s.y[1] - s.y[0]), (rnd() * 2 - 1) * s.lane, rnd() < 0.5 ? -1 : 1];
      const j = herd > 1 ? 1 : 0;
      at.set([c[0] + j * (rnd() - 0.5) * herd * 0.22, within(c[1] + j * (rnd() - 0.5) * 0.7, ...s.y), within(c[2] + j * (rnd() - 0.5) * 0.9, -s.lane, s.lane), c[3], s.size[0] + rnd() * (s.size[1] - s.size[0]), rnd() * 9], i * 6);
    }
    geo.setAttribute('aPh', ph);
    const m = new THREE.InstancedMesh(geo, lifeMat(u, MODES[s.move], 0, s.beat ?? 1), s.n);
    m.frustumCulled = false;
    m.count = 0;
    this.root.add(m);
    return { s, m, ph, at };
  }

  /** Draws what can be seen from a place, as `StationModel.sight` does, and moves the creatures there. */
  step(zone: ZoneId, x: number, time: number): void {
    const night = this.shared.night.value as number, street = zone === 'street', far = street ? 36 : 24, near = (s: number) => Math.abs(wrap(s - x));
    this.edge.color.copy(col(this.look.edge[0])).lerp(col(this.look.edge[1]), night);
    this.stretches.forEach((g, i) => (g.visible = near(-ROUND / 2 + (i + 0.5) * LONG) < LONG / 2 + (street ? 36 : 26)));
    for (const [id, m] of this.rooms) m.visible = id === zone || near(DOORWAYS.find((d) => d.zone === id)!.s) < far;
    for (const { s, m, ph, at } of this.life) {
      // Those of the day leave before those of the night come.
      const on = s.when === 'day' ? 1 - Math.min(1, night * 2) : Math.max(0, night * 2 - 1);
      m.visible = on > 0.01;
      if (!m.visible) continue;
      const wild = s.move === 'wings' && (s.beat ?? 0) > 5 && !s.flock ? 1 : 0.35;
      let n = 0;
      for (let i = 0; i < at.length; i += 6) {
        const d = at[i + 3], h = at[i + 5], px = wrap(at[i] + d * s.speed * time + wild * Math.sin(time * 0.7 + h));
        if (near(px) > far + 2) continue;
        const py = at[i + 1] + 0.1 * Math.sin(time * 0.6 + h) + wild * 0.12 * Math.sin(time * 1.7 + h * 2), pz = MID + at[i + 2] + wild * 0.35 * Math.sin(time * 0.45 + h);
        F = ringFrame(px, 0, 1, F);
        M.makeRotationZ(F.a).setPosition(F.x - Math.sin(F.a) * py, F.y + Math.cos(F.a) * py, pz);
        const turn = s.move === 'jelly' || s.move === 'float' ? h : (d > 0 ? 0 : Math.PI) - d * wild * 0.35 * Math.cos(time * 0.45 + h), k = at[i + 4] * on;
        m.setMatrixAt(n, M.multiply(Q.makeRotationFromEuler(E.set(0, turn, s.move === 'fish' ? 0.1 * Math.sin(time + h) : 0))).multiply(Q.makeScale(k, k, k)));
        ph.array[n++] = h;
      }
      m.count = n;
      m.instanceMatrix.needsUpdate = ph.needsUpdate = true;
    }
  }
}
let F = { a: 0, x: 0, y: 0 };
const M = new THREE.Matrix4(), Q = new THREE.Matrix4(), E = new THREE.Euler();
const out = (s: Span): 1 | -1 => (s.side === 'near' ? 1 : -1);
const zOf = (s: Span, off: number): number => (s.side === 'near' ? NEAR + off : FAR - off);

/** One noise for all: smooth between its points by the shaders' own hand. */
function noise(): THREE.DataTexture {
  const rnd = mulberry32(4), t = new THREE.DataTexture(new Uint8Array(256 * 256 * 4).map(() => Math.floor(rnd() * 256)), 256, 256);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** The station's living walls (station walls design): the world on them now, and the one that grows over it. */
export class StationWalls {
  readonly root = new THREE.Group();
  private readonly shared: Shared = { uT: { value: noise() }, t: { value: 0 }, night: { value: 0 }, dusk: { value: 0 } };
  private readonly worlds = new Map<WallWorld, World>();
  private readonly spans = streetSpans();
  private now: World | null = null;
  private next: World | null = null;
  private rate = 1;
  private dark = -1;
  private readonly things = new THREE.Color();
  private readonly lamps = new THREE.Color();
  private readonly tone = new THREE.Color();

  constructor(private readonly model: StationModel) {
    this.pictures();
  }

  /** Builds a world and has its shaders made, off to the side; it is shown once they are. */
  private make(id: WallWorld, r: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): World {
    let w = this.worlds.get(id);
    if (!w) {
      const made = (w = new World(id, this.shared, this.spans));
      this.worlds.set(id, made);
      r.compileAsync(made.root, camera, scene).catch((e: unknown) => console.warn(`The walls' shaders were not made ready: ${e instanceof Error ? e.message : String(e)}`)).then(() => (made.ready = true));
    }
    return w;
  }
  /** Makes the next world that is not there yet: one at a time, so that no frame waits for all. True once all are there. */
  prepare(r: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): boolean {
    if ([...this.worlds.values()].some((w) => !w.ready)) return false;
    const id = WORLD_IDS.find((k) => !this.worlds.has(k));
    if (id) this.make(id, r, camera, scene);
    return !id;
  }

  /** The world that should be on the walls: at once (`how` null, you were away), or growing over the old one. */
  show(id: WallWorld, how: 'dawn' | 'paid' | null, r: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): void {
    if ((this.next ?? this.now)?.id === id) {
      if (!how && this.next?.ready) this.settle();
      return;
    }
    if (this.next) this.settle();
    const w = this.make(id, r, camera, scene);
    w.share.value = w.old.value = 0;
    this.next = w;
    this.rate = 1 / W.fade[this.now && how ? how : 'first'];
    if (!how && w.ready) this.settle();
  }
  private settle(): void {
    const w = this.next;
    if (!w) return;
    if (this.now) {
      this.now.root.removeFromParent();
      this.now.old.value = 0;
    }
    if (!w.root.parent) this.root.add(w.root);
    w.share.value = 1;
    this.now = w;
    this.next = null;
  }

  /** A frame: `night` and `dusk` as the hour has them; `s`: the place on the ring. Back comes how dark the lamps are. */
  update(dt: number, time: number, night: number, dusk: number, zone: ZoneId, s: number): { dark: number; tone: THREE.Color } {
    this.shared.t.value = time;
    this.shared.night.value = night;
    this.shared.dusk.value = dusk;
    const n = this.next;
    if (n?.ready) {
      if (!n.root.parent) this.root.add(n.root);
      n.share.value = Math.min(1, n.share.value + dt * this.rate);
      if (this.now) {
        this.now.old.value = 1;
        this.now.share.value = n.share.value;
      }
      if (n.share.value >= 1) this.settle();
    }
    for (const w of [this.now, this.next]) if (w?.root.parent) w.step(zone, s, time);
    // The lamps are the street's, the bay's or a room's: on the way from one to the other they change slowly.
    const to = W.dark[zone === 'street' || zone === 'bay' ? zone : 'room'];
    this.dark = this.dark < 0 ? to : this.dark + (to - this.dark) * (1 - Math.exp(-2.5 * dt));
    const k = this.dark * night, was = this.now ?? this.next;
    if (was) {
      this.tone.setHex(WALL_WORLDS[was.id].night);
      if (this.next && was !== this.next) this.tone.lerp(this.things.setHex(WALL_WORLDS[this.next.id].night), this.next.share.value);
    } else this.tone.setHex(0xffffff);
    this.things.setHex(0xffffff).lerp(this.lamps.copy(this.tone).multiplyScalar(0.42), k);
    this.lamps.copy(this.tone).multiplyScalar(0.75);
    this.model.tint(this.things, this.lamps.lerp(WHITE, 1 - 0.8 * k));
    return { dark: k, tone: this.tone };
  }

  /** The pub's three pictures, each with its world alive in it, whatever is on the walls. */
  private pictures(): void {
    const r = ROOMS.find((k) => k.id === PICTURES.room)!, x = r.s + r.w / 2, P = PICTURES, g = new THREE.Group(), frames: THREE.BufferGeometry[] = [];
    WORLD_IDS.forEach((id, i) => {
      const z = inRoom(r, 0, P.v[i]).z, h = P.w / 2, u = { ...this.shared, share: { value: 1 }, old: { value: 0 } };
      g.add(new THREE.Mesh(across(r.s, x - 0.06, z - h, z + h, P.y0, P.y1, 1, { size: 0.55, y: P.y0, foot: 1.1 }), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: SCENES[id][0], side: THREE.DoubleSide })));
      for (const [a, b, c, d] of [[z - h - 0.07, z + h + 0.07, P.y0 - 0.07, P.y0], [z - h - 0.07, z + h + 0.07, P.y1, P.y1 + 0.07], [z - h - 0.07, z - h, P.y0, P.y1], [z + h, z + h + 0.07, P.y0, P.y1]]) frames.push(across(r.s, x - 0.07, a, b, c, d, 1));
      this.board(g, WALL_WORLDS[id].name, 1.1, r.s, x - 0.05, P.y0 - 0.26, z);
    });
    g.add(new THREE.Mesh(mergeGeometries(frames)!, new THREE.MeshBasicMaterial({ color: 0xc8a040, side: THREE.DoubleSide })));
    this.board(g, `Station walls · ${W.price} cr`, 2.6, r.s, x - 0.05, P.y1 + 0.42, inRoom(r, 0, P.v[1]).z);
    this.bar = g;
    this.root.add(g);
  }
  private bar!: THREE.Group;
  /** Draws the pub's pictures only where they can be seen. */
  sight(zone: ZoneId): void {
    this.bar.visible = zone === PICTURES.room;
  }
  private board(to: THREE.Object3D, text: string, w: number, level: number, x: number, y: number, z: number): void {
    const f = ringFrame(level, x - level, 0), m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 112) / 512), new THREE.MeshBasicMaterial({ map: nameBoard(text, 0xc8a040) }));
    m.position.set(f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z);
    m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), f.a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2));
    to.add(m);
  }
}
const WHITE = new THREE.Color(0xffffff);
