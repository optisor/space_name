import * as THREE from 'three';
import type { Craft } from './licences';
import { drawLicences, LICENCES_M, WALL_M } from './roomWall';
import { mulberry32 } from '../core/random';
import { HOMES } from '../data/homes';
import { CASES, HANGING, MAPS, RING, ROOMS, STREET, type RoomId, type Side } from '../data/station';
import { makePlace, PLACE_IDS } from './look/make';
import { moverOf, tick, type Mover, type Now } from './look/movers';
import { hangSurface, Place, Portraits, shine } from './look/place';
import type { Made } from './look/rooms';
import { streetId } from './look/street';
import { SURFS } from './look/surfaces';
import type { Answer, Ask } from './look/worker';
import { byWall, FAR, HOLO, inRoom, inward, MID, NEAR, PLACES, ringFrame, signAt, wrap, type ZoneId } from './stationPlan';
import { BOARDS, CHUNK, STRETCH, STRETCHES } from './streetPlan';

/**
 * The street, its rooms and the bay as they are drawn (station graphics design): their places come from a worker one by one
 * (`look/`), each with its lamps, its picture of itself and what moves in it; the signs and boards on them are drawn here.
 */
const BRASS = 0xc8a040, V = new THREE.Vector3();

// ---------- signs ----------

function board(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w;
  c.height = h;
  if (g) draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const FONT = "'Work Sans', system-ui, sans-serif", hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function nameBoard(name: string, colour: number): THREE.CanvasTexture {
  return board(512, 112, (g) => {
    g.fillStyle = '#10151f';
    g.fillRect(0, 0, 512, 112);
    g.fillStyle = hex(colour);
    g.fillRect(0, 100, 512, 12);
    g.fillStyle = '#ffe2ae';
    g.font = `700 66px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, 256, 52, 480);
  });
}

/** The ring from above, its places in their colours and where you stand. */
function mapPicture(s: number): THREE.CanvasTexture {
  return board(1024, 640, (g) => {
    const cx = 512, cy = 320, r = 238, at = (x: number, k: number): [number, number] => {
      // The map's own place is at the bottom; more x is to the right of who reads it on the far wall.
      const a = (-(x - s) / RING.r) + Math.PI / 2;
      return [cx + Math.cos(a) * k * -1, cy + Math.sin(a) * k];
    };
    g.fillStyle = '#0e1420';
    g.fillRect(0, 0, 1024, 640);
    g.strokeStyle = '#39445c';
    g.lineWidth = 50;
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.stroke();
    g.strokeStyle = '#566380';
    g.lineWidth = 2;
    for (const k of [r - 25, r + 25]) {
      g.beginPath();
      g.arc(cx, cy, k, 0, 7);
      g.stroke();
    }
    g.textBaseline = 'middle';
    for (const p of PLACES) {
      const near = p.side === 'near', [x, y] = at(p.s, near ? r - 46 : r + 46), [tx, ty] = at(p.s, near ? r - 76 : r + 62);
      g.fillStyle = hex(p.colour);
      g.beginPath();
      g.arc(x, y, 17, 0, 7);
      g.fill();
      g.fillStyle = '#e6edf3';
      g.font = `700 27px ${FONT}`;
      g.textAlign = near ? 'center' : tx < cx - 20 ? 'right' : tx > cx + 20 ? 'left' : 'center';
      g.fillText(p.name, tx, near ? ty - (ty > cy ? 8 : -8) : ty);
    }
    const [x, y] = at(s, r);
    g.fillStyle = '#7ff3ff';
    g.beginPath();
    g.arc(x, y, 15, 0, 7);
    g.fill();
    g.font = `700 26px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('You are here', cx, cy - 6);
    g.strokeStyle = '#7ff3ff';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy + 20);
    g.lineTo(x, y - 20);
    g.stroke();
  });
}

function wayBoard(s: number, dir: 1 | -1): THREE.CanvasTexture {
  const list = signAt(s, dir);
  return board(768, 200, (g) => {
    g.fillStyle = '#10151f';
    g.fillRect(0, 0, 768, 200);
    g.fillStyle = '#ffd27a';
    g.beginPath();
    g.moveTo(60, 30);
    g.lineTo(105, 90);
    g.lineTo(75, 90);
    g.lineTo(75, 165);
    g.lineTo(45, 165);
    g.lineTo(45, 90);
    g.lineTo(15, 90);
    g.fill();
    g.textBaseline = 'middle';
    list.forEach((p, i) => {
      g.textAlign = 'left';
      g.fillStyle = i ? '#c4cbd8' : '#ffffff';
      g.font = `700 50px ${FONT}`;
      g.fillText(p.name, 140, 40 + i * 60, 400);
      g.textAlign = 'right';
      g.fillStyle = '#8f9ab0';
      g.fillText(`${p.m} m`, 745, 40 + i * 60);
    });
  });
}

