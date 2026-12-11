import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import type { SectionLine } from './geoRender';
import { landformNameAt, outline } from './landformMap';
import { shadeHeights, slopeMask, type Raster } from './mapRender';
import { DIFFICULTY_COLORS, selectionPoint, typeOf, type Selection } from './model';

export interface MapLayers {
  shading: boolean;
  areas: boolean;
  ore: boolean;
  geology: boolean;
  alteration: boolean;
  slope: boolean;
  landforms: boolean;
  edits: boolean;
}

export interface HoverInfo {
  x: number;
  z: number;
  height: number;
  slope: number;
  inside: boolean;
  landform: string | null;
}

export function rasterCanvas(r: Raster): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = r.width;
  c.height = r.height;
  c.getContext('2d')!.putImageData(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), 0, 0);
  return c;
}

/**
 * Top-down map: hill-shaded heights or a depth slice, geology and ore overlays, landing areas and a section line.
 * Drag to pan, wheel to zoom, click to pick (or, in line mode, to set the ends of the section line).
 */
export class MapView {
  layers: MapLayers = { shading: true, areas: true, ore: true, geology: false, alteration: false, slope: false, landforms: false, edits: true };
  onLine: (l: SectionLine) => void = () => {};
  private planet: PlanetData | null = null;
  private base: HTMLCanvasElement | null = null;
  private slope: HTMLCanvasElement | null = null;
  private oreLayer: HTMLCanvasElement | null = null;
  private geoLayer: HTMLCanvasElement | null = null;
  private altLayer: HTMLCanvasElement | null = null;
  private slice: HTMLCanvasElement | null = null;
  private selection: Selection = null;
  private lineMode = false;
  private line: SectionLine | null = null;
  private lineStart: { x: number; z: number } | null = null;
  private cursor: { x: number; z: number } | null = null;
  /** Screen pixels per metre, and the screen position of world (0, 0). */
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private dpr = 1;
  private drag: { x: number; y: number; moved: boolean } | null = null;
  private ctx: CanvasRenderingContext2D;
  private queued = false;
  private edits: { x: number; z: number }[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private onHover: (h: HoverInfo | null) => void,
    private onSelect: (s: Selection) => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.drag = { x: e.clientX, y: e.clientY, moved: false };
      canvas.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.drag) {
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) this.drag.moved = true;
        if (this.drag.moved) {
          this.ox += dx * this.dpr;
          this.oy += dy * this.dpr;
          this.drag.x = e.clientX;
          this.drag.y = e.clientY;
          this.draw();
        }
      }
      this.hover(e);
    });
    canvas.addEventListener('pointerup', (e) => {
      const click = this.drag && !this.drag.moved;
      this.drag = null;
      canvas.classList.remove('dragging');
      if (click) this.pick(e);
    });
    canvas.addEventListener('pointerleave', () => {
      this.cursor = null;
      this.onHover(null);
      if (this.lineStart) this.draw();
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      this.zoomAt((e.clientX - r.left) * this.dpr, (e.clientY - r.top) * this.dpr, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
  }

  setPlanet(p: PlanetData | null): void {
    this.planet = p;
    this.selection = null;
    this.slope = this.oreLayer = this.geoLayer = this.altLayer = this.slice = null;
    this.line = this.lineStart = null;
    this.base = p ? rasterCanvas(shadeHeights(p.heights, typeOf(p).surface)) : null;
    this.fit();
  }

  /** Per-column rasters covering the volume grid: richest ore and bedrock geology. */
  setOverlays(o: { ore: HTMLCanvasElement | null; geology: HTMLCanvasElement | null; alteration: HTMLCanvasElement | null }): void {
    this.oreLayer = o.ore;
    this.geoLayer = o.geology;
    this.altLayer = o.alteration;
    this.draw();
  }

  /** A depth slice drawn instead of the hill shading and overlays; null to go back to the surface map. */
  setSlice(c: HTMLCanvasElement | null): void {
    this.slice = c;
    this.draw();
  }

  setLine(l: SectionLine | null): void {
    this.line = l;
    this.lineStart = null;
    this.draw();
  }

  setLineMode(on: boolean): void {
    this.lineMode = on;
    this.lineStart = null;
    this.canvas.classList.toggle('line', on);
    this.draw();
  }

  /** Centres of dug columns, drawn by the Player edits layer. */
  setEdits(points: { x: number; z: number }[]): void {
    this.edits = points;
    this.draw();
  }

  setLayers(l: Partial<MapLayers>): void {
    Object.assign(this.layers, l);
    if (this.layers.slope && !this.slope && this.planet) this.slope = rasterCanvas(slopeMask(this.planet.heights, T.landing.maxSlope));
    this.draw();
  }

  select(s: Selection, centre = false): void {
    this.selection = s;
    const pt = this.planet ? selectionPoint(this.planet, s) : null;
    if (centre && pt) {
      if (this.scale < 1.5 * this.dpr) this.scale = 1.5 * this.dpr;
      this.ox = this.canvas.width / 2 - pt.x * this.scale;
      this.oy = this.canvas.height / 2 - pt.z * this.scale;
    }
    this.draw();
  }

  fit(): void {
    const size = this.planet?.meta.size ?? 4000;
    const s = Math.min(this.canvas.width, this.canvas.height) / size;
    this.scale = s * 0.95;
    this.ox = (this.canvas.width - size * this.scale) / 2;
    this.oy = (this.canvas.height - size * this.scale) / 2;
    this.draw();
  }

  zoom(factor: number): void {
    this.zoomAt(this.canvas.width / 2, this.canvas.height / 2, factor);
  }

  /** World point at the centre of the view. */
  centre(): { x: number; z: number } {
    return { x: (this.canvas.width / 2 - this.ox) / this.scale, z: (this.canvas.height / 2 - this.oy) / this.scale };
  }

  private zoomAt(sx: number, sy: number, factor: number): void {
    const size = this.planet?.meta.size ?? 4000;
    const min = (Math.min(this.canvas.width, this.canvas.height) / size) * 0.5;
    const next = Math.max(min, Math.min(16 * this.dpr, this.scale * factor));
    const wx = (sx - this.ox) / this.scale, wz = (sy - this.oy) / this.scale;
    this.scale = next;
    this.ox = sx - wx * next;
    this.oy = sy - wz * next;
    this.draw();
  }

  private resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    const w = Math.round(this.canvas.clientWidth * this.dpr), h = Math.round(this.canvas.clientHeight * this.dpr);
    if (w === this.canvas.width && h === this.canvas.height) return;
    const first = this.canvas.width === 300 && this.canvas.height === 150;
    this.canvas.width = w;
    this.canvas.height = h;
    if (first || !this.planet) this.fit();
    else this.draw();
  }

  private world(e: PointerEvent): { x: number; z: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * this.dpr - this.ox) / this.scale, z: ((e.clientY - r.top) * this.dpr - this.oy) / this.scale };
  }

  private hover(e: PointerEvent): void {
    if (!this.planet) return;
    const { x, z } = this.world(e);
    this.cursor = { x, z };
    if (this.lineStart) this.draw();
    const f = this.planet.heights;
    this.onHover({ x, z, height: f.height(x, z), slope: f.slopeDeg(x, z), inside: x >= 0 && z >= 0 && x <= f.size && z <= f.size, landform: landformNameAt(this.planet.meta.geology, x, z) });
  }

  private pick(e: PointerEvent): void {
    const p = this.planet;
    if (!p) return;
    const { x, z } = this.world(e);
    if (this.lineMode) {
      if (!this.lineStart) {
        this.lineStart = { x, z };
        this.line = null;
      } else {
        const l = { ax: this.lineStart.x, az: this.lineStart.z, bx: x, bz: z };
        this.lineStart = null;
        this.line = l;
        this.onLine(l);
      }
      this.draw();
      return;
    }
    const tol = (9 * this.dpr) / this.scale;
    if (this.layers.areas) {
      for (const a of p.meta.landingAreas) if (Math.hypot(a.x - x, a.z - z) <= Math.max(a.radius, tol)) return this.choose({ kind: 'area', id: a.id });
    }
    const inside = x >= 0 && z >= 0 && x <= p.meta.size && z <= p.meta.size;
    this.choose(inside ? { kind: 'point', x, z } : null);
  }

  private choose(s: Selection): void {
    this.select(s);
    this.onSelect(s);
  }

  draw(): void {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.render();
    });
  }

  private render(): void {
    const { ctx, canvas, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d111c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const p = this.planet;
    if (!p || !this.base) return;
    const size = p.meta.size;
    const grid = p.meta.geology.grid;
    const vs = grid.nx * grid.cell; // metres covered by the per-column rasters
    const sx = (x: number) => this.ox + x * this.scale, sy = (z: number) => this.oy + z * this.scale;
    const smooth = this.scale / p.meta.spacing < 2;

    ctx.imageSmoothingEnabled = smooth;
    if (this.slice) {
      ctx.imageSmoothingEnabled = this.scale / grid.cell < 2;
      ctx.drawImage(this.slice, sx(0), sy(0), vs * this.scale, vs * this.scale);
    } else {
      if (this.layers.shading) ctx.drawImage(this.base, sx(0), sy(0), size * this.scale, size * this.scale);
      else {
        ctx.fillStyle = '#1b2130';
        ctx.fillRect(sx(0), sy(0), size * this.scale, size * this.scale);
      }
      ctx.imageSmoothingEnabled = this.scale / grid.cell < 2;
      if (this.layers.geology && this.geoLayer) {
        ctx.globalAlpha = 0.85;
        ctx.drawImage(this.geoLayer, sx(0), sy(0), vs * this.scale, vs * this.scale);
        ctx.globalAlpha = 1;
      }
      if (this.layers.alteration && this.altLayer) {
        ctx.globalAlpha = 0.85;
        ctx.drawImage(this.altLayer, sx(0), sy(0), vs * this.scale, vs * this.scale);
        ctx.globalAlpha = 1;
      }
      if (this.layers.ore && this.oreLayer) ctx.drawImage(this.oreLayer, sx(0), sy(0), vs * this.scale, vs * this.scale);
      ctx.imageSmoothingEnabled = smooth;
      if (this.layers.slope && this.slope) ctx.drawImage(this.slope, sx(0), sy(0), size * this.scale, size * this.scale);
    }
    ctx.strokeStyle = '#3a4560';
    ctx.lineWidth = dpr;
    ctx.strokeRect(sx(0), sy(0), size * this.scale, size * this.scale);

    if (this.layers.landforms) {
      ctx.font = `${11 * dpr}px Inter, sans-serif`;
      for (const l of p.meta.geology.landforms) {
        const o = outline(l);
        ctx.strokeStyle = o.color;
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        if (o.shape === 'circle') ctx.arc(sx(o.x), sy(o.z), o.radius * this.scale, 0, Math.PI * 2);
        else
          for (let i = 0; i < o.points.length; i += 2) {
            if (i === 0) ctx.moveTo(sx(o.points[i]), sy(o.points[i + 1]));
            else ctx.lineTo(sx(o.points[i]), sy(o.points[i + 1]));
          }
        if (o.shape === 'path') {
          // Translucent band as wide as the channel, then a thin centre line.
          ctx.globalAlpha = 0.3;
          ctx.lineWidth = Math.max(2 * dpr, o.width * 2 * this.scale);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1.5 * dpr;
        }
        ctx.stroke();
        if (o.shape === 'line' || o.radius * this.scale > 14 * dpr || o.shape === 'path') {
          ctx.fillStyle = o.color;
          ctx.fillText(o.name, sx(o.x) + 4 * dpr, sy(o.z) - 4 * dpr);
        }
      }
    }
    if (this.layers.edits && this.edits.length) {
      ctx.strokeStyle = '#ff8c42';
      ctx.fillStyle = 'rgba(255, 140, 66, 0.25)';
      ctx.lineWidth = 1.5 * dpr;
      for (const e of this.edits) {
        ctx.beginPath();
        ctx.arc(sx(e.x), sy(e.z), Math.max(4 * dpr, T.voxel.editMarker * this.scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (this.layers.areas) {
      ctx.font = `${12 * dpr}px Inter, sans-serif`;
      for (const a of p.meta.landingAreas) {
        const x = sx(a.x), y = sy(a.z);
        const r = Math.max(7 * dpr, a.radius * this.scale);
        ctx.strokeStyle = DIFFICULTY_COLORS[a.difficulty];
        ctx.lineWidth = 2.5 * dpr;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(11,14,23,0.8)';
        const w = ctx.measureText(a.name).width + 10 * dpr;
        ctx.fillRect(x + r + 4 * dpr, y - 9 * dpr, w, 18 * dpr);
        ctx.fillStyle = '#e6e9f2';
        ctx.fillText(a.name, x + r + 9 * dpr, y + 4 * dpr);
      }
    }

    const end = this.line ? { x: this.line.bx, z: this.line.bz } : this.lineStart ? this.cursor : null;
    const start = this.line ? { x: this.line.ax, z: this.line.az } : this.lineStart;
    if (start) {
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 2 * dpr;
      ctx.setLineDash(this.line ? [] : [6 * dpr, 5 * dpr]);
      if (end) {
        ctx.beginPath();
        ctx.moveTo(sx(start.x), sy(start.z));
        ctx.lineTo(sx(end.x), sy(end.z));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.font = `600 ${12 * dpr}px Inter, sans-serif`;
      for (const [pt, label] of [[start, 'A'], [this.line ? end : null, 'B']] as const) {
        if (!pt) continue;
        ctx.beginPath();
        ctx.arc(sx(pt.x), sy(pt.z), 4 * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(label, sx(pt.x) + 7 * dpr, sy(pt.z) - 7 * dpr);
      }
    }

    const pt = selectionPoint(p, this.selection);
    if (pt) {
      const x = sx(pt.x), y = sy(pt.z), s = 11 * dpr;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * dpr;
      if (this.selection?.kind === 'point') {
        ctx.beginPath();
        ctx.moveTo(x - s, y);
        ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s);
        ctx.lineTo(x, y + s);
        ctx.stroke();
      } else ctx.strokeRect(x - s, y - s, s * 2, s * 2);
    }

    // Scale bar
    const metres = [10, 25, 50, 100, 250, 500, 1000].find((m) => m * this.scale > 80 * dpr) ?? 1000;
    const bx = canvas.width - 20 * dpr - metres * this.scale, by = canvas.height - 64 * dpr;
    ctx.fillStyle = '#e6e9f2';
    ctx.fillRect(bx, by, metres * this.scale, 3 * dpr);
    ctx.font = `${11 * dpr}px Inter, sans-serif`;
    ctx.fillText(metres >= 1000 ? `${metres / 1000} km` : `${metres} m`, bx, by - 6 * dpr);
  }
}
