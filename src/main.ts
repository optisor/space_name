import './style.css';
import './game/game.css';
import type { Looks } from './data/people';
import { handOf, TRADES } from './data/hands';
import { TALKS } from './data/talk';
import { typeOf } from './viewer/model';
import { facePictures, feelingPicture, type FacePictures } from './game/faces';
import { GroundGlass } from './ground/glass';
import { isRock } from './space/system';
import { Talk } from './game/talk';
import { STORY_IDS } from './data/stories';
import { guestsNow, talkHost } from './game/talkHost';
import { blobToPlanet } from './blob/planetBlob';
import { PLANET_TYPES, type PlanetTypeId } from './data/planetTypes';
import { TUNING as T } from './data/tuning';
import { MAX_MULE_JETS } from './game/muleJets';
import { OfficeScreen } from './game/officeScreen';
import { flightLine } from './game/office';
import { Bay, type CardDeeds, type ListKind, type SpecialDeeds } from './game/bay';
import { BuilderScreen } from './game/builderScreen';
import { GameSaves } from './game/saving';
import type { DescentPlaces } from './game/descentMap';
import { EquipmentScreen } from './game/equipmentScreen';
import { Hud } from './game/hud';
import { NO_BLOCK_ICONS, NO_ICONS, NO_BUILD_ICONS, Stage, makeBlockIcons, makeIcons, makeBuildIcons, makeOreIcons, minerPicture, padPicture, redrawSuitIcons, mulePictures, shipPicture, herPicture, NO_ORE_ICONS, type BlockIcons, type Icons, type BuildIcons, type OreIcons } from './game/itemIcons';
import { GameSession } from './game/session';
import { LiftPanel } from './game/liftPanel';
import { PieceScreen } from './game/pieceScreen';
import { StoresPanel } from './game/storesPanel';
import type { PlanetData } from './planetgen/generate';
import { HttpBlobStore } from './store/httpBlobStore';
import { DigStore, openIdbKv } from './voxel/store';
import { PauseMenu, wantsPauseMenu } from './game/pauseMenu';
import { gatherWords } from './game/launcher';
import { joinGames, newJourney, oldGames, type OldGame } from './game/joinGames';
import { siteEmpty, siteInfo } from './game/journey';
import { Mothership, StationScreen, StoreScreen, TradeScreen, type HerSelf, type CrewCard, type ShuttleCard } from './game/mothership';
import { DealerScreen, LawScreen } from './game/lawScreen';
import { BookScreen } from './game/bookScreen';
import { LibraryScreen } from './game/libraryScreen';
import type { Shuttle } from './game/fleet';
import { groundOf } from './data/ground';
import { SurveyScreen, type SurveyHost } from './game/surveyScreen';
import { HULLS, NO_PARTS, shipSpec, type HullId, type ShipId } from './data/ships';
import { haveKg } from './game/contracts';
import { ContractScreen } from './game/contractScreen';
import { jobCards, type CardFace, type WorkPictures } from './game/workCards';
import { specialJobCards, SpecialScreen, type SpecialFace } from './game/specialCards';
import { SpaceGame } from './space/spaceGame';
import { bodyOf, type Body } from './space/system';
import { CLIENTS } from './data/clients';
import { SPECIAL } from './data/special';
import { credits } from './game/trade';
import { callerLooks } from './data/callers';
import { bodyModel } from './encounter/bodies';
import { loadKit, type Kit } from './people/kit';
import { kitNow, onKit, setKit } from './people/kitNow';
import { bustPictures } from './people/bust';
import { InstructorView } from './game/instructorView';
import { Simulator } from './game/simulator';
import { LEVELS } from './data/levels';
import { badgeOf, bestOf, better, earned } from './game/levelScore';
import { craftOf, DRILLS } from './data/drills';
import { EXAMS } from './data/exams';
import { examCard } from './game/examCard';
import { isQuiet } from './game/quiet';
import { CRAFT, craftName, FIRST, isShuttle, keptFact, licenceFact, type Craft } from './game/licences';
import type { LeadTo } from './game/stationPlan';
import { passedCard, scoredCard, SeatScreen } from './game/simulatorScreen';
import { LICENCE_CR, type SimShip } from './data/lessons';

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
let mulePics: ReturnType<typeof mulePictures> | undefined;
if (stage) {
  try {
    mulePics = mulePictures(stage);
  } catch (err) {
    console.warn(`The mules' pictures could not be drawn: ${errText(err)}`);
  }
}
const hud = new Hud(hudRoot, icons, buildIcons, blockIcons);
hudRoot.insertAdjacentHTML('beforeend', `
  <div id="debug" hidden>
    <b>Debug</b>
    <label>Tier <select id="debug-tier"></select></label>
    <label>Charge size <select id="debug-charge"></select></label>
    <label>Mule jets <select id="debug-jets"></select></label>
    <label><input type="checkbox" id="debug-free"> Free building</label>
  </div>`);
hudRoot.hidden = true;
const menu = document.createElement('div');
menu.id = 'menu';
app.appendChild(menu);

