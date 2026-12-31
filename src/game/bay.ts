import * as THREE from 'three';
import { ITEMS } from '../data/items';
import { CLERK, NAMED, type Looks, type Named } from '../data/people';
import { BUILD_KINDS } from '../data/modules';
import { ARM_IDS, ARM_NAMES, ARM_PRICES, ARM_SPEEDS, HER_PARTS, herFrame, whiteArm } from '../data/prices';
import { HULL_IDS, HULLS, PARTS, SHIPS, shipSpec, type HullId, type PartId, type ShipSpec } from '../data/ships';
import { RESOURCES } from '../data/resources';
import { RING, ROOMS } from '../data/station';
import { MULES, SOLD_MULES } from '../data/mules';
import { TUNING as T } from '../data/tuning';
import { loadQuality } from '../render/quality';
import { buildMothership, HER, noseOf, type MothershipModel } from '../space/models';
import { coatArm } from './armModel';
import { armSample } from './armSamples';
import { ARMS_AT, atHatch, CRATES_AT, DOOR, DOOR_WALL, GANGWAY, GATE_AT, HALL, HER_AT, HER_Z, HULL_Z, HULLS_AT, PLINTH_SCALE, lookedAt, markOn, MULE_AT, MULES_AT, OFFICE_AT, planBay, RACK, RACK_AT, type BayPlan, type Post, type Target, type Thing } from './bayPlan';
import { Input, moveInput } from './input';
import { still } from './look/still';
import { officeCounter } from './officeCounter';
import { shipDoor } from './shipDoor';
import { buildMachine } from './itemIcons';
import { RackSuits } from './rackSuits';
import { buildItem, disposeGeometry, ModelMaterials } from './itemModels';
import { buildLander, buildWreck, setLegs } from './landerModel';
import { buildMule } from './muleModel';
import { armOffer, herOffer, itemOffer, jetsOffer, machineOffer, muleOffer, partOffer, rebuildOffer, type Buyer, type Offer } from './shop';
import { tradeIn } from './counter';
import { habitLine, type Craft } from './licences';
import type { FlightLine } from './office';
import { credits } from './trade';
import { STORE_ORES } from './oreNames';
import { herPartModel, shipPartModel } from './partModels';
import { Crowd, type Person } from './crowd';
import { CrowdModel } from './crowdModel';
import { CrowdPeople } from '../people/crowdPeople';
import type { Kit } from '../people/kit';
import { onKit } from '../people/kitNow';
import { StationModel } from './stationModel';
import { SimulatorRoom } from './simulatorRoom';
import { BOARD, CARDS, cardSpot, DESK_AT, duskAt, frameAt, groundAt, headroom, nightAt, untilHour, HER_SPOTS, inRoom, PART_SPOTS, planStation, SPECIAL_WALL, SPECIALS, specialSpot, ringFrame, stationHour, SURVEY_AT, walkIn, wrap, zoneAt, type Frame, type StationPlan, type Zone, arrowTurn, wayTo, type LeadTo } from './stationPlan';
import { goodName, partsOf, thingName, timeText, workName, type WorkDesk } from './contracts';
import type { FacePictures } from './faces';
import { HOMES } from '../data/homes';
import { WALL_WORLDS, type WallWorld } from '../data/walls';
import { Hop } from './hop';
import { Picture } from './look/picture';
import { StationWalls } from './stationWalls';
import type { Did, StationLife } from './stationLife';
import { lawName, type Laws } from './laws';
import { rentText } from './mothership';
import { drawWall, type WallOf } from './roomWall';
import type { Talk } from './talk';
import { TalkPanel } from './talkPanel';
import { CLIENTS } from '../data/clients';
import { SPECIAL } from '../data/special';
import { drawSpecialCard, drawTrust, TRUST_PX, type SpecialDesk, type SpecialFace } from './specialCards';
import { CARD_PX, drawCard, hungNow, payText, type CardFace, type WorkPictures } from './workCards';

/** The lists one can open while standing in the station. */
export type ListKind = 'all' | 'trade' | 'survey' | 'shelves' | 'stones' | 'books' | 'laws' | 'dealer' | 'office' | 'simLander' | 'simHer';

/** What can be done with an opened card; each says what came of it. */
export interface CardDeeds { take(): string; hand(): string; drop(): string }
export interface SpecialDeeds { take(): string; collect(): string; drop(): string }

export interface BayHost {
  /** What there is to do in the rooms. */
  life(): StationLife;
  laws(): { laws: Laws; clock: number };
  buyer(): Buyer;
  /** Whether the next flight is paid. */
  flight(): FlightLine;
  /** Another shuttle flies from now on; why not, or null. */
  use(n: number): string | null;
  /** Something was bought: the game takes it up and saves. */
  bought(): void;
  /** kg in her hold: her boxes, seen through the window. */
  cargoKg(): number;
  /** The work there is for you, now. */
  work(): WorkDesk;
  /** And the special work (special contracts design). */
  special(): SpecialDesk;
  /** A room that is shut, since something hit it, and s until it opens. */
  shut(): { room: string; left: number } | null;
  pictures: WorkPictures;
  /** The journey's clock, s; and that so many seconds go by while you are here. */
  clock(): number;
  pass(seconds: number): void;
  /** Sleeps in your bed until `seconds` later; why not, or null. */
  rest(seconds: number): string | null;
  /** A conversation with somebody by their id, or null when they have none; and their face. */
  talk(id: string): Talk | null;
  face(id: string, looks: Looks): FacePictures | null;
  /** Who is here for a while: your crew, and who looks for work. */
  guests(): { list: { who: Named; day: Named['day'] }[]; away: string[] };
  /** What you have to do next, in a line, and where; or null. */
  next(): { text: string; to: LeadTo } | null;
  /** What hangs on the wall of your room. */
  wall(): WallOf;
  /** Something was said that is to be remembered. */
  said(): void;
}
/** Where you come in: beside your shuttle, before the board of work, or where you were. */
export type Arrival = 'ship' | 'board' | 'back';
/** What the sign over one of your shuttles says: wrecked, or whether it flies next, and whether it is rented. */
export function shuttleSign(wrecked: boolean, flies: boolean, rented: boolean): string {
  if (wrecked) return 'Wrecked';
  return flies ? (rented ? 'Flies next · Rented' : 'Flies next') : rented ? 'Rented' : 'Yours';
}
/** What E at a craft for sale or a mothership's plinth says: choosing and paying is done at the counter. */
export const AT_OFFICE = 'Rent or buy it at the flight office, by the door to the ship';
/** A craft's two prices, on its plate. */
export const priceLine = (rent: number, price: number): string => `Rent ${credits(rent)} a trip · buy ${credits(price)}`;
export const hourText = (h: number): string => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
const SLEEP = 8 * 3600;

const O = T.onFoot;
const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * The station on foot (station design; ships and money design, "The bay, on foot"). In the bay your shuttles stand and
 * the ones for sale, gear on a rack, machines on shelves, what makes the mothership better before the window she is seen
 * through; its door opens on the round street and the rooms along it. You walk among them; E does what the thing you look
 * at is for. It has its own picture, made the first time you go in.
 */
/** How she lies behind the window: her nose at the gangway's end, the rest of her away to the right and up. */
export const HER_TURN = new THREE.Euler(-0.11, Math.PI / 2 + 0.72, 0, 'YXZ');
/** Where the middle of the first of her is then. */
export const HER_OUT = new THREE.Vector3(0, 0, -HER.standard.nose).applyEuler(HER_TURN).add(new THREE.Vector3(GATE_AT.x + 1.6, 1.2, GANGWAY.z1 - 3.4));

export class Bay {
  /** The quick list is asked for, or (`trade`) what the trader buys: you stay where you are, held until `resume`. */
  onList: (what: ListKind) => void = () => {};
  /** A card of the board was opened; you are held until `resume`. */
  onWork: (f: CardFace, does: CardDeeds) => void = () => {};
  onSpecial: (f: SpecialFace, does: SpecialDeeds) => void = () => {};
  /** Out by your ship's door. */
  onAway: () => void = () => {};
  readonly canvas: HTMLCanvasElement;
  readonly hud: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly picture: Picture;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(66, 1, 0.05, 900);
  private readonly mats = new ModelMaterials();
  private readonly rack = new RackSuits(this.mats);
  private readonly sun: THREE.DirectionalLight;
  private readonly mule = buildMule();
  /** The flight office, and the door to the ship with the gangway behind it. */
  private readonly counter = officeCounter();
  private readonly shipDoor = shipDoor();
  private herModel: MothershipModel = buildMothership();
  private herHull: HullId = 'standard';
  /** What changes when something is bought. */
  private readonly shown = new THREE.Group();
  private readonly dots: { o: THREE.Sprite; t: Target }[] = [];
  private readonly mark: THREE.LineSegments;
  private readonly dotMat: THREE.SpriteMaterial;
  private plan: BayPlan;
  private station: StationPlan;
  private readonly model = new StationModel();
  private readonly walls = new StationWalls();
  /** The world its walls should show, looked up once a second; and what changed it. */
  private world: WallWorld = 'reef';
  private lookUp = 0;
  private allWorlds = false;
  private readonly hop = new Hop();
  private readonly hemi = new THREE.HemisphereLight(HEMI, 0x8a8278, 1.7);
  private zone: Zone;
  readonly crowd: Crowd;
  /** The crowd as figures, until the real people have loaded; then null. */
  crowdModel: CrowdModel | null;
  /** The crowd as real people, once they have loaded. */
  crowdPeople: CrowdPeople | null = null;
  /** Those in your way now, as round things. */
  private readonly inWay: Post[] = [];
  private time = 0;
  private readonly here: Frame = { a: 0, x: 0, y: 0 };
  private readonly turn = new THREE.Quaternion();
  private shadows = true;
  /** The shuttle whose parts lie on the workshop's benches; null: the one that flies. */
  private benchOf: number | null = null;
  private sure = false;
  private input: Input | null = null;
  readonly at = { x: DOOR.x as number, z: DOOR.z as number };
  private readonly v = { x: 0, z: 0 };
  yaw = 0;
  pitch = 0;
  private stepped = 0;
  private last = 0;
  private token = 0;
  private shownNow = false;
  private target: Target | null = null;
  private plate = '';
  private note = '';
  private noteFor = 0;
  /** The cards on the board, each on a picture of its own; and the work they show. */
  private readonly cards = new Map<string, { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; canvas: HTMLCanvasElement; map: THREE.CanvasTexture }>();
  private work: WorkDesk;
  private special: SpecialDesk;
  private readonly trustAt = document.createElement('canvas');
  private readonly trustMap = new THREE.CanvasTexture(this.trustAt);
  private readonly starsAt = document.createElement('canvas');
  private readonly starsMap = new THREE.CanvasTexture(this.starsAt);
  private bad = false;
  private readonly dir = new THREE.Vector3();

