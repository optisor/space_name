import type { Action } from '../data/keys';
import {
  HER_WARNS, KEY_ROWS, LANDER_WARNS, LESSONS, type HerFrom, type HerLesson, type HerSeen, type LanderFrom, type LanderLesson, type LanderSeen, type Leg, type Lesson, type LineId, type SimShip,
} from '../data/lessons';
import { herFrame, NO_STEPS } from '../data/prices';
import { herWarns, isLicence, landerWarns, type LicenceFlight } from '../data/licenceFlights';
import { isLevel, warnsOf, type Circle, type Level } from '../data/levels';
import { NO_PARTS, type HullId, type ShipId } from '../data/ships';
import type { PlanetData } from '../planetgen/generate';
import type { SpaceGame } from '../space/spaceGame';
import { Voyage } from '../space/voyage';
import type { Touch } from './flight';
import { crashLine, factOf, Instructor, newHerSeen, newLanderSeen, placeHer, seeHer, seeLander } from './instructor';
import type { InstructorView } from './instructorView';
import { newJourney } from './joinGames';
import { bestOf, earned, keep, scoreOf, type Landing, type Result } from './levelScore';
import { GameSaves } from './saving';
import { GameSession, type SimHooks } from './session';
import type { FreeFlight } from './simulatorScreen';

/** s from a crash, or a flight that has to begin again, to its start; and from passing to the card. */
export const AGAIN = 3, CARD = 3;
/** Lines of picture on its screens: coarser than the real windows, and still enough to land by. */
const PICTURE = 400;
const FLY: ReadonlySet<Action> = new Set<Action>(['camera', 'lights']), FREE: ReadonlySet<Action> = new Set<Action>([...FLY, 'autoFast', 'autoSave']);
/** Of what the session itself says, only this is true in here. */
const SAYS = /^(Autopilot|The surveyed land|There is not enough fuel)/;
/** Free flight in the lander begins this high, this far beside the landing zone. */
const TOP = { up: 300, aside: 120 } as const;

export interface SimHost {
  /** Where the second session draws. */
  root: HTMLElement;
  view: InstructorView;
  space: SpaceGame | null;
  read(id: string): Promise<{ p: PlanetData; bytes: Uint8Array }>;
  planets(): readonly string[];
  /** How well your pilot steadies a lander. */
  help(): number;
  /** A session just made: its pictures and instruments are the page's. */
  wire(s: GameSession): void;
  /** A panel while a world loads; null takes it away. */
  loading(text: string | null): void;
  /** The lander's instruments are shown, or hers. */
  flies(ship: SimShip): void;
  /** Esc. */
  pause(): void;
  message(text: string, warn?: boolean): void;
  /** What the journey remembers of the simulator. */
  get(name: string): number;
  set(name: string, v: number): void;
  /** All ten are passed, for the first time: what is said of it. */
  diploma(): string;
  passed(l: Lesson, diploma: string | null): void;
  /** A lesson or an exam towards a licence is passed. */
  earned(l: LicenceFlight): void;
  /** A level is passed: how, what the best was before, and the rank whose badge that earned, or null. */
  scored(l: Level, now: Result, before: Result | null, badge: number | null): void;
  failed(why: string): void;
}

/**
 * The flight simulator (simulator design). It flies the game's own ships on a journey of its own, whose saves lead
 * nowhere: the lander in a second session, the mothership in the one there is, lent another voyage.
 */
export class Simulator {
  /** What is flown now, or null. */
  ship: SimShip | null = null;
  lesson: Lesson | null = null;
  private free: FreeFlight | null = null;
  private leg = 0;
  private session: GameSession | null = null;
  private world: string | null = null;
  /** The world, lander and parts the second session was started with: the same are not loaded again. */
  private with = '';
  private voyage: Voyage | null = null;
  private lander = newLanderSeen();
  private her = newHerSeen();
  private mark: { x: number; z: number } | null = null;
  /** In a level: the part it is in, the circle, the one before it, and the touchdowns in them. */
  private part = 0;
  private circle: Circle | null = null;
  private left: Circle | null = null;
  private landings: Landing[] = [];
  private teach: { i: Instructor<LanderSeen>; ship: 'lander' } | { i: Instructor<HerSeen>; ship: 'her' } | null = null;
  /** s until what comes next, and what it is. */
  private then: { s: number; go: () => void } | null = null;
  private paused = false;
  /** The keys are gone through first; then which row is spoken of (−1: before the first), and what follows. */
  private keysFirst = false;
  private brief: { n: number; go: () => void } | null = null;
  private token = 0;
  private last = 0;
  private readonly hooks: SimHooks = {
    cargoKg: 0, help: 0, still: false, keys: FLY, wind: null, dead: false, coughs: false,
    crashed: (t) => this.crashed(t),
    landed: (t) => this.landed(t),
    away: () => this.away(),
  };