const store = new HttpBlobStore('/api/blobs');
const digStore: Promise<DigStore | null> = openIdbKv(undefined, T.voxel.idbOpenTimeoutMs).then((kv) => (kv ? new DigStore(kv) : null));
const saves = new GameSaves(digStore);
const session = new GameSession(app, saves);
/** Space, and the mothership in it; without a second picture her screens still open, but she cannot be flown. */
let space: SpaceGame | null = null;
try {
  space = new SpaceGame(app, {
    voyage: () => session.mothership, cargo: () => session.loads.stores.kg() / 1000, save: () => session.saveNow(), pass: (s) => session.passInOrbit(s),
    shuttle: () => session.fleet.flying,
    shuttles: () => session.fleet.whole.length,
    arrived: (at, how) => (at.R ? void mothership(at.type === 'asteroid' ? 'She lies still beside the asteroid' : `She circles ${at.name}`) : station(how === 'tug' ? 'The tug brought her home' : '')),
    met: (at) => void meet(at),
    radio: (dt) => {
      const c = session.run.radio(dt);
      if (!c) return null;
      if (c.watch) return { who: 'Station watch', colour: '#6ab0ff', face: faceOf('caller-watch', callerLooks(711))?.say ?? '', says: c.watch.says, pay: 'You have the sealed box aboard', keys: [c.watch.yes.key, c.watch.no.key], left: c.left, of: T.special.callFor };
      const o = c.offer, who = CLIENTS[o.client];
      return { who: who.name, colour: who.colour, face: faceOf(`caller-${o.seed}`, callerLooks(o.seed))?.say ?? '', says: SPECIAL[o.kind].says, pay: `${SPECIAL[o.kind].name} · ${credits(o.cr)}`, left: c.left, of: T.special.callFor };
    },
    answer: (yes) => {
      const say = session.run.answer(yes);
      space?.prepare();
      return say;
    },
    lost, pause: () => {
      space?.hold(true);
      pauseMenu.open();
    },
  });
} catch (err) {
  console.warn(`Space could not be drawn: ${errText(err)}`);
}
if (space) space.view.modelOf = (b) => bodyModel(session.run.jobAt(b.id));
const screen = new EquipmentScreen(hudRoot, stage, icons, session.equipSource(), { blocks: blockIcons, ores: oreIcons, storage: buildIcons.storage, mules: mulePics });
const builderScreen = new BuilderScreen(hudRoot, blockIcons, session.builderSource());
builderScreen.onClose = () => session.builderClosed();
session.onBuilder = (open) => (open ? builderScreen.open() : builderScreen.close());
const storesPanel = new StoresPanel(hudRoot, { blocks: blockIcons, ores: oreIcons }, session.storesPanelSource());
storesPanel.onClose = () => session.storesClosed();
session.loadPics = { blocks: blockIcons, ores: oreIcons };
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
pauseMenu.onResume = () => (simulator.on ? simulator.resume() : space?.isFlying ? space.hold(false) : session.hold(false));
pauseMenu.onLeave = () => void leave();
/** Bumped by every planet open, so a slow load that was overtaken drops its result. */
let loadToken = 0;

const noSaveBanner = () => hud.banner("Progress can't be saved in this browser.");
saves.onNoSave = noSaveBanner;
void digStore.then((ds) => {
  if (!ds) noSaveBanner();
});

function panel(html: string): void {
  menu.classList.remove('clear');
  menu.innerHTML = `<div class="panel">${html}</div>`;
  menu.hidden = false;
}

// ---------- planets ----------

const typeIdOf = (id: string) => id.split('-')[0] as PlanetTypeId;
const nameOf = (id: string | null) => (id ? bodyOf(session.mothership.bodies, id)?.name ?? PLANET_TYPES[typeIdOf(id)]?.name ?? id : 'space');

/** The planets read last, the newest at the end: going back to one is quick. */
const read = new Map<string, Promise<{ p: PlanetData; bytes: Uint8Array }>>();
function readPlanet(id: string): Promise<{ p: PlanetData; bytes: Uint8Array }> {
  const had = read.get(id);
  read.delete(id);
  const r = had ?? (async () => {
    // An asteroid that comes for the station has the ground of the one there is.
    const bytes = await store.get(isRock(id) ? 'asteroid-1003' : id);
    if (!bytes) throw new Error('it is not among the planets any more');
    const p = await blobToPlanet(bytes);
    p.meta.id = id;
    return { p, bytes };
  })();
  read.set(id, r);
  r.catch(() => read.delete(id));
  for (const k of read.keys()) if (read.size > 2 && k !== session.openPlanet) read.delete(k);
  return r;
}
const metaOf = (id: string): Promise<PlanetData['meta'] | null> => readPlanet(id).then((r) => r.p.meta, () => null);

// ---------- the journey (flight design, part 2) ----------

/** Shows a panel whose buttons run what is given; the first is the usual one. */
function ask(title: string, text: string, choices: [label: string, sub: string, go: () => void][], error = ''): void {
  hudRoot.hidden = true;
  panel(`<h1>Deepcore</h1>${error ? `<p class="err">${esc(error)}</p>` : ''}<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
    <div class="list">${choices.map(([l, s], i) => `<button type="button" data-i="${i}"><b>${esc(l)}</b>${s ? `<span>${esc(s)}</span>` : ''}</button>`).join('')}</div>`);
  menu.querySelectorAll<HTMLButtonElement>('button[data-i]').forEach((b) => (b.onclick = () => {
    menu.querySelectorAll('button').forEach((o) => (o.disabled = true));
    choices[Number(b.dataset.i)][2]();
  }));
}

/** The first screen: reads the journey, and offers to go on with it, to join the games from before, or to begin. */
async function title(error?: string): Promise<void> {
  space?.hide();
  hudRoot.hidden = true;
  panel(`<h1>Deepcore</h1><p class="muted">Loading your journey…</p>`);
  await listPlanets();
  const { journey, corrupt, unread } = await saves.loadJourney();
  if (unread) {
    ask('Your journey could not be read', 'This browser did not answer. Nothing was changed: try again, or reload the page.', [['Try again', '', () => void title()]], error);
    return;
  }
  if (corrupt) error = 'Your saved journey is damaged and was set aside. Bases on the planets are kept.';
  if (!journey) {
    const ds = await digStore;
    const old = ds && !corrupt ? await oldGames(ds, metaOf).catch((err) => {
      console.warn(`Could not read the games from before: ${errText(err)}`);
      return null;
    }) : null;
    if (old?.games.length) return joinOld(ds!, old.games, old.skipped);
    ask('A new journey', 'A mothership docked at a station, a small crew and a shuttle. Fly to a world, land and mine.', [['Begin', '', () => void begin()]], error);
    return;
  }
  take(journey);
  if (session.isOver) return over();
  const n = session.crewLeft, at = session.mothership.at, place = session.aloft ? `aboard the mothership ${session.mothership.mode === 'fly' ? 'under way' : at.R ? `at ${at.name}` : 'at the station'}` : session.ship.leg.kind === 'descent' ? `on the way down to ${nameOf(session.where)}` : `on ${nameOf(session.where)}`;
  ask('Your journey', `${n} of your crew ${n === 1 ? 'is' : 'are'} left, ${place}.`, [['Go on', '', () => void goOn()], ['New journey', 'Start again from nothing', askNew]], error);
}