  constructor(parent: HTMLElement, private readonly host: BayHost) {
    this.plan = planBay(host.buyer().fleet.list, host.buyer().fleet.active);
    this.station = planStation(this.plan);
    this.zone = this.station.zones.bay;
    this.crowd = new Crowd(this.station, 11);
    this.crowdModel = new CrowdModel(this.model.soft);
    this.work = host.work();
    this.special = host.special();
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    this.picture = new Picture(r, this.scene, this.camera);
    if (loadQuality() === 'low') this.picture.step = 2;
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
    this.hud.innerHTML = '<i class="bay-cross"></i><b class="bay-money"></b><b class="bay-bill"></b><button type="button" class="bay-back">Quick list <small>Tab</small></button><p class="bay-help">W S A D: walk · Shift: run · Space: jump · mouse: look · E: use · Tab: quick list</p><b class="bay-place"></b><p class="bay-next" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L20 20L12 15.5L4 20Z" fill="currentColor"/></svg><span></span></p><p class="bay-note" hidden></p><div class="bay-plate" hidden></div><div class="bay-dark"></div>';
    parent.append(this.canvas, this.hud);
    this.hud.querySelector<HTMLButtonElement>('.bay-back')!.onclick = () => this.list('all');
    const s = this.scene;
    s.background = new THREE.Color(0x02030a);
    s.add(this.hemi, this.model.root, this.walls.root, this.crowdModel.root);
    // Here already: they are drawn from the first frame. Come later: their shaders are made ready first, the figures drawn meanwhile.
    let now = true;
    onKit((k) => {
      this.realPeople(k, now);
      // Come later, the rack and the cards were drawn without them.
      if (!now) this.realSuits();
    });
    now = false;
    this.sun = new THREE.DirectionalLight(SUN, 1.7);
    this.sun.position.set(12, 30, 18);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 30, bottom: -30, near: 1, far: 70 });
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.05;
    s.add(this.sun);
    this.counter.lamp.position.set(OFFICE_AT.x, 2.5, OFFICE_AT.z - 0.4);
    s.add(this.counter.lamp);
    this.hall();
    this.setHull(host.buyer().hull);
    this.model.onPlace = (id) => (this.shadows ||= id === 'bay');
    this.model.start(r, this.camera, s, []);
    this.wares();
    this.benches();
    this.surveyDesk();
    this.sellDesk();
    this.levelWith(ROOMS.find((r) => r.id === 'simulator')!.s, this.scene).add(this.simulator.root);
    this.hangBoard();
    s.add(this.shown);
    this.mark = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x7ff3ff }));
    this.mark.visible = false;
    s.add(this.mark);
    this.dotMat = new THREE.SpriteMaterial({ map: dotPicture(), depthTest: false, transparent: true });
    this.refresh();
    this.sortBay();
    // What the bay sells is seen first when you come in: its shaders are made ready now, beside the rest.
    s.environment = this.model.envOf('bay', 0).map;
    // Not waited for: what is sold may be replaced meanwhile.
    r.compile(s, this.camera);
  }

  /** What stands inside the bay: not drawn where the bay itself is not. */
  private readonly inBay: THREE.Object3D[] = [];
  private sortBay(): void {
    // The crowd is everywhere, though its box may lie in the bay before anybody is drawn.
    const box = new THREE.Box3(), c = new THREE.Vector3(), crowd = [this.crowdModel?.root, this.crowdPeople?.root];
    for (const o of this.scene.children) {
      if (crowd.includes(o as THREE.Group)) continue;
      if (o instanceof THREE.Light || o === this.mark || o === this.model.root || o === this.walls.root || box.setFromObject(o).isEmpty()) continue;
      box.getCenter(c);
      if (Math.abs(c.x) < HALL.x && c.z > HALL.z0 && c.z < HALL.z1 && c.y < HALL.height) this.inBay.push(o);
    }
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

  /** What hangs in the hall and lies behind its window; the hall itself is `look/hall.ts`. */
  private hall(): void {
    const { z0, z1, height: H } = HALL;
    this.sign('The street', '', 0, RING.doorHigh + 0.62, z1 - 0.06, 2, this.scene, { yaw: Math.PI });
    // Over the ships for sale, so that you see from the street's door where to go.
    this.sign('Flight office', 'and the door to your ship', (OFFICE_AT.x + GATE_AT.x) / 2, H - 1.15, z0 + 0.3, 5.4, this.scene);
    this.herModel.root.position.copy(HER_OUT);
    this.herModel.root.rotation.copy(HER_TURN);
    this.herModel.flame.visible = false;
    this.scene.add(this.herModel.root);
  }

  /** Which of her lies behind the window (leasing design), as far back along her length that her nose stays where it was. */
  setHull(hull: HullId): void {
    if (hull !== this.herHull) {
      this.herHull = hull;
      const old = this.herModel.root, r = (this.herModel = buildMothership(hull)).root;
      r.rotation.copy(HER_TURN);
      this.herModel.flame.visible = false;
      old.parent?.add(r);
      old.removeFromParent();
      old.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
    }
    const r = this.herModel.root;
    r.position.set(0, 0, HER.standard.nose - noseOf(hull)).applyQuaternion(r.quaternion).add(HER_OUT);
  }

  /** Puts a model where it fills a box of `size` m, its underside at y. */
  private fit(o: THREE.Object3D, size: number, x: number, y: number, z: number, to: THREE.Object3D = this.scene): THREE.Group {
    // A skinned body's box is measured from its bones as they stand.
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), k = Math.min(1.4, size / Math.max(s.x, s.y, s.z)), g = new THREE.Group();
    const c = b.getCenter(new THREE.Vector3());
    o.position.sub(new THREE.Vector3(c.x, b.min.y, c.z));
    g.add(o);
    g.scale.setScalar(k);
    g.position.set(x, y, z);
    to.add(g);
    return g;
  }

  private wares(): void {
    const R = RACK_AT;
    RACK.forEach((col, i) => col.forEach((id, j) => {
      const suit = ITEMS[id].slot === 'suit';
      const put = (o: THREE.Object3D) => {
        const g = new THREE.Group();
        g.add(o);
        // Turned to the hall: models face −z.
        o.rotation.y = suit ? -Math.PI / 2 : -Math.PI / 2 + 0.5;
        const at = this.fit(g, R.size, R.x + 0.05, R.y[j], R.z + i * R.step);
        at.traverse((c) => c instanceof THREE.Mesh && (c.castShadow = c.receiveShadow = true));
        return at;
      };
      if (suit) this.rack.hang(id, put);
      else put(buildItem(id, this.mats)!);
    }));
    const C = CRATES_AT;
    BUILD_KINDS.forEach((k, i) => {
      const z = C.z + Math.floor(i / 2) * C.step, y = C.y[i % 2], g = new THREE.Group(), o = buildMachine(k, this.mats);
      o.rotation.y = Math.PI / 2;
      still(o);
      g.add(o);
      this.fit(g, C.size, C.x, y, z);
    });
    // The arms there are to better, each on its machine: a shelf over a board.
    const L = ARMS_AT;
    ARM_IDS.forEach((id, i) => {
      const g = new THREE.Group(), o = armSample(id, this.mats);
      o.rotation.y = Math.PI / 2 + 0.35;
      g.add(o);
      this.fit(g, 1.15, L.x, L.shelf, L.z + i * L.step);
      this.armModels.push(o);
    });
    this.counter.root.position.set(OFFICE_AT.x, 0, OFFICE_AT.z);
    this.scene.add(this.counter.root);
    // The mule, whose jets are sold.
    this.mule.root.position.set(MULE_AT.x, 0, MULE_AT.z);
    this.mule.root.rotation.y = 0.5;
    this.scene.add(this.mule.root);
    for (const id of SOLD_MULES) {
      const { root } = buildMule(id);
      root.position.set(MULES_AT[id].x, 0, MULES_AT[id].z);
      root.rotation.y = -2.5;
      root.traverse((o) => (o.castShadow = o.receiveShadow = true));
      still(root);
      this.scene.add(root);
    }
    // What makes her better, each as the thing it is.
    for (const part of Object.keys(HER_AT) as (keyof typeof HER_AT)[]) {
      this.fit(herPartModel(part, this.mats), 1.6, HER_AT[part], 0.55, HER_Z);
    }
    const street = new Set<THREE.Object3D>();
    for (const r of [this.model.root, this.walls.root]) r.traverse((o) => street.add(o));
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && !street.has(o) && o.parent !== this.scene && !(o.material as THREE.Material).transparent) o.castShadow = o.receiveShadow = true;
    });
    this.herModel.root.traverse((o) => (o.castShadow = false));
    // Its leaves move, and shadows here are drawn once: it has none.
    this.shipDoor.root.position.set(GATE_AT.x, 0, GATE_AT.z);
    this.scene.add(this.shipDoor.root);
    this.plinths();
  }

  /** Her hulls, each a small model of her at its size, lying along its plinth. */
  private plinths(): void {
    for (const id of HULL_IDS) {
      const x = HULLS_AT[id], m = buildMothership(id);
      m.flame.removeFromParent();
      m.root.scale.setScalar(PLINTH_SCALE);
      m.root.rotation.y = Math.PI / 2;
      m.root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(m.root), c = b.getCenter(new THREE.Vector3());
      m.root.position.set(x - c.x, 1.08 - b.min.y, HULL_Z - c.z);
      m.root.traverse((o) => (o.castShadow = false));
      still(m.root);
      this.scene.add(m.root);
    }
  }

  /** The seats of the flight simulator and the figure between them (simulator design). */
  private readonly simulator = new SimulatorRoom(this.mats, `${import.meta.env.BASE_URL}sim/`);

  /** The arms on their shelf, as `ARM_IDS`. */
  private readonly armModels: THREE.Group[] = [];

  /** The counter of ground surveys: a world cut open on its screen, cores of rock beside it. */
  private surveyDesk(): void {
    const room = ROOMS.find((r) => r.id === 'library')!, at = inRoom(room, SURVEY_AT.u, SURVEY_AT.v), to = new THREE.Group(), x = 0, z = 0, layers = [0x9a948a, 0xc9c3ae, 0x5d6270, 0xd2a65e, 0x7d7468, 0x9c7b72];
    // Built to be looked at towards more z, as in a far room; the library is a near one.
    to.position.set(at.x, 0, at.z);
    to.rotation.y = Math.PI;
    this.library.add(to);
    this.box(3, 0.12, 1, x, 1, z, 0x6f8a5e, { cast: true }, to);
    this.box(2.8, 1, 0.8, x, 0.5, z, 0x3a414c, { cast: true }, to);
    this.box(1.6, 0.95, 0.06, x, 1.65, z + 0.14, 0x20262f, { cast: true }, to);
    // The screen's picture: layers, and soft spots of ore in them.
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 384;
    c.height = 216;
    if (g) {
      g.fillStyle = '#0b1420';
      g.fillRect(0, 0, 384, 216);
      layers.forEach((l, i) => {
        g.fillStyle = `#${l.toString(16).padStart(6, '0')}`;
        g.beginPath();
        g.moveTo(0, 216);
        for (let k = 0; k <= 384; k += 16) g.lineTo(k, 30 + i * 31 + Math.sin(k / 45 + i * 1.7) * 7);
        g.lineTo(384, 216);
        g.fill();
      });
      for (const [k, y, r, l] of [[80, 70, 34, '#c0704a'], [205, 130, 46, '#e08a4a'], [315, 95, 30, '#ffd24a']] as const) {
        const f = g.createRadialGradient(k, y, 0, k, y, r);
        f.addColorStop(0, l);
        f.addColorStop(1, `${l}00`);
        g.fillStyle = f;
        g.fillRect(k - r, y - r, r * 2, r * 2);
      }
    }
    const map = new THREE.CanvasTexture(c), scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.85), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    map.colorSpace = THREE.SRGBColorSpace;
    scr.position.set(x, 1.65, z + 0.105);
    scr.rotation.y = Math.PI;
    to.add(scr);
    // Cores of the ground, standing in a row at each end.
    for (const [i, dx] of [-1.3, -1.05, 1.05, 1.3].entries()) for (let k = 0; k < 4; k++) {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.13, 14), new THREE.MeshStandardMaterial({ color: layers[(i * 2 + k) % layers.length], roughness: 0.95 }));
      core.position.set(x + dx, 1.125 + k * 0.13, z - 0.12);
      core.castShadow = true;
      to.add(core);
    }
    this.sign('Ground surveys', '', x, 2.29, z + 0.1, 1.7, to, { yaw: Math.PI });
  }

  /** Something whose children are placed flat, as the plan has them, but stand level with the ring's place `s`. */
  private levelWith(s: number, to: THREE.Object3D): THREE.Group {
    const g = new THREE.Group(), f = ringFrame(s, -s, 0);
    g.position.set(f.x, f.y, 0);
    g.rotation.z = f.a;
    to.add(g);
    return g;
  }

  /** The workshop's benches: the parts of a shuttle on the left, the mothership's on the right. */
  private benches(): void {
    const shop = ROOMS.find((r) => r.id === 'workshop')!, g = (this.workshop = this.levelWith(shop.s, this.scene));
    for (const k of PART_SPOTS) {
      const p = inRoom(shop, k.u, k.v), m = shipPartModel(k.part, this.mats);
      m.rotation.y = Math.PI / 2 - 0.35;
      this.fit(m, 1.15, p.x, 0.82, p.z, g);
    }
    for (const k of HER_SPOTS) {
      const p = inRoom(shop, k.u, k.v), m = herPartModel(k.part, this.mats);
      m.rotation.y = -Math.PI / 2 + 0.35;
      this.fit(m, 1.5, p.x, 0.46, p.z, g);
    }
  }
  private workshop!: THREE.Group;
  private readonly trade = this.levelWith(ROOMS.find((r) => r.id === 'trade')!.s, this.scene);
  private readonly library = this.levelWith(ROOMS.find((r) => r.id === 'library')!.s, this.scene);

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

  /** The ships on show, by what each looks like. */
  private readonly hulls = new Map<string, THREE.Object3D>();
  /** The ships, the mule's jets and the signs as they are now. */
  refresh(): void {
    const b = this.host.buyer(), g = this.shown, kept = new Map(this.hulls);
    // A ship that is as she was stays as she is: to build her takes a while.
    this.hulls.clear();
    for (const m of kept.values()) m.removeFromParent();
    const drop = (from: THREE.Object3D) => from.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (o.material instanceof THREE.MeshBasicMaterial) o.material.map?.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    drop(g);
    g.clear();
    this.dots.length = 0;
    this.plan = planBay(b.fleet.list, b.fleet.active);
    const life = this.host.life(), open = life.friends();
    this.station = planStation(this.plan, open, this.toShip);
    this.model.dress(open, life.tree(), life.found().ores.map((o) => RESOURCES[o].color));
    this.crowd.setPlan(this.station);
    this.newcomers();
    this.zone = zoneAt(this.station, this.at);
    if (this.plan.out) this.steps(this.plan.out, g);
    for (const p of this.plan.ships) {
      const s = p.n === null ? null : b.fleet.get(p.n)!, S = SHIPS[p.id];
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(S.footOut + 0.7, S.footOut + 0.7, 0.05, 40), new THREE.MeshStandardMaterial({ color: s ? 0x8a7a3c : 0x4a515c, roughness: 0.9 }));
      pad.position.set(p.x, 0.03, p.z);
      pad.receiveShadow = true;
      const key = `${p.id} ${p.n} ${s?.wrecked} ${JSON.stringify(s?.parts)}`, old = kept.get(key), m = old ?? (s?.wrecked ? buildWreck(p.id, s.parts) : buildLander(p.id, s?.parts));
      kept.delete(key);
      this.hulls.set(key, m);
      if (!old) {
        m.getObjectByName('loadingPortRig')?.removeFromParent();
        if (!s?.wrecked) setLegs(m, -1);
        still(m);
      }
      m.position.set(p.x, 0.05, p.z);
      g.add(pad, m);
      const top = (s?.wrecked ? S.height * 0.8 : S.height) + 0.9;
      if (!s) this.sign(S.name, b.licences.has(p.id) ? credits(S.price) : 'Licence needed', p.x, top, p.z, 2.6, g, { hung: true, colour: b.licences.has(p.id) ? undefined : '#ffb36b' });
      else {
        this.sign(S.name, shuttleSign(s.wrecked, s === b.fleet.flying, b.office.isRented(s.n)), p.x, top, p.z, 2.6, g, { hung: true, colour: s === b.fleet.flying ? '#4fd27a' : '#e6edf3' });
      }
    }
    for (const m of kept.values()) drop(m);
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
    for (const id of HULL_IDS) {
      const H = HULLS[id], x = HULLS_AT[id], here = id === b.hull;
      this.sign(H.name, !b.licences.has(id) ? 'Licence needed' : !here ? credits(H.price) : b.office.own === id ? 'Yours' : 'Rented', x, 0.55, HULL_Z + 0.93, 1.9, g, { lean: 0.35, colour: here ? '#4fd27a' : '#e6edf3' });
      if (!here) continue;
      // The one she is: a ring of light round her on its plinth.
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: 0x4fd27a }));
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(1.55, 1, 1);
      ring.position.set(x, 1.03, HULL_Z);
      g.add(ring);
    }
    this.sign('Better arms for your machines', '', -HALL.x + 0.4, 3.75, ARMS_AT.z + 3 * ARMS_AT.step, 3.6, g, { yaw: Math.PI / 2 });
    ARM_IDS.forEach((id, i) => {
      const L = ARMS_AT, z = L.z + i * L.step, x = L.x + 0.39;
      coatArm(this.armModels[i], this.mats, whiteArm(b.arms[id]));
      this.sign(ARM_NAMES[id], '', x - 0.7, L.shelf + 1.35, z, 1.35, g, { yaw: Math.PI / 2 });
      const next = armOffer(b, id, 'next'), speed = armOffer(b, id, 'speed');
      this.sign('Straight to the next', next.cost === null ? 'Yours' : credits(next.cost), x, L.y.next, z, 1.3, g, { yaw: Math.PI / 2 });
      this.sign(speed.cost === null ? `${ARM_SPEEDS[b.arms[id].speed]} times as fast` : `Faster: ${ARM_SPEEDS[b.arms[id].speed + 1]} times`, speed.cost === null ? 'The best' : credits(speed.cost), x, L.y.speed, z, 1.3, g, { yaw: Math.PI / 2 });
    });
    const j = jetsOffer(b);
    this.sign('Mule jets', j.cost === null ? 'The best' : credits(j.cost), MULE_AT.x, 2.6, MULE_AT.z, 1.7, g, { yaw: 0.7, hung: true });
    for (const id of SOLD_MULES) this.sign(`${MULES[id].name} · ${MULES[id].kg / 1000} t`, credits(MULES[id].price), MULES_AT[id].x, 2.6, MULES_AT[id].z, 1.7, g, { yaw: 0.7, hung: true });
    const full = Math.ceil(Math.min(1, this.host.cargoKg() / herFrame(b.her, b.hull).hold) * this.herModel.boxes.length - 1e-6);
    this.herModel.boxes.forEach((o, i) => (o.visible = i < full));
    this.herModel.bays.forEach((o, i) => (o.visible = i < b.fleet.whole.length));
    this.shopSigns(g);
    this.priceBoard();
    this.showFlight();
    const wall = this.host.wall();
    drawWall(this.model.wall, wall);
    this.model.license(wall.licences, wall.diploma, wall.picture);
    this.model.wallMap.needsUpdate = true;
    this.shadows = true;
    this.plate = '';
    this.showWork();
  }

  /** The door to the ship is open: the flight is paid, and there is a lander for it. */
  private get toShip(): boolean {
    return this.host.flight().paid && this.host.buyer().fleet.whole.length > 0;
  }
  /** At the gangway's end you are aboard; should you come back, you stand before the door. */
  private aboard(): void {
    this.at.x = GATE_AT.x;
    this.at.z = GATE_AT.z + 3;
    this.yaw = 0;
    this.pitch = 0;
    this.close();
    this.onAway();
  }

  /** Whether the next flight is paid, in the corner, on the office's sign and at the door to the ship. */
  private showFlight(): void {
    const line = this.host.flight(), el = this.hud.querySelector<HTMLElement>('.bay-bill')!;
    el.textContent = line.text;
    el.classList.toggle('warn', !line.paid);
    this.counter.show(line.text, line.paid);
    this.shipDoor.show(this.toShip);
    const next = (this.leads = this.host.next()), n = this.hud.querySelector<HTMLElement>('.bay-next')!;
    n.hidden = !next;
    n.querySelector('span')!.textContent = next?.text ?? '';
  }
  private leads: ReturnType<BayHost['next']> = null;
  /** The arrow of what comes next turns with you. */
  private lead(): void {
    if (!this.leads) return;
    this.hud.querySelector<SVGElement>('.bay-next svg')!.style.transform = `rotate(${arrowTurn(this.at, this.yaw, wayTo(this.zone, this.leads.to)).toFixed(3)}rad)`;
  }

  private newcomers(): void {
    const g = this.host.guests();
    this.crowd.guests(g.list, g.away);
  }

  /** The steps up to the door of the shuttle that flies, lit, for that is the way out. */
  private steps(at: { x: number; z: number; back: number }, to: THREE.Object3D): void {
    const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x8a929e, roughness: 0.6 }), lit = new THREE.MeshBasicMaterial({ color: 0x4fd27a });
    const put = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rx = 0) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      o.castShadow = o.receiveShadow = m === steel;
      g.add(o);
    };
    const lean = -0.24;
    for (const s of [-1, 1]) put(0.07, 2.9, 0.09, s * 0.36, 1.42, 0, steel, lean);
    for (let i = 0; i < 8; i++) put(0.68, 0.05, 0.16, 0, 0.3 + i * 0.34, (1.42 - 0.3 - i * 0.34) * Math.tan(-lean), steel);
    // The door in the hull, its frame lit.
    const z = -0.62;
    put(0.86, 1.15, 0.1, 0, 3.1, z, steel);
    for (const s of [-1, 1]) put(0.06, 1.25, 0.14, s * 0.46, 3.1, z, lit);
    for (const s of [-1, 1]) put(0.98, 0.06, 0.14, 0, 3.1 + s * 0.62, z, lit);
    this.sign('Go aboard', '', 0, 2.1, 0.42, 0.95, g, { lean: 0.24, colour: '#4fd27a' });
    g.position.set(at.x, 0, at.z);
    to.add(g);
  }

  /** What the workshop's benches cost now, and the shuttle they are for in light over the middle. */
  private shopSigns(to: THREE.Object3D): void {
    const b = this.host.buyer(), shop = ROOMS.find((r) => r.id === 'workshop')!, g = this.levelWith(shop.s, to), s = this.bench();
    for (const k of PART_SPOTS) {
      const p = inRoom(shop, k.u, k.v), o = partOffer(b, s.n, k.part);
      this.sign(PARTS[k.part].name, o.why === 'Not on a rented ship' ? 'Rented' : o.cost === null ? 'The best' : credits(o.cost), p.x + 0.71, 0.36, p.z, 1.15, g, { yaw: Math.PI / 2 });
    }
    for (const k of HER_SPOTS) {
      const p = inRoom(shop, k.u, k.v), o = herOffer(b, k.part);
      this.sign(HER_PARTS[k.part].name, o.cost === null ? 'The best' : credits(o.cost), p.x - 1.0, 0.36, p.z, 1.3, g, { yaw: -Math.PI / 2, lean: 0.35 });
    }
    const wall = inRoom(shop, 0, shop.d - 0.05);
    this.sign('For your mothership', '', inRoom(shop, 7.2, 0).x + 1.24, 3.25, inRoom(shop, 0, 5.6).z, 3.6, g, { yaw: -Math.PI / 2 });
    this.sign(`For the ${SHIPS[s.id].name}`, s === b.fleet.flying ? 'Flies next' : `Shuttle ${s.n}`, inRoom(shop, -7.35, 0).x - 1.08, 3.1, inRoom(shop, 0, 5.6).z, 3.6, g, { yaw: Math.PI / 2 });
    this.sign('Workshop', '', wall.x, 3.2, wall.z, 3, g, { yaw: Math.PI });
    const h = this.model.holo;
    h.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    h.clear();
    const ship = buildLander(s.id, s.parts);
    ship.getObjectByName('loadingPortRig')?.removeFromParent();
    setLegs(ship, -1);
    ship.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = this.light;
      o.castShadow = o.receiveShadow = false;
    });
    ship.scale.setScalar(2.1 / SHIPS[s.id].height);
    h.add(ship);
  }
  private readonly light = new THREE.MeshBasicMaterial({ color: 0x3fb8d0, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
  /** The shuttle whose parts the workshop is about. */
  private bench(): Buyer['fleet']['flying'] {
    const f = this.host.buyer().fleet, s = this.benchOf === null ? undefined : f.get(this.benchOf);
    return s && !s.wrecked ? s : f.flying;
  }

  /** The trader's wall: what a tonne of some ores brings today, each with its picture. */
  private priceBoard(): void {
    const { canvas, map } = this.model.prices, g = canvas.getContext('2d'), market = this.host.buyer().market, clock = this.host.clock();
    if (!g) return;
    const ores = STORE_ORES.map((id, i) => ({ id, price: market.price({ kind: 'ore', slot: i + 1 }, clock, STORE_ORES) })).filter((o) => o.price > 0).sort((a, b) => a.price - b.price);
    // From the common ones to the dear: eight of them, evenly.
    const shown = Array.from({ length: Math.min(8, ores.length) }, (_, i) => ores[Math.round((i * (ores.length - 1)) / 7)]);
    g.fillStyle = '#10151f';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.textAlign = 'center';
    shown.forEach((o, i) => {
      const x = 64 + i * 128;
      g.fillStyle = '#e6edf3';
      g.font = "600 22px 'Work Sans', system-ui, sans-serif";
      g.fillText(RESOURCES[o.id].name.replace(/ ore$/, ''), x, 122, 122);
      g.fillStyle = '#ffd27a';
      g.font = "700 28px 'Work Sans', system-ui, sans-serif";
      g.fillText(`${o.price < 100 ? o.price.toFixed(1) : Math.round(o.price).toLocaleString('en-US')} cr/t`, x, 160, 124);
      const src = this.host.pictures.ores[o.id];
      if (!src) return;
      const img = new Image();
      img.onload = () => {
        g.drawImage(img, x - 44, 8, 88, 88);
        map.needsUpdate = true;
      };
      img.src = src;
    });
    map.needsUpdate = true;
  }

  // ---------- the board of work (contracts design) ----------

  private hangBoard(): void {
    const B = BOARD, room = ROOMS.find((r) => r.id === 'trade')!, to = this.trade, y = (B.y[0] + B.y[1]) / 2, tall = B.h * 2 + B.gap * 3;
    const face = (kind: 'card' | 'job') => (B[kind].u < 0 ? Math.PI / 2 : -Math.PI / 2);
    const hang = (kind: 'card' | 'job', n: number, map: THREE.CanvasTexture) => {
      const c = cardSpot(kind, n), p = inRoom(room, c.u, c.v), m = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      m.position.set(p.x, c.y, p.z);
      m.rotation.y = face(kind);
      to.add(m);
      return m;
    };
    for (const [kind, name, colour] of [['card', 'Work', 0x2b313b], ['job', 'Your work', 0x23423f]] as const) {
      const row = B[kind].row, wide = (B.w + B.gap) * row + B.gap, out = Math.sign(B[kind].u), p = inRoom(room, B[kind].u + out * 0.05, B[kind].v + B[kind].dir * (wide / 2 - B.gap));
      this.box(0.06, tall, wide, p.x, y, p.z, colour, {}, to);
      this.sign(name, '', p.x, y + tall / 2 + 0.2, p.z, 1.5, to, { yaw: face(kind) });
      for (let n = 0; n < CARDS[kind]; n++) {
        const canvas = document.createElement('canvas');
        canvas.width = CARD_PX.w;
        canvas.height = CARD_PX.h;
        const map = new THREE.CanvasTexture(canvas);
        this.cards.set(`${kind}${n}`, { mesh: hang(kind, n, map), canvas, map });
      }
    }
    // Your stars, in the place beside your third card.
    this.starsAt.width = CARD_PX.w;
    this.starsAt.height = CARD_PX.h;
    hang('job', 3, this.starsMap);
    this.hangSpecial(room, to, y, tall);
  }

  /** Special work beside the door (special contracts design), and how far each client trusts you. */
  private hangSpecial(room: (typeof ROOMS)[number], to: THREE.Object3D, y: number, tall: number): void {
    const B = BOARD, S = SPECIAL_WALL, wide = B.w * 2 + B.gap * 3;
    const plane = (map: THREE.CanvasTexture, u: number, at: number, w: number, h: number) => {
      const p = inRoom(room, u, S.v), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      m.position.set(p.x, at, p.z);
      to.add(m);
      return m;
    };
    for (const [kind, name, side, colour] of [['special', 'Special work', -1, 0x2f2740], ['duty', 'Yours', 1, 0x23423f]] as const) {
      const p = inRoom(room, side * S.trust.u, S.v - 0.05);
      this.box(wide, tall, 0.06, p.x, y, p.z, colour, {}, to);
      this.sign(name, '', p.x, y + tall / 2 + 0.2, p.z + 0.02, 1.5, to);
      for (let n = 0; n < SPECIALS[kind]; n++) {
        const canvas = document.createElement('canvas');
        canvas.width = CARD_PX.w;
        canvas.height = CARD_PX.h;
        const map = new THREE.CanvasTexture(canvas), c = specialSpot(kind, n);
        this.cards.set(`${kind}${n}`, { mesh: plane(map, c.u, c.y, B.w, B.h), canvas, map });
      }
    }
    this.trustAt.width = TRUST_PX.w;
    this.trustAt.height = TRUST_PX.h;
    plane(this.trustMap, S.trust.u, S.trust.y, S.trust.w, S.trust.h);
  }
  private specialOf(t: Thing): SpecialFace | null {
    if (t.kind === 'special') {
      const c = this.special.cards[t.slot];
      return c && { kind: 'offer', ...c };
    }
    const j = t.kind === 'duty' ? this.special.jobs[t.n] : undefined;
    return j ? { kind: 'job', ...j } : null;
  }
  /** Cards opened since they were hung. */
  private readonly read = new Set<string>();
  /** A card hung at this tick of the board says so until it is opened. */
  private markNew(c: HTMLCanvasElement, id: string): void {
    if (!hungNow(id, this.host.clock()) || this.read.has(id)) return;
    const g = c.getContext('2d');
    if (!g) return;
    g.fillStyle = '#4fd27a';
    g.beginPath();
    g.roundRect(14, 66, 92, 40, 20);
    g.fill();
    g.fillStyle = '#10281a';
    g.font = "800 26px 'Work Sans', system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('New', 60, 88);
  }
  private showSpecial(): void {
    this.special = this.host.special();
    for (const kind of ['special', 'duty'] as const) for (let n = 0; n < SPECIALS[kind]; n++) {
      const c = this.cards.get(`${kind}${n}`)!, f = this.specialOf(kind === 'special' ? { kind, slot: n } : { kind, n });
      c.mesh.visible = !!f;
      if (!f) continue;
      drawSpecialCard(c.canvas, f);
      if (f.kind === 'offer') this.markNew(c.canvas, f.offer.id);
      c.map.needsUpdate = true;
    }
    drawTrust(this.trustAt, this.special.clients);
    this.trustMap.needsUpdate = true;
  }
  private openSpecial(f: SpecialFace): void {
    this.hold();
    const o = f.kind === 'offer' ? f.offer : f.job, name = SPECIAL[o.kind].name;
    this.read.add(o.id);
    this.onSpecial(f, {
      take: () => {
        if (f.kind !== 'offer' || !this.host.special().take(f.offer)) return 'That one is gone';
        this.host.bought();
        return `Taken: ${name}${o.time === null ? '' : `. Due in ${timeText(o.time)}`}`;
      },
      collect: () => {
        const p = this.host.special().collect(o.id);
        if (!p) return 'Not yet';
        this.host.bought();
        return [`Paid: ${credits(p.cr)}`, p.level === null ? '' : `${CLIENTS[o.client].name}: they trust you more`, p.gift, p.star ? 'And another star of yours is full' : ''].filter(Boolean).join('. ');
      },
      drop: () => {
        this.host.special().drop(o.id);
        this.host.bought();
        return `Given up: ${name}`;
      },
    });
  }

  /** The scales on the trader's counter, where ore is sold: their screen lit. */
  private sellDesk(): void {
    const p = inRoom(ROOMS.find((r) => r.id === 'trade')!, DESK_AT.u, DESK_AT.v);
    const scr = this.box(1.3, 0.72, 0.08, p.x, 1.62, p.z + 0.36, 0x1f6f86, { glow: true }, this.trade);
    scr.rotation.x = -0.12;
    // On the counter's front, or it would hide the day's prices.
    this.sign('Sell ore', '', p.x, 0.62, p.z - 0.5, 1.7, this.trade, { yaw: Math.PI });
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
    this.showSpecial();
    this.work = this.host.work();
    for (const kind of ['card', 'job'] as const) for (let n = 0; n < CARDS[kind]; n++) {
      const c = this.cards.get(`${kind}${n}`)!, f = this.faceOf(kind === 'card' ? { kind, slot: n } : { kind, n });
      c.mesh.visible = !!f;
      if (f) void drawCard(c.canvas, f, this.host.pictures).then((drawn) => {
        if (drawn && f.kind === 'offer') this.markNew(c.canvas, f.offer.id);
        c.map.needsUpdate = true;
      });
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
      // The next one fills from its foot, part by part.
      const { stars, parts } = this.work, all = partsOf(stars);
      if (all) {
        const x = w / 2 + (stars - 2) * 66, m = g.measureText('★'), top = h / 2 + 20 - m.actualBoundingBoxAscent, tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
        g.save();
        g.beginPath();
        g.rect(x - 33, top + tall * (1 - parts / all), 66, tall);
        g.clip();
        g.fillStyle = '#ffd24f';
        g.fillText('★', x, h / 2 + 20);
        g.restore();
        g.fillStyle = '#cdd5e4';
        g.font = "600 26px 'Work Sans', system-ui, sans-serif";
        g.fillText(`Next star: ${parts} of ${all} contracts`, w / 2, h / 2 + 76);
      }
      this.starsMap.needsUpdate = true;
    }
  }

  /** A card is opened: the screen says all of it, and asks. What came of it is the note you walk on with. */
  private openCard(f: CardFace): void {
    this.hold();
    this.onWork(f, {
      take: () => {
        if (f.kind !== 'offer') return '';
        const o = f.offer;
        if (!this.host.work().take(o.id, o)) return 'That one is gone';
        this.host.bought();
        return `Taken: ${workName(o.work)}. Due in ${timeText(o.time)}`;
      },
      hand: () => {
        const p = f.kind === 'job' ? this.host.work().handOver(f.job.id) : null;
        if (!p) return 'Not yet';
        const after = this.host.work();
        this.host.bought();
        return `Paid: ${p.thing ? thingName(p.thing) : credits(p.cr)}${p.star ? '. That fills a star!' : p.late ? '. Late: nothing for your next star' : after.stars < 5 ? `. Your next star: ${after.parts} of ${partsOf(after.stars)}` : ''}`;
      },
      drop: () => {
        if (f.kind !== 'job') return '';
        this.host.work().drop(f.job.id);
        this.host.bought();
        return `Given up: ${workName(f.job.work)}`;
      },
    });
  }

  // ---------- being there ----------

  get open(): boolean {
    return this.shownNow;
  }

  /** Puts you there; `back`: where you were. */
  enter(how: Arrival = 'ship', note = '', bad = false): void {
    if (!this.shownNow) {
      if (how === 'ship') {
        // Just off the steps, your ship behind you and the way to the street ahead.
        const o = this.plan.out ?? { x: DOOR.x, z: DOOR.z - 4 };
        this.at.x = o.x + 0.9;
        this.at.z = o.z + 1.5;
        this.yaw = Math.atan2(this.at.x - DOOR.x, this.at.z - HALL.z1);
        this.pitch = 0;
      }
      this.v.x = this.v.z = 0;
      this.refresh();
      this.crowd.settle(stationHour(this.host.clock()));
      this.hop.stand();
      this.paint(null);
      this.canvas.style.display = 'block';
      this.shownNow = true;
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
    if (how === 'board') {
      const trade = ROOMS.find((r) => r.id === 'trade')!, p = inRoom(trade, -1.4, 3.9);
      this.at.x = p.x;
      this.at.z = p.z;
      this.yaw = Math.PI / 2;
      this.pitch = 0.06;
    }
    this.resume(note, false, bad);
  }

  /** You walk again, after the list; `same`: nothing here changed; `bad`: the note is a warning. */
  resume(note = '', same = false, bad = false): void {
    if (this.input) return;
    this.v.x = this.v.z = 0;
    if (!same) this.refresh();
    this.hud.hidden = false;
    this.say(note, bad);
    const input = (this.input = new Input(this.canvas));
    input.onLook = (dx, dy) => {
      this.yaw -= dx * O.look;
      this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch - dy * O.look));
    };
    input.onPress = (a) => {
      if (a === 'board') this.use();
      else if (a === 'equipment') this.list('all');
      // The first Esc frees the mouse and is the browser's own; the next one comes here.
      else if (a === 'unfocus' && document.pointerLockElement !== this.canvas) this.list('all');
    };
    input.lock();
  }

  /** You stand still: a list is open over the picture, which goes on. */
  private hold(): void {
    this.input?.dispose();
    this.input = null;
    this.hud.hidden = true;
  }
  private list(what: ListKind): void {
    this.hold();
    this.onList(what);
  }

  /** The suits on the rack in the real body, and the cards with their new pictures. */
  private realSuits(): void {
    this.rack.redraw();
    this.simulator.stand();
    this.showWork();
    this.shadows = true;
  }

  /** The real people take the figures' place: at once, or once their shaders are ready. */
  private realPeople(kit: Kit, now: boolean): void {
    let people: CrowdPeople;
    try {
      people = new CrowdPeople(kit, this.model.soft);
    } catch (err) {
      console.warn(`The real people could not be drawn: ${errText(err)}`);
      return;
    }
    const swap = () => {
      this.crowdPeople = people;
      this.scene.add(people.root);
      if (this.crowdModel) {
        this.crowdModel.root.removeFromParent();
        this.crowdModel.dispose();
        this.crowdModel = null;
      }
    };
    if (now) swap();
    else people.compile(this.renderer, this.camera, this.scene).catch((err) => console.warn(`The people's shaders were not made ready: ${errText(err)}`)).then(swap);
  }

  close(): void {
    this.token++;
    this.panel?.close();
    this.panel = null;
    this.crowd.with = null;
    this.hold();
    this.shownNow = false;
    this.canvas.style.display = 'none';
  }

  private say(text: string, bad: boolean): void {
    this.note = text;
    this.bad = bad;
    // Longer to read, longer there.
    this.noteFor = Math.max(4, text.length * 0.07);
    const n = this.hud.querySelector<HTMLElement>('.bay-note')!;
    n.hidden = !text;
    n.textContent = text;
    n.classList.toggle('bad', bad);
  }

  private frame(dt: number): void {
    const input = this.input, cam = this.camera, el = this.canvas, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (el.width !== Math.floor(w * dpr) || el.height !== Math.floor(h * dpr)) {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(Math.floor(w * dpr), Math.floor(h * dpr), false);
      this.picture.size(Math.floor(w * dpr), Math.floor(h * dpr));
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
    this.host.pass(dt);
    this.time += dt;
    const hour = stationHour(this.host.clock());
    this.crowd.step(dt, hour, this.at);
    if ((this.lookUp -= dt) <= 0) this.paint('dawn');
    let jump = false;
    if (input) {
      const m = moveInput(input.frameHeld(), this.yaw), l = Math.hypot(m.forward, m.strafe) || 1, speed = m.run ? O.run : O.walk, c = Math.cos(this.yaw), s = Math.sin(this.yaw), k = 1 - Math.exp(-O.accel * dt);
      jump = m.jump;
      this.v.x += (((m.strafe * c - m.forward * s) / l) * speed - this.v.x) * k;
      this.v.z += (((-m.strafe * s - m.forward * c) / l) * speed - this.v.z) * k;
      const x0 = this.at.x, z0 = this.at.z;
      walkIn(this.station, this.at, this.v.x * dt, this.v.z * dt, O.radius, true, this.hop.feet > 0.4 ? [] : this.crowd.inWay(this.at, dt, this.inWay), this.hop.feet);
      input.endFrame();
      this.stepped += Math.min(1, Math.hypot(this.at.x - x0, this.at.z - z0));
      if (atHatch(this.at)) return this.aboard();
    }
    this.hop.step(dt, jump, groundAt(this.station, this.at, this.hop.feet), headroom(this.station, this.at));
    // In the gangway the door stays open behind you.
    this.shipDoor.step(dt, Math.hypot(this.at.x - GATE_AT.x, Math.max(0, this.at.z - GATE_AT.z)));
    if (this.panel && this.crowd.with) this.face(this.crowd.with, dt);
    const shut = this.host.shut();
    let zone = zoneAt(this.station, this.at);
    if (shut && zone.id === shut.room) {
      // Back out by the door you came in at.
      const r = ROOMS.find((k) => k.id === shut.room)!, d = inRoom(r, 0, -0.9);
      this.at.x = d.x;
      this.at.z = d.z;
      this.v.x = this.v.z = 0;
      zone = zoneAt(this.station, this.at);
      this.say(`Something hit it. Shut for ${timeText(shut.left)} more`, true);
    }
    this.zone = zone;
    this.bar(shut?.room ?? null);
    const f = frameAt(this.station, this.at, this.here), eye = O.eye + this.hop.feet + Math.sin(this.stepped * 3.4) * 0.025, up = this.dir;
    // Up is towards the ring's middle; the light comes with you round it, as every floor has its own above.
    up.set(-Math.sin(f.a), Math.cos(f.a), 0);
    cam.position.set(f.x + up.x * eye, f.y + up.y * eye, this.at.z);
    this.hemi.position.copy(up);
    // Shadows are the bay's, and drawn with the light as it falls there.
    const a = this.shadows ? 0 : f.a;
    this.sun.position.set(12 * Math.cos(a) - 30 * Math.sin(a), 12 * Math.sin(a) + 30 * Math.cos(a), 18);
    const shadows = this.shadows;
    this.shadows = false;
    cam.quaternion.setFromAxisAngle(AXIS, f.a).multiply(this.turn.setFromEuler(EULER.set(this.pitch, this.yaw, 0)));
    cam.updateMatrixWorld();
    // What is looked at is found on the flat plan.
    const cp = Math.cos(this.pitch), flat = [this.at.x, eye, this.at.z] as const;
    const near = this.crowd.near(this.at, 3.2).map((p): Target => {
      const up = -0.42 * p.sat;
      return { thing: { kind: 'person', id: p.n }, lo: [p.x - 0.27, 0.1, p.z - 0.27], hi: [p.x + 0.27, 1.82 * p.looks.tall + up, p.z + 0.27], reach: 3 };
    });
    this.target = lookedAt(near.length ? [...near, ...zone.targets] : zone.targets, flat, [-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp]);
    const look = { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    if (this.crowdPeople) this.crowdPeople.update(this.crowd.people, this.station, this.at, look, this.time, dt);
    else this.crowdModel?.update(this.crowd.people, this.station, this.at, look, this.time);
    const night = nightAt(hour), s = zone.s ?? this.at.x;
    this.walls.update(dt, this.time, night, duskAt(hour), zone.id, s);
    this.model.sky.rotation.z += dt * 0.012;
    this.model.holo.children[0]?.rotateY(dt * 0.5);
    if ((this.simulator.root.visible = zone.id === 'simulator' || Math.abs(wrap(this.at.x + 1)) < 24)) this.simulator.update(this.at.x, this.at.z, this.time);
    this.model.sight(zone.id, s);
    this.model.step({ t: this.time, dt, hour, night });
    this.lighten(zone.id, s, night);
    const place = this.hud.querySelector('.bay-place')!, text = `${zone.name} · ${hourText(hour)}`;
    if (place.textContent !== text) place.textContent = text;
    for (const { o, t } of this.dots) {
      if (!(o.visible = zone.id === 'bay')) continue;
      const p = markOn(t, this.at.x, this.at.z), e = { x: flat[0], y: flat[1], z: flat[2] }, x = p[0] - e.x, y = p[1] - e.y, z = p[2] - e.z, l = Math.hypot(x, y, z);
      // Only on what a look at it would find: none shows through the ship.
      o.visible = l < t.reach && lookedAt(this.plan.targets, [e.x, e.y, e.z], [x / l, y / l, z / l]) === t;
      o.position.set(...p);
    }
    if (this.noteFor > 0 && (this.noteFor -= dt) <= 0) {
      this.say('', false);
      this.sure = false;
    }
    this.drawPlate();
    this.lead();
    // Shadows are drawn with the whole scene there, not with what a portrait shows.
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
    const out = shadows || this.model.sees('bay') ? [] : this.inBay.filter((o) => o.visible);
    for (const o of out) o.visible = false;
    this.picture.draw(this.model.floorOf(zone.id), night);
    for (const o of out) o.visible = true;
    this.picture.watch(dt);
    if (this.wait) this.await(dt, this.model.ready(zone.id, s));
  }

  /** s for which the station has been waited for, or 0 once it is there. */
  private wait = 0.001;
  private await(dt: number, ready: boolean): void {
    const dark = this.hud.querySelector<HTMLElement>('.bay-dark')!;
    this.wait += dt;
    dark.classList.toggle('on', !(ready || this.wait > 12));
    if (ready || this.wait > 12) this.wait = 0;
  }

  /** People and wares: lit from above in the colour of the place's lamps, and by what the place looks like all round. */
  private lighten(zone: Zone['id'], s: number, night: number): void {
    const { map, turn } = this.model.envOf(zone, s), bay = zone === 'bay';
    this.model.toneOf(zone, s, this.tone);
    this.scene.environment = map;
    this.scene.environmentIntensity = 0.9;
    this.scene.environmentRotation.z = turn;
    this.hemi.color.setHex(HEMI).lerp(this.tone, 0.35 + 0.5 * night);
    this.sun.color.setHex(SUN).lerp(this.tone, 0.35 + 0.5 * night);
    this.hemi.intensity = (bay ? 1.35 : 2.3) * (1 - 0.6 * night);
    this.sun.intensity = (bay ? 2.4 : 1.7) * (1 - 0.7 * night);
    // The walls' light is part of a place's own: taken anew when another world has grown over them.
    const grown = Math.floor(this.walls.grown * 4) / 4;
    if (grown !== this.grown) this.model.renew();
    this.grown = grown;
    this.model.portrait(zone, s, this.scene, (only, at) => {
      const hid = this.scene.children.filter((o) => o.visible && o !== this.model.root && o !== this.walls.root && !(o instanceof THREE.Light));
      for (const o of hid) o.visible = false;
      this.walls.sight(only, at);
      return () => {
        for (const o of hid) o.visible = true;
        this.walls.sight(zone, s);
      };
    });
  }
  private readonly tone = new THREE.Color();
  private grown = 1;

  /** Beams across the door of the room that is shut. */
  private barred: { room: string; o: THREE.Group } | null = null;
  private bar(room: string | null): void {
    if ((this.barred?.room ?? null) === room) return;
    this.barred?.o.removeFromParent();
    this.barred = null;
    const r = ROOMS.find((k) => k.id === room);
    if (!r) return;
    const g = this.levelWith(r.s, this.scene), z = inRoom(r, 0, -0.12).z, amber = new THREE.MeshStandardMaterial({ color: 0xe8a020, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x22252c, roughness: 0.8 });
    for (const [y, lean] of [[0.7, 0.12], [1.5, -0.14], [2.2, 0.08]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.24, 0.08), amber);
      b.position.set(r.s, y, z);
      b.rotation.z = lean;
      for (let i = -3; i <= 3; i += 2) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.25, 0.09), dark);
        s.position.x = i * 0.42;
        b.add(s);
      }
      g.add(b);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff4030 }));
    lamp.position.set(r.s, 2.75, z);
    g.add(lamp);
    this.barred = { room: r.id, o: g };
  }

  /** What E does at a thing: an offer, or picking the shuttle that flies. */
  offerAt(t: Thing): Offer | null {
    const b = this.host.buyer();
    switch (t.kind) {
      case 'mine': return t.part ? partOffer(b, t.n, t.part) : b.fleet.get(t.n)?.wrecked ? rebuildOffer(b, t.n) : null;
      case 'item': return itemOffer(b, t.id);
      case 'machine': return machineOffer(b, t.id);
      case 'jets': return jetsOffer(b);
      case 'mule': return muleOffer(b, t.id);
      case 'arm': return armOffer(b, t.id, t.what);
      case 'her': return herOffer(b, t.part);
      case 'part': return partOffer(b, this.bench().n, t.part);
      default: return null;
    }
  }

  /** E at what is looked at. */
  use(): void {
    const t = this.target?.thing, b = this.host.buyer();
    if (!t) return;
    switch (t.kind) {
      case 'desk': return this.list('trade');
      case 'office': return this.list('office');
      case 'survey': return this.list('survey');
      case 'counter': return void (this.minded('mara', 'trade-counter') || this.list('trade'));
      // Shut, the door says why at the office; open, you walk through it.
      case 'gate': return void (this.toShip || this.list('office'));
      case 'aboard':
        this.close();
        return this.onAway();
      case 'smith': return void (this.minded('tomas', 'shop-counter') || this.nextBench());
      case 'bed': return this.sleep();
      case 'person': {
        const p = this.crowd.people[t.id];
        // The clerk is the office: E at her opens its screen.
        return p.who?.id === CLERK.id ? this.list('office') : this.greet(p);
      }
      case 'map': case 'keep': return;
      case 'laws': return this.list('laws');
      case 'seat': return this.list(t.ship === 'lander' ? 'simLander' : 'simHer');
      case 'door': return this.say(HOMES[t.n].who ? 'Nobody opens. You do not know each other well enough yet' : 'Nobody opens', true);
      case 'shelves': return this.list('shelves');
      case 'cases': return this.list('stones');
      case 'books': return this.list('books');
      case 'basket': return this.did(this.host.life().basket());
      case 'wants': return this.did(this.host.life().bring());
      case 'class': return this.did(this.host.life().tell(stationHour(this.host.clock())));
      case 'stage': return this.did(this.host.life().show(stationHour(this.host.clock())), true);
      case 'pool': return this.did(this.host.life().bathe(), true);
      case 'world': {
        this.did(this.host.life().paint(t.id));
        return this.paint('paid');
      }
    }
    if (t.kind === 'card' || t.kind === 'job') {
      // As it stands now: time went by, and goods came or went, since the wall was drawn.
      this.work = this.host.work();
      const f = this.faceOf(t);
      if (f) this.openCard(f);
      return;
    }
    if (t.kind === 'special' || t.kind === 'duty') {
      this.special = this.host.special();
      const f = this.specialOf(t);
      if (f) this.openSpecial(f);
      return;
    }
    if (t.kind === 'sale' || t.kind === 'hull') return this.say(AT_OFFICE, false);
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
    this.say(o.done ?? `${o.name} bought for ${credits(o.cost!)}`, false);
    this.refresh();
  }

  /** Has the walls show the day's world; all of them are made, one after the other, while you are here. */
  private paint(how: 'dawn' | 'paid' | null): void {
    this.lookUp = 1;
    this.world = this.host.life().world();
    this.walls.show(this.world, how, this.renderer, this.camera, this.scene);
    if (how) this.allWorlds ||= this.walls.prepare(this.renderer, this.camera, this.scene);
  }

  /** Something was done in a room; `long`: hours went by, and people are elsewhere now. */
  private did(d: Did, long = false): void {
    if (d.no) return this.say(d.text, true);
    if (long) {
      this.paint(null);
      this.dark();
      this.crowd.settle(stationHour(this.host.clock()));
    }
    this.host.bought();
    this.refresh();
    this.say(d.text, false);
  }
  /** It goes dark for a moment. */
  private dark(): void {
    const dark = this.hud.querySelector<HTMLElement>('.bay-dark')!;
    dark.classList.add('on');
    setTimeout(() => dark.classList.remove('on'), 700);
  }

  /** Whoever minds a counter is spoken to there; false when nobody does. */
  private minded(who: string, spot: string): boolean {
    if (!this.crowd.isAt(who, spot)) return false;
    this.greet(this.crowd.people.find((p) => p.who?.id === who)!);
    return true;
  }

  private panel: TalkPanel | null = null;
  /** Somebody is spoken to: a conversation, or a word from those who have no more. */
  private greet(p: Person): void {
    if (p.who?.id === 'dealer') return this.list('dealer');
    const hello = this.crowd.greet(p), w = p.who, talk = w && this.host.talk(w.id);
    if (!w || !talk) return this.say(`“${hello}”`, false);
    let did = false;
    this.hold();
    this.crowd.with = p;
    this.panel = new TalkPanel(this.hud.parentElement!, { name: w.name, role: w.role, faces: this.host.face(w.id, w.looks) }, talk, {
      money: () => credits(this.host.buyer().market.money),
      picked: () => {
        did ||= talk.deeds > 0;
        if (did) this.host.bought();
        else this.host.said();
      },
      end: () => {
        this.panel = null;
        this.crowd.with = null;
        this.host.said();
        if (talk.opens === 'sell') return this.onList('trade');
        this.resume(talk.over && talk.text ? `“${talk.text}”` : '', !did);
        if (talk.opens === 'bench') this.nextBench();
      },
    });
  }
  /** You look at whom you talk with, over the words. */
  private face(p: Person, dt: number): void {
    const dx = wrap(p.x - this.at.x), dz = p.z - this.at.z, d = Math.hypot(dx, dz), k = 1 - Math.exp(-dt * 6), t = Math.atan2(-dx, -dz) - this.yaw;
    this.yaw += (t - Math.PI * 2 * Math.round(t / (Math.PI * 2))) * k;
    // Their head stands above the panel.
    this.pitch += (Math.atan2(1.6 * p.looks.tall - 0.42 * p.sat - O.eye, d) - 0.17 - this.pitch) * k;
  }

  /** The mechanic lays out the parts of the next of your shuttles. */
  private nextBench(): void {
    const all = this.host.buyer().fleet.list.filter((s) => !s.wrecked), now = this.bench(), next = all[(all.findIndex((s) => s.n === now.n) + 1) % Math.max(1, all.length)];
    if (!next || next.n === now.n) return this.say(`“It is all on the benches: the ${SHIPS[now.id].name}'s on the left, your mothership's on the right.”`, false);
    this.benchOf = next.n;
    this.refresh();
    this.say(`“The ${SHIPS[next.id].name}, then. Its parts are on the left.”`, false);
  }

  /** You sleep until the morning, and at least eight hours go by for your bases; work that would run out in them is asked about first. */
  private sleep(): void {
    const long = untilHour(this.host.clock(), WALLS.wake, SLEEP) + 1, late = this.work.jobs.filter((j) => j.left >= 0 && j.left < long);
    if (late.length && !this.sure) {
      this.say(`Your work “${workName(late[0].job.work)}” ends in ${timeText(late[0].left)}. E again: sleep anyway`, true);
      this.sure = true;
      return;
    }
    this.sure = false;
    const why = this.host.rest(long);
    if (why) return this.say(why, true);
    this.dark();
    this.paint(null);
    this.hop.stand();
    this.crowd.settle(stationHour(this.host.clock()));
    this.refresh();
    this.say(`Good morning. It is ${hourText(stationHour(this.host.clock()))}, and your bases worked on for eight hours`, false);
  }

  private drawPlate(): void {
    const seen = this.target, b = this.host.buyer(), m = this.mark;
    // An empty place of the board is nothing to look at.
    const t = seen && (seen.thing.kind === 'card' || seen.thing.kind === 'job') && !this.faceOf(seen.thing) || seen && (seen.thing.kind === 'special' || seen.thing.kind === 'duty') && !this.specialOf(seen.thing) ? null : seen;
    m.visible = !!t && !PLAIN.has(t.thing.kind) && !(t.thing.kind === 'mine' && !t.thing.part) && t.thing.kind !== 'sale';
    if (t && m.visible) {
      m.scale.set(t.hi[0] - t.lo[0], t.hi[1] - t.lo[1], t.hi[2] - t.lo[2]);
      const y = (t.lo[1] + t.hi[1]) / 2, x = (t.lo[0] + t.hi[0]) / 2, s = this.zone.s, f = ringFrame(s ?? x, s === null ? 0 : x - s, 0);
      m.position.set(f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, (t.lo[2] + t.hi[2]) / 2);
      m.rotation.z = f.a;
    }
    const key = this.host.flight().text + (t ? `${JSON.stringify(t.thing)}${Math.floor(b.market.money)}${t.thing.kind === 'wants' || t.thing.kind === 'laws' ? Math.floor(this.time / 10) : ''}${this.benchOf}${t.thing.kind === 'world' ? this.world : ''}${t.thing.kind === 'counter' || t.thing.kind === 'smith' ? this.crowd.isAt('mara', 'trade-counter') || this.crowd.isAt('tomas', 'shop-counter') : ''}` : `none${b.market.money}`);
    if (key === this.plate) return;
    this.plate = key;
    this.hud.querySelector('.bay-money')!.textContent = credits(b.market.money);
    this.showFlight();
    const el = this.hud.querySelector<HTMLElement>('.bay-plate')!;
    el.hidden = !t;
    if (t) el.innerHTML = this.plateOf(t.thing, b);
  }

  private plateOf(t: Thing, b: Buyer): string {
    switch (t.kind) {
      case 'office': return `<b>The flight office</b><p>${esc(this.host.flight().text)}</p><u>E: choose and pay for the flight</u>`;
      case 'gate': return this.toShip ? '<b>To your ship</b><p>Flight paid</p><u>The door is open: walk through</u>' : `<b>To your ship</b><p>${esc(this.host.flight().paid ? 'Choose a lander at the flight office first' : this.host.flight().text)}</p><u>E: the flight office</u>`;
      case 'hull': return hullPlate(b, t.id);
      case 'desk': return '<b>The scales</b><p>Sell what is in her hold and in your store</p><u>E: sell ore</u>';
      case 'survey': return '<b>Ground surveys</b><p>What may lie in a world\'s ground, how deep, and why</p><u>E: open</u>';
      case 'aboard': return '<b>Your ship</b><p>It takes you over to her, and she undocks</p><u>E: go aboard and fly</u>';
      // The scales and the benches do without those who mind them, or a night would shut the shop.
      case 'counter': return `<b>${this.crowd.isAt('mara', 'trade-counter') ? 'Mara Voss, trader' : 'The scales'}</b><p>${this.crowd.isAt('mara', 'trade-counter') ? 'Buys ore and goods at the day\'s prices' : 'Nobody is behind the counter; the scales pay the same'}</p><u>E: ${this.crowd.isAt('mara', 'trade-counter') ? 'talk and sell' : 'sell'}</u>`;
      case 'person': {
        const p = this.crowd.people[t.id];
        return p.who ? `<b>${esc(p.who.name)}</b><p>${esc(p.who.role)}</p><u>E: ${p.who.id === CLERK.id ? 'the flight office' : 'talk'}</u>` : '<b>Somebody of the station</b><u>E: greet</u>';
      }
      case 'smith': return `<b>${this.crowd.isAt('tomas', 'shop-counter') ? 'Tomas Okoro, mechanic' : 'The workshop\'s counter'}</b><p>The benches hold the parts of the ${esc(SHIPS[this.bench().id].name)}</p><u>E: ${this.crowd.isAt('tomas', 'shop-counter') ? 'talk' : b.fleet.list.filter((s) => !s.wrecked).length > 1 ? 'another of your shuttles' : 'look'}</u>`;
      case 'bed': return `<b>Your bed</b><p>It is ${hourText(stationHour(this.host.clock()))}. Bases work on for eight hours while you sleep, and work you took on does not wait</p><u>E: sleep until the morning</u>`;
      case 'seat': return `<b>Flight simulator: ${t.ship === 'lander' ? 'the lander' : 'the mothership'}</b><p>Licences, lessons and free flight. A crash in here does nothing</p><u>E: sit down</u>`;
      case 'map': return '<b>The station</b><p>One street, all the way round: 290 m</p>';
      case 'door': {
        const h = HOMES[t.n], n = h.who && NAMED.find((k) => k.id === h.who);
        return n ? `<b>${esc(n.name)}</b><p>The door is shut. Talk with them more, and it will be open</p>` : '<b>A home</b><p>There is no name on the door</p>';
      }
      case 'keep': {
        const k = HOMES.find((h) => h.who === t.who)!.keep;
        return `<b>${esc(k.name)}</b><p>${esc(k.says)}</p>`;
      }
      case 'shelves': return `<b>Storehouse</b><p>Keep ore here until its price is good. ${rentText(this.host.life().rentADay)}</p><u>E: open</u>`;
      case 'books': return `<b>Books on geology</b><p>Where to find what, and why it is there</p><u>E: read</u>`;
      case 'cases': {
        const f = this.host.life().found();
        return `<b>Stones you have dug</b><p>${f.ores.length} ores and ${f.rocks.length} rocks, each with a page</p><u>E: read</u>`;
      }
      case 'basket': return `<b>A basket of fresh food</b><p>On the next trip, whoever goes down carries a tenth more and uses less air</p><u class="${this.host.life().fed ? 'no' : ''}">${this.host.life().fed ? 'You have one aboard' : `E: buy for ${credits(LIFE.basket)}`}</u>`;
      case 'wants': {
        const w = this.host.life().wanted();
        if (!w || w.done) return `<b>The machine deck</b><p>Everything runs${w ? `. They will need something else in ${timeText(w.left)}` : ''}</p>`;
        const t0 = `${w.kg / 1000} t of ${esc(goodName(w.ore).toLowerCase())}`, all = w.have + 1e-6 >= w.kg;
        return `<b>Wanted: ${t0}</b><p>They pay ${credits(w.cr)} for it, for another ${timeText(w.left)}</p><u class="${all ? '' : 'no'}">${all ? 'E: hand it over' : `You have ${(Math.floor(w.have / 100) / 10).toLocaleString('en-US')} t`}</u>`;
      }
      case 'class': return `<b>The class</b><p>They know ${this.host.life().told} world${this.host.life().told === 1 ? '' : 's'} from you</p><u>E: tell them about a world</u>`;
      case 'laws': {
        const { laws, clock } = this.host.laws(), b = laws.bill(clock);
        return `<b>The council’s board</b><p>${laws.inForce(clock).length} in force${b ? `. Voted on in ${timeText(laws.left(clock))}: ${esc(lawName(b.law))}` : ''}</p><u>E: read</u>`;
      }
      case 'stage': return `<b>The theatre</b><p>Every evening from ${LIFE.shows[0]}. It takes two hours, and people talk</p><u>E: a seat for ${credits(LIFE.ticket)}</u>`;
      case 'world': {
        const w = WALL_WORLDS[t.id], on = this.world === t.id;
        return `<b>${w.name}</b><p>${w.about}</p><u class="${!on && b.market.money < WALLS.price ? 'no' : ''}">${on ? 'On the walls until dawn' : `E: put it on every wall until dawn, for ${credits(WALLS.price)}`}</u>`;
      }
      case 'pool': return `<b>The warm pool</b><p>An hour. It does the hurt good</p><u>E: go in for ${credits(LIFE.bath)}</u>`;
    }
    const sp = this.specialOf(t);
    if (sp) {
      const o = sp.kind === 'offer' ? sp.offer : sp.job;
      return `<b>${esc(CLIENTS[o.client].name)}: ${esc(SPECIAL[o.kind].name.toLowerCase())}</b><p>${esc(credits(o.cr))}${sp.kind === 'job' ? ` · ${esc(o.kind && sp.job.end === 'won' ? 'done' : sp.line)}` : ''}</p><u class="${sp.kind === 'offer' && sp.why ? 'no' : ''}">E: ${sp.kind === 'job' && sp.job.end === 'won' ? 'take your pay' : 'open it'}${sp.kind === 'offer' && sp.why ? ` · ${esc(sp.why)}` : ''}</u>`;
    }
    const f = this.faceOf(t);
    if (f) {
      const o = f.kind === 'offer' ? f.offer : f.job, name = workName(o.work), head = `<b>${esc(name.charAt(0).toUpperCase() + name.slice(1))}</b>`;
      if (f.kind === 'offer') return `${head}<p>${esc(payText(o))} · ${timeText(o.time)}</p><u class="${f.why ? 'no' : ''}">E: open it${f.why ? ` · ${esc(f.why)}` : ''}</u>`;
      return `${head}<p>${f.left < 0 ? 'Late' : `${timeText(f.left)} left`} · ${o.thing && f.left >= 0 ? esc(thingName(o.thing)) : credits(f.cr)}</p><u class="${f.missing ? 'no' : ''}">E: open it · ${f.missing ? esc(f.missing) : 'ready to hand over'}</u>`;
    }
    const o = this.offerAt(t), s = t.kind === 'mine' ? b.fleet.get(t.n)! : null;
    const does = o ? (o.cost === null ? `<u>${esc(o.why!)}</u>` : `<u class="${o.why ? 'no' : ''}">${o.why ? `${credits(o.cost)} · ${esc(o.why)}` : `E: buy for ${credits(o.cost)}`}</u>`)
      : `<u>${s && b.fleet.flying === s ? 'It flies next' : 'E: fly this one next'}</u>`;
    if (t.kind === 'sale') return `<b>${esc(SHIPS[t.id].name)}</b><p>${esc(SHIPS[t.id].about)}</p>${habitText(t.id)}${bars(SHIPS[t.id])}<p>${priceLine(SHIPS[t.id].rent, SHIPS[t.id].price)}</p>${toHave(b, t.id)}`;
    if (s && t.kind === 'mine') {
      if (!t.part) {
        const held = b.office.isRented(s.n) ? `<p>Rented: ${credits(SHIPS[s.id].rent)} a trip</p>` : '';
        return `<b>${esc(o?.name ?? SHIPS[s.id].name)}</b>${held}${habitText(s.id)}${o ? `<p>${esc(o.about)}</p>` : bars(shipSpec(s.id, s.parts))}${does}`;
      }
      return `<b>${esc(PARTS[t.part].name)}</b>${pips(s.parts[t.part as PartId], PARTS[t.part].cost.length)}<p>${esc(o!.about)}</p>${does}`;
    }
    const p = t.kind === 'part' ? pips(this.bench().parts[t.part], PARTS[t.part].cost.length) : t.kind === 'her' ? pips(b.her[t.part], HER_PARTS[t.part].cost.length) : t.kind === 'jets' ? pips(b.jets, 3) : t.kind === 'arm' ? pips(b.arms[t.id][t.what], ARM_PRICES[t.id][t.what].length) : '';
    return `<b>${esc(o!.name)}</b>${p}<p>${esc(o!.about)}</p>${does}`;
  }
}

