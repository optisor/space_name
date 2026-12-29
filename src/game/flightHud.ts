import { TUNING as T } from '../data/tuning';
import { el, setText } from './dom';
import { gradeOf, type FlightView } from './flying';
import { formatDistance } from './hud';

const L = T.landing, NS = 'http://www.w3.org/2000/svg';
const svg = (name: string, parent: Element, attrs: Record<string, string | number>): SVGElement => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.appendChild(e);
  return e;
};
const GLYPH = { target: '◎', base: '⌂', zone: '●' } as const;

/** A round dial: a green middle that is safe, an amber band that bends a leg, red outside, and a dot that wanders. */
interface Dial { dot: SVGElement; line: SVGElement; root: HTMLElement; value: HTMLElement; shown: string }

/** The numbers worked out for one dial's dot: `most` is the value at its rim. */
export function dotAt(x: number, y: number, most: number): { x: number; y: number } {
  const r = Math.hypot(x, y), k = r > most ? most / r : 1;
  return { x: (x * k * 44) / most, y: (y * k * 44) / most };
}

/**
 * The flight instruments (flight design, "Instruments"), drawn each picture while the ship flies: height and speed down
 * at the left, a dial of the sideways drift and one of the tilt in the middle, fuel and the slope of the ground at the
 * right, and arrows to the places over them. Green is safe to land.
 */
export class FlightHud {
  private readonly root: HTMLElement;
  private readonly height: HTMLElement;
  private readonly down: { root: HTMLElement; fill: HTMLElement; text: HTMLElement };
  private readonly fuel: { root: HTMLElement; fill: HTMLElement; mark: HTMLElement; text: HTMLElement };
  private readonly slope: { root: HTMLElement; line: SVGElement; text: HTMLElement };
  private readonly drift: Dial;
  private readonly tilt: Dial;
  private readonly places: { root: HTMLElement; arrow: HTMLElement; text: HTMLElement }[] = [];
  private readonly placeRow: HTMLElement;

  constructor(parent: HTMLElement) {
    const r = (this.root = el('div', 'flight', parent));
    r.hidden = true;
    this.placeRow = el('div', 'flight-places', r);
    const row = el('div', 'flight-row', r);
    const left = el('div', 'flight-box', row);
    el('div', 'flight-name', left, 'Height');
    this.height = el('div', 'flight-big', left);
    this.down = this.bar(left);
    this.drift = this.dial(row, 'Drift', [L.maxSide, L.hardSide, L.hardSide * 1.6]);
    this.tilt = this.dial(row, 'Tilt', [L.maxTilt, L.hardTilt, L.hardTilt * 1.6]);
    const right = el('div', 'flight-box', row);
    const fuel = this.bar(right);
    this.fuel = { ...fuel, mark: el('i', 'flight-leave', fuel.root) };
    const s = el('div', 'flight-slope', right), pic = svg('svg', s, { viewBox: '-30 -20 60 40', width: 60, height: 40 });
    // The ship on its legs over the ground as it slopes.
    svg('path', pic, { d: 'M-5 -14h10l4 7h-18zM-9 -7l-5 9M9 -7l5 9', class: 'flight-ship' });
    this.slope = { root: s, line: svg('path', pic, { d: 'M-28 4H28', class: 'flight-ground' }), text: el('span', '', s) };
  }

  private bar(parent: HTMLElement): { root: HTMLElement; fill: HTMLElement; text: HTMLElement } {
    const root = el('div', 'bar flight-bar', parent);
    return { root, fill: el('div', 'fill', root), text: el('span', 'bar-text', root) };
  }

  private dial(parent: HTMLElement, name: string, [safe, hard, most]: [number, number, number]): Dial {
    const root = el('div', 'flight-dial', parent), pic = svg('svg', root, { viewBox: '-50 -50 100 100', width: 104, height: 104 });
    svg('circle', pic, { r: 46, class: 'd-out' });
    svg('circle', pic, { r: (hard / most) * 44, class: 'd-hard' });
    svg('circle', pic, { r: (safe / most) * 44, class: 'd-safe' });
    svg('path', pic, { d: 'M0 -46V-38M0 46V38M-46 0H-38M46 0H38', class: 'd-tick' });
    const line = svg('path', pic, { d: 'M0 0', class: 'd-line' }), dot = svg('circle', pic, { r: 5, class: 'd-dot' });
    el('div', 'flight-name', root, name);
    return { root, dot, line, value: el('div', 'flight-value', root), shown: '' };
  }

