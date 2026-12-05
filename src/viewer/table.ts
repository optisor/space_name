import { formatTonnes } from '../core/format';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS } from '../planetgen/landing';
import { commoditiesOf, DIFFICULTY_COLORS, foundCommodities, hex, systemsHolding, TIER_NAMES, tierTonnes, type Selection } from './model';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Cell = string | number;
interface Row {
  sel: Selection;
  cells: Cell[];
  html: string[];
}
type Tab = 'areas' | 'resources';

/** Sortable tables of the landing areas and the planet's resources. Clicking a row selects a landing area. */
export class PlanetTable {
  private planet: PlanetData | null = null;
  private tab: Tab = 'areas';
  private sort = { col: 1, dir: 1 };
  private rows: Record<Tab, Row[]> = { areas: [], resources: [] };
  private selected: Selection = null;

  constructor(private root: HTMLElement, private onPick: (s: Selection) => void) {}

  setPlanet(p: PlanetData | null): void {
    this.planet = p;
    this.rows = { areas: [], resources: [] };
    if (p) {
      const near = p.meta.stats.nearby;
      const palette = commoditiesOf(p);
      this.rows.areas = p.meta.landingAreas.map((a) => {
        const n = tierTonnes(palette, near[a.id]);
        return {
          sel: { kind: 'area', id: a.id },
          cells: [a.name, a.difficulty, a.radius, a.x, a.z, a.y, n[2], n[1], n[0]],
          html: [
            a.name,
            `<span class="v-dot" style="background:${DIFFICULTY_COLORS[a.difficulty]}"></span>${DIFFICULTY_LABELS[a.difficulty]}`,
            `${a.radius} m`,
            a.x.toFixed(0),
            a.z.toFixed(0),
            `${a.y.toFixed(1)} m`,
            formatTonnes(n[2]),
            formatTonnes(n[1]),
            formatTonnes(n[0]),
          ],
        } satisfies Row;
      });
      // Commodities with 0 t are hidden: the palette is planned before the cells are filled.
      this.rows.resources = foundCommodities(p).map(({ d, i, tonnes }) => {
        const best = [...p.meta.landingAreas].sort((a, b) => (near[b.id][i] ?? 0) - (near[a.id][i] ?? 0))[0];
        const bestTonnes = best ? near[best.id][i] ?? 0 : 0;
        const total = tonnes;
        const found = systemsHolding(p, d.id).join(', ');
        return {
          sel: best && bestTonnes > 0 ? { kind: 'area', id: best.id } : null,
          cells: [d.name, d.tier, total, bestTonnes, found],
          html: [
            `<span class="v-dot" style="background:${hex(d.color)}"></span>${d.name}`,
            TIER_NAMES[d.tier],
            formatTonnes(total),
            best && bestTonnes > 0 ? `${best.name} · ${formatTonnes(bestTonnes)} within 150 m` : 'none near a landing area',
            esc(found),
          ],
        } satisfies Row;
      });
    }
    this.render();
  }

  select(s: Selection): void {
    this.selected = s;
    this.render();
  }

  private render(): void {
    const p = this.planet;
    if (!p) {
      this.root.innerHTML = '<p class="v-note">No planet open.</p>';
      return;
    }
    const isAreas = this.tab === 'areas';
    const headers: [string, number][] = isAreas
      ? [['Name', 0], ['Difficulty', 1], ['Pad', 2], ['X', 3], ['Z', 4], ['Height', 5], ['Rare near', 6], ['Uncommon near', 7], ['Common near', 8]]
      : [['Resource', 0], ['Tier', 1], ['On the planet', 2], ['Best landing area', 3], ['Found in', 4]];
    const { col, dir } = this.sort;
    const rows = [...this.rows[this.tab]].sort((a, b) => {
      const x = a.cells[col], y = b.cells[col];
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
    });
    const same = (s: Selection) => s !== null && JSON.stringify(s) === JSON.stringify(this.selected);
    this.root.innerHTML = `
      <div class="v-tabs">
        <button type="button" data-tab="areas" class="${isAreas ? 'on' : ''}">Landing areas (${p.meta.landingAreas.length})</button>
        <button type="button" data-tab="resources" class="${isAreas ? '' : 'on'}">Resources</button>
      </div>
      <table>
        <thead><tr>${headers.map(([h, c]) => `<th><button type="button" data-col="${c}">${h}${c === col ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead>
        <tbody>${rows.map((r, i) => `<tr data-i="${i}" class="${isAreas && same(r.sel) ? 'on' : ''}">${r.html.map((h) => `<td>${h}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      ${isAreas ? '' : '<p class="v-note">Ore tonnes are estimates from the 4 m volume. Click a resource to go to the landing area with the most of it nearby.</p>'}`;
    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => (b.onclick = () => {
      this.tab = b.dataset.tab as Tab;
      this.sort = this.tab === 'areas' ? { col: 1, dir: 1 } : { col: 1, dir: -1 };
      this.render();
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-col]').forEach((b) => (b.onclick = () => {
      const c = Number(b.dataset.col);
      this.sort = { col: c, dir: this.sort.col === c ? -this.sort.dir : 1 };
      this.render();
    }));
    this.root.querySelectorAll<HTMLTableRowElement>('tbody tr').forEach((tr) => (tr.onclick = () => {
      const r = rows[Number(tr.dataset.i)];
      if (!r.sel) return;
      this.selected = r.sel;
      this.onPick(r.sel);
      this.render();
    }));
  }
}
