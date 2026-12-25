/**
 * The station's crowd drawn as real people, once the kit has loaded: who is drawn and where is as the CrowdModel has it,
 * but each is one Person3D, made when they come into view and kept a while after they leave it.
 */
import * as THREE from 'three';
import type { Hair } from '../data/people';
import type { Person } from '../game/crowd';
import { MOST, seenFrom } from '../game/crowdModel';
import { frameAt, type Flat, type Frame, type StationPlan } from '../game/stationPlan';
import { faceSeed } from './bust';
import { buildOf, type Kit } from './kit';
import { chooseMove } from './moves';
import type { Person3D } from './person3d';

/** m past which somebody is moved every third frame only. */
const FAR = 20;
/** Of those out of view, how many of each body are kept to show again at once, and for how long (s). */
const SPARE = 8, KEEP = 12;
/** Made in one frame at most: each is about a ms, and many come into view at once when you turn round. */
const NEW_AT_ONCE = 8;
/** Where the sitting motion's seat goes when the spot does not say. */
const SEAT = 0.47;
const HAIRS: readonly Hair[] = ['short', 'long', 'bun', 'bald', 'cap', 'curly'];

/** Somebody made: their Person3D, the dt not yet given to it, and how long they have been out of view. */
interface Made { person: Person3D; body: Person['looks']['body']; owed: number; unseen: number; fresh: boolean }

const AXIS = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

export class CrowdPeople {
  readonly root = new THREE.Group();
  /** How many were drawn last. */
  readonly drawn = { people: 0 };
  /** Draws everyone there is, wherever (for checks). */
  all = false;
  private readonly made = new Map<number, Made>();
  private readonly shade: THREE.InstancedMesh;
  private readonly frame: Frame = { a: 0, x: 0, y: 0 };
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();
  private readonly s = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly seen = new Set<number>();
  private tick = 0;
  /** Made only to ready the shaders (see compile), let go once the crowd has been drawn a while. */
  private readonly samples: Person3D[] = [];