function askNew(): void {
  ask('Start again from nothing?', 'Your crew, the stores and every base on every planet are deleted.', [['Keep my journey', '', () => void title()], ['Delete it and begin a new one', '', () => void begin(true)]]);
}

/** A new journey, aboard the mothership; `clear` deletes the old one first. */
async function begin(clear = false): Promise<void> {
  try {
    await session.stop();
    if (clear) await saves.clear();
  } catch (err) {
    return title(`The old journey could not be deleted: ${errText(err)}`);
  }
  take(newJourney(Math.random()));
  session.saveNow();
  aboardHer('Welcome to the station. Your crew is ready. Before you may fly, you need a licence');
}

/** The games from before journeys become one (flight design, "One journey"): you say from which of them you go on. */
function joinOld(ds: DigStore, games: OldGame[], skipped: number, error = ''): void {
  const live = games.map((g, i) => ({ g, i })).filter(({ g }) => g.record.crew.left > 0);
  const go = async (i: number) => {
    panel('<h1>Deepcore</h1><h2>Bringing your games together…</h2><p class="muted">The old saves are kept as they are.</p>');
    try {
      await joinGames(ds, games, i, metaOf);
      await title();
      if (!live.length) hud.message('Nobody was left in your games: a new crew takes over your bases');
    } catch (err) {
      console.warn(err);
      joinOld(ds, games, skipped, `Your games could not be brought together: ${errText(err)}. Nothing was changed.`);
    }
  };
  if (live.length < 2 && !error) return void go(live[0]?.i ?? 0);
  const left = skipped ? ` ${skipped} saved game${skipped === 1 ? '' : 's'} could not be read and ${skipped === 1 ? 'is' : 'are'} left out.` : '';
  ask('Your games become one journey', `One crew and one mothership for everything you have built. Every base stays where it is; what the other landers carry goes to the mothership.${left} Where do you want to go on?`,
    (live.length ? live : [{ g: games[0], i: 0 }]).map(({ g, i }) => {
      const r = g.record, built = r.base ? r.base.modules.length + r.base.hatches.length + r.base.lifts.length : 0;
      return [`${nameOf(g.planetId)} ${g.planetId.split('-')[1]} · zone ${g.pad + 1}`, `${r.crew.left} of the crew · ${built} thing${built === 1 ? '' : 's'} built`, () => void go(i)];
    }), error);
}

/** Goes on where the journey stands. */
async function goOn(): Promise<void> {
  if (session.aloft || !session.where) return aboardHer('');
  await openPlanet(session.where, null);
}

async function groundPlaces(id: string, p: PlanetData): Promise<DescentPlaces> {
  const g = await saves.ground(id);
  return { work: session.workPlaces(p, g), sites: g ? g.sites.filter((s) => !siteEmpty(s)).map(siteInfo) : [], wrecks: (g?.wrecks ?? []).filter((w) => !w.job) };
}

// ---------- the mothership (space flight design) ----------

/** The ids of every planet there is: each has its place round the star. */
let planetIds: string[] = [];
async function listPlanets(): Promise<void> {
  planetIds = await store.list().then((l) => l.map((b) => b.id), (err) => {
    console.warn(`The planets could not be listed: ${errText(err)}`);
    return planetIds;
  });
}
function take(j: Parameters<GameSession['takeJourney']>[0]): void {
  session.takeJourney(j, planetIds);
  space?.prepare();
}

