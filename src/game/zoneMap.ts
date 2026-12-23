import { PLANET_TYPES } from '../data/planetTypes';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS, type LandingArea } from '../planetgen/landing';
import { shadeHeights } from '../viewer/mapRender';
import { DIFFICULTY_COLORS } from '../viewer/model';
import type { RunSummary } from '../voxel/store';

/** The map's side on screen, in CSS pixels. */
export const MAP_PX = 420;
/** A dot is hit within this many pixels of its middle. */
export const HIT_PX = 12;
/** A dot's radius in pixels; the chosen or hovered one is 3 px larger. */
const DOT_PX = 6;
const TAU = Math.PI * 2;

/** A zone's index held to the planet's zones (an address may name one past them). */
export function clampPad(count: number, pad: number): number {
  return Math.max(0, Math.min(count - 1, Math.round(pad) || 0));
}

/** A run whose last crew member is gone. */
export function runOver(run: RunSummary | undefined): boolean {
  return !!run && run.crewLeft !== null && run.crewLeft <= 0;
}

/** Where a zone's dot sits on a map `side` pixels across of a planet `size` metres across (x right, z down). */
export function dotAt(a: { x: number; z: number }, size: number, side: number): { x: number; y: number } {
  return { x: (a.x * side) / size, y: (a.z * side) / size };
}

/** The zone whose dot is nearest (px, py) within HIT_PX, or −1. */
export function zoneAt(areas: readonly { x: number; z: number }[], size: number, side: number, px: number, py: number): number {
  let best = -1, bestD = HIT_PX;
  areas.forEach((a, i) => {
    const d = dotAt(a, size, side), r = Math.hypot(d.x - px, d.y - py);
    if (r <= bestD) {
      bestD = r;
      best = i;
    }
  });
  return best;
}

/** The zone chosen first: the first with a living run, else the easiest nearest the middle (the old pad list's top). */
export function defaultZone(areas: readonly LandingArea[], size: number, runs: readonly RunSummary[]): number {
  const alive = runs.find((r) => r.crewLeft !== null && r.crewLeft > 0 && r.pad < areas.length);
  if (alive) return alive.pad;
  const c = size / 2, far = (a: LandingArea) => Math.hypot(a.x - c, a.z - c);
  let best = 0;
  areas.forEach((a, i) => {
    const b = areas[best];
    if (a.difficulty < b.difficulty || (a.difficulty === b.difficulty && far(a) < far(b))) best = i;
  });
  return best;
}

/** The card's words for a zone. */
export interface ZoneView {
  name: string;
  difficulty: string;
  color: string;
  /** One line on the zone's run. */
  line: string;
  /** The button's words. */
  action: string;
}

export function zoneView(a: LandingArea, run: RunSummary | undefined): ZoneView {
  const base = { name: a.name, difficulty: DIFFICULTY_LABELS[a.difficulty], color: DIFFICULTY_COLORS[a.difficulty] };
  if (!run) return { ...base, line: 'Nobody has landed here yet.', action: 'Land here' };
  if (run.crewLeft === null) return { ...base, line: 'The save here could not be read.', action: 'Continue here' };
  if (run.crewLeft <= 0) return { ...base, line: 'Your crew here is gone. The run is over.', action: 'Start again here' };
  return { ...base, line: `Your crew is here: ${run.crewLeft} left.`, action: 'Continue here' };
}

/** The last planet's terrain picture: the map is drawn from the planet's heights once per planet. */
let terrain: { id: string; canvas: HTMLCanvasElement } | null = null;

/** The planet from above, hill-shaded in its surface colours, about two picture pixels a map pixel. */
export function terrainOf(p: PlanetData): HTMLCanvasElement | null {
  if (terrain?.id === p.meta.id) return terrain.canvas;
  const step = Math.max(1, Math.ceil((p.heights.n - 1) / (MAP_PX * 2)));
  const r = shadeHeights(p.heights, PLANET_TYPES[p.meta.typeId].surface, step);
  const c = document.createElement('canvas');
  c.width = r.width;
  c.height = r.height;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.putImageData(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), 0, 0);
  terrain = { id: p.meta.id, canvas: c };
  return c;
}

/**
 * Choosing where to land (back and landing design, 4): the planet from above with its landing zones as dots coloured
 * by difficulty, rings on zones with a run (red with a cross when it is over), a label on hover, a click to choose, and
 * a card with the chosen zone and its button. It fills `host` (the page's menu layer).
 */
export class ZoneMap {
  onChoose: (pad: number) => void = () => {};
  onBack: () => void = () => {};
  private sel: number;
  private hovered = -1;
  private readonly canvas: HTMLCanvasElement;
  private readonly tip: HTMLElement;
  private readonly name: HTMLElement;
  private readonly diff: HTMLElement;
  private readonly line: HTMLElement;
  private readonly go: HTMLButtonElement;

