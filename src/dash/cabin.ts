import * as THREE from 'three';
import type { ItemId } from '../data/items';
import type { ShipId } from '../data/ships';
import { FIGURES_AT, SCREEN_IDS, PLACES, thingAt, type ScreenId } from '../game/cockpitLayout';
import { buildItem, disposeGeometry, type ModelMaterials } from '../game/itemModels';
import type { ScreenLine } from '../game/screens';
import { std } from '../ships/kit';
import { Deck, LAYFLAT } from './deck';
import { AT_NV, canvasOf, clamp, holo, lightMat, NOISE, TAU, V, writing } from './light';

/** How each cabin is shaped behind the window: its sides (many: round), how high, m, and its paint. */
const ROOMS: Readonly<Record<ShipId, { sides: number; top: number; seat: number; floor: number }>> = {
  basic: { sides: 48, top: 1.05, seat: 0x3a4658, floor: 0x3b4049 },
  scout: { sides: 48, top: 0.95, seat: 0x2a1214, floor: 0x24161a },
  needle: { sides: 48, top: 1.0, seat: 0xdfe4ec, floor: 0x5b6070 },
  crew: { sides: 48, top: 1.15, seat: 0x6f8482, floor: 0x46524f },
  bulldog: { sides: 9, top: 1.0, seat: 0x2c2620, floor: 0x26282a },
  hauler: { sides: 12, top: 1.1, seat: 0x3a2c14, floor: 0x2c261c },
};

/** What the things show. */
export interface CabinSeen {
  t: number;
  /** Shares of the hold, the heaviest first, in their own colours. */
  hold: { colour: number; share: number }[];
  /** The colours of what lies in the base's stores, the most first. */
  stores: number[];
  /** Shares: the ship's air, the suit's, the base's water (null: no base). */
  air: number;
  airLow: boolean;
  suit: number;
  water: number | null;
  /** Share of the reserve, and kW coming in and going out. */
  power: number;
  into: number;
  used: number;
  tools: (ItemId | null)[];
  world: { colour: number; night: number; sun: THREE.Vector3; size: number };
  /** The sky now and the next that was called, 0 clear to 1 the worst; whether it is day; s until the next, or null. */
  sky: { now: number; next: number; dust: boolean; day: number; wait: number | null };
}
export const restingCabin = (): CabinSeen => ({
  t: 0, hold: [], stores: [], air: 1, airLow: false, suit: 1, water: null, power: 1, into: 0, used: 0, tools: [],
  world: { colour: 0x8a8f98, night: 0, sun: new THREE.Vector3(0, 1, 0), size: 1 }, sky: { now: 0, next: 0, dust: false, day: 1, wait: null },
});