const pictures = { blocks: blockIcons, ores: oreIcons, items: icons };
const shipPictures = new Map<string, string>();
/** A shuttle's picture, drawn once for each way it looks. */
function pictureOfShip(s: Shuttle): string {
  const key = `${s.id}${JSON.stringify(s.parts)}${s.wrecked}`;
  let src = shipPictures.get(key);
  if (src === undefined) {
    try {
      src = stage ? shipPicture(stage, s.id, s.parts, s.wrecked, 200) : '';
    } catch (err) {
      console.warn(`A shuttle could not be drawn: ${errText(err)}`);
      src = '';
    }
    shipPictures.set(key, src);
  }
  return src;
}
/** A lander as the office shows it: as bought, whole or wrecked. */
const pictureOfKind = (id: ShipId, wrecked: boolean): string => pictureOfShip({ n: 0, id, parts: NO_PARTS(), wrecked });
const hullPictures = new Map<string, string>();
/** A mothership as the office shows it, bigger for a bigger hull; drawn once. */
function pictureOfHull(id: HullId, alone = false): string {
  const key = `${id}${alone}`;
  let src = hullPictures.get(key);
  if (src === undefined) {
    try {
      src = stage ? herPicture(stage, id, alone ? 180 : 120, alone) : '';
    } catch (err) {
      console.warn(`A mothership could not be drawn: ${errText(err)}`);
      src = '';
    }
    hullPictures.set(key, src);
  }
  return src;
}
const drawn = (what: string, make: (s: Stage) => string): string => {
  try {
    return stage ? make(stage) : '';
  } catch (err) {
    console.warn(`${what} could not be drawn: ${errText(err)}`);
    return '';
  }
};
/** Faces for talking, each drawn the first time it is seen: the real person once the kit is here, the drawn bust till then. */
const faces = new Map<string, FacePictures | null>();
// Those drawn before the real people came are drawn again.
onKit(() => faces.clear());
function faceOf(id: string, looks: Looks): FacePictures | null {
  let f = faces.get(id);
  if (f === undefined) {
    f = null;
    const kit = kitNow();
    if (stage && kit) {
      try {
        f = bustPictures(stage, kit, id, looks, 360);
      } catch (err) {
        console.warn(`A real face could not be drawn: ${errText(err)}`);
      }
    }
    try {
      if (stage && !f) f = facePictures(stage, id, looks, 360);
    } catch (err) {
      console.warn(`A face could not be drawn: ${errText(err)}`);
    }
    faces.set(id, f);
  }
  return f;
}
/** Whoever rides with you, as they feel. */
const riders = new Map<string, string>();
const groundGlass = new GroundGlass(hudRoot, (f) => {
  const key = `${f.id}/${f.mood}`;
  let src = riders.get(key);
  if (src === undefined) riders.set(key, (src = drawn('A passenger', (s) => feelingPicture(s, f.id, f.looks, f.mood, 208))));
  return src;
});
groundGlass.onChoose = (n) => session.specialGround.choose(n);
session.onSpecial = (h) => groundGlass.update(h);
const crewCards = (): CrewCard[] => session.crew.people.map((p, i) => {
  const h = handOf(p.id)!, t = h.trade && TRADES[h.trade];
  return { name: h.name, picture: faceOf(p.id, h.looks)?.rest ?? '', trade: t ? `${t.name}${h.level === 2 ? ' ★' : ''}` : 'Crew', does: t?.does ?? '', hurt: p.hurt, next: i === 0 };
});
/** What the cards of work show (contracts design). */
const workPictures: WorkPictures = {
  blocks: blockIcons, ores: oreIcons, items: icons, builds: buildIcons,
  wreck: drawn('A wreck', (s) => shipPicture(s, 'scout', NO_PARTS(), true, 256)), miner: drawn('A miner', (s) => minerPicture(s, 256)), pad: drawn('A pad', (s) => padPicture(s, 256)),
};
// The pictures with somebody in a suit, drawn before the real people came, are drawn again.
onKit(() => {
  if (!stage) return;
  try {
    redrawSuitIcons(stage, icons);
  } catch (err) {
    console.warn(`The suits' pictures could not be drawn again: ${errText(err)}`);
  }
  workPictures.miner = drawn('A miner', (s) => minerPicture(s, 256)) || workPictures.miner;
});
const myWork = () => [...jobCards(session.work(planetIds), workPictures), ...specialJobCards(session.specialWork(planetIds))];
const shuttleCards = (): ShuttleCard[] => session.fleet.list.map((s) => {
  const spec = shipSpec(s.id, s.parts);
  return { n: s.n, name: spec.name, picture: pictureOfShip(s), holdKg: spec.holdKg, seats: spec.seats, wrecked: s.wrecked, flies: s === session.fleet.flying, rented: session.office.isRented(s.n) };
});
const her = (): HerSelf => {
  const y = session.mothership;
  return { get fuel() { return y.fuel; }, get tank() { return y.frame.tank; }, get reach() { return y.reach; }, addFuel: (t) => (y.fuel = Math.min(y.frame.tank, y.fuel + t)) };
};

/** Aboard her, wherever she is: under way, docked, or round a world. */
function aboardHer(note: string): void {
  const y = session.mothership;
  if (y.mode === 'fly') void fly();
  else if (y.at.R) void mothership(note || (session.noLander ? 'There is no lander aboard: fly to the station for one' : 'The shuttle is on her nose, its air full'));
  else station(note);
}

/** Her picture behind a screen. */
function behind(): void {
  walkOn = null;
  loadToken++;
  pauseMenu.close();
  closePanels();
  $('debug').hidden = true;
  hudRoot.hidden = true;
  space?.stop();
  space?.show();
  session.scene.covered = !!space;
}

/** Docked: you stand in the bay beside your ship (station design); without a picture of it the list is all there is. */
function station(note: string): void {
  behind();
  session.atStation();
  // The end of a trip, however she came: by herself, towed, or a reload that saved her coming in (flight office design).
  const said = session.docked();
  if (session.isOver) return;
  const rent = session.life(planetIds).rentNews();
  note = [said, note, session.specialNews(), session.lawNote, session.laws.news(session.mothership.time), rent].filter(Boolean).join(' · ');
  try {
    bay ??= new Bay(app, {
      life: () => session.life(planetIds), laws: () => ({ laws: session.laws, clock: session.mothership.time }), buyer: () => session.buyer(), flight: () => flightLine(session.office, session.flightDue(), session.toEarn && session.licences.first(session.toEarn)), use: (n) => session.useShuttle(n), bought: () => session.bought(), cargoKg: () => session.loads.stores.kg(), work: () => session.work(planetIds), special: () => session.specialWork(planetIds), shut: () => session.run.shut(), pictures: workPictures,
      clock: () => session.mothership.time, pass: (s) => session.passAtStation(s), rest: (s) => session.rest(s),
      talk: (id) => (isQuiet(id) ? session.run.quietTalk(id, talkHost(session.talking(planetIds))) : TALKS[id] ? new Talk(id, TALKS[id], talkHost(session.talking(planetIds))) : null), face: faceOf, guests: () => {
        const g = guestsNow(session.talking(planetIds));
        g.list.push(...session.run.quietGuest());
        return g;
      }, said: () => session.saveNow(),
      next: nextStep,
      wall: () => ({ licences: CRAFT.filter((c) => session.licences.has(c)), picture: drawnCraft, diploma: session.memory.get('sim.licence') > 0, stars: session.contracts.stars, worlds: session.memory.worlds, lost: session.memory.lost.map((l) => l.name), ends: Object.fromEntries(STORY_IDS.map((t) => [t, session.memory.get(`${t}.end`)])) }),
    });
    bay.onList = quickList;
    bay.onWork = openContract;
    bay.onSpecial = openSpecial;
    bay.onAway = () => void fly();
    menu.hidden = true;
    space?.hide();
    session.scene.covered = true;
    bay.enter('ship', note, false);
  } catch (err) {
    console.warn(`The bay could not be drawn: ${errText(err)}`);
    bay?.close();
    bay = null;
    space?.show();
    session.scene.covered = !!space;
    quickList('all', 'The bay could not be drawn in this browser');
  }
}

