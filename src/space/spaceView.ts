import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { PLANET_TYPES } from '../data/planetTypes';
import { NO_PARTS, SHIPS, type Parts, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import { buildLander, setLegs } from '../game/landerModel';
import { ballRows, berthOf, buildMothership, buildStation, NOSE, noseOf, rock, rockField, sizeHer, STATION_SCALE } from './models';
import { jetPower, NOZZLES } from './jets';
import { posAt, SUN, type Body } from './system';
import type { Voyage } from './voyage';

/** Scene units in a km, and in a metre of the ship. The station's model is drawn `BIG` times its measures. */
const K = 10, M = 0.01, BIG = STATION_SCALE;
/** s the shuttle's docking takes when nobody skips it. */
export const DOCK_S = 8;
/** Where the pilot sits: in the bridge, before everything of her. */
const SEAT = -58 * M;
/**
 * m along her: from the seat her nose jets are drawn out here, ahead of the windows, the brake's furthest; this far out
 * they clear the deck below. They are drawn this much smaller there, or they would fill the window.
 */
const SEAT_RING = -100, SEAT_RETRO = -104, SEAT_JET = 1 / 3;
const BALL_W = 1024, BALL_H = 512;
const ease = (t: number) => t * t * (3 - 2 * t);
/** The shuttle's feet when its top is at her nose: as far out as it is tall (`setShuttle`). */
const HOME = new THREE.Vector3(0, 0, NOSE - 4.3), WAIT = new THREE.Vector3(0, 0, NOSE - 44), FROM = new THREE.Vector3(-46, -120, NOSE - 150);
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
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.02, 200000);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly ship = buildMothership();
  private readonly station = buildStation();
  private lander = buildLander();
  private shuttleKey = '';
  private shuttleId: ShipId = 'basic';
  /** Her hull's size (leasing design). */
  private hullSize = 1;
  private readonly flame: THREE.Mesh;
  private bodies: readonly Body[] = [];
  private readonly shown: { body: Body; root: THREE.Group; ball: THREE.Object3D | null }[] = [];
  private token = 0;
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

  /** The shuttle on her nose is this one; the same one again does nothing. */
  setShuttle(id: ShipId, parts: Readonly<Parts>): void {
    const key = id + JSON.stringify(parts);
    if (key === this.shuttleKey) return;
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
    l.add(this.flame);
    this.ship.root.add(l);
    this.moor();
  }
  private flameK = 1;

  /** She is drawn at a hull's size: her jets, the shuttle's place on her nose, the station's berth and the seat follow. */
  setHull(size: number): void {
    if (size === this.hullSize) return;
    this.hullSize = size;
    sizeHer(this.ship, size);
    // The nozzles and where they are drawn from the seat are measured along her, so they grow with this.
    this.ship.jetRoot.scale.setScalar(M * size);
    this.moor();
  }

  /** The shuttle's places before her nose, and it in the one on her. */
  private moor(): void {
    const nose = noseOf(this.hullSize);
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
    if (this.bodies.length === bodies.length && bodies.every((b, i) => b.id === this.bodies[i].id)) return;
    this.bodies = bodies;
    const token = ++this.token;
    for (const s of this.shown.splice(0)) {
      s.root.removeFromParent();
      if (!s.body.R) continue;
      s.root.traverse((o) => {
        const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material & { map?: THREE.Texture | null }>;
        m.geometry?.dispose();
        m.material?.map?.dispose();
        m.material?.dispose();
      });
    }
    const paint: (() => boolean)[] = [];
    for (const body of bodies) {
      const root = new THREE.Group();
      let ball: THREE.Object3D | null = null;
      if (!body.type) root.add(this.station.root);
      else {
        const R = body.R * K, small = body.type === 'asteroid', mat = new THREE.MeshLambertMaterial({ map: this.canvasOf(body, paint) });
        ball = new THREE.Mesh(small ? rock(R, 3, 24) : new THREE.SphereGeometry(R, 96, 64), mat);
        root.add(ball);
        if (small) root.add(rockField(R));
        if (body.air) {
          const air = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: AIR_VS, fragmentShader: AIR_FS,
            uniforms: { uColour: { value: new THREE.Color(body.air) }, uSun: { value: sun } },
          });
          root.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.045, 96, 64), air));
        }
        if (body.ring) {
          for (const [i, o, colour, opacity] of [[1.35, 1.75, 0xe0b890, 0.5], [1.82, 2.1, 0xb88f70, 0.33]]) {
            const ring = new THREE.Mesh(new THREE.RingGeometry(R * i, R * o, 160), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
            ring.rotation.x = Math.PI / 2 - 0.3;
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
    const go = () => {
      if (token !== this.token || !paint.length) return;
      const until = performance.now() + 6;
      while (paint.length && performance.now() < until) if (paint[0]()) paint.shift();
      setTimeout(go, 4);
    };
    setTimeout(go, 50);
  }

  /** A world's picture: one colour until its rows are painted. */
  private canvasOf(b: Body, paint: (() => boolean)[]): THREE.CanvasTexture {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = BALL_W;
    c.height = BALL_H;
    if (x) {
      x.fillStyle = `#${PLANET_TYPES[b.type!].surface[2].toString(16).padStart(6, '0')}`;
      x.fillRect(0, 0, BALL_W, BALL_H);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (x) {
      const px = new Uint8ClampedArray(BALL_W * BALL_H * 4), seed = Number(b.id.split('-')[1]) || 0;
      let j = 0;
      paint.push(() => {
        ballRows(b.type!, BALL_W, BALL_H, seed, px, j, j + 2);
        j += 2;
        if (j < BALL_H) return false;
        x.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, BALL_W, BALL_H), 0, 0);
        t.needsUpdate = true;
        return true;
      });
    }
    return t;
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
    const cam = this.camera, ship = this.ship, t = y.time;
    for (const s of this.shown) {
      posAt(s.body, t, this.a).sub(y.p).multiplyScalar(K);
      s.root.position.copy(this.a);
      if (!s.body.type) {
        // Its arm points outwards, and its port is where a docked ship is.
        s.root.rotation.y = Math.PI / 2 - (s.body.a0 + s.body.w * t);
        s.root.position.sub(berthOf(this.hullSize, this.berth).multiplyScalar(M).applyQuaternion(s.root.quaternion));
        this.station.ring.rotation.y = this.time * 0.08;
      } else if (s.ball) s.ball.rotation.y = -t * 0.0012 * (1 + 8 / s.body.R);
    }
    ship.root.quaternion.copy(y.q);
    ship.spin.rotation.z = this.time * 0.22;
    ship.flame.visible = y.burning;
    ship.flame.scale.setScalar(0.94 + 0.08 * Math.sin(this.time * 47));
    const boxes = Math.ceil(Math.min(1, cargoT / (y.frame.hold / 1000)) * ship.boxes.length - 1e-6);
    ship.boxes.forEach((b, i) => (b.visible = i < boxes));
    const from = seat && y.mode === 'fly' && this.docking === null;
    ship.root.visible = !from;
    ship.jetRoot.position.copy(ship.root.position);
    ship.jetRoot.quaternion.copy(ship.root.quaternion);
    ship.jets.forEach((m, i) => {
      const n = NOZZLES[i], power = jetPower(n, y.jets);
      // From the seat only those at her nose, moved to where they can be seen.
      const nose = n.at[2] < -50;
      m.position.z = from && nose ? (n.at[2] < -58 ? SEAT_RETRO : SEAT_RING) : n.at[2];
      m.visible = y.mode === 'fly' && power > 0.05 && (!from || nose);
      const size = from ? SEAT_JET : 1;
      m.scale.set(size, size * (0.35 + 0.65 * power) * (1 + 0.08 * Math.sin(this.time * 53 + i)), size);
    });
    if (this.docking !== null) this.shuttle(dt);
    else if (from) {
      cam.position.set(0, 0, SEAT * this.hullSize).applyQuaternion(y.q);
      cam.quaternion.copy(y.q);
    } else if (y.mode === 'fly') {
      // Behind and over her, as much further out as she is larger.
      cam.position.set(0.3, 0.72, 3.6).multiplyScalar(this.hullSize).applyQuaternion(y.q);
      cam.quaternion.copy(y.q);
    } else this.film(y);
    // Ahead is over the screens, inside and out.
    if (y.mode === 'fly' && this.docking === null) cam.setViewOffset(this.width, this.height, 0, this.height * 0.13, this.width, this.height);
    else cam.clearViewOffset();
    cam.updateMatrixWorld();
    this.renderer.render(this.scene, cam);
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
    this.b.copy(l.position).lerp(this.c.set(0, 0, noseOf(this.hullSize)), 0.12 + 0.5 * ease(t));
    this.ship.root.updateMatrixWorld();
    cam.position.copy(this.ship.root.localToWorld(k));
    cam.up.set(0, 1, 0).applyQuaternion(this.ship.root.quaternion);
    cam.lookAt(this.ship.root.localToWorld(this.b));
  }

  /** Where something in this direction from her is seen. */
  see(x: number, y: number, z: number, out: Seen): Seen {
    const cam = this.camera, l = Math.hypot(x, y, z) || 1, v = this.a.set((x / l) * 1000, (y / l) * 1000, (z / l) * 1000).add(cam.position);
    out.back = this.b.copy(v).applyMatrix4(cam.matrixWorldInverse).z > 0;
    v.project(cam);
    out.x = (v.x * 0.5 + 0.5) * this.width;
    out.y = (0.5 - v.y * 0.5) * this.height;
    return out;
  }

  private size(): void {
    const el = this.canvas, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (el.width === Math.floor(w * dpr) && el.height === Math.floor(h * dpr)) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