  constructor(private readonly host: SimHost) {
    host.view.advice = !host.get('sim.noAdvice');
    host.view.voice = !host.get('sim.noVoice');
    window.addEventListener('keydown', (e) => {
      if (this.brief && !this.paused) return this.tried(e);
      if (e.code !== 'KeyI' || e.repeat || !this.ship || this.paused) return;
      this.advise(!host.view.advice);
      host.message(host.view.advice ? 'Advice on' : 'Advice off');
    });
    window.addEventListener('keyup', (e) => this.brief && host.view.key(e.code, false));
  }

  get on(): boolean {
    return this.ship !== null;
  }
  /** The level flown now, or null. */
  private get level(): Level | null {
    return this.lesson && isLevel(this.lesson) ? this.lesson : null;
  }
  /** What is flown now is towards a licence, or null. */
  private get towards(): LicenceFlight | null {
    return this.lesson && isLicence(this.lesson) ? this.lesson : null;
  }
  isPassed(l: Lesson): boolean {
    return this.host.get(factOf(l)) > 0;
  }
  get advice(): boolean {
    return this.host.view.advice;
  }
  get voice(): boolean {
    return this.host.view.voice;
  }
  advise(on: boolean): void {
    this.host.view.advice = on;
    this.host.set('sim.noAdvice', on ? 0 : 1);
    if (!on) this.host.view.hush();
  }
  speak(on: boolean): void {
    this.host.view.voice = on;
    this.host.set('sim.noVoice', on ? 0 : 1);
    if (!on) this.host.view.hush();
  }

  /** A lesson from its start, or free flight. */
  async start(ship: SimShip, what: Lesson | FreeFlight): Promise<void> {
    const first = !this.on;
    this.ship = ship;
    this.lesson = 'legs' in what ? what : null;
    this.free = 'legs' in what ? null : what;
    this.leg = 0;
    this.paused = false;
    this.then = null;
    // Each seat's first lesson begins with its keys; and so does the first ship's, for one who has not flown yet.
    const t = this.towards;
    this.keysFirst = this.advice && (t ? !t.exam && (t.craft === 'basic' || t.craft === 'standard') && !this.isPassed(t) : this.lesson?.n === 1 && !this.level);
    if (first) this.loop();
    await this.begin(true);
  }