let bay: Bay | null = null;
// Also told when a journey is taken up.
session.onHull = (hull) => {
  space?.view.setHull(hull);
  bay?.setHull(hull);
};
/** Closes the list that is open over the station, and you walk on. */
let walkOn: ((board?: boolean) => void) | null = null;
/** Over the station as you stand in it: all there is to do while docked, or what the trader buys. */
function quickList(what: ListKind, note = ''): void {
  const host = { stores: session.loads.stores, station: session.station, crew: session.crewLeft, her: her(), market: session.market, clock: () => session.mothership.time, changed: () => session.saveNow(), sold: (cr: number) => session.sold(cr), work: myWork, pictures, laws: session.laws, rent: () => session.life(planetIds).rentADay, flight: () => flightLine(session.office, session.flightDue(), session.toEarn && session.licences.first(session.toEarn)) };
  walkOn = bay && ((board = false) => {
    walkOn = null;
    menu.hidden = true;
    menu.classList.remove('clear');
    if (board) bay?.enter('board');
    else bay?.resume();
  });
  if (what === 'office') {
    // Taken now: the office's screen puts its own way back in `walkOn`.
    const resume = walkOn;
    return openOffice(() => (resume ? resume() : quickList('all')));
  }
  if (what === 'simLander' || what === 'simHer') return openSeat(what === 'simLander' ? 'lander' : 'her');
  if (what === 'survey') {
    const s = new SurveyScreen(menu, { ...surveyHost(planetIds.filter((id) => groundOf(id))), buy: (w, d) => session.buySurvey(w, d) });
    s.onBack = () => (walkOn ? walkOn() : quickList('all'));
    return;
  }
  if (what === 'laws' || what === 'dealer') {
    const h = { laws: session.laws, market: session.market, stars: session.contracts.stars, clock: () => session.mothership.time, ores: pictures.ores, found: session.surveys.known().ores, stores: [session.station, session.loads.stores], changed: () => session.saveNow() };
    (what === 'laws' ? new LawScreen(menu, h) : new DealerScreen(menu, h)).onBack = () => (walkOn ? walkOn() : quickList('all'));
    return;
  }
  if (what === 'shelves') {
    new StoreScreen(menu, host).onBack = () => walkOn?.();
    return;
  }
  if (what === 'stones') {
    new LibraryScreen(menu, { found: session.surveys.known(), oreIcon: (o) => pictures.ores[o], blockIcon: (m) => pictures.blocks[m] }).onBack = () => walkOn?.();
    return;
  }
  if (what === 'books') {
    new BookScreen(menu, { oreIcon: (o) => pictures.ores[o], blockIcon: (m) => pictures.blocks[m] }).onBack = () => walkOn?.();
    return;
  }
  if (what === 'trade') {
    new TradeScreen(menu, host).onBack = () => walkOn?.();
    return;
  }
  const s = new StationScreen(menu, host, note, !!bay), out = (then: () => void) => () => {
    walkOn = null;
    bay?.close();
    then();
  };
  s.onLeave = out(() => void leave());
  s.onAway = out(() => void fly());
  s.onBay = (board) => walkOn?.(board);
  s.onSurvey = () => quickList('survey');
  s.onLaws = () => quickList('laws');
  s.onOffice = () => quickList('office');
  s.onSimulator = (ship) => quickList(ship === 'lander' ? 'simLander' : 'simHer');
}
// ---------- the flight simulator (simulator design) ----------