/** The lamps' two lights by day. */
const HEMI = 0xdfe8f5, SUN = 0xfff2dd;
const LIFE = T.stationLife, WALLS = T.stationWalls;
const AXIS = new THREE.Vector3(0, 0, 1), EULER = new THREE.Euler(0, 0, 0, 'YXZ');
/** What is looked at without a frame round it. */
const PLAIN = new Set<Thing['kind']>(['desk', 'office', 'gate', 'survey', 'counter', 'smith', 'aboard', 'map', 'person', 'shelves', 'basket', 'class', 'wants', 'laws', 'cases', 'books', 'seat', 'stage', 'pool', 'door', 'keep', 'world']);
const pips = (have: number, of: number): string => `<span class="pips">${Array.from({ length: of }, (_, i) => `<i class="${i < have ? 'on' : ''}"></i>`).join('')}</span>`;
/** A ship's four strengths as bars, against the most any has as bought. */
function bars(s: ShipSpec): string {
  const all = Object.values(SHIPS) as ShipSpec[], row = (name: string, of: (x: ShipSpec) => number, text: string) => `<label>${name}<i><i style="width:${Math.min(100, (100 * of(s)) / Math.max(...all.map(of)))}%"></i></i><small>${text}</small></label>`;
  return `<div class="strong">${row('Hold', (x) => x.holdKg, `${Math.round(s.holdKg / 1000)} t`)}${row('Quick', (x) => x.tiltRate, '')}${row('Range', (x) => x.tank, '')}${row('Seats', (x) => x.seats, String(s.seats))}</div>`;
}

