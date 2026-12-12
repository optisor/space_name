import * as THREE from 'three';
import type { Action } from '../data/keys';
import { TUNING as T } from '../data/tuning';
import { material } from '../geology/materials';
import type { PlanetData } from '../planetgen/generate';
import { PlanetScene } from '../scene/planetScene';
import { commoditiesOf, typeOf } from '../viewer/model';
import { crackStage, health } from '../voxel/damage';
import type { Slot } from '../voxel/inventory';
import { Cargo } from './cargo';
import { itemKg, type ItemKind } from './mass';
import type { Vec3 } from '../voxel/solidity';
import { Breathing } from './breathing';
import { shoulderDistance, shoulderPoint } from './camera';
import { Crew } from './crew';
import { Gear } from './gear';
import { Input, moveInput } from './input';
import { Lander } from './lander';
import { Mule } from './mule';
import { buildAstronaut, buildBody, buildLander, buildLaserTool } from './landerModel';
import { Oxygen } from './oxygen';
import { Player, type MoveEnv, type MoveInput, type Solidity } from './player';
import { decodePlayer, encodePlayer, type PlayerRecord } from './save';
import type { GameSaves } from './saving';

/** What the HUD shows (on-foot design, 4.7). */
export interface HudState {
  oxygen: number;            // 0 to 1
  suffocating: number;       // 0 to 1 of suffocateSeconds
  jet: number;               // 0 to 1
  jetLocked: boolean;
  pack: (Slot | null)[];     // with keep marks
  selected: number;          // material chosen for placing, 0 for none
  tool: 'laser' | 'charge';
  tier: number;
  chargeSize: number;
  crewLeft: number;
  aboard: boolean;
  canBoard: boolean;
  nearBody: boolean;
  lander: { dist: number; bearing: number };   // bearing: radians relative to the view, 0 = ahead
  bodies: { dist: number; bearing: number }[];
  aimed: { name: string; crack: number } | null;
}

const O = T.onFoot;
const newPack = () => new Cargo(Infinity);
const NO_KEYS: ReadonlySet<Action> = new Set();
/** The chest, where drops fly to and bodies are reached from, above the feet. */
const CHEST = O.chest;

/**
 * One visit on foot (on-foot design, section 4): the player beside the lander on a pad, walking, digging, carrying,
 * boarding, and losing crew to an empty tank. It owns the planet scene and drives it from the player's eye.
 */
