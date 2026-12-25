import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS } from '../planetgen/landing';
import { DIFFICULTY_COLORS } from '../viewer/model';
import type { Area } from './groundSurvey';
import type { SiteInfo } from './journey';
import { dotAt, MAP_PX, terrainOf, zoneAt } from './zoneMap';

const TAU = Math.PI * 2;
/** m round a place whose steepest ground is told. */
const ROUND = 6;
const GREEN = '#4fd27a', AMBER = '#ffc24f', RED = '#ff8a8a';

/** What the map shows of your own on a planet: the bases, and lost ships. */
export interface DescentPlaces { sites: readonly SiteInfo[]; wrecks: readonly { x: number; z: number }[]; work?: readonly WorkPlace[] }
/** A marked place of work for others (contracts design), and a flat spot beside it to come down on. */
export interface WorkPlace { x: number; z: number; name: string; land: { x: number; z: number } }
const WORK = '#d79bff';

/** Wide areas on a map MAP_PX across, in an ore's colour. */
export function drawAreas(c: CanvasRenderingContext2D, areas: readonly Area[], size: number, colour: string, faint = false): void {
  c.save();
  for (const a of areas) {
    const d = dotAt(a, size, MAP_PX);
    c.beginPath();
    c.arc(d.x, d.y, (a.r * MAP_PX) / size, 0, TAU);
    c.fillStyle = c.strokeStyle = colour;
    c.globalAlpha = faint ? 0.12 : 0.3;
    c.fill();
    c.globalAlpha = faint ? 0.5 : 1;
    c.lineWidth = 2;
    c.setLineDash([7, 5]);
    c.stroke();
  }
  c.restore();
}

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

/** What is said of a chosen place. */
export interface PlaceWords { name: string; line: string; ground: string; colour: string }
export function placeWords(p: Pick<PlanetData, 'heights' | 'meta'>, own: DescentPlaces, at: { x: number; z: number }): PlaceWords {
  const same = (a: { x: number; z: number }) => a.x === at.x && a.z === at.z;
  const zone = p.meta.landingAreas.find(same), base = own.sites.find(same), work = own.work?.find((w) => same(w.land)), slope = steepest(p, at.x, at.z);
  const [ground, colour] = slope <= T.landing.maxSlope * 0.6 ? ['Flat ground', GREEN] : slope <= T.landing.maxSlope ? ['Sloping ground: look for a flat spot', AMBER] : ['Steep ground: find a flat spot near by', RED];
  return {
    name: work ? work.name : base ? (base.pieces ? 'Your base' : 'You were here') : zone ? zone.name : 'Open ground',
    line: work ? `Work for others · ${Math.round(Math.hypot(work.x - at.x, work.z - at.z))} m from the mark` : base ? (base.pieces ? `${base.pieces} thing${base.pieces === 1 ? '' : 's'} built` : 'What you left is still there') : zone ? `Landing zone · ${DIFFICULTY_LABELS[zone.difficulty]}` : '',
    ground, colour,
  };
}

/** Where the map starts: at your first base there, else the easiest landing zone nearest the middle. */
export function firstPlace(p: Pick<PlanetData, 'meta'>, own: DescentPlaces): { x: number; z: number } {
  if (own.work?.length) return { ...own.work[0].land };
  const c = p.meta.size / 2, far = (a: { x: number; z: number }) => Math.hypot(a.x - c, a.z - c);
  const s = own.sites.length ? own.sites.reduce((b, a) => (a.pieces > b.pieces ? a : b)) : [...p.meta.landingAreas].sort((a, b) => a.difficulty - b.difficulty || far(a) - far(b))[0];
  return { x: s.x, z: s.z };
}

/**
 * The planet from above (flight design): a click anywhere picks where to come down, and one on a base or a landing zone
 * picks its middle.
 */
export class DescentMap {
  onPick: (at: { x: number; z: number }) => void = () => {};
  at = { x: 0, z: 0 };
  private p: PlanetData | null = null;
  private own: DescentPlaces = { sites: [], wrecks: [] };

  constructor(private readonly canvas: HTMLCanvasElement) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(MAP_PX * dpr);
    canvas.style.cursor = 'crosshair';
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect(), k = r.width > 0 ? MAP_PX / r.width : 1;
      this.choose((e.clientX - r.left) * k, (e.clientY - r.top) * k);
    });
  }

  /** Where a survey says to begin looking (survey design), in the ore's colour; none clears them. */
  mark(areas: readonly Area[], colour = ''): void {
    this.areas = areas;
    this.colour = colour;
    this.draw();
  }
  private areas: readonly Area[] = [];
  private colour = '';

  /** Another planet, or null while it is read. */
  set(p: PlanetData | null, own: DescentPlaces): void {
    this.p = p;
    this.own = own;
    if (p) this.at = firstPlace(p, own);
    this.draw();
  }

  /** Picks the place at a point of the map, in its pixels. */
  choose(px: number, py: number): void {
    if (!this.p) return;
    const { size, landingAreas: zones } = this.p.meta, m = zoneAt(this.own.sites, size, MAP_PX, px, py), z = zoneAt(zones, size, MAP_PX, px, py);
    const work = this.own.work ?? [], k = zoneAt(work, size, MAP_PX, px, py);
    const on = k >= 0 ? work[k].land : m >= 0 ? this.own.sites[m] : z >= 0 ? zones[z] : placeAt(px, py, size);
    this.at = { x: on.x, z: on.z };
    this.draw();
    this.onPick(this.at);
  }

  private draw(): void {
    const c = this.canvas.getContext('2d');
    if (!c) return;
    const dpr = this.canvas.width / MAP_PX;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#0b0f16';
    c.fillRect(0, 0, MAP_PX, MAP_PX);
    if (!this.p) return;
    const { size, landingAreas: zones } = this.p.meta, t = terrainOf(this.p);
    if (t) c.drawImage(t, 0, 0, MAP_PX, MAP_PX);
    drawAreas(c, this.areas, size, this.colour);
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
      c.strokeStyle = RED;
      c.beginPath();
      c.moveTo(d.x - 5, d.y - 5);
      c.lineTo(d.x + 5, d.y + 5);
      c.moveTo(d.x + 5, d.y - 5);
      c.lineTo(d.x - 5, d.y + 5);
      c.stroke();
    }
    for (const m of this.own.sites) {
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
    for (const w of this.own.work ?? []) {
      const d = dotAt(w, size, MAP_PX);
      c.fillStyle = WORK;
      c.strokeStyle = '#10131d';
      c.beginPath();
      c.moveTo(d.x, d.y - 9);
      c.lineTo(d.x + 8, d.y);
      c.lineTo(d.x, d.y + 9);
      c.lineTo(d.x - 8, d.y);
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