/** Who teaches in it: a face of light. */
const INSTRUCTOR: Looks = { body: 'woman', cloth: 0xe9eef2, trim: 0x7fc8c0, skin: 0xe8eef2, hair: 0xd8d8d8, style: 'short', tall: 1, age: 0.2 };
const instructorView = new InstructorView(app, `${import.meta.env.BASE_URL}sim/`);
const noMenu = () => {
  menu.hidden = true;
  menu.classList.remove('clear');
};
/** Up, and at the list of the seat again. */
const toList = (ship: SimShip) => ({ name: 'Back to the list', go: () => void standUp().then(() => bay && quickList(ship === 'lander' ? 'simLander' : 'simHer')) });
const LEVEL_PICTURES = `${import.meta.env.BASE_URL}sim/levels/`;
const simulator: Simulator = new Simulator({
  root: app, view: instructorView, space, read: readPlanet, planets: () => planetIds, help: () => session.pilotHelp,
  wire: (s) => {
    s.onHud = (h) => hud.update(h);
    s.onFade = (v) => hud.fade(v);
    s.onSway = (x, y) => hud.sway(x, y);
  },
  loading: (text) => {
    if (text === null) return noMenu();
    if (!menu.querySelector('#sim-load')) panel('<h2>Flight simulator</h2><p id="sim-load" class="muted"></p>');
    $('sim-load').textContent = text;
  },
  flies: (ship) => {
    noMenu();
    hud.reset();
    hudRoot.hidden = ship !== 'lander';
    instructorView.show(true, faceOf('sim-instructor', INSTRUCTOR));
  },
  pause: () => pauseMenu.open(),
  message: (text, warn) => (simulator.ship === 'her' ? space?.cockpit.tell(text, 3) : hud.message(text, warn)),
  get: (name) => session.memory.get(name),
  set: (name, v) => {
    session.memory.set(name, v, session.mothership.time);
    // Her exam, passed once more, is a licence once more.
    const again = CRAFT.find((c) => licenceFact(c) === name);
    if (again) session.memory.set(keptFact(again), 0, session.mothership.time);
    session.saveNow();
  },
  diploma: () => {
    session.market.money += LICENCE_CR;
    return `All ten lessons: you have your flying school diploma. It hangs in your room, and the station pays you ${LICENCE_CR} cr`;
  },
  passed: (l, diploma) => {
    const craft = craftOf(l), next = DRILLS[craft].find((k) => k.n === l.n + 1), exam = { name: 'Take the exam', go: () => void simulator.start(l.ship, EXAMS[craft]) }, mine = session.licences.has(craft);
    passedCard(menu, l, diploma, [
      ...(next ? [{ name: `Next: ${next.name}`, go: () => void simulator.start(l.ship, next) }] : []), ...(mine ? [] : [exam]),
      { name: 'Fly it again', go: () => void simulator.start(l.ship, l) }, toList(l.ship),
    ]);
  },
  examined: (e, f) => {
    const again = { name: f.passed ? 'Fly it again' : 'Take it again', go: () => void simulator.start(e.ship, e) }, list = toList(e.ship), room = { name: 'Back to the room', go: () => void standUp() };
    examCard(menu, e, f, DRILLS[e.craft], (l) => void simulator.start(e.ship, l), !f.passed ? [again, list] : session.toEarn ? [room, list, again] : [list, room, again]);
  },
  scored: (l, now, before, badge) => {
    const worn = badgeOf(session.memory);
    // The best one is new: somebody at the station has a word to say about it.
    if (badge !== null && worn > session.memory.get('did.badge')) {
      session.memory.set('did.badge', worn, session.mothership.time);
      session.saveNow();
    }
    const next = LEVELS.find((k) => k.n === l.n + 1);
    scoredCard(menu, l, now, before, badge, `${LEVEL_PICTURES}${l.id}.jpg`, better(now, before), [
      ...(next ? [{ name: `Next: ${next.n}. ${next.name}`, go: () => void simulator.start('lander', next) }] : []),
      { name: 'Fly it again', go: () => void simulator.start('lander', l) }, toList('lander'),
    ]);
  },
  failed: (why) => void standUp(why),
});
/** The list at one of its seats. */
function openSeat(ship: SimShip): void {
  const s = new SeatScreen(menu, ship, {
    passed: (l) => simulator.isPassed(l), diploma: () => session.memory.get('sim.licence') > 0, licences: session.licences, worlds: planetIds, picture: drawnCraft,
    best: (l) => bestOf(session.memory, l), earned: (k) => earned(session.memory, k), pictures: LEVEL_PICTURES,
    advice: simulator.advice, voice: simulator.voice,
    switched() {
      if (this.advice !== simulator.advice) simulator.advise(this.advice);
      if (this.voice !== simulator.voice) simulator.speak(this.voice);
    },
  });
  const sit = (what: Parameters<Simulator['start']>[1]) => {
    walkOn = null;
    noMenu();
    bay?.close();
    void simulator.start(ship, what);
  };
  s.onBack = () => (walkOn ? walkOn() : quickList('all'));
  s.onLesson = s.onLevel = s.onExam = sit;
  s.onFree = sit;
}
/** Any ship's picture, as bought. */
const drawnCraft = (id: Craft): string => (isShuttle(id) ? pictureOfKind(id, false) : pictureOfHull(id, true));
/** What comes next for one who begins (ship looks design, "A new game"): the licences of the ships that wait for them, then the first flight. */
function nextStep(): { text: string; to: LeadTo } | null {
  const id = session.toEarn;
  if (id && session.licences.kept(id)) return { text: session.licences.first(id), to: 'bar' };
  if (id) return { text: `Next: earn your ${craftName(id)} licence in the simulator, the ${isShuttle(id) ? 'orange' : 'blue'} seat`, to: isShuttle(id) ? 'lander' : 'her' };
  return session.memory.get(FIRST) ? { text: 'Next: your first flight. It is paid, and the door to your ship is open', to: 'gate' } : null;
}
/** Out of the seat, and on your feet beside it. */
async function standUp(why = ''): Promise<void> {
  pauseMenu.close();
  noMenu();
  hudRoot.hidden = true;
  hud.reset();
  await simulator.end().catch((err) => console.warn(`The simulator did not close cleanly: ${errText(err)}`));
  space?.view.setHull(session.hull);
  session.scene.covered = true;
  if (bay) bay.enter('back', why, !!why);
  else station(why);
}
pauseMenu.own = () => (!simulator.on ? null : [
  { name: 'Start again', go: () => simulator.again() },
  { name: simulator.advice ? 'Fly without advice' : 'Fly with advice', go: () => {
    simulator.advise(!simulator.advice);
    simulator.resume();
  } },
  ...(simulator.advice ? [{ name: simulator.voice ? 'Voice off' : 'Voice on', go: () => {
    simulator.speak(!simulator.voice);
    simulator.resume();
  } }] : []),
  { name: 'Back to the room', go: () => void standUp() },
]);

