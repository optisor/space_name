import { el, setText } from './dom';

const NS = 'http://www.w3.org/2000/svg';
const node = (name: string, parent: Element, attrs: Record<string, string | number>): SVGElement => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.appendChild(e);
  return e;
};

/** A gauge on the glass: 0 to 1, what is written over it, and how it stands. */
export interface Reading { share: number; text: string; state: '' | 'low' | 'locked' | 'heavy' | 'hidden' }
export type GaugeId = 'air' | 'jet' | 'dose' | 'load' | 'laser';
const NAMES: Readonly<Record<GaugeId, string>> = { air: 'Air', jet: 'Jet', dose: 'Radiation', load: 'Load', laser: 'Laser' };

/**
 * One side's gauges, bent as the glass is (helmet design): each an arc that stands up along the edge, its name under it
 * and its reading over it. The first of `ids` is the outermost.
 */
export class GlassGauges {
  private readonly parts = new Map<GaugeId, { root: SVGElement; fill: SVGElement; text: SVGElement; was: string }>();
  readonly root: HTMLElement;

  constructor(parent: HTMLElement, side: 'left' | 'right', ids: readonly GaugeId[]) {
    this.root = el('div', `glass-gauges ${side}`, parent);
    const svg = node('svg', this.root, { viewBox: '0 0 230 400' }), m = side === 'left' ? 1 : -1, x0 = side === 'left' ? 0 : 230;
    ids.forEach((id, i) => {
      const g = node('g', svg, { class: `gauge ${id}` }), x = (v: number) => x0 + m * v, at = 26 + i * 82, bend = 22 - i * 6;
      const d = `M ${x(at + bend)} 350 Q ${x(at - bend)} 200 ${x(at + bend)} 50`;
      node('path', g, { class: 'track', d });
      const fill = node('path', g, { class: 'fill', d, pathLength: 100, 'stroke-dasharray': '100 200' });
      for (let k = 0; k <= 4; k++) {
        const t = k / 4, bx = at + bend - 4 * bend * t * (1 - t);
        node('path', g, { class: 'tick', d: `M ${x(bx + 9)} ${350 - 300 * t} h ${m * 6}` });
      }
      const text = node('text', g, { x: x(at + bend), y: 34, 'text-anchor': 'middle' });
      node('text', g, { class: 'name', x: x(at + bend), y: 376, 'text-anchor': 'middle' }).textContent = NAMES[id];
      this.parts.set(id, { root: g, fill, text, was: '' });
    });
  }

  set(id: GaugeId, r: Reading): void {
    const p = this.parts.get(id);
    if (!p) return;
    const share = Math.round(Math.max(0, Math.min(1, r.share)) * 200) / 2, sig = `${share}|${r.state}`;
    setText(p.text as unknown as HTMLElement, r.text);
    if (sig === p.was) return;
    p.was = sig;
    p.fill.setAttribute('stroke-dasharray', `${share} 200`);
    p.root.setAttribute('class', `gauge ${id}${r.state ? ` ${r.state}` : ''}`);
  }
}
