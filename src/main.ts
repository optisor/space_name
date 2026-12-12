import './style.css';
import { blobToPlanet } from './blob/planetBlob';
import { PLANET_TYPES, type PlanetTypeId } from './data/planetTypes';
import { TUNING as T } from './data/tuning';
import { GameSaves } from './game/saving';
import { GameSession, type HudState } from './game/session';
import { material } from './geology/materials';
import type { PlanetData } from './planetgen/generate';
import { DIFFICULTY_LABELS } from './planetgen/landing';
import { HttpBlobStore } from './store/httpBlobStore';
import { DIFFICULTY_COLORS } from './viewer/model';
import { DigStore, openIdbKv } from './voxel/store';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));
const pct = (v: number) => `${Math.round(v * 100)}%`;

const app = $('app');
const hud = $('hud');
hud.innerHTML = `
  <div class="crosshair"></div>
  <div id="readout"></div>
  <div id="messages"></div>
  <div id="banner" hidden></div>
  <div id="debug" hidden>
    <b>Debug</b>
    <label>Tier <select id="debug-tier"></select></label>
    <label>Charge size <select id="debug-charge"></select></label>
  </div>`;
hud.hidden = true;
const menu = document.createElement('div');
menu.id = 'menu';
app.appendChild(menu);

const store = new HttpBlobStore('/api/blobs');
const digStore: Promise<DigStore | null> = openIdbKv(undefined, T.voxel.idbOpenTimeoutMs).then((kv) => (kv ? new DigStore(kv) : null));
const saves = new GameSaves(digStore);
const session = new GameSession(app, saves);
/** Bumped by every planet open, so a slow load that was overtaken drops its result. */
let loadToken = 0;

function banner(): void {
  const b = $('banner');
  b.textContent = "Progress can't be saved in this browser.";
  b.hidden = false;
}
saves.onNoSave = banner;
void digStore.then((ds) => {
  if (!ds) banner();
});

function panel(html: string): void {
  menu.innerHTML = `<div class="panel">${html}</div>`;
  menu.hidden = false;
}

// ---------- planets ----------

async function showPlanets(error?: string): Promise<void> {
  hud.hidden = true;
  panel(`<h1>Deepcore</h1>${error ? `<p class="err">${esc(error)}</p>` : ''}<p class="muted">Loading the planets…</p>`);
  try {
    const list = await store.list();
    const rows = list
      .map((b) => {
        const t = PLANET_TYPES[b.id.split('-')[0] as PlanetTypeId];
        return `<button type="button" data-id="${esc(b.id)}"><b>${esc(t?.name ?? b.id)}</b><span>${esc(b.id)}</span></button>`;
      })
      .join('');
    panel(`<h1>Deepcore</h1>${error ? `<p class="err">${esc(error)}</p>` : ''}<h2>Choose a planet</h2>
      <div class="list">${rows || '<p class="muted">No planets yet. Generate one in the viewer, or run "npm run gen".</p>'}</div>`);
    menu.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((b) => (b.onclick = () => void openPlanet(b.dataset.id!)));
  } catch (err) {
    panel(`<h1>Deepcore</h1><p class="err">Couldn't list the planets: ${esc(errText(err))}</p>`);
  }
}

/** Loads a planet and unpacks its underground; then the pad list, or straight into play with `pad`. */
async function openPlanet(id: string, pad?: number): Promise<void> {
  const token = ++loadToken;
  panel(`<h2>${esc(id)}</h2><p id="progress" class="muted">Loading…</p>`);
  try {
    const bytes = await store.get(id);
    if (token !== loadToken) return;
    if (!bytes) throw new Error('not found');
    const p = await blobToPlanet(bytes);
    if (token !== loadToken) return;
    await p.volume.loadAll((done, total) => {
      if (token === loadToken) $('progress').textContent = `Unpacking the underground… ${Math.round((done / total) * 100)}%`;
    });
    if (token !== loadToken) return;
    if (pad === undefined) await showPads(p, bytes);
    else {
      const ds = await digStore;
      const saved = ds ? await ds.loadPlayer(p.meta.id).catch(() => ({ record: null, corrupt: false })) : null;
      if (saved?.record && saved.record.crew.left <= 0) return showOver(p, bytes);
      await play(p, bytes, pad);
    }
  } catch (err) {
    if (token === loadToken) void showPlanets(`Couldn't open ${id}: ${errText(err)}`);
  }
}

// ---------- pads ----------

async function showPads(p: PlanetData, bytes: Uint8Array): Promise<void> {
  hud.hidden = true;
  const ds = await digStore;
  const saved = ds ? await ds.loadPlayer(p.meta.id).catch(() => ({ record: null, corrupt: false })) : null;
  const r = saved?.record;
  if (r && r.crew.left <= 0) return showOver(p, bytes);
  const name = PLANET_TYPES[p.meta.typeId].name;
  const back = '<button type="button" class="link" data-back>Back to the planets</button>';
  if (r) {
    const area = p.meta.landingAreas[r.pad];
    panel(`<h2>${esc(name)} <span class="muted">${esc(p.meta.id)}</span></h2>
      <p>Your crew is down at ${esc(area?.name ?? 'a pad')}: ${r.crew.left} left.</p>
      <div class="list"><button type="button" data-continue><b>Continue</b></button></div>${back}`);
    menu.querySelector<HTMLButtonElement>('[data-continue]')!.onclick = () => void play(p, bytes, r.pad);
  } else {
    const c = p.meta.size / 2;
    const pads = p.meta.landingAreas
      .map((a, i) => ({ a, i, d: Math.hypot(a.x - c, a.z - c) }))
      .sort((u, v) => u.a.difficulty - v.a.difficulty || u.d - v.d);
    const rows = pads
      .map(({ a, i, d }) => `<button type="button" data-pad="${i}"><b><span class="dot" style="background:${DIFFICULTY_COLORS[a.difficulty]}"></span>${esc(a.name)}</b>
        <span>${DIFFICULTY_LABELS[a.difficulty]} · ${(d / 1000).toFixed(1)} km from the centre</span></button>`)
      .join('');
    panel(`<h2>${esc(name)} <span class="muted">${esc(p.meta.id)}</span></h2><h3>Choose a landing pad</h3><div class="list">${rows}</div>${back}`);
    menu.querySelectorAll<HTMLButtonElement>('button[data-pad]').forEach((b) => (b.onclick = () => void play(p, bytes, Number(b.dataset.pad))));
  }
  menu.querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => void showPlanets();
}

