// The storyboard's live rooms. A drawing to choose from, made with what the game would use.
// Build: npx esbuild docs/storyboards/station-graphics/proto.ts --bundle --minify --format=iife --outfile=docs/storyboards/station-graphics/proto.js
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SCENES, VERT } from '../../../src/game/wallShaders';
import { loadKit, type Kit } from '../../../src/people/kit';
import type { Person3D } from '../../../src/people/person3d';
import { chooseMove } from '../../../src/people/moves';
import { Build, rng, type Mat } from './build';
import { bar, library, machine, planetMap, type Room, type RoomName } from './rooms';
import { surface } from './surfaces';

export type LookName = 'real' | 'clay' | 'neon';
export interface What { room: RoomName; look: LookName; level: number; one: boolean }
const ROOMS = { bar, library, machine };
const LOOKS = { real: { lamp: 1, amb: 1.15, expo: 1.25, bloom: 0.22, gloss: 1, sat: 1 }, clay: { lamp: 0.75, amb: 1.7, expo: 1.0, bloom: 0.1, gloss: 0.25, sat: 1.15 }, neon: { lamp: 0.22, amb: 0.8, expo: 1.15, bloom: 0.6, gloss: 1.6, sat: 1.1 } };
const U = { boxA: { value: new THREE.Vector3() }, boxB: { value: new THREE.Vector3() }, probe: { value: new THREE.Vector3() }, box: { value: 0 }, ref: { value: null as THREE.Texture | null }, res: { value: new THREE.Vector2() }, refOn: { value: 0 }, gloss: { value: 1 } };

