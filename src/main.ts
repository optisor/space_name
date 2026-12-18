import './style.css';
import './game/game.css';
import { blobToPlanet } from './blob/planetBlob';
import { PLANET_TYPES, type PlanetTypeId } from './data/planetTypes';
import { TUNING as T } from './data/tuning';
import { BuilderScreen } from './game/builderScreen';
import { GameSaves } from './game/saving';
import { EquipmentScreen } from './game/equipmentScreen';
import { Hud } from './game/hud';
import { NO_BLOCK_ICONS, NO_ICONS, NO_BUILD_ICONS, Stage, iconImages, makeBlockIcons, makeIcons, makeBuildIcons, makeOreIcons, NO_ORE_ICONS, type BlockIcons, type Icons, type BuildIcons, type OreIcons } from './game/itemIcons';
import { GameSession } from './game/session';
import { LiftPanel } from './game/liftPanel';
import { PieceScreen } from './game/pieceScreen';
import { StoresPanel } from './game/storesPanel';
import type { PlanetData } from './planetgen/generate';
import { DIFFICULTY_LABELS } from './planetgen/landing';
import { HttpBlobStore } from './store/httpBlobStore';
import { DIFFICULTY_COLORS } from './viewer/model';
import { DigStore, openIdbKv } from './voxel/store';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

const app = $('app');
const hudRoot = $('hud');
/** Pictures of every item, rendered once; the stage stays for the equipment screen's figures. */
let stage: Stage | null = null;
let icons: Icons = NO_ICONS;
try {
  stage = new Stage();
  icons = makeIcons(stage);
} catch (err) {
  console.warn(`Item pictures could not be drawn: ${errText(err)}`);
  // A stage that drew no pictures is dropped too: the screen then lays out without figures and names its items.
  try {
    stage?.dispose();
  } catch {
    // Already lost: nothing left to free.
  }
  stage = null;
}
/** The build bar's pictures (groups row, pieces row and placing cell), rendered once on the same stage. */
let buildIcons: BuildIcons = NO_BUILD_ICONS;
if (stage) {
  try {
    buildIcons = makeBuildIcons(stage);
  } catch (err) {
    console.warn(`Build pictures could not be drawn: ${errText(err)}`);
  }
}
/** Every block's picture, for the builder screen and the HUD's chosen block. */
let blockIcons: BlockIcons = NO_BLOCK_ICONS;
if (stage) {
  try {
    blockIcons = makeBlockIcons(stage);
  } catch (err) {
    console.warn(`Block pictures could not be drawn: ${errText(err)}`);
  }
}
/** Every commodity's ore lump picture, for the equipment screen's store tabs. */
let oreIcons: OreIcons = NO_ORE_ICONS;
if (stage) {
  try {
    oreIcons = makeOreIcons(stage);
  } catch (err) {
    console.warn(`Ore pictures could not be drawn: ${errText(err)}`);
  }
}
const hud = new Hud(hudRoot, icons, buildIcons, blockIcons);
hudRoot.insertAdjacentHTML('beforeend', `
  <div id="debug" hidden>
    <b>Debug</b>
    <label>Tier <select id="debug-tier"></select></label>
    <label>Charge size <select id="debug-charge"></select></label>
    <label><input type="checkbox" id="debug-free" checked> Free building</label>
  </div>`);
hudRoot.hidden = true;
const menu = document.createElement('div');
menu.id = 'menu';
app.appendChild(menu);

