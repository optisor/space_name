import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { ITEMS } from '../data/items';
import { BUILD_KINDS } from '../data/modules';
import { HER_PARTS, herFrame } from '../data/prices';
import { PARTS, SHIPS, shipSpec, type PartId, type ShipSpec } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import { buildMothership } from '../space/models';
import { BOARD, cardSpot, CARDS, CRATES_AT, DESK_AT, DOOR, HALL, HER_AT, HER_Z, lookedAt, markOn, MULE_AT, planBay, RACK, RACK_AT, stepIn, type BayPlan, type Target, type Thing } from './bayPlan';
import { buildFigure } from './figure';
import { Input, moveInput } from './input';
import { buildMachine } from './itemIcons';
import { buildItem, disposeGeometry, ModelMaterials } from './itemModels';
import { buildLander, buildWreck, setLegs } from './landerModel';
import { buildMule } from './muleModel';
import { herOffer, itemOffer, jetsOffer, machineOffer, partOffer, rebuildOffer, shipOffer, type Buyer, type Offer } from './shop';
import { credits } from './trade';
import { thingName, timeText, workAbout, workName, type WorkDesk } from './contracts';
import { CARD_PX, drawCard, payText, worldName, type CardFace, type WorkPictures } from './workCards';

export interface BayHost {
  buyer(): Buyer;
  /** Another shuttle flies from now on; why not, or null. */
  use(n: number): string | null;
  /** Something was bought: the game takes it up and saves. */
  bought(): void;
  /** kg in her hold: her boxes, seen through the window. */
  cargoKg(): number;
  /** The work there is for you, now. */
  work(): WorkDesk;
  pictures: WorkPictures;
}

const O = T.onFoot;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * The station's bay (ships and money design, "The bay, on foot"): your shuttles stand there and the ones for sale, gear
 * on a rack, machines on shelves, what makes the mothership better before the window she is seen through. You walk among
 * them; E buys what you look at. It has its own picture, made the first time you go in.
 */
export class Bay {
  /** Back to the station's screen, or (`sell`) to it from the desk. */
  onLeave: () => void = () => {};
  readonly canvas: HTMLCanvasElement;
  readonly hud: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(66, 1, 0.05, 900);
  private readonly mats = new ModelMaterials();
  private readonly sun: THREE.DirectionalLight;
  private readonly mule = buildMule();
  private readonly herModel = buildMothership();
  /** What changes when something is bought. */
  private readonly shown = new THREE.Group();
  private readonly dots: { o: THREE.Sprite; t: Target }[] = [];
  private readonly mark: THREE.LineSegments;
  private readonly dotMat: THREE.SpriteMaterial;
  private plan: BayPlan;
  private input: Input | null = null;
  readonly at = { x: DOOR.x as number, z: DOOR.z as number };
  private readonly v = { x: 0, z: 0 };
  yaw = 0;
  pitch = 0;
  private stepped = 0;
  private last = 0;
  private token = 0;
  private target: Target | null = null;
  private plate = '';
  private note = '';
  private noteFor = 0;
  /** The cards on the board, each on a picture of its own; the work they show; and the one that a second X gives up. */
  private readonly cards = new Map<string, { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; canvas: HTMLCanvasElement; map: THREE.CanvasTexture }>();
  private work: WorkDesk;
  private giving: string | null = null;
  private readonly starsAt = document.createElement('canvas');
  private readonly starsMap = new THREE.CanvasTexture(this.starsAt);
  private bad = false;
  private readonly dir = new THREE.Vector3();

