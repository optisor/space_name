import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import { shadeHeights, slopeMask, type Raster } from './mapRender';
import { DIFFICULTY_COLORS, hex, resourceOf, selectionPoint, typeOf, type Selection } from './model';

export interface MapLayers {
  shading: boolean;
  areas: boolean;
  ore: boolean;
  slope: boolean;
}

export interface HoverInfo {
  x: number;
  z: number;
  height: number;
  slope: number;
  inside: boolean;
}

function toCanvas(r: Raster): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = r.width;
  c.height = r.height;
  c.getContext('2d')!.putImageData(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), 0, 0);
  return c;
}

/** Top-down map: hill-shaded height grid plus overlays, with drag to pan, wheel to zoom and click to pick. */
export class MapView {
  layers: MapLayers = { shading: true, areas: true, ore: true, slope: false };
  private planet: PlanetData | null = null;
  private base: HTMLCanvasElement | null = null;
  private slope: HTMLCanvasElement | null = null;
  private selection: Selection = null;
  /** Screen pixels per metre, and the screen position of world (0, 0). */
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private dpr = 1;
  private drag: { x: number; y: number; moved: boolean } | null = null;
  private ctx: CanvasRenderingContext2D;
  private queued = false;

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
    canvas.addEventListener('pointerleave', () => this.onHover(null));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      this.zoomAt((e.clientX - r.left) * this.dpr, (e.clientY - r.top) * this.dpr, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
  }

  setPlanet(p: PlanetData | null): void {
    this.planet = p;
    this.selection = null;
    this.slope = null;
    this.base = p ? toCanvas(shadeHeights(p.heights, typeOf(p).surface)) : null;
    this.fit();
  }

  setLayers(l: Partial<MapLayers>): void {
    Object.assign(this.layers, l);
    if (this.layers.slope && !this.slope && this.planet) this.slope = toCanvas(slopeMask(this.planet.heights, T.landing.maxSlope));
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
    const f = this.planet.heights;
    this.onHover({ x, z, height: f.height(x, z), slope: f.slopeDeg(x, z), inside: x >= 0 && z >= 0 && x <= f.size && z <= f.size });
  }

  private pick(e: PointerEvent): void {
    const p = this.planet;
    if (!p) return;
    const { x, z } = this.world(e);
    const tol = (9 * this.dpr) / this.scale;
    if (this.layers.areas) {
      for (const a of p.meta.landingAreas) if (Math.hypot(a.x - x, a.z - z) <= Math.max(a.radius, tol)) return this.choose({ kind: 'area', id: a.id });
    }
    if (this.layers.ore) {
      // Nearest lump within reach of the cursor, with rarer lumps winning close calls.
      let best = -1, bestScore = Infinity;
      p.ore.forEach((o, i) => {
        const d = Math.hypot(o.x - x, o.z - z);
        if (d > tol) return;
        const score = d - o.tier * tol * 0.3;
        if (score < bestScore) {
          best = i;
          bestScore = score;
        }
      });
      if (best >= 0) return this.choose({ kind: 'ore', index: best });
    }
    this.choose(null);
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
    const { ctx, canvas } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d111c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const p = this.planet;
    if (!p || !this.base) return;
    const size = p.meta.size;
    const sx = (x: number) => this.ox + x * this.scale, sy = (z: number) => this.oy + z * this.scale;
    ctx.imageSmoothingEnabled = this.scale / p.meta.spacing < 2;
    if (this.layers.shading) ctx.drawImage(this.base, sx(0), sy(0), size * this.scale, size * this.scale);
    else {
      ctx.fillStyle = '#1b2130';
      ctx.fillRect(sx(0), sy(0), size * this.scale, size * this.scale);
    }
    if (this.layers.slope && this.slope) ctx.drawImage(this.slope, sx(0), sy(0), size * this.scale, size * this.scale);
    ctx.strokeStyle = '#3a4560';
    ctx.lineWidth = this.dpr;
    ctx.strokeRect(sx(0), sy(0), size * this.scale, size * this.scale);

    if (this.layers.ore) {
      const zoom = this.scale / this.dpr;
      for (let tier = 0; tier <= 2; tier++) {
        const r = Math.max(tier === 2 ? 2.6 : 1.4, Math.min(6, zoom * (0.6 + tier * 0.3))) * this.dpr;
        let colour = '';
        for (const o of p.ore) {
          if (o.tier !== tier) continue;
          const x = sx(o.x), y = sy(o.z);
          if (x < -10 || y < -10 || x > canvas.width + 10 || y > canvas.height + 10) continue;
          const c = hex(resourceOf(p, o).color);
          if (c !== colour) ctx.fillStyle = colour = c;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
          if (tier === 2) {
            ctx.strokeStyle = '#0b0e17';
            ctx.lineWidth = this.dpr;
            ctx.stroke();
          }
        }
      }
    }

    if (this.layers.areas) {
      ctx.font = `${12 * this.dpr}px Inter, sans-serif`;
      for (const a of p.meta.landingAreas) {
        const x = sx(a.x), y = sy(a.z);
        const r = Math.max(7 * this.dpr, a.radius * this.scale);
        ctx.strokeStyle = DIFFICULTY_COLORS[a.difficulty];
        ctx.lineWidth = 2.5 * this.dpr;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(11,14,23,0.8)';
        const label = a.name;
        const w = ctx.measureText(label).width + 10 * this.dpr;
        ctx.fillRect(x + r + 4 * this.dpr, y - 9 * this.dpr, w, 18 * this.dpr);
        ctx.fillStyle = '#e6e9f2';
        ctx.fillText(label, x + r + 9 * this.dpr, y + 4 * this.dpr);
      }
    }

    const pt = selectionPoint(p, this.selection);
    if (pt) {
      const x = sx(pt.x), y = sy(pt.z), s = 11 * this.dpr;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * this.dpr;
      ctx.strokeRect(x - s, y - s, s * 2, s * 2);
    }

    // Scale bar
    const metres = [10, 25, 50, 100, 250, 500, 1000].find((m) => m * this.scale > 80 * this.dpr) ?? 1000;
    const bx = canvas.width - 20 * this.dpr - metres * this.scale, by = canvas.height - 64 * this.dpr;
    ctx.fillStyle = '#e6e9f2';
    ctx.fillRect(bx, by, metres * this.scale, 3 * this.dpr);
    ctx.font = `${11 * this.dpr}px Inter, sans-serif`;
    ctx.fillText(metres >= 1000 ? `${metres / 1000} km` : `${metres} m`, bx, by - 6 * this.dpr);
  }
}