  constructor(private readonly kit: Kit, shade: THREE.Texture) {
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shade, color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MOST);
    this.shade.frustumCulled = false;
    this.shade.renderOrder = 2;
    this.root.add(this.shade);
  }

  /**
   * Readies the people's shaders and pictures without holding up a frame (the first drawn would otherwise stall for half a
   * second): every hair on one body or the other, each in everything that can be worn, compiled with the scene's lights.
   * They are kept, unseen, until the crowd has been drawn a while: a shader goes when the last material using it does.
   */
  async compile(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): Promise<void> {
    // One of each body and build (seeds that give each build), each with another hair.
    const seed = (build: number) => {
      let s = 0;
      while (buildOf(s) !== build) s++;
      return s;
    };
    const g = new THREE.Group(), all = HAIRS.map((style, i) => this.kit.person({ body: i % 2 ? 'woman' : 'man', cloth: 0x35597a, trim: 0x2d333c, skin: 0xd9a27e, hair: 0x2b1d14, style, apron: 0x474e5a, coat: true, glasses: true, beard: 1, tall: 1 }, seed(i >> 1)));
    this.samples.push(...all);
    for (const p of all) {
      p.pose(chooseMove({ speed: 0, sat: 0, talks: false, there: false, spot: null }, this.kit.walkSpeed), 0, 0);
      g.add(p.root);
    }
    g.add(this.shade);
    try {
      await renderer.compileAsync(g, camera, scene);
    } finally {
      this.root.add(this.shade);
    }
    const pictures = new Set<THREE.Texture>();
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of [o.material].flat()) for (const v of Object.values(m)) if (v instanceof THREE.Texture) pictures.add(v);
    });
    for (const t of pictures) renderer.initTexture(t);
  }

  /** The Person3D drawn for somebody now (or kept out of view), if there is one. */
  personOf(n: number): Person3D | undefined {
    return this.made.get(n)?.person;
  }

  /** Same arguments as CrowdModel.update, plus dt. */
  update(people: readonly Person[], plan: StationPlan, you: Flat, look: { x: number; z: number }, _time: number, dt: number): void {
    const d = this.drawn, seen = this.seen;
    d.people = 0;
    seen.clear();
    this.tick++;
    if (this.tick === 30) for (const p of this.samples.splice(0)) p.dispose();
    let n = 0, fresh = 0;
    for (const p of people) {
      const away = p.out ? seenFrom(p, you, look, this.all) : null;
      if (away === null || d.people >= MOST) continue;
      let k = this.made.get(p.n);
      if (!k) {
        // Not until their body's variant has been made (the kit makes them one an idle moment), and a few a frame.
        // Built from the seed their face is built from: the same build in both.
        const seed = p.who ? faceSeed(p.who.id) : p.n;
        if (fresh >= NEW_AT_ONCE || !this.kit.ready(p.looks.body, buildOf(seed))) continue;
        fresh++;
        k = { person: this.kit.person(p.looks, seed), body: p.looks.body, owed: 0, unseen: 0, fresh: true };
        this.made.set(p.n, k);
        this.root.add(k.person.root);
      }
      seen.add(p.n);
      d.people++;
      k.unseen = 0;
      k.owed += dt;
      // Far off they are moved every third frame, each on a frame of their own, by the time since they last were.
      if (k.fresh || away <= FAR || (this.tick + p.n) % 3 === 0) {
        // The walk plays at their own speed over the clip's, for their body and size, so the feet do not slide.
        k.person.pose(chooseMove(p, this.kit.walkSpeeds[p.looks.body] * p.looks.tall), p.head, k.fresh ? 0 : k.owed);
        k.owed = 0;
        k.fresh = false;
      }
      const r = k.person.root, f = frameAt(plan, p, this.frame), up = ((p.spot?.seat ?? SEAT) - k.person.seat) * p.sat;
      r.visible = true;
      r.position.set(f.x - Math.sin(f.a) * up, f.y + Math.cos(f.a) * up, p.z);
      r.quaternion.setFromAxisAngle(AXIS, f.a).multiply(this.q.setFromAxisAngle(UP, p.yaw));
      // Sitting, their hips go where the spot is (as the figures' did), not their feet: forward by how far back they sit.
      if (p.sat > 0) r.position.add(this.v.set(0, 0, -k.person.back * p.sat).applyQuaternion(r.quaternion));
      if (n < MOST && p.sat < 0.5) {
        this.m.compose(r.position, r.quaternion, this.s.setScalar(p.looks.tall));
        this.shade.setMatrixAt(n++, this.m);
      }
    }
    this.shade.count = n;
    this.shade.instanceMatrix.needsUpdate = true;
    this.putAway(dt);
  }

  /** Those out of view are hidden; kept a while, at most SPARE of each body, the longest unseen let go first. */
  private putAway(dt: number): void {
    const out: [number, Made][] = [];
    for (const [i, k] of this.made) {
      if (this.seen.has(i)) continue;
      k.person.root.visible = false;
      k.unseen += dt;
      if (k.unseen > KEEP) this.letGo(i);
      else out.push([i, k]);
    }
    out.sort((a, b) => b[1].unseen - a[1].unseen);
    for (const body of ['man', 'woman'] as const) {
      const theirs = out.filter(([, k]) => k.body === body);
      for (const [i] of theirs.slice(0, Math.max(0, theirs.length - SPARE))) this.letGo(i);
    }
  }

  private letGo(i: number): void {
    const k = this.made.get(i)!;
    k.person.root.removeFromParent();
    k.person.dispose();
    this.made.delete(i);
  }

  dispose(): void {
    for (const p of this.samples.splice(0)) p.dispose();
    for (const i of [...this.made.keys()]) this.letGo(i);
    this.shade.geometry.dispose();
    (this.shade.material as THREE.Material).dispose();
    this.shade.dispose();
  }
}
