import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_COLORS, resourceOf, typeOf } from './model';

const HALF = 150; // metres around the chosen point

/** A fly-around 3D view of a 300 × 300 m window of the planet, with buried ore visible through the ground. */
export class View3D {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 1, 0.5, 3000);
  private controls: OrbitControls | null = null;
  private oreMaterials: THREE.Material[] = [];
  private running = false;
  private resizeObs: ResizeObserver;

  constructor(private host: HTMLElement) {
    this.resizeObs = new ResizeObserver(() => this.resize());
  }

  open(p: PlanetData, cx: number, cz: number, xray: boolean): void {
    this.close();
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.host.appendChild(this.renderer.domElement);
    this.resizeObs.observe(this.host);

    const type = typeOf(p);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(type.sky);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x404050, 1.1));
    const sun = new THREE.DirectionalLight(type.sun, 1.6);
    sun.position.set(-1, 1.6, -1);
    this.scene.add(sun);

    const f = p.heights, s = f.spacing;
    const x0 = Math.max(0, cx - HALF), x1 = Math.min(f.size, cx + HALF);
    const z0 = Math.max(0, cz - HALF), z1 = Math.min(f.size, cz + HALF);
    const i0 = Math.floor(x0 / s), i1 = Math.ceil(x1 / s), k0 = Math.floor(z0 / s), k1 = Math.ceil(z1 / s);
    const { min, max } = f.minMax();
    const pal = type.surface.map((c) => new THREE.Color(c));
    const colourAt = (h: number, out: THREE.Color) => {
      const t = Math.max(0, Math.min(0.999, (h - min) / Math.max(1e-6, max - min))) * (pal.length - 1);
      const a = Math.floor(t);
      return out.copy(pal[a]).lerp(pal[a + 1], t - a);
    };
    const pos: number[] = [], col: number[] = [];
    const c = new THREE.Color();
    const v = (i: number, k: number) => [i * s - cx, f.get(i, k), k * s - cz] as const;
    for (let k = k0; k < k1; k++)
      for (let i = i0; i < i1; i++) {
        const a = v(i, k), b = v(i + 1, k), d = v(i, k + 1), e = v(i + 1, k + 1);
        for (const tri of [[a, d, b], [b, d, e]]) {
          colourAt((tri[0][1] + tri[1][1] + tri[2][1]) / 3, c);
          for (const p3 of tri) {
            pos.push(...p3);
            col.push(c.r, c.g, c.b);
          }
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));

    const crystal = new THREE.OctahedronGeometry(1, 0);
    for (const o of p.ore) {
      if (o.x < x0 || o.x > x1 || o.z < z0 || o.z > z1) continue;
      const colour = resourceOf(p, o).color;
      const mat = new THREE.MeshBasicMaterial({ color: colour, depthTest: !xray, transparent: true, opacity: 0.9 });
      this.oreMaterials.push(mat);
      const m = new THREE.Mesh(crystal, mat);
      m.position.set(o.x - cx, o.y, o.z - cz);
      m.scale.setScalar(0.9 + o.tier * 0.3);
      m.renderOrder = 2;
      this.scene.add(m);
    }
    for (const a of p.meta.landingAreas) {
      if (a.x < x0 || a.x > x1 || a.z < z0 || a.z > z1) continue;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(a.radius - 0.4, a.radius, 32),
        new THREE.MeshBasicMaterial({ color: DIFFICULTY_COLORS[a.difficulty], side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(a.x - cx, a.y + 0.08, a.z - cz);
      this.scene.add(ring);
    }

    const ground = f.height(cx, cz);
    this.camera.position.set(-90, ground + 80, 110);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, ground, 0);
    this.controls.enableDamping = true;
    this.controls.update();
    this.resize();
    this.running = true;
    const loop = () => {
      if (!this.running || !this.renderer) return;
      this.controls?.update();
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    loop();
  }

  setXray(on: boolean): void {
    for (const m of this.oreMaterials) {
      m.depthTest = !on;
      m.needsUpdate = true;
    }
  }

  close(): void {
    this.running = false;
    this.resizeObs.disconnect();
    this.controls?.dispose();
    this.controls = null;
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    this.oreMaterials = [];
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
