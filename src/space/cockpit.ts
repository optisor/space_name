import { TUNING as T } from '../data/tuning';
import { el, setText } from '../game/dom';
import { posAt, velAt, type Body, type P3 } from './system';
import type { Seen, SpaceView } from './spaceView';
import type { Voyage } from './voyage';

const V = T.voyage, NS = 'http://www.w3.org/2000/svg', MAP_W = 560, MAP_H = 300;
const speed = (k: number) => (Math.abs(k) < 1 ? `${Math.round(k * 1000)} m/s` : `${k.toFixed(2)} km/s`);
const far = (d: number) => `${d < 10 ? d.toFixed(1) : Math.round(d)} km`;
export const clock = (s: number): string => (Number.isFinite(s) ? `${s < 0 ? '-' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.floor(Math.abs(s) % 60)).padStart(2, '0')}` : '–');
export const called = (b: Body): string => (b.R ? b.name : 'the station');

/** Every key of hers and what it does, as the card shows them. */
export const KEY_CARD: readonly { keys: string[]; what: string }[] = [
  { keys: ['W'], what: 'Main engine' },
  { keys: ['S'], what: 'Brake: nose jets' },
  { keys: ['A', 'D'], what: 'Turn the nose left / right' },
  { keys: ['↑', '↓'], what: 'Turn the nose up / down' },
  { keys: ['←', '→'], what: 'Slide left / right' },
  { keys: ['Space', 'C'], what: 'Slide up / down' },
  { keys: ['Q', 'E'], what: 'Roll' },
  { keys: ['F'], what: 'Turn tail-first, for braking with the engine' },
  { keys: ['Tab'], what: 'Next target (Shift Tab: the one before)' },
  { keys: ['V'], what: 'Outside view' },
  { keys: ['T'], what: 'Faster time' },
  { keys: ['G'], what: "Call the station's tug" },
  { keys: ['P'], what: 'Autopilot: fast (once bought)' },
  { keys: ['O'], what: 'Autopilot: saving fuel (once bought)' },
  { keys: ['H'], what: 'Show or hide this card' },
  { keys: ['Esc'], what: 'Pause' },
];

/** What the autopilot is called in each way of flying. */
export const AUTO_NAME = { fast: 'Autopilot: fast', save: 'Autopilot: saving fuel' } as const;

interface Line { row: HTMLElement; value: HTMLElement }
interface Mark { button: HTMLButtonElement; far: HTMLElement; shown: string }

/**
 * Her instruments (space flight design): on the window where the nose points, where she is going, where to point to
 * brake, and the worlds; below it three screens: the way ahead on a map, the ship, and the target.
 */
export class Cockpit {
  readonly root: HTMLElement;
  /** A world was clicked in the window. */
  onTarget: (b: Body) => void = () => {};
  private readonly nose: SVGElement;
  private readonly going: SVGElement;
  private readonly brake: SVGElement;
  private readonly marks = new Map<Body, Mark>();
  private readonly markBox: HTMLElement;
  private readonly map: CanvasRenderingContext2D | null;
  private readonly shipLines: Record<'cargo' | 'weight' | 'push' | 'reach' | 'time', Line>;
  private readonly fuelBar: HTMLElement;
  private readonly to: HTMLElement;
  private readonly toLines: Record<'far' | 'closing' | 'pass' | 'in' | 'brake' | 'under', Line>;
  private readonly say: HTMLElement;
  private readonly card: HTMLElement;
  private readonly seen: Seen = { x: 0, y: 0, back: false };
  private readonly a: P3 = { x: 0, y: 0, z: 0 };
  private readonly b: P3 = { x: 0, y: 0, z: 0 };
  private told = '';
  private toldFor = 0;

