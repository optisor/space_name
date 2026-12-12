import './viewer.css';
import { blobToPlanet } from '../blob/planetBlob';
import { formatTonnes, formatVolume } from '../core/format';
import { randomSeed } from '../core/random';
import { resource } from '../data/resources';
import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { material } from '../geology/materials';
import type { CellStory } from '../geology/hints';
import { faultCount } from '../geology/structure';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS } from '../planetgen/landing';
import type { BlobInfo, BlobStore } from '../store/blobStore';
import { HttpBlobStore } from '../store/httpBlobStore';
import type { GenMessage } from './genWorker';
import { KIND_COLORS, landformSummary } from './landformMap';
import {
  alterationMap, bedrockMap, collectOreCells, columnLog, describeCell, oreOverview, renderDepthSlice, renderSection,
  type SectionLine, type SliceMode,
} from './geoRender';
import { MapView, rasterCanvas } from './mapView';
import { commoditiesOf, depositSystems, DIFFICULTY_COLORS, foundCommodities, hex, nearestArea, selectionPoint, TIER_NAMES, tierTonnes, typeOf, type Selection } from './model';
import { PlanetTable } from './table';
import { loadQuality, type Quality } from '../render/quality';
import { View3D, type DigTool } from './view3d';
import { editPoints, reportLines } from './digReport';
import { stockRows } from './blockUi';
import { BlockGrids } from '../voxel/blocks';
import { BlockDamage } from '../voxel/damage';
import { Stock } from '../voxel/stock';
import { DigStore, openIdbKv } from '../voxel/store';
import { SaveQueue } from '../voxel/saveQueue';
import { TUNING as T } from '../data/tuning';

type Tab = 'map' | 'section' | 'slice' | 'table';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;
const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

const store: BlobStore = new HttpBlobStore('/api/blobs');
let blobs: BlobInfo[] = [];
let planet: PlanetData | null = null;
let openId: string | null = null;
let selection: Selection = null;
let tab: Tab = 'map';
/** True once every tile of the open planet is unpacked. */
let geoReady = false;
let loadToken = 0;
let mode: SliceMode = 'rock';
let sliceDepth = 52;
let line: SectionLine | null = null;
let section: { canvas: HTMLCanvasElement; length: number; samples: number } | null = null;
let worker: Worker | null = null;
/** The open planet's blob, for the voxel worker, its block grids (the Player edits layer), the player's stock and block damage. */
let planetBytes: Uint8Array | null = null;
let blocks = new BlockGrids();
let stock = new Stock();
let damage = new BlockDamage();
/** The planet whose saved stock could not be read: its stock is not saved, so an empty one never overwrites it. */
let stockUnread: string | null = null;
/** The same for block damage. */
let damageUnread: string | null = null;
const digStore: Promise<DigStore | null> = openIdbKv(undefined, T.voxel.idbOpenTimeoutMs).then((kv) => (kv ? new DigStore(kv) : null));
/** Counts the planets shown; a saved-digs load is dropped only when another planet has been shown since. */
let showSeq = 0;
/** Resolves once the open planet's saved digs are loaded; opening 3D waits for it. */
let digsReady: Promise<void> = Promise.resolve();
let toldNoSave = false;
const saves = new SaveQueue(digStore, {
  delayMs: T.voxel.saveDelayMs,
  maxWaitMs: T.voxel.saveMaxWaitMs,
  onNoSave: (err) => {
    if (err) console.warn(`Could not save digs: ${errText(err)}`);
    tellNoSave();
  },
});

function status(text: string, error = false): void {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('err', error);
}

/** A message over the map and the 3D view, with buttons that close it. */
function digNote(text: string, buttons: [string, () => void][]): void {
  const el = $('dig-note');
  el.innerHTML = `<span>${esc(text)}</span>`;
  for (const [label, act] of buttons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = () => {
      el.hidden = true;
      act();
    };
    el.appendChild(b);
  }
  el.hidden = false;
}

function tellNoSave(): void {
  if (toldNoSave) return;
  toldNoSave = true;
  digNote('Digging works, but this browser cannot save it: storage is not available here.', [['OK', () => {}]]);
}