export class Rooms3D {
  r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  private readonly scene = new THREE.Scene(); private readonly cam = new THREE.PerspectiveCamera(68, 16 / 9, 0.05, 900); private readonly mirror = new THREE.PerspectiveCamera();
  private readonly comp: EffectComposer; private readonly ao: GTAOPass; private readonly bloom: UnrealBloomPass; private readonly ref = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private root = new THREE.Group(); private floor: THREE.Mesh | null = null; private room!: Room; private env: THREE.WebGLRenderTarget | null = null; private kit: Kit | null = null; private people: { p: Person3D; sit: number }[] = []; private readonly folk = new THREE.Group();
  private readonly wallU = { uT: { value: noise() }, t: { value: 0 }, night: { value: 0 }, dusk: { value: 0 }, share: { value: 1 }, old: { value: 0 } };
  what: What = { room: 'bar', look: 'real', level: 3, one: false }; tour = true; night = false; yaw = 0; pitch = 0; readonly at = new THREE.Vector3(); private t = 0; private last = 0; private readonly keys = new Set<string>(); fps = 0; private readonly sky = new THREE.Group(); hold = false;
  constructor(readonly el: HTMLElement) {
    const r = this.r; el.append(r.domElement); r.domElement.tabIndex = 0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NeutralToneMapping; r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.comp.addPass(new RenderPass(this.scene, this.cam)); this.ao = new GTAOPass(this.scene, this.cam, 4, 4); this.ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); this.ao.blendIntensity = 0.95; this.comp.addPass(this.ao); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.75, 1.1); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.scene.add(this.root, this.folk, this.sky, this.hemi, ...this.glow, ...this.points, ...this.spots, ...this.spots.map((k) => k.target)); this.stars();
    const c = r.domElement; let drag = false; c.onpointerdown = (e) => { drag = true; this.tour = false; c.focus(); c.setPointerCapture(e.pointerId); }; c.onpointerup = () => (drag = false); c.onpointermove = (e) => { if (!drag) return; this.yaw += e.movementX * 0.004; this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch + e.movementY * 0.004)); };
    c.onkeydown = (e) => { if (/^(Key[WASD]|Arrow\w+)$/.test(e.code)) { this.keys.add(e.code); this.tour = false; e.preventDefault(); } }; c.onkeyup = (e) => this.keys.delete(e.code); c.onblur = () => this.keys.clear();
    new ResizeObserver(() => this.size()).observe(el); this.size(); this.show({});
    loadKit('/people/').then((k) => { this.kit = k; this.seat(); }).catch(() => {});
    requestAnimationFrame((n) => this.frame(n));
  }
  private size(): void { const w = this.el.clientWidth || 1280, h = this.el.clientHeight || 720, p = this.r.getPixelRatio(); this.r.setSize(w, h, false); this.comp.setPixelRatio(p); this.comp.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.ref.setSize(Math.round(w * p * 0.6), Math.round(h * p * 0.6)); U.res.value.set(w * p, h * p); }
  private readonly hemi = new THREE.HemisphereLight(0xfff0e0, 0x6a5040, 0.5);
  private readonly glow = [0, 1].map(() => new THREE.PointLight(0xffffff, 0, 9, 1.8));
  private readonly points = Array.from({ length: 17 }, () => new THREE.PointLight(0xffffff, 0, 13, 1.8));
  private readonly spots = Array.from({ length: 7 }, (_, i) => { const s = new THREE.SpotLight(0xffffff, 0, 14, 1, 0.7, 1.8); if (i < 3) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 5; s.shadow.camera.near = 0.1; } return s; });
  private readonly mats = new Map<string, THREE.Material>();
  private keep(key: string, make: () => THREE.Material): THREE.Material { let m = this.mats.get(key); if (!m) this.mats.set(key, (m = make())); return m; }
  private readonly black = (() => { const p = new THREE.PMREMGenerator(this.r), t = p.fromScene(new THREE.Scene()); p.dispose(); return t; })();
  private stars(): void {
    const n = 3000, q = rng(5), p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const z = q() * 2 - 1, a = q() * 6.283, s = Math.sqrt(1 - z * z), k = 0.3 + q() ** 4 * 3; p.set([s * Math.cos(a) * 600, z * 600, s * Math.sin(a) * 600], i * 3); c.set([k, k, k * 1.1], i * 3); }
    this.sky.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('color', new THREE.BufferAttribute(c, 3)), new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false })));
    const v = 'varying vec3 n; varying vec2 u; void main(){ n=normalize(mat3(modelMatrix)*normal); u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', S = 'vec3 s=normalize(vec3(-.75,.35,-.5));';
    const planet = new THREE.Mesh(new THREE.SphereGeometry(100, 96, 64), new THREE.ShaderMaterial({ uniforms: { m: { value: planetMap(0xc87840, 0x7a3424, 0xf0c890) } }, vertexShader: v, fragmentShader: `uniform sampler2D m; varying vec3 n; varying vec2 u; void main(){ ${S} float d=max(0.,dot(n,s)); gl_FragColor=vec4(texture2D(m,u).rgb*(d*1.6+.01),1.); }` })); planet.position.set(-55, 40, 380); this.sky.add(planet);
    const air = new THREE.Mesh(new THREE.SphereGeometry(103.5, 96, 64), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: v, fragmentShader: `varying vec3 n; varying vec2 u; void main(){ ${S} float d=max(0.,dot(n,s)+.25); gl_FragColor=vec4(vec3(1.,.6,.35)*d*pow(max(0.,1.-abs(n.z)*.9),2.)*.8,1.); }` })); air.position.copy(planet.position); this.sky.add(air);
  }
  private mat(s: Mat): THREE.Material { return this.keep(`${s} ${this.what.look === 'clay'}`, () => this.paint(s)); }
  private paint(s: Mat): THREE.Material {
    const clay = this.what.look === 'clay';
    if (s === 'glow') return new THREE.MeshBasicMaterial({ vertexColors: true });
    if (s === 'glass') return this.box(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.26, roughness: 0.04, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }));
    const t = surface(s); if (clay) return this.box(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: s === 'steel' ? 0.45 : 0.78, metalness: s === 'steel' ? 0.35 : 0, side: s === 'leaf' ? THREE.DoubleSide : THREE.FrontSide }));
    return this.box(new THREE.MeshStandardMaterial({ vertexColors: true, map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: t.metal, side: s === 'leaf' ? THREE.DoubleSide : THREE.FrontSide }));
  }
  /** What a thing mirrors is the room from where the thing is, not from its middle. */
  private box<T extends THREE.MeshStandardMaterial>(m: T, floor = false): T {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz;');
      let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec3 boxA,boxB,probe; uniform float box,refOn,gloss; uniform sampler2D ref; uniform vec2 res;').replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', 'if(box>.5){ vec3 a=(boxB-vAt)/reflectVec,b=(boxA-vAt)/reflectVec,c=max(a,b); reflectVec=vAt+reflectVec*max(.01,min(min(c.x,c.y),c.z))-probe; }\nvec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );'));
      if (floor) f = f.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nif(refOn>.5){ vec2 q=gl_FragCoord.xy/res; q.x=1.-q.x; vec3 wn=inverseTransformDirection(normal,viewMatrix); q+=wn.xz*vec2(-.12,.12); float e=material.roughness*6.5; vec3 c=textureLod(ref,q,e).rgb*.4; for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2)-.5,float(i/2)-.5)*exp2(e)/(res*.6)*1.4; c+=textureLod(ref,q+o,e).rgb*.15; } radiance=mix(radiance,c*gloss,.92); }');
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `box${floor}`; return m;
  }
  show(w: Partial<What>): void {
    const old = this.what.room, T0 = performance.now(), mark: number[] = []; Object.assign(this.what, w); const { room, look, level, one } = this.what, L = LOOKS[look], neon = look === 'neon';
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); } }); this.root.removeFromParent(); this.root = new THREE.Group(); this.scene.add(this.root);
    const b = new Build(level >= 2, look === 'clay', one), R = (this.room = ROOMS[room](b, level));
    for (const [s, g] of b.done()) { const m = new THREE.Mesh(g, this.mat(s)); m.castShadow = s !== 'glow' && s !== 'glass'; m.receiveShadow = s !== 'glow'; if (s === 'glass') m.renderOrder = 2; this.root.add(m); }
    mark.push(performance.now() - T0);
    const fs = one ? 'stone' : room === 'machine' ? 'deck' : 'plank', fb = new Build(false, look === 'clay', false); fb.geo(fs, new THREE.PlaneGeometry(R.w, R.d).rotateX(-Math.PI / 2).translate(0, 0, R.d / 2), one ? 0xc9ced4 : room === 'machine' ? 0x8f98a3 : room === 'bar' ? 0x96705a : 0x86604a);
    const t = surface(fs), fm = this.keep(`floor ${fs} ${look}`, () => this.box(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: look === 'clay' ? 0.6 : neon ? 0.62 : 0.85, metalness: look === 'clay' ? 0 : t.metal * 0.6, ...(look === 'clay' ? {} : { map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap }) }), true)); this.floor = new THREE.Mesh([...fb.done().values()][0], fm); this.floor.receiveShadow = true; this.root.add(this.floor); for (const e of R.extra) this.root.add(e);
    // The same lamps for every room, put elsewhere: another number of them, and every shader would be made again.
    const shade = [...this.spots.slice(0, 3)], plain = [...this.spots.slice(3)], points = [...this.points], white = new THREE.Color(0xffffff); for (const q of [...this.spots, ...this.points]) q.intensity = 0;
    for (const l of [...(neon ? ([[-R.w / 2 + 0.5, R.d * 0.3, 0xff2a8a], [R.w / 2 - 0.5, R.d * 0.35, 0x2ad0ff], [-R.w * 0.2, R.d - 1.2, 0x8a3aff], [R.w * 0.25, R.d - 0.8, 0xff2a8a], [0, 0.6, 0x2ad0ff]] as const).map(([x, z, c]) => ({ x, y: R.h - 0.7, z, c, p: 46 / L.lamp, spot: undefined })) : []), ...R.lights]) {
      const q = l.spot ? (l.spot.shadow && shade.shift()) || plain.shift() : points.shift(); if (!q) continue;
      q.color.setHex(one ? 0xf4f8ff : l.c); if (look === 'clay') q.color.lerp(white, 0.55); q.position.set(l.x, l.y, l.z); q.intensity = l.p * L.lamp * (l.spot ? 1.5 : 1); if (l.spot && q instanceof THREE.SpotLight) { q.target.position.set(...l.spot.to); q.angle = l.spot.angle; }
    }
    if (neon) for (const [y, c] of [[R.h - 0.5, 0xff2a8a], [1.16, 0x2ad0ff]] as const) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(5) }); for (const q of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, R.d - 0.4), m); s.position.set(q * (R.w / 2 - 0.09), y, R.d / 2); this.root.add(s); } const s = new THREE.Mesh(new THREE.BoxGeometry(R.w - 0.3, 0.03, 0.03), m); s.position.set(0, y, 0.06); this.root.add(s); const k = s.clone(); k.position.set(0, R.h - 0.5, R.d - 0.35); if (y > 2) this.root.add(k); }
    this.hemi.intensity = neon ? 0.15 : 0.5 * L.amb;
    this.living(R, room); if (room === 'bar') this.pictures(R); this.motes(R);
    this.scene.fog = new THREE.FogExp2(neon ? 0x180a24 : room === 'machine' ? 0x26303a : 0x2a1c14, R.fog * (neon ? 2.2 : 1)); this.bloom.strength = L.bloom; this.bloom.threshold = look === 'neon' ? 0.9 : 1.3; this.r.toneMappingExposure = L.expo * (one ? 0.5 : 1); this.wallU.night.value = neon ? 1 : 0; U.gloss.value = L.gloss;
    if (old !== room || !this.at.lengthSq()) this.place(); this.r.shadowMap.needsUpdate = true; mark.push(performance.now() - T0); this.light(R, L.amb); mark.push(performance.now() - T0); this.seat(); (window as unknown as { mark: number[] }).mark = mark.map(Math.round);
  }
  place(v = this.room.view): void { this.at.set(v[0], v[1], v[2]); this.yaw = v[3]; this.pitch = v[4]; }
  /** The room lights itself: it is photographed from its middle, and that picture is the light from all sides. Twice, for light that bounced. */
  private light(R: Room, amb: number): void {
    U.boxA.value.set(-R.w / 2, 0, 0); U.boxB.value.set(R.w / 2, R.h, R.d); U.probe.value.set(0, Math.min(2.2, R.h * 0.5), R.d * 0.48); U.refOn.value = 0; U.box.value = 0; this.scene.environment = this.black.texture; const pm = new THREE.PMREMGenerator(this.r), rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.05, 900, rt), tm = this.r.toneMapping; cc.position.copy(U.probe.value); this.r.toneMapping = THREE.NoToneMapping; this.folk.visible = false;
    for (let i = 0; i < 3; i++) { cc.update(this.r, this.scene); const e = pm.fromCubemap(rt.texture); const o = this.env; this.env = e; this.scene.environment = e.texture; this.scene.environmentIntensity = i < 2 ? 1 : 1.25 * amb; o?.dispose(); U.box.value = 1; }
    this.r.toneMapping = tm; this.folk.visible = true; pm.dispose(); rt.dispose(); U.refOn.value = 1;
  }
  /** The living wall of the station, as it is now. */
  private living(R: Room, room: RoomName): void {
    const W = R.wall ?? (room === 'machine' ? { x: R.w / 2 - 0.36, z0: 1.4, z1: R.d - 1, y0: 2.3, y1: 4.9 } : null); for (const l of this.glow) l.intensity = 0; if (!W) return;
    const g = new THREE.PlaneGeometry(W.z1 - W.z0, W.y1 - W.y0).rotateY(-Math.PI / 2).translate(W.x - 0.03, (W.y0 + W.y1) / 2, (W.z0 + W.z1) / 2), p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) a.set([0, 2, p.getZ(i), p.getY(i)], i * 4); g.setAttribute('aAt', new THREE.BufferAttribute(a, 4));
    const id = room === 'machine' ? 'reef' : 'forest', src = SCENES[id][0], cut = src.lastIndexOf('}'); this.root.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.wallU, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `${src.slice(0, cut)} gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2))*.95; }` })));
    const f = new Build(true, false, false); for (const y of [W.y0, W.y1]) f.box('steel', 0.08, 0.06, W.z1 - W.z0 + 0.12, W.x - 0.02, y - 0.03, (W.z0 + W.z1) / 2, 0xe0ac4e); for (const z of [W.z0, W.z1]) f.box('steel', 0.08, W.y1 - W.y0, 0.06, W.x - 0.02, W.y0, z, 0xe0ac4e); for (const [s, k] of f.done()) this.root.add(new THREE.Mesh(k, this.mat(s)));
    this.glow.forEach((l, i) => { l.color.setHex(id === 'reef' ? 0x59d8f0 : 0xc8e080); l.intensity = 5; l.position.set(W.x - 1.1, (W.y0 + W.y1) / 2, W.z0 + (i + 0.5) * (W.z1 - W.z0) / 2); });
  }
  /** The pub's three pictures, one of each world. */
  private pictures(R: Room): void {
    (['sky', 'forest', 'reef'] as const).forEach((id, i) => { const z = 7 - i * 2.4, g = new THREE.PlaneGeometry(1.9, 1.3).rotateY(-Math.PI / 2).translate(R.w / 2 - 0.085, 2.01, z), p = g.attributes.position, a = new Float32Array(p.count * 4); for (let k = 0; k < p.count; k++) a.set([0, 2, p.getZ(k), p.getY(k)], k * 4); g.setAttribute('aAt', new THREE.BufferAttribute(a, 4)); const src = SCENES[id][0]; this.root.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.wallU, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `${src.slice(0, src.lastIndexOf('}'))} gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2))*.95; }` }))); });
  }
  private motes(R: Room): void {
    if (this.what.level < 3) return; const q = rng(3), p = new Float32Array(R.motes * 3); for (let i = 0; i < R.motes; i++) p.set([(q() - 0.5) * R.w, q() * R.h, q() * R.d], i * 3);
    const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.wallU.t }, vertexShader: 'uniform float t; varying float a; void main(){ vec3 p=position+.35*vec3(sin(t*.13+position.y*7.),sin(t*.1+position.x*5.),cos(t*.12+position.z*6.)); vec4 v=modelViewMatrix*vec4(p,1.); a=.5+.5*sin(t*.5+position.x*9.); gl_Position=projectionMatrix*v; gl_PointSize=min(7.,9./-v.z); }', fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.8,.55)*smoothstep(.5,0.,d)*a*.22,1.); }' })); this.root.add(m);
  }
  private seat(): void {
    if (!this.kit) return; for (const k of this.people.splice(0)) { k.p.root.removeFromParent(); k.p.dispose(); }
    this.room.people.forEach(([x, z, ry, sit], i) => { const p = this.kit!.person({ body: i % 2 ? 'woman' : 'man', cloth: [0x35597a, 0x94464a, 0x4a6a4a][i % 3], trim: 0x2d333c, skin: [0xd9a27e, 0x8d5a3c, 0xf0c8a4][i % 3], hair: [0x2b1d14, 0x6b3a1e, 0xc79a4a][i % 3], style: (['short', 'bun', 'curly'] as const)[i % 3], tall: 1 }, 41 + i * 7); const h = sit && this.what.room === 'bar' && i === 0 ? 0.78 : 0.5; p.root.position.set(x, sit ? h - p.seat : 0, z); p.root.rotation.y = ry; if (sit) p.root.translateZ(-p.back); this.folk.add(p.root); this.people.push({ p, sit }); p.root.traverse((o) => { o.castShadow = true; if (o instanceof THREE.Mesh) o.material = lit(o.material); }); });
    this.pose(0); this.r.shadowMap.needsUpdate = true;
  }
  private pose(dt: number): void { this.people.forEach(({ p, sit }) => p.pose(chooseMove({ speed: 0, sat: sit, talks: false, there: true, spot: null }, 1.4, p.seed), 0, dt)); }
  private frame(n: number): void {
    requestAnimationFrame((k) => this.frame(k)); const dt = Math.min(0.05, (n - this.last) / 1000); this.last = n; if (this.hold) return; this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05; this.t += dt; const R = this.room, k = this.keys; this.draw(dt);
    if (this.tour) { const [cx, cz, rx, rz, a0] = R.tour, a = a0 + Math.sin(this.t * 0.13) * 1.1; this.at.set(cx + Math.sin(a) * rx, 1.62, cz + Math.cos(a) * rz * 0.6); this.yaw = Math.PI + Math.sin(this.t * 0.17) * 0.75; this.pitch = 0.02 + Math.sin(this.t * 0.11) * 0.06; }
    else { const f = +(k.has('KeyW') || k.has('ArrowUp')) - +(k.has('KeyS') || k.has('ArrowDown')), s = +(k.has('KeyD') || k.has('ArrowRight')) - +(k.has('KeyA') || k.has('ArrowLeft')), v = 3 * dt; this.at.x += (-Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) * v; this.at.z += (-Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) * v; this.at.x = Math.max(-R.w / 2 + 0.4, Math.min(R.w / 2 - 0.4, this.at.x)); this.at.z = Math.max(0.4, Math.min(R.d - 0.4, this.at.z)); }
  }
  draw(dt: number): void {
    const c = this.cam; c.position.copy(this.at); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); c.updateMatrixWorld(); this.wallU.t.value = this.t; for (const m of this.room.move) m(this.t, 0); this.pose(dt); this.sky.position.copy(this.at);
    // The floor's picture: the room from as far below it.
    const m = this.mirror, S = new THREE.Matrix4().makeScale(1, -1, 1); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.matrixWorld.copy(S).multiply(c.matrixWorld); m.matrixWorldInverse.copy(c.matrixWorldInverse).multiply(S); m.projectionMatrix.copy(new THREE.Matrix4().makeScale(-1, 1, 1)).multiply(c.projectionMatrix); m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.floor!.visible = false; U.refOn.value = 0; this.r.setRenderTarget(this.ref); this.r.clear(); this.r.render(this.scene, m); this.r.setRenderTarget(null); this.floor!.visible = true; U.ref.value = this.ref.texture; U.refOn.value = 1; this.r.toneMapping = tm;
    this.comp.render(dt);
  }
}
/** The people's paint, but lit by the room as all else is. */
const LIT = new Map<THREE.Material, THREE.Material>();
function lit(m: THREE.Material | THREE.Material[]): THREE.Material | THREE.Material[] {
  if (Array.isArray(m)) return m.map((k) => lit(k) as THREE.Material); if (!(m instanceof THREE.MeshLambertMaterial)) return m;
  let k = LIT.get(m); if (!k) LIT.set(m, (k = new THREE.MeshStandardMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors, flatShading: m.flatShading, side: m.side, roughness: 0.78 }))); return k;
}
function noise(): THREE.DataTexture { const r = rng(4), t = new THREE.DataTexture(new Uint8Array(256 * 256 * 4).map(() => Math.floor(r() * 256)), 256, 256); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
(window as unknown as { Rooms3D: unknown }).Rooms3D = Rooms3D;