  constructor(host: HTMLElement) {
    const r = (this.root = el('div', 'space', host));
    r.hidden = true;
    const frame = el('div', 'sp-frame', r);
    el('i', 'sp-post left', frame);
    el('i', 'sp-post right', frame);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'sp-glass');
    r.appendChild(svg);
    const mark = (cls: string, d: string, name = '') => {
      const g = document.createElementNS(NS, 'g'), p = document.createElementNS(NS, 'path');
      g.setAttribute('class', cls);
      p.setAttribute('d', d);
      g.appendChild(p);
      if (name) {
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', '16');
        t.setAttribute('y', '22');
        t.textContent = name;
        g.appendChild(t);
      }
      svg.appendChild(g);
      return g;
    };
    const ring = 'M10 0A10 10 0 1 1 -10 0A10 10 0 1 1 10 0';
    this.nose = mark('sp-nose', 'M-22 0h14M8 0h14M0 -16v9M0 7v9');
    this.going = mark('sp-going', `${ring}M0 -10v-8M-10 0h-8M10 0h8`, 'going');
    this.brake = mark('sp-brake', `${ring}M-7 -7l14 14M7 -7l-14 14`, 'brake');
    this.markBox = el('div', 'sp-marks', r);
    this.say = el('div', 'sp-say', r);
    el('div', 'sp-keys', r, 'H: all keys · Esc pause');
    const deck = el('div', 'sp-deck', r), c = el('canvas', 'sp-map', deck);
    c.width = MAP_W;
    c.height = MAP_H;
    this.map = c.getContext('2d');
    const line = (to: HTMLElement, name: string): Line => {
      const row = el('div', 'sp-line', to);
      el('span', '', row, name);
      return { row, value: el('b', '', row) };
    };
    const ship = el('div', 'sp-screen', deck);
    el('h4', '', ship, 'Ship');
    this.shipLines = { cargo: line(ship, 'Cargo'), weight: line(ship, 'Weight'), push: line(ship, 'Push'), reach: line(ship, 'Fuel for'), time: line(ship, 'Time') };
    const bar = el('div', 'sp-bar', ship);
    this.fuelBar = el('i', '', bar);
    this.shipLines.reach.row.after(bar);
    const to = el('div', 'sp-screen', deck);
    this.to = el('h4', '', to);
    this.toLines = { far: line(to, 'Distance'), closing: line(to, 'Coming closer'), pass: line(to, 'Passes at'), in: line(to, 'In'), brake: line(to, 'Brake in'), under: line(to, 'Orbit under') };
    // Last, so it lies over the instruments.
    const card = (this.card = el('div', 'sp-card', r));
    card.hidden = true;
    el('h3', '', card, 'Her keys');
    for (const k of KEY_CARD) {
      const row = el('div', 'sp-key', card), caps = el('span', '', row);
      for (const cap of k.keys) el('kbd', '', caps, cap);
      el('span', '', row, k.what);
    }
    el('p', '', card, 'H or Esc closes this');
  }

  get keysShown(): boolean {
    return !this.card.hidden;
  }

  toggleKeys(): void {
    this.card.hidden = !this.card.hidden;
  }

  closeKeys(): void {
    this.card.hidden = true;
  }

  setBodies(bodies: readonly Body[]): void {
    this.markBox.replaceChildren();
    this.marks.clear();
    for (const b of bodies) {
      const button = el('button', 'sp-mark', this.markBox);
      button.type = 'button';
      button.tabIndex = -1;
      el('u', '', button);
      el('span', '', button, b.name);
      button.onclick = () => this.onTarget(b);
      this.marks.set(b, { button, far: el('small', '', button), shown: '' });
    }
  }

  /** A line over the window for a while. */
  tell(text: string, s = 5): void {
    this.told = text;
    this.toldFor = s;
  }

  /** Every picture. `out`: seen from outside; `film`: she is flown by herself, and only the line is left. */
  update(dt: number, y: Voyage, view: SpaceView, cargoT: number, out: boolean): void {
    const film = y.mode !== 'fly';
    this.toldFor = Math.max(0, this.toldFor - dt);
    this.root.classList.toggle('out', out);
    this.root.classList.toggle('film', film);
    this.advice(y);
    // No key card over the film.
    if (film) return this.closeKeys();
    const to = y.target, a = posAt(to, y.time, this.a), v = velAt(to, y.time, this.b), dx = a.x - y.p.x, dy = a.y - y.p.y, dz = a.z - y.p.z, d = Math.hypot(dx, dy, dz);
    // On the glass. The nose is far ahead of her, so it stands still in the window.
    const e = y.q, nx = -2 * (e.x * e.z + e.w * e.y), ny = -2 * (e.y * e.z - e.w * e.x), nz = -(1 - 2 * (e.x * e.x + e.y * e.y));
    this.put(this.nose, view, nx, ny, nz, true);
    const rx = y.v.x - v.x, ry = y.v.y - v.y, rz = y.v.z - v.z, moving = Math.hypot(rx, ry, rz) > 0.002;
    this.put(this.going, view, rx, ry, rz, moving);
    this.put(this.brake, view, -rx, -ry, -rz, moving);
    this.places(y, view);
    // The screens.
    const s = this.shipLines, l = this.toLines, c = y.closing(), w = y.way, near = Math.max(0, w.near - to.R);
    setText(s.cargo.value, `${Math.round(cargoT)} / ${y.frame.hold / 1000} t`);
    setText(s.weight.value, `${Math.round(y.weight)} t`);
    setText(s.push.value, `${(y.push * 1000).toFixed(1)} m/s²`);
    setText(s.reach.value, `${y.reach.toFixed(1)} km/s`);
    setText(s.time.value, `×${y.warp}`);
    this.fuelBar.style.width = `${((y.fuel / y.frame.tank) * 100).toFixed(1)}%`;
    this.fuelBar.classList.toggle('low', y.fuel < y.frame.tank * 0.15);
    setText(this.to, `To ${called(to)}`);
    setText(l.far.value, far(Math.max(0, d - to.R)));
    setText(l.closing.value, speed(c.speed));
    setText(l.pass.value, w.hit === to ? 'dead ahead' : far(near));
    l.pass.value.className = y.onCourse ? 'good' : 'off';
    setText(l.in.value, clock(w.at));
    setText(l.brake.value, c.brake < 0 ? 'now' : clock(c.brake));
    l.brake.row.classList.toggle('hot', c.brake < 15);
    setText(l.under.row.firstElementChild as HTMLElement, to.R ? 'Orbit under' : 'Dock under');
    setText(l.under.value, `${Math.round(to.capV * 1000)} m/s`);
    if (!out) this.drawMap(y);
  }

  private put(g: SVGElement, view: SpaceView, x: number, y: number, z: number, on: boolean): void {
    const s = view.see(x, y, z, this.seen), show = on && !s.back;
    g.style.display = show ? '' : 'none';
    if (show) g.setAttribute('transform', `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`);
  }

  private places(y: Voyage, view: SpaceView): void {
    const w = view.width, h = view.height, low = h * 0.62;
    this.spots.length = 0;
    // The target first: the others make room for it.
    this.place(y.target, this.marks.get(y.target), y, view, w, low);
    for (const [b, m] of this.marks) if (b !== y.target) this.place(b, m, y, view, w, low);
  }
  /** x and y of the names in the window so far. */
  private readonly spots: number[] = [];
  private taken(x: number, y: number): boolean {
    for (let i = 0; i < this.spots.length; i += 2) if (Math.abs(this.spots[i] - x) < 170 && Math.abs(this.spots[i + 1] - y) < 18) return true;
    return false;
  }

  /** Whether another world stands before this one. */
  private behind(b: Body, y: Voyage, x: number, v: number, z: number, d: number): boolean {
    for (const o of y.bodies) {
      if (o === b || !o.R) continue;
      const p = posAt(o, y.time, this.b), ox = p.x - y.p.x, oy = p.y - y.p.y, oz = p.z - y.p.z, along = (ox * x + oy * v + oz * z) / d;
      if (along > 0 && along < d && ox * ox + oy * oy + oz * oz - along * along < o.R * o.R) return true;
    }
    return false;
  }

  private place(b: Body, m: Mark | undefined, y: Voyage, view: SpaceView, w: number, low: number): void {
    if (m) {
      const p = posAt(b, y.time, this.a), x = p.x - y.p.x, v = p.y - y.p.y, z = p.z - y.p.z, d = Math.hypot(x, v, z), on = b === y.target, s = view.see(x, v, z, this.seen);
      const off = s.back || s.x < 20 || s.x > w - 110 || s.y < 88 || s.y > low, hide = d < 0.3 || (!on && (off || this.behind(b, y, x, v, z, d)));
      m.button.style.display = hide ? 'none' : '';
      if (hide) return;
      if (off) {
        // The target out of sight: at the edge, on the side to turn to.
        const k = s.back ? -1 : 1, mid = (low + 90) / 2, ux = (s.x - w / 2) * k, uy = (s.y - mid) * k, f = Math.max(Math.abs(ux) / (w / 2 - 230), Math.abs(uy) / (mid - 100), 1e-3);
        s.x = w / 2 + ux / f;
        s.y = mid + uy / f;
      }
      // A name that would lie over another is left out; the target's never is.
      const close = !on && this.taken(s.x, s.y);
      this.spots.push(s.x, s.y);
      m.button.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
      const text = `${far(Math.max(0, d - b.R))}${off ? ' · turn here' : ''}`, key = `${on}${close}${text}`;
      if (key === m.shown) return;
      m.shown = key;
      m.button.classList.toggle('on', on);
      m.button.classList.toggle('close', close);
      setText(m.far, text);
    }
  }

  /** The way the autopilot flies her, or null: the line says so in place of what to do. */
  auto: keyof typeof AUTO_NAME | null = null;

  /** What to do now, in a line. */
  private advice(y: Voyage): void {
    let text = this.toldFor > 0 ? this.told : '', warn = false;
    if (!text && y.mode === 'arrive') text = y.at.R ? (y.at.type === 'asteroid' ? 'Coming to rest by the asteroid' : `Going into orbit of ${y.at.name}`) : 'Docking';
    if (!text && y.mode === 'fly') {
      const c = y.closing(), hit = y.way.hit && y.way.hit !== y.target ? y.way.hit : null;
      warn = true;
      if (y.tug !== null) {
        text = `The tug is here in ${clock(y.tug)}. T lets the time run faster`;
        warn = false;
      } else if (y.fuel <= 0) text = 'The tank is empty. Press G: the station sends a tug, 20 minutes';
      else if (hit) text = `This way ends on ${hit.name} in ${clock(y.way.hitIn)}`;
      else if (this.auto) {
        text = AUTO_NAME[this.auto];
        warn = false;
      }
      else if (c.brake < 0 && c.speed > y.target.capV * 0.7) text = 'Brake: nose on the orange cross, hold W';
      else if (y.onCourse && c.brake < 25) text = 'Turn round now: nose on the orange cross';
      else {
        warn = false;
        if (y.onCourse) text = 'Good: this way it catches you. Wait (T for faster time), then brake';
      }
    }
    setText(this.say, text);
    this.say.classList.toggle('warn', warn && this.toldFor <= 0);
  }

  private drawMap(y: Voyage): void {
    const x = this.map;
    if (!x) return;
    const w = MAP_W, h = MAP_H, to = y.target, way = y.way, g = this.a;
    let most = Math.max(210, Math.hypot(y.p.x, y.p.z));
    for (let k: Body | null = to, r = 0; k; k = k.parent) most = Math.max(most, (r += k.r));
    if (way.n) most = Math.max(most, Math.min(1100, Math.hypot(way.ship.x, way.ship.z)));
    const s = (h / 2 - 14) / most, X = (v: number) => w / 2 + v * s, Y = (v: number) => h / 2 + v * s;
    x.fillStyle = '#04100c';
    x.fillRect(0, 0, w, h);
    x.lineWidth = 1;
    x.font = '600 13px system-ui';
    for (const b of y.bodies) {
      if (b.parent) {
        posAt(b.parent, y.time, g);
        x.strokeStyle = b === to ? '#2f7f86' : '#17382f';
        x.beginPath();
        x.arc(X(g.x), Y(g.z), b.r * s, 0, 7);
        x.stroke();
      }
      posAt(b, y.time, g);
      x.fillStyle = b === to ? '#7ff3ff' : b.type === 'giant' ? '#d2783c' : '#8fb8a4';
      x.beginPath();
      x.arc(X(g.x), Y(g.z), Math.max(3, b.R * s), 0, 7);
      x.fill();
      if (!b.parent && b === to) x.fillText(b.name, X(g.x) - 50, Y(g.z) + b.R * s + 16);
      else if (b.parent && (b === to || b.r * s > 18)) x.fillText(b.name, Math.min(X(g.x) + 7, w - 112), Math.max(14, Y(g.z) - 6));
    }
    if (way.n) {
      x.strokeStyle = way.hit && way.hit !== to ? '#ff7a6a' : '#4fd27a';
      x.lineWidth = 2;
      x.beginPath();
      for (let i = 0; i < way.n; i++) x.lineTo(X(way.pts[i * 3]), Y(way.pts[i * 3 + 2]));
      x.stroke();
      // Where the target will be when she is nearest to it.
      x.strokeStyle = '#ffd27a';
      x.setLineDash([4, 4]);
      x.beginPath();
      x.moveTo(X(way.ship.x), Y(way.ship.z));
      x.lineTo(X(way.target.x), Y(way.target.z));
      x.stroke();
      x.setLineDash([]);
      x.beginPath();
      x.arc(X(way.target.x), Y(way.target.z), 5, 0, 7);
      x.stroke();
    }
    const q = y.q;
    x.save();
    x.translate(X(y.p.x), Y(y.p.z));
    x.rotate(Math.atan2(-(1 - 2 * (q.x * q.x + q.y * q.y)), -2 * (q.x * q.z + q.w * q.y)));
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(9, 0);
    x.lineTo(-6, 5);
    x.lineTo(-6, -5);
    x.fill();
    x.restore();
  }
}