async function loadDigs(p: PlanetData, into: BlockGrids, seq: number): Promise<void> {
  const ds = await digStore;
  if (!ds || seq !== showSeq) return;
  let stockRead = false, damageRead = false;
  try {
    // Never read while an earlier write is still landing. A write that failed while we waited puts its grids back;
    // drain waits for those too, on their backoff (a store that keeps failing gives up after its retries).
    await saves.drain();
    const r = await ds.load(p.meta.id, p.meta.generatorVersion);
    if (seq !== showSeq) return;
    for (const k of r.grids.keys()) into.put(k, r.grids.chunk(k)!);
    map.setEdits(editPoints(into));
    // A stock write still landing (this planet, shown again) is read back, not an older copy.
    await stockSave.flush();
    const saved = await ds.loadStock(p.meta.id);
    if (seq !== showSeq) return;
    stock = saved;
    stockRead = true;
    if (stockUnread === p.meta.id) stockUnread = null;
    // Block damage likewise: a write still landing is read back.
    await damageSave.flush();
    const worn = await ds.loadDamage(p.meta.id, p.meta.generatorVersion);
    if (seq !== showSeq) return;
    damage = worn;
    damageRead = true;
    if (damageUnread === p.meta.id) damageUnread = null;
    if (r.corrupt.length) console.warn(`Skipped ${r.corrupt.length} damaged saved dig chunks: ${r.corrupt.join(', ')}`);
    if (r.stale)
      digNote(`${r.stale} dug chunks saved under an older version of this planet or of digging are set aside and not shown.`, [
        ['Clear them', () => void ds.clearStale(p.meta.id, p.meta.generatorVersion).then((n) => status(`Cleared ${n} old dug chunks.`), (err) => status(`Could not clear old digs: ${errText(err)}`, true))],
        ['Keep them', () => {}],
      ]);
  } catch (err) {
    console.warn(`Could not load saved digs: ${errText(err)}`);
    if (!stockRead && seq === showSeq) {
      stockUnread = p.meta.id;
      digNote('Your saved stock for this planet could not be read, so it is not saved this time (the saved one is kept).', [['OK', () => {}]]);
    }
    if (!damageRead && seq === showSeq) damageUnread = p.meta.id;
  }
}

function queueSave(keys: string[]): void {
  const p = planet;
  if (p) saves.queue(p.meta.id, p.meta.generatorVersion, blocks, keys);
}

/**
 * A planet's value saved whole (the stock, the block damage): a moment after it last changed, and no later than
 * saveMaxWaitMs after the first change, as block grids are saved; a store that is missing or failing is told once, as
 * for blocks. `queue` takes the planet and the value; `flush` writes a waiting value now and resolves when it and
 * every earlier write are done (a load waits for it).
 */
function laterSave<V>(what: string, write: (ds: DigStore, id: string, version: number, value: V) => Promise<void>) {
  let pending: { id: string; version: number; value: V; since: number; timer: ReturnType<typeof setTimeout> } | null = null;
  let writes: Promise<void> = Promise.resolve();
  const flush = (): Promise<void> => {
    const t = pending;
    if (t) {
      clearTimeout(t.timer);
      pending = null;
      writes = writes.then(async () => {
        try {
          const ds = await digStore;
          if (ds) await write(ds, t.id, t.version, t.value);
          else tellNoSave();
        } catch (err) {
          console.warn(`Could not save ${what}: ${errText(err)}`);
          tellNoSave();
        }
      });
    }
    return writes;
  };
  const queue = (p: PlanetData, value: V): void => {
    if (pending && (pending.value !== value || pending.id !== p.meta.id)) void flush();
    const now = Date.now(), since = pending?.since ?? now;
    if (pending) clearTimeout(pending.timer);
    const wait = Math.max(0, Math.min(T.voxel.saveDelayMs, since + T.voxel.saveMaxWaitMs - now));
    pending = { id: p.meta.id, version: p.meta.generatorVersion, value, since, timer: setTimeout(() => void flush(), wait) };
  };
  return { queue, flush };
}

const stockSave = laterSave<Stock>('the stock', (ds, id, _version, s) => ds.saveStock(id, s));
const damageSave = laterSave<BlockDamage>('block damage', (ds, id, version, d) => ds.saveDamage(id, version, d));

function queueStockSave(): void {
  const p = planet;
  if (p && stockUnread !== p.meta.id) stockSave.queue(p, stock);
}

function queueDamageSave(): void {
  const p = planet;
  if (p && damageUnread !== p.meta.id) damageSave.queue(p, damage);
}