interface Group { s: number; g: THREE.Group }
/** How much darker or lighter it must get before a place's picture of itself is taken again; and how often light goes round first. */
const CHANGE = 0.07, ROUNDS = 3;

export class StationModel {
  readonly root = new THREE.Group();
  /** The street by stretches, and the rooms and the bay; what is out of sight is not drawn. */
  private readonly stretches: Group[] = [];
  private readonly rooms = new Map<ZoneId, Group>();
  private readonly places = new Map<string, Place>();
  private readonly movers = new Map<string, { move: Mover; g: THREE.Group }>();
  private portraits: Portraits | null = null;
  private readonly streetEnv: { env: THREE.WebGLRenderTarget | null; from: Place | null; lit: number; bounces: number } = { env: null, from: null, lit: -9, bounces: 0 };
  private hungSurfaces = 0;
  private night = -1;
  /** The stars, turned slowly about the ring's middle. */
  readonly sky = new THREE.Group();
  /** Of the workshop: where the shuttle whose parts lie there hangs in light. */
  readonly holo = new THREE.Group();
  /** On the trader's wall: today's prices. */
  readonly prices: { canvas: HTMLCanvasElement; map: THREE.CanvasTexture };
  /** On the wall of your room: what you have done (`roomWall.ts`). */
  readonly wall = document.createElement('canvas');
  readonly wallMap = new THREE.CanvasTexture(this.wall);
  /** The board of licences, on the wall across from it, and the ships' pictures on it. */
  readonly licences = new THREE.CanvasTexture(document.createElement('canvas'));
  private readonly ships = new Map<Craft, HTMLImageElement>();
  private hung = '';
  /** A soft round dark, for what stands on a floor. */
  readonly soft: THREE.Texture;
  private readonly stones = new THREE.Group();
  /** What `dress` was told last: places may come later. */
  private open: ReadonlySet<string> = new Set();
  private tree: 'gardens' | 'school' | null = null;