export class GameSession {
  readonly scene: PlanetScene;
  player = new Player(0, 0, 0);
  oxygen = new Oxygen();
  crew = new Crew(O.crew);
  pack = newPack();
  /** Owned gear and the mule: saved in the record; Task 7 wires them into play. */
  gear = Gear.start();
  mule = new Mule(0, 0, 0);
  lander = new Lander({ x: 0, y: 0, z: 0 });
  aboard = false;
  /** Shoulder camera (V) rather than first person. */
  shoulder = false;
  yaw = 0;
  pitch = 0;
  tool: 'laser' | 'charge' = 'laser';
  tier = 1;
  chargeSize: number = Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2);
  /** Material chosen for placing; 0 for none. */
  selected = 0;
  /** A short message: "Backpack full", "Oxygen 10%" and the like. */
  onMessage: (text: string, warn?: boolean) => void = () => {};
  onHud: (state: HudState) => void = () => {};
  /** The last crew member died. */
  onRunOver: () => void = () => {};
  /** The debug key (backquote) was pressed. */
  onDebug: () => void = () => {};
  /** The backpack key (Tab) was pressed. */
  onBackpack: () => void = () => {};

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
  /** Seconds since the visit started (wind gusts) and when "Backpack full" last showed. */
  private clock = 0;
  private lastFull = -Infinity;
  /** The drawn eye's lag behind the real one after a step up or down, m; eases to 0. */
  private stepLag = 0;
  /** A browser check holding the tool down without pointer lock. */
  private debugHeld = false;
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

  constructor(host: HTMLElement, private readonly saves: GameSaves) {
    const s = (this.scene = new PlanetScene(host));
    s.onFrame = (dt) => this.frame(dt);
    s.onBlocks = (keys, at) => {
      const p = this.planet, dig = s.dig;
      if (p && dig) this.saves.queueGrids(p, dig.blocks, keys);
      const pl = this.player, cy = pl.y + O.height / 2;
      if (at.some((b) => Math.hypot(b.x + 0.5 - pl.x, b.y + 0.5 - cy, b.z + 0.5 - pl.z) <= O.unstickNear)) this.blocksChanged = true;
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
    this.lastFull = -Infinity;
    this.stepLag = 0;
    this.debugHeld = false;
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
      this.mule = new Mule(s.x + 3, s.y, s.z);
      this.oxygen = new Oxygen();
      this.crew = new Crew(O.crew);
      this.tool = 'laser';
      this.tier = 1;
      this.chargeSize = Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2);
      if (saved.corrupt) this.onMessage('Your saved progress for this planet could not be read; starting fresh at the pad. Your digging is kept.', true);
      if (saved.unread) this.onMessage("Your saved progress for this planet could not be read, so this visit won't be saved over it.", true);
    }
    this.selected = this.pack.materials()[0] ?? 0;

    const s = this.scene;
    const e = this.player.eye();
    s.camera.position.set(e.x, e.y, e.z);
    s.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    s.open(p, { palette: commoditiesOf(p), pads: false, voxel: { bytes, blocks: saved.blocks, damage: saved.damage, log: (m) => console.warn(m) } });
    s.setTool(this.tool);
    s.setTier(this.tier);
    s.setChargeSize(this.chargeSize);
    s.setChargeReach(O.chargeReach);
    s.setPickup((g) => {
      if (this.aboard || this.over) return false;
      const item: ItemKind = g.kind === 'block' ? { kind: 'block', material: g.material } : { kind: 'ore', slot: g.slot };
      if (this.pack.add(item, itemKg(item, g.tonnes))) {
        this.dirty = true;
        return true;
      }
      this.fullNote();
      return false;
    }, O.pickupRadius);
    s.setPickupPoint(this.chest);
    this.setChest();

    const lander = buildLander();
    lander.position.set(area.x, area.y, area.z);
    s.addObject(lander, 'lander');
    this.astronaut = buildAstronaut(O.height, O.radius);
    s.addObject(this.astronaut, 'astronaut');
    this.laserTool = buildLaserTool();
    s.addObject(this.laserTool.tool, 'laser-tool');
    s.camera.add(this.laserTool.tool);
    this.drawBodies();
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

  /** Browser checks: presses a key's action (board, camera, laser and so on). */
  debugPress(a: Action): void {
    this.press(a);
  }

  /** Browser checks: places the chosen material at the aimed face. */
  debugPlace(): void {
    this.place();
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

  private press(a: Action): void {
    if (this.over) return;
    switch (a) {
      case 'laser':
      case 'charge':
        this.tool = a;
        this.scene.setTool(a);
        this.dirty = true;
        break;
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
        this.onBackpack();
        break;
      default: {
        const n = /^place([3-9])$/.exec(a);
        const m = n ? this.pack.materials()[Number(n[1]) - 3] : undefined;
        if (m !== undefined) this.selected = m;
      }
    }
  }

  private fire(down: boolean): void {
    if (down && this.active()) {
      this.scene.setFiring(true);
      this.scene.useTool(O.chargeReach);
    } else this.scene.setFiring(false);
  }

  private place(): void {
    if (!this.active()) return;
    const r = this.scene.placeAimed(this.selected, this.pack, (b) => this.player.overlaps(b));
    if (!r) return;
    if (!r.ok && r.reason === 'player') this.onMessage("Can't place a block where you stand");
    if (r.ok) {
      this.dirty = true;
      if (this.pack.count(this.selected) === 0) this.selected = this.pack.materials()[0] ?? 0;
    }
  }

  private cycleMaterial(step: number): void {
    const mats = this.pack.materials();
    if (!mats.length) {
      this.selected = 0;
      return;
    }
    const i = mats.indexOf(this.selected);
    this.selected = i < 0 ? mats[step > 0 ? 0 : mats.length - 1] : mats[(i + step + mats.length) % mats.length];
  }

  private fullNote(): void {
    if (this.clock - this.lastFull < O.fullNoteEvery) return;
    this.lastFull = this.clock;
    this.onMessage('Backpack full', true);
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
      this.scene.setFiring(false);
      const r = this.lander.unload(this.pack);
      this.oxygen.refill();
      if (this.pack.count(this.selected) === 0) this.selected = this.pack.materials()[0] ?? 0;
      this.onMessage(`Boarded: unloaded ${r.moved} blocks${r.left ? `, ${r.left} didn't fit` : ''}`);
      this.saveNow();
      return;
    }
    const i = this.crew.nearBody(this.chest, O.bodyReach);
    if (i < 0) return;
    const r = this.crew.takeFrom(i, this.pack);
    if (!r.moved && r.left) this.onMessage('Your backpack is full', true);
    else if (!r.moved) this.onMessage('The body has nothing left');
    else this.onMessage(`Took ${r.moved} items from the body${r.left ? '; your backpack is full' : ''}`);
    if (!this.selected) this.selected = this.pack.materials()[0] ?? 0;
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
        for (const e of this.oxygen.step(dt, this.aboard)) this.oxygenEvent(e);
        if (!this.aboard) this.dirty = true;
      }
    }
    this.blocksChanged = false;
    this.input?.endFrame();
    // Breathing grows loud and fast over the suffocation; it stops on refill, death, pause and the end of the run.
    const breathe = !paused && !this.over && !this.aboard && !this.waiting && this.oxygen.left <= 0;
    this.breathing.run(breathe, this.oxygen.suffocating / O.suffocateSeconds, dt);
    this.setChest();
    this.placeCamera(dt);
    this.scene.setActive(this.active());
    this.sinceHud += dt;
    if (this.sinceHud >= O.hudEvery) {
      this.sinceHud = 0;
      this.onHud(this.hud());
    }
    this.sinceSave += dt;
    if (this.dirty && this.sinceSave >= O.saveEvery && !this.over) this.saveNow();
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
    const wasGround = pl.onGround, y0 = pl.y;
    pl.step(dt, moveInput(this.input?.frameHeld() ?? NO_KEYS, this.yaw, this.move), env, this.solid);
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
    t.tool.visible = !shoulder && this.tool === 'laser' && !this.aboard && !this.over;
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

  private hud(): HudState {
    const s = this.scene, a = s.aimed(), info = s.aimedBlock(), damage = s.dig?.damage;
    const pl = this.player, l = this.lander.at;
    this.eyeAt(this.eye);
    return {
      oxygen: this.oxygen.share(),
      suffocating: Math.min(1, this.oxygen.suffocating / O.suffocateSeconds),
      jet: pl.jet / O.jetSeconds,
      jetLocked: pl.jetLocked,
      pack: this.pack.stacks.map((t): Slot => ({
        key: t.item.kind === 'block' ? `b:${t.item.material}` : t.item.kind === 'ore' ? `o:${t.item.slot}` : `g:${t.item.gear}`,
        count: t.count, tonnes: t.item.kind === 'ore' ? t.kg / 1000 : 0, keep: t.keep,
      })),
      selected: this.selected,
      tool: this.tool,
      tier: this.tier,
      chargeSize: this.chargeSize,
      crewLeft: this.crew.left,
      aboard: this.aboard,
      canBoard: !this.aboard && this.lander.canBoard(this.eye),
      nearBody: !this.aboard && this.crew.nearBody(this.chest, O.bodyReach) >= 0,
      lander: this.bearingTo(l.x, l.z, l.y),
      bodies: this.crew.bodies.map((b) => this.bearingTo(b.x, b.z, b.y - CHEST)),
      aimed: a && info?.exists && damage
        ? { name: material(info.material).name, crack: crackStage(damage.get(a.block), health(info.hardness, info.fractured)) }
        : null,
    };
  }

  /** The player record now, as a copy, so a write landing later saves this moment. */
  private record(): PlayerRecord {
    const pl = this.player;
    return decodePlayer(encodePlayer({
      v: 2, pad: this.pad, x: pl.x, y: pl.y, z: pl.z, yaw: this.yaw, pitch: this.pitch, shoulder: this.shoulder, aboard: this.aboard,
      jet: pl.jet, gear: this.gear, pack: this.pack, hold: this.lander.hold, mule: this.mule, oxygen: this.oxygen, crew: this.crew,
      tool: this.tool, tier: this.tier, chargeSize: this.chargeSize,
    }));
  }

  /** Marks or unmarks a backpack slot "keep" (kept back when unloading into the lander) and saves. */
  toggleKeep(i: number): void {
    const s = this.pack.stacks[i];
    if (!s || this.over) return;
    this.pack.setKeep(i, !s.keep);
    this.dirty = true;
    this.saveNow();
  }

  /** Queues the player record for writing now. */
  private saveNow(): void {
    const p = this.planet;
    if (!p) return;
    try {
      this.saves.savePlayer(p, this.record());
    } catch (err) {
      console.warn(`The player record could not be built: ${err instanceof Error ? err.message : String(err)}`);
    }
    this.dirty = false;
    this.sinceSave = 0;
  }
}
