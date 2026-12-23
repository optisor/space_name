import './style.css';
import './game/game.css';
import { blobToPlanet } from './blob/planetBlob';
import { PLANET_TYPES, type PlanetTypeId } from './data/planetTypes';
import { TUNING as T } from './data/tuning';
import { MAX_MULE_JETS } from './game/muleJets';
import { BuilderScreen } from './game/builderScreen';
import { GameSaves } from './game/saving';
import { DescentMap } from './game/descentMap';
import { FlightHud } from './game/flightHud';
import { EquipmentScreen } from './game/equipmentScreen';
import { Hud } from './game/hud';
import { NO_BLOCK_ICONS, NO_ICONS, NO_BUILD_ICONS, Stage, iconImages, makeBlockIcons, makeIcons, makeBuildIcons, makeOreIcons, NO_ORE_ICONS, type BlockIcons, type Icons, type BuildIcons, type OreIcons } from './game/itemIcons';
import { GameSession } from './game/session';
import { LiftPanel } from './game/liftPanel';
import { PieceScreen } from './game/pieceScreen';
import { StoresPanel } from './game/storesPanel';
import type { PlanetData } from './planetgen/generate';
import { HttpBlobStore } from './store/httpBlobStore';
import { DigStore, openIdbKv, type RunSummary } from './voxel/store';
import { PauseMenu, wantsPauseMenu } from './game/pauseMenu';
import { ZoneMap, clampPad, runOver } from './game/zoneMap';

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
const flightHud = new FlightHud(hudRoot);
hudRoot.insertAdjacentHTML('beforeend', `
  <div id="debug" hidden>
    <b>Debug</b>
    <label>Tier <select id="debug-tier"></select></label>
    <label>Charge size <select id="debug-charge"></select></label>
    <label>Mule jets <select id="debug-jets"></select></label>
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
const pieceScreen = new PieceScreen(hudRoot, session.pieceScreenSource(), { blocks: blockIcons, ores: oreIcons });
pieceScreen.onClose = () => session.pieceClosed();
session.onScreen = (open) => (open ? pieceScreen.open() : pieceScreen.close());
pieceScreen.onRefused = (why) => hud.message(why, true);
/** Every panel over play: each frees the mouse when it opens, so the pause menu stays away while one is open. */
const panels = [screen, builderScreen, storesPanel, liftPanel, pieceScreen];
const closePanels = () => panels.forEach((s) => s.close());
const pauseMenu = new PauseMenu(menu);
// Esc frees the mouse; with nothing else open, the pause menu shows and the world stands still (back and landing
// design, 1).
session.onMouseFreed = () => {
  if (!wantsPauseMenu(!menu.hidden, panels)) return;
  session.hold(true);
  pauseMenu.open();
};
pauseMenu.onResume = () => session.hold(false);
pauseMenu.onLeave = () => void leave();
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

/** Loads a planet and unpacks its underground; then its map, or straight into zone `pad`'s run. */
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
    const ds = await digStore;
    // A run saved before each zone had its own moves into the zone it was played at (back and landing design, 3).
    if (ds) await ds.migratePlanet(p.meta.id, p.meta.landingAreas.length).catch((err) => console.warn(`Could not move this planet's old run into its zone: ${errText(err)}`));
    if (token !== loadToken) return;
    if (pad === undefined) await showZones(p, bytes);
    else {
      const zone = clampPad(p.meta.landingAreas.length, pad);
      const saved = ds ? await ds.loadPlayer(DigStore.runId(p.meta.id, zone)).catch(() => ({ record: null, corrupt: false })) : null;
      if (saved?.record && saved.record.crew.left <= 0) return showOver(p, bytes, zone);
      await play(p, bytes, zone);
    }
  } catch (err) {
    if (token === loadToken) void showPlanets(`Couldn't open ${id}: ${errText(err)}`);
  }
}

// ---------- zones ----------

/** The planet's map with its landing zones and their runs (back and landing design, 4); `chosen` is picked first. */
async function showZones(p: PlanetData, bytes: Uint8Array, chosen?: number): Promise<void> {
  hudRoot.hidden = true;
  const ds = await digStore;
  let runs: RunSummary[] = [];
  if (ds) {
    try {
      runs = await ds.runs(p.meta.id, p.meta.landingAreas.length);
    } catch (err) {
      console.warn(`Could not read this planet's runs: ${errText(err)}`);
    }
  }
  const map = new ZoneMap(menu, p, runs, PLANET_TYPES[p.meta.typeId].name, chosen);
  map.onBack = () => void showPlanets();
  map.onChoose = (pad) => void land(p, bytes, pad, runs.find((r) => r.pad === pad));
}

/** Lands at a zone; a run there that is over is cleared first, so "Start again here" begins a new one. */
async function land(p: PlanetData, bytes: Uint8Array, pad: number, run: RunSummary | undefined): Promise<void> {
  if (landing) return;
  landing = true;
  try {
    if (runOver(run)) await clearRun(p, pad);
    await play(p, bytes, pad);
  } finally {
    landing = false;
  }
}
let landing = false;

/** The address loses ?planet=&pad= so a reload shows the planet list. */
function clearAddress(): void {
  if (location.search) history.replaceState(null, '', location.pathname);
}

/** Deletes one zone's run; the planet's other runs stay. */
async function clearRun(p: PlanetData, pad: number): Promise<void> {
  try {
    const ds = await digStore;
    await ds?.clearPlanet(DigStore.runId(p.meta.id, pad));
  } catch (err) {
    console.warn(`Could not clear the zone's run: ${errText(err)}`);
  }
}

