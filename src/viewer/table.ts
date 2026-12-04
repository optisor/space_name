import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS } from '../planetgen/landing';
import { depthOf, DIFFICULTY_COLORS, hex, nearestArea, resourceOf, TIER_NAMES, type Selection } from './model';

type Cell = string | number;
interface Row {
  sel: Selection;
  cells: Cell[];
  html: string[];
  tier?: number;
}

const MAX_ROWS = 400;

/** Sortable tables of every ore lump and every landing area. Clicking a row selects it. */
export class PlanetTable {
  private planet: PlanetData | null = null;
  private tab: 'ore' | 'areas' = 'ore';
  private tier: 'all' | 0 | 1 | 2 = 'all';
  private sort = { col: 2, dir: -1 };
  private oreRows: Row[] = [];
  private areaRows: Row[] = [];
  private selected: Selection = null;

  constructor(private root: HTMLElement, private onPick: (s: Selection) => void) {}

  setPlanet(p: PlanetData | null): void {
    this.planet = p;
    this.oreRows = [];
    this.areaRows = [];
    if (p) {
      this.oreRows = p.ore.map((o, i) => {
        const res = resourceOf(p, o);
        const near = nearestArea(p, o.x, o.z);
        const depth = depthOf(p, o);
        return {
          sel: { kind: 'ore', index: i },
          tier: o.tier,
          cells: [res.name, TIER_NAMES[o.tier], o.tier, o.units, depth, o.x, o.z, near ? near.dist : 0],
          html: [
            `<span class="v-dot" style="background:${hex(res.color)}"></span>${res.name}`,
            TIER_NAMES[o.tier],
            String(o.units),
            `${depth.toFixed(1)} m`,
            o.x.toFixed(0),
            o.z.toFixed(0),
            near ? `${near.area.name} · ${near.dist.toFixed(0)} m` : '–',
          ],
        } satisfies Row;
      });
      this.areaRows = p.meta.landingAreas.map((a) => {
        const n = p.meta.stats.nearby[a.id];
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
            String(n[2]),
            String(n[1]),
            String(n[0]),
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
    const isOre = this.tab === 'ore';
    // Ore columns sort by the hidden numeric tier instead of the tier name.
    const headers = isOre
      ? [['Resource', 0], ['Tier', 2], ['Units', 3], ['Depth', 4], ['X', 5], ['Z', 6], ['Nearest landing area', 7]]
      : [['Name', 0], ['Difficulty', 1], ['Pad', 2], ['X', 3], ['Z', 4], ['Height', 5], ['Rare near', 6], ['Uncommon near', 7], ['Common near', 8]];
    let rows = isOre ? this.oreRows : this.areaRows;
    if (isOre && this.tier !== 'all') rows = rows.filter((r) => r.tier === this.tier);
    const { col, dir } = this.sort;
    rows = [...rows].sort((a, b) => {
      const x = a.cells[col], y = b.cells[col];
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
    });
    const shown = rows.slice(0, MAX_ROWS);
    const same = (s: Selection) => JSON.stringify(s) === JSON.stringify(this.selected);
    this.root.innerHTML = `
      <div class="v-tabs">
        <button type="button" data-tab="ore" class="${isOre ? 'on' : ''}">Ore lumps (${p.ore.length})</button>
        <button type="button" data-tab="areas" class="${isOre ? '' : 'on'}">Landing areas (${p.meta.landingAreas.length})</button>
        ${isOre ? `<label style="margin-left:16px">Tier <select data-tier>
          <option value="all">All</option><option value="2">Rare</option><option value="1">Uncommon</option><option value="0">Common</option>
        </select></label>` : ''}
      </div>
      <table>
        <thead><tr>${headers.map(([h, c]) => `<th><button type="button" data-col="${c}">${h}${c === col ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead>
        <tbody>${shown.map((r, i) => `<tr data-i="${i}" class="${same(r.sel) ? 'on' : ''}">${r.html.map((h) => `<td>${h}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      ${rows.length > MAX_ROWS ? `<p class="v-note">Showing ${MAX_ROWS} of ${rows.length}. Sort or filter to see others.</p>` : ''}`;
    const tierSel = this.root.querySelector<HTMLSelectElement>('[data-tier]');
    if (tierSel) {
      tierSel.value = String(this.tier);
      tierSel.onchange = () => {
        this.tier = tierSel.value === 'all' ? 'all' : (Number(tierSel.value) as 0 | 1 | 2);
        this.render();
      };
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => (b.onclick = () => {
      this.tab = b.dataset.tab as 'ore' | 'areas';
      this.sort = { col: this.tab === 'ore' ? 2 : 1, dir: this.tab === 'ore' ? -1 : 1 };
      this.render();
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-col]').forEach((b) => (b.onclick = () => {
      const c = Number(b.dataset.col);
      this.sort = { col: c, dir: this.sort.col === c ? -this.sort.dir : 1 };
      this.render();
    }));
    this.root.querySelectorAll<HTMLTableRowElement>('tbody tr').forEach((tr) => (tr.onclick = () => {
      const r = shown[Number(tr.dataset.i)];
      this.selected = r.sel;
      this.onPick(r.sel);
      this.render();
    }));
  }
}