/** The stock panel in the 3D view, and the 3D bar's choice of material to place. */
function renderStock(s: Stock): void {
  const p = planet;
  if (!p) return;
  const rows = stockRows(s, p.meta.geology.commodities);
  const el = $('stock-panel');
  el.hidden = rows.length === 0;
  el.innerHTML = `<b>Stock</b><br>${rows.map((r) => `<span class="v-dot" style="background:${hex(r.colour)}"></span>${r.key ? `<b>${r.key}</b> ` : ''}${esc(r.text)}`).join('<br>')}`;
  // The Place menu is rebuilt only when the materials in stock change, so a pickup does not close it while open.
  const sel = $<HTMLSelectElement>('place-material'), list = s.materials().join(',');
  if (sel.dataset.materials !== list) {
    sel.dataset.materials = list;
    const keep = sel.value;
    sel.innerHTML = `<option value="0">None</option>${s.materials().map((m) => `<option value="${m}">${esc(material(m).name)}</option>`).join('')}`;
    sel.value = s.count(Number(keep)) > 0 ? keep : '0';
  }
  if (sel.value === '0') view3d.selectMaterial(0);
}

const palette = (p: PlanetData) => commoditiesOf(p);

const map = new MapView(
  $<HTMLCanvasElement>('map'),
  (h) => {
    $('readout').textContent = h
      ? `x ${h.x.toFixed(0)} m · z ${h.z.toFixed(0)} m · height ${h.height.toFixed(1)} m · slope ${h.slope.toFixed(0)}°${h.landform ? ` · ${h.landform}` : ''}${h.inside ? '' : ' · outside the survey area'}`
      : tab === 'section' ? 'Click two points to draw a section line' : 'Move over the map';
    if (tab === 'slice') cursorCard(h && h.inside ? [h.x, h.height - sliceDepth, h.z] : null);
  },
  (s) => pick(s, false),
);
map.onLine = (l) => {
  line = l;
  renderSectionNow();
};
const table = new PlanetTable($('table-panel'), (s) => pick(s, true));
const view3d = new View3D($('view-3d'));
view3d.onStatus = (f) => {
  const hud = $('fly-hud');
  hud.classList.toggle('under', f.underground);
  hud.textContent = `x ${f.x.toFixed(0)} · z ${f.z.toFixed(0)} · ${f.cave ? `in open space, ${(-f.above).toFixed(1)} m deep` : f.underground ? `inside the ground, ${(-f.above).toFixed(1)} m deep` : `${f.above.toFixed(0)} m above the ground`} · ${f.speed.toFixed(0)} m/s`;
  const t = $('fly-target');
  t.hidden = !f.target;
  if (f.target) t.textContent = `${f.target.name} · ${f.target.tier.toLowerCase()} · grade ${f.target.grade} · ${f.target.depth.toFixed(0)} m deep · ${f.target.dist.toFixed(0)} m away${f.target.system ? ` · ${f.target.system}` : ''}`;
};
view3d.onDug = (r, note) => {
  const p = planet;
  if (!p) return;
  const el = $('dig-report');
  el.hidden = false;
  el.innerHTML = reportLines(r, p.meta.geology.commodities, note)
    .map((l, i) => (i === 0 ? `<b>${esc(l.text)}</b>` : l.warn ? `<span class="warn">${esc(l.text)}</span>` : esc(l.text)))
    .join('<br>');
};
view3d.onBlocks = (keys) => {
  map.setEdits(editPoints(blocks));
  queueSave(keys);
};
view3d.onStock = (s) => {
  renderStock(s);
  queueStockSave();
};
view3d.onDamage = queueDamageSave;
view3d.onMaterial = (m) => {
  $<HTMLSelectElement>('place-material').value = String(m);
};

function setDigTool(t: DigTool): void {
  view3d.setTool(t);
  document.querySelectorAll<HTMLButtonElement>('#dig-tools button').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  $('charge-size-label').hidden = t !== 'charge';
}

function pick(s: Selection, centre: boolean): void {
  selection = s;
  map.select(s, centre);
  table.select(s);
  renderInspector();
}

/** The deposit story of a cell, each part on its own muted line. */
function storyLines(st: CellStory): string {
  const system = st.system ? `${st.system}${st.zone ? `, ${st.zone}` : ''}` : null;
  return [system, st.meaning, st.direction, st.host, st.pathfinders, st.indicator]
    .filter((l): l is string => !!l)
    .map((l, i) => `<br><span class="${i === 0 && system ? '' : 'v-muted'}">${i === 0 && system ? `<b>${esc(l)}</b>` : esc(l)}</span>`)
    .join('');
}