/** A zone's run is over (back and landing design, 5): start again there, choose another zone, or leave. */
function showOver(p: PlanetData, bytes: Uint8Array, pad: number): void {
  const area = p.meta.landingAreas[pad];
  panel(`<h2>Your last crew member at ${esc(area?.name ?? 'this zone')} is gone. This run is over.</h2>
    <div class="list"><button type="button" data-new><b>New run here</b></button><button type="button" data-zones><b>Choose another zone</b></button></div>
    <button type="button" class="link" data-back>Back to the planets</button>`);
  const busy = () => menu.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = true));
  const closeVisit = async () => {
    busy();
    await session.stop();
    hudRoot.hidden = true;
  };
  const idle = () => menu.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = false));
  /** Runs a choice; when it throws, the buttons come back and the message says why. */
  const attempt = async (go: () => Promise<void>) => {
    try {
      await go();
    } catch (err) {
      console.warn(`Could not leave the finished run: ${errText(err)}`);
      idle();
    }
  };
  menu.querySelector<HTMLButtonElement>('[data-new]')!.onclick = () =>
    attempt(async () => {
      await closeVisit();
      await clearRun(p, pad);
      await play(p, bytes, pad);
    });
  menu.querySelector<HTMLButtonElement>('[data-zones]')!.onclick = () =>
    attempt(async () => {
      await closeVisit();
      clearAddress();
      await showZones(p, bytes, pad);
    });
  menu.querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => {
    busy();
    void leave();
  };
}

// ---------- play ----------

async function play(p: PlanetData, bytes: Uint8Array, pad: number): Promise<void> {
  pauseMenu.close();
  menu.hidden = true;
  hud.reset();
  closePanels();
  $('debug').hidden = true;
  hudRoot.hidden = false;
  session.onRunOver = () => {
    pauseMenu.close();
    closePanels();
    showOver(p, bytes, pad);
  };
  // The ship is away (flight design, part 1): the map to choose where to come down lies over the still world.
  session.onChoosePlace = (places) => {
    if (!places) {
      menu.hidden = true;
      return;
    }
    pauseMenu.close();
    closePanels();
    const map = new DescentMap(menu, p, places);
    map.onLeave = () => void leave();
    map.onChoose = (x, z) => {
      menu.hidden = true;
      session.comeDown(x, z);
    };
  };
  try {
    await session.start(p, bytes, pad);
  } catch (err) {
    await session.stop().catch(() => undefined);
    void showPlanets(`Couldn't open ${p.meta.id}: ${errText(err)}`);
    return;
  }
  hud.message('Click the view to look around; Esc frees the mouse and pauses.');
}

/**
 * Back to the planets from play (back and landing design, 2): no question; the visit saves once more, closes and
 * waits for its writes, then the planet list shows. The address loses ?planet=&pad= so a reload shows the list.
 */
async function leave(): Promise<void> {
  pauseMenu.close();
  closePanels();
  $('debug').hidden = true;
  try {
    await session.stop();
  } catch (err) {
    console.warn(`The visit did not close cleanly: ${errText(err)}`);
  }
  clearAddress();
  void showPlanets();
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
session.onFlight = (v, look, seat) => flightHud.update(v, look, seat);
hud.onChoosePiece = (i) => session.choosePiece(i);
hud.onChooseGroup = (g) => session.chooseGroup(g);

// ---------- debug panel ----------

{
  const tier = $<HTMLSelectElement>('debug-tier'), charge = $<HTMLSelectElement>('debug-charge');
  tier.innerHTML = `<option value="">Laser</option>${Array.from({ length: T.tools.tiers }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}`;
  charge.innerHTML = Array.from({ length: T.blockDig.chargeMax - T.blockDig.chargeMin + 1 }, (_, i) => `<option>${T.blockDig.chargeMin + i}</option>`).join('');
  tier.onchange = () => session.setTier(tier.value ? Number(tier.value) : null);
  charge.onchange = () => session.setChargeSize(Number(charge.value));
  // Mule jets (mule jets design, 4): None or Jets 1 to 3, to try every tier until the commerce module sells them.
  const jets = $<HTMLSelectElement>('debug-jets');
  jets.innerHTML = Array.from({ length: MAX_MULE_JETS + 1 }, (_, i) => `<option value="${i}">${i === 0 ? 'None' : `Jets ${i}`}</option>`).join('');
  jets.onchange = () => session.setMuleJets(Number(jets.value));
  const free = $<HTMLInputElement>('debug-free');
  free.onchange = () => {
    session.freeBuild = free.checked;
  };
  session.onDebug = () => {
    const d = $('debug');
    d.hidden = !d.hidden;
    tier.value = session.tierOverride === null ? '' : String(session.tierOverride);
    charge.value = String(session.chargeSize);
    jets.value = String(session.mule.jets.tier);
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
      debugFlight: () => session.debugFlight(),
      debugMuleJump: () => session.debugMuleJump(),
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
      debugSkyHour: (hour: number) => session.debugSkyHour(hour),
      debugWeather: (id: Parameters<typeof session.debugWeather>[0]) => session.debugWeather(id),
      debugSpace: (kind: Parameters<typeof session.debugSpace>[0]) => session.debugSpace(kind),
      debugDust: (share: number) => session.debugDust(share),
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