const store = new HttpBlobStore('/api/blobs');
const digStore: Promise<DigStore | null> = openIdbKv(undefined, T.voxel.idbOpenTimeoutMs).then((kv) => (kv ? new DigStore(kv) : null));
const saves = new GameSaves(digStore);
const session = new GameSession(app, saves);
void iconImages(icons).then((images) => session.setIcons(images));
const screen = new EquipmentScreen(hudRoot, stage, icons, session.equipSource(), { blocks: blockIcons, ores: oreIcons, storage: buildIcons.storage });
const builderScreen = new BuilderScreen(hudRoot, blockIcons, session.builderSource());
builderScreen.onClose = () => session.builderClosed();
session.onBuilder = (open) => (open ? builderScreen.open() : builderScreen.close());
const storesPanel = new StoresPanel(hudRoot, { blocks: blockIcons, ores: oreIcons }, session.storesPanelSource());
storesPanel.onClose = () => session.storesClosed();
session.onStores = (open) => (open ? storesPanel.open() : storesPanel.close());
const liftPanel = new LiftPanel(hudRoot, session.liftPanelSource());
liftPanel.onClose = () => session.liftClosed();
session.onLift = (open) => (open ? liftPanel.open() : liftPanel.close());
const pieceScreen = new PieceScreen(hudRoot, session.pieceScreenSource());
pieceScreen.onClose = () => session.pieceClosed();
session.onScreen = (open) => (open ? pieceScreen.open() : pieceScreen.close());
pieceScreen.onRefused = (why) => hud.message(why, true);
/** Bumped by every planet open, so a slow load that was overtaken drops its result. */
let loadToken = 0;

const noSaveBanner = () => hud.banner("Progress can't be saved in this browser.");
saves.onNoSave = noSaveBanner;
void digStore.then((ds) => {
  if (!ds) noSaveBanner();
});

function panel(html: string): void {
  menu.innerHTML = `<div class="panel">${html}</div>`;
  menu.hidden = false;
}

// ---------- planets ----------

async function showPlanets(error?: string): Promise<void> {
  hudRoot.hidden = true;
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
  hudRoot.hidden = true;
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
    hudRoot.hidden = true;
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
  hud.reset();
  screen.close();
  builderScreen.close();
  storesPanel.close();
  liftPanel.close();
  pieceScreen.close();
  $('debug').hidden = true;
  hudRoot.hidden = false;
  session.onRunOver = () => {
    screen.close();
    builderScreen.close();
    storesPanel.close();
    liftPanel.close();
    pieceScreen.close();
    showOver(p, bytes);
  };
  try {
    await session.start(p, bytes, pad);
  } catch (err) {
    await session.stop().catch(() => undefined);
    void showPlanets(`Couldn't open ${p.meta.id}: ${errText(err)}`);
    return;
  }
  hud.message('Click the view to look around; Esc frees the mouse.');
}

session.onMessage = (text, warn) => hud.message(text, warn);
liftPanel.onRefused = (why) => hud.message(why, true);
session.onHud = (h) => {
  hud.update(h);
  screen.refresh();
  builderScreen.refresh();
  storesPanel.refresh();
  liftPanel.refresh();
  pieceScreen.refresh();
};
// E at a body or the cockpit's Equip screen opens on (or switches to) their tab; Tab alone opens and closes it.
session.onPanel = (tab) => (tab && screen.isOpen() ? screen.open(tab) : screen.toggle(tab));
// The loading port's screen closes when you walk off or press E there; however it closes, the session hears of it.
session.onPanelClose = () => screen.close();
screen.onClose = () => session.equipClosed();
session.onFade = (v) => hud.fade(v);
hud.onChoosePiece = (i) => session.choosePiece(i);
hud.onChooseGroup = (g) => session.chooseGroup(g);

// ---------- debug panel ----------

{
  const tier = $<HTMLSelectElement>('debug-tier'), charge = $<HTMLSelectElement>('debug-charge');
  tier.innerHTML = `<option value="">Laser</option>${Array.from({ length: T.tools.tiers }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}`;
  charge.innerHTML = Array.from({ length: T.blockDig.chargeMax - T.blockDig.chargeMin + 1 }, (_, i) => `<option>${T.blockDig.chargeMin + i}</option>`).join('');
  tier.onchange = () => session.setTier(tier.value ? Number(tier.value) : null);
  charge.onchange = () => session.setChargeSize(Number(charge.value));
  const free = $<HTMLInputElement>('debug-free');
  free.onchange = () => {
    session.freeBuild = free.checked;
  };
  session.onDebug = () => {
    const d = $('debug');
    d.hidden = !d.hidden;
    tier.value = session.tierOverride === null ? '' : String(session.tierOverride);
    charge.value = String(session.chargeSize);
    free.checked = session.freeBuild;
  };
}