/** The card describing the cell under the cursor in the depth slice and the section. */
function cursorCard(at: [number, number, number] | null): void {
  const el = $('cursor-card');
  const p = planet;
  const d = p && geoReady && at ? describeCell(p.meta.geology, p.volume, p.heights, palette(p), at[0], at[1], at[2]) : null;
  el.hidden = !d;
  if (!d) return;
  el.innerHTML = `<b>${esc(d.rock)}</b> · ${d.depth.toFixed(0)} m deep<br>
    ${d.landform ? `Under: ${esc(d.landform)}<br>` : ''}
    ${d.ore ? `Ore: ${esc(d.ore)}<br>` : ''}
    ${d.hazards.length ? `<span class="v-warn">${d.hazards.map(esc).join(' · ')}</span><br>` : ''}
    Drill tier ${d.hardness} · ${d.temperature} °C${storyLines(d.story)}`;
}

// ---------- blob list ----------

async function refreshList(): Promise<void> {
  try {
    blobs = await store.list();
    renderList();
  } catch (err) {
    status(`Could not list blobs: ${errText(err)}. Is the dev server running?`, true);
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
  const token = ++loadToken;
  status(`Loading ${id}…`);
  try {
    const bytes = await store.get(id);
    if (token !== loadToken) return;
    if (!bytes) throw new Error('not found');
    const p = await blobToPlanet(bytes);
    if (token !== loadToken) return;
    await show(p, id, bytes, token);
  } catch (err) {
    if (token === loadToken) status(`Could not open ${id}: ${errText(err)}`, true);
  }
}

/** Shows a planet and unpacks its underground. Resolves true when it finished, false when a newer open took over. */
async function show(p: PlanetData, id: string | null, bytes: Uint8Array, token: number): Promise<boolean> {
  void saves.flush();
  void stockSave.flush();
  void damageSave.flush();
  const seq = ++showSeq;
  $('dig-note').hidden = true;
  planet = p;
  planetBytes = bytes;
  blocks = new BlockGrids();
  stock = new Stock();
  damage = new BlockDamage();
  map.setEdits([]);
  digsReady = loadDigs(p, blocks, seq);
  openId = id;
  selection = null;
  geoReady = false;
  line = null;
  section = null;
  view3d.close();
  $('panel-3d').hidden = true;
  $('empty').hidden = true;
  $('current').textContent = `${p.meta.id}.planet · ${p.meta.size / 1000} × ${p.meta.size / 1000} km · ${mb(bytes.length)}${id ? '' : ' · opened from file, not stored'}`;
  map.setPlanet(p);
  table.setPlanet(p);
  setGeoTabs(false);
  setTab(tab === 'table' ? 'table' : 'map');
  renderList();
  renderInspector();
  status('Unpacking the underground… 0%');
  await p.volume.loadAll((done, total) => {
    if (token === loadToken) status(`Unpacking the underground… ${Math.round((done / total) * 100)}%`);
  });
  if (token !== loadToken) return false;
  map.setOverlays({ ore: rasterCanvas(oreOverview(p.volume, palette(p))), geology: rasterCanvas(bedrockMap(p.volume)), alteration: rasterCanvas(alterationMap(p.volume)) });
  geoReady = true;
  setGeoTabs(true);
  renderInspector();
  status('');
  return true;
}

function setGeoTabs(on: boolean): void {
  for (const id of ['tab-section', 'tab-slice']) {
    const b = $<HTMLButtonElement>(id);
    b.disabled = !on;
    b.title = on ? '' : 'Available once the underground is unpacked';
  }
}

// ---------- inspector ----------

const row = (left: string, right: string) => `<div class="v-row"><span>${left}</span><span class="v-muted">${right}</span></div>`;

function renderInspector(): void {
  const el = $('inspector');
  const p = planet;
  if (!p) {
    el.innerHTML = '<p class="v-muted">No planet open.</p>';
    return;
  }
  const type = typeOf(p);
  const s = p.meta.stats;
  const g = p.meta.geology;
  const gp = g.params;
  // Commodities with 0 t are hidden: the palette is planned before the cells are filled.
  const resources = foundCommodities(p)
    .sort((a, b) => b.d.tier - a.d.tier || a.i - b.i)
    .map(({ d, tonnes }) => row(`<span class="v-dot" style="background:${hex(d.color)}"></span>${esc(d.name)} <span class="v-muted">(${TIER_NAMES[d.tier].toLowerCase()})</span>`, formatTonnes(tonnes)))
    .join('') || '<div class="v-muted">None found</div>';
  const systems = depositSystems(p)
    .map((k) => row(
      esc(k.name),
      `${k.count} · ${k.ores
        .map((id) => `<span class="v-dot" style="background:${hex(resource(id).color)};margin:0 2px" title="${esc(resource(id).name)}"></span>`).join('')}`,
    ))
    .join('') || '<div class="v-muted">None</div>';
  const layers = g.stack.map((l) => row(esc(material(l.material).name), `${l.thickness.toFixed(0)} m`)).join('') + row(esc(material(g.basement).name), 'below');
  const water = { none: 'no water history', ancient: 'ancient water', frozen: 'frozen water' }[gp.water];
  const areas = p.meta.landingAreas
    .map((a) => row(`<span class="v-dot" style="background:${DIFFICULTY_COLORS[a.difficulty]}"></span>${esc(a.name)}`, DIFFICULTY_LABELS[a.difficulty]))
    .join('');
  const forms = landformSummary(g.landforms);
  const landforms = forms.length
    ? forms.map((f) => row(`<span class="v-dot" style="background:${KIND_COLORS[f.kind]}"></span>${esc(f.name)}`, String(f.count))).join('')
    : '<div class="v-muted">None: the surface is smooth</div>';
  el.innerHTML = `
    <div><h2>${esc(type.name)}</h2><div class="v-muted">Seed ${p.meta.seed} · generator v${p.meta.generatorVersion}</div>
      <div class="v-muted">Generated ${new Date(p.meta.generatedAt).toLocaleString()}</div></div>
    ${selectionCard(p)}
    <div class="v-stats">
      <div><small>Gravity</small><b>${type.gravity} m/s²</b></div>
      <div><small>Wind</small><b>${type.wind ? `up to ${type.wind}` : 'none'}</b></div>
      <div><small>Height range</small><b>${s.minHeight.toFixed(0)} to ${s.maxHeight.toFixed(0)} m</b></div>
      <div><small>Deepest ore</small><b>${s.deepestOre.toFixed(0)} m</b></div>
      <div><small>Open caves</small><b>${formatVolume(s.caveVolume)}</b></div>
      <div><small>Gas pockets</small><b>${formatVolume(s.gasVolume)}</b></div>
      <div><small>Water</small><b>${formatVolume(s.waterVolume)}</b></div>
      <div><small>Rock heat</small><b>${gp.surfaceTemp.toFixed(0)} °C, +${gp.heatGradient.toFixed(1)} per 100 m</b></div>
    </div>
    <div><div class="v-label" style="margin-bottom:4px">Resources</div>${resources}</div>
    <div><div class="v-label" style="margin-bottom:4px">Deposit systems</div>${systems}</div>
    <div><div class="v-label" style="margin-bottom:4px">Geology</div>
      <div class="v-muted" style="margin-bottom:4px">${gp.age.toFixed(1)} billion years · ${water} · ${faultCount(g.faults)} faults (${g.faults.length} segments) · ${g.intrusions.length} intrusions · ${g.craters.length} buried craters</div>
      ${layers}</div>
    <div><div class="v-label" style="margin-bottom:4px">Landforms</div>${landforms}</div>
    <div><div class="v-label" style="margin-bottom:4px">Landing areas</div>${areas}</div>`;
  el.querySelector<HTMLButtonElement>('[data-3d]')?.addEventListener('click', open3d);
  el.querySelector<HTMLButtonElement>('[data-section]')?.addEventListener('click', () => {
    const pt = selectionPoint(p, selection);
    if (!pt || !geoReady) return;
    line = { ax: pt.x - 300, az: pt.z, bx: pt.x + 300, bz: pt.z };
    setTab('section');
    renderSectionNow();
  });
}

function drillLog(p: PlanetData, x: number, z: number): string {
  const log = geoReady ? columnLog(p.meta.geology, p.volume, p.heights, x, z, palette(p)) : [];
  const logHtml = log
    .map((e) => `<div><span class="v-muted">${e.top}–${e.bottom} m</span><span>${esc(e.rock)}${e.ore ? ` · <b>${esc(e.ore)}</b>${e.system ? ` · <span class="v-muted">${esc(e.system)}</span>` : ''}` : ''}</span></div>`)
    .join('');
  return `<div class="v-label" style="margin-top:6px">Drill log</div>
      <div class="v-log">${logHtml || '<span class="v-muted">Still unpacking…</span>'}</div>`;
}

function selectionCard(p: PlanetData): string {
  if (!selection) return '<div class="v-muted">Click a landing area or any point on the map.</div>';
  const buttons = `<button type="button" data-3d>Open in 3D</button> <button type="button" data-section ${geoReady ? '' : 'disabled'}>Section through here</button>`;
  if (selection.kind === 'point') {
    const { x, z } = selection;
    const near = nearestArea(p, x, z);
    return `<div class="v-card"><div class="v-label">Selected point</div>
      <b>${x.toFixed(0)}, ${z.toFixed(0)}</b> · height ${p.heights.height(x, z).toFixed(1)} m<br>
      ${near ? `Nearest landing area: ${esc(near.area.name)} (${DIFFICULTY_LABELS[near.area.difficulty].toLowerCase()}), ${near.dist.toFixed(0)} m<br>` : ''}
      ${drillLog(p, x, z)}
      ${buttons}</div>`;
  }
  const id = selection.id;
  const a = p.meta.landingAreas.find((l) => l.id === id);
  if (!a) return '';
  const n = tierTonnes(palette(p), p.meta.stats.nearby[a.id]);
  return `<div class="v-card"><div class="v-label">Selected landing area</div>
    <b>${esc(a.name)} · ${DIFFICULTY_LABELS[a.difficulty]}</b><br>
    Pad radius ${a.radius} m · height ${a.y.toFixed(1)} m<br>
    Slope around the pad ${p.heights.slopeDeg(a.x + a.radius + 10, a.z).toFixed(0)}°<br>
    Within 150 m: ${formatTonnes(n[2])} rare, ${formatTonnes(n[1])} uncommon, ${formatTonnes(n[0])} common<br>
    ${drillLog(p, a.x, a.z)}
    ${buttons}</div>`;
}

// ---------- depth slice and section ----------

let sliceQueued = false;
function updateSlice(): void {
  if (sliceQueued) return;
  sliceQueued = true;
  requestAnimationFrame(() => {
    sliceQueued = false;
    const p = planet;
    if (!p || !geoReady || tab !== 'slice') return;
    map.setSlice(rasterCanvas(renderDepthSlice(p.volume, p.heights, sliceDepth, mode, palette(p))));
  });
}

function renderSectionNow(): void {
  const p = planet;
  if (!p || !line || !geoReady) {
    section = null;
  } else {
    const r = renderSection(p.volume, line, mode, palette(p));
    section = { canvas: rasterCanvas(r.raster), length: r.length, samples: r.samples };
  }
  map.setLine(tab === 'section' ? line : null);
  drawSection();
}

/** Where the section image sits in its canvas: stretched to the full width, and vertically by up to 4 times that scale. */
function sectionFit(cv: HTMLCanvasElement, img: HTMLCanvasElement) {
  const sx = cv.width / img.width;
  const sy = Math.min(cv.height / img.height, sx * 4);
  return { sx, sy };
}

function drawSection(): void {
  const cv = $<HTMLCanvasElement>('section');
  if ($('section-panel').hidden) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#0d111c';
  ctx.fillRect(0, 0, cv.width, cv.height);
  const p = planet;
  if (!section || !p) {
    $('section-info').textContent = 'Click two points on the map to draw a section line.';
    return;
  }
  const img = section.canvas;
  const { sx, sy } = sectionFit(cv, img);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, img.width * sx, img.height * sy);
  // Height marks every 100 m.
  const g = p.meta.geology.grid;
  ctx.fillStyle = '#8a93a8';
  ctx.strokeStyle = 'rgba(138,147,168,0.25)';
  ctx.font = `${11 * dpr}px Inter, sans-serif`;
  for (let y = Math.floor(g.yTop / 100) * 100; y > g.yBottom; y -= 100) {
    const py = ((g.yTop - y) / g.cell) * sy;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(cv.width, py);
    ctx.stroke();
    ctx.fillText(`${y} m`, 6 * dpr, py - 3 * dpr);
  }
  $('section-info').textContent = `A to B, ${section.length.toFixed(0)} m · heights ${g.yTop} to ${g.yBottom} m · vertical scale ×${(sy / sx).toFixed(1)}`;
}

