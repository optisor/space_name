import * as THREE from 'three';
import { DashView, dropDeck, type Lit } from '../dash/dashView';
import type { Deck } from '../dash/deck';
import { HER_DECKS } from '../dash/motherships';
import type { HerSeen } from '../dash/seen';
import type { HullId } from '../data/ships';
import { loadQuality } from '../render/quality';
import { cruiseOf, need, ON_COURSE, type Need } from './guide';
import { posAt, SUN, velAt, type Body } from './system';
import type { Voyage } from './voyage';

/** From outside her instruments float here, m, before a camera of their own. */
const OUT = [0, -0.5, -0.6] as const;
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion();

/** What her instruments are told of her way. */
export class HerTold {
  readonly seen: HerSeen;
  private readonly lack: Need = { dir: new THREE.Vector3(), size: 0 };
  private readonly was = new THREE.Quaternion();
  private from: { to: Body; far: number } | null = null;

  constructor(y: Voyage) {
    this.seen = {
      t: 0, y, to: y.target, closing: 0, speed: 0, far: 0, left: 1, brake: Infinity, at: 0, pass: Infinity, dead: false, hit: null, on: false, under: 0, fuel: 1, reach: 0, cargo: 0, cargoT: 0, weight: 0,
      push: 0, back: 0, heat: 0, hot: false, tail: 0, yaw: 0, pitch: 0, warp: 1, need: { x: 0, y: 0, z: 0, size: 0 }, places: 2, shuttles: 1,
    };
  }

  /** `auto`: the way the autopilot flies her, if it does. */
  fill(dt: number, y: Voyage, cargoT: number, shuttles: number, auto: 'fast' | 'save' | null): HerSeen {
    const s = this.seen, to = y.target, c = y.closing(), w = y.way, k = 1 - Math.exp(-dt * 9), near = w.near - to.R;
    s.t += dt;
    s.y = y;
    s.to = to;
    s.closing = c.speed;
    s.speed = B.copy(y.v).sub(velAt(to, y.time, A)).length();
    s.far = Math.max(0, posAt(to, y.time, A).distanceTo(y.p) - to.R);
    if (this.from?.to !== to || s.far > this.from.far) this.from = { to, far: s.far };
    s.left = this.from.far > 0 ? s.far / this.from.far : 0;
    s.brake = c.brake;
    s.at = w.at;
    s.pass = Math.max(0, near);
    s.dead = w.hit === to;
    s.hit = w.hit && w.hit !== to ? w.hit : null;
    s.on = y.onCourse;
    s.under = to.capV;
    s.fuel = y.fuel / y.frame.tank;
    s.reach = y.reach;
    s.cargoT = cargoT;
    s.cargo = cargoT / (y.frame.hold / 1000);
    s.weight = y.weight;
    s.push += ((y.burning && !(y.frame.habit.back && y.jets.retro > 0) ? 1 : 0) - s.push) * k;
    s.back += (Math.min(1, Math.abs(y.jets.retro)) - s.back) * k;
    s.heat = y.heat;
    s.hot = y.hot;
    s.tail = y.tail;
    if (dt > 0) {
      Q.copy(this.was).invert().multiply(y.q);
      const f = (Q.w < 0 ? -2 : 2) / dt, slow = 1 - Math.exp(-dt * 6);
      s.yaw += (Math.max(-2, Math.min(2, Q.y * f)) - s.yaw) * slow;
      s.pitch += (Math.max(-2, Math.min(2, Q.x * f)) - s.pitch) * slow;
      this.was.copy(y.q);
    }
    s.warp = y.warp;
    const n = need(y, cruiseOf(y, auto ?? 'fast'), this.lack);
    s.need.x = n.dir.x;
    s.need.y = n.dir.y;
    s.need.z = n.dir.z;
    s.need.size = y.fuel <= 0 || y.tug !== null || n.size < ON_COURSE ? 0 : n.size;
    s.places = y.frame.places;
    s.shuttles = shuttles;
    return s;
  }
}

/** The bridge of the mothership that flies, over the picture of space (ship looks design). */
export class HerDash {
  private readonly view = new DashView();
  private readonly cam = new THREE.PerspectiveCamera(62, 1, 0.02, 60);
  private readonly lit: Lit = { day: 0.32, sun: new THREE.Vector3(), glow: true };
  private deck: Deck<HerSeen> | null = null;
  private hull: HullId | null = null;
  private out: boolean | null = null;
  private told: HerTold | null = null;
  private fresh = false;

  setHull(hull: HullId): void {
    if (hull === this.hull) return;
    if (this.deck) dropDeck(this.deck.cab, this.deck.light);
    this.hull = hull;
    this.deck = HER_DECKS[hull]();
    this.deck.settle();
    this.out = null;
    this.fresh = true;
  }

  update(dt: number, y: Voyage, cargoT: number, shuttles: number, auto: 'fast' | 'save' | null, out: boolean): void {
    const d = this.deck;
    if (!d) return;
    if (out !== this.out) {
      this.out = out;
      if (out) d.light.position.set(...OUT);
      else d.light.position.set(0, 0, 0);
      d.cab.removeFromParent();
      this.view.set(out ? [] : [d.cab], [d.light], d.c1);
    }
    this.told ??= new HerTold(y);
    d.update(this.told.fill(dt, y, cargoT, shuttles, auto), dt);
    // The sun, as it stands from her seat.
    this.lit.sun.set(SUN.x, SUN.y, SUN.z).applyQuaternion(Q.copy(y.q).invert());
  }

  draw(r: THREE.WebGLRenderer, w: number, h: number, dt: number): void {
    if (!this.deck) return;
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    r.localClippingEnabled = true;
    if (this.fresh) this.view.warm(r, this.cam);
    this.fresh = false;
    this.lit.glow = loadQuality() === 'high';
    this.view.draw(r, this.cam, this.lit, dt);
  }
}