// ---------- start ----------

const params = new URLSearchParams(location.search);
const wantPlanet = params.get('planet');
if (wantPlanet) void openPlanet(wantPlanet, Number(params.get('pad') ?? 0) || 0);
else void showPlanets();

// Dev builds only: lets browser checks reach the session and the scene.
if (import.meta.env.DEV) {
  Object.assign(window, {
    game: {
      session, scene: session.scene,
      debugMule: () => session.debugMule(),
      debugGive: (material: number, n: number) => session.debugGive(material, n),
      debugBattery: (charge: number) => session.debugBattery(charge),
      debugBase: () => session.debugBase(),
      debugBuilder: () => session.debugBuilder(),
      debugArms: () => session.debugArms(),
      debugBelts: () => session.debugBelts(),
      debugLight: (x?: number, y?: number, z?: number) => session.debugLight(x, y, z),
      debugPower: () => session.debugPower(),
      debugBuildUpBelt: (x: number, y: number, z: number, dir: Parameters<typeof session.debugBuildUpBelt>[3]) => session.debugBuildUpBelt(x, y, z, dir),
      debugBuildPole: (x: number, y: number, z: number) => session.debugBuildPole(x, y, z),
      debugBuildLift: (x: number, y: number, z: number, size?: 1 | 2) => session.debugBuildLift(x, y, z, size),
      debugLift: () => session.debugLift(),
      debugScreens: () => session.debugScreens(),
      debugCallLift: (id: number, stopIndex: number) => session.debugCallLift(id, stopIndex),
      debugPutMule: (x: number, y: number, z: number, heading?: number, mode?: 'follow' | 'stay') => session.debugPutMule(x, y, z, heading, mode),
      debugLiftPanel: () => liftPanel.debugDom(),
      debugPieceScreen: () => pieceScreen.debugDom(),
      debugOpenScreen: (id: number) => session.debugOpenScreen(id),
      debugSetting: (id: number, key: string, value: Parameters<typeof session.debugSetting>[2]) => session.debugSetting(id, key, value),
      debugBuildLamp: (kind: Parameters<typeof session.debugBuildLamp>[0], x: number, y: number, z: number) => session.debugBuildLamp(kind, x, y, z),
      debugBuildBattery: (x: number, z: number, yaw?: number) => session.debugBuildBattery(x, z, yaw),
      debugBuildMachine: (kind: Parameters<typeof session.debugBuildMachine>[0], x: number, z: number, yaw?: number) => session.debugBuildMachine(kind, x, z, yaw),
      debugBuildSolar: (x: number, z: number, yaw?: number) => session.debugBuildSolar(x, z, yaw),
      debugRows: () => session.debugRows(),
      debugSun: (share: number) => session.debugSun(share),
      debugBlockRefusal: (x: number, y: number, z: number) => session.debugBlockRefusal(x, y, z),
      debugLayBelt: (x: number, y: number, z: number, dir: Parameters<typeof session.debugLayBelt>[3]) => session.debugLayBelt(x, y, z, dir),
      debugBuilderOut: (r: Parameters<typeof session.debugBuilderOut>[0], out: Parameters<typeof session.debugBuilderOut>[1]) => session.debugBuilderOut(r, out),
      debugFillBase: (water: number, oxygen: number) => session.debugFillBase(water, oxygen),
      debugPlacement: () => session.debugPlacement(),
      debugCockpit: () => session.debugCockpit(),
      debugShipAir: (share: number) => session.debugShipAir(share),
      debugLook: (yaw: number, pitch: number) => session.debugLook(yaw, pitch),
      debugFocus: (id: Parameters<typeof session.debugFocus>[0]) => session.debugFocus(id),
      debugOrders: () => session.debugOrders(),
      debugOrder: (unit: number, item: unknown, d: number) => session.debugOrder(unit, item, d),
      debugStores: () => session.debugStores(),
      debugStoresPanel: () => storesPanel.debugDom(),
    },
  });
}