/** A mothership on its plinth: what she carries with your steps, against the most any of the three would, her prices and the way to the office. */
function hullPlate(b: Buyer, id: HullId): string {
  const H = HULLS[id], all = HULL_IDS.map((k) => herFrame(b.her, k)), f = herFrame(b.her, id), here = id === b.hull, own = b.office.own;
  const row = (name: string, of: 'hold' | 'tank' | 'places', text: string) => `<label>${name}<i><i style="width:${(100 * f[of]) / Math.max(...all.map((x) => x[of]))}%"></i></i><small>${text}</small></label>`;
  const trade = own !== null && own !== id ? tradeIn(own, b.office.herPaid) : 0;
  const worth = trade ? `<p>Yours counts ${credits(trade)}${trade > H.price ? `; buying, ${credits(trade - H.price)} back` : ''}</p>` : '';
  const strong = `<div class="strong">${row('Hold', 'hold', `${Math.round(f.hold / 1000)} t`)}${row('Tank', 'tank', `${Math.round(f.tank)} t`)}${row('Places', 'places', String(f.places))}</div>`;
  const held = own === id ? (here ? 'Yours: she flies' : 'Yours: she stays at the station') : here ? `Rented for this trip: ${credits(H.rent)}` : priceLine(H.rent, H.price);
  return `<b>${esc(H.name)}</b><p>${esc(H.about)}</p>${habitText(id)}${strong}<p>${held}</p>${worth}${toHave(b, id)}`;
}
/** How she flies that is hers alone. */
const habitText = (id: Craft): string => (habitLine(id) ? `<p class="habit">${esc(habitLine(id))}</p>` : '');
/** The way to have her: at the office, or first her licence. */
const toHave = (b: Buyer, id: Craft): string => (b.licences.has(id) ? `<u>${AT_OFFICE}</u>` : `<u class="no">🔒 ${b.licences.why(id)}</u>`);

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
