import './viewer.css';
import { blobToPlanet, planetToBlob } from '../blob/planetBlob';
import { randomSeed } from '../core/random';
import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { generatePlanet, type PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS } from '../planetgen/landing';
import type { BlobInfo, BlobStore } from '../store/blobStore';
import { HttpBlobStore } from '../store/httpBlobStore';
import { MapView } from './mapView';
import { depthOf, DIFFICULTY_COLORS, hex, nearestArea, resourceOf, selectionPoint, TIER_NAMES, typeOf, type Selection } from './model';
import { PlanetTable } from './table';
import { View3D } from './view3d';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const store: BlobStore = new HttpBlobStore('/api/blobs');
let blobs: BlobInfo[] = [];
let planet: PlanetData | null = null;
let openId: string | null = null;
let selection: Selection = null;

function status(text: string, error = false): void {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('err', error);
}

const map = new MapView(
  $<HTMLCanvasElement>('map'),
  (h) => {
    $('readout').textContent = h
      ? `x ${h.x.toFixed(0)} m · z ${h.z.toFixed(0)} m · height ${h.height.toFixed(1)} m · slope ${h.slope.toFixed(0)}°${h.inside ? '' : ' · outside the survey area'}`
      : 'Move over the map';
  },
  (s) => pick(s, false),
);
const table = new PlanetTable($('table-panel'), (s) => pick(s, true));
const view3d = new View3D($('view-3d'));
view3d.onStatus = (f) => {
  const hud = $('fly-hud');
  hud.classList.toggle('under', f.underground);
  hud.textContent = `x ${f.x.toFixed(0)} · z ${f.z.toFixed(0)} · ${f.underground ? `inside the ground, ${(-f.above).toFixed(1)} m deep` : `${f.above.toFixed(0)} m above the ground`} · ${f.speed.toFixed(0)} m/s`;
  const t = $('fly-target');
  t.hidden = !f.target;
  if (f.target) t.textContent = `${f.target.name} · ${f.target.tier.toLowerCase()} · ${f.target.units} units · ${f.target.depth.toFixed(1)} m deep · ${f.target.dist.toFixed(0)} m away`;
};

function pick(s: Selection, centre: boolean): void {
  selection = s;
  map.select(s, centre);
  table.select(s);
  renderInspector();
}

// ---------- blob list ----------

async function refreshList(): Promise<void> {
  try {
    blobs = await store.list();
    renderList();
  } catch (err) {
    status(`Could not list blobs: ${err instanceof Error ? err.message : err}. Is the dev server running?`, true);
  }
}

function renderList(): void {
  const q = $<HTMLInputElement>('search').value.trim().toLowerCase();
  const list = $('blob-list');
  const shown = blobs.filter((b) => b.id.includes(q));
  list.innerHTML = shown.length
    ? shown
        .map((b) => {
          const typeId = b.id.split('-')[0] as PlanetTypeId;
          const name = PLANET_TYPES[typeId]?.name ?? typeId;
          return `<li><button type="button" data-id="${esc(b.id)}" class="${b.id === openId ? 'on' : ''}"><b>${esc(b.id)}</b><span>${esc(name)} · ${mb(b.size)}</span></button></li>`;
        })
        .join('')
    : `<li class="v-muted">${blobs.length ? 'No blobs match.' : 'No blobs yet. Generate one, or run "npm run gen".'}</li>`;
  list.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((b) => (b.onclick = () => void openBlob(b.dataset.id!)));
}

async function openBlob(id: string): Promise<void> {
  status(`Loading ${id}…`);
  try {
    const bytes = await store.get(id);
    if (!bytes) throw new Error('not found');
    show(await blobToPlanet(bytes), id, bytes.length);
    status('');
  } catch (err) {
    status(`Could not open ${id}: ${err instanceof Error ? err.message : err}`, true);
  }
}

function show(p: PlanetData, id: string | null, size: number): void {
  planet = p;
  openId = id;
  selection = null;
  view3d.close();
  $('panel-3d').hidden = true;
  $('empty').hidden = true;
  $('current').textContent = `${p.meta.id}.planet · ${p.meta.size / 1000} × ${p.meta.size / 1000} km · ${mb(size)}${id ? '' : ' · opened from file, not stored'}`;
  map.setPlanet(p);
  table.setPlanet(p);
  renderList();
  renderInspector();
}

// ---------- inspector ----------

function renderInspector(): void {
  const el = $('inspector');
  const p = planet;
  if (!p) {
    el.innerHTML = '<p class="v-muted">No planet open.</p>';
    return;
  }
  const type = typeOf(p);
  const s = p.meta.stats;
  const resources = [2, 1, 0]
    .map((tier) => {
      const def = resourceOf(p, { x: 0, y: 0, z: 0, resource: tier, tier: tier as 0 | 1 | 2, units: 0 });
      return `<div class="v-row"><span><span class="v-dot" style="background:${hex(def.color)}"></span>${esc(def.name)} <span class="v-muted">(${TIER_NAMES[tier].toLowerCase()})</span></span><span>${s.lumps[tier]} lumps</span></div>`;
    })
    .join('');
  const areas = p.meta.landingAreas
    .map((a) => `<div class="v-row"><span><span class="v-dot" style="background:${DIFFICULTY_COLORS[a.difficulty]}"></span>${esc(a.name)}</span><span class="v-muted">${DIFFICULTY_LABELS[a.difficulty]}</span></div>`)
    .join('');
  el.innerHTML = `
    <div><h2>${esc(type.name)}</h2><div class="v-muted">Seed ${p.meta.seed} · generator v${p.meta.generatorVersion}</div>
      <div class="v-muted">Generated ${new Date(p.meta.generatedAt).toLocaleString()}</div></div>
    <div class="v-stats">
      <div><small>Gravity</small><b>${type.gravity} m/s²</b></div>
      <div><small>Wind</small><b>${type.wind ? `up to ${type.wind}` : 'none'}</b></div>
      <div><small>Height range</small><b>${s.minHeight.toFixed(0)} to ${s.maxHeight.toFixed(0)} m</b></div>
      <div><small>Total value</small><b>${s.totalValue.toLocaleString()}</b></div>
    </div>
    <div><div class="v-label" style="margin-bottom:4px">Resources</div>${resources}</div>
    <div><div class="v-label" style="margin-bottom:4px">Landing areas</div>${areas}</div>
    ${selectionCard(p)}`;
  el.querySelector<HTMLButtonElement>('[data-3d]')?.addEventListener('click', open3d);
}