$('section').addEventListener('pointermove', (e) => {
  const p = planet;
  if (!p || !section || !line) return cursorCard(null);
  const cv = $<HTMLCanvasElement>('section');
  const r = cv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const { sx, sy } = sectionFit(cv, section.canvas);
  const s = Math.floor(((e.clientX - r.left) * dpr) / sx), j = Math.floor(((e.clientY - r.top) * dpr) / sy);
  const g = p.meta.geology.grid;
  if (s < 0 || s >= section.samples || j < 0 || j >= g.ny) return cursorCard(null);
  const t = s / (section.samples - 1);
  cursorCard([line.ax + (line.bx - line.ax) * t, g.yTop - (j + 0.5) * g.cell, line.az + (line.bz - line.az) * t]);
});
$('section').addEventListener('pointerleave', () => cursorCard(null));
new ResizeObserver(() => drawSection()).observe($('section'));

function setMode(m: SliceMode): void {
  mode = m;
  document.querySelectorAll<HTMLButtonElement>('.v-modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  if (tab === 'slice') updateSlice();
  if (tab === 'section') renderSectionNow();
}

// ---------- 3D ----------

async function open3d(): Promise<void> {
  const p = planet;
  if (!p) return;
  await digsReady;
  if (planet !== p) return;
  const pt = selectionPoint(p, selection) ?? map.centre();
  $('panel-3d').hidden = false;
  $('title-3d').textContent = `Flying over ${p.meta.id} · started at ${pt.x.toFixed(0)}, ${pt.z.toFixed(0)}`;
  const ore = geoReady ? collectOreCells(p.volume, pt.x, pt.z, 300) : [];
  const g = p.meta.geology;
  const describe = (x: number, y: number, z: number): string | null => {
    const d = describeCell(g, p.volume, p.heights, palette(p), x, y, z);
    const st = d?.story;
    return st?.system ? `${st.system}${st.zone ? `, ${st.zone}` : ''}` : null;
  };
  const voxel = planetBytes ? { bytes: planetBytes, blocks, stock, damage, log: (m: string) => console.warn(m) } : undefined;
  view3d.open(p, pt.x, pt.z, $<HTMLInputElement>('xray').checked, ore, palette(p), describe, voxel);
  $('dig-report').hidden = true;
  setDigTool('fly');
  view3d.setTier(Number($<HTMLSelectElement>('dig-tier').value));
  const size = Number($<HTMLInputElement>('charge-size').value);
  $('charge-size-value').textContent = `${size} blocks`;
  view3d.setChargeSize(size);
  renderStock(stock);
}

// ---------- generate and drop ----------

function generate(e: Event): void {
  e.preventDefault();
  const typeId = ($<HTMLSelectElement>('gen-type').value || undefined) as PlanetTypeId | undefined;
  const seedText = $<HTMLInputElement>('gen-seed').value.trim();
  const seed = seedText ? Number(seedText) : randomSeed();
  if (!Number.isInteger(seed) || seed <= 0) return status('The seed must be a positive whole number.', true);
  worker?.terminate();
  const w = (worker = new Worker(new URL('./genWorker.ts', import.meta.url), { type: 'module' }));
  status('Generating… 0%');
  w.onmessage = async (ev: MessageEvent<GenMessage>) => {
    const m = ev.data;
    if (m.kind === 'progress') return status(`Generating… ${Math.round((m.done / m.total) * 100)}%`);
    w.terminate();
    if (worker === w) worker = null;
    if (m.kind === 'error') return status(`Generation failed: ${m.message}`, true);
    const token = ++loadToken;
    let stored = false;
    try {
      await store.put(m.id, m.bytes);
      stored = true;
      await refreshList();
      if (token !== loadToken) return;
      const p = await blobToPlanet(m.bytes);
      if (token !== loadToken) return;
      if (await show(p, m.id, m.bytes, token)) status(`Generated and stored ${m.id}.`);
    } catch (err) {
      if (token !== loadToken) return;
      status(stored ? `Generated and stored ${m.id}, but it could not be opened: ${errText(err)}` : `Generation failed: ${errText(err)}`, true);
    }
  };
  w.onerror = (ev) => {
    status(`Generation failed: ${ev.message}`, true);
    w.terminate();
    if (worker === w) worker = null;
  };
  w.postMessage({ seed, typeId });
}

async function openFile(file: File): Promise<void> {
  const token = ++loadToken;
  status(`Reading ${file.name}…`);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (token !== loadToken) return;
    const p = await blobToPlanet(bytes);
    if (token !== loadToken) return;
    await show(p, null, bytes, token);
  } catch (err) {
    if (token === loadToken) status(`Could not open ${file.name}: ${errText(err)}`, true);
  }
}

