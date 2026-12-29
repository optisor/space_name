import * as THREE from 'three';
import { spinTale } from '../data/secrets/spins';
import { HULL_IDS, type HullId } from '../data/ships';
import { buildMothership, noseOf } from '../space/models';
import { freeScene, spaceSky } from './spaceSky';
import { SPIN, SpinRun, type SpinKeys } from './spinRules';
import type { SceneEnd, SceneHud, SpaceScene } from './types';

const deg = (w: number) => `${Math.round(Math.abs(w) * 57.3)}°/s`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** The hull of the ship in trouble, by the job's number: the smaller ones, which one shuttle can hold. */
export const spinHull = (seed: number): HullId => HULL_IDS.filter((h) => h !== 'carrier')[seed % 4];

/** The ship that turns like a wheel, from the shuttle's window (special contracts design). */
export class SpinScene implements SpaceScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(56, 1, 0.1, 20000);
  readonly mouse = false;
  readonly run: SpinRun;
  private readonly wheel = new THREE.Group();
  private readonly marks: THREE.MeshBasicMaterial;
  private readonly alarm = new THREE.PointLight(0xff3a2a, 0, 60, 1.4);
  private readonly keys: SpinKeys = { along: 0, side: 0, up: 0, roll: 0 };
  private time = 0;
  private said: { text: string; left: number } | null;
  private shake = 0;
  private after = 0;

  constructor(seed: number, trust: number, timeLeft: number, twist: boolean) {
    this.run = new SpinRun(seed, trust, timeLeft, spinTale(seed, twist));
    this.said = { text: this.run.tale.near, left: 9 };
    spaceSky(this.scene, seed);
    const hull = spinHull(seed), her = buildMothership(hull);
    // Her nose to you, its ring in the middle of the world.
    her.root.rotation.y = Math.PI;
    her.root.position.z = noseOf(hull);
    her.flame.visible = false;
    for (const b of her.boxes) b.visible = false;
    this.marks = new THREE.MeshBasicMaterial({ color: 0xff8a5a });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.14, 10, 48), this.marks);
    this.wheel.add(her.root, ring, this.alarm);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.1, 0.2), this.marks), a = (i * Math.PI * 2) / 3;
      m.position.set(Math.sin(a) * 2.9, Math.cos(a) * 2.9, 0.1);
      m.rotation.z = -a;
      this.wheel.add(m);
    }
    this.alarm.position.set(0, 6, 4);
    // What broke off her turns with nothing now.
    const bit = new THREE.MeshStandardMaterial({ color: 0x8b929c, metalness: 0.4, roughness: 0.6 });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2 + (i % 5) * 0.25, 0.1, 0.3 + (i % 3) * 0.4), bit), a = i * 2.4, d = 9 + (i % 9) * 4;
      m.position.set(Math.cos(a) * d, Math.sin(a) * d, -20 + ((i * 7) % 60));
      m.rotation.set(i, i * 2, i * 3);
      this.scene.add(m);
    }
    this.scene.add(this.wheel);
    this.place(0);
  }

  step(dt: number, held: ReadonlySet<string>): void {
    const on = (...c: string[]) => (c.some((k) => held.has(k)) ? 1 : 0), k = this.keys, r = this.run;
    this.time += dt;
    k.along = on('KeyW') - on('KeyS');
    k.side = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
    k.up = on('Space', 'ArrowUp') - on('KeyC', 'ArrowDown');
    k.roll = on('KeyQ') - on('KeyE');
    const n = r.step(dt, k);
    if (n === 'bounce') this.say(r.off > SPIN.ring ? 'Beside the ring. Get her middle into the circle' : Math.abs(r.slip) > SPIN.match ? 'The ring slips: your spin is not hers yet' : 'Too fast: the ring let go');
    else if (n === 'broke') this.say(`That broke something. ${SPIN.bumps - r.bumps} more and the shuttle must go back`);
    else if (n === 'held') this.say('The ring holds. They are climbing over');
    else if (n === 'across') this.say(`${r.over} of ${r.people} are over`);
    else if (n === 'air') this.say('Half a minute of air left over there');
    if (n === 'bounce' || n === 'broke' || n === 'held') this.shake = n === 'broke' ? 0.5 : 0.15;
    if (this.said && (this.said.left -= dt) <= 0) this.said = null;
    if (r.done) this.after += dt;
    this.place(dt);
  }
  private say(text: string): void {
    this.said = { text, left: 5 };
  }

  private place(dt: number): void {
    const r = this.run, c = this.camera;
    this.shake = Math.max(0, this.shake - dt);
    this.wheel.rotation.z = r.her;
    this.alarm.intensity = Math.sin(this.time * 5) > 0 ? 220 : 0;
    this.marks.color.setHex(r.held ? 0x4fd27a : Math.abs(r.slip) <= SPIN.match ? 0x7ff3ff : 0xff8a5a);
    c.position.set(r.x + Math.sin(this.time * 61) * this.shake * 0.4, r.y + Math.sin(this.time * 47) * this.shake * 0.4, r.z + 3.2);
    c.rotation.set(0, 0, r.roll);
  }

  key(): void {}
  choose(): void {}

  hud(): SceneHud {
    const r = this.run, slip = Math.abs(r.slip), near = r.off <= SPIN.ring, fast = r.speed;
    const lines = r.held ? [{ text: `Over: ${r.over} of ${r.people}`, tone: 'good' as const }] : [
      { text: `Her spin ${deg(r.w)} ${r.w > 0 ? '⟲' : '⟳'} · yours ${deg(r.rate)}${Math.abs(r.rate) > 0.01 ? (r.rate > 0 ? ' ⟲' : ' ⟳') : ''}`, tone: slip <= SPIN.match ? 'good' as const : 'bad' as const },
      { text: `Off her middle ${r.off.toFixed(1)} m`, tone: near ? 'good' as const : 'bad' as const },
      { text: `To the ring ${r.z.toFixed(0)} m · ${fast.toFixed(1)} m/s`, tone: fast <= SPIN.soft ? 'good' as const : 'bad' as const },
    ];
    return {
      title: 'A ship, spinning', lines, bars: [
        { name: 'Their air', share: r.air / r.fullAir, tone: r.air < 60 ? 'bad' : 'plain', text: clock(r.air) },
        { name: 'Spin matched', share: 1 - Math.min(1, slip / 0.6), tone: slip <= SPIN.match ? 'good' : 'plain' },
      ],
      prompt: null, sheet: null, say: this.said?.text ?? null, cross: 'ring', black: Math.max(0, Math.min(1, this.after - 2.5)),
      keys: 'Q E: spin · W S: nearer, back · arrows, Space, C: to the sides',
    };
  }

  ended(): SceneEnd | null {
    const r = this.run, d = r.done;
    if (!d || (d !== 'left' && this.after < 3.5)) return null;
    if (d === 'left') return { end: 'left', share: 1, facts: {}, say: 'You left her turning. R goes back to her while you are near' };
    if (d === 'lost') return { end: 'lost', share: 0, facts: {}, say: r.air <= 0 ? 'Their air ran out before you were there.' : 'The shuttle can take no more. Another ship will have to try.' };
    return { end: 'won', share: ((r.over / r.people) * 0.6 + 0.4) * (r.tale.share ?? 1), facts: {}, say: r.over < r.people ? `${r.over} of ${r.people} came over in time.` : r.tale.end };
  }

  dispose(): void {
    freeScene(this.scene);
  }
}