/** A card of the board, opened in the trading post: what it asks, and whether you want it. */
function openContract(f: CardFace, does: CardDeeds): void {
  const s = new ContractScreen(menu, f, {
    pictures: workPictures, money: session.market.money, stars: session.contracts.stars, parts: session.contracts.parts, afterDrop: session.contracts.afterDrop(), machines: (k) => session.buyer().stock[k],
    have: (w) => (w.kind === 'goods' ? haveKg(w.good, [session.loads.stores, session.station]) : 0),
  });
  const back = (note = '') => {
    walkOn = null;
    menu.hidden = true;
    menu.classList.remove('clear');
    bay?.resume(note);
  };
  walkOn = s.onBack = () => back();
  s.onTake = () => back(does.take());
  s.onHand = () => back(does.hand());
  s.onDrop = () => back(does.drop());
}
/** A piece of special work, opened in the trading post (special contracts design). */
function openSpecial(f: SpecialFace, does: SpecialDeeds): void {
  const client = (f.kind === 'offer' ? f.offer : f.job).client, s = new SpecialScreen(menu, f, { money: session.market.money, client: session.specialWork(planetIds).clients.find((c) => c.id === client) });
  const back = (note = '') => {
    walkOn = null;
    menu.hidden = true;
    menu.classList.remove('clear');
    bay?.resume(note);
  };
  walkOn = s.onBack = () => back();
  s.onTake = () => back(does.take());
  s.onCollect = () => back(does.collect());
  s.onDrop = () => back(does.drop());
}
const surveyHost = (worlds: string[]): SurveyHost => ({ surveys: session.surveys, worlds, money: () => session.market.money, open: async (id) => (await readPlanet(id)).p, pictures });
/** The survey of the world you are at, to read; Esc or Tab goes back too. */
function readSurvey(id: string, back: () => void): void {
  const s = new SurveyScreen(menu, surveyHost([id]), id);
  walkOn = s.onBack = () => {
    walkOn = null;
    menu.classList.remove('clear');
    back();
  };
}
pauseMenu.survey = () => {
  const id = session.openPlanet;
  return !space?.isFlying && id && session.surveys.grade(id) !== null ? () => readSurvey(id, () => pauseMenu.open()) : null;
};
window.addEventListener('keydown', (e) => {
  if (!walkOn || e.repeat || !['Tab', 'Escape'].includes(e.code)) return;
  e.preventDefault();
  walkOn();
});

/**
 * The keys fly her. From the dock only once the flight is paid: else the flight office's screen (flight office design),
 * whose Back puts you where you stood, by the door to the ship or at her steps.
 */
async function fly(): Promise<void> {
  if (space && session.mothership.mode === 'dock' && !session.undock()) return openOffice(() => (bay ? bay.enter('back') : quickList('all')));
  await flyOff();
}

/** The flight office over the station; `back`: where Back goes. Go undocks, once the flight is paid. */
function openOffice(back: () => void): void {
  // The end is checked at the office too: if no flight can be paid for, the session's own end screen shows.
  if (session.stranded()) return;
  behind();
  menu.hidden = false;
  const s = new OfficeScreen(menu, {
    desk: () => session.buyer(), her: () => ({ fuel: session.mothership.fuel, tank: session.mothership.frame.tank }), worth: () => session.flightWorth(),
    pay: (sell) => session.payFlight(sell), fuel: (t) => session.officeFuel(t), buyFuel: (t) => session.buyFuel(t), tanks: (n) => session.officeTanks(n), buyTanks: (n) => session.buyTanks(n),
    changed: () => session.bought(), ship: pictureOfKind, hull: (id) => pictureOfHull(id),
  });
  walkOn = s.onBack = () => {
    walkOn = null;
    menu.hidden = true;
    menu.classList.remove('clear');
    // In the bay her picture goes again, as it does on docking: left up, it would cover the bay.
    if (bay) {
      space?.hide();
      session.scene.covered = true;
    }
    back();
  };
  s.onGo = () => {
    if (!session.undock()) return s.draw();
    walkOn = null;
    bay?.close();
    void flyOff();
  };
}

/** The keys fly her, from the dock, out of orbit, or on from where she was. */
async function flyOff(): Promise<void> {
  space?.prepare();
  if (!space) return ask('Space could not be drawn', 'This browser gave the game no second picture, and the mothership cannot be flown without it. Reload the page to try again.', [['Back', '', () => void title()]]);
  const token = ++loadToken;
  pauseMenu.close();
  closePanels();
  $('debug').hidden = true;
  hudRoot.hidden = true;
  if (session.openPlanet) {
    panel('<p class="muted">Leaving orbit…</p>');
    menu.classList.add('clear');
    await session.stop().catch((err) => console.warn(`The visit did not close cleanly: ${errText(err)}`));
    if (token !== loadToken) return;
  }
  menu.hidden = true;
  menu.classList.remove('clear');
  session.scene.covered = true;
  space.fly();
}

/** She lies beside a place in space where there is work: it is played, and she flies on. */
async function meet(at: Body): Promise<void> {
  const scene = space && !space.isPlaying && session.run.scene(at.id);
  if (!space || !scene) return;
  const e = await space.play(scene, at), say = session.run.over(at.id, e);
  if (session.isOver) return;
  if (session.mothership.meet(session.run.meetings())) space.prepare();
  space.cockpit.tell(say, 12);
}

/** She fell onto a world: the journey is over (ships and money design, "Losing"). */
function lost(at: { name: string }): void {
  session.end(`The mothership fell onto ${at.name}, with everyone aboard.`);
}

/** The mothership's screen, over the world she circles (flight design, part 2). */
async function mothership(note: string): Promise<void> {
  behind();
  // The pods that circle this world come aboard first, and more of them whenever her hold has room again.
  const at = session.mothership.at, pods = gatherWords(session.gatherPods()), screen = new Mothership(menu, {
    planet: at.id, name: at.name, aboard: session.loads, crew: session.crewLeft, her: her(), changed: () => {
      session.gatherPods();
      session.saveNow();
    }, work: myWork, survey: () => session.surveys.report(at.id), pictures, shuttles: shuttleCards, use: (n) => session.useShuttle(n), team: crewCards, lead: (i) => session.choose(i),
    open: async (id) => {
      const { p } = await readPlanet(id);
      return { p, own: id === session.openPlanet ? session.placesHere() : await groundPlaces(id, p) };
    },
  }, [note, pods, session.laws.duties(session.mothership.time)].filter(Boolean).join(' · '));
  screen.onLeave = () => void leave();
  screen.onAway = () => void fly();
  screen.onSurvey = () => readSurvey(at.id, () => void mothership(''));
  screen.onGo = (id, to) => {
    if (id !== session.openPlanet) return void openPlanet(id, to);
    menu.hidden = true;
    menu.classList.remove('clear');
    space?.hide();
    session.scene.covered = false;
    hudRoot.hidden = false;
    session.comeDown(to.x, to.z);
  };
}