  private setDial(d: Dial, x: number, y: number, most: number, grade: string, text: string): void {
    const p = dotAt(x, y, most), at = `${p.x.toFixed(1)} ${(-p.y).toFixed(1)}`;
    if (at !== d.shown) {
      d.shown = at;
      d.dot.setAttribute('transform', `translate(${at})`);
      d.line.setAttribute('d', `M0 0L${at}`);
    }
    this.grade(d.root, grade);
    setText(d.value, text);
  }

  private grade(e: HTMLElement, g: string): void {
    if (e.dataset.grade !== g) e.dataset.grade = g;
  }

  /**
   * Shows the instruments, or hides them with null; `look` is how far the view is turned from straight ahead.
   * From the seat (`seat`) the cockpit's two middle screens have the numbers, and only the dials stand here, in the corner.
   */
  update(v: FlightView | null, look: number, seat = false): void {
    if (this.root.hidden !== !v) this.root.hidden = !v;
    this.root.classList.toggle('seat', seat);
    if (!v) return;
    this.root.classList.toggle('dead', v.dead);
    // Against the table's limits, which stronger legs stretch.
    const down = Math.max(0, -v.climb), k = 1 / v.legs;
    setText(this.height, `${v.height < 20 ? v.height.toFixed(1) : Math.round(v.height)} m`);
    setText(this.down.text, v.dead ? 'Down --' : v.climb > 0.05 ? `Up ${v.climb.toFixed(1)} m/s` : `Down ${down.toFixed(1)} m/s`);
    this.down.fill.style.width = v.dead ? '0' : `${Math.min(100, ((down * k) / (L.hardDown * 1.6)) * 100).toFixed(0)}%`;
    this.grade(this.down.root, gradeOf(down * k, L.maxDown, L.hardDown));
    if (v.dead) {
      this.setDial(this.drift, 0, 0, 1, 'dead', '--');
      this.setDial(this.tilt, 0, 0, 1, 'dead', '--');
    } else {
      this.setDial(this.drift, v.right * k, v.ahead * k, L.hardSide * 1.6, gradeOf(v.side * k, L.maxSide, L.hardSide), `${v.side.toFixed(1)} m/s`);
      this.setDial(this.tilt, v.tiltR * k, v.tiltF * k, L.hardTilt * 1.6, gradeOf(v.tilt * k, L.maxTilt, L.hardTilt), `${v.tilt.toFixed(0)}°`);
    }
    setText(this.fuel.text, `Fuel ${Math.round(v.fuel * 100)}%`);
    this.fuel.fill.style.width = `${(v.fuel * 100).toFixed(1)}%`;
    this.fuel.mark.style.left = `${(v.leave * 100).toFixed(0)}%`;
    this.grade(this.fuel.root, v.fuel < v.leave * 0.5 ? 'wreck' : v.fuel < v.leave ? 'hard' : 'fuel');
    setText(this.slope.text, `${v.slope.toFixed(0)}°`);
    this.slope.line.setAttribute('transform', `rotate(${Math.min(45, v.slope).toFixed(0)})`);
    this.grade(this.slope.root, v.slope * k <= L.maxSlope ? 'safe' : 'wreck');
    for (let i = 0; i < Math.max(v.places.length, this.places.length); i++) {
      const p = v.places[i];
      let e = this.places[i];
      if (!e) {
        const root = el('div', 'flight-place', this.placeRow);
        e = this.places[i] = { root, arrow: el('span', 'glyph', root, '▲'), text: el('span', '', root) };
      }
      if (e.root.hidden !== !p) e.root.hidden = !p;
      if (!p) continue;
      if (e.root.dataset.kind !== p.kind) e.root.dataset.kind = p.kind;
      e.arrow.style.transform = `rotate(${(p.bearing + look).toFixed(2)}rad)`;
      setText(e.text, `${GLYPH[p.kind]} ${p.name} · ${formatDistance(p.dist)}`);
    }
  }
}
