import * as THREE from 'three';
import type { Action } from '../data/keys';
import { TUNING as T } from '../data/tuning';
import { material } from '../geology/materials';
import type { PlanetData } from '../planetgen/generate';
import { PlanetScene } from '../scene/planetScene';
import { commoditiesOf, typeOf } from '../viewer/model';
import { crackStage, health } from '../voxel/damage';
import type { Vec3 } from '../voxel/solidity';
import { Breathing } from './breathing';
import { shoulderDistance, shoulderPoint } from './camera';
import { Cargo } from './cargo';
import { Crew } from './crew';
import { Gear } from './gear';
import { Input, moveInput } from './input';
import { Lander } from './lander';
import { buildAstronaut, buildBody, buildLander, buildLaserTool } from './landerModel';
import { loadEffect, suitLimitKg, type LoadEffect } from './load';
import { itemKg, type GearKind, type ItemKind } from './mass';
import { Mule } from './mule';
import { buildMule, type MuleModel } from './muleModel';
import { Oxygen } from './oxygen';
import { formatMass, itemColour, itemName, moveUpTo, pickupMessage, placeFrom, placeMaterials, routePickup } from './pickup';
import { NO_LOAD, Player, type MoveEnv, type MoveInput, type Solidity } from './player';
import { decodePlayer, encodePlayer, type PlayerRecord } from './save';
import type { GameSaves } from './saving';

/** One stack of a cargo as the HUD lists it. */
export interface CargoLine {
  name: string;
  colour: number;
  count: number;
  kg: number;
  keep: boolean;
  /** The block material, 0 for ore and gear. */
  material: number;
}

/** What the equipment panel shows (gear design, 7 and 8). */
export interface EquipState {
  slots: (GearKind | null)[];
  lasers: number;
  /** Every owned pack's charge (0 to 1) and where it is. */
  packs: { charge: number; where: 'laser' | 'spare' | 'lander' }[];
  charges: number;
  sparePacks: number;
  /** Packs that can be taken as spares: all but the loaded one. */
  maxSparePacks: number;
  spareCharges: number;
  suitKg: number;
  suitLimitKg: number;
  reserveKWh: number;
}

/** What the HUD shows (on-foot design, 4.7; gear design, 3 to 8). */
export interface HudState {
  oxygen: number;            // 0 to 1
  suffocating: number;       // 0 to 1 of suffocateSeconds
  jet: number;               // 0 to 1
  jetLocked: boolean;
  suitKg: number;
  suitLimitKg: number;
  /** The loaded pack's charge, 0 to 1. */
  battery: number;
  /** Share of a pack swap done, 0 when none is under way. */
  swapping: number;
  slots: (GearKind | null)[];
  /** The tool slot in hand, 0 to 3. */
  slot: number;
  chargesCarried: number;
  pack: CargoLine[];
  /** The material chosen for placing and how many are at hand (backpack and near mule); null for none. */
  selected: { name: string; count: number } | null;
  tier: number;
  chargeSize: number;
  crewLeft: number;
  aboard: boolean;
  canBoard: boolean;
  nearBody: boolean;
  lander: { dist: number; bearing: number };   // bearing: radians relative to the view, 0 = ahead
  bodies: { dist: number; bearing: number }[];
  mule: { state: 'Following' | 'Staying' | 'Stuck' | 'Waiting'; kg: number; dist: number; bearing: number; near: boolean; load: CargoLine[] };
  aimed: { name: string; crack: number } | null;
  /** The aimed drop: "Granite block · 2.7 t". */
  drop: string | null;
  equip: EquipState;
}

const O = T.onFoot;
const G = T.gear;
const newPack = () => new Cargo(Infinity);
const NO_KEYS: ReadonlySet<Action> = new Set();
/** The chest, where bodies are reached from, above the feet. */
const CHEST = O.chest;
/** A pack at or below this charge is empty (the gear's own tolerance). */
const EMPTY = 1e-9;
const SLOT_KEYS: readonly Action[] = ['slot1', 'slot2', 'slot3', 'slot4'];

/**
 * One visit on foot (on-foot design, section 4; gear design): the player beside the lander on a pad, walking, digging,
 * picking up, leading the mule, boarding, and losing crew to an empty tank. It owns the planet scene and drives it from
 * the player's eye.
 */