function showOver(p: PlanetData, bytes: Uint8Array): void {
  panel(`<h2>Your last crew member is gone. This run is over.</h2>
    <div class="list"><button type="button" data-new><b>New run on this planet</b></button></div>
    <button type="button" class="link" data-back>Back to the planets</button>`);
  menu.querySelector<HTMLButtonElement>('[data-new]')!.onclick = async () => {
    await session.stop();
    hud.hidden = true;
    try {
      const ds = await digStore;
      await ds?.clearPlanet(p.meta.id);
    } catch (err) {
      console.warn(`Could not clear the planet's saves: ${errText(err)}`);
    }
    await showPads(p, bytes);
  };
  menu.querySelector<HTMLButtonElement>('[data-back]')!.onclick = async () => {
    await session.stop();
    void showPlanets();
  };
}

// ---------- play ----------

async function play(p: PlanetData, bytes: Uint8Array, pad: number): Promise<void> {
  menu.hidden = true;
  $('messages').innerHTML = '';
  $('debug').hidden = true;
  hud.hidden = false;
  session.onRunOver = () => showOver(p, bytes);
  try {
    await session.start(p, bytes, pad);
  } catch (err) {
    await session.stop().catch(() => undefined);
    void showPlanets(`Couldn't open ${p.meta.id}: ${errText(err)}`);
    return;
  }
  message('Click the view to look around; Esc frees the mouse.');
}

/** A short message that fades after a few seconds. */
function message(text: string, warn = false): void {
  const box = $('messages');
  const el = document.createElement('div');
  el.className = warn ? 'msg warn' : 'msg';
  el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 4) box.firstElementChild!.remove();
  setTimeout(() => el.remove(), 5000);
}
session.onMessage = message;

/** The temporary text readout, until the HUD proper. */
const compass = (b: number) => {
  const deg = Math.round((b * 180) / Math.PI);
  return Math.abs(deg) < 10 ? 'ahead' : `${Math.abs(deg)}° ${deg > 0 ? 'right' : 'left'}`;
};
session.onHud = (h: HudState) => {
  const chosen = h.selected ? `${material(h.selected).name} × ${h.pack.reduce((n, s) => n + (s?.key === `b:${h.selected}` ? s.count : 0), 0)}` : 'none';
  const total = h.pack.reduce((n, s) => n + (s?.count ?? 0), 0);
  const lines = [
    `Oxygen ${pct(h.oxygen)}${h.suffocating > 0 ? ` · SUFFOCATING ${pct(h.suffocating)}` : ''} · Jet ${pct(h.jet)}${h.jetLocked ? ' (recharging)' : ''}`,
    `Backpack ${total} · Place: ${chosen} · ${h.tool === 'laser' ? `Laser tier ${h.tier}` : `Charges size ${h.chargeSize}, tier ${h.tier}`}`,
    `Crew ${h.crewLeft} · Lander ${h.lander.dist.toFixed(0)} m ${compass(h.lander.bearing)}${h.bodies.map((b) => ` · Body ${b.dist.toFixed(0)} m ${compass(b.bearing)}`).join('')}`,
    h.aboard ? 'Aboard the lander: E steps out' : h.canBoard ? 'E boards the lander' : h.nearBody ? "E takes the body's backpack" : '',
    h.aimed ? `${h.aimed.name}${h.aimed.crack ? ` · cracked ${h.aimed.crack}` : ''}` : '',
  ];
  $('readout').innerHTML = lines.filter(Boolean).map(esc).join('<br>');
  hud.classList.toggle('suffocating', h.suffocating > 0);
};

// ---------- debug panel ----------

{
  const tier = $<HTMLSelectElement>('debug-tier'), charge = $<HTMLSelectElement>('debug-charge');
  tier.innerHTML = Array.from({ length: T.tools.tiers }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  charge.innerHTML = Array.from({ length: T.blockDig.chargeMax - T.blockDig.chargeMin + 1 }, (_, i) => `<option>${T.blockDig.chargeMin + i}</option>`).join('');
  tier.onchange = () => session.setTier(Number(tier.value));
  charge.onchange = () => session.setChargeSize(Number(charge.value));
  session.onDebug = () => {
    const d = $('debug');
    d.hidden = !d.hidden;
    tier.value = String(session.tier);
    charge.value = String(session.chargeSize);
  };
}

// ---------- start ----------

const params = new URLSearchParams(location.search);
const wantPlanet = params.get('planet');
if (wantPlanet) void openPlanet(wantPlanet, Number(params.get('pad') ?? 0) || 0);
else void showPlanets();

// Dev builds only: lets browser checks reach the session and the scene.
if (import.meta.env.DEV) Object.assign(window, { game: { session, scene: session.scene } });