  constructor(parent: HTMLElement, private readonly host: BayHost) {
    this.plan = planBay(host.buyer().fleet.list);
    this.work = host.work();
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    // Nothing here moves: shadows are drawn again only when something is bought.
    r.shadowMap.autoUpdate = false;
    this.canvas = r.domElement;
    this.canvas.className = 'orbit';
    this.canvas.tabIndex = -1;
    this.canvas.style.display = 'none';
    this.hud = document.createElement('div');
    this.hud.className = 'bay';
    this.hud.hidden = true;
    this.hud.innerHTML = '<i class="bay-cross"></i><b class="bay-money"></b><button type="button" class="bay-back">Back</button><p class="bay-help">W S A D: walk · mouse: look · E: buy, take work · Esc twice: back</p><p class="bay-note" hidden></p><div class="bay-plate" hidden></div>';
    parent.append(this.canvas, this.hud);
    this.hud.querySelector<HTMLButtonElement>('.bay-back')!.onclick = () => this.leave();
    const s = this.scene;
    s.background = new THREE.Color(0x02030a);
    s.add(new THREE.HemisphereLight(0xdfe8f5, 0x8a8278, 1.7));
    this.sun = new THREE.DirectionalLight(0xfff2dd, 1.7);
    this.sun.position.set(12, 30, 18);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 30, bottom: -30, near: 1, far: 70 });
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.05;
    s.add(this.sun);
    this.hall();
    this.wares();
    this.hangBoard();
    s.add(this.shown);
    this.mark = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x7ff3ff }));
    this.mark.visible = false;
    s.add(this.mark);
    this.dotMat = new THREE.SpriteMaterial({ map: dotPicture(), depthTest: false, transparent: true });
    this.refresh();
  }

  // ---------- what stands there ----------

  private box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: { metal?: number; rough?: number; glow?: boolean; cast?: boolean } = {}, to: THREE.Object3D = this.scene): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.get(color, o));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = o.cast ?? false;
    to.add(m);
    return m;
  }

  private hall(): void {
    const { x: X, z0, z1, height: H } = HALL, D = z1 - z0, zm = (z0 + z1) / 2, wall = 0x59616d, rib = 0x3a414c, glow = 0xffd9a0;
    this.box(X * 2, 0.4, D, 0, -0.2, zm, 0x6b7078, { rough: 0.9 });
    for (let x = -X + 4; x < X; x += 8) this.box(0.08, 0.02, D, x, 0.005, zm, 0x50555d);
    this.box(X * 2, 0.4, D, 0, H + 0.2, zm, 0x7d8694);
    for (const s of [-1, 1]) this.box(0.4, H, D, s * (X + 0.2), H / 2, zm, wall);
    this.box(X * 2, H, 0.4, 0, H / 2, z1 + 0.2, wall);
    // The window, with her outside: a sill, a head and the ends.
    this.box(X * 2, 1.1, 0.5, 0, 0.55, z0, wall);
    this.box(X * 2, 2.2, 0.5, 0, H - 1.1, z0, wall);
    for (const s of [-1, 1]) this.box(8, H, 0.5, s * (X - 4), H / 2, z0, wall);
    for (let x = -X + 8; x <= X - 8; x += 8) this.box(0.35, H, 0.6, x, H / 2, z0, rib);
    for (let z = z0 + 3; z < z1; z += 6) {
      for (const s of [-1, 1]) this.box(0.5, H, 0.5, s * (X - 0.05), H / 2, z, rib);
      this.box(X * 2, 0.5, 0.5, 0, H - 0.2, z, rib);
      for (const x of [-16, 0, 16]) this.box(7, 0.1, 0.5, x, H - 0.5, z, glow, { glow: true });
    }
    // The door you came by.
    this.box(3.2, 3.2, 0.2, DOOR.x, 1.6, z1 - 0.05, 0xc8a040);
    this.box(2.4, 2.8, 0.24, DOOR.x, 1.4, z1 - 0.07, 0x2b313b);
    this.box(1.6, 0.18, 0.1, DOOR.x, 2.95, z1 - 0.2, 0x7ff3ff, { glow: true });
    // Pads under the ships, yellow for yours.
    this.herModel.root.position.set(-6, 14, -125);
    this.herModel.root.rotation.set(0.12, Math.PI / 2 + 0.25, 0);
    this.herModel.flame.visible = false;
    this.scene.add(this.herModel.root);
    const rnd = mulberry32(11), p = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) p.set([(rnd() - 0.5) * 1100, (rnd() - 0.4) * 500, -600 - rnd() * 100], i * 3);
    this.scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.6, sizeAttenuation: false })));
  }

  /** Puts a model where it fills a box of `size` m, its underside at y. */
  private fit(o: THREE.Object3D, size: number, x: number, y: number, z: number, to: THREE.Object3D = this.scene): void {
    const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), k = Math.min(1.4, size / Math.max(s.x, s.y, s.z)), g = new THREE.Group();
    const c = b.getCenter(new THREE.Vector3());
    o.position.sub(new THREE.Vector3(c.x, b.min.y, c.z));
    g.add(o);
    g.scale.setScalar(k);
    g.position.set(x, y, z);
    to.add(g);
  }

  private wares(): void {
    const R = RACK_AT, len = (RACK.length - 1) * R.step + 1.4, mid = R.z + ((RACK.length - 1) * R.step) / 2;
    for (const y of [...R.y, 2.8]) this.box(0.9, 0.06, len, R.x, y - 0.03, mid, 0x8a929e, { cast: true });
    for (let i = 0; i <= RACK.length; i++) this.box(0.9, 2.8, 0.05, R.x, 1.4, R.z + (i - 0.5) * R.step, 0x464d58);
    RACK.forEach((col, i) => col.forEach((id, j) => {
      const suit = ITEMS[id].slot === 'suit', o = suit ? buildFigure({ suit: id }, this.mats).root : buildItem(id, this.mats)!, g = new THREE.Group();
      g.add(o);
      // Turned to the hall: models face −z.
      o.rotation.y = suit ? -Math.PI / 2 : -Math.PI / 2 + 0.5;
      this.fit(g, R.size, R.x + 0.05, R.y[j], R.z + i * R.step);
    }));
    const C = CRATES_AT;
    BUILD_KINDS.forEach((k, i) => {
      const z = C.z + Math.floor(i / 2) * C.step, y = C.y[i % 2], g = new THREE.Group(), o = buildMachine(k, this.mats);
      o.rotation.y = Math.PI / 2;
      g.add(o);
      this.box(2, 0.14, C.step - 0.2, C.x, y - 0.07, z, 0x8a929e, { cast: true });
      if (i % 2 === 0) this.box(0.1, 4.4, 0.1, C.x - 0.95, 2.2, z - C.step / 2, 0x464d58);
      this.fit(g, C.size, C.x, y, z);
    });
    // The desk, its screen lit.
    this.box(3, 0.12, 1, DESK_AT.x, 1, DESK_AT.z, 0xc8a040, { cast: true });
    this.box(2.8, 1, 0.8, DESK_AT.x, 0.5, DESK_AT.z, 0x3a414c, { cast: true });
    const scr = this.box(1.5, 0.85, 0.08, DESK_AT.x, 1.65, DESK_AT.z + 0.1, 0x1f6f86, { glow: true });
    scr.rotation.x = -0.12;
    this.sign('Sell ore', '', DESK_AT.x, 2.23, DESK_AT.z + 0.1, 1.5, this.scene, { yaw: Math.PI });
    // The mule, whose jets are sold.
    this.mule.root.position.set(MULE_AT.x, 0, MULE_AT.z);
    this.mule.root.rotation.y = 0.5;
    this.scene.add(this.mule.root);
    // What makes her better, each as the thing it is.
    const stand = (x: number, make: (g: THREE.Group) => void) => {
      this.box(1.9, 0.5, 1.9, x, 0.25, HER_Z, 0x3a414c, { cast: true });
      const g = new THREE.Group();
      make(g);
      this.fit(g, 1.6, x, 0.55, HER_Z);
    };
    const mesh = (g: THREE.Group, geo: THREE.BufferGeometry, color: number, y = 0, rx = 0) => {
      const m = new THREE.Mesh(geo, this.mats.get(color));
      m.position.y = y;
      m.rotation.x = rx;
      g.add(m);
    };
    stand(HER_AT.hold, (g) => {
      mesh(g, new THREE.BoxGeometry(1.7, 1.2, 1.2), 0xb8642c);
      for (const x of [-0.75, 0.75]) this.box(0.14, 1.28, 1.28, x, 0, 0, 0x474e5a, {}, g);
    });
    stand(HER_AT.tank, (g) => {
      mesh(g, new THREE.SphereGeometry(0.8, 24, 16), 0xdfe3e8);
      mesh(g, new THREE.TorusGeometry(0.81, 0.05, 6, 32), 0xc8a040, 0, Math.PI / 2);
    });
    stand(HER_AT.engine, (g) => {
      mesh(g, new THREE.CylinderGeometry(0.3, 0.85, 1.1, 20, 1), 0x474e5a);
      mesh(g, new THREE.CylinderGeometry(0.42, 0.42, 0.5, 16), 0xc8a040, 0.75);
    });
    stand(HER_AT.bay, (g) => {
      mesh(g, new THREE.TorusGeometry(0.7, 0.14, 10, 28), 0xc8a040, 0.8);
      mesh(g, new THREE.TorusGeometry(0.5, 0.05, 8, 28), 0x7ff3ff, 0.8);
      this.box(0.2, 0.2, 0.2, 0, 0, 0, 0x474e5a, {}, g);
    });
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.parent !== this.scene && !(o.material as THREE.Material).transparent) o.castShadow = o.receiveShadow = true;
    });
    this.herModel.root.traverse((o) => (o.castShadow = false));
  }

  /**
   * A sign, a thin board that stays as it hangs: its middle at (x, y, z), turned by `yaw` (0 faces +z) and leant back by
   * `lean`. `hung`: from the ceiling on two rods, and written on both sides.
   */
  private sign(text: string, under: string, x: number, y: number, z: number, w: number, to: THREE.Object3D, o: { yaw?: number; lean?: number; hung?: boolean; colour?: string } = {}): void {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 512;
    c.height = under ? 176 : 100;
    if (g) {
      g.fillStyle = '#141a26';
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#3a4360';
      g.lineWidth = 6;
      g.strokeRect(3, 3, c.width - 6, c.height - 6);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = o.colour ?? '#e6edf3';
      g.font = "700 58px 'Work Sans', system-ui, sans-serif";
      g.fillText(text, 256, 52, 480);
      g.fillStyle = '#ffd27a';
      g.font = "600 54px 'Work Sans', system-ui, sans-serif";
      if (under) g.fillText(under, 256, 124, 480);
    }
    const map = new THREE.CanvasTexture(c), h = (w * c.height) / c.width, thick = Math.min(0.06, w * 0.03), s = new THREE.Group();
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const steel = new THREE.MeshStandardMaterial({ color: 0x3a414c, roughness: 0.7 }), face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    s.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), steel));
    for (const turn of o.hung ? [0, Math.PI] : [0]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face);
      m.rotation.y = turn;
      m.position.z = (thick / 2 + 0.004) * (turn ? -1 : 1);
      s.add(m);
    }
    const up = HALL.height - y - h / 2;
    if (o.hung) for (const k of [-0.4, 0.4]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, up, 6), steel);
      rod.position.set(k * w, h / 2 + up / 2, 0);
      s.add(rod);
    }
    s.rotation.set(-(o.lean ?? 0), o.yaw ?? 0, 0, 'YXZ');
    s.position.set(x, y, z);
    to.add(s);
  }

  /** The ships, the mule's jets and the signs as they are now. */
  refresh(): void {
    const b = this.host.buyer(), g = this.shown;
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (o.material instanceof THREE.MeshBasicMaterial) o.material.map?.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    g.clear();
    this.dots.length = 0;
    this.plan = planBay(b.fleet.list);
    for (const p of this.plan.ships) {
      const s = p.n === null ? null : b.fleet.get(p.n)!, S = SHIPS[p.id];
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(S.footOut + 0.7, S.footOut + 0.7, 0.05, 40), new THREE.MeshStandardMaterial({ color: s ? 0x8a7a3c : 0x4a515c, roughness: 0.9 }));
      pad.position.set(p.x, 0.03, p.z);
      pad.receiveShadow = true;
      const m = s?.wrecked ? buildWreck(p.id, s.parts) : buildLander(p.id, s?.parts);
      m.getObjectByName('loadingPortRig')?.removeFromParent();
      if (!s?.wrecked) setLegs(m, -1);
      m.position.set(p.x, 0.05, p.z);
      g.add(pad, m);
      const top = (s?.wrecked ? S.height * 0.8 : S.height) + 0.9;
      if (!s) this.sign(S.name, credits(S.price), p.x, top, p.z, 2.6, g, { hung: true });
      else this.sign(S.name, s.wrecked ? 'Wrecked' : s === b.fleet.flying ? 'Flies next' : 'Yours', p.x, top, p.z, 2.6, g, { hung: true, colour: s === b.fleet.flying ? '#4fd27a' : '#e6edf3' });
    }
    // A ring on every part there is to better, seen from near.
    for (const t of this.plan.targets) {
      if (t.thing.kind !== 'mine' || !t.thing.part) continue;
      const o = new THREE.Sprite(this.dotMat);
      o.scale.setScalar(0.22);
      this.dots.push({ o, t });
      g.add(o);
    }
    this.mule.setJets(b.jets);
    const R = RACK_AT;
    RACK.forEach((col, i) => col.forEach((id, j) => this.sign(credits(itemOffer(b, id).cost!), '', R.x + 0.465, R.y[j] - 0.03, R.z + i * R.step, 0.6, g, { yaw: Math.PI / 2, colour: '#ffd27a' })));
    const C = CRATES_AT;
    BUILD_KINDS.forEach((k, i) => this.sign(credits(machineOffer(b, k).cost!), '', C.x - 1.02, C.y[i % 2] - 0.07, C.z + Math.floor(i / 2) * C.step, 0.9, g, { yaw: -Math.PI / 2, colour: '#ffd27a' }));
    for (const part of Object.keys(HER_AT) as (keyof typeof HER_AT)[]) {
      const o = herOffer(b, part);
      this.sign(HER_PARTS[part].name, o.cost === null ? 'The best' : credits(o.cost), HER_AT[part], 0.42, HER_Z + 1.12, 1.5, g, { lean: 0.6 });
    }
    const j = jetsOffer(b);
    this.sign('Mule jets', j.cost === null ? 'The best' : credits(j.cost), MULE_AT.x, 2.6, MULE_AT.z, 1.7, g, { yaw: 0.7, hung: true });
    const full = Math.ceil(Math.min(1, this.host.cargoKg() / herFrame(b.her).hold) * this.herModel.boxes.length - 1e-6);
    this.herModel.boxes.forEach((o, i) => (o.visible = i < full));
    this.renderer.shadowMap.needsUpdate = true;
    this.plate = '';
    this.showWork();
  }

  // ---------- the board of work (contracts design) ----------

  private hangBoard(): void {
    const B = BOARD, wide = B.w * 4 + B.gap * 5, own = B.w * 2 + B.gap * 3, y = (B.y[0] + B.y[1]) / 2, tall = B.h * 2 + B.gap * 3, z = B.z + 0.05;
    this.box(wide, tall, 0.06, B.x + B.gap - wide / 2, y, z, 0x2b313b);
    this.box(own, tall, 0.06, B.jobs + B.gap - own / 2, y, z, 0x23423f);
    this.box(wide, 0.08, 0.3, B.x + B.gap - wide / 2, y + tall / 2 + 0.55, z - 0.2, 0xffd9a0, { glow: true });
    this.sign('Work', '', B.x + B.gap - wide / 2, y + tall / 2 + 0.22, z, 1.5, this.scene, { yaw: Math.PI });
    this.sign('Your work', '', B.jobs + B.gap - own / 2, y + tall / 2 + 0.22, z, 1.5, this.scene, { yaw: Math.PI });
    for (const kind of ['card', 'job'] as const) for (let n = 0; n < CARDS[kind]; n++) {
      const canvas = document.createElement('canvas'), at = cardSpot(kind, n);
      canvas.width = CARD_PX.w;
      canvas.height = CARD_PX.h;
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
      mesh.position.set(at.x, at.y, B.z);
      mesh.rotation.y = Math.PI;
      this.scene.add(mesh);
      this.cards.set(`${kind}${n}`, { mesh, canvas, map });
    }
    // Your stars, in the place beside your third card.
    this.starsAt.width = CARD_PX.w;
    this.starsAt.height = CARD_PX.h;
    this.starsMap.colorSpace = THREE.SRGBColorSpace;
    const at = cardSpot('job', 3), m = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), new THREE.MeshBasicMaterial({ map: this.starsMap, transparent: true, toneMapped: false }));
    m.position.set(at.x, at.y, B.z);
    m.rotation.y = Math.PI;
    this.scene.add(m);
  }

  /** What a place of the board shows, or null. */
  private faceOf(t: Thing): CardFace | null {
    if (t.kind === 'card') {
      const c = this.work.cards[t.slot];
      return c && { kind: 'offer', ...c };
    }
    const j = t.kind === 'job' ? this.work.jobs[t.n] : undefined;
    return j ? { kind: 'job', ...j } : null;
  }

  private showWork(): void {
    this.work = this.host.work();
    this.giving = null;
    for (const kind of ['card', 'job'] as const) for (let n = 0; n < CARDS[kind]; n++) {
      const c = this.cards.get(`${kind}${n}`)!, f = this.faceOf(kind === 'card' ? { kind, slot: n } : { kind, n });
      c.mesh.visible = !!f;
      if (f) void drawCard(c.canvas, f, this.host.pictures).then(() => (c.map.needsUpdate = true));
    }
    const g = this.starsAt.getContext('2d');
    if (g) {
      const { w, h } = CARD_PX;
      g.clearRect(0, 0, w, h);
      g.textAlign = 'center';
      g.fillStyle = '#cdd5e4';
      g.font = "600 34px 'Work Sans', system-ui, sans-serif";
      g.fillText('Your stars', w / 2, h / 2 - 60);
      g.font = '700 62px system-ui, sans-serif';
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i < this.work.stars ? '#ffd24f' : '#3a5450';
        g.fillText('★', w / 2 + (i - 2) * 66, h / 2 + 20);
      }
      this.starsMap.needsUpdate = true;
    }
  }

  /** E at a card: take it, or hand over what is done. */
  private useCard(f: CardFace): void {
    if (f.kind === 'offer') {
      if (!this.work.take(f.offer.id)) return this.say(f.why ?? 'That one is gone', true);
      this.host.bought();
      this.refresh();
      return this.say(`Taken: ${workName(f.offer.work)}, ${worldName(f.offer.world)}`, false);
    }
    const p = this.work.handOver(f.job.id);
    if (!p) return this.say(f.missing ?? 'Not yet', true);
    this.host.bought();
    this.refresh();
    this.say(`Paid: ${p.thing ? thingName(p.thing) : credits(p.cr)}${p.star ? ' and a star' : '. Late: no star'}`, false);
  }

  /** X at work of yours: a second press gives it up. */
  private giveUp(): void {
    const t = this.target?.thing, f = t && this.faceOf(t);
    if (f?.kind !== 'job') return;
    if (this.giving !== f.job.id) {
      this.say(f.missing ? 'Give it up? You lose a star. X again: yes' : 'It is done: E hands it over', true);
      this.giving = f.missing ? f.job.id : null;
      return;
    }
    this.work.drop(f.job.id);
    this.host.bought();
    this.refresh();
    this.say(`Given up: ${workName(f.job.work)}`, true);
  }

  // ---------- being there ----------

  get open(): boolean {
    return this.input !== null;
  }

  /** Comes in by the door, or (`board`) stands before the board of work. */
  enter(board = false): void {
    if (this.input) return;
    this.at.x = board ? (BOARD.x + BOARD.jobs) / 2 - 1.4 : DOOR.x;
    this.at.z = board ? HALL.z1 - 5.8 : DOOR.z;
    this.yaw = board ? Math.PI : 0;
    this.pitch = board ? 0.06 : 0;
    this.v.x = this.v.z = 0;
    this.refresh();
    this.canvas.style.display = 'block';
    this.hud.hidden = false;
    this.say('', false);
    const input = (this.input = new Input(this.canvas));
    input.onLook = (dx, dy) => {
      this.yaw -= dx * O.look;
      this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch - dy * O.look));
    };
    input.onPress = (a) => {
      if (a === 'board') this.use();
      else if (a === 'remove') this.giveUp();
      // The first Esc frees the mouse and is the browser's own; the next one comes here.
      else if (a === 'unfocus' && document.pointerLockElement !== this.canvas) this.leave();
    };
    input.lock();
    this.last = performance.now();
    const token = ++this.token, loop = (now: number) => {
      if (token !== this.token) return;
      requestAnimationFrame(loop);
      const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.frame(dt);
    };
    requestAnimationFrame(loop);
  }

  close(): void {
    this.token++;
    this.input?.dispose();
    this.input = null;
    this.canvas.style.display = 'none';
    this.hud.hidden = true;
  }
  private leave(): void {
    this.close();
    this.onLeave();
  }

  private say(text: string, bad: boolean): void {
    this.note = text;
    this.bad = bad;
    this.noteFor = 4;
    const n = this.hud.querySelector<HTMLElement>('.bay-note')!;
    n.hidden = !text;
    n.textContent = text;
    n.classList.toggle('bad', bad);
  }

  private frame(dt: number): void {
    const input = this.input!, cam = this.camera, el = this.canvas, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (el.width !== Math.floor(w * dpr) || el.height !== Math.floor(h * dpr)) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
    const m = moveInput(input.frameHeld(), this.yaw), l = Math.hypot(m.forward, m.strafe) || 1, speed = m.run ? O.run : O.walk, c = Math.cos(this.yaw), s = Math.sin(this.yaw), k = 1 - Math.exp(-O.accel * dt);
    this.v.x += (((m.strafe * c - m.forward * s) / l) * speed - this.v.x) * k;
    this.v.z += (((-m.strafe * s - m.forward * c) / l) * speed - this.v.z) * k;
    const x0 = this.at.x, z0 = this.at.z;
    stepIn(this.plan, this.at, this.v.x * dt, this.v.z * dt, O.radius);
    input.endFrame();
    this.stepped += Math.hypot(this.at.x - x0, this.at.z - z0);
    cam.position.set(this.at.x, O.eye + Math.sin(this.stepped * 3.4) * 0.025, this.at.z);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
    cam.getWorldDirection(this.dir);
    this.target = lookedAt(this.plan.targets, [cam.position.x, cam.position.y, cam.position.z], [this.dir.x, this.dir.y, this.dir.z]);
    for (const { o, t } of this.dots) {
      const p = markOn(t, this.at.x, this.at.z), e = cam.position, x = p[0] - e.x, y = p[1] - e.y, z = p[2] - e.z, l = Math.hypot(x, y, z);
      // Only on what a look at it would find: none shows through the ship.
      o.visible = l < t.reach && lookedAt(this.plan.targets, [e.x, e.y, e.z], [x / l, y / l, z / l]) === t;
      o.position.set(...p);
    }
    if (this.noteFor > 0 && (this.noteFor -= dt) <= 0) {
      this.say('', false);
      this.giving = null;
    }
    this.drawPlate();
    this.renderer.render(this.scene, cam);
  }

  /** What E does at a thing: an offer, or picking the shuttle that flies. */
  offerAt(t: Thing): Offer | null {
    const b = this.host.buyer();
    switch (t.kind) {
      case 'sale': return shipOffer(b, t.id);
      case 'mine': return t.part ? partOffer(b, t.n, t.part) : b.fleet.get(t.n)?.wrecked ? rebuildOffer(b, t.n) : null;
      case 'item': return itemOffer(b, t.id);
      case 'machine': return machineOffer(b, t.id);
      case 'jets': return jetsOffer(b);
      case 'her': return herOffer(b, t.part);
      case 'desk': case 'card': case 'job': return null;
    }
  }

  /** E at what is looked at. */
  use(): void {
    const t = this.target?.thing, b = this.host.buyer();
    if (!t) return;
    if (t.kind === 'desk') return this.leave();
    if (t.kind === 'card' || t.kind === 'job') {
      const f = this.faceOf(t);
      if (f) this.useCard(f);
      return;
    }
    const o = this.offerAt(t);
    if (!o) {
      if (t.kind !== 'mine' || b.fleet.flying.n === t.n) return;
      const why = this.host.use(t.n);
      this.say(why ?? `The ${b.fleet.spec.name} flies next`, !!why);
      this.refresh();
      return;
    }
    if (!o.buy()) return this.say(o.why ?? 'That could not be bought', true);
    this.host.bought();
    this.say(`${o.name} bought for ${credits(o.cost!)}`, false);
    this.refresh();
  }

  private drawPlate(): void {
    const seen = this.target, b = this.host.buyer(), m = this.mark;
    // An empty place of the board is nothing to look at.
    const t = seen && (seen.thing.kind === 'card' || seen.thing.kind === 'job') && !this.faceOf(seen.thing) ? null : seen;
    m.visible = !!t && t.thing.kind !== 'desk' && !(t.thing.kind === 'mine' && !t.thing.part) && t.thing.kind !== 'sale';
    if (t && m.visible) {
      m.scale.set(t.hi[0] - t.lo[0], t.hi[1] - t.lo[1], t.hi[2] - t.lo[2]);
      m.position.set((t.lo[0] + t.hi[0]) / 2, (t.lo[1] + t.hi[1]) / 2, (t.lo[2] + t.hi[2]) / 2);
    }
    const key = t ? `${JSON.stringify(t.thing)}${b.market.money}` : 'none';
    if (key === this.plate) return;
    this.plate = key;
    this.hud.querySelector('.bay-money')!.textContent = credits(b.market.money);
    const el = this.hud.querySelector<HTMLElement>('.bay-plate')!;
    el.hidden = !t;
    if (t) el.innerHTML = this.plateOf(t.thing, b);
  }

  private plateOf(t: Thing, b: Buyer): string {
    if (t.kind === 'desk') return '<b>The desk</b><p>Sell what is in her hold, and undock</p><u>E: open</u>';
    const f = this.faceOf(t);
    if (f) {
      const o = f.kind === 'offer' ? f.offer : f.job, name = workName(o.work), head = `<b>${esc(name.charAt(0).toUpperCase() + name.slice(1))} · ${esc(worldName(o.world))}</b><p>${esc(workAbout(o.work))}</p>`;
      if (f.kind === 'offer') return `${head}<p>${esc(payText(o))} · ${timeText(o.time)}</p><u class="${f.why ? 'no' : ''}">${f.why ? esc(f.why) : 'E: take it on'}</u>`;
      return `${head}<p>${f.left < 0 ? 'Late' : `${timeText(f.left)} left`} · ${o.thing && f.left >= 0 ? esc(thingName(o.thing)) : credits(f.cr)}</p><u class="${f.missing ? 'no' : ''}">${f.missing ? `${esc(f.missing)} · X: give it up` : 'E: hand it over'}</u>`;
    }
    const o = this.offerAt(t), s = t.kind === 'mine' ? b.fleet.get(t.n)! : null;
    const does = o ? (o.cost === null ? `<u>${esc(o.why!)}</u>` : `<u class="${o.why ? 'no' : ''}">${o.why ? `${credits(o.cost)} · ${esc(o.why)}` : `E: buy for ${credits(o.cost)}`}</u>`)
      : `<u>${s && b.fleet.flying === s ? 'It flies next' : 'E: fly this one next'}</u>`;
    if (t.kind === 'sale') return `<b>${esc(o!.name)}</b><p>${esc(o!.about)}</p>${bars(SHIPS[t.id])}${does}`;
    if (s && t.kind === 'mine') {
      if (!t.part) return `<b>${esc(o?.name ?? SHIPS[s.id].name)}</b>${o ? `<p>${esc(o.about)}</p>` : bars(shipSpec(s.id, s.parts))}${does}`;
      return `<b>${esc(PARTS[t.part].name)}</b>${pips(s.parts[t.part as PartId], PARTS[t.part].cost.length)}<p>${esc(o!.about)}</p>${does}`;
    }
    const p = t.kind === 'her' ? pips(b.her[t.part], HER_PARTS[t.part].cost.length) : t.kind === 'jets' ? pips(b.jets, 3) : '';
    return `<b>${esc(o!.name)}</b>${p}<p>${esc(o!.about)}</p>${does}`;
  }
}

const pips = (have: number, of: number): string => `<span class="pips">${Array.from({ length: of }, (_, i) => `<i class="${i < have ? 'on' : ''}"></i>`).join('')}</span>`;
/** A ship's four strengths as bars, against the most any has as bought. */
function bars(s: ShipSpec): string {
  const all = Object.values(SHIPS) as ShipSpec[], row = (name: string, of: (x: ShipSpec) => number, text: string) => `<label>${name}<i><i style="width:${Math.min(100, (100 * of(s)) / Math.max(...all.map(of)))}%"></i></i><small>${text}</small></label>`;
  return `<div class="strong">${row('Hold', (x) => x.holdKg, `${Math.round(s.holdKg / 1000)} t`)}${row('Quick', (x) => x.tiltRate, '')}${row('Range', (x) => x.tank, '')}${row('Seats', (x) => x.seats, String(s.seats))}</div>`;
}

function dotPicture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  if (g) {
    g.strokeStyle = '#7ff3ff';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(32, 32, 24, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(127,243,255,.85)';
    g.beginPath();
    g.arc(32, 32, 8, 0, Math.PI * 2);
    g.fill();
  }
  return new THREE.CanvasTexture(c);
}
