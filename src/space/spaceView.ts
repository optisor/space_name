import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { HULLS, NO_PARTS, SHIPS, type HullId, type Parts, type ShipId, type ShipShape } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import { buildLander, setLegs } from '../game/landerModel';
import { berthOf, buildMothership, buildStation, HER, noseOf, rock, rockField, STATION_SCALE, type MothershipModel } from './models';
import { AIR_OUT, ballTexture, ballTurn, RING_LEAN, RINGS } from './ballPaint';
import { jetPower, NOZZLES } from './jets';
import { isRock, posAt, STATION_ID, SUN, type Body } from './system';
import type { Voyage } from './voyage';

/** Scene units in a km, and in a metre of the ship. The station's model is drawn `BIG` times its measures. */
const K = 10, M = 0.01, BIG = STATION_SCALE;
/** s the shuttle's docking takes when nobody skips it. */
export const DOCK_S = 8;
/**
 * m along her: from the seat her nose jets are drawn out here, ahead of the windows, the brake's furthest; this far out
 * they clear the deck below. They are drawn this much smaller there, or they would fill the window.
 */
const SEAT_RING = -100, SEAT_RETRO = -104, SEAT_JET = 1 / 3;
const ease = (t: number) => t * t * (3 - 2 * t);
/** The shuttle's feet when its top is at her nose: as far out as it is tall (`setShuttle`). */
const HOME = new THREE.Vector3(), WAIT = new THREE.Vector3(), FROM = new THREE.Vector3(-46, -120, 0);
const AXIS = new THREE.Vector3(0, 0, 1);
const sun = new THREE.Vector3(SUN.x, SUN.y, SUN.z);

const AIR_VS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN; varying vec3 vE;
void main() {
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vE = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
}`;
const AIR_FS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uColour; uniform vec3 uSun;
varying vec3 vN; varying vec3 vE;
void main() {
  #include <logdepthbuf_fragment>
  float r = clamp(-dot(vN, vE) * 3.4, 0.0, 1.0);
  gl_FragColor = vec4(uColour * r * r * smoothstep(-0.35, 0.6, dot(vN, uSun)), 1.0);
}`;

/** Where a direction is seen on the screen, in pixels. */
export interface Seen { x: number; y: number; back: boolean }

/**
 * Space as it is seen (space flight design): the worlds, the station, the sun and the mothership, from her seat or from
 * outside, and the shuttle coming home to her nose. It has its own canvas and draws only when told to. Everything is
 * drawn round the ship, so far places lose nothing.
 */
export class SpaceView {
  readonly canvas: HTMLCanvasElement;
  /** Drawn over the finished picture, before the page shows it. */
  overlay: ((r: THREE.WebGLRenderer) => void) | null = null;
  /** What a body that is neither a world nor the station looks like, in metres (special contracts design). */
  modelOf: ((b: Body) => THREE.Object3D) | null = null;
  /** Another scene shown in place of space, on the same canvas. */
  other: { scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;
  /** Lines of picture, fewer than the window has, as on the simulator's old screen; 0: sharp. */
  lines = 0;
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.02, 200000);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private ship: MothershipModel = buildMothership();
  private readonly station = buildStation();
  private lander = buildLander();
  private shuttleKey = '';
  private shuttleId: ShipId = 'basic';
  private hull: HullId = 'standard';
  private readonly flame: THREE.Mesh;
  private bodies: readonly Body[] = [];
  /** The pieces of an asteroid that can be broken. */
  private readonly bits = new Map<Body, THREE.Group>();
  private readonly shown: { body: Body; root: THREE.Group; ball: THREE.Object3D | null }[] = [];
  private time = 0;
  /** s into the shuttle's docking, or null when nothing docks. */
  private docking: number | null = null;
  private done: (() => void) | null = null;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly berth = new THREE.Vector3();
  width = 1;
  height = 1;