  constructor() {
    this.soft = board(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      r.addColorStop(0, 'rgba(0,0,0,.62)');
      r.addColorStop(0.55, 'rgba(0,0,0,.4)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    });
    for (let i = 0; i < STRETCHES; i++) this.stretches.push(this.group(wrap((i + 0.5) * STRETCH)));
    this.rooms.set('bay', this.group(0));
    for (const r of ROOMS) this.rooms.set(r.id, this.group(r.s));
    this.streetSigns();
    const canvas = document.createElement('canvas'), of = (id: RoomId) => ROOMS.find((r) => r.id === id)!, g = (id: RoomId) => this.rooms.get(id)!.g;
    canvas.width = 1024;
    canvas.height = 190;
    this.prices = { canvas, map: new THREE.CanvasTexture(canvas) };
    this.prices.map.colorSpace = THREE.SRGBColorSpace;
    this.prices.map.anisotropy = 8;
    const trade = of('trade'), p = inRoom(trade, 0, trade.d - 0.04);
    this.plane(g('trade'), this.prices.map, 7.6, 1.41, p.x, 3.05, p.z, Math.PI, trade.s);
    const bar = of('bar'), low = inRoom(bar, -bar.w / 2 + 0.06, 5);
    this.plane(g('bar'), nameBoard('The Low Orbit', 0xff9a5a), 2.6, 0.57, low.x, 2.6, low.z, Math.PI / 2, bar.s);
    const shop = of('workshop'), h = inRoom(shop, HOLO.u, HOLO.v), f = ringFrame(shop.s, h.x - shop.s, 0);
    this.holo.position.set(f.x - Math.sin(f.a) * 0.62, f.y + Math.cos(f.a) * 0.62, h.z);
    this.holo.rotation.z = f.a;
    g('workshop').add(this.holo);
    this.wallMap.colorSpace = THREE.SRGBColorSpace;
    this.wallMap.anisotropy = 8;
    const own = of('room'), w = inRoom(own, own.w / 2 - 0.04, 3.3), l = inRoom(own, -own.w / 2 + 0.05, 3.3);
    this.plane(g('room'), this.wallMap, WALL_M.w, WALL_M.h, w.x, 1.95, w.z, -Math.PI / 2, own.s, true);
    this.licences.colorSpace = THREE.SRGBColorSpace;
    this.licences.anisotropy = 8;
    this.plane(g('room'), this.licences, LICENCES_M.w, LICENCES_M.h, l.x, 1.98, l.z, Math.PI / 2, own.s, true);
    const library = of('library'), at = ringFrame(library.s, 0, 0);
    this.stones.position.set(at.x, at.y, 0);
    this.stones.rotation.z = at.a;
    g('library').add(this.stones);
    this.stars();
  }
  private group(s: number): Group {
    const g = new THREE.Group();
    this.root.add(g);
    return { s, g };
  }

  // ---------- the places ----------

  /** Has the places made, those of `first` before the others; each is drawn once its shaders are ready. */
  start(r: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene, first: readonly string[]): void {
    this.portraits = new Portraits(r);
    const take = (m: Made) => this.put(m, r, camera, scene), ask = (what: Ask, then: (a: Answer) => void) => {
      const w = new Worker(new URL('./look/worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Answer>) => then(e.data);
      w.onerror = (e) => {
        // Made here, then: a halt is better than no station.
        console.warn(`The station's worker stopped: ${e.message}`);
        w.terminate();
        if (what !== 'surfaces') for (const id of PLACE_IDS) if (!this.places.has(id)) take(makePlace(id));
        this.hungSurfaces = SURFS.length;
      };
      w.postMessage(what);
      return w;
    };
    const drawer = ask('surfaces', (a) => {
      if (!('surface' in a)) return;
      hangSurface(a.surface, a.picture);
      if (++this.hungSurfaces === SURFS.length) drawer.terminate();
    }), builder = ask({ places: true, first }, (a) => {
      if (!('place' in a)) return;
      take(a.place);
      if (this.places.size === PLACE_IDS.length) builder.terminate();
    });
  }
  private put(m: Made, r: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): void {
    if (this.places.has(m.id)) return;
    const p = new Place(m.id, m, this.streetEnv.env && m.id.startsWith('street') ? this.streetEnv.env.texture : this.portraits!.dark), to = this.groupOf(m.id), g = new THREE.Group(), move = moverOf(p, m, g);
    this.places.set(m.id, p);
    p.light(Math.max(0, this.night));
    if (p.street && this.streetEnv.from) p.setEnv(this.streetEnv.env!.texture, this.streetEnv.from);
    if (move) this.movers.set(m.id, { move, g: to });
    g.add(p.group);
    this.dressed(p);
    p.shade(r, m);
    r.compileAsync(g, camera, scene).catch((e: unknown) => console.warn(`The shaders of ${m.id} were not made ready: ${e instanceof Error ? e.message : String(e)}`)).then(() => {
      to.add(g);
      this.shown.add(m.id);
      this.onPlace(m.id);
    });
  }
  private readonly shown = new Set<string>();
  /** A place is there to be drawn. */
  onPlace: (id: string) => void = () => {};
  private groupOf(id: string): THREE.Group {
    return id.startsWith('street') ? this.stretches[Number(id.slice(6))].g : this.rooms.get(id as ZoneId)!.g;
  }
  /** The place you are in at `x`. */
  private idOf(zone: ZoneId, x: number): string {
    return zone === 'street' ? streetId(((Math.floor(x / STRETCH) % STRETCHES) + STRETCHES) % STRETCHES) : zone;
  }
  /** Whether where you stand can be drawn as it should be. */
  ready(zone: ZoneId, x: number): boolean {
    const id = this.idOf(zone, x), p = this.places.get(id);
    return this.hungSurfaces >= SURFS.length && this.shown.has(id) && (p!.street ? this.streetEnv : p!).bounces >= ROUNDS;
  }
  /** The level place whose floor you stand on, or null on the street. */
  floorOf(zone: ZoneId): Place | null {
    return zone === 'street' || !this.shown.has(zone) ? null : this.places.get(zone)!;
  }

  /** A frame: the lamps of the hour, and what moves where you can see it. */
  step(n: Now): void {
    tick(n.t, n.night);
    if (Math.abs(n.night - this.night) > 0.002) {
      this.night = n.night;
      shine(n.night);
      for (const p of this.places.values()) p.light(n.night);
    }
    for (const m of this.movers.values()) if (m.g.visible) m.move(n);
  }

  /** The light on the walls changed: every place takes its picture anew. */
  renew(): void {
    for (const p of [...this.places.values(), this.streetEnv]) p.lit = -9;
  }
  /**
   * Takes the picture of itself of one place that needs it, at most one a frame: that one is all its light from the walls,
   * and what it mirrors. `alone` hides all that is not of a zone, and gives back what shows it again.
   */
  portrait(zone: ZoneId, x: number, scene: THREE.Scene, alone: (zone: ZoneId, s: number) => () => void): void {
    if (this.hungSurfaces < SURFS.length) return;
    const here = this.idOf(zone, x), stale = (id: string) => {
      const p = this.places.get(id), k = p?.street ? this.streetEnv : p;
      return !!k && this.shown.has(id) && this.groupOf(id).visible && (k.bounces < ROUNDS || Math.abs(k.lit - this.night) > CHANGE);
    };
    const street = this.idOf('street', x), id = [here, street, ...this.rooms.keys()].find(stale);
    if (!id) return;
    const p = this.places.get(id)!, k = p.street ? this.streetEnv : p, back = alone(p.street ? 'street' : (id as ZoneId), p.street ? this.stretches[Number(id.slice(6))].s : this.rooms.get(id as ZoneId)!.s), seen = [...this.stretches, ...this.rooms.values()].map((o) => [o.g, o.g.visible] as const);
    for (const [g] of seen) g.visible = false;
    this.groupOf(id).visible = true;
    if (p.street) for (const q of [-1, 1]) this.stretches[(Number(id.slice(6)) + q + STRETCHES) % STRETCHES].g.visible = true;
    const t = this.portraits!.take(p, scene, k);
    for (const [g, was] of seen) g.visible = was;
    back();
    if (p.street) {
      this.streetEnv.from = p;
      for (const o of this.places.values()) if (o.street) o.setEnv(t, p);
    } else p.setEnv(t);
    k.bounces = Math.abs(k.lit - this.night) > CHANGE && k.bounces >= ROUNDS ? ROUNDS - 1 : k.bounces + 1;
    k.lit = this.night;
  }
  /** What people and things in a zone mirror, and how far round the ring it was taken from where they are. */
  envOf(zone: ZoneId, x: number): { map: THREE.Texture | null; turn: number } {
    if (zone !== 'street') return { map: this.places.get(zone)?.env?.texture ?? this.portraits?.dark ?? null, turn: 0 };
    return { map: this.streetEnv.env?.texture ?? this.portraits?.dark ?? null, turn: x / RING.r - (this.streetEnv.from?.angle ?? 0) };
  }
  /** The colour of the light where you are. */
  toneOf(zone: ZoneId, x: number, to: THREE.Color): THREE.Color {
    const p = this.places.get(this.idOf(zone, x));
    return p ? p.tone(to) : to.setHex(0xffffff);
  }

  /** A flat picture on a wall, facing `ry`; `level`: the place it is level with, or null on the street. */
  private plane(to: THREE.Object3D, map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry: number, level: number | null, clear = false): void {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: clear })), f = level === null ? ringFrame(x, 0, 1) : ringFrame(level, x - level, 0);
    m.position.set(f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z);
    m.quaternion.setFromAxisAngle(V.set(0, 0, 1), f.a).multiply(new THREE.Quaternion().setFromAxisAngle(V.set(0, 1, 0), ry));
    to.add(m);
  }

  /** The names over the doors, the maps and the signs that hang over the street. */
  private streetSigns(): void {
    const doors: { s: number; side: Side; colour: number; name: string }[] = [{ s: 0, side: 'near', colour: BRASS, name: 'Bay' }, ...ROOMS];
    this.stretches.forEach(({ s, g }) => {
      const here = (x: number) => Math.abs(wrap(x - s)) < STRETCH / 2, local = (x: number) => s + wrap(x - s), out = (side: Side): 1 | -1 => (side === 'near' ? 1 : -1), face = (side: Side) => (side === 'near' ? NEAR : FAR);
      for (const d of doors) if (here(d.s)) {
        const x = local(d.s), q = out(d.side), z = face(d.side), map = nameBoard(d.name, d.colour), bx = x + RING.door / 2 + 0.5;
        this.plane(g, map, 2.3, 0.5, x, 3.3, z + q * 0.09, q > 0 ? 0 : Math.PI, null);
        // The same across the street's length, for those who walk along it.
        for (const dir of [1, -1] as const) this.plane(g, map, 1.44, 0.4, bx - dir * 0.045, 2.95, z + q * 0.85, (-dir * Math.PI) / 2, null);
      }
      for (const t of STREET) if (t.kind === 'stall' && here(t.u)) {
        const at = byWall(t.side, local(t.u), t.v), q = -inward(t.side);
        this.plane(g, nameBoard(t.goods === 'fruit' ? 'Fruit' : 'Noodles', t.c ?? BRASS), 1.5, 0.33, at.x, 0.5, at.z + q * 0.765, q > 0 ? 0 : Math.PI, null);
      }
      for (const m of MAPS) if (here(m.s)) this.plane(g, mapPicture(m.s), 3.2, 2, local(m.s), 1.7, face(m.side) + out(m.side) * 0.1, m.side === 'near' ? 0 : Math.PI, null);
      for (const h of HANGING) if (here(h)) for (const dir of [1, -1] as const) this.plane(g, wayBoard(h, dir), 2.5, 0.65, local(h) - dir * 0.06, BOARDS.way, MID, (-dir * Math.PI) / 2, null);
    });
  }

  private stars(): void {
    const rnd = mulberry32(5), n = 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - z * z), k = 0.45 + rnd() * 0.75, warm = rnd();
      p.set([q * Math.cos(a) * 700, q * Math.sin(a) * 700, z * 700], i * 3);
      c.set([k, k * (0.9 + warm * 0.08), k * (1.12 - warm * 0.3)], i * 3);
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.sky.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.9, sizeAttenuation: false, vertexColors: true })));
    this.sky.position.set(0, RING.r, 0);
    this.root.add(this.sky);
  }

  /** The licences on the wall of your room; a ship's picture comes onto hers when it has loaded. */
  license(has: readonly Craft[], diploma: boolean, picture: (id: Craft) => string): void {
    const key = `${has} ${diploma}`;
    if (key === this.hung) return;
    this.hung = key;
    const draw = () => {
      drawLicences(this.licences.image as HTMLCanvasElement, has, diploma, this.ships);
      this.licences.needsUpdate = true;
    };
    for (const id of has) {
      const src = this.ships.has(id) ? '' : picture(id);
      if (!src) continue;
      const img = new Image();
      img.onload = () => {
        this.ships.set(id, img);
        if (this.hung === key) draw();
      };
      img.src = src;
    }
    draw();
  }

  /** What changes in the rooms: whose homes are open, where the tree is, and the colours of the stones you found. */
  dress(open: ReadonlySet<string>, tree: 'gardens' | 'school' | null, found: readonly number[]): void {
    this.open = open;
    this.tree = tree;
    for (const p of this.places.values()) this.dressed(p);
    if (this.stones.children.length === Math.min(found.length, CASES.length * 6)) return;
    for (const m of this.stones.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.stones.clear();
    const room = ROOMS.find((r) => r.id === 'library')!;
    found.slice(0, CASES.length * 6).forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.5, metalness: 0.2 })), p = inRoom(room, 6.12 + (i % 2) * 0.36, CASES[Math.floor(i / 6)] - 0.36 + (Math.floor(i / 2) % 3) * 0.36);
      m.position.set(p.x - room.s, 1.1, p.z);
      m.rotation.set(i, i * 2.1, 0);
      this.stones.add(m);
    });
  }

  private dressed(p: Place): void {
    for (const [name, g] of p.subs) {
      const who = name.startsWith('door') ? HOMES[Number(name.slice(4))].who : null;
      g.visible = name === 'tree' ? this.tree === p.id : !(who && this.open.has(who));
    }
  }

  /** Whether a room is among what is drawn now. */
  sees(id: ZoneId): boolean {
    return this.rooms.get(id)!.g.visible;
  }

  /** Draws only what can be seen from a place: the ceiling hides the street beyond about 34 m, walls hide the rooms. */
  sight(zone: ZoneId, x: number): void {
    const far = (s: number) => Math.abs(wrap(s - x)), out = zone === 'street';
    for (const k of this.stretches) k.g.visible = far(k.s) < CHUNK / 2 + (out ? 36 : 26);
    for (const [id, k] of this.rooms) k.g.visible = id === zone || (out ? far(k.s) < 36 : far(k.s) < 24);
  }
}
