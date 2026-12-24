import { spaceAction, type SpaceAction } from '../data/keys';
import type { Parts, ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import { EngineSound } from '../game/engineSound';
import { called, Cockpit } from './cockpit';
import { SpaceView } from './spaceView';
import type { Body } from './system';
import type { Hands, Voyage } from './voyage';

/** What the ship under way needs of the game. */
export interface SpaceHost {
  /** The voyage of the journey now. */
  voyage(): Voyage;
  /** t in her hold. */
  cargo(): number;
  /** The shuttle on her nose. */
  shuttle(): { id: ShipId; parts: Readonly<Parts> };
  /** Something changed worth keeping, or it is time to: the journey's clock follows the voyage's. */
  save(): void;
  /** She came into orbit of a world, or docked; `how`: 'tug' when she was brought. */
  arrived(at: Body, how: 'self' | 'tug'): void;
  /** She fell onto a world. */
  lost(at: Body): void;
  /** Esc while flying. */
  pause(): void;
}

/**
 * Flying the mothership (space flight design, part 2): the picture, the instruments and the keys, while she is on her
 * way. Between ways it is the picture behind her screen.
 */
export class SpaceGame {
  readonly view: SpaceView;
  readonly cockpit: Cockpit;
  private readonly sound = new EngineSound();
  private readonly held = new Set<SpaceAction>();
  private readonly hands: Hands = { engine: false, pitch: 0, yaw: 0, roll: 0, side: 0, up: 0, back: false };
  private shown = false;
  private flying = false;
  private paused = false;
  private outside = false;
  private token = 0;
  private last = 0;
  private sinceSave = 0;

  constructor(host: HTMLElement, private readonly game: SpaceHost) {
    this.view = new SpaceView(host);
    this.cockpit = new Cockpit(host);
    this.cockpit.onTarget = (b) => this.game.voyage().setTarget(b);
    window.addEventListener('keydown', this.down, true);
    window.addEventListener('keyup', (e) => {
      const a = spaceAction(e.code);
      if (a) this.held.delete(a);
    });
    window.addEventListener('blur', () => this.held.clear());
    this.view.canvas.addEventListener('mousedown', () => this.skip());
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
    this.flying = false;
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
    const a = spaceAction(e.code), y = this.game.voyage();
    if (!a) return;
    e.preventDefault();
    if (e.repeat) return;
    // The keys still held from braking do not end it: a new press does.
    if (y.mode === 'arrive') return void (a !== 'engine' && this.skip());
    this.held.add(a);
    if (a === 'target') y.next(e.shiftKey ? -1 : 1);
    else if (a === 'outside') this.outside = !this.outside;
    else if (a === 'help') this.cockpit.toggleKeys();
    else if (a === 'flip') {
      if (!y.flip()) this.cockpit.tell('She hardly moves against the target: nothing to brake', 2.5);
      else if (y.flipping) this.cockpit.tell('Turning her tail-first. A turn key takes over', 2.5);
      else this.cockpit.tell('Tail-first turn stopped');
    }
    else if (a === 'time') {
      y.faster();
      if (y.warp > 1) this.cockpit.tell(`Time runs ${y.warp} times as fast. The engine needs normal time`, 2.5);
    } else if (a === 'tug' && y.tug === null) {
      y.callTug();
      this.cockpit.tell('The station sends a tug. It is here in 20 minutes', 4);
      this.game.save();
    }
  };

  private frame(dt: number): void {
    const y = this.game.voyage(), cargo = this.game.cargo(), s = this.game.shuttle();
    this.view.setShuttle(s.id, s.parts);
    if (this.flying && !this.paused) this.step(dt, y);
    this.view.draw(dt, y, cargo, !this.outside);
    if (this.flying) this.cockpit.update(this.paused ? 0 : dt, y, this.view, cargo, this.outside);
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
    const e = y.step(dt, k);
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
    else if (e.kind === 'slow') this.cockpit.tell('Back to normal time', 2.5);
    else {
      this.stop();
      if (e.kind === 'hit') return this.game.lost(e.at);
      this.game.save();
      this.game.arrived(e.kind === 'tug' ? y.at : e.at, e.kind === 'tug' ? 'tug' : 'self');
    }
  }
}
