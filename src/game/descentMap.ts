import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_COLORS } from '../viewer/model';
import { dotAt, MAP_PX, terrainOf, zoneAt } from './zoneMap';

const TAU = Math.PI * 2;
/** m round a place whose steepest ground is told. */
const ROUND = 6;

/** What the map shows of the ship's own: the marks of its bases, and wrecks. */
export interface DescentPlaces { marks: readonly { x: number; z: number }[]; wrecks: readonly { x: number; z: number }[]; note: string }

/** A place on the map, m, from a point on it in pixels, kept a little inside the surveyed land. */
export function placeAt(px: number, py: number, size: number): { x: number; z: number } {
  const hold = (v: number) => Math.max(40, Math.min(size - 40, (v * size) / MAP_PX));
  return { x: hold(px), z: hold(py) };
}

/** The steepest ground within a few metres of a place, degrees. */
export function steepest(p: Pick<PlanetData, 'heights'>, x: number, z: number): number {
  let most = 0;
  for (let i = -ROUND; i <= ROUND; i += 3) for (let k = -ROUND; k <= ROUND; k += 3) most = Math.max(most, p.heights.slopeDeg(x + i, z + k));
  return most;
}

/**
 * Choosing where to come down (flight design, part 1): the planet from above; a click anywhere picks the place, and one
 * on a base or a landing zone picks its middle. It fills `host`, the page's menu layer.
 */
export class DescentMap {
  onChoose: (x: number, z: number) => void = () => {};
  onLeave: () => void = () => {};
  private at: { x: number; z: number };
  private readonly canvas: HTMLCanvasElement;
  private readonly name: HTMLElement;
  private readonly line: HTMLElement;

  constructor(host: HTMLElement, private readonly p: PlanetData, private readonly own: DescentPlaces) {
    const zones = p.meta.landingAreas, first = own.marks[0] ?? zones[0];
    this.at = { x: first.x, z: first.z };
    host.innerHTML = `<div class="panel wide"><h2>Up and away</h2><h3>Choose where to come down</h3>
      <div class="zones"><div class="zone-map"><canvas></canvas></div>
        <div class="zone-card"><b data-name></b><p data-line></p><p class="muted" data-note></p>
          <div class="list"><button type="button" data-go><b>Come down here</b></button></div></div></div>
      <button type="button" class="link" data-back>Back to the planets</button></div>`;
    host.hidden = false;
    const q = <E extends HTMLElement = HTMLElement>(s: string) => host.querySelector<E>(s)!;
    this.canvas = q<HTMLCanvasElement>('canvas');
    this.name = q('[data-name]');
    this.line = q('[data-line]');
    q('[data-note]').textContent = own.note;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = this.canvas.height = Math.round(MAP_PX * dpr);
    this.canvas.style.cursor = 'crosshair';
    this.canvas.addEventListener('click', (e) => {
      const r = this.canvas.getBoundingClientRect(), k = r.width > 0 ? MAP_PX / r.width : 1;
      this.choose((e.clientX - r.left) * k, (e.clientY - r.top) * k);
    });
    q<HTMLButtonElement>('[data-go]').onclick = () => this.onChoose(this.at.x, this.at.z);
    q<HTMLButtonElement>('[data-back]').onclick = () => this.onLeave();
    this.show();
  }

  /** Picks the place at a point of the map, in its pixels. */
  choose(px: number, py: number): void {
    const { size, landingAreas: zones } = this.p.meta, m = zoneAt(this.own.marks, size, MAP_PX, px, py), z = zoneAt(zones, size, MAP_PX, px, py);
    const on = m >= 0 ? this.own.marks[m] : z >= 0 ? zones[z] : placeAt(px, py, size);
    this.at = { x: on.x, z: on.z };
    this.show();
  }

  private show(): void {
    const { x, z } = this.at, same = (a: { x: number; z: number }) => a.x === x && a.z === z;
    const zone = this.p.meta.landingAreas.find(same), base = this.own.marks.some(same), slope = steepest(this.p, x, z);
    this.name.textContent = base ? 'Your base' : zone ? zone.name : 'Open ground';
    this.line.textContent = slope <= T.landing.maxSlope * 0.6 ? 'Flat ground' : slope <= T.landing.maxSlope ? 'Sloping ground: look for a flat spot' : 'Steep ground: you must find a flat spot near by';
    this.line.style.color = slope <= T.landing.maxSlope * 0.6 ? '#4fd27a' : slope <= T.landing.maxSlope ? '#ffc24f' : '#ff8a8a';
    this.draw();
  }

  private draw(): void {
    const c = this.canvas.getContext('2d');
    if (!c) return;
    const dpr = this.canvas.width / MAP_PX, { size, landingAreas: zones } = this.p.meta;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#0b0f16';
    c.fillRect(0, 0, MAP_PX, MAP_PX);
    const t = terrainOf(this.p);
    if (t) c.drawImage(t, 0, 0, MAP_PX, MAP_PX);
    c.lineWidth = 2;
    for (const a of zones) {
      const d = dotAt(a, size, MAP_PX);
      c.fillStyle = DIFFICULTY_COLORS[a.difficulty];
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.beginPath();
      c.arc(d.x, d.y, 6, 0, TAU);
      c.fill();
      c.stroke();
    }
    for (const w of this.own.wrecks) {
      const d = dotAt(w, size, MAP_PX);
      c.strokeStyle = '#ff8a8a';
      c.beginPath();
      c.moveTo(d.x - 5, d.y - 5);
      c.lineTo(d.x + 5, d.y + 5);
      c.moveTo(d.x + 5, d.y - 5);
      c.lineTo(d.x - 5, d.y + 5);
      c.stroke();
    }
    for (const m of this.own.marks) {
      // A little house.
      const d = dotAt(m, size, MAP_PX);
      c.fillStyle = '#7ff3ff';
      c.strokeStyle = '#10131d';
      c.beginPath();
      c.moveTo(d.x, d.y - 11);
      c.lineTo(d.x + 10, d.y - 1);
      c.lineTo(d.x + 7, d.y - 1);
      c.lineTo(d.x + 7, d.y + 8);
      c.lineTo(d.x - 7, d.y + 8);
      c.lineTo(d.x - 7, d.y - 1);
      c.lineTo(d.x - 10, d.y - 1);
      c.closePath();
      c.fill();
      c.stroke();
    }
    const d = dotAt(this.at, size, MAP_PX);
    c.strokeStyle = '#ffffff';
    c.beginPath();
    c.arc(d.x, d.y, 15, 0, TAU);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      c.moveTo(d.x + Math.cos(a) * 12, d.y + Math.sin(a) * 12);
      c.lineTo(d.x + Math.cos(a) * 21, d.y + Math.sin(a) * 21);
    }
    c.stroke();
  }
}