// ---------- wiring ----------

function setTab(t: Tab): void {
  if ((t === 'section' || t === 'slice') && !geoReady) return;
  tab = t;
  for (const k of ['map', 'section', 'slice', 'table'] as const) $(`tab-${k}`).classList.toggle('on', k === t);
  $('map-panel').hidden = t === 'table';
  $('table-panel').hidden = t !== 'table';
  $('section-panel').hidden = t !== 'section';
  $('slice-bar').hidden = t !== 'slice';
  $('cursor-card').hidden = true;
  map.setLineMode(t === 'section');
  map.setLine(t === 'section' ? line : null);
  if (t === 'slice') updateSlice();
  else map.setSlice(null);
  if (t === 'section') {
    if (line) renderSectionNow();
    requestAnimationFrame(drawSection);
  }
}

$('tab-map').onclick = () => setTab('map');
$('tab-section').onclick = () => setTab('section');
$('tab-slice').onclick = () => setTab('slice');
$('tab-table').onclick = () => setTab('table');
$('search').oninput = renderList;
$('gen-form').onsubmit = generate;
$('zoom-in').onclick = () => map.zoom(1.6);
$('zoom-out').onclick = () => map.zoom(1 / 1.6);
$('zoom-fit').onclick = () => map.fit();
$('open-3d').onclick = () => void open3d();
$('close-3d').onclick = () => {
  view3d.close();
  $('panel-3d').hidden = true;
};
$<HTMLSelectElement>('quality').value = loadQuality();
$<HTMLSelectElement>('quality').onchange = (e) => view3d.setQuality((e.target as HTMLSelectElement).value as Quality);
$<HTMLInputElement>('xray').onchange = (e) => view3d.setGhost((e.target as HTMLInputElement).checked);
for (const [id, key] of [['layer-shading', 'shading'], ['layer-areas', 'areas'], ['layer-ore', 'ore'], ['layer-geology', 'geology'], ['layer-alteration', 'alteration'], ['layer-slope', 'slope'], ['layer-landforms', 'landforms'], ['layer-edits', 'edits']] as const) {
  $<HTMLInputElement>(id).onchange = (e) => map.setLayers({ [key]: (e.target as HTMLInputElement).checked });
}
// The tier choices and the charge size range come from tuning.
$('dig-tier').innerHTML = Array.from({ length: T.tools.tiers }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
{
  const s = $<HTMLInputElement>('charge-size');
  s.min = String(T.blockDig.chargeMin);
  s.max = String(T.blockDig.chargeMax);
  s.value = String(Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2));
  $('charge-size-value').textContent = `${s.value} blocks`;
}
document.querySelectorAll<HTMLButtonElement>('#dig-tools button').forEach((b) => (b.onclick = () => setDigTool(b.dataset.tool as DigTool)));
$<HTMLSelectElement>('dig-tier').onchange = (e) => view3d.setTier(Number((e.target as HTMLSelectElement).value));
$<HTMLInputElement>('charge-size').oninput = (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  $('charge-size-value').textContent = `${v} blocks`;
  view3d.setChargeSize(v);
};
$<HTMLSelectElement>('place-material').onchange = (e) => view3d.selectMaterial(Number((e.target as HTMLSelectElement).value));
$<HTMLInputElement>('slice-depth').oninput = (e) => {
  sliceDepth = Number((e.target as HTMLInputElement).value);
  $('slice-value').textContent = `${sliceDepth} m`;
  updateSlice();
};
document.querySelectorAll<HTMLButtonElement>('.v-modes button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode as SliceMode)));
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

window.addEventListener('pagehide', () => {
  void saves.flush();
  void stockSave.flush();
  void damageSave.flush();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  void saves.flush();
  void stockSave.flush();
  void damageSave.flush();
});

renderInspector();
void refreshList().then(() => {
  const want = new URLSearchParams(location.search).get('blob');
  if (want) void openBlob(want);
});

// Dev builds only: lets browser checks reach the 3D view (setCamera, holdTool, useTool, placeAimed, probe, digStats).
if (import.meta.env.DEV) Object.assign(window, { view3d });