export class GameSession {
  readonly scene: PlanetScene;
  player = new Player(0, 0, 0);
  oxygen = new Oxygen();
  crew = new Crew(O.crew);
  /**
   * The backpack. Its container has no limit of its own: the suit's limit depends on the planet's gravity and the gear
   * carried, so it is applied wherever items come in (F, a body's backpack), and a pack over it after a change of gear
   * stays readable when saved.
   */
  pack = newPack();
  gear = Gear.start();
  mule = new Mule(0, 0, 0);
  lander = new Lander({ x: 0, y: 0, z: 0 });
  aboard = false;
  /** Shoulder camera (V) rather than first person. */
  shoulder = false;
  yaw = 0;
  pitch = 0;
  /** The tool slot in hand (keys 1 to 4). */
  slot = 0;
  /** The last tool held, saved in the record so the hand comes back to it. */
  tool: 'laser' | 'charge' = 'laser';
  tier = 1;
  chargeSize: number = Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2);
  /** Material chosen for placing; 0 for none. */
  selected = 0;
  /** A short message: "Suit at its limit", "Oxygen 10%" and the like. */
  onMessage: (text: string, warn?: boolean) => void = () => {};
  onHud: (state: HudState) => void = () => {};
  /** The last crew member died. */
  onRunOver: () => void = () => {};
  /** The debug key (backquote) was pressed. */
  onDebug: () => void = () => {};
  /** Tab was pressed: the equipment panel aboard, the backpack list outside. */
  onPanel: (which: 'backpack' | 'equipment') => void = () => {};

  private planet: PlanetData | null = null;
  /** Laboured breathing while the tank is empty. */
  private readonly breathing = new Breathing();
  /** A start is loading saves and opening the scene; another start is refused until it is done. */
  private starting = false;
  private pad = 0;
  private input: Input | null = null;
  private over = false;
  /** Held still until the ground round the player is loaded. */
  private waiting = true;
  /** Blocks changed since the last frame: the player may need moving out of rock. */
  private blocksChanged = false;
  /** Something saved in the player record changed since it was last written. */
  private dirty = false;
  private sinceSave = 0;
  private sinceHud = 0;
  private sinceRoof = Infinity;
  private roofed = false;
  /** Seconds since the visit started (wind gusts), and when "Laser battery empty" last showed. */
  private clock = 0;
  private lastEmpty = -Infinity;
  /** A record failed to build this visit (the note about it has shown). */
  private recordFailed = false;
  /** The drawn eye's lag behind the real one after a step up or down, m; eases to 0. */
  private stepLag = 0;
  /** A browser check holding the tool down without pointer lock. */
  private debugHeld = false;
  /** The tool's button is held (and tools may act). */
  private firing = false;
  /** Seconds left of a pack swap (R); no firing meanwhile. */
  private swapLeft = 0;
  /** The low-battery warning showed for the pack now loaded. */
  private batteryWarned = false;
  /** The suit load the movement effect was worked out for. */
  private loadKg = -1;
  private loadG = -1;
  private load: Readonly<LoadEffect> = NO_LOAD;
  /** The ground under the mule is loaded, so it may be stepped. */
  private muleReady = false;
  private muleWasStuck = false;
  private muleModel: MuleModel | null = null;
  /** Where the mule was last drawn, its ground's rise front to back, and its load then. */
  private readonly muleDrawn = { x: NaN, y: NaN, z: NaN, heading: NaN, rise: 0, kg: -1, stacks: -1 };
  private astronaut: THREE.Group | null = null;
  /** The laser in the hand in first person, hung on the camera, and its tip (the beam's muzzle there). */
  private laserTool: { tool: THREE.Group; tip: THREE.Object3D } | null = null;
  private bodyMarks: THREE.Group[] = [];
  private unbindPage: (() => void) | null = null;
  // Scratch reused every frame.
  private readonly move: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
  private readonly env: MoveEnv = { gravity: 0, wind: { x: 0, z: 0 }, roofed: false };
  private readonly chest: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly eye: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly dir: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly side: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly cam: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly muzzle = new THREE.Vector3();
  private readonly solid: Solidity = (x, y, z) => this.scene.dig?.solidAt(x, y, z) ?? NaN;
  /** The mule's cargo while it is within reach (it gives blocks to place), else null. */
  private readonly muleIfNear = (): Cargo | null => (this.muleNear() ? this.mule.cargo : null);

  constructor(host: HTMLElement, private readonly saves: GameSaves) {
    const s = (this.scene = new PlanetScene(host));
    s.onFrame = (dt) => this.frame(dt);
    s.onBlocks = (keys, at) => {
      const p = this.planet, dig = s.dig;
      if (p && dig) this.saves.queueGrids(p, dig.blocks, keys);
      const pl = this.player, cy = pl.y + O.height / 2;
      if (at.some((b) => Math.hypot(b.x + 0.5 - pl.x, b.y + 0.5 - cy, b.z + 0.5 - pl.z) <= O.unstickNear)) this.blocksChanged = true;
      // The mule rests on (or in) the ground: it looks at it again, and is redrawn tilted to it.
      this.mule.groundChanged();
      this.muleDrawn.x = NaN;
    };
    s.onDamage = () => {
      const p = this.planet, dig = s.dig;
      if (p && dig) this.saves.queueDamage(p, dig.damage);
    };
    s.onBlast = (at, size) => this.blasted(at, size);
  }

  /**
   * Opens a planet on foot: continues its saved record, or starts beside the lander on pad `pad`. A call made while an
   * earlier start is still loading is refused (it resolves at once and changes nothing).
   */
  async start(p: PlanetData, bytes: Uint8Array, pad: number): Promise<void> {
    if (this.starting) return;
    this.starting = true;
    try {
      await this.begin(p, bytes, pad);
    } finally {
      this.starting = false;
    }
  }

  private async begin(p: PlanetData, bytes: Uint8Array, pad: number): Promise<void> {
    await this.stop();
    const saved = await this.saves.load(p);
    const r = saved.record;
    this.planet = p;
    this.over = false;
    this.waiting = true;
    this.dirty = false;
    this.sinceSave = this.sinceHud = 0;
    this.sinceRoof = Infinity;
    this.clock = 0;
    this.lastEmpty = -Infinity;
    this.recordFailed = false;
    this.stepLag = 0;
    this.debugHeld = false;
    this.firing = false;
    this.swapLeft = 0;
    this.loadKg = this.loadG = -1;
    this.load = NO_LOAD;
    this.muleReady = false;
    this.muleWasStuck = false;
    this.pad = r && r.pad < p.meta.landingAreas.length ? r.pad : Math.max(0, Math.min(p.meta.landingAreas.length - 1, pad));
    const area = p.meta.landingAreas[this.pad];
    this.lander = new Lander({ x: area.x, y: area.y, z: area.z });
    if (r && r.pad === this.pad) {
      this.player = new Player(r.x, r.y, r.z);
      this.player.jet = Math.max(0, Math.min(O.jetSeconds, r.jet));
      this.yaw = r.yaw;
      this.pitch = Math.max(-O.pitchMax, Math.min(O.pitchMax, r.pitch));
      this.shoulder = r.shoulder;
      this.aboard = r.aboard;
      this.pack = r.pack;
      this.gear = r.gear;
      this.mule = r.mule;
      this.lander.hold = r.hold;
      this.oxygen = r.oxygen;
      this.crew = r.crew;
      this.tool = r.tool;
      this.tier = r.tier;
      this.chargeSize = r.chargeSize;
    } else {
      const s = this.groundAt(this.lander.spawnPoint());
      this.player = new Player(s.x, s.y, s.z);
      this.faceAway();
      this.pitch = 0;
      this.shoulder = false;
      this.aboard = false;
      this.pack = newPack();
      this.gear = Gear.start();
      this.mule = new Mule(s.x + G.muleStart, this.groundAt({ x: s.x + G.muleStart, y: s.y, z: s.z }).y, s.z);
      this.oxygen = new Oxygen();
      this.crew = new Crew(O.crew);
      this.tool = 'laser';
      this.tier = 1;
      this.chargeSize = Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2);
      if (saved.corrupt) this.onMessage('Your saved progress for this planet could not be read; starting fresh at the pad. Your digging is kept.', true);
      if (saved.unread) this.onMessage("Your saved progress for this planet could not be read, so this visit won't be saved over it.", true);
    }
    // Loaded or new, the mule settles onto the ground once it is loaded under it (it moves up out of rock or falls).
    this.mule.groundChanged();
    this.muleDrawn.x = NaN;
    this.muleDrawn.kg = -1;
    this.batteryWarned = this.gear.loadedCharge() <= G.batteryWarn;
    const held = this.gear.slots.indexOf(this.tool);
    this.slot = held >= 0 ? held : Math.max(0, this.gear.slots.findIndex((g) => g !== null));
    this.selected = this.pack.materials()[0] ?? 0;

    const s = this.scene;
    const e = this.player.eye();
    s.camera.position.set(e.x, e.y, e.z);
    s.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    s.open(p, { palette: commoditiesOf(p), pads: false, voxel: { bytes, blocks: saved.blocks, damage: saved.damage, log: (m) => console.warn(m) } });
    this.applySlot();
    s.setTier(this.tier);
    s.setChargeSize(this.chargeSize);
    s.setChargeReach(O.chargeReach);
    // Nothing is collected on its own: drops are aimed at and taken with F, so they last until taken and are saved.
    s.setPickup(null);
    s.setDropAim(G.reach);
    s.setDropLife(Infinity);
    if (r && r.pad === this.pad && r.drops) s.restoreDrops(r.drops);
    this.setChest();

    const lander = buildLander();
    lander.position.set(area.x, area.y, area.z);
    s.addObject(lander, 'lander');
    this.muleModel = buildMule();
    s.addObject(this.muleModel.root, 'mule');
    this.astronaut = buildAstronaut(O.height, O.radius);
    s.addObject(this.astronaut, 'astronaut');
    this.laserTool = buildLaserTool();
    s.addObject(this.laserTool.tool, 'laser-tool');
    s.camera.add(this.laserTool.tool);
    this.drawBodies();
    this.drawMule();
    this.bindInput(s.canvas()!);
    this.bindPage();
    if (this.crew.left <= 0) {
      this.over = true;
      this.endInput();
      this.onRunOver();
    }
  }

  /** Closes the visit; resolves once every save has landed. */
  async stop(): Promise<void> {
    this.breathing.stop();
    if (this.planet && !this.over) this.saveNow();
    this.input?.dispose();
    this.input = null;
    this.unbindPage?.();
    this.unbindPage = null;
    this.scene.close();
    this.astronaut = null;
    this.muleModel = null;
    // The camera outlives the visit: take the tool off it (close freed its meshes).
    this.laserTool?.tool.removeFromParent();
    this.laserTool = null;
    this.bodyMarks = [];
    this.planet = null;
    await this.saves.flush();
  }

  /** The debug panel's tool tier (saved in the record). */
  setTier(n: number): void {
    this.scene.setTier(n);
    this.tier = Math.max(1, Math.min(T.tools.tiers, Math.round(n)));
    this.dirty = true;
  }

  /** The debug panel's charge size (saved in the record). */
  setChargeSize(n: number): void {
    this.scene.setChargeSize(n);
    this.chargeSize = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(n)));
    this.dirty = true;
  }

  /** Equipment panel, aboard only: what tool slot i holds. Says why a choice is refused; returns what the slot holds. */
  setSlot(i: number, g: GearKind | null): GearKind | null {
    const gear = this.gear;
    if (!this.aboard || this.over) return gear.slots[i] ?? null;
    gear.setSlot(i, g);
    if (gear.slots[i] !== g) {
      if (g === 'laser') this.onMessage(`You own only ${gear.lasers} laser${gear.lasers === 1 ? '' : 's'}`, true);
      else if (g === 'charge') this.onMessage('No charges owned', true);
      return gear.slots[i] ?? null;
    }
    this.applySlot();
    this.dirty = true;
    this.saveNow();
    return g;
  }

  /** Equipment panel, aboard only: how many spare packs and charges to take. */
  setSpares(packs: number, charges: number): void {
    if (!this.aboard || this.over) return;
    this.gear.setSpares(packs, charges);
    this.dirty = true;
    this.saveNow();
  }

  /** Marks or unmarks a backpack stack "keep" (kept back when unloading into the lander) and saves. */
  toggleKeep(i: number): void {
    const s = this.pack.stacks[i];
    if (!s || this.over) return;
    this.pack.setKeep(i, !s.keep);
    this.dirty = true;
    this.saveNow();
  }

  /** Browser checks: sets the seconds of air left in the tank. */
  debugOxygen(seconds: number): void {
    this.oxygen.left = Math.max(0, Math.min(O.o2Seconds, seconds));
    if (this.oxygen.left > 0) this.oxygen.suffocating = 0;
  }

  /** Browser checks: holds the tool down (or lets go) without pointer lock. */
  debugTool(on: boolean): void {
    this.debugHeld = on;
    this.fire(on);
  }

  /** Browser checks: turns the view (radians). */
  debugView(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = Math.max(-O.pitchMax, Math.min(O.pitchMax, pitch));
  }

  /** Browser checks: presses a key's action (board, camera, pickup, mule, swap and so on). */
  debugPress(a: Action): void {
    this.press(a);
  }

  /** Browser checks: places the chosen material at the aimed face. */
  debugPlace(): void {
    this.place();
  }

  /** Browser checks: the mule's state. */
  debugMule(): { x: number; y: number; z: number; heading: number; mode: string; stuck: boolean; ready: boolean; dist: number; kg: number; stacks: { item: ItemKind; count: number; kg: number }[] } {
    const m = this.mule, pl = this.player;
    return {
      x: m.x, y: m.y, z: m.z, heading: m.heading, mode: m.mode, stuck: m.stuck, ready: this.muleReady,
      dist: Math.hypot(m.x - pl.x, m.y - pl.y, m.z - pl.z), kg: m.cargo.kg(),
      stacks: m.cargo.stacks.map((s) => ({ item: s.item, count: s.count, kg: s.kg })),
    };
  }

  /** Browser checks: adds up to n blocks of a material to the mule; returns how many went in. */
  debugGive(materialId: number, n: number): number {
    const item: ItemKind = { kind: 'block', material: materialId };
    let k = 0;
    while (k < n && this.mule.cargo.add(item, itemKg(item))) k++;
    if (k) this.dirty = true;
    return k;
  }

  /** Browser checks: sets the loaded pack's charge (0 to 1). */
  debugBattery(charge: number): void {
    const p = this.gear.packs.find((q) => q.id === this.gear.loaded);
    if (!p) return;
    p.charge = Math.max(0, Math.min(1, charge));
    this.batteryWarned = p.charge <= G.batteryWarn;
    this.dirty = true;
  }

  // ---------- input ----------

  private bindInput(el: HTMLElement): void {
    const input = (this.input = new Input(el));
    input.onLook = (dx, dy) => {
      this.yaw -= dx * O.look;
      this.pitch = Math.max(-O.pitchMax, Math.min(O.pitchMax, this.pitch - dy * O.look));
      this.dirty = true;
    };
    input.onPress = (a) => this.press(a);
    input.onFire = (down) => this.fire(down);
    input.onPlace = () => this.place();
    input.onWheel = (step) => this.cycleMaterial(step);
    input.onPause = (paused) => {
      if (paused) {
        this.breathing.stop();
        this.scene.stopTools();
        this.firing = false;
        this.saveNow();
      }
    };
  }

  /** Saves at once when the page is hidden or left. */
  private bindPage(): void {
    const flush = () => {
      this.saveNow();
      void this.saves.flush();
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', visibility);
    this.unbindPage = () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', visibility);
    };
  }

  /** Tools may act: the mouse is captured (or a check holds the tool), the crew member is alive and outside. */
  private active(): boolean {
    return (this.debugHeld || !!this.input?.looking()) && !this.over && !this.aboard && !this.waiting && !this.input?.paused;
  }

  /** Out on foot and able to act (keys work without the mouse captured). */
  private outside(): boolean {
    return !this.over && !this.aboard && !this.waiting;
  }

  private press(a: Action): void {
    if (this.over) return;
    const n = SLOT_KEYS.indexOf(a);
    if (n >= 0) {
      this.slot = n;
      this.applySlot();
      this.dirty = true;
      return;
    }
    switch (a) {
      case 'camera':
        this.shoulder = !this.shoulder;
        this.dirty = true;
        break;
      case 'board':
        this.board();
        break;
      case 'debug':
        this.onDebug();
        break;
      case 'backpack':
        this.onPanel(this.aboard ? 'equipment' : 'backpack');
        break;
      case 'pickup':
        this.pickup();
        break;
      case 'mule': {
        const m = this.mule.toggle();
        this.onMessage(m === 'follow' ? 'Mule: following' : 'Mule: staying');
        this.dirty = true;
        break;
      }
      case 'swap':
        this.startSwap();
        break;
      default:
        break;
    }
  }

  /** The tool in the hand's slot. */
  private hand(): GearKind | null {
    return this.gear.slots[this.slot] ?? null;
  }

  /** Gives the scene the tool in the hand's slot (no tool for an empty slot). */
  private applySlot(): void {
    const g = this.hand();
    if (g === 'laser' || g === 'charge') this.tool = g;
    this.firing = false;
    this.scene.setFiring(false);
    this.scene.setTool(g === 'laser' || g === 'charge' ? g : 'fly');
  }

  private fire(down: boolean): void {
    this.firing = down && this.active();
    if (!this.firing) {
      this.scene.setFiring(false);
      return;
    }
    const g = this.hand();
    if (g === 'laser') {
      if (this.swapLeft <= 0 && this.gear.loadedCharge() <= EMPTY) this.emptyNote(true);
      this.scene.setFiring(true);
    } else if (g === 'charge') {
      if (this.gear.carriedCharges <= 0) {
        this.onMessage('No charges left', true);
        return;
      }
      if (this.scene.useTool(O.chargeReach) && this.gear.useCharge()) this.dirty = true;
    }
  }

  /** R: swaps in the fullest spare pack over swapSeconds, with no firing meanwhile. */
  private startSwap(): void {
    if (!this.outside() || this.swapLeft > 0) return;
    if (!this.gear.canSwap()) {
      this.onMessage(this.gear.carriedPacks.length ? 'No spare pack holds more charge' : 'No spare packs: take some aboard', true);
      return;
    }
    this.swapLeft = G.swapSeconds;
    this.onMessage('Swapping the laser pack…');
  }

  /** F: takes the aimed drop into the backpack or the mule, or says why not (gear design, 3). */
  private pickup(): void {
    const p = this.planet, d = this.scene.aimedDrop();
    if (!p || !d || !this.outside()) return;
    const item: ItemKind = d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot };
    const kg = itemKg(item, d.tonnes), limit = suitLimitKg(typeOf(p).gravity);
    const cargo = this.mule.cargo;
    const route = routePickup({
      kg, suitFreeKg: limit - this.suitKg(), suitLimitKg: limit, muleNear: this.muleNear(), muleFreeKg: cargo.free(), muleLimitKg: cargo.limitKg,
    });
    if (route === 'pack' || route === 'mule') {
      // The container is checked before the drop leaves the world, so a refusal never loses it.
      const into = route === 'pack' ? this.pack : cargo;
      if (!into.canAdd(item, kg) || !this.scene.takeDrop(d.id)) return;
      into.add(item, kg);
      if (!this.selected && item.kind === 'block') this.selected = item.material;
      this.dirty = true;
    }
    const m = pickupMessage(route, itemName(item, p.meta.geology.commodities), cargo.kg(), cargo.limitKg, kg);
    if (m) this.onMessage(m.text, m.warn);
  }

  private place(): void {
    if (!this.active()) return;
    const r = this.scene.placeAimed(this.selected, placeFrom(this.pack, this.muleIfNear), (b) => this.player.overlaps(b));
    if (!r) return;
    if (!r.ok && r.reason === 'player') this.onMessage("Can't place a block where you stand");
    if (r.ok) {
      this.dirty = true;
      this.fixSelected();
    }
  }

  /** Keeps the chosen material one that is at hand (backpack or near mule), else the first that is, else none. */
  private fixSelected(): void {
    const near = this.muleIfNear();
    if (this.selected && this.pack.count(this.selected) + (near?.count(this.selected) ?? 0) > 0) return;
    this.selected = placeMaterials(this.pack, near)[0] ?? 0;
  }

  private cycleMaterial(step: number): void {
    const mats = placeMaterials(this.pack, this.muleIfNear());
    if (!mats.length) {
      this.selected = 0;
      return;
    }
    const i = mats.indexOf(this.selected);
    this.selected = i < 0 ? mats[step > 0 ? 0 : mats.length - 1] : mats[(i + step + mats.length) % mats.length];
  }

  private muleNear(): boolean {
    return this.mule.near(this.player, G.muleReach);
  }

  /** Everything on you: tools in slots, packs, charges and the backpack. */
  private suitKg(): number {
    return this.gear.carriedKg() + this.pack.kg();
  }

  private suitFreeKg(): number {
    const p = this.planet;
    return p ? suitLimitKg(typeOf(p).gravity) - this.suitKg() : 0;
  }

  /** "Laser battery empty: press R", at most every fullNoteEvery seconds unless `now`. */
  private emptyNote(now = false): void {
    if (!now && this.clock - this.lastEmpty < O.fullNoteEvery) return;
    this.lastEmpty = this.clock;
    this.onMessage('Laser battery empty: press R', true);
  }

  // ---------- boarding, bodies, blasts and death ----------

  /** E: boards the lander (unload, refill), steps back out, or takes a nearby body's backpack. */
  private board(): void {
    if (this.waiting) return;
    if (this.aboard) {
      this.aboard = false;
      this.placeAt(this.lander.spawnPoint());
      this.dirty = true;
      return;
    }
    this.eyeAt(this.eye);
    if (this.lander.canBoard(this.eye)) {
      this.aboard = true;
      this.firing = false;
      this.swapLeft = 0;
      this.scene.setFiring(false);
      const r = this.lander.unload(this.pack);
      const at = this.lander.at, m = this.mule;
      let fromMule = 0;
      if (Math.hypot(m.x - at.x, m.y - at.y, m.z - at.z) <= G.muleUnload) {
        const u = m.cargo.moveInto(this.lander.hold);
        fromMule = u.moved;
        r.left += u.left;
        m.groundChanged();
        this.muleDrawn.kg = -1;
      }
      this.oxygen.refill();
      this.fixSelected();
      const moved = r.moved + fromMule;
      this.onMessage(`Boarded: unloaded ${moved} items${fromMule ? ` (${fromMule} from the mule)` : ''}`);
      if (r.left) this.onMessage(`${r.left} items didn't fit in the hold (${formatMass(this.lander.hold.kg())} of ${formatMass(this.lander.hold.limitKg)}) and stay where they were`, true);
      this.saveNow();
      return;
    }
    const i = this.crew.nearBody(this.chest, O.bodyReach);
    if (i < 0) return;
    const r = moveUpTo(this.crew.bodies[i].pack, this.pack, this.suitFreeKg());
    if (!r.moved && r.left) this.onMessage('Suit at its limit', true);
    else if (!r.moved) this.onMessage('The body has nothing left');
    else this.onMessage(`Took ${r.moved} items from the body${r.left ? '; the suit is at its limit' : ''}`);
    this.fixSelected();
    this.dirty = true;
  }

  /** A charge went off: a blast within its sphere plus blastPushRange pushes the player away from it, and a little up. */
  private blasted(at: Vec3, size: number): void {
    if (this.aboard || this.over) return;
    const c = this.chest;
    const dx = c.x - at.x, dy = c.y - at.y, dz = c.z - at.z, d = Math.hypot(dx, dy, dz);
    if (d > size / 2 + O.blastPushRange) return;
    const k = d > 1e-6 ? O.blastPush / d : 0;
    this.player.push(dx * k, Math.max(dy * k, O.blastLift), dz * k);
  }

  /** The tank ran out and suffocation ended: a body where they fell, and the next crew member or the end of the run. */
  private die(): void {
    this.setChest();
    const outcome = this.crew.die({ x: this.chest.x, y: this.chest.y, z: this.chest.z }, this.pack);
    this.pack = newPack();
    this.selected = 0;
    this.firing = false;
    this.swapLeft = 0;
    this.scene.setFiring(false);
    this.drawBodies();
    if (outcome === 'over') {
      this.over = true;
      this.endInput();
      this.saveNow();
      this.onRunOver();
      return;
    }
    this.onMessage('Crew member lost. The next one is stepping out of the lander.', true);
    const s = this.groundAt(this.lander.spawnPoint());
    this.player = new Player(s.x, s.y, s.z);
    this.faceAway();
    this.oxygen.refill();
    this.stepLag = 0;
    this.waiting = true;
    this.mule.groundChanged();
    this.saveNow();
  }

  /** Turns the view away from the lander (the way a crew member steps out), so it does not fill the screen. */
  private faceAway(): void {
    const dx = this.player.x - this.lander.at.x, dz = this.player.z - this.lander.at.z;
    // Forward is (−sin yaw, −cos yaw).
    this.yaw = dx === 0 && dz === 0 ? 0 : Math.atan2(-dx, -dz);
  }

  /** Frees the mouse and stops listening (the run is over, so the panel's buttons can be clicked). */
  private endInput(): void {
    this.input?.dispose();
    this.input = null;
    this.firing = false;
    this.scene.setFiring(false);
  }

  /** Puts the player on the ground at a point (stepping out of the lander), clear of rock where possible. */
  private placeAt(at: Vec3): void {
    const s = this.groundAt(at), pl = this.player;
    pl.x = s.x;
    pl.y = s.y;
    pl.z = s.z;
    pl.vx = pl.vy = pl.vz = 0;
    this.stepLag = 0;
    pl.unstick(this.solid);
  }

  /** A point moved down or up onto the old ground surface. */
  private groundAt(at: Vec3): Vec3 {
    const h = this.planet?.heights.height(at.x, at.z);
    return { x: at.x, y: h ?? at.y, z: at.z };
  }

  /** Once the ground is loaded: out of any rock, or back to the lander when there is no room. */
  private settle(): void {
    if (this.player.unstick(this.solid) !== 'stuck') return;
    this.placeAt(this.lander.spawnPoint());
  }

  // ---------- each frame ----------

  private frame(dt: number): void {
    const p = this.planet;
    if (!p) return;
    const paused = !!this.input?.paused;
    if (!paused && !this.over) {
      this.clock += dt;
      if (this.waiting) {
        const pl = this.player;
        if (this.scene.ready(pl.x, pl.z)) {
          this.waiting = false;
          this.settle();
        }
      } else {
        if (this.blocksChanged && !this.aboard) {
          // A block changed nearby: out of rock if the body is in it (unstick does nothing when it is free).
          const r = this.player.unstick(this.solid);
          if (r === 'stuck') this.placeAt(this.lander.spawnPoint());
          else if (r === 'moved') this.stepLag = 0;
        }
        if (!this.aboard) this.walk(dt, p);
        this.stepGear(dt);
        this.stepMule(dt, typeOf(p).gravity);
        for (const e of this.oxygen.step(dt, this.aboard)) this.oxygenEvent(e);
        this.dirty = true;
      }
    } else this.scene.setToolPowered(false);
    this.blocksChanged = false;
    this.input?.endFrame();
    // Breathing grows loud and fast over the suffocation; it stops on refill, death, pause and the end of the run.
    const breathe = !paused && !this.over && !this.aboard && !this.waiting && this.oxygen.left <= 0;
    this.breathing.run(breathe, this.oxygen.suffocating / O.suffocateSeconds, dt);
    this.setChest();
    this.placeCamera(dt);
    this.drawMule();
    this.scene.setActive(this.active());
    this.sinceHud += dt;
    if (this.sinceHud >= O.hudEvery) {
      this.sinceHud = 0;
      this.onHud(this.hud());
    }
    this.sinceSave += dt;
    if (this.dirty && this.sinceSave >= O.saveEvery && !this.over) this.saveNow();
  }

  /**
   * Batteries (gear design, 8): solar refills the reserve, packs charge aboard, a swap runs its course, and the laser
   * has power only while its pack drains (no power during a swap or with an empty pack).
   */
  private stepGear(dt: number): void {
    const g = this.gear;
    g.solar(dt);
    if (this.aboard) g.charge(dt);
    if (this.swapLeft > 0) {
      this.swapLeft -= dt;
      if (this.swapLeft <= 0) {
        this.swapLeft = 0;
        if (g.swap() !== null) this.onMessage(`Laser pack swapped: ${Math.round(g.loadedCharge() * 100)}%`);
        this.batteryWarned = g.loadedCharge() <= G.batteryWarn;
      }
    }
    // Charged again (aboard): the warning shows again the next time the pack runs low.
    if (g.loadedCharge() > G.batteryWarn) this.batteryWarned = false;
    let powered = this.swapLeft <= 0 && g.loadedCharge() > EMPTY;
    // Firing at a block drains the pack; the scene digs (after this) only while it has power. The aim is last frame's.
    const s = this.scene;
    if (powered && this.firing && this.hand() === 'laser' && this.active() && s.aimed() && s.aimedBlock()?.exists) {
      powered = g.drain(dt, this.tier);
      const c = g.loadedCharge();
      if (c <= G.batteryWarn && c > EMPTY && !this.batteryWarned) {
        this.batteryWarned = true;
        this.onMessage(`Laser battery ${Math.round(G.batteryWarn * 100)}%`, true);
      }
    }
    if (this.firing && this.hand() === 'laser' && this.swapLeft <= 0 && g.loadedCharge() <= EMPTY) this.emptyNote();
    s.setToolPowered(powered);
  }

  /** The mule follows the player once the ground under it is loaded; it waits (and is not stepped) while it is not. */
  private stepMule(dt: number, gravity: number): void {
    const m = this.mule;
    const ready = this.scene.ready(m.x, m.z);
    if (!ready) {
      this.muleReady = false;
      return;
    }
    if (!this.muleReady) {
      this.muleReady = true;
      m.groundChanged();
      // Drawn level while its ground was unknown: tilt it to the ground now.
      this.muleDrawn.x = NaN;
    }
    m.step(dt, this.player, this.solid, gravity);
    if (m.stuck && !this.muleWasStuck) this.onMessage('Mule stuck: dig a way, build a ramp, or go back to it', true);
    this.muleWasStuck = m.stuck;
  }

  /** Places the mule's model: tilted to the ground under its front and back, its load redrawn when it changes. */
  private drawMule(): void {
    const md = this.muleModel, m = this.mule, d = this.muleDrawn;
    if (!md) return;
    if (m.x !== d.x || m.y !== d.y || m.z !== d.z || m.heading !== d.heading) {
      d.x = m.x;
      d.y = m.y;
      d.z = m.z;
      d.heading = m.heading;
      d.rise = this.muleReady ? m.rise(this.solid) : 0;
    }
    // The higher end rests at the mule's height; the model pitches nose up for a rise.
    md.root.position.set(m.x, m.y - Math.abs(d.rise) / 2, m.z);
    md.root.rotation.set(Math.atan2(d.rise, G.muleLength), m.heading, 0);
    const c = m.cargo, kg = c.kg();
    if (kg !== d.kg || c.stacks.length !== d.stacks) {
      d.kg = kg;
      d.stacks = c.stacks.length;
      const ids = this.planet?.meta.geology.commodities ?? [];
      md.setLoad(c.stacks.map((s) => itemColour(s.item, ids)), c.stacks.map((s) => s.kg), c.limitKg);
    }
  }

  private walk(dt: number, p: PlanetData): void {
    const pl = this.player, type = typeOf(p), env = this.env;
    this.sinceRoof += dt;
    if (this.sinceRoof >= O.roofCheck) {
      this.sinceRoof = 0;
      // Rock (or ground not loaded: unknown counts as solid) anywhere straight above the head.
      const R = O.roofRay, head = pl.y + O.height;
      const up = Math.max(R.min, p.heights.height(pl.x, pl.z) - head + R.above);
      let roofed = false;
      for (let t = R.step; t <= up + 1e-9 && !roofed; t += R.step) roofed = !(this.solid(pl.x, head + t, pl.z) <= 0);
      this.roofed = roofed;
    }
    const gust = 0.5 + 0.5 * Math.sin(this.clock * O.gust[0]) * Math.sin(this.clock * O.gust[1]);
    env.gravity = type.gravity;
    env.wind.x = type.wind * type.windDir[0] * gust;
    env.wind.z = type.wind * type.windDir[1] * gust;
    env.roofed = this.roofed;
    // The suit's load slows the walker (worked out again only when the load or the gravity changes).
    const kg = this.suitKg();
    if (kg !== this.loadKg || type.gravity !== this.loadG) {
      this.loadKg = kg;
      this.loadG = type.gravity;
      this.load = loadEffect(kg, type.gravity);
    }
    const wasGround = pl.onGround, y0 = pl.y;
    pl.step(dt, moveInput(this.input?.frameHeld() ?? NO_KEYS, this.yaw, this.move), env, this.solid, this.load);
    // A step-up on the ground lifts the feet at once; the drawn eye eases after them. Slopes are followed as they are.
    const rise = pl.y - y0;
    if (wasGround && pl.onGround && rise > O.stepEaseMin) this.stepLag = Math.max(-O.stepUp, this.stepLag - rise);
  }

  private oxygenEvent(e: 'warn20' | 'warn10' | 'empty' | 'dead'): void {
    if (e === 'warn20') this.onMessage('Oxygen 20%', true);
    else if (e === 'warn10') this.onMessage('Oxygen 10%', true);
    else if (e === 'empty') this.onMessage('Suffocating: get to the lander', true);
    else this.die();
  }

  private setChest(): void {
    const pl = this.player;
    this.chest.x = pl.x;
    this.chest.y = pl.y + CHEST;
    this.chest.z = pl.z;
  }

  private eyeAt(out: Vec3): Vec3 {
    const pl = this.player;
    out.x = pl.x;
    out.y = pl.y + O.eye;
    out.z = pl.z;
    return out;
  }

  /** First person at the (eased) eye, or the shoulder camera behind and to the right, pulled in before rock. */
  private placeCamera(dt: number): void {
    const cam = this.scene.camera, pl = this.player;
    this.stepLag *= Math.exp(-dt / O.eyeEase);
    const eye = this.eyeAt(this.eye);
    eye.y += this.stepLag;
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const shoulder = this.shoulder && !this.aboard;
    if (!shoulder) {
      cam.position.set(eye.x, eye.y, eye.z);
      this.scene.setReachBonus(0);
    } else {
      const S = O.shoulder, cp = Math.cos(this.pitch);
      const d = this.dir, side = this.side;
      d.x = -Math.sin(this.yaw) * cp;
      d.y = Math.sin(this.pitch);
      d.z = -Math.cos(this.yaw) * cp;
      side.x = Math.cos(this.yaw) * S.right;
      side.y = S.up;
      side.z = -Math.sin(this.yaw) * S.right;
      const dist = shoulderDistance(eye, d, this.solid, S.back, S.near, side);
      const c = shoulderPoint(eye, d, S.back, dist, side, this.cam);
      cam.position.set(c.x, c.y, c.z);
      this.scene.setReachBonus(Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z));
    }
    const a = this.astronaut;
    if (a) {
      a.visible = shoulder && !this.over;
      a.position.set(pl.x, pl.y + this.stepLag, pl.z);
      a.rotation.y = this.yaw;
    }
    this.placeMuzzle(shoulder);
  }

  /**
   * The laser in first person is the tool on the camera, its tip the muzzle; in the shoulder view the muzzle is the
   * astronaut's right hand, ahead of the body along the view.
   */
  private placeMuzzle(shoulder: boolean): void {
    const t = this.laserTool, m = this.muzzle;
    if (!t) return;
    t.tool.visible = !shoulder && this.hand() === 'laser' && !this.aboard && !this.over;
    if (shoulder) {
      const H = O.laserHand, pl = this.player;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      m.set(pl.x + rx * H.right + fx * H.forward, pl.y + this.stepLag + H.up, pl.z + rz * H.right + fz * H.forward);
    } else {
      t.tip.getWorldPosition(m);
    }
    this.scene.setMuzzle(m);
  }

  /** One marker per body: lying where they fell (the chest point stored, less the chest height), with its beacon. */
  private drawBodies(): void {
    for (const m of this.bodyMarks) this.scene.removeObject(m);
    this.bodyMarks = this.crew.bodies.map((b) => {
      const m = buildBody(O.height, O.radius, O.bodyBeacon);
      m.position.set(b.x, b.y - CHEST, b.z);
      this.scene.addObject(m, 'body');
      return m;
    });
  }

  /** Distance and bearing (radians, positive to the right of the view) from the player to a point. */
  private bearingTo(x: number, z: number, y: number): { dist: number; bearing: number } {
    const pl = this.player, dx = x - pl.x, dz = z - pl.z;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    return { dist: Math.hypot(dx, y - pl.y, dz), bearing: Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) };
  }

  private lines(c: Cargo, ids: readonly string[]): CargoLine[] {
    return c.stacks.map((s) => ({
      name: itemName(s.item, ids), colour: itemColour(s.item, ids), count: s.count, kg: s.kg, keep: s.keep,
      material: s.item.kind === 'block' ? s.item.material : 0,
    }));
  }

  private equipState(limit: number): EquipState {
    const g = this.gear;
    return {
      slots: [...g.slots],
      lasers: g.lasers,
      packs: g.packs.map((p) => ({ charge: p.charge, where: p.id === g.loaded ? 'laser' : g.carriedPacks.includes(p.id) ? 'spare' : 'lander' })),
      charges: g.charges,
      sparePacks: g.carriedPacks.length,
      maxSparePacks: g.packs.filter((p) => p.id !== g.loaded).length,
      spareCharges: g.carriedCharges,
      suitKg: this.suitKg(),
      suitLimitKg: limit,
      reserveKWh: g.reserveKWh,
    };
  }

  private hud(): HudState {
    const s = this.scene, a = s.aimed(), info = s.aimedBlock(), damage = s.dig?.damage, d = s.aimedDrop();
    const pl = this.player, l = this.lander.at, m = this.mule;
    const ids = this.planet?.meta.geology.commodities ?? [];
    const limit = this.planet ? suitLimitKg(typeOf(this.planet).gravity) : Infinity;
    this.eyeAt(this.eye);
    this.fixSelected();
    const near = this.muleIfNear();
    const dropItem: ItemKind | null = d ? (d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot }) : null;
    const mb = this.bearingTo(m.x, m.z, m.y);
    return {
      oxygen: this.oxygen.share(),
      suffocating: Math.min(1, this.oxygen.suffocating / O.suffocateSeconds),
      jet: pl.jet / O.jetSeconds,
      jetLocked: pl.jetLocked,
      suitKg: this.suitKg(),
      suitLimitKg: limit,
      battery: this.gear.loadedCharge(),
      swapping: this.swapLeft > 0 ? 1 - this.swapLeft / G.swapSeconds : 0,
      slots: [...this.gear.slots],
      slot: this.slot,
      chargesCarried: this.gear.carriedCharges,
      pack: this.lines(this.pack, ids),
      selected: this.selected ? { name: material(this.selected).name, count: this.pack.count(this.selected) + (near?.count(this.selected) ?? 0) } : null,
      tier: this.tier,
      chargeSize: this.chargeSize,
      crewLeft: this.crew.left,
      aboard: this.aboard,
      canBoard: !this.aboard && this.lander.canBoard(this.eye),
      nearBody: !this.aboard && this.crew.nearBody(this.chest, O.bodyReach) >= 0,
      lander: this.bearingTo(l.x, l.z, l.y),
      bodies: this.crew.bodies.map((b) => this.bearingTo(b.x, b.z, b.y - CHEST)),
      mule: {
        state: m.stuck ? 'Stuck' : m.waiting ? 'Waiting' : m.mode === 'follow' ? 'Following' : 'Staying',
        kg: m.cargo.kg(), dist: mb.dist, bearing: mb.bearing, near: !!near, load: this.lines(m.cargo, ids),
      },
      aimed: a && info?.exists && damage
        ? { name: material(info.material).name, crack: crackStage(damage.get(a.block), health(info.hardness, info.fractured)) }
        : null,
      drop: d && dropItem ? `${itemName(dropItem, ids)} · ${formatMass(itemKg(dropItem, d.tonnes))}` : null,
      equip: this.equipState(limit),
    };
  }

  /** The player record now, as a copy, so a write landing later saves this moment. */
  private record(): PlayerRecord {
    const pl = this.player;
    return decodePlayer(encodePlayer({
      v: 2, pad: this.pad, x: pl.x, y: pl.y, z: pl.z, yaw: this.yaw, pitch: this.pitch, shoulder: this.shoulder, aboard: this.aboard,
      jet: pl.jet, gear: this.gear, pack: this.pack, hold: this.lander.hold, mule: this.mule, oxygen: this.oxygen, crew: this.crew,
      tool: this.tool, tier: this.tier, chargeSize: this.chargeSize, drops: this.scene.savedDrops(),
    }));
  }

  /** Queues the player record for writing now. */
  private saveNow(): void {
    const p = this.planet;
    if (!p) return;
    try {
      this.saves.savePlayer(p, this.record());
    } catch (err) {
      console.warn(`The player record could not be built: ${err instanceof Error ? err.message : String(err)}`);
      // Said once per visit, so saving can never stop without a word.
      if (!this.recordFailed) this.onMessage('Your progress could not be saved: the player record could not be built.', true);
      this.recordFailed = true;
    }
    this.dirty = false;
    this.sinceSave = 0;
  }
}