  /** The part of the lesson flown now, from its start; `opens`: the first time. */
  async begin(opens = false): Promise<void> {
    const token = ++this.token, keys = this.keysFirst;
    this.keysFirst = false;
    this.then = null;
    this.teach = null;
    this.brief = null;
    this.host.view.keys(null);
    this.host.view.goal('');
    if (opens) this.host.view.hush();
    try {
      if (this.ship === 'lander') await this.beginLander(opens, token);
      else this.beginHer(opens);
      if (keys && token === this.token) this.explain();
    } catch (err) {
      if (token !== this.token) return;
      console.warn(err);
      this.host.failed(`The simulator could not start: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  private get opening(): LineId | undefined {
    return this.lesson ? undefined : this.ship === 'lander' ? 'freeLander' : 'freeHer';
  }

  private async beginLander(opens: boolean, token: number): Promise<void> {
    const h = this.host, f = this.free, l = this.lesson as LanderLesson | null, leg: Leg<LanderSeen, LanderFrom> | null = l?.legs[this.leg] ?? null;
    const from: LanderFrom = leg?.from ?? { world: f!.world, up: TOP.up, aside: TOP.aside, mark: null, full: f!.full, fuel: 1 }, lv = this.level, t = this.towards, id: ShipId = f?.lander ?? lv?.lander ?? (t?.ship === 'lander' ? t.craft : 'basic');
    const s = (this.session ??= this.made());
    this.hooks.still = true;
    // A level holds its own hour and weather, so a lesson after it begins on a world of its own again.
    const key = `${from.world} ${id} ${lv ? 'level' : !!l}`;
    if (this.with !== key) {
      this.with = '';
      h.loading('Loading the simulator…');
      const { p, bytes } = await h.read(from.world);
      await p.volume.loadAll((done, total) => token === this.token && h.loading(`Loading the simulator… ${Math.round((done / total) * 100)}%`));
      if (token !== this.token) return;
      // A journey of its own: nothing of yours is in it.
      const j = newJourney(), parts = { ...NO_PARTS(), autopilot: l ? 0 : 1 };
      Object.assign(j.fleet.list[0], { id, parts });
      j.ship.become(id, parts);
      s.takeJourney(j, h.planets());
      const z = p.meta.landingAreas[0];
      s.scene.lines = PICTURE;
      await s.start(p, bytes, { x: z.x, z: z.z });
      if (token !== this.token) return;
      this.world = from.world;
      this.with = key;
      h.loading(null);
    } else s.hold(false);
    h.flies('lander');
    h.view.screen(s.scene.canvas());
    const d = s.debugFlight(), p = (await h.read(from.world)).p, z = p.meta.landingAreas[0];
    if (token !== this.token) return;
    this.hooks.cargoKg = from.full ? d.ship.spec.holdKg : 0;
    this.hooks.help = t?.exam ? 0 : h.help();
    this.hooks.keys = l ? FLY : FREE;
    this.hooks.wind = lv?.wind ? { push: lv.wind, steady: lv.steady } : null;
    this.hooks.dead = !!lv?.dead;
    this.hooks.coughs = !!lv?.coughs;
    this.lander = newLanderSeen();
    this.landings = [];
    this.left = null;
    this.part = 0;
    this.circle = leg?.parts[0].at ?? null;
    this.mark = this.circle ?? (from.mark === null ? null : flattest(p, z, from.mark));
    const m = this.mark, x0 = from.at?.x ?? z.x + from.aside, z0 = from.at?.z ?? z.z;
    s.simPut({
      x: x0, z: z0, yaw: m ? Math.atan2(x0 - m.x, z0 - m.z) : Math.PI / 2, up: from.up, fuel: from.fuel, mark: m ?? { x: z.x, z: z.z }, sky: lv ? { hour: lv.hour, weather: lv.weather } : undefined,
    });
    s.simCircle(this.circle);
    this.hooks.still = false;
    this.teach = { ship: 'lander', i: new Instructor(leg, lv ? warnsOf(lv.rank) : t ? landerWarns(t) : LANDER_WARNS, opens || this.leg ? this.opening : 'onward') };
  }

  private made(): GameSession {
    // Its saves lead nowhere, and nobody is told that there are none.
    const s = new GameSession(this.host.root, new GameSaves(Promise.resolve(null)));
    s.sim = this.hooks;
    this.host.wire(s);
    s.onMessage = (text, warn) => {
      if (SAYS.test(text)) this.host.message(text, warn);
    };
    s.onMouseFreed = () => this.pause();
    return s;
  }

  private beginHer(opens: boolean): void {
    const h = this.host, l = this.lesson as HerLesson | null, leg: Leg<HerSeen, HerFrom> | null = l?.legs[0] ?? null, space = h.space, t = this.towards;
    const hull: HullId = t?.ship === 'her' ? t.craft : this.free?.hull ?? 'standard';
    if (!space) throw new Error('this browser gave the game no picture of space');
    if (!this.voyage || opens) {
      const y = (this.voyage = new Voyage(h.planets(), () => 0, 0, herFrame({ ...NO_STEPS(), autopilot: l ? 0 : 1 }, hull)));
      placeHer(y, leg?.from ?? { by: 'station', free: null, target: 'moon-1001' });
      space.lend({
        voyage: () => y, cargo: () => 0, shuttle: () => ({ id: 'basic', parts: NO_PARTS(), wrecked: false }), save: () => {}, pass: () => {},
        arrived: (at) => this.arrived(at.id), lost: () => this.crash('fell'), pause: () => this.pause(),
        refuse: (a) => (!this.lesson ? null : a === 'autoFast' || a === 'autoSave' ? 'No autopilot in a lesson: you fly' : a === 'tug' ? 'No tug in a lesson' : null),
      });
      space.view.setHull(hull);
      space.view.lines = PICTURE;
    } else placeHer(this.voyage, leg?.from ?? { by: 'station', free: null, target: 'moon-1001' });
    this.her = newHerSeen();
    h.flies('her');
    h.view.screen(space.view.canvas);
    space.fly();
    this.teach = { ship: 'her', i: new Instructor(leg, t ? herWarns(t) : HER_WARNS, opens ? this.opening : 'onward') };
  }

  // ---------- the keys, before the first lesson ----------

  /** The ship stands still while the instructor goes through the keys; the lesson begins after. */
  private explain(): void {
    const t = this.teach, ship = this.ship!;
    if (!t) return;
    this.teach = null;
    if (ship === 'lander') this.hooks.still = true;
    else this.host.space!.hold(true);
    this.brief = {
      n: -1,
      go: () => {
        this.brief = null;
        this.host.view.keys(null);
        this.host.view.hush();
        if (ship === 'lander') this.hooks.still = false;
        else this.host.space!.hold(false);
        this.teach = t;
      },
    };
    this.host.view.keys(KEY_ROWS[ship]);
    this.host.view.say('keys', true);
  }
  private stepBrief(b: { n: number; go: () => void }): void {
    const v = this.host.view, rows = KEY_ROWS[this.ship!];
    if (!this.advice) return b.go();
    if (v.speaks) return;
    if (++b.n >= rows.length) return b.go();
    v.keyRow(b.n);
    v.say(rows[b.n].say, true);
  }
  /** A key while they are gone through: it lights up on the card, and moves nothing. */
  private tried(e: KeyboardEvent): void {
    // An Esc that just closed the menu is no new one.
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Enter') {
      if (!e.repeat) this.brief!.go();
    } else if (!this.host.view.key(e.code, true)) return;
    e.preventDefault();
    if (e.code === 'Escape' && !e.repeat) {
      e.stopImmediatePropagation();
      this.pause();
    }
  }

  // ---------- what happens ----------

  private crashed(t: Touch): void {
    this.hooks.still = true;
    this.crash(crashLine(t));
  }
  /** Red for a moment, what was wrong, and back at the start of this part. */
  private crash(line: LineId): void {
    this.teach = null;
    this.host.view.flash();
    this.host.view.say(line, true);
    // Without advice, too, it is said once what it was.
    if (!this.advice) this.host.message('You crashed. Starting again', true);
    this.soon(AGAIN, () => void this.begin());
  }
  private landed(t: Touch): void {
    const touch = t.verdict === 'hard' ? 'hard' : 'safe';
    if (this.level) {
      const f = this.session!.debugFlight().flying.flight, off = (c: Circle) => Math.hypot(c.x - f.x, c.z - f.z);
      // Down again where it just took off from: nothing gained, and nothing lost.
      if (touch === 'safe' && this.left && off(this.left) <= this.left.r) return;
      if (this.circle) this.landings.push({ down: t.down, off: off(this.circle), r: this.circle.r });
    }
    this.lander.touch = touch;
    if (this.lesson) return;
    this.host.view.say(t.verdict === 'hard' ? 'bentFree' : 'landed');
    if (t.verdict === 'hard') this.soon(AGAIN, () => this.session!.simLegs(-1));
  }
  private away(): void {
    this.hooks.still = true;
    this.lander.away = this.session!.debugFlight().flying.view.height;
    if (this.lesson) return;
    this.host.view.say('awayFree');
    this.soon(AGAIN, () => void this.begin());
  }
  private arrived(at: string): void {
    this.her.at = at;
    if (!this.lesson) {
      this.host.view.say('there');
      this.soon(AGAIN, () => this.host.space!.fly());
      return;
    }
    // Looked at once more: that may be what passes it. Anywhere else there is no going on from.
    this.look(0);
    if (this.teach && !this.then) this.soon(AGAIN, () => void this.begin());
  }

  private soon(s: number, go: () => void): void {
    this.then = { s, go };
  }

  private look(dt: number): void {
    const t = this.teach, view = this.host.view;
    if (!t) return;
    if (t.ship === 'lander') {
      const f = this.session!.debugFlight();
      t.i.see(dt, seeLander(f.flying, f.host, this.mark, this.lander));
    } else {
      const y = this.voyage!;
      this.her.burnt = y.frame.tank - y.fuel;
      t.i.see(dt, seeHer(y, this.her));
    }
    const i = t.i, p = i.now;
    if (this.level && p && i.part !== this.part) this.nextPart(i.part, t.i as Instructor<LanderSeen>);
    for (const s of i.take()) view.say(s.line, s.urgent);
    view.goal(!p ? '' : p.hold && p.hold > 2 && i.held > 0 ? `${p.goal}: ${Math.floor(i.held)}` : p.goal);
    if (i.failed) {
      this.teach = null;
      if (!this.advice) this.host.message('Not passed yet. Starting again', true);
      this.soon(AGAIN + 1.5, () => void this.begin());
    } else if (i.passed) this.pass();
  }

  /** On in a level: another circle, or none, and what is loaded where it stands. */
  private nextPart(n: number, i: Instructor<LanderSeen>): void {
    const p = i.now!, s = this.session!;
    this.part = n;
    this.lander.touch = null;
    this.left = this.circle;
    this.mark = this.circle = p.at ?? null;
    if (p.full) this.hooks.cargoKg = s.debugFlight().ship.spec.holdKg;
    s.simCircle(this.circle);
  }

  private passLevel(l: Level): void {
    const h = this.host, before = bestOf(h, l), had = earned(h, l.rank), now = scoreOf(this.landings);
    keep(h, l, now);
    const badge = !had && earned(h, l.rank) ? l.rank : null;
    h.view.say(badge !== null ? 'vBadge' : (['vStars1', 'vStars2', 'vStars3'] as const)[now.stars - 1], true);
    this.soon(CARD, () => {
      this.still();
      h.scored(l, now, before, badge);
    });
  }

  private pass(): void {
    const l = this.lesson!, h = this.host;
    this.teach = null;
    if (isLevel(l)) return this.passLevel(l);
    if (++this.leg < l.legs.length) {
      h.view.say('passed1', true);
      this.soon(CARD, () => void this.begin());
      return;
    }
    h.set(factOf(l), 1);
    if (isLicence(l)) {
      h.view.say(l.exam ? 'kWon' : 'kTaught', true);
      this.soon(CARD, () => {
        this.still();
        h.earned(l);
      });
      return;
    }
    const all = !h.get('sim.licence') && LESSONS.every((k) => this.isPassed(k)), words = all ? h.diploma() : null;
    if (all) h.set('sim.licence', 1);
    h.view.say(all ? 'diploma' : (['passed1', 'passed2', 'passed3'] as const)[l.n % 3], true);
    this.soon(CARD, () => {
      this.still();
      h.passed(l, words);
    });
  }

  // ---------- held, and over ----------

  /** The ship stops where it is, and the mouse is free. */
  private still(): void {
    this.paused = true;
    if (this.ship === 'lander') this.session?.hold(true);
    else this.host.space?.hold(true);
    if (document.pointerLockElement) document.exitPointerLock();
  }
  private pause(): void {
    if (!this.on || this.paused || !this.world && this.ship === 'lander') return;
    this.still();
    this.host.view.hold(true);
    this.host.pause();
  }
  resume(): void {
    this.paused = false;
    this.host.view.hold(false);
    if (this.ship === 'lander') this.session?.hold(false);
    else this.host.space?.hold(!!this.brief);
  }
  /** Again from the start of the lesson, or of the free flight. */
  again(): void {
    this.resume();
    this.leg = 0;
    void this.begin(true);
  }

  /** Out of the seat: the second session and voyage are gone, and she is yours again. */
  async end(): Promise<void> {
    this.token++;
    const was = this.ship;
    this.ship = this.lesson = this.teach = this.then = this.brief = null;
    this.keysFirst = false;
    this.paused = false;
    this.host.view.show(false);
    // Left from the pause menu, it was held: the next flight's instructor must not be.
    this.host.view.hold(false);
    this.host.loading(null);
    if (was === 'her' && this.host.space) {
      this.host.space.view.lines = 0;
      this.host.space.lend(null);
    }
    this.voyage = null;
    this.world = null;
    this.with = '';
    const s = this.session;
    this.session = null;
    await s?.stop();
  }

  private loop(): void {
    this.last = performance.now();
    const step = (now: number) => {
      if (!this.on) return;
      requestAnimationFrame(step);
      const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      if (this.paused) return;
      const v = this.host.view;
      v.update(dt);
      if (this.then && (this.then.s -= dt) <= 0) {
        const go = this.then.go;
        this.then = null;
        go();
      } else if (this.brief) this.stepBrief(this.brief);
      else this.look(dt);
    };
    requestAnimationFrame(step);
  }
}

/** A place `far` m from a landing zone, the most level and the nearest to its height. */
function flattest(p: PlanetData, from: { x: number; z: number }, far: number): { x: number; z: number } {
  const h = (x: number, z: number) => p.heights.height(x, z), y = h(from.x, from.z);
  let best = { x: from.x, z: from.z - far }, least = Infinity;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12, x = from.x + Math.cos(a) * far, z = from.z + Math.sin(a) * far, y1 = h(x, z);
    const rough = Math.abs(y1 - y) * 0.3 + Math.max(...[[5, 0], [-5, 0], [0, 5], [0, -5]].map(([dx, dz]) => Math.abs(h(x + dx, z + dz) - y1)));
    if (rough < least) {
      least = rough;
      best = { x, z };
    }
  }
  return best;
}
