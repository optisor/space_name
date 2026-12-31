import { spaceAction, type SpaceAction } from '../data/keys';
import { HER_PARTS } from '../data/prices';
import type { Parts, ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import { EngineSound } from '../game/engineSound';
import { credits } from '../game/trade';
import { AUTO_NAME, called, Cockpit } from './cockpit';
import { HerDash } from './herDash';
import { Autopilot, OUT_OF_FUEL, OUT_OF_FUEL_TUG_COMING } from './guide';
import { SpaceView } from './spaceView';
import { SceneGlass } from '../encounter/sceneGlass';
import type { SceneEnd, SpaceScene } from '../encounter/types';
import { isMeeting } from './system';
import { RadioCard, type Radio } from './radioCard';
import type { Body } from './system';
import type { Hands, Voyage } from './voyage';

/** The keys that fly her: any of them takes her back from the autopilot. */
const FLYING: ReadonlySet<SpaceAction> = new Set(['engine', 'back', 'left', 'right', 'up', 'down', 'noseUp', 'noseDown', 'noseLeft', 'noseRight', 'rollLeft', 'rollRight', 'flip']);

/** What the ship under way needs of the game. */
export interface SpaceHost {
  /** The voyage of the journey now. */
  voyage(): Voyage;
  /** t in her hold. */
  cargo(): number;
  /** The shuttle on her nose; wrecked, there is none. */
  shuttle(): { id: ShipId; parts: Readonly<Parts>; wrecked: boolean };
  /** How many whole shuttles are aboard her. */
  shuttles?(): number;
  /** Something changed worth keeping, or it is time to: the journey's clock follows the voyage's. */
  save(): void;
  /** She came into orbit of a world, or docked; `how`: 'tug' when she was brought. */
  arrived(at: Body, how: 'self' | 'tug'): void;
  /** She fell onto a world. */
  lost(at: Body): void;
  /** Seconds go by while nobody flies her: she circles on. */
  pass(seconds: number): void;
  /** Esc while flying. */
  pause(): void;
  /** Why a key does nothing now, or null; without it every key works (simulator design). */
  refuse?(a: SpaceAction): string | null;
  /** She lies beside a place that work is done at (special contracts design). */
  met?(at: Body): void;
  /** s of flying go by: who calls now, or null. */
  radio?(dt: number): Radio | null;
  answer?(yes: boolean): string;
}

/**
 * Flying the mothership (space flight design, part 2): the picture, the instruments and the keys, while she is on her
 * way. Between ways it is the picture behind her screen.
 */
export class SpaceGame {
  readonly view: SpaceView;
  readonly cockpit: Cockpit;
  private readonly dash = new HerDash();
  private readonly sound = new EngineSound();
  private readonly held = new Set<SpaceAction>();
  private readonly hands: Hands = { engine: false, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };
  private auto: Autopilot | null = null;
  private shown = false;
  private flying = false;
  private paused = false;
  private outside = false;
  private token = 0;
  private last = 0;
  private sinceSave = 0;

  private game: SpaceHost;
  /** The scene played beside her now, where, and who waits for its end. */
  private act: { scene: SpaceScene; at: Body; end: (e: SceneEnd) => void } | null = null;
  private readonly glass: SceneGlass;
  private readonly radio: RadioCard;
  private calling = false;
  private readonly codes = new Set<string>();
  private readonly look = { x: 0, y: 0 };

  constructor(host: HTMLElement, private readonly own: SpaceHost) {
    this.game = own;
    this.view = new SpaceView(host);
    this.cockpit = new Cockpit(host);
    this.cockpit.onTarget = (b) => {
      this.game.voyage().setTarget(b);
      this.newTarget();
    };
    this.cockpit.onBack = () => {
      if (this.flying && !this.paused) this.goBack();
    };
    this.glass = new SceneGlass(host);
    this.glass.onChoose = (n) => this.act?.scene.choose(n);
    this.radio = new RadioCard(host);
    this.radio.onAnswer = (yes) => this.answer(yes);
    document.addEventListener('mousemove', (e) => {
      if (!this.act?.scene.mouse || this.paused || (document.pointerLockElement !== this.view.canvas && !(e.buttons & 1))) return;
      this.look.x += e.movementX * 0.0023;
      this.look.y += e.movementY * 0.0023;
    });
    document.addEventListener('pointerlockchange', () => {
      // Esc frees the mouse, and is not told of itself.
      if (this.act && this.locked && document.pointerLockElement !== this.view.canvas && !this.paused) this.game.pause();
      this.locked = document.pointerLockElement === this.view.canvas;
    });
    window.addEventListener('keydown', this.down, true);
    window.addEventListener('keyup', (e) => {
      this.codes.delete(e.code);
      const a = spaceAction(e.code);
      if (a) this.held.delete(a);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
      this.codes.clear();
    });
    this.view.canvas.addEventListener('mousedown', () => {
      if (this.act) this.grab();
      else this.skip();
    });
  }

  private locked = false;
  /** The mouse looks about in a scene that has you look about. */
  private grab(): void {
    if (this.act?.scene.mouse && !this.act.scene.hud().sheet) void Promise.resolve(this.view.canvas.requestPointerLock?.()).catch(() => {});
  }
  /** Plays a scene beside her, in place of the window; resolves with how it ended, and she flies on. */
  play(scene: SpaceScene, at: Body): Promise<SceneEnd> {
    this.fliesItself(null);
    this.held.clear();
    this.codes.clear();
    this.look.x = this.look.y = 0;
    this.sound.set(0, true);
    this.cockpit.closeKeys();
    this.cockpit.root.hidden = true;
    this.radio.show(null);
    this.view.other = scene;
    this.glass.root.hidden = false;
    return new Promise((end) => (this.act = { scene, at, end }));
  }
  get isPlaying(): boolean {
    return this.act !== null;
  }
  private actEnds(e: SceneEnd | null): void {
    const a = this.act;
    if (!a) return;
    this.act = null;
    this.view.other = null;
    this.glass.root.hidden = true;
    if (document.pointerLockElement === this.view.canvas) document.exitPointerLock();
    a.scene.dispose();
    this.cockpit.root.hidden = !this.flying;
    if (e) a.end(e);
  }
  private playing(dt: number, y: Voyage): void {
    const a = this.act!;
    if (!this.paused) {
      y.beside(a.at, dt);
      a.scene.step(dt, this.codes, this.look);
      this.look.x = this.look.y = 0;
      this.sinceSave += dt;
      if (this.sinceSave >= T.voyage.saveEvery) {
        this.sinceSave = 0;
        this.game.save();
      }
    }
    const h = a.scene.hud();
    if (h.sheet?.choices.length && document.pointerLockElement === this.view.canvas) {
      this.locked = false;
      document.exitPointerLock();
    }
    this.glass.update(h);
    this.view.draw(dt, y, 0, true);
    const e = this.paused ? null : a.scene.ended();
    if (e) this.actEnds(e);
  }
  private answer(yes: boolean): void {
    if (!this.calling) return;
    this.calling = false;
    this.radio.show(null);
    const say = this.game.answer?.(yes);
    if (say) this.cockpit.tell(say, 7);
  }

  /** The simulator flies its own voyage in her until null gives her back (simulator design). */
  lend(game: SpaceHost | null): void {
    this.hide();
    this.game = game ?? this.own;
    this.paused = false;
    this.prepare();
  }

  /** The worlds of the journey that was taken up: their models and pictures are made ready. */
  prepare(): void {
    const y = this.game.voyage();
    this.view.setBodies(y.bodies);
    this.cockpit.setBodies(y.bodies);
  }

  /** Shows her where she is, flown or not, until hidden. */
  show(): void {
    if (this.shown) return;
    this.shown = true;
    this.view.show(true);
    this.last = performance.now();
    const token = ++this.token;
    const loop = (now: number) => {
      if (token !== this.token) return;
      requestAnimationFrame(loop);
      const dt = Math.min(T.voyage.stepSeen, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.frame(dt);
    };
    requestAnimationFrame(loop);
  }

  hide(): void {
    this.token++;
    this.shown = false;
    this.stop();
    this.view.show(false);
  }

  /** She leaves where she is, or goes on from where she was, and the keys fly her. */
  fly(): void {
    const y = this.game.voyage();
    this.show();
    if (y.mode === 'dock' || y.mode === 'orbit') {
      const from = y.at;
      y.leave();
      this.cockpit.tell(from.R ? `Out of orbit. The target is ${called(y.target)}: Tab for another` : 'Away from the dock. Tab picks where to, then turn until its mark is ahead and hold W', 8);
    }
    this.flying = true;
    this.paused = false;
    this.outside = false;
    this.held.clear();
    this.cockpit.root.hidden = false;
    this.game.save();
  }

  /** The keys let go of her; the picture stays. */
  stop(): void {
    this.actEnds(null);
    this.calling = false;
    this.radio.show(null);
    this.flying = false;
    this.fliesItself(null);
    this.held.clear();
    this.sound.set(0, true);
    this.cockpit.closeKeys();
    this.cockpit.root.hidden = true;
  }

  /** The shuttle comes home; resolves when it is on her nose, or at any key or click. */
  dock(): Promise<void> {
    this.show();
    return this.view.dock();
  }

  get isFlying(): boolean {
    return this.flying;
  }
  hold(on: boolean): void {
    this.paused = on;
    this.held.clear();
    this.codes.clear();
    if (!on) this.grab();
    if (on) {
      this.sound.set(0, true);
      this.game.save();
    }
  }

  private skip(): boolean {
    if (!this.shown) return false;
    if (this.view.docks) {
      this.view.finish();
      return true;
    }
    if (this.flying && !this.paused && this.game.voyage().mode === 'arrive') {
      this.game.voyage().skip();
      return true;
    }
    return false;
  }

  /** The autopilot flies her in this way, or with null her keys do. */
  private fliesItself(mode: Autopilot['mode'] | null): void {
    this.auto = mode && new Autopilot(mode);
    this.cockpit.auto = mode;
  }

  private takeBack(): void {
    this.fliesItself(null);
    this.cockpit.tell('Autopilot off: you fly', 2.5);
  }

  /** It will not take her there: if it was flying, her keys do. */
  private letGo(why: string): void {
    this.fliesItself(null);
    this.cockpit.tell(why, 4);
  }

  /** A target was picked: an autopilot the tank will not take there lets go. */
  private newTarget(): void {
    const no = this.auto?.refuse(this.game.voyage());
    if (no) this.letGo(no);
  }

  /** R or its button: back to the world she just left. */
  private goBack(): void {
    if (this.auto) this.takeBack();
    const y = this.game.voyage(), b = y.home;
    if (!b) return;
    if (isMeeting(b) && y.canGoBack) return this.game.met?.(b);
    if (!y.goBack()) return this.cockpit.tell(`Too fast to go back: brake under ${Math.round(b.capV * 1000)} m/s`, 2.5);
    // The line says she is docking.
    this.cockpit.tell('', 0);
    this.game.save();
  }

  /** P or O: the autopilot takes her, changes its way, or at the same key again lets her go. */
  private askAuto(mode: Autopilot['mode']): void {
    const y = this.game.voyage();
    if (!y.frame.autopilot) return this.cockpit.tell(`The autopilot is sold at the station: ${credits(HER_PARTS.autopilot.cost[0])}`, 3);
    if (this.auto?.mode === mode) return this.takeBack();
    const no = new Autopilot(mode).refuse(y);
    if (no) return this.letGo(no);
    // A tail-first turn under way would go on over its hands.
    y.flipping = false;
    this.fliesItself(mode);
    this.cockpit.tell(AUTO_NAME[mode], 2.5);
  }

  private readonly down = (e: KeyboardEvent): void => {
    if (!this.shown) return;
    if (this.view.docks) {
      e.preventDefault();
      e.stopPropagation();
      this.skip();
      return;
    }
    if (!this.flying || this.paused || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') {
      e.stopPropagation();
      // A held Esc that closed the card does not go on to pause.
      if (e.repeat) return;
      if (this.cockpit.keysShown) return this.cockpit.closeKeys();
      return this.game.pause();
    }
    if (this.act) {
      e.preventDefault();
      e.stopPropagation();
      this.codes.add(e.code);
      if (e.repeat) return;
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (n) this.act.scene.choose(Number(n[1]) - 1);
      else this.act.scene.key(e.code);
      return;
    }
    if (this.calling && (e.code === 'KeyY' || e.code === 'KeyN')) {
      e.preventDefault();
      return this.answer(e.code === 'KeyY');
    }
    const a = spaceAction(e.code), y = this.game.voyage();
    if (!a) return;
    e.preventDefault();
    if (e.repeat) return;
    const no = this.game.refuse?.(a);
    if (no) return this.cockpit.tell(no, 3);
    // The keys still held from braking do not end it: a new press does.
    if (y.mode === 'arrive') return void (a !== 'engine' && this.skip());
    this.held.add(a);
    if (this.auto && FLYING.has(a)) this.takeBack();
    if (a === 'target') {
      y.next(e.shiftKey ? -1 : 1);
      this.newTarget();
    }
    else if (a === 'goBack') this.goBack();
    else if (a === 'outside') this.outside = !this.outside;
    else if (a === 'help') this.cockpit.toggleKeys();
    else if (a === 'autoFast') this.askAuto('fast');
    else if (a === 'autoSave') this.askAuto('save');
    else if (a === 'flip') {
      if (!y.flip()) this.cockpit.tell('She hardly moves against the target: nothing to brake', 2.5);
      else if (y.flipping) this.cockpit.tell('Turning her tail-first. A turn key takes over', 2.5);
      else this.cockpit.tell('Tail-first turn stopped');
    }
    else if (a === 'time') {
      y.faster();
      if (y.warp > 1) this.cockpit.tell(`Time runs ${y.warp} times as fast. The engine needs normal time`, 2.5);
    } else if (a === 'tug') {
      if (y.tug === null) {
        y.callTug();
        this.cockpit.tell('The station sends a tug. It is here in 20 minutes', 4);
        this.game.save();
        // A tug that comes for her finds her in your hands.
        if (y.tug !== null) this.fliesItself(null);
      } else if (this.auto) this.takeBack();
    }
  };

  private frame(dt: number): void {
    const y = this.game.voyage(), cargo = this.game.cargo(), s = this.game.shuttle();
    if (this.act) return this.playing(dt, y);
    this.view.setShuttle(s.id, s.parts, !s.wrecked);
    this.view.aboard = this.game.shuttles?.() ?? 0;
    if (this.flying && !this.paused) this.step(dt, y);
    else if (!this.flying) this.wait(dt);
    const dash = this.flying && y.mode === 'fly' && !this.view.docks;
    if (dash) {
      this.dash.setHull(this.view.which);
      this.dash.update(this.paused ? 0 : dt, y, cargo, this.view.aboard, this.cockpit.auto, this.outside);
    }
    this.view.overlay = dash ? (r) => this.dash.draw(r, this.view.width, this.view.height, dt) : null;
    this.view.draw(dt, y, cargo, !this.outside);
    if (!this.flying) return;
    this.cockpit.update(this.paused ? 0 : dt, y, this.view, this.outside);
  }

  /** She circles: time goes on, and is kept now and then. */
  private wait(dt: number): void {
    this.game.pass(dt);
    this.sinceSave += dt;
    if (this.sinceSave < T.voyage.saveOrbit) return;
    this.sinceSave = 0;
    this.game.save();
  }

  private step(dt: number, y: Voyage): void {
    const on = (a: SpaceAction) => (this.held.has(a) ? 1 : 0), k = this.hands;
    k.engine = !!on('engine');
    k.pitch = on('noseUp') - on('noseDown');
    k.yaw = on('noseLeft') - on('noseRight');
    k.roll = on('rollLeft') - on('rollRight');
    k.side = on('right') - on('left');
    k.up = on('up') - on('down');
    k.back = !!on('back');
    const e = y.step(dt, this.auto ? this.auto.look(y) : k);
    if (y.mode === 'fly') {
      const call = this.game.radio?.(dt) ?? null;
      this.calling = !!call;
      this.radio.show(call);
    } else if (this.calling) this.answer(false);
    // There: going into orbit or docking plays by itself.
    if (y.mode !== 'fly') this.fliesItself(null);
    else if (this.auto && y.fuel <= 0) {
      this.fliesItself(null);
      const coming = y.tug !== null;
      y.callTug();
      this.cockpit.tell(coming ? OUT_OF_FUEL_TUG_COMING : OUT_OF_FUEL, 6);
      this.game.save();
    }
    // A small jet hisses, quieter than the engine. Her jets keep their last values while she is not stepped.
    const jetsOn = !this.paused && y.mode === 'fly' && Object.values(y.jets).some((v) => Math.abs(v) > 0.05);
    this.sound.set(y.burning ? 0.8 : jetsOn ? 0.18 : 0, !this.outside && y.mode === 'fly');
    this.sinceSave += dt;
    if (this.sinceSave >= T.voyage.saveEvery) {
      this.sinceSave = 0;
      this.game.save();
    }
    if (!e) return;
    if (e.kind === 'flipped') return this.cockpit.tell('Tail-first: hold W to brake', 4);
    if (e.kind === 'fast') this.cockpit.tell(`Too fast for ${e.at.R ? 'orbit' : 'the dock'}: get under ${Math.round(e.at.capV * 1000)} m/s`, 2.5);
    else if (e.kind === 'met') this.game.met?.(e.at);
    else if (e.kind === 'slow') this.cockpit.tell('Back to normal time', 2.5);
    else {
      this.stop();
      if (e.kind === 'hit') return this.game.lost(e.at);
      this.game.save();
      this.game.arrived(e.kind === 'tug' ? y.at : e.at, e.kind === 'tug' ? 'tug' : 'self');
    }
  }
}