/** The lander is away: it docks, or (its pilot dead) the next of the crew is already aboard. */
session.onMothership = (note, docked) => {
  pauseMenu.close();
  closePanels();
  hudRoot.hidden = true;
  if (!space || !docked) return void mothership(note);
  session.scene.covered = true;
  void space.dock().then(() => mothership(note));
};

/** Opens a planet: where the journey stands on it, or (`to`) on the way down to a place. */
async function openPlanet(id: string, to: { x: number; z: number; stand?: boolean } | null): Promise<void> {
  const token = ++loadToken;
  menu.classList.remove('clear');
  panel(`<h2>${esc(nameOf(id))}</h2><p id="progress" class="muted">Loading…</p>`);
  try {
    const { p, bytes } = await readPlanet(id);
    if (token !== loadToken) return;
    // A way down to another world: not without the fuel to land.
    const no = to && !to.stand ? session.descentRefusal(typeOf(p).gravity) : null;
    if (no) return void mothership(no);
    await p.volume.loadAll((done, total) => {
      if (token === loadToken) $('progress').textContent = `Unpacking the underground… ${Math.round((done / total) * 100)}%`;
    });
    if (token !== loadToken) return;
    hud.reset();
    closePanels();
    await session.start(p, bytes, to);
    if (session.isOver) return;
    session.scene.covered = false;
    space?.hide();
    menu.hidden = true;
    hudRoot.hidden = false;
    hud.message('Click the view to look around; Esc frees the mouse and pauses.');
  } catch (err) {
    console.warn(err);
    await session.stop().catch(() => undefined);
    session.scene.covered = false;
    if (token === loadToken) void title(`Couldn't open ${nameOf(id)}: ${errText(err)}`);
  }
}

/** There is no going on (flight design, "The end"; ships and money design, "Losing"). */
function over(): void {
  // No way back from here: Tab or Esc would put you in the bay of an ended journey.
  walkOn = null;
  bay?.close();
  pauseMenu.close();
  closePanels();
  $('debug').hidden = true;
  session.scene.covered = false;
  space?.hide();
  const why = session.whyOver;
  ask(why ? 'This journey is over' : 'The last of your crew is gone', why ?? 'This journey is over.', [['Begin a new journey', 'From nothing: the old bases are cleared away', () => void begin(true)]]);
}
session.onRunOver = over;

/** Leaves play for the first screen (back and landing design, 2): no question; the journey is saved once more. */
async function leave(): Promise<void> {
  pauseMenu.close();
  closePanels();
  menu.classList.remove('clear');
  $('debug').hidden = true;
  loadToken++;
  space?.stop();
  try {
    if (session.openPlanet) await session.stop();
    else {
      session.saveNow();
      await saves.flush();
    }
  } catch (err) {
    console.warn(`The visit did not close cleanly: ${errText(err)}`);
  }
  session.scene.covered = false;
  if (location.search) history.replaceState(null, '', location.pathname);
  void title();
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
session.onSway = (x, y) => hud.sway(x, y);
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

/**
 * `?planet=…&pad=…` (the viewer's link) goes down to that landing zone when the crew is aboard the mothership or there is
 * no journey yet; a dev build's `&stand=1` puts the lander there at once.
 */
async function start(): Promise<void> {
  const q = new URLSearchParams(location.search), id = q.get('planet');
  if (!id) return title();
  const { journey, unread, corrupt } = await saves.loadJourney(), ds = await digStore;
  if (unread || corrupt || (!journey && ds && (await ds.oldRuns()).length)) return title();
  await listPlanets();
  take(journey ?? newJourney());
  if (session.isOver) return over();
  if (!session.aloft) return session.where === id ? goOn() : title(`Your crew is on ${nameOf(session.where)}: fly up first`);
  try {
    session.mothership.place(id);
    const zones = (await readPlanet(id)).p.meta.landingAreas, a = zones[Math.max(0, Math.min(zones.length - 1, Math.round(Number(q.get('pad'))) || 0))];
    await openPlanet(id, { x: a.x, z: a.z, stand: import.meta.env.DEV && q.get('stand') === '1' });
  } catch (err) {
    void title(`Couldn't open ${id}: ${errText(err)}`);
  }
}
void start();

/**
 * The real people: loaded once the first picture is up, without holding up the start. Their six body variants are made
 * one an idle moment (each takes a tenth of a second or so); then whatever draws people is given the kit. Until then,
 * and if they cannot be loaded, the crowd is drawn as figures.
 */
function warmPeople(kit: Kit): void {
  const later = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 30));
  const next = () => {
    try {
      if (kit.warm()) later(next);
      else setKit(kit);
    } catch (err) {
      console.warn(`The people could not be made: ${errText(err)}`);
    }
  };
  later(next);
}
requestAnimationFrame(() => void loadKit(`${import.meta.env.BASE_URL}people/`).then(warmPeople, (err) => console.warn(`The people files could not be loaded: ${errText(err)}`)));

// Dev builds only: lets browser checks reach the session and the scene.
if (import.meta.env.DEV) {
  Object.assign(window, {
    game: {
      session, scene: session.scene, space, saves, simulator,
      get bay() { return bay; },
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