/** The cabin round the seat and the seven things in it. */
export class Cabin {
  readonly deck: Deck<CabinSeen>;
  private readonly spots = new Map<ScreenId, THREE.Group>();
  private readonly figures: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; c: ReturnType<typeof canvasOf> };
  private readonly tools = new THREE.Group();
  private held = '';

  constructor(id: ShipId, c1: string, c2: string, shell: number, private readonly mats: ModelMaterials) {
    const d = (this.deck = new Deck<CabinSeen>(c1, c2, shell));
    this.room(id);
    for (const k of SCREEN_IDS) {
      const p = thingAt(id, k), g = d.add(new THREE.Group(), [p.x, p.y, p.z], [0, -PLACES[id][k].turn, 0]);
      this.spots.set(k, g);
      // Each stands on a small foot of light.
      d.ring(0.1, 0.003, c1, [0, -0.125, 0], [Math.PI / 2, 0, 0], g, 0.8);
      d.ring(0.075, 0.0015, c2, [0, -0.125, 0], [Math.PI / 2, 0, 0], g, 0.5);
    }
    this.hold();
    this.stores();
    this.life();
    this.power();
    this.equip();
    this.planet();
    this.forecast();
    const c = canvasOf(420, 360), mesh = d.mesh(new THREE.PlaneGeometry(0.336, 0.288), writing(c?.map ?? null), [0, 0, 0]);
    mesh.renderOrder = 6;
    mesh.visible = false;
    this.figures = { mesh, c };
  }

  /** The exact figures of a thing, standing beside it while you are close; null: none. `k`: how far they are there. */
  tell(id: ScreenId | null, lines: readonly ScreenLine[] | null, k: number): void {
    const { mesh, c } = this.figures;
    mesh.visible = !!id && !!c && k > 0.02;
    mesh.material.uniforms.k.value = k;
    if (!id || !c) return;
    const o = this.spots.get(id)!;
    mesh.position.set(FIGURES_AT, 0, 0).applyQuaternion(o.quaternion).add(o.position);
    mesh.quaternion.copy(o.quaternion);
    if (!lines) return;
    const g = c.g, light = `#${new THREE.Color(this.deck.c1).lerp(new THREE.Color('#fff'), 0.55).getHexString()}`;
    g.clearRect(0, 0, 420, 360);
    // A pane of dark glass keeps them readable before anything.
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(4,10,18,.72)';
    g.fillRect(0, 0, 420, Math.min(360, 26 + lines.length * Math.min(36, 330 / Math.max(1, lines.length)) + 8));
    g.fillStyle = light;
    g.fillRect(0, 0, 3, 360);
    g.shadowColor = 'rgba(0,4,10,.95)';
    g.shadowBlur = 14;
    let y = 30;
    const row = Math.min(36, 330 / Math.max(1, lines.length));
    lines.forEach((l, i) => {
      if (l.pics) return;
      g.textAlign = 'left';
      g.font = `${i ? 500 : 600} ${i ? Math.min(25, row * 0.72) : 28}px Bahnschrift,"Segoe UI",sans-serif`;
      g.fillStyle = l.warn ? '#ffb347' : i ? '#f4f8ff' : light;
      g.fillText(l.text, 12, y, 396);
      g.fillText(l.text, 12, y, 396);
      if (l.bar !== undefined) {
        g.fillStyle = 'rgba(255,255,255,.18)';
        g.fillRect(12, y + 6, 396, 4);
        g.fillStyle = l.warn ? '#ffb347' : light;
        g.fillRect(12, y + 6, 396 * clamp(l.bar, 0, 1), 4);
        y += 6;
      }
      y += row;
    });
    c.map.needsUpdate = true;
  }

  update(s: CabinSeen, dt: number): void {
    this.deck.update(s, dt);
    const key = s.tools.join(' ');
    if (key === this.held) return;
    this.held = key;
    this.dropTools();
    const have = s.tools.filter((t): t is ItemId => !!t).slice(0, 5);
    have.forEach((id, i) => {
      const m = buildItem(id, this.mats);
      if (!m) return;
      const b = new THREE.Box3().setFromObject(m), size = b.getSize(V(0, 0, 0)), o = new THREE.Group(), k = (have.length > 1 ? 0.1 : 0.17) / Math.max(size.x, size.y, size.z), a = (i / Math.max(1, have.length)) * TAU;
      m.position.sub(b.getCenter(V(0, 0, 0)));
      o.scale.setScalar(k);
      o.add(m);
      if (have.length > 1) o.position.set(Math.sin(a) * 0.075, ((i % 2) - 0.5) * 0.06, Math.cos(a) * 0.075);
      this.tools.add(o);
    });
  }

  private dropTools(): void {
    for (const o of [...this.tools.children]) {
      disposeGeometry(o);
      this.tools.remove(o);
    }
  }
  dispose(): void {
    this.dropTools();
  }

  /** Walls behind and beside the seat, the shelf the things stand on, floor, roof, hatch and seat. */
  private room(id: ShipId): void {
    const d = this.deck, r = ROOMS[id], R = 1.62, F = -1.05, open = (47 * Math.PI) / 180, arc = TAU - 2 * open, floor = std(r.floor, 0.2, 0.7), seat = std(r.seat, 0.1, 0.75);
    const segs = Math.max(3, Math.round((r.sides * arc) / TAU));
    // Cylinders begin at +z: turned so that the opening is ahead.
    const wall = (y0: number, y1: number, a: number, b: number, m: THREE.Material) => d.hard(new THREE.CylinderGeometry(b, a, y1 - y0, segs, 1, true, Math.PI + open, arc), m, [0, (y0 + y1) / 2, 0]);
    wall(F, -0.62, R * 0.94, R, d.dark);
    wall(-0.62, 0.55, R, R * 0.98, d.shell);
    wall(0.55, r.top, R * 0.98, R * 0.62, d.shell);
    d.hard(new THREE.CircleGeometry(R * 0.63, segs, Math.PI / 2 + open, arc), d.dark, [0, r.top, 0], [Math.PI / 2, 0, 0]);
    d.hard(new THREE.CircleGeometry(R * 1.2, 48), floor, [0, F, 0], LAYFLAT);
    // The shelf, on both sides, and seams of light along the wall.
    const from = open + 0.02, to = (118 * Math.PI) / 180;
    for (const x of [-1, 1]) {
      const g = new THREE.RingGeometry(0.88, R, Math.max(3, Math.round(r.sides / 4)), 1, Math.PI / 2 - (x > 0 ? to : -from), to - from);
      for (const [y, m] of [[-0.6, d.dark], [-0.64, d.shell]] as const) d.hard(g, m, [0, y, 0], LAYFLAT);
      d.hard(new THREE.CylinderGeometry(0.88, 0.88, 0.05, Math.max(3, Math.round(r.sides / 4)), 1, true, x > 0 ? Math.PI - to : Math.PI + from, to - from), d.shell, [0, -0.62, 0]);
      d.hard(new THREE.TorusGeometry(0.885, 0.004, 6, 60, to - from), d.seam, [0, -0.6, 0], [-Math.PI / 2, 0, Math.PI / 2 - (x > 0 ? to : -from)]);
    }
    for (const [y, k] of [[-0.3, 0.985], [0.55, 0.965]] as const) d.hard(new THREE.TorusGeometry(R * k, 0.005, 6, segs * 2, arc), d.seam, [0, y, 0], [-Math.PI / 2, 0, Math.PI / 2 + open]);
    // Ribs up the wall and over the roof.
    for (let i = 0; i <= 6; i++) {
      const a = open + (arc * i) / 6, x = Math.sin(a), z = -Math.cos(a);
      d.tube([[x * R * 0.97, F, z * R * 0.97], [x * R * 0.98, -0.2, z * R * 0.98], [x * R * 0.95, 0.55, z * R * 0.95], [x * R * 0.6, r.top - 0.02, z * R * 0.6]], i % 6 ? 0.03 : 0.055, d.shell);
    }
    const inlay = std(d.shell.color.clone().lerp(new THREE.Color(0x3a4454), 0.6).multiplyScalar(0.55).getHex(), 0.15, 0.55);
    // Panels on the wall between the ribs, each with a small light of its own.
    for (let i = 0; i < 6; i++) {
      const a = open + (arc * (i + 0.5)) / 6;
      if (i === 2 || i === 3) continue;
      const w = (arc / 6) * 0.72, plate = (y0: number, y1: number, r0: number, m: THREE.Material) => d.hard(new THREE.CylinderGeometry(R * r0 - 0.02, R * r0 - 0.012, y1 - y0, Math.max(1, Math.round(segs / 7)), 1, true, Math.PI - a - w / 2, w), m, [0, (y0 + y1) / 2, 0]);
      plate(0.02, 0.44, 0.98, inlay);
      plate(-0.2, -0.05, 0.985, inlay);
      for (let k = 0; k < 5; k++) {
        const b = a - w * 0.36 + k * 0.05;
        d.hard(new THREE.BoxGeometry(0.034, 0.012, 0.012), k % 3 ? d.seam : d.shell, [Math.sin(b) * R * 0.955, 0.06, -Math.cos(b) * R * 0.955], [0, -b, 0]);
      }
    }
    // The hatch behind, and the seat: low, so that it is seen when you look down.
    d.hard(new THREE.CylinderGeometry(0.48, 0.48, 0.06, r.sides), d.dark, [0, -0.2, R * 0.93], [Math.PI / 2, 0, 0]);
    d.hard(new THREE.TorusGeometry(0.48, 0.03, 8, r.sides), d.shell, [0, -0.2, R * 0.92]);
    d.hard(new THREE.TorusGeometry(0.4, 0.005, 6, 60), d.seam, [0, -0.2, R * 0.9]);
    const pad = (w: number, h: number, l: number, y: number, z: number, tilt = 0) => d.hard(new THREE.CapsuleGeometry(h / 2, w - h, 6, 16).rotateZ(Math.PI / 2).scale(1, 1, l / h), seat, [0, y, z], [tilt, 0, 0]);
    pad(0.56, 0.13, 0.56, -0.74, 0.1);
    pad(0.54, 0.8, 0.14, -0.34, 0.46, -0.12);
    pad(0.32, 0.2, 0.1, 0.18, 0.5, -0.12);
    for (const x of [-1, 1]) {
      d.hard(new THREE.CapsuleGeometry(0.035, 0.36, 6, 12).rotateX(Math.PI / 2), d.shell, [x * 0.36, -0.5, 0.05]);
      d.hard(new THREE.CapsuleGeometry(0.012, 0.3, 4, 8).rotateX(Math.PI / 2), d.seam, [x * 0.36, -0.472, 0.05]);
    }
    d.hard(new THREE.CylinderGeometry(0.1, 0.2, 0.26, 20), d.dark, [0, -0.93, 0.15]);
  }

  /** A glass vessel that fills with layers in the colours of what is in it. */
  private hold(): void {
    const d = this.deck, o = this.spots.get('hold')!, H = 0.2, r = 0.068;
    d.mesh(new THREE.CylinderGeometry(r + 0.008, r + 0.008, H + 0.012, 36, 1, true), holo('#dfeaff', 0.55, 0.02), undefined, null, o);
    for (const y of [-1, 1]) d.ring(r + 0.008, 0.002, d.c1, [0, (y * (H + 0.012)) / 2, 0], [Math.PI / 2, 0, 0], o);
    const layers = Array.from({ length: 8 }, () => d.mesh(new THREE.CylinderGeometry(r, r, 1, 36), this.stuff(), undefined, null, o));
    d.on((s) => {
      let y = -H / 2;
      layers.forEach((m, i) => {
        const l = s.hold[i], h = l ? Math.max(0.004, l.share * H) : 0;
        m.visible = h > 0 && y < H / 2;
        if (!m.visible) return;
        const t = Math.min(h, H / 2 - y);
        m.scale.y = t;
        m.position.y = y + t / 2;
        y += t + 0.0015;
        m.material.uniforms.c.value.set(l.colour);
      });
    });
  }
  /** Grains of an ore, lit from within. */
  private stuff(): THREE.ShaderMaterial {
    return lightMat({ c: { value: new THREE.Color() } }, AT_NV, `${NOISE}uniform vec3 c;varying vec3 n,v,p,l;void main(){float g=fbm(p*160.),e=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),2.);gl_FragColor=vec4((c+.02)*(.07+g*.3+e*.15),1.);`, { side: THREE.FrontSide, depthWrite: true });
  }

  /** Small glass cells, a piece of what the base has floating in each. */
  private stores(): void {
    const d = this.deck, o = this.spots.get('stores')!, hex = new THREE.CylinderGeometry(0.042, 0.042, 0.05, 6, 1, true).rotateX(Math.PI / 2);
    const kinds = [new THREE.IcosahedronGeometry(0.019, 0), new THREE.DodecahedronGeometry(0.018, 0), new THREE.OctahedronGeometry(0.022, 0)];
    for (let i = 0; i < 8; i++) {
      const row = i < 2 ? 0 : i < 5 ? 1 : 2, n = row === 1 ? 3 : i < 2 ? 2 : 3, k = i - (row === 0 ? 0 : row === 1 ? 2 : 5), x = (k - (n - 1) / 2) * 0.078 + (row === 2 ? 0.039 : 0), y = (1 - row) * 0.07;
      const cell = holo(d.c1, 0.9, 0.05), m = d.mesh(kinds[i % 3], this.stuff(), [x, y, 0], null, o);
      d.mesh(hex, cell, [x, y, 0], null, o);
      d.on((s) => {
        const c = s.stores[i];
        m.visible = c !== undefined;
        cell.uniforms.k.value = m.visible ? 0.9 : 0.35;
        if (!m.visible) return;
        m.material.uniforms.c.value.set(c);
        m.rotation.set(s.t * 0.5 + i, s.t * 0.7, 0);
      });
    }
  }

  /** Air, the suit's own, and water as three living columns. */
  private life(): void {
    const d = this.deck, o = this.spots.get('life')!;
    d.flask((s) => s.air, 0.024, 0.16, [-0.066, 0, 0], '#2fc4ee', null, { to: o, grade: (s) => (s.air <= 0 ? 2 : s.airLow ? 1 : 0) });
    d.flask((s) => s.suit, 0.024, 0.16, [0, 0, 0], '#3fd07a', null, { to: o, grade: (s) => (s.suit < 0.1 ? 2 : s.suit < 0.25 ? 1 : 0) });
    d.flask((s) => s.water ?? 0, 0.024, 0.16, [0.066, 0, 0], '#2f6cf0', null, { to: o });
  }

  /** A core of light: what comes in flows to it, what is used flows out. */
  private power(): void {
    const d = this.deck, o = this.spots.get('power')!, u = { c: { value: new THREE.Color('#ffd76a') }, k: { value: 1 } };
    d.mesh(new THREE.SphereGeometry(0.05, 32, 22), lightMat(u, AT_NV, `${NOISE}uniform vec3 c;uniform float k;varying vec3 n,v,p,l;void main(){float f=fbm(l*60.+vec3(0.,time*1.1,0.)),e=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),1.5);gl_FragColor=vec4(c*(f*f*2.+e*.7)*k,1.);`, { side: THREE.FrontSide }), undefined, null, o);
    d.gauge((s) => s.power, { r0: 0.088, r1: 0.1, from: Math.PI / 2, a: -TAU, segs: 30, color: '#ffd76a', grade: (s) => (s.power <= 0.02 ? 2 : s.power < 0.2 ? 1 : 0) }, o);
    const bits = Array.from({ length: 16 }, (_, i) => d.dot(0.0045, i % 2 ? '#8dffb8' : '#ff9a5a', undefined, o));
    d.on((s) => {
      u.k.value = 0.12 + s.power;
      bits.forEach((b, i) => {
        const inward = i % 2 === 1, rate = inward ? s.into : s.used;
        b.visible = rate > 0.01;
        const t = (s.t * (0.25 + Math.min(1, rate / 8) * 0.6) + i * 0.618) % 1, r = 0.055 + 0.075 * (inward ? 1 - t : t), a = i * 2.4 + t * 1.6;
        b.position.set(Math.cos(a) * r, Math.sin(a * 0.7 + i) * r * 0.6, Math.sin(a) * r);
      });
    });
  }

  /** What you carry in your hands and on your belt, small and turning. */
  private equip(): void {
    const d = this.deck, o = this.spots.get('equip')!, h = d.add(new THREE.Group(), [o.position.x, o.position.y, o.position.z], null, d.cab);
    h.add(this.tools);
    d.mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 40, 1, true), holo('#dfeaff', 0.3, 0.004), undefined, null, o);
    d.on((s) => (this.tools.rotation.y = s.t * 0.5));
  }

  /** The world you are on, its day and night, and a light where you are: at its top. */
  private planet(): void {
    const d = this.deck, o = this.spots.get('planet')!, u = { c: { value: new THREE.Color() }, sun: { value: V(0, 1, 0) }, seed: { value: 1 } };
    const frag = `${NOISE}uniform vec3 c,sun;uniform float seed;varying vec3 n,v,p,l;void main(){vec3 q=normalize(l);float f=fbm(q*2.6+seed)+.4*fbm(q*8.),day=smoothstep(-.15,.25,dot(q,sun)),i=abs(fract(f*7.)-.5),k=smoothstep(.5-fwidth(f*7.)*1.4,.5,i),g=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),2.5);
      gl_FragColor=vec4((c+.02)*(f*.5+k*.3)*(.08+day)+c*g*.5,1.);`;
    const w = d.add(new THREE.Group(), [0, 0, 0], [0.55, 0, 0], o);
    d.mesh(new THREE.SphereGeometry(0.085, 48, 32), lightMat(u, AT_NV, frag, { side: THREE.FrontSide, depthWrite: true }), undefined, null, w);
    d.ring(0.112, 0.0012, d.c1, undefined, [Math.PI / 2, 0, 0], w, 0.7);
    const me = d.dot(0.006, '#ffffff', [0, 0.088, 0], w), ping = d.ring(0.012, 0.0014, '#ffffff', [0, 0.088, 0], [Math.PI / 2, 0, 0], w);
    d.on((s) => {
      u.c.value.set(s.world.colour);
      u.sun.value.copy(s.world.sun);
      u.seed.value = s.world.size;
      const k = (s.t * 0.7) % 1;
      ping.scale.setScalar(0.5 + k * 1.8);
      ping.material.lit = 1 - k;
      me.material.lit = 0.8 + 0.4 * Math.sin(s.t * 4);
    });
  }

  /** A small sky with the weather that comes moving in from the right as it nears. */
  private forecast(): void {
    const d = this.deck, o = this.spots.get('forecast')!, u = { now: { value: 0 }, next: { value: 0 }, near: { value: 0 }, day: { value: 1 }, dust: { value: 0 } };
    const frag = `${NOISE}uniform float now,next,near,day,dust;varying vec3 n,v,p,l;void main(){vec3 q=normalize(l);if(q.y<0.)discard;float side=q.x*.5+.5,come=smoothstep(1.02-near*1.05,1.12-near*1.05,side+fbm(q*3.)*.12-.06);
      float bad=mix(now,next,come),f=fbm(vec3(q.x*3.-time*.06,q.y*4.,q.z*3.)),cloud=smoothstep(.75-bad*.5,.9-bad*.35,f+bad*.18);
      vec3 air=mix(vec3(.02,.04,.14),vec3(.06,.2,.55),day)*(.5+.5*(1.-q.y)),grey=mix(vec3(.62,.68,.78),vec3(.86,.5,.24),dust);
      float g=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),2.);float stars=(1.-day)*step(.985,h3(floor(q*60.)))*(1.-cloud);
      gl_FragColor=vec4(mix(air,grey*(.12+.3*day),cloud)+vec3(.7,.85,1.)*g*.2+stars,1.);`;
    d.mesh(new THREE.SphereGeometry(0.115, 44, 30), lightMat(u, AT_NV, frag, { side: THREE.FrontSide }), [0, -0.07, 0], null, o);
    const sun = d.dot(0.012, '#ffe2a0', undefined, o);
    d.on((s) => {
      const w = s.sky;
      u.now.value = w.now;
      u.next.value = w.next;
      u.day.value = w.day;
      u.dust.value = w.dust ? 1 : 0;
      // It shows at the edge ten minutes before it comes.
      u.near.value = w.wait === null ? 0 : clamp(1 - w.wait / 600, 0, 1);
      sun.visible = w.day > 0.1 && w.now < 0.6;
      sun.position.set(-0.05, -0.07 + 0.118 * Math.sin(1.1), 0.045);
    });
  }
}