function selectionCard(p: PlanetData): string {
  if (!selection) return '<div class="v-muted">Click a lump or landing area on the map or in the table.</div>';
  if (selection.kind === 'ore') {
    const o = p.ore[selection.index];
    const res = resourceOf(p, o);
    const near = nearestArea(p, o.x, o.z);
    return `<div class="v-card"><div class="v-label">Selected lump #${selection.index}</div>
      <b>${esc(res.name)} · ${o.units} units</b><br>
      ${TIER_NAMES[o.tier]} · depth ${depthOf(p, o).toFixed(1)} m · value ${o.units * res.value}<br>
      Position ${o.x.toFixed(0)}, ${o.z.toFixed(0)}<br>
      ${near ? `Nearest landing area: ${esc(near.area.name)} (${DIFFICULTY_LABELS[near.area.difficulty].toLowerCase()}), ${near.dist.toFixed(0)} m` : ''}<br>
      <button type="button" data-3d>Open in 3D</button></div>`;
  }
  const id = selection.id;
  const a = p.meta.landingAreas.find((l) => l.id === id)!;
  const n = p.meta.stats.nearby[a.id];
  return `<div class="v-card"><div class="v-label">Selected landing area</div>
    <b>${esc(a.name)} · ${DIFFICULTY_LABELS[a.difficulty]}</b><br>
    Pad radius ${a.radius} m · height ${a.y.toFixed(1)} m<br>
    Slope around the pad ${p.heights.slopeDeg(a.x + a.radius + 10, a.z).toFixed(0)}°<br>
    Within 150 m: ${n[2]} rare, ${n[1]} uncommon, ${n[0]} common<br>
    <button type="button" data-3d>Open in 3D</button></div>`;
}

// ---------- 3D ----------

function open3d(): void {
  if (!planet) return;
  const pt = selectionPoint(planet, selection) ?? map.centre();
  $('panel-3d').hidden = false;
  $('title-3d').textContent = `Flying over ${planet.meta.id} · started at ${pt.x.toFixed(0)}, ${pt.z.toFixed(0)}`;
  view3d.open(planet, pt.x, pt.z, $<HTMLInputElement>('xray').checked);
}

// ---------- generate and drop ----------

async function generate(e: Event): Promise<void> {
  e.preventDefault();
  const typeId = ($<HTMLSelectElement>('gen-type').value || undefined) as PlanetTypeId | undefined;
  const seedText = $<HTMLInputElement>('gen-seed').value.trim();
  const seed = seedText ? Number(seedText) : randomSeed();
  if (!Number.isInteger(seed) || seed <= 0) return status('The seed must be a positive whole number.', true);
  status('Generating… (about 2 seconds)');
  await new Promise((r) => setTimeout(r, 30)); // let the status paint before the heavy work
  try {
    const p = generatePlanet(seed, typeId);
    const bytes = await planetToBlob(p);
    await store.put(p.meta.id, bytes);
    await refreshList();
    show(p, p.meta.id, bytes.length);
    status(`Generated and stored ${p.meta.id}.`);
  } catch (err) {
    status(`Generation failed: ${err instanceof Error ? err.message : err}`, true);
  }
}

async function openFile(file: File): Promise<void> {
  status(`Reading ${file.name}…`);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    show(await blobToPlanet(bytes), null, bytes.length);
    status('');
  } catch (err) {
    status(`Could not open ${file.name}: ${err instanceof Error ? err.message : err}`, true);
  }
}

// ---------- wiring ----------

function setTab(t: 'map' | 'table'): void {
  $('tab-map').classList.toggle('on', t === 'map');
  $('tab-table').classList.toggle('on', t === 'table');
  $('map-panel').hidden = t !== 'map';
  $('table-panel').hidden = t !== 'table';
}

$('tab-map').onclick = () => setTab('map');
$('tab-table').onclick = () => setTab('table');
$('search').oninput = renderList;
$('gen-form').onsubmit = (e) => void generate(e);
$('zoom-in').onclick = () => map.zoom(1.6);
$('zoom-out').onclick = () => map.zoom(1 / 1.6);
$('zoom-fit').onclick = () => map.fit();
$('open-3d').onclick = open3d;
$('close-3d').onclick = () => {
  view3d.close();
  $('panel-3d').hidden = true;
};
$<HTMLInputElement>('xray').onchange = (e) => view3d.setGhost((e.target as HTMLInputElement).checked);
for (const [id, key] of [['layer-shading', 'shading'], ['layer-areas', 'areas'], ['layer-ore', 'ore'], ['layer-slope', 'slope']] as const) {
  $<HTMLInputElement>(id).onchange = (e) => map.setLayers({ [key]: (e.target as HTMLInputElement).checked });
}
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('dragging');
});
window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
window.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const f = e.dataTransfer?.files[0];
  if (f) void openFile(f);
});

renderInspector();
void refreshList().then(() => {
  const want = new URLSearchParams(location.search).get('blob');
  if (want) void openBlob(want);
});