  constructor(host: HTMLElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true })), s = this.scene;
    this.canvas = r.domElement;
    this.canvas.className = 'orbit';
    this.canvas.tabIndex = -1;
    this.canvas.style.display = 'none';
    host.appendChild(this.canvas);
    s.background = new THREE.Color(0x02030a);
    s.add(new THREE.AmbientLight(0x4a5674, 1.3));
    const light = new THREE.DirectionalLight(0xfff0d8, 3.1);
    light.position.copy(sun);
    s.add(light);
    this.stars();
    this.sunDisc();
    this.ship.root.scale.setScalar(M);
    this.station.root.scale.setScalar(BIG * M);
    this.ship.jetRoot.scale.setScalar(M);
    s.add(this.ship.root, this.ship.jetRoot);
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 5, 12), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.75, depthWrite: false }));
    this.flame.rotation.x = Math.PI;
    this.setShuttle('basic', NO_PARTS());
  }

  /** The shuttle on her nose is this one; the same one again builds nothing. `there`: false when it is lost and her nose is bare. */
  setShuttle(id: ShipId, parts: Readonly<Parts>, there = true): void {
    const key = id + JSON.stringify(parts);
    if (key === this.shuttleKey) {
      this.lander.visible = there;
      return;
    }
    this.shuttleKey = key;
    this.shuttleId = id;
    this.lander.removeFromParent();
    this.lander.remove(this.flame);
    this.lander.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    const l = (this.lander = buildLander(id, parts)), k = SHIPS[id].shape.flame[1];
    l.getObjectByName('loadingPortRig')?.removeFromParent();
    setLegs(l, -1);
    this.flame.position.y = SHIPS[id].shape.flame[0] - 2 * k;
    this.flameK = k;
    this.flame.position.x = this.flame.position.z = 0;
    // The others burn beside it, as big.
    this.flame.clear();
    const bells = (SHIPS[id].shape as ShipShape).bells ?? [[0, 0]];
    this.flame.position.x = bells[0][0];
    this.flame.position.z = bells[0][1];
    for (const [x, z] of bells.slice(1)) {
      const m = new THREE.Mesh(this.flame.geometry, this.flame.material);
      // The flame hangs turned over: its own z is turned with it.
      m.position.set((x - bells[0][0]) / k, 0, -(z - bells[0][1]) / k);
      this.flame.add(m);
    }
    l.add(this.flame);
    l.visible = there;
    this.ship.root.add(l);
    this.moor();
  }
  private flameK = 1;

  /** Which of them she is. */
  get which(): HullId {
    return this.hull;
  }

  /** She is another: her jets, the shuttle's place on her nose, the station's berth and the seat follow. */
  setHull(hull: HullId): void {
    if (hull === this.hull) return;
    this.hull = hull;
    const old = this.ship, now = (this.ship = buildMothership(hull));
    now.root.scale.setScalar(M);
    now.jetRoot.scale.setScalar(M * HULLS[hull].size);
    now.root.add(this.lander);
    old.root.removeFromParent();
    old.jetRoot.removeFromParent();
    for (const o of [old.root, old.jetRoot]) o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      c.geometry.dispose();
      (c.material as THREE.Material).dispose();
    });
    this.scene.add(now.root, now.jetRoot);
    this.moor();
  }
  /** The shuttles aboard, for a hull that carries them where they are seen. */
  aboard = 0;

  /** The shuttle's places before her nose, and it in the one on her. */
  private moor(): void {
    const nose = noseOf(this.hull);
    HOME.z = nose - SHIPS[this.shuttleId].height - 0.1;
    WAIT.z = nose - 44;
    FROM.z = nose - 150;
    this.berthed();
  }

  private stars(): void {
    const rnd = mulberry32(7);
    for (const [n, size] of [[2600, 1.5], [260, 2.8]]) {
      const p = new Float32Array(n * 3), c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        let y = 2 * rnd() - 1;
        if (i % 3 === 0) y *= 0.14;
        const h = rnd() * Math.PI * 2, q = Math.sqrt(1 - y * y), w = 0.4 + rnd() * 0.6;
        p.set([Math.cos(h) * q * 90000, y * 90000, Math.sin(h) * q * 90000], i * 3);
        c.set([w, w * 0.95, w * (0.85 + rnd() * 0.3)], i * 3);
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('color', new THREE.BufferAttribute(c, 3));
      const o = new THREE.Points(g, new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
      o.frustumCulled = false;
      this.scene.add(o);
    }
  }

  private sunDisc(): void {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    if (x) {
      const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (const [at, k] of [[0, '#fff'], [0.08, '#fff6df'], [0.13, 'rgba(255,214,150,.4)'], [1, 'rgba(255,150,80,0)']] as const) g.addColorStop(at, k);
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
    }
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false }));
    o.position.copy(sun).multiplyScalar(80000);
    o.scale.setScalar(26000);
    this.scene.add(o);
  }

  /** The worlds of this journey. Their pictures are painted bit by bit after this, a little at a time. */
  setBodies(bodies: readonly Body[]): void {
    if (this.bodies.length === bodies.length && bodies.every((b, i) => b === this.bodies[i])) return;
    // The list itself changes as meetings come and go.
    this.bodies = [...bodies];
    
    this.bits.clear();
    for (const s of this.shown.splice(0)) {
      s.root.removeFromParent();
      if (s.body.id === STATION_ID) continue;
      s.root.traverse((o) => {
        const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material & { map?: THREE.Texture | null }>;
        m.geometry?.dispose();
        m.material?.map?.dispose();
        m.material?.dispose();
      });
    }
    for (const body of bodies) {
      const root = new THREE.Group();
      let ball: THREE.Object3D | null = null;
      if (body.id === STATION_ID) root.add(this.station.root);
      else if (!body.type) {
        const m = this.modelOf?.(body);
        // Drawn larger than life, as the station is, or it could not be found.
        m?.scale.setScalar(M * 2);
        if (m) root.add(m);
      }
      else {
        const R = body.R * K, small = body.type === 'asteroid', mat = new THREE.MeshLambertMaterial({ map: ballTexture(body) });
        ball = new THREE.Mesh(small ? rock(R, 3, 24) : new THREE.SphereGeometry(R, 96, 64), mat);
        root.add(ball);
        if (small) root.add(rockField(R));
        if (isRock(body.id)) {
          const bits = new THREE.Group();
          for (let i = 0; i < 16; i++) {
            const b = new THREE.Mesh(rock(R * (0.12 + (i % 5) * 0.07), i * 1.7, 5), mat), y = 1 - (2 * i + 1) / 16, a = i * 2.4, d = R * (0.55 + (i % 4) * 0.22);
            b.position.set(Math.cos(a) * Math.sqrt(1 - y * y) * d, y * d, Math.sin(a) * Math.sqrt(1 - y * y) * d);
            bits.add(b);
          }
          bits.visible = false;
          root.add(bits);
          this.bits.set(body, bits);
        }
        if (body.air) {
          const air = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: AIR_VS, fragmentShader: AIR_FS,
            uniforms: { uColour: { value: new THREE.Color(body.air) }, uSun: { value: sun } },
          });
          root.add(new THREE.Mesh(new THREE.SphereGeometry(R * AIR_OUT, 96, 64), air));
        }
        if (body.ring) {
          for (const [i, o, colour, opacity] of RINGS) {
            const ring = new THREE.Mesh(new THREE.RingGeometry(R * i, R * o, 160), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
            ring.rotation.x = Math.PI / 2 - RING_LEAN;
            root.add(ring);
          }
        }
      }
      this.scene.add(root);
      this.shown.push({ body, root, ball });
    }
    // Every shader now, so nothing stops when a world comes into view.
    this.renderer.setSize(8, 8, false);
    this.renderer.compile(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
  }

  show(on: boolean): void {
    this.canvas.style.display = on ? 'block' : 'none';
    if (!on) this.finish();
  }

  /** The shuttle comes home to her nose; resolves when it is there, or when `finish` is called. */
  dock(): Promise<void> {
    this.docking = 0;
    return new Promise((ok) => (this.done = ok));
  }
  get docks(): boolean {
    return this.docking !== null;
  }
  finish(): void {
    const done = this.done;
    this.docking = this.done = null;
    this.berthed();
    done?.();
  }

  private berthed(): void {
    this.lander.position.copy(HOME);
    this.lander.rotation.set(Math.PI / 2, 0, 0);
    this.flame.visible = false;
  }

  /** One picture. `seat`: from the pilot's; `low`: share of the picture its screens cover. */
  draw(dt: number, y: Voyage, cargoT: number, seat: boolean): void {
    this.time += dt;
    this.size();
    if (this.other) {
      const c = this.other.camera, k = this.width / this.height;
      if (c.aspect !== k) {
        c.aspect = k;
        c.updateProjectionMatrix();
      }
      return this.renderer.render(this.other.scene, c);
    }
    const cam = this.camera, ship = this.ship, t = y.time;
    for (const s of this.shown) {
      posAt(s.body, t, this.a).sub(y.p).multiplyScalar(K);
      s.root.position.copy(this.a);
      if (s.body.id === STATION_ID) {
        // Its arm points outwards, and its port is where a docked ship is.
        s.root.rotation.y = Math.PI / 2 - (s.body.a0 + s.body.w * t);
        s.root.position.sub(berthOf(this.hull, this.berth).multiplyScalar(M).applyQuaternion(s.root.quaternion));
        this.station.ring.rotation.y = this.time * 0.08;
      } else if (!s.body.type) s.root.children[0]?.children[0]?.rotateOnWorldAxis(AXIS, dt * ((s.root.children[0].userData.spin as number | undefined) ?? 0));
      else if (s.ball) {
        s.ball.rotation.y = ballTurn(s.body, t);
        const bits = this.bits.get(s.body);
        if (bits) {
          bits.visible = !!s.body.broken;
          s.ball.visible = !bits.visible;
          // The pieces drift apart, slower and slower.
          if (bits.visible) bits.scale.setScalar(Math.min(2.2, bits.scale.x + (dt * (2.2 - bits.scale.x)) / 40));
          bits.rotation.y += bits.visible ? dt * 0.03 : 0;
        }
      }
    }
    ship.root.quaternion.copy(y.q);
    ship.spin.rotation.z = this.time * 0.22;
    ship.flame.visible = y.burning;
    ship.flame.scale.z = 0.94 + 0.08 * Math.sin(this.time * 47);
    const boxes = Math.ceil(Math.min(1, cargoT / (y.frame.hold / 1000)) * ship.boxes.length - 1e-6);
    ship.boxes.forEach((b, i) => (b.visible = i < boxes));
    ship.bays.forEach((b, i) => (b.visible = i < this.aboard));
    const from = seat && y.mode === 'fly' && this.docking === null;
    ship.root.visible = !from;
    ship.jetRoot.position.copy(ship.root.position);
    ship.jetRoot.quaternion.copy(ship.root.quaternion);
    ship.jets.forEach((m, i) => {
      const n = NOZZLES[this.hull][i], power = jetPower(n, y.jets);
      // From the seat only those at her nose, moved to where they can be seen: as they are on the first of her.
      const nose = n.job === 'nose' || n.job === 'brake', at = from ? NOZZLES.standard[i].at : n.at;
      m.position.set(at[0], at[1], from && nose ? (n.job === 'brake' ? SEAT_RETRO : SEAT_RING) + 58 + HER[this.hull].seat : at[2]);
      m.visible = y.mode === 'fly' && power > 0.05 && (!from || nose);
      const size = from ? SEAT_JET : 1;
      m.scale.set(size, size * (0.35 + 0.65 * power) * (1 + 0.08 * Math.sin(this.time * 53 + i)), size);
    });
    if (this.docking !== null) this.shuttle(dt);
    else if (from) {
      cam.position.set(0, 0, HER[this.hull].seat * HULLS[this.hull].size * M).applyQuaternion(y.q);
      cam.quaternion.copy(y.q);
    } else if (y.mode === 'fly') {
      // Behind and over her, as much further out as she is larger.
      cam.position.set(0.3, 0.72, 3.6).multiplyScalar(noseOf(this.hull) / HER.standard.nose).applyQuaternion(y.q);
      cam.quaternion.copy(y.q);
    } else this.film(y);
    // Ahead is over the screens, inside and out.
    if (y.mode === 'fly' && this.docking === null) cam.setViewOffset(this.width, this.height, 0, this.height * 0.13, this.width, this.height);
    else cam.clearViewOffset();
    cam.updateMatrixWorld();
    this.renderer.render(this.scene, cam);
    if (this.docking === null) this.overlay?.(this.renderer);
    if (this.docking !== null && this.docking >= DOCK_S) this.finish();
  }

  /** From outside: beside her at the dock, over her with the world below in orbit. */
  private film(y: Voyage): void {
    const cam = this.camera, sway = Math.sin(this.time * 0.05) * 0.22;
    cam.up.set(0, 1, 0);
    if (y.at.R) {
      posAt(y.at, y.time, this.a);
      this.b.subVectors(y.p, this.a).normalize();
      this.c.set(0, 0, 1).applyQuaternion(y.q);
      cam.position.copy(this.b).multiplyScalar(2.3).addScaledVector(this.c, 1.2 + sway);
      cam.position.y += 0.75;
      cam.lookAt(0, 0.05, 0);
      return;
    }
    cam.position.set(-2.3 + sway, 1, 2.6).applyQuaternion(y.q);
    this.c.set(0.7, 0.35, 0).applyQuaternion(y.q);
    if (y.mode === 'arrive') {
      // While the station is far, from behind her towards it.
      const d = posAt(y.at, y.time, this.a).sub(y.p).multiplyScalar(K).length(), far = ease(Math.min(1, Math.max(0, d - 3) / 22));
      this.a.divideScalar(d || 1);
      this.b.copy(this.a).multiplyScalar(-3.4);
      this.b.y += 0.9;
      cam.position.lerp(this.b, far);
      this.c.lerp(this.a.multiplyScalar(4), far);
    }
    cam.lookAt(this.c);
  }

  private shuttle(dt: number): void {
    const l = this.lander, t = Math.min(1, (this.docking! += dt) / DOCK_S), cam = this.camera;
    // First a long climb to before her nose, then straight in.
    const a = ease(Math.min(1, t / 0.68)), b = ease(Math.max(0, (t - 0.62) / 0.38));
    l.position.lerpVectors(FROM, WAIT, a);
    l.position.z += b * (HOME.z - WAIT.z);
    l.rotation.set(Math.PI / 2 - (1 - a) * 0.8, (1 - a) * 0.6, (1 - a) * 0.4);
    this.flame.visible = t < 0.97;
    this.flame.scale.setScalar(this.flameK * (0.35 + 0.65 * (1 - a) + 0.12 * Math.sin(this.time * 47)));
    // Behind the shuttle, swinging out to its side as it nears.
    const near = 34 + 52 * ease(t), turn = 2.7 - 1.15 * ease(t), k = this.a;
    k.set(l.position.x + Math.sin(turn) * near, l.position.y - 5 + 16 * ease(t), l.position.z + Math.cos(turn) * near);
    this.b.copy(l.position).lerp(this.c.set(0, 0, noseOf(this.hull)), 0.12 + 0.5 * ease(t));
    this.ship.root.updateMatrixWorld();
    cam.position.copy(this.ship.root.localToWorld(k));
    cam.up.set(0, 1, 0).applyQuaternion(this.ship.root.quaternion);
    cam.lookAt(this.ship.root.localToWorld(this.b));
  }

  /** Where something in this direction from her is seen. */
  see(x: number, y: number, z: number, out: Seen): Seen {
    const cam = this.camera, l = Math.hypot(x, y, z) || 1, v = this.a.set((x / l) * 1000, (y / l) * 1000, (z / l) * 1000).add(cam.position);
    v.applyMatrix4(cam.matrixWorldInverse);
    // Exactly beside the eye there is no point on the picture: it counts as just behind.
    if (Math.abs(v.z) < 1e-3) v.z = 1e-3;
    out.back = v.z > 0;
    v.applyMatrix4(cam.projectionMatrix);
    out.x = (v.x * 0.5 + 0.5) * this.width;
    out.y = (0.5 - v.y * 0.5) * this.height;
    return out;
  }

  private size(): void {
    const el = this.canvas, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), dpr = this.lines ? Math.min(1, this.lines / h) : Math.min(2, window.devicePixelRatio || 1);
    if (el.width === Math.floor(w * dpr) && el.height === Math.floor(h * dpr)) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