  constructor(host: HTMLElement, private readonly p: PlanetData, private readonly runs: readonly RunSummary[], title: string, chosen?: number) {
    const { landingAreas: areas, size } = p.meta;
    this.sel = chosen !== undefined && chosen >= 0 && chosen < areas.length ? chosen : defaultZone(areas, size, runs);
    host.innerHTML = `<div class="panel wide"><h2><span data-title></span> <span class="muted" data-id></span></h2>
      <h3>Choose where to land</h3>
      <div class="zones">
        <div class="zone-map"><canvas></canvas><div class="zone-tip" hidden></div></div>
        <div class="zone-card"><b data-name></b><p data-diff></p><p class="muted" data-line></p>
          <div class="list"><button type="button" data-go><b></b></button></div></div>
      </div>
      <button type="button" class="link" data-back>Back to the planets</button></div>`;
    host.hidden = false;
    const q = <E extends HTMLElement = HTMLElement>(s: string) => host.querySelector<E>(s)!;
    q('[data-title]').textContent = title;
    q('[data-id]').textContent = p.meta.id;
    this.canvas = q<HTMLCanvasElement>('canvas');
    this.tip = q('.zone-tip');
    this.name = q('[data-name]');
    this.diff = q('[data-diff]');
    this.line = q('[data-line]');
    this.go = q<HTMLButtonElement>('[data-go]');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = this.canvas.height = Math.round(MAP_PX * dpr);
    const at = (e: MouseEvent): number => {
      const r = this.canvas.getBoundingClientRect(), k = r.width > 0 ? MAP_PX / r.width : 1;
      return zoneAt(areas, size, MAP_PX, (e.clientX - r.left) * k, (e.clientY - r.top) * k);
    };
    this.canvas.addEventListener('mousemove', (e) => this.hover(at(e)));
    this.canvas.addEventListener('mouseleave', () => this.hover(-1));
    this.canvas.addEventListener('click', (e) => {
      const i = at(e);
      if (i >= 0) this.select(i);
    });
    this.go.onclick = () => this.onChoose(this.sel);
    q<HTMLButtonElement>('[data-back]').onclick = () => this.onBack();
    this.card();
    this.draw();
  }

  selected(): number {
    return this.sel;
  }

  select(i: number): void {
    if (i < 0 || i >= this.p.meta.landingAreas.length) return;
    this.sel = i;
    this.card();
    this.draw();
  }

  /** Shows zone i's name and difficulty by its dot; −1 hides the label. */
  hover(i: number): void {
    const a = this.p.meta.landingAreas[i];
    this.hovered = a ? i : -1;
    if (!a) {
      this.tip.hidden = true;
      this.canvas.style.cursor = '';
    } else {
      const d = dotAt(a, this.p.meta.size, MAP_PX);
      this.tip.textContent = `${a.name} · ${DIFFICULTY_LABELS[a.difficulty]}`;
      this.tip.style.left = `${d.x + 12}px`;
      this.tip.style.top = `${d.y - 10}px`;
      this.tip.hidden = false;
      this.canvas.style.cursor = 'pointer';
    }
    this.draw();
  }

  private runOf(i: number): RunSummary | undefined {
    return this.runs.find((r) => r.pad === i);
  }

  private card(): void {
    const v = zoneView(this.p.meta.landingAreas[this.sel], this.runOf(this.sel));
    this.name.textContent = v.name;
    this.diff.textContent = v.difficulty;
    this.diff.style.color = v.color;
    this.line.textContent = v.line;
    this.go.querySelector('b')!.textContent = v.action;
  }

  private draw(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const dpr = this.canvas.width / MAP_PX;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(0, 0, MAP_PX, MAP_PX);
    const t = terrainOf(this.p);
    if (t) ctx.drawImage(t, 0, 0, MAP_PX, MAP_PX);
    const { landingAreas: areas, size } = this.p.meta;
    areas.forEach((a, i) => {
      const d = dotAt(a, size, MAP_PX), run = this.runOf(i), over = runOver(run);
      const big = i === this.sel || i === this.hovered, r = big ? DOT_PX + 3 : DOT_PX;
      if (run) {
        ctx.strokeStyle = over ? '#ff8a8a' : '#7ff3ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(d.x, d.y, r + 5, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = DIFFICULTY_COLORS[a.difficulty];
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = i === this.sel ? '#ffffff' : 'rgba(0, 0, 0, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (over) {
        ctx.strokeStyle = '#10131d';
        ctx.beginPath();
        ctx.moveTo(d.x - r * 0.6, d.y - r * 0.6);
        ctx.lineTo(d.x + r * 0.6, d.y + r * 0.6);
        ctx.moveTo(d.x + r * 0.6, d.y - r * 0.6);
        ctx.lineTo(d.x - r * 0.6, d.y + r * 0.6);
        ctx.stroke();
      }
    });
  }
}
