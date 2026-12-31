import * as THREE from 'three';
import { ITEMS, ITEM_IDS, type ItemId } from '../data/items';
import type { Action } from '../data/keys';
import { MODULES, BUILD_KINDS, BUILD_NAMES, type BuildKind, type ModuleKind } from '../data/modules';
import { AimGlow } from './aimGlow';
import { aimTag } from './hud';
import { BuildMenu, backAction, clickAction, turnKeyTurns, wheelAction, type MenuPhase } from './buildMenu';
import { TUNING as T } from '../data/tuning';
import { blockRefusal as decorBlockRefusal, decorRefusal, placementBox, type FootBox } from '../decor/build';
import { Roller, type RollWorld } from '../decor/roll';
import { decorHint } from '../decor/hint';
import { KIND } from '../decor/kinds';
import { H, KIND_AT, STRIDE, X, Y, Z, standOf } from '../decor/shape';
import { WRECK_BASE } from '../decor/scatter';
import { lootText, wreckLoot } from '../decor/wrecks';
import { DecorState } from '../decor/state';
import type { DecorField } from '../decor/field';
import { CRUMBLED, VENT_BROKEN } from '../decor/yield';
import { type RecipeId } from '../data/recipes';
import { material, seals } from '../geology/materials';
import type { PlanetData } from '../planetgen/generate';
import { DIFFICULTY_LABELS } from '../planetgen/landing';
import { realSky, shiftForParent } from '../sky/realSky';
import type { StarSystem } from '../sky/system';
import { Voyage } from '../space/voyage';
import { callsAhead, forecastChip, forecastLines, spaceNow, type Space } from '../weather/forecast';
import { coughAt } from '../data/levels';
import type { Gate } from '../data/lessons';
import { craftName, FIRST, keptFact, Licences, type Craft } from './licences';
import { badgeOf } from './levelScore';
import { WEATHER_NAMES, Weather, devilsNear, gustAt, newWeatherNow, type Devil, type WeatherId } from '../weather/weather';
import { eruptionOf, frostOf, geyserAt, type SpaceKind } from '../weather/space';
import type { Frost, Plume } from '../render/spaceView';
import { hash3 } from '../core/random';
import type { DoseEvent } from './dose';
import { ICE } from '../geology/materials';
import type { WeatherLook } from '../render/weatherView';
import { farHeight } from '../render/farLand';
import { dustyLooked, screenOverDust } from './panelDust';
import { dayLengthText, newSkyNow, skyAt, anySunUp, skyChipText, type SkyNow, type SunNow } from '../sky/sky';
import { WORLD_LOOKS } from '../render/presets';
import { PlanetScene } from '../scene/planetScene';
import { resource } from '../data/resources';
import { typeOf } from '../viewer/model';
import { crackStage, health } from '../voxel/damage';
import { replacesGround } from '../voxel/tools';
import { PLACED } from '../voxel/blocks';
import { NO_OWNER, type Drop, type Drops, type Pickup } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { coatArm, poseArm } from './armModel';
import { BUILDER_ARM, BaseArms, type ArmGuard } from './arms';
import { Astronaut, BodyMarks, type FigureState } from './astronaut';
import {
  Base, type BeltPlacement, LampLight, NO_ROOM_AIR, beyond, planLift, placementKind, rayBox, type Lift, type LiftEnv, type LiftPlacement, blockRefusal, builderFits, builderLooked, cellFloor, digRefusal, distToRect, groundBelow, pickPiece, pickPieceInSight, plan, planBelt, planLamp, planPole, planSolar, planUpBelt, powerOpenFor, rectOf,
  storeFull, takeBackRefusal, moveRefusal, pieceBox, pieceId, pieceKind, type Box, type Piece, type BeltEnv, type Dir, type Hatch, type HatchSide, type LampKind, type LampPlacement, type Network, type Placement, type RailPlacement, type Pole,
  type PolePlacement, type PowerEnv, type RoomAir, type RoomStatus, type Side, type Wire,
} from './base';
import type { PowerNet } from './power';
import { feedIce, feedUranium, iceCount, uraniumCount } from './baseCost';
import { NO_SHAPE, extent, type BaseShape } from './baseShape';
import { BaseView, type CallButton } from './baseView';
import { LiftCage, liftRoomTop, liftSides, liftStops, liftTop, nearestStop } from './lift';
import { LIFT_HERE_NOW, NO_STOP, liftSource, sendTo, type LiftRide, type LiftSource } from './liftPanel';
import { pieceScreenState, type PieceScreenSource } from './pieceScreen';
import { liftNearest, muleRefusal, muleSavedParked, ridesCage, stepLifts, stepOff, type LiftStepWorld } from './liftStep';
import { BeltView } from './beltView';
import { letGoRider, type BeltNet } from './belts';
import { BuildMode, aimUpBeltCell, type BuildPlacement } from './buildMode';
import { BuilderUnit, builderSpot, canMake, type JobOut } from './builderUnit';
import { builderScreenState, takeAllText, type BuilderScreenState, type BuilderSource } from './builderScreen';
import { BuilderView } from './builderView';
import { Breathing } from './breathing';
import { shoulderDistance, shoulderPoint } from './camera';
import { Contracts, jobName, openDesk, type WorkDesk } from './contracts';
import { Specials } from './special';
import { clientRows, type SpecialDesk } from './specialCards';
import { SPECIAL } from '../data/special';
import { landingBy, markPlaces } from './contractSites';
import type { DescentPlaces, WorkPlace } from './descentMap';
import { GroundWork, type GroundHost } from './groundWork';
import { markSpecials, SpecialGround, specialPlaces } from './specialGround';
import { SpecialView } from '../ground/view';
import type { ActHud } from '../ground/act';
import { isRock } from '../space/system';
import { SpecialRun } from './specialRun';
import { giveGift } from './gifts';
import { WorkMarks } from './workMarks';
import { WORLDS } from '../data/worlds';
import { Cargo } from './cargo';
import { chuteSpots, heapAt, heapLooked, heapNear, heapRadius, HeapRocks, outOfHeap, type Heap } from './heap';
import { Cockpit, clampLook, type ScreenId } from './cockpit';
import { restingCabin } from '../dash/cabin';
import type { Lit } from '../dash/dashView';
import { fillDown } from '../dash/fill';
import { Relief } from '../dash/relief';
import { restingDown } from '../dash/seen';
import { loadQuality } from '../render/quality';
import { SCREEN_IDS } from './cockpitLayout';
import { CargoDesk, type DeskStore } from './cargoDesk';
import { CargoScreenView } from './cargoScreenView';
import { cargoHits, type CargoHit, type CargoState, type CargoUi } from './cargoScreen';
import { Fade, ScreenCache, blendPose, ease, type Pose } from './cockpitView';
import { Crew, aimedBody, type Body, type Member } from './crew';
import { HURT, tradeOf } from '../data/hands';
import { Memory } from './memory';
import { stationHour } from './stationPlan';
import { mend, nameOf, type TalkGame } from './talkHost';
import { Equipment, HAND_SLOTS, SLOT_IDS, isLoad, itemMass, move as moveItem, packIdsIn, startLocker, type Item, type MoveResult } from './equipment';
import { BODY_LOAD } from './equipView';
import { fitLoad, loadAt, loadEnd, loadsOnly, moveLoadAt, resolveSpot, storeCargo, type EquipContext, type SpotRef, type StoreId } from './equipView';
import { isReactor, loadFuel, takeFuel, tankKg, trayLeft } from './reactor';
import type { EquipSource, LoadIcons } from './equipmentScreen';
import type { MulesView } from './equipView';
import { hex } from './dom';
import { Gait } from './figurePose';
import { FpArms } from './fpArms';
import { Gear } from './gear';
import { GroundItems, groundItemAt, itemSpot, loadPickups, pileSpots, stowItem, stowText, takeOff, type GroundItem } from './groundItems';
import { GroundItemsView } from './groundItemsView';
import { Helmet, Sway, airTemp, coldOf, sunSeen, type HelmetInput } from './helmet';
import { HelmetLamp } from './helmetLamp';
import { LanderLights, LightSwitch } from './landerLights';
import { HelmetView, type GlassState } from './helmetView';
import { Wiper, glassHalf } from './visorWipe';
import { Input, moveInput } from './input';
import { Lander } from './lander';
import { boards, equipStores, portGround, portHint, screenHint, whatE } from './loadingPort';
import { Market } from './market';
import { setSheen } from '../ships/kit';
import { buildLander, fitPort, setLegs, shipTurn } from './landerModel';
import { loadEffect, suitLimitKg, type LoadEffect } from './load';
import type { ArmInput, ArmPoint, ArmPose } from './machineArm';
import { handTool, handsView, itemTitle, moveKit, slotView, stepOutRefusal, swapRefusal, toolTier, type HandsView } from './kitPlay';
import { ModelMaterials } from './itemModels';
import { itemKg, type ItemKind } from './mass';
import { Mule } from './mule';
import { AUTO_JUMP, WAIT_JUMP, JET_FAR, JET_LOOK, JUMPED, MAX_MULE_JETS, NOWHERE, NOWHERE_AUTO, NOWHERE_WAIT, ON_MULE } from './muleJets';
import { CAP } from './capsule';
import { ALL_ARMS, ARM_CAPS, MovingShapes, armCapsules, capsPush, mulePush, muleNudges, withMoving, type Push } from './movingShapes';
import { MuleGround } from './muleGround';
import { buildMule, type MuleModel } from './muleModel';
import { MULE_KINDS, MULES, NO_MULES, SOLD_MULES, type MuleKind } from '../data/mules';
import { bestMule, swapMule, swapWhy } from './muleSwap';
import { lineWait, orderItemOf, type OrderLine } from './orders';
import { Oxygen } from './oxygen';
import { planRail, planYard, type PadCell } from './yardPlan';
import { toWorld } from './yardPlace';
import { askYard, yardView } from './yardScreen';
import { YardWork, pickupOf, yardLine, type YardGround } from './yardWork';
import { setYardLight } from './yardModel';
import type { YardItem } from './yard';
import { dropMessage, dropPrompt, fTarget, formatMass, itemColour, itemName, placeFrom, placeMaterials, routeDrop, type DropCheck, type DropRoute } from './pickup';
import { BASE_KIT, NO_LOAD, Player, type Kit, type MoveEnv, type MoveInput, type Solidity } from './player';
import { decodeJourney, decodeSite, encodeGround, encodeJourney, encodeSite, siteDistance, muleShipped, siteEmpty, siteInfo, type GroundRecord, type JourneyRecord, type SiteInfo, type SiteRecord } from './journey';
import { newJourney } from './joinGames';
import { gather, stepLaunchers, type Orbits } from './launcher';
import { Surveys } from './groundSurvey';
import { Laws } from './laws';
import { cannotFly, OUT_OF_MONEY, Office, TANK_KG, type FlightNow } from './office';
import { eat, isFed, StationLife } from './stationLife';
import { dockFromTrip, legCharge, returnWrecks, wreckCharge } from './trips';
import type { Grade } from '../data/surveyKinds';
import type { CommodityId } from '../data/resources';
import { oreSlot } from '../geology/materials';
import { AwayRun, workSign } from './awayRun';
import { allOres, renumber, renumberKit, STORE_ORES } from './oreNames';
import type { GameSaves } from './saving';
import { MAX_SCREEN_LINES, baseScreen, equipScreen, forecastScreen, holdScreen, lifeScreen, planetScreen, powerScreen, storesScreen, type ScreenLine, type ScreenState } from './screens';
import { UNKNOWN, worldCells, type Cell, type RoomWorld } from './rooms';
import { ShipAir } from './shipAir';
import { EngineSound } from './engineSound';
import { ShipState, type Mark } from './shipState';
import { herFrame, NO_ARMS, NO_KIT as noMachines, NO_STEPS, whiteArm, type ArmId, type HerFrame } from '../data/prices';
import { SHIP_IDS, HULLS, partCost, SHIPS, shipSpec, tankKg as shipTankKg, type HullId } from '../data/ships';
import { ShuttlePilot, type PilotMode } from './shuttlePilot';
import { Fleet } from './fleet';
import type { Buyer } from './shop';
import { credits, raise } from './trade';
import { Flying, type FlightView, type FlyingHost } from './flying';
import { fuelToLand } from './flight';
import { FlightView as FlightScene } from './flightView';
import type { FlightInput, Touch } from './flight';
import { stillSolidOf } from './stillSolid';
import { storesSource, type StoresPanelState, type StoresSource, type StoresUnit } from './storesPanel';
import { surveyColumn, surveyText } from './survey';
import { pieceStatus, type StatusWorld } from './pieceStatus';
import type { ScreenKind, SettingValue } from './pieceSettings';
import { ScreenPacer, liftScreenMount, liftScreenSpot, screenBox, screenLooked, screenPoint } from './screenMounts';

/** One stack of a cargo as the HUD lists it. */
export interface CargoLine {
  name: string;
  colour: number;
  count: number;
  kg: number;
  keep: boolean;
  /** The block material, 0 for ore and gear. */
  material: number;
}

/** What the HUD shows (on-foot design, 4.7; gear design, 3 to 8; equipment design, 4). */
export interface HudState {
  /** A heap of thrown-out things is looked at, at hand. */
  heap?: boolean;
  /** The view is close to a screen of the world: only messages show over it. */
  closeUp?: boolean;
  /** The sky chip (day and night design, 8): local time and the next sunrise or sunset; null before landing. */
  sky: { text: string; night: boolean; title: string } | null;
  /** The helmet you look out of, 1 to 3 (helmet design); 0 or left out: none before your eyes. */
  helmet?: number;
  oxygen: number;            // 0 to 1
  suffocating: number;       // 0 to 1 of suffocateSeconds
  jet: number;               // 0 to 1
  jetLocked: boolean;
  suitKg: number;
  suitLimitKg: number;
  /** The loaded pack's charge, 0 to 1. */
  battery: number;
  /** Share of a pack swap done, 0 when none is under way. */
  swapping: number;
  /** The hands and the belt (equipment design, 4). */
  hands: HandsView;
  pack: CargoLine[];
  /** The material chosen for placing and how many are at hand (backpack and near mule); `leaks` when it is loose or porous; null for none. */
  selected: { name: string; count: number; material: number; leaks: boolean } | null;
  tier: number;
  chargeSize: number;
  crewLeft: number;
  /** Whoever is on foot is hurt. */
  hurt?: boolean;
  aboard: boolean;
  canBoard: boolean;
  nearBody: boolean;
  /** An unsearched wreck within reach: E searches it. */
  wreck: boolean;
  /** A body in the line of sight with the mule near: F loads it. */
  bodyAimed: boolean;
  /** What F would do with the aimed block or lump (F to belt): 'F: onto the belt', 'F: into the mule'; left out or '': nothing. */
  dropF?: string;
  lander: { dist: number; bearing: number };   // bearing: radians relative to the view, 0 = ahead
  bodies: { dist: number; bearing: number }[];
  /** The fuel the mothership sent, until it is taken; and what is said aboard about too little of it. */
  pod?: { dist: number; bearing: number } | null;
  call?: string | null;
  /** Flown in the simulator, seen from outside or from the seat: nobody and nothing else is here. */
  sim?: 'out' | 'in' | null;
  /** Beside the mule lying on its side (day and night design, 7); left out: no. */
  muleTipped?: boolean;
  /** Looking at a dusty solar row to wipe (day and night design, 7); left out: no. */
  dusty?: boolean;
  /** The radiation dose, 1 at the limit (day and night design, 9); left out: none. */
  dose?: number;
  /** The forecast chip (day and night design, 8); left out or null: nothing to say. */
  forecast?: { text: string; warn: boolean } | null;
  mule: { state: 'Following' | 'Staying' | 'Stuck' | 'Waiting' | 'Jumping' | 'Tipped' | 'Gust' | 'Aboard'; kg: number; dist: number; bearing: number; near: boolean; load: CargoLine[] };
  aimed: { name: string; crack: number } | null;
  /** The aimed drop: "Granite block · 2.7 t". */
  drop: string | null;
  /** The survey helmet's visor reading: the aimed block and what lies behind it; null without one. */
  visor: string | null;
  /** Breathing a full room's air: the HUD shows BASE AIR (base part 1b, 4). */
  baseAir: boolean;
  /** In a closed room. */
  inRoom: boolean;
  /** E cycles a hatch from here. */
  hatch: boolean;
  /** E opens the builder screen from here. */
  builder: boolean;
  /** E opens the Hold at the loading port from here (logistics design, 1). */
  port: boolean;
  /** The piece whose full screen E opens from here, by its name in lower case ("battery", "storage unit"), or null. */
  screen: string | null;
  /** The nearest hatch's room within room.near, or null (base part 1b, 4). */
  room: { status: RoomStatus; dist: number } | null;
  /** Build mode, or null when it is closed. */
  build: BuildHud | null;
  /** At the controls in the air (flight design); left out: no. */
  flying?: boolean;
  /** How the shuttle's autopilot flies it now; 'can': it has one, at rest. */
  auto?: PilotMode | 'can' | null;
  /** At the wreck of a ship, which E empties and then clears away. */
  shipWreck?: boolean;
  /** Beside a miner to bring home: what E does; and the work for others here, each with the way to its place. */
  miner?: string | null;
  work?: { text: string; late: boolean; to: { dist: number; bearing: number } | null }[];
  /** Beside a bent leg: what holding E does; left out or null: not there. */
  mend?: string | null;
}

/** Build mode on the HUD (base part 1b, 5): the chosen kind, each kind's count in the kit (null: free building), why not. */
export interface BuildHud {
  phase: MenuPhase;
  group: number;
  piece: number;
  /** Index into BUILD_KINDS of the menu's kind; -1 in the groups phase. */
  chosen: number;
  free: boolean;
  counts: (number | null)[];
  why: string | null;
  /** A piece is moving (edit and big lift, 3): the bar shows it in the placing cell, and the prompt is the moving one. */
  moving?: boolean;
  /** The built piece aimed at, named with its keys under the crosshair (edit and big lift, 1); null when none. */
  tag?: string | null;
}

const O = T.onFoot;
const G = T.gear;
/** The most metre cells a decor change lists to the mule; a larger box tells it its ground changed anywhere. */
const DECOR_CELLS = 1024;
/** The cosine of the turn of the view past which the aimed piece is looked for again. */
const AIM_COS = Math.cos((T.base.aimTurn * Math.PI) / 180);
/** A moving piece is not taken from the kit: nothing is short. */
const NOT_SHORT = (): string | null => null;
/** Each build kind's name in lower case, for the prompt "E: battery" (made once). */
const SCREEN_NAMES: Readonly<Record<BuildKind, string>> = Object.fromEntries(
  BUILD_KINDS.map((k) => [k, BUILD_NAMES[k].toLowerCase()]),
) as Record<BuildKind, string>;
/** The refusal to pick up a storage unit whose arm is at work. */
const ARM_BUSY = 'Its arm is busy: wait a moment';
/** A debug helper's refusal while a piece is moving: nothing else changes the base meanwhile. */
const MOVING_NOW = 'A piece is moving';
/** The most thrust any jetpack holds: a saved jetpack's fuel is kept up to it (the worn one's limit applies on the next step). */
const MAX_JET = Math.max(...ITEM_IDS.map((id) => ITEMS[id].stats.jetSeconds ?? 0));
/** The kit after the last death: nothing worn or held. */
const NO_KIT = new Equipment();
/** No backpack worn: nothing goes in. */
const NO_BAG = new Cargo(0);
const NO_KEYS: ReadonlySet<Action> = new Set();
/** The chest, where bodies are reached from, above the feet. */
const CHEST = O.chest;
/** A pack at or below this charge is empty (the gear's own tolerance). */
const EMPTY = 1e-9;
const BELT_KEYS: readonly Action[] = ['belt1', 'belt2', 'belt3', 'belt4'];
const C = T.cockpit;
/** Where you stand, to the storage yards' arms, while aboard; and an unnamed item, when only a yard's light is asked. */
const OUT_OF_REACH: Vec3 = { x: 0, y: -1e9, z: 0 };
const NO_NAME = (): string => '';
/** The weather of a world without air. */
const NO_WEATHER = newWeatherNow();
/** The most blocks and lumps a wreck throws about; the rest stay in it (flight design). */
const SPILL = 90;
/** Why a set-down found no ground clear of the base and the lander near the set-down point. */
const NO_ROOM = 'No room here: step away from the machines and the lander';
/** What each cockpit screen shows. */
const SCREENS: Record<ScreenId, (s: ScreenState) => ScreenLine[]> = {
  hold: holdScreen, stores: storesScreen, life: lifeScreen, power: powerScreen, equip: equipScreen, planet: planetScreen, forecast: forecastScreen,
};

/** F's route for an aimed drop, and what it is worked out from: one each, reused (the HUD asks every frame). */
const DROP_CHECK: DropCheck = { kg: 0, beltFree: false, muleNear: false, muleFreeKg: 0, muleLimitKg: 0 };
const DROP_ROUTE: { route: DropRoute; metre: number } = { route: 'stays', metre: -1 };

/** The flight simulator's hold of a session of its own (simulator design). */
export interface SimHooks {
  /** kg the lander carries, and how well its pilot steadies it (`FlyingHost.help`). */
  cargoKg: number;
  help: number;
  /** The ship stays where it is: it broke up, or got away. */
  still: boolean;
  /** The keys that do anything besides flying. */
  keys: ReadonlySet<Action>;
  /** In a level: its own wind (m/s² on an empty Basic lander at the strongest; `steady`: hardly a gust), dead dials, and an engine that cuts out. */
  wind: { push: number; steady: boolean } | null;
  dead: boolean;
  coughs: boolean;
  crashed(t: Touch): void;
  landed(t: Touch): void;
  away(): void;
}

/**
 * One visit on foot (on-foot design, section 4; gear design): the player beside the lander on a pad, walking, digging,
 * picking up, leading the mule, boarding, and losing crew to an empty tank. It owns the planet scene and drives it from
 * the player's eye.
 */
export class GameSession {
  readonly scene: PlanetScene;
  player = new Player(0, 0, 0);
  oxygen = new Oxygen();
  /** Each living crew member's kit and the bodies; `begin` always sets the real crew. */
  crew = new Crew([]);
  /** Battery packs and the ship's power. */
  gear = new Gear();
  mule = new Mule(0, 0, 0);
  lander = new Lander({ x: 0, y: 0, z: 0 });
  aboard = false;
  /** The ship's oxygen reserve (cockpit design, 4). */
  shipAir = ShipAir.full();
  /** The ship as a save keeps it (flight design). */
  ship = new ShipState({ x: 0, y: 0, z: 0 });
  /** Your shuttles (ships and money design): `ship` is the one of them that flies. */
  fleet = Fleet.start();
  /** The flight office's book (flight office design). */
  office = new Office();
  /** Machines to build with at any base, what was bought for the mothership, and your mules' jets. */
  stock = noMachines();
  /** The mules you bought that ride in the ship (mules design). */
  mules = NO_MULES();
  her = NO_STEPS();
  hull: HullId = 'standard';
  jets = 0;
  armSteps = NO_ARMS();
  /** Why the journey is over, when it is not that nobody is alive. */
  private ended: string | null = null;
  /** The base on this planet (base design); `begin` sets the saved one or a new one. */
  base = new Base();
  /** The debug panel's free building: modules cost nothing. Not saved. */
  freeBuild = false;
  /** The mothership's stores (flight design, part 2): blocks, ore (numbered by STORE_ORES) and equipment. */
  stores = new Cargo(Infinity);
  /** Shoulder camera (V) rather than first person. */
  shoulder = false;
  yaw = 0;
  pitch = 0;
  /** The debug panel's tool tier; null: the laser in hand sets it (equipment design, 2). Not saved. */
  tierOverride: number | null = null;
  chargeSize: number = Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2);
  /** Material chosen for placing; 0 for none. */
  selected = 0;
  /** A short message: "Suit at its limit", "Oxygen 10%" and the like. */
  onMessage: (text: string, warn?: boolean) => void = () => {};
  /** When onMessageOnce last showed each text, ms. */
  private readonly messagedAt = new Map<string, number>();
  onHud: (state: HudState) => void = () => {};
  /** The ship is at the mothership (flight design, part 2): `docked` when it flew up to her, not when the next of the crew takes a new lander. */
  onMothership: (note: string, docked: boolean) => void = () => {};
  /** The journey is over: nobody is alive, or there is no going on. */
  onRunOver: () => void = () => {};
  /**
   * The mouse was freed during play, not by stepping back from a focused screen (back and landing design, 1). Main
   * shows the pause menu unless a panel is open (each panel frees the mouse itself when it opens).
   */
  onMouseFreed: () => void = () => {};
  /** The debug key (backquote) was pressed. */
  onDebug: () => void = () => {};
  /** Tab: the equipment screen; E at a body opens its tab (and the cockpit's Equip screen the locker's). */
  onPanel: (tab?: StoreId) => void = () => {};
  /** The black over the view when boarding or stepping out, 0 to 1. */
  onFade: (opacity: number) => void = () => {};
  /** How far the helmet's readings lag behind the turn of the head, px at 1080 lines. */
  onSway: (x: number, y: number) => void = () => {};
  /** The builder screen opens or closes (main.ts shows it). */
  onBuilder: (open: boolean) => void = () => {};
  /** The equipment screen closes: walking away from the loading port, or E there (main.ts closes it). */
  onPanelClose: () => void = () => {};
  /** The Base stores panel opens (the stores screen focused) or closes (main.ts shows it). */
  onStores: (open: boolean) => void = () => {};
  /** The lift's panel opens (E standing in a cage) or closes (main.ts shows it). */
  onLift: (open: boolean) => void = () => {};
  /** A piece's full screen opens (E at its screen) or closes (main.ts shows it). */
  onScreen: (open: boolean) => void = () => {};

  private planet: PlanetData | null = null;
  private planetId: string | null = null;
  /** The ores by their numbers here: this planet's own first, then every other. */
  private ores: readonly string[] = STORE_ORES;
  /** Every base on this planet and the one you are at (flight design, part 2), whose parts are the fields here. */
  private sites: Site[] = [];
  private site: Site | null = null;
  /** The mule of a place with nothing on it yet rides in the ship. */
  private muleAboard = false;
  /** Breathing, heard in the helmet all the time and louder at work or without air; in step with the breath on the glass. */
  private readonly breathing = new Breathing();
  /** The helmet from inside (helmet design): what is on its glass, how it is drawn, and what goes into it each frame. */
  private readonly helmet = new Helmet();
  /** Your left hand wiping the dust off it (visor wipe design), and whether the key for it was told. */
  private readonly wiper = new Wiper();
  private wipeTold = false;
  private readonly helmetView = new HelmetView(this.wiper.map);
  private readonly helmetIn: HelmetInput = { speed: 0, jetting: false, digging: false, load: 0, hurt: false, oxygen: 1, suffocating: 0, cold: 0, dust: 0, rain: 0, inside: true };
  private readonly glass: GlassState = { tier: 1, fog: 0, frost: 0, dust: 0, old: 0, day: 1, sun: { x: 0.5, y: 0.5, on: 0 }, dustColour: 0x8f94a0 };
  private readonly sway = new Sway();
  private sinceGlare = Infinity;
  private glareSeen = false;
  private readonly sunVec = new THREE.Vector3();
  /** A start is loading saves and opening the scene; another start is refused until it is done. */
  private starting = false;
  private pad = 0;
  private input: Input | null = null;
  private over = false;
  /** Held still until the ground round the player is loaded. */
  private waiting = true;
  /** Blocks changed since the last frame: the player may need moving out of rock. */
  private blocksChanged = false;
  /** Something saved in the player record changed since it was last written. */
  private dirty = false;
  private sinceSave = 0;
  private sinceSite = 0;
  /** The base you are at has run through the time it was alone. */
  private caughtUp = true;
  private sinceHud = 0;
  private sinceRoof = Infinity;
  private roofed = false;
  /** Seconds since the visit started (wind gusts), and when "Laser battery empty" last showed. */
  private clock = 0;
  private lastEmpty = -Infinity;
  /** When "Protected by a module" last showed. */
  private lastProtected = -Infinity;
  /** A record failed to build this visit (the note about it has shown). */
  private recordFailed = false;
  /** The drawn eye's lag behind the real one after a step up or down, m; eases to 0. */
  private stepLag = 0;
  /** A browser check holding the tool down without pointer lock. */
  private debugHeld = false;
  /** The tool's button is held (and tools may act). */
  private firing = false;
  /** Seconds left of a pack swap (R); no firing meanwhile. */
  private swapLeft = 0;
  /** The low-battery warning showed for the pack now loaded. */
  private batteryWarned = false;
  /** The suit load the movement effect was worked out for. */
  private loadKg = -1;
  private loadG = -1;
  private load: Readonly<LoadEffect> = NO_LOAD;
  /** Space was held last frame (a fresh press over the suit's limit says why there is no jump). */
  private jumpWas = false;
  /** The ground under the mule is loaded, so it may be stepped. */
  private muleReady = false;
  private muleWasStuck = false;
  /** The mule was parked in a cage when last stepped: the frame it steps off, it does not nudge you. */
  private muleWasParked = false;
  private muleModel: MuleModel | null = null;
  /** The ground the mule plans its routes over, for the visit. */
  private muleGround: MuleGround | null = null;
  /** Where the mule was last drawn, its ground's rise front to back, and its load then. */
  private readonly muleDrawn = { x: NaN, y: NaN, z: NaN, heading: NaN, rise: 0, kg: -1, stacks: -1 };
  private mats: ModelMaterials | null = null;
  private astronaut: Astronaut | null = null;
  /** What the figure is told each frame, reused. */
  private readonly figureNow: FigureState = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, time: 0 };
  /** The suited arms and what they hold in first person, hung on the camera; the held laser's muzzle fires the beam. */
  private fpArms: FpArms | null = null;
  private readonly fpGait = new Gait();
  /** The helmet lamp: one spotlight for the whole visit, dark when off. */
  private lamp: HelmetLamp | null = null;
  /** The lander's lights, and what turns each on: by itself in the dark, or L (lights design). */
  private landerLights: LanderLights | null = null;
  private readonly lampSwitch = new LightSwitch();
  private readonly landerSwitch = new LightSwitch();
  private lightsTold = false;
  /** The built machines and hatches in the scene, with the hatch screens and the leak marker. */
  private baseView: BaseView | null = null;
  /** Build mode and its ghost, made at the start of each visit. */
  private build: BuildMode | null = null;
  /** The build bar's selector, kept for the visit and made anew at its start. */
  private menu = new BuildMenu();
  /** The aimed piece's outline in build mode (edit and big lift, 1), made at the start of each visit. */
  private aimGlow: AimGlow | null = null;
  /** The built piece aimed at in build mode, looked for again only when the view moves or the base changes. */
  private aimed: Piece | null = null;
  /** The eye, the view and the base revision the aim was last looked for at. */
  private readonly aimLast = { x: NaN, y: NaN, z: NaN, dx: 0, dy: 0, dz: 0, rev: -1 };
  private readonly aimBox: Box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };
  /** The belt metres in the scene (conveyor belts, 4), made at the start of each visit. */
  private beltView: BeltView | null = null;
  /** Each builder card's Tray / Belt switch (conveyor belts, 10) once you set it. */
  private readonly builderOuts: Partial<Record<RecipeId, JobOut>> = {};
  /** The modules' collision shapes, added to the world's blocks in `solid`. */
  private shape: BaseShape = NO_SHAPE;
  /** Each lift's cage (mines stage 4), by lift id: its height and the stop it is going to. Made as lifts are met. */
  private cages = new Map<number, LiftCage>();
  /** Lifts whose cage was snapped to its nearest stop this visit, once the ground round it loaded. */
  private snapped = new Set<number>();
  /** The lift whose panel is open, or null. */
  private liftOpen: number | null = null;
  /** The base revision the call buttons were last placed for, and the seconds since. */
  private liftButtonsRev = -1;
  private sinceLiftButtons = Infinity;
  /** Seconds since "Stand clear of the lift" was last said. */
  private sinceClear = Infinity;
  private readonly liftSrc: LiftSource = liftSource({ ride: () => this.liftRide() });
  /** The room air where the player's chest is, worked out each step. */
  private air: Readonly<RoomAir> = NO_ROOM_AIR;
  /** The builder unit in the scene. */
  private builderView: BuilderView | null = null;
  /** The builder screen is open. */
  private builderOpen = false;
  /** The equipment screen was opened at the loading port and is still open: the hold is offered outside (logistics design, 1). */
  private portOpen = false;
  /** The port's cargo screen is brought close, how far the view has gone to it, and the Base stores list open over it. */
  private cargoOpen = false;
  private cargoK = 0;
  private cargoStores = false;
  /** The list closed this frame: the Esc that closed it does not also step back from the screen. */
  private storesShut = false;
  private sinceCargo = 0;
  /**
   * The storage unit (its module id) whose column the equipment screen was opened on with E and still shows, or null
   * (logistics design, 3).
   */
  private storageOpen: number | null = null;
  /** The piece (its id) whose full screen E opened and is still open, or null (equipment screens). */
  private pieceOpen: number | null = null;
  /** Tools, packs and charges lying on the ground (hold design, 2); `begin` makes them for the planet. */
  private groundItems = new GroundItems(() => NaN, 0);
  /** What was thrown out on this planet (throwing away design). */
  private heaps: Heap[] = [];
  private heapRocks = new HeapRocks();
  private sinceHeaps = 0;
  /** Their models in the scene. */
  private groundView: GroundItemsView | null = null;
  /** A hatch cycling: which, the side you go to, and the seconds left (base part 1b, 4). */
  private crossing: { id: number; to: Side; left: number } | null = null;
  /**
   * The rooms need checking again: a block changed near a hatch, or the base did. Checked at most once a frame, and
   * not until the ground under every hatch is loaded (base part 1b, 4).
   */
  private roomsDirty = true;
  /** The base's revision the rooms were last marked for (a hatch placed or taken marks them). */
  private roomsBaseRev = -1;
  private cells: { dig: object; world: RoomWorld } | null = null;
  /** The hold's free kg when what base part 1 owes was last paid into it. */
  private owedFree = -1;
  /** The sun's height factor on this planet (its world look's sunDir). */
  private sun = 0;
  /** The star system over this planet, and seconds of play on it (saved), and the sky now. */
  private skySys: StarSystem | null = null;
  private skyClock = 0;
  /** The journey's clock: seconds of play, on every planet. */
  private time = 0;
  private skyNow: SkyNow | null = null;
  /** Browser checks: a fixed sun share from debugSun, until the next visit. */
  private sunOverride: number | null = null;
  /** The weather (day and night design, 6 to 8): null on a world without air. */
  private weather: Weather | null = null;
  private readonly weatherNow = newWeatherNow();
  /** The dust devils near the player now, the first `devilCount` of them. */
  private readonly devils: Devil[] = [];
  private devilCount = 0;
  private readonly baseDevils: Devil[] = [];
  /** The wind now, m/s², but for the devils' swirl. */
  private readonly blow = { x: 0, z: 0 };
  /** What the scene draws of the weather, filled each frame. */
  private readonly lookNow: WeatherLook = { dust: 0, rain: 0, wind: this.blow, devils: this.devils, devilCount: 0, sheltered: false };
  /** The HUD's forecast chip, with the sky chip; the forecast page's lines and the session clock they are from. */
  private forecastNow: HudState['forecast'] = null;
  private forecastPage: ScreenLine[] = [];
  private lastForecastAt = -Infinity;
  /** The mule under a roof (no wind there), looked up every onFoot.roofCheck s. */
  private muleRoofed = false;
  /** Space weather (day and night design, 9): this world's, the stretch of the last meteor looked at, one coming down. */
  private space: Space = { seed: 0, force: null };
  private lastStrike = -1;
  private lastStreak = -1;
  private falling: { at: Vec3; size: number; left: number } | null = null;
  /** The ice moon's vents near you, looked up now and then, each with the last eruption seen and its frost; their plumes and frost now. */
  private readonly geysers: (Frost & { last: number; erupts: number; dist: number })[] = [];
  private readonly ventIds: number[] = [];
  private sinceGeysers = Infinity;
  private readonly plumes: Plume[] = [];
  private readonly frost: Frost[] = [];
  private sinceBury = 0;
  private sinceMuleRoof = Infinity;
  /** Null at the start of a visit: a mule saved on its side is no news. */
  private muleWasTipped: boolean | null = null;
  /** The chip, worked out again at most twice a second (nextSunEvent steps through a day), or at once when stale. */
  private skyChip: HudState['sky'] = null;
  private lastSkyChipAt = -Infinity;
  private sinceBaseScreens = Infinity;
  /** The pieces' status screens (equipment screens): paced to screens.hz, and drawn at once when settings or the base change. */
  private readonly screenPacer = new ScreenPacer(T.screens.hz);
  private screensRev = -1;
  private screensBaseRev = -1;
  private readonly screenAt: Vec3 = { x: 0, y: 0, z: 0 };
  /** The piece whose screen E would open (equipment screens), found at the HUD's rate on foot outside build mode. */
  private screenAimed: number | null = null;
  private readonly screenBoxOut: Box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };
  /** What the status lines read from the session, made once. */
  private readonly statusWorld: StatusWorld = {
    sun: 0,
    holdIce: 0,
    nameOf: (item) => itemName(item, this.ores),
    armDoing: (unit) => this.arms?.storageDoing(unit) ?? 'idle',
    lift: (l) => {
      const c = this.cageOf(l);
      return { y: c.y, target: c.target, stops: this.stopsOf(l) };
    },
  };
  /** The walker's load with the jetpack held off, used inside the base (the fuel is kept). */
  private readonly noJet: LoadEffect = { ...NO_LOAD };
  /** The survey visor's reading, updated every surveyEvery. */
  private sinceSurvey = Infinity;
  private visor: string | null = null;
  private readonly surveyIds: number[] = [];
  private bodies: BodyMarks | null = null;
  /** The outside lander, hidden while aboard (the cabin is drawn in its place). */
  private landerModel: THREE.Object3D | null = null;
  /** The cabin, built at the start of each visit so its materials and lamp exist before the first frame. */
  private cockpit: Cockpit | null = null;
  /** Boarding or stepping out: the view goes black, then the swap, then it clears. */
  private readonly fade = new Fade(C.fade);
  private fadeThen: 'board' | 'leave' = 'board';
  private fadeShown = 0;
  /** The seated head's turn from straight ahead (radians), held to the cockpit's limits. */
  private seatLook = { yaw: 0, pitch: 0 };
  /** The screen being looked at (or eased back from), whether it is wanted, and the share of the way there. */
  private focus: ScreenId | null = null;
  private focusOn = false;
  /** The pause menu is up: the world stands still and keys do nothing (back and landing design, 1). */
  private menuHeld = false;
  private focusK = 0;
  private sinceScreens = Infinity;
  private readonly screenCache = new ScreenCache<ScreenId>();
  /** Ordering to the hold from the capsule (capsule ordering, 10): the panel's actions, and the debug helpers'. */
  private readonly storesSrc: StoresSource = storesSource({
    orders: () => (this.planet ? this.base.orders : null),
    units: () => this.storageUnits(),
    holdFreeKg: () => this.lander.hold.free(),
    sendRoom: (kg) => this.arms?.sendRoom(kg) ?? false,
    inClaw: (unit, line) => this.arms?.inClaw(unit, line) ?? 0,
    nameOf: (item) => itemName(item, this.ores),
    commodities: () => this.ores,
    changed: () => {
      this.dirty = true;
    },
  });
  private unbindPage: (() => void) | null = null;
  // Scratch reused every frame.
  private readonly move: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
  private readonly env: MoveEnv = { gravity: 0, wind: { x: 0, z: 0 }, roofed: false };
  private readonly chest: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly eye: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly dir: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly side: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly cam: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly muzzle = new THREE.Vector3();
  private readonly ray = new THREE.Vector3();
  /** The shoulder camera's extra reach, as the scene was last told (setReachBonus), so item drops aim as far as drops. */
  private reachBonus = 0;
  /** The arms and the mule as they stand this frame (solid things). */
  private readonly moving = new MovingShapes();
  /**
   * The still world: the ground, placed blocks, the base's pieces and the decor (surface decor design, 4). The mule
   * moves against it (its own body and the arms are not in it: its ground checks remember what they saw), and pushes
   * are checked against it.
   */
  private readonly stillSolidAll: Solidity = stillSolidOf(() => this.shape, () => this.scene.decor, () => this.scene.dig);
  private readonly stillSolid: Solidity = (x, y, z) => (this.specialGround?.solid(x, y, z) ? 1 : this.stillSolidAll(x, y, z));
  /** The base's shapes and decor over the mule's climb, as walls to its route planner (surface decor design, 10). */
  private readonly muleCovers = {
    covers: (x: number, z: number, m: number) => this.shape.covers(x, z, m) || (this.scene.decor?.tallAt(x, z, m, T.gear.muleStep) ?? false),
  };
  /**
   * Where a mule's jump may not land (mule jets design, 2): the base's pieces and tall decor (the planner's walls) or a
   * lift's run, within the footprint's half diagonal plus muleJets.margin.
   */
  private readonly muleNoLand = (x: number, z: number): boolean => {
    const r = Math.hypot(G.muleLength, G.muleWidth) / 2 + G.muleJets.margin;
    if (this.muleCovers.covers(x, z, r)) return true;
    for (const l of this.base.lifts) if (x >= l.x - r && x <= l.x + l.size + r && z >= l.z - r && z <= l.z + l.size + r) return true;
    return false;
  };

  /**
   * What the player and the shoulder camera move against: the still world and the moving shapes. Unstick, the roof,
   * build aiming and setting down use the still world: a moving thing in you pushes you sideways instead (leaveMoving).
   */
  private readonly solid: Solidity = withMoving(this.stillSolid, this.moving);
  /** Knee-high rocks rolling (surface decor design, 4). */
  private readonly roller = new Roller();
  private readonly rollStopped: number[] = [];
  /** What a rolling piece meets: the world without decor, with the moving shapes. */
  private readonly rollWorld: RollWorld = {
    solid: withMoving((x, y, z) => (this.shape.solid(x, y, z) ? 1 : (this.scene.dig?.solidAt(x, y, z) ?? NaN)), this.moving),
    gravity: 1, body: null,
  };
  /** Solid things: an arm's claw a frame on, its capsules there, its pose, and a push (scratch: no allocation). */
  private readonly armAt: ArmPoint = { x: 0, y: 0, z: 0, yaw: 0, r: 0, h: 0, grip: 0 };
  private readonly armNext = new Float64Array(ARM_CAPS * CAP);
  private readonly shapePose: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
  private readonly push: Push = { x: 0, z: 0 };
  /**
   * Whether an arm waits this frame (solid things): where it will be would meet the mule, or would push you where
   * there is no room (no crushing: rock, the mule or another arm). A push with room is made now, before the arm moves.
   */
  private readonly armGuard: ArmGuard = (a, dt) => {
    const p = a.ahead(dt, this.armAt);
    armCapsules(a.site.foot, p.yaw, p.x, p.y, p.z, this.shapePose, this.armNext, 0);
    if (this.moving.capsHitMule(this.armNext, 0, ARM_CAPS)) return true;
    if (this.aboard) return false;
    const pl = this.player, r = capsPush(this.armNext, 0, ARM_CAPS, pl.x, pl.y, pl.z, this.push);
    if (r === 'clear') return false;
    if (r === 'stuck') return true;
    // Pushed against everything but this arm: never into rock, the mule or another arm.
    const m = this.moving;
    m.skipArm = this.arms ? this.arms.list.indexOf(a) : -1;
    const room = pl.room(this.solid, this.push.x, this.push.z) && pl.shove(this.solid, this.push.x, this.push.z);
    m.skipArm = -1;
    return !room;
  };
  /**
   * The mule's other blockers (solid things): the arms, and you when there is no room to nudge you (no crushing: rock,
   * an arm or a still piece behind you). The mule itself is left out of the room check, as it is what pushes. One
   * already in an arm (a climb or a step off a lift took it there) may drive out of it, never further in.
   */
  private readonly muleBlock = (x: number, y: number, z: number, heading: number): boolean => {
    const mu = this.mule;
    if (this.moving.muleArmBlocks(mu.x, mu.y, mu.z, mu.heading, x, y, z, heading)) return true;
    if (this.aboard) return false;
    const pl = this.player, r = mulePush(x, y, z, heading, pl.x, pl.y, pl.z, 0, this.push);
    if (r === 'clear') return false;
    if (r === 'stuck') return true;
    const mm = this.moving.mule, on = mm.on;
    mm.on = false;
    const room = pl.room(this.solid, this.push.x, this.push.z);
    mm.on = on;
    return !room;
  };
  /** What dropped things rest on: as `solid`, but a belt's low slab does not stop them. */
  private readonly dropSolid: Solidity = (x, y, z) => (this.shape.solid(x, y, z, 'belt') ? 1 : (this.scene.dig?.solidAt(x, y, z) ?? NaN));
  /** The world's blocks alone: where modules may stand. */
  private readonly worldSolid: Solidity = (x, y, z) => this.scene.dig?.solidAt(x, y, z) ?? NaN;
  /** The world as the flying ship meets it, and what its news means for the crew, the cargo and the base (flight design). */
  private readonly flyHost: FlyingHost = this.makeFlyHost();
  flying = new Flying(this.ship, this.flyHost, []);
  private readonly flyKeys: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };
  private flightScene: FlightScene | null = null;
  private workMarks: WorkMarks | null = null;
  /** The work for others on this world (contracts design). */
  private readonly groundWork: GroundWork = new GroundWork(this.makeWorkHost());
  /** The special work on this world, and what it shows on the glass (special contracts design). */
  readonly specialGround: SpecialGround = new SpecialGround(this.makeActHost());
  private specialView: SpecialView | null = null;
  onSpecial: (h: ActHud | null) => void = () => {};
  private readonly engineSound = new EngineSound();
  /** The map for coming down is up: the world stands still. */
  private choosing = false;
  /** Looking at the standing ship from outside while aboard (V). */
  private peek = false;
  /** The outside view's turn from straight behind the ship. */
  private readonly chase = { yaw: 0, pitch: -0.25 };
  private readonly shipQuat = new THREE.Quaternion();
  private readonly headQuat = new THREE.Quaternion();
  private readonly headTurn = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly seatVec = new THREE.Vector3();
  /** The cabin's lean, which follows the ship's in flight and is level when it stands. */
  private readonly cabin = { f: 0, r: 0 };
  /** The hold the base's machines draw on: none while the ship is away from them. */
  private baseHold(): Cargo {
    return !this.alone && this.atBase() ? this.lander.hold : NO_BAG;
  }
  /** The ship stands within the base's range of a machine, or there is no machine yet. */
  private atBase(): boolean {
    const l = this.lander.at, m = this.base.modules;
    return this.lander.here && (!m.length || m.some((k) => Math.hypot(k.x - l.x, k.z - l.z) <= T.base.range));
  }
  /** The extractor's feed: the ice its arms brought first, then the water in the hold's next ice-bearing item. */
  private readonly feed = (): number => feedIce(this.base.iceIn.put, this.baseHold(), this.ores);
  /** The enrichers' feed (reactors design): their arms' uranium first, then the hold's. */
  private readonly feedU = (): number => feedUranium(this.base.uraniumIn.put, this.baseHold(), this.ores);
  /** Shows a base news line (a SCRAM, the big reactor's arrival) on the HUD, made once. */
  private readonly sayNews = (text: string): void => this.onMessage(text, true);
  /** The machines' arms on this visit (machine arms design, 2). */
  private arms: BaseArms | null = null;
  /** The belts' carry under a point, made once for the ground items. */
  private readonly carryAt = (x: number, y: number, z: number, o: { x: number; y: number; z: number }): boolean => this.arms?.net.carryItem(x, y, z, o) ?? false;
  /** Whether an extractor's arm waits: its machine is still unfolding. Made once. */
  private readonly armWaits = (key: number): boolean => this.baseView?.unfolding(key) ?? false;
  /** Scratch for posing an arm's model. */
  private readonly armPose: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
  /** Why the kit has none of a kind, or null (also with free building). */
  /**
   * Whether a world cell is open for poles, lamps and wires (mines stage 2): no ground or placed block at its middle
   * (not loaded counts as closed). The base's pieces are not read (`powerOpenFor`).
   */
  private readonly powerOpen = powerOpenFor(this.worldSolid);
  /** Pushes the lit lamps' light cells to the light grid when they change. */
  private readonly lampLight = new LampLight();
  private readonly pushLamps = (cells: Cell[]): void => this.scene.setLamps(cells);
  private readonly shortFor = (kind: BuildKind): string | null =>
    (this.freeBuild || this.base.left(kind) > 0 ? null : 'None left: the station sells them');
  /** The mule's cargo while it is within reach (it gives blocks to place), else null. */
  private readonly muleIfNear = (): Cargo | null => (this.muleNear() ? this.mule.cargo : null);
  /** The walker's boots and jetpack, refreshed when the kit changes. */
  private readonly walkKit: Kit = { ...BASE_KIT };
  /** The tool tier now: the override or the laser in hand; refreshed with the kit, so firing reads it without work. */
  private tierNow = 1;
  /** Ids of the packs aboard (on the crew member and in the locker), which charge; rebuilt when stale. */
  private readonly packsAboard = new Set<number>();
  private packsStale = true;
  private readonly chargeOf = (id: number): number => this.gear.chargeOf(id);

  constructor(host: HTMLElement, private readonly saves: GameSaves) {
    const s = (this.scene = new PlanetScene(host));
    s.onFrame = (dt) => this.frame(dt);
    s.onBlocks = (keys, at) => {
      const p = this.planet, dig = s.dig;
      if (p && dig) this.saves.queueGrids(p, dig.blocks, keys);
      const pl = this.player, cy = pl.y + O.height / 2;
      if (at.some((b) => Math.hypot(b.x + 0.5 - pl.x, b.y + 0.5 - cy, b.z + 0.5 - pl.z) <= O.unstickNear)) this.blocksChanged = true;
      // The mule rests on (or in) the ground: it looks at it again, and is redrawn tilted to it.
      this.muleGround?.blocksChanged();
      this.mule.groundChanged(at);
      this.muleDrawn.x = NaN;
      this.groundItems.groundChanged();
      // Live airtightness (base part 1b, 4): a block placed or dug near a hatch has the rooms checked again next frame.
      if (!this.roomsDirty && at.some((b) => this.base.nearestHatch({ x: b.x + 0.5, y: b.y + 0.5, z: b.z + 0.5 }, T.base.room.near))) this.roomsDirty = true;
    };
    s.onBroken = (blocks) => {
      const p = this.planet;
      if (!p) return;
      const pl = this.player;
      if (!this.aboard) this.helmet.broke(blocks.reduce((n, b) => n + (Math.hypot(b.x + 0.5 - pl.x, b.y + 0.5 - pl.y - 1, b.z + 0.5 - pl.z) < T.helmet.dust.reach ? 1 : 0), 0));
      const ores = p.meta.geology.commodities as CommodityId[];
      const news = this.surveys.dig(p.meta.id, blocks.filter((b) => !b.placed).map((b) => ({ material: b.material, ore: b.ore ? ores[oreSlot(b.ore) - 1] ?? null : null, depth: p.heights.height(b.x + 0.5, b.z + 0.5) - b.y - 0.5 })));
      if (!news.length) return;
      this.onMessage(news.slice(0, 2).join(' · '));
      this.saveNow();
    };
    s.onDamage = () => {
      const p = this.planet, dig = s.dig;
      if (p && dig) this.saves.queueDamage(p, dig.damage);
    };
    s.onBlast = (at, size) => this.blasted(at, size);
    // A broken decor group (procedural decor design, 5): the scene has dropped its lumps. A wreck spills what it still
    // holds, saying nothing of it (surface decor design, 7); a vent says its gas stops; a laser that found nothing says so.
    s.onDecorBroken = (members, tool, lumps) => {
      if (this.scene.decor) {
        for (let o = 0; o < members.length; o += STRIDE) {
          if (members[o + KIND_AT] === KIND.wreck) this.searchWreck(this.wreckIdAt(members[o + X], members[o + Z]), true);
        }
      }
      if (members.length && members[KIND_AT] === KIND.vent) this.onMessage(VENT_BROKEN);
      else if (!lumps && tool === 'laser') this.onMessage(CRUMBLED);
    };
  }

  /** The unsearched wreck whose middle is within T.decor.search of you, or -1. */
  private wreckNear(): number {
    const f = this.scene.decor, pl = this.player;
    if (!f) return -1;
    for (const id of f.wreckIds()) {
      if (f.state.searched.has(id) || !f.live(id) || !f.locate(id)) continue;
      if (Math.hypot(f.arr[f.off + X] - pl.x, f.arr[f.off + Z] - pl.z) <= T.decor.search + 1.2) return id;
    }
    return -1;
  }

  /** The wreck whose middle is at (x, z). */
  private wreckIdAt(x: number, z: number): number {
    const f = this.scene.decor!;
    return f.wreckIds().find((id) => f.locate(id) && Math.hypot(f.arr[f.off + X] - x, f.arr[f.off + Z] - z) < 0.01) ?? -1;
  }

  /** Lays a wreck's loot on the ground beside it, once (design, 7); `quiet` from a break, which says nothing of it. */
  private searchWreck(id: number, quiet = false): void {
    const f = this.scene.decor, p = this.planet;
    if (!f || !p || id < 0 || f.state.searched.has(id) || !f.locate(id)) return;
    const loot = wreckLoot(p.meta.seed, id - WRECK_BASE), at = { x: f.arr[f.off + X], y: f.arr[f.off + Y] + 0.3, z: f.arr[f.off + Z] };
    const items: Item[] = loot.map((l) => (l.id === 'pack' ? { id: 'pack', pack: this.gear.newPack(l.charge) }
      : l.id === 'charge' ? { id: 'charge', count: l.count } : { id: l.id }));
    const free = (x: number, z: number) => !f.solidAt(x, at.y, z);
    const spots = pileSpots(items.length, at, 0.6, free) ?? pileSpots(items.length, at, 0.6);
    items.forEach((it, i) => this.groundItems.put(it, spots[i]));
    f.search(id);
    if (!quiet) this.onMessage(`Searched the probe: ${lootText(loot)}`);
    this.saveNow();
  }

  /** onMessage, but a text already shown within the last second is not shown again (a refusal said every frame). */
  onMessageOnce(text: string, warn?: boolean): void {
    const now = performance.now(), last = this.messagedAt.get(text);
    if (last !== undefined && now - last < 1000) return;
    if (this.messagedAt.size > 32) this.messagedAt.clear();
    this.messagedAt.set(text, now);
    this.onMessage(text, warn);
  }

  /**
   * Takes over a journey, before any planet is opened: the crew, the stores and the lander (flight design, part 2), and
   * the mothership among the worlds there are (`planets`: their ids).
   */
  takeJourney(j: JourneyRecord, planets: readonly string[] = []): void {
    this.gear = j.gear;
    this.crew = j.crew;
    // Her hold takes no more than its limit; an older journey may have more in it, and keeps it.
    this.her = j.her;
    this.hull = j.hull;
    this.stock = j.stock;
    this.mules = j.mules;
    this.jets = j.jets;
    this.armSteps = j.arms;
    this.orbits = j.orbits;
    this.stores = new Cargo(herFrame(this.her, this.hull).hold);
    this.stores.stacks.push(...j.stores.stacks);
    this.station = j.station;
    this.market = j.market;
    this.lander = new Lander(j.ship.at);
    this.lander.hold = j.hold;
    this.lander.locker = j.locker;
    this.lander.yaw = j.ship.yaw;
    this.ship = j.ship;
    this.fleet = j.fleet;
    this.ended = j.ended;
    this.contracts = j.contracts;
    this.special = j.special;
    this.memory = j.memory;
    this.surveys = j.surveys;
    this.laws = this.market.rules = new Laws(this.memory, this.market);
    this.ships = j.fleet.list.filter((s) => !j.office.isRented(s.n)).length;
    this.mended = j.clock;
    this.choked = 0;
    // Nobody wrote down where you had been before they remembered; where you are now is known.
    if (j.planet && !isRock(j.planet) && !this.memory.worlds.length) this.sawWorld(j.planet);
    this.refit(false);
    this.oxygen = j.oxygen;
    this.shipAir = j.shipAir;
    this.chargeSize = j.chargeSize;
    this.player = new Player(j.x, j.y, j.z);
    this.player.jet = Math.max(0, Math.min(MAX_JET, j.jet));
    this.yaw = j.yaw;
    this.pitch = Math.max(-O.pitchMax, Math.min(O.pitchMax, j.pitch));
    this.shoulder = j.shoulder;
    this.aboard = j.aboard;
    this.time = j.clock;
    this.planetId = j.planet;
    this.worldIds = planets;
    this.voyage = new Voyage([...planets, ...(j.planet && !isRock(j.planet) ? [j.planet] : [])], () => this.stores.kg() / 1000, j.clock, herFrame(this.her, this.hull));
    this.voyage.meet(this.run.meetings());
    this.voyage.load(j.voyage, j.clock, j.planet);
    this.onHull(this.hull);
    this.office = j.office;
    // The lander is down there: so she is above.
    if (!this.aloft && j.planet && this.voyage.at.id !== j.planet) this.voyage.place(j.planet);
    this.over = this.crew.left <= 0 || this.ended !== null;
    this.kitChanged();
  }

  /** The planet the lander is at or was last. */
  get where(): string | null {
    return this.planetId;
  }
  /** Aboard the mothership: a place to come down is to be chosen. */
  get aloft(): boolean {
    return this.ship.leg.kind === 'away';
  }
  /** The mothership, on the journey's clock. */
  get mothership(): Voyage {
    this.syncClock();
    return this.voyage;
  }
  /** Under way her clock leads; while she stands or circles, the journey's does. */
  private syncClock(): void {
    const y = this.voyage;
    if (y.mode === 'fly' || y.mode === 'arrive') this.time = y.time;
    else if (y.time < this.time) y.wait(this.time);
    else this.time = y.time;
    // Out of the station's space: the trip counts from here (flight office design).
    if (this.office.near && !this.voyage.isAt(this.voyage.station)) this.office.near = false;
    if (y.mode !== 'dock') this.memory.leave();
    else if (this.aloft && !this.over) this.life([]).rent();
    this.tend();
  }
  /** Seconds go by at the station, as they do on the ground (station design). */
  passAtStation(s: number): void {
    if (this.voyage.mode === 'dock' && !this.planet && !this.over) this.time += Math.max(0, s);
  }
  /**
   * Seconds go by while she circles a world or lies beside an asteroid (space flight design). The world below, still
   * open or not, goes on with them: its sun moves, and its base is run through them on the way down.
   */
  passInOrbit(s: number): void {
    if (!(s > 0) || this.voyage.mode !== 'orbit' || !this.aloft || this.over) return;
    if (this.planet) {
      // Not run while you are up here: from now on it is a base left alone.
      if (this.site && this.caughtUp) {
        this.site.at = this.time;
        this.caughtUp = false;
      }
      this.skyClock += s;
    }
    this.time += s;
  }
  /**
   * Hours go by in your bed at the station; why not, or null. As safe as a flight: bases run through the time when you
   * next see them, prices and the board of work go by the clock.
   */
  rest(s: number): string | null {
    if (this.mothership.mode !== 'dock' || !this.aloft || this.planet) return 'Only while she is docked';
    this.passAtStation(s);
    this.atStation(true);
    this.memory.add('did.slept', 1, this.time);
    this.saveNow();
    return null;
  }
  /** What the office prices the flight from, now. */
  flightNow(): FlightNow {
    return { hull: this.hull, fleet: this.fleet, her: { fuel: this.voyage.fuel, tank: this.voyage.frame.tank } };
  }
  /** What you may fly (ship looks design). */
  readonly licences = new Licences(() => this.memory, () => this.time);
  /** The ship of the next flight you have no licence for yet, or null. */
  get toEarn(): Craft | null {
    return this.licences.missing(this.hull, this.fleet);
  }
  /** cr the next flight still costs: none once it is paid. */
  flightDue(): number {
    return this.office.paid ? 0 : this.office.total(this.flightNow());
  }
  /** cr all the cargo a flight may be paid with would bring now. */
  flightWorth(): number {
    return this.market.worthOf([this.station, this.stores, this.lander.hold], this.mothership.time, STORE_ORES);
  }
  /**
   * She undocks: a trip begins. Only from the dock, with a lander that flies, and once the flight is paid; a flight that
   * costs nothing is paid here (flight office design). Returns whether she went.
   */
  undock(): boolean {
    const o = this.office;
    if (this.mothership.mode !== 'dock' || !this.fleet.whole.length || this.toEarn) return false;
    if (!o.paid && (this.flightDue() > 0 || !o.pay(this.market, this.flightNow()))) return false;
    o.undock();
    this.run.undocked();
    if (this.memory.get(FIRST)) this.memory.set(FIRST, 0, this.time);
    // Tanks bought with the flight go into the shuttle before the trip.
    this.topUp();
    this.saveNow();
    return true;
  }
  /** Docked from a trip: the rentals go back; what to say on arrival ('' when this was no trip's end). The end, if no flight can be paid for. */
  docked(): string {
    if (this.mothership.mode !== 'dock') return '';
    const flew = this.fleet.flying.n, d = dockFromTrip({ office: this.office, fleet: this.fleet });
    if (!d) return '';
    // A wreck that flew went back: the next flies, filled from the tanks, and the flight asks for tanks from what is left.
    if (this.fleet.flying.n !== flew && !this.fleet.flying.wrecked) {
      this.refit(true);
      this.office.setTanks(this.office.mostTanks);
    }
    this.countShips();
    if (this.stranded()) return '';
    if (this.noLander) d.notes.push('You have no lander: rent or buy one at the flight office, or have a wrecked one of yours mended');
    this.saveNow();
    return d.notes.join(' · ');
  }
  /** The end (flight office design): money and all you may sell do not pay for the cheapest unpaid flight. Ends the journey then. */
  stranded(): boolean {
    if (this.over || this.office.paid || !cannotFly(this.office, this.flightNow(), this.market.money, this.flightWorth())) return false;
    this.end(OUT_OF_MONEY);
    return true;
  }
  /** Pays for the flight from money, then (`sell`) from cargo at the day's price; all of it or nothing. Says what came of it. */
  payFlight(sell: boolean): string {
    const o = this.office, m = this.market, f = this.flightNow();
    if (o.paid) return 'The flight is paid';
    if (!this.fleet.whole.length) return 'Choose a lander first';
    const cr = o.total(f);
    let sold = 0;
    if (sell && m.money + 1e-6 < cr) {
      const got = raise(cr, [this.station, this.stores, this.lander.hold], m, this.mothership.time);
      if (got === null) return this.stranded() ? OUT_OF_MONEY : `Your money and cargo do not cover ${credits(cr)}: choose a cheaper flight`;
      sold = got;
      this.sold(sold);
    }
    const paid = o.pay(m, f);
    if (!paid) return `The flight costs ${credits(cr)}, and you have ${credits(m.money)}${sell ? '' : ': sell cargo for the rest'}`;
    this.voyage.fuel = Math.min(this.voyage.frame.tank, this.voyage.fuel + paid.fuel);
    this.saveNow();
    return `The flight is paid: ${credits(paid.cr)}${sold ? `, ${credits(sold)} of it from cargo sold` : ''}`;
  }
  /** Asks for `t` of fuel in her tank with the flight. */
  officeFuel(t: number): void {
    this.office.setFuel(t, this.flightNow());
    this.saveNow();
  }
  /** Asks for `n` lander tanks with the flight, no more than tops the tanks aboard up. */
  officeTanks(n: number): void {
    this.office.setTanks(n);
    this.saveNow();
  }
  /** Buys `t` of fuel for cash at the dock once the flight is paid, no more than her tank takes and your money pays. */
  buyFuel(t: number): string {
    const y = this.mothership, m = this.market, F = T.office.fuel;
    if (y.mode !== 'dock' || !this.office.paid) return '';
    const got = Math.min(t, y.frame.tank - y.fuel, m.money / F);
    if (!(got > 0)) return '';
    const cr = Math.min(m.money, Math.round(got * F));
    if (!m.pay(cr)) return '';
    y.fuel = Math.min(y.frame.tank, y.fuel + got);
    this.saveNow();
    return `${Math.round(got)} t of fuel bought for ${credits(cr)}`;
  }
  /** Buys `n` lander tanks for cash at the dock, paid or not, as many as your money pays for. */
  buyTanks(n: number): string {
    const m = this.market, each = T.office.tank;
    if (this.mothership.mode !== 'dock') return '';
    const got = Math.min(Math.floor(n), Math.floor(m.money / each));
    if (!(got > 0) || !m.pay(got * each)) return '';
    this.office.landerKg += got * TANK_KG;
    this.saveNow();
    return `${got} lander tank${got === 1 ? '' : 's'} bought for ${credits(got * each)}`;
  }
  /** The shuttle aboard her is filled from the lander tanks (flight office design): on leaving a planet, on undocking, when another flies. */
  private topUp(): void {
    // A wreck takes none.
    if (this.noLander) return;
    this.ship.fuel = this.office.fill(this.ship.fuel, shipTankKg(this.ship.spec));
  }
  /** What lies at the station. */
  station = new Cargo(Infinity);
  /** What the station's people remember of you (station design, "Talking"). */
  memory = new Memory();
  /** How many shuttles were yours when last looked, the journey's clock when a medic last mended, and how far the one on foot suffocated. */
  private ships = 1;
  private mended = 0;
  private choked = 0;
  /** You came down on a world. */
  private sawWorld(id: string): void {
    const m = this.memory;
    if (!m.worlds.includes(id)) m.worlds.push(id);
    else m.worlds.push(m.worlds.splice(m.worlds.indexOf(id), 1)[0]);
    m.set('did.worlds', m.worlds.length, this.time);
    m.add(`on.${id.split('-')[0]}`, 1, this.time);
  }
  /** The one on foot dies at a place; the station hears of it. */
  private lose(at: Vec3): 'next' | 'over' {
    const id = this.crew.you?.id, m = this.memory;
    if (id) {
      m.lost.push({ name: nameOf(id), world: this.planetId });
      m.set(`lost.${id}`, 1, this.time);
    }
    m.add('did.death', 1, this.time);
    this.choked = 0;
    return this.crew.die(at);
  }
  /** The one on foot came through something, but not whole. */
  private hurtYou(why: string): void {
    const you = this.crew.you;
    if (!you || you.hurt >= 1) return;
    you.hurt = 1;
    this.memory.add('did.hurt', 1, this.time);
    this.loadKg = -1;
    this.onMessage(`${nameOf(you.id)} is hurt ${why}: carries less, and the air lasts less long, until the clinic or a medic has mended it`, true);
  }
  /** Time went by for the hurt: a medic of yours mends them. */
  private tend(): void {
    const s = this.time - this.mended;
    if (s < 1) return;
    this.mended = this.time;
    for (const id of mend(this.crew, s)) {
      this.loadKg = -1;
      if (this.planet) this.onMessage(`${nameOf(id)} is mended`);
    }
  }
  /** What the one on foot bears, N: their suit, their trade, and whether they are hurt. */
  private bearN(): number {
    const you = this.crew.you;
    return this.kit.stats().loadN * tradeOf(you?.id, 'miner', 1) * (you?.hurt ? HURT.load : 1) * (isFed(this.memory) ? T.stationLife.foodLoad : 1);
  }
  /** Another of the crew goes down from now on; only aboard her. */
  choose(i: number): string | null {
    if (!this.aloft) return 'They are not aboard';
    this.crew.lead(i);
    this.crewChanged();
    return null;
  }
  private crewChanged(): void {
    this.choked = 0;
    this.kitChanged();
    this.saveNow();
  }
  /** You stand at the station: another visit, if you had left; `slept`: a night went by there. */
  atStation(slept = false): void {
    this.syncClock();
    this.memory.arrive(slept);
    eat(this.memory, 'station', this.time);
    this.laws.begin(this.time);
    if (!slept) this.lawNote = this.laws.check(this.time);
  }
  /** The council's laws (council design), and what the watch had to say when you came in. */
  laws = new Laws(new Memory(), new Market(0));
  lawNote = '';
  /** What there is to do in its rooms (station rooms design). `worlds`: the ids of those there are. */
  life(worlds: readonly string[]): StationLife {
    const self = this, g = this.talking(worlds);
    // The clock as it stands: asking her for it would ask for the rent again.
    return new StationLife({ ...g, clock: () => self.time, hour: () => stationHour(self.time) }, this.surveys, (s) => this.passAtStation(s), this.rentBook);
  }
  private readonly rentBook = { paid: 0, sold: 0 };
  /** A sale at the station brought so much. */
  sold(cr: number): void {
    if (cr <= 0) return;
    this.memory.add('did.sold', cr, this.time);
    this.memory.most('did.sale', cr, this.time);
  }
  /** What those who talk with you see of all this. */
  talking(worlds: readonly string[]): TalkGame {
    const self = this;
    return {
      memory: this.memory, crew: this.crew, market: this.market, contracts: this.contracts, fleet: this.fleet, stores: this.stores, station: this.station, laws: this.laws, worlds: WORLDS.filter((w) => worlds.includes(w.id)),
      clock: () => self.mothership.time, hour: () => stationHour(self.mothership.time), newPack: () => self.gear.newPack(), crewChanged: () => self.crewChanged(),
    };
  }
  /** The work for others (contracts design). */
  contracts = new Contracts();
  /** The work that is not mining (special contracts design). */
  special = new Specials();
  /** The ground surveys you bought (survey design). */
  surveys = new Surveys(1);
  /** Money, and what the station pays. */
  market = new Market(0);
  private voyage = new Voyage([], () => 0);
  /** The mothership's stores, and what is on the lander, while aloft. */
  get loads(): { stores: Cargo; hold: Cargo; locker: Cargo } {
    return { stores: this.stores, hold: this.lander.hold, locker: this.lander.locker };
  }
  get crewLeft(): number {
    return this.crew.left;
  }
  get isOver(): boolean {
    return this.over;
  }
  /** What ended it, for the last screen; null when nobody is alive. */
  get whyOver(): string | null {
    return this.ended;
  }

  /** There is no going on (ships and money design, "Losing"). */
  end(why: string): void {
    this.ended = why;
    this.over = true;
    this.endInput();
    this.saveNow();
    this.onRunOver();
  }

  // ---------- your shuttles (ships and money design) ----------

  /** The ship is the one of the fleet that flies, as it is now; `fresh`: it comes mended, and filled from the lander tanks. */
  private refit(fresh: boolean): void {
    const s = this.fleet.flying, key = this.ship.key;
    if (fresh) {
      // The fuel of the one put away stays aboard. A wrecked one has none: `crash()` emptied it.
      if (this.ship.fuel > 0) this.office.drain(this.ship.fuel, shipTankKg(this.ship.spec));
      this.ship.fuel = 0;
      this.ship.become(s.id, s.parts);
      this.topUp();
      // The fuel drained may fill tanks: unpaid, the flight asks for no more than tops them up.
      if (!this.office.paid) this.office.setTanks(this.office.tanks);
    } else {
      this.ship.id = s.id;
      this.ship.parts = { ...s.parts };
    }
    const kg = this.ship.spec.holdKg, was = this.lander.hold;
    // What is in it stays, though it may be over the new limit.
    was.limitKg = Math.max(kg, was.kg());
    if (!this.planet) return;
    this.flying.refit();
    if (this.ship.key !== key) this.buildShip();
  }

  /** Another of your shuttles flies from now on; why not, or null. Only aboard her. */
  useShuttle(n: number): string | null {
    const s = this.fleet.get(n);
    if (!s || s.wrecked) return 'That one lies broken';
    if (!this.aloft) return 'The shuttle is not aboard';
    if (n === this.fleet.active) return null;
    if (!this.shed(shipSpec(s.id, s.parts).holdKg)) return 'Its hold is too small for what is loaded, and her hold is full';
    this.fleet.active = n;
    this.refit(true);
    this.saveNow();
    return null;
  }

  /** What the lander holds over `most` kg goes to the stores; false when they have no room for all of it. */
  private shed(most: number): boolean {
    const h = this.lander.hold;
    for (let i = h.stacks.length - 1; i >= 0 && h.kg() > most + 1e-6; i--) {
      const k = h.stacks[i];
      h.moveSome(i, Math.ceil((h.kg() - most) / (k.kg / k.count) - 1e-9), this.stores);
    }
    return h.kg() <= most + 1e-6;
  }

  /** Those that are yours, bought or leased to the end, are remembered as they come; a rented or leased one is not. */
  private countShips(): void {
    const n = this.fleet.list.filter((s) => !this.office.isRented(s.n)).length;
    if (n > this.ships) this.memory.add('did.ship', n - this.ships, this.time);
    this.ships = n;
  }

  /** Buys a ground survey (survey design): why not, or null when it is yours. */
  buySurvey(world: string, grade: Grade): string | null {
    const cr = this.surveys.price(world, grade);
    if (cr === null) return 'You have that one';
    if (!this.market.pay(cr)) return `It costs ${credits(cr)}, and you have ${credits(this.market.money)}`;
    this.surveys.take(world, grade);
    this.saveNow();
    return null;
  }

  /** What the station's shop sells into. */
  buyer(): Buyer {
    const self = this;
    return {
      market: this.market, fleet: this.fleet, office: this.office, licences: this.licences, stock: this.stock, mules: this.mules, her: this.her, arms: this.armSteps, locker: this.lander.locker, newPack: () => this.gear.newPack(), shed: (kg) => this.shed(kg),
      get jets() {
        return self.jets;
      },
      set jets(n) {
        self.jets = n;
      },
      get hull() {
        return self.hull;
      },
      set hull(h) {
        self.hull = h;
      },
    };
  }

  /** The work the station has, and yours (contracts design). `worlds`: the ids of those there are. */
  work(worlds: readonly string[]): WorkDesk {
    const desk = openDesk(this.contracts, this.mothership.time, { buyer: this.buyer(), stores: [this.stores, this.station] }, WORLDS.filter((w) => worlds.includes(w.id))), m = this.memory;
    return {
      ...desk,
      handOver: (id) => {
        const kind = this.contracts.jobs.find((j) => j.id === id)?.work.kind, paid = desk.handOver(id);
        if (!paid) return null;
        m.add('did.done', 1, this.time);
        if (paid.late) m.add('did.late', 1, this.time);
        if (kind === 'miner') m.add('did.rescue', 1, this.time);
        return paid;
      },
      drop: (id) => {
        const gone = desk.drop(id);
        if (gone) m.add('did.dropped', 1, this.time);
        return gone;
      },
    };
  }

  /** The special work the station has, and yours (special contracts design). */
  specialWork(worlds: readonly string[]): SpecialDesk {
    const s = this.special, now = this.mothership.time, stars = this.contracts.stars, there = WORLDS.filter((w) => worlds.includes(w.id));
    return {
      clients: clientRows((c) => s.level(c), (c) => s.next(c), stars),
      cards: s.board(this.market.start, now, stars, there).map((offer) => offer && { offer, why: this.run.refusal(offer) ?? (offer.kind === 'test' && this.fleet.whole.length >= this.voyage.frame.places ? 'Their ship needs a free place in her bay' : null) }),
      jobs: s.jobs.map((job) => ({ job, left: job.due === null ? null : job.due - now, line: this.specialLine(job.id) })),
      take: (o) => {
        return this.run.take(o);
      },
      collect: (id) => {
        const paid = this.run.collect(id);
        if (paid) this.saveNow();
        return paid;
      },
      drop: (id) => {
        return this.run.drop(id);
      },
    };
  }
  /** How far a piece of special work is, in a few words. */
  specialLine(id: string): string {
    const j = this.special.job(id);
    return !j ? '' : j.end === 'won' ? 'Done' : j.world && !isRock(j.world) ? 'Go to the mark on its map' : 'Fly to it: Tab finds it';
  }
  /** Special work whose time ran out is lost; says so ('' when there is none). */
  specialNews(): string {
    const said = this.run.news();
    this.voyage.meet(this.run.meetings());
    return said;
  }
  /** What special work does in the journey. */
  readonly run: SpecialRun = new SpecialRun(this.makeRunHost());
  private makeRunHost(): ConstructorParameters<typeof SpecialRun>[0] {
    const self = this;
    return {
      get special() { return self.special; }, get contracts() { return self.contracts; }, get memory() { return self.memory; }, get market() { return self.market; }, get voyage() { return self.voyage; },
      time: () => this.time, worlds: () => WORLDS.filter((w) => this.worldIds.includes(w.id)), save: () => this.saveNow(),
      loseYou: () => {
        const name = nameOf(this.crew.you?.id ?? '');
        this.lose({ x: 0, y: -1e5, z: 0 });
        // Nobody finds them on a world.
        this.crew.bodies.pop();
        this.kitChanged();
        if (!this.crew.left) {
          this.over = true;
          this.saveNow();
          this.onRunOver();
        }
        return name;
      },
      lend: () => {
        const id = [...SHIP_IDS].reverse().find((k) => this.licences.has(k)) ?? 'basic', s = this.fleet.take(id, this.voyage.frame.places);
        if (!s) return null;
        this.fleet.active = s.n;
        this.bought();
        return s.n;
      },
      giveBack: (n) => {
        if (this.fleet.remove(n)) this.bought();
      },
      hurtOne: () => {
        const p = [...this.crew.people].reverse().find((k) => !k.hurt);
        if (!p) return '';
        p.hurt = 1;
        return nameOf(p.id);
      },
      keepLicence: (until) => {
        const id = this.licences.has(this.fleet.flying.id) ? this.fleet.flying.id : [...SHIP_IDS].reverse().find((k) => this.licences.has(k));
        if (!id) return '';
        this.memory.set(keptFact(id), until, this.time);
        return craftName(id);
      },
      gift: (c, level) => giveGift(c, level, { market: this.market, memory: this.memory, surveys: this.surveys, worlds: this.worldIds, time: this.time, her: this.her, refit: () => this.bought() }),
    };
  }
  private worldIds: readonly string[] = [];

  /** Which mothership she is may have changed: whoever draws her is told how big she is. */
  onHull: (hull: HullId) => void = () => {};

  /**
   * Something was bought at the station: the ship that flies may be better now, or the mothership, or she is another.
   * Says what was done with what a smaller one at the dock cannot take ('' when nothing).
   */
  bought(): string {
    const f = herFrame(this.her, this.hull), notes = this.mothership.mode === 'dock' ? this.overSmaller(f) : [];
    // Away from the dock, what is over a smaller hull's limit stays; nothing more goes in.
    this.stores.limitKg = f.hold;
    this.voyage.fit(f);
    this.packsStale = true;
    // A rented wreck that was the last there was could not go back on docking: it does with another in its place.
    returnWrecks(this.fleet, this.office);
    this.countShips();
    const s = this.fleet.flying;
    if (!s.wrecked) this.refit(this.aloft);
    this.onHull(this.hull);
    this.saveNow();
    return notes.join(' · ');
  }

  /**
   * At the dock she becomes a smaller one (flight office design): what her stores hold over its hold goes to the
   * station's storehouse, and the station buys back the fuel over its tank at its price. Never refused. Says what was done.
   */
  private overSmaller(f: HerFrame): string[] {
    const notes: string[] = [], st = this.stores, was = st.kg();
    for (let i = st.stacks.length - 1; i >= 0 && st.kg() > f.hold + 1e-6; i--) {
      const k = st.stacks[i];
      st.moveSome(i, Math.ceil((st.kg() - f.hold) / (k.kg / k.count) - 1e-9), this.station);
    }
    const went = was - st.kg();
    if (went > 1e-6) notes.push(`${formatMass(went)} of her cargo went to the station’s storehouse: her hold takes ${formatMass(f.hold)}`);
    const y = this.voyage, over = y.fuel - f.tank;
    if (over > 1e-6) {
      const cr = Math.round(over * T.office.fuel);
      this.market.money += cr;
      y.fuel = f.tank;
      notes.push(`The station bought back ${Math.round(over)} t of fuel her tank cannot take, for ${credits(cr)}`);
    }
    return notes;
  }

  /** The model of the ship that flies, in place of the one before; the flame hangs from it. */
  private buildShip(): void {
    const old: THREE.Object3D | null = this.landerModel, lander = buildLander(this.ship.id, this.ship.parts), F = this.flightScene!;
    lander.add(F.flame, F.jets);
    F.setShip(this.ship.id);
    this.landerLights?.setShip(this.ship.id);
    setLegs(lander, this.ship.bent);
    if (old) {
      lander.visible = old.visible;
      this.scene.removeObject(old);
    }
    this.scene.addObject(lander, 'lander');
    this.landerModel = lander;
    this.cockpit?.setShip(this.ship.id);
    this.cargoView.attach(lander);
    // It folds out once the ship stands (placePort).
    lander.getObjectByName('loadingPortRig')!.visible = false;
  }

  /** The ship is lost. Another whole one aboard her flies from now on: its name, or null when there is none. None is bought. */
  private spareShuttle(): string | null {
    const f = this.fleet;
    f.wreck();
    const spare = f.whole[0];
    if (!spare) return null;
    f.active = spare.n;
    this.refit(true);
    return SHIPS[spare.id].name;
  }
  /** No lander of yours can fly: there is no way down to a world until the station has given you one. */
  get noLander(): boolean {
    return !this.fleet.whole.length;
  }
  /** How well whoever flies next steadies the lander: 0 for one who is no pilot. */
  get pilotHelp(): number {
    return tradeOf(this.crew.you?.id, 'pilot', 0);
  }
  /** Set for a session that is only flown in the simulator: what happens to the lander is told to it, and does nothing else. */
  sim: SimHooks | null = null;
  /** In the simulator: the lander's legs straight (−1), or this one bent. */
  simLegs(bent: number): void {
    this.ship.bent = bent;
    if (this.landerModel) setLegs(this.landerModel, bent);
  }
  /** In the simulator: another flight begins, whole, over or on a place (simulator design). */
  simPut(o: { x: number; z: number; yaw: number; up: number | null; fuel: number; mark: { x: number; z: number } | null; sky?: { hour: number; weather: WeatherId | null } }): void {
    this.autoOff();
    if (o.sky) {
      this.debugSkyHour(o.sky.hour);
      this.debugWeather(o.sky.weather);
    }
    this.choosing = false;
    this.aboard = true;
    this.muleAboard = true;
    this.mule.y = -1e5;
    this.simLegs(-1);
    this.flying.put(o.x, o.z, o.yaw, o.up, o.fuel);
    if (o.mark) this.ship.leg = { kind: 'descent', ...o.mark };
    this.chase.yaw = 0;
    this.chase.pitch = -0.25;
    this.seatLook = { yaw: 0, pitch: 0 };
    this.peek = this.flying.outside;
    this.lander.moveTo(o.x, this.flying.flight.y, o.z, o.yaw);
    this.lander.here = o.up === null;
    this.base.setPort(null);
    this.base.setLander(null);
    this.followShape();
    this.followShip();
    this.showAboard(true);
    this.placeShip(1);
  }

  /** In the simulator: the circle to land in, on the ground, and where the arrow points; null: none. */
  simCircle(c: { x: number; z: number; r: number } | null): void {
    this.flightScene?.setCircle(c, this.heightNow);
    if (c) this.ship.leg = { kind: 'descent', x: c.x, z: c.z };
  }
  /** In the simulator: a ring in the air to fly through, and where the arrow points; null: none. */
  simGate(g: Gate | null): void {
    this.flightScene?.setGate(g, this.heightNow);
    if (g) this.ship.leg = { kind: 'descent', x: g.x, z: g.z };
  }
  /** Height of the ground at a place, m. */
  simGround(x: number, z: number): number {
    return this.heightNow(x, z);
  }

  /** The planet open now. */
  get openPlanet(): string | null {
    return this.planet?.meta.id ?? null;
  }

  /**
   * Opens a planet where the journey stands: on the ground the lander is on, at the start of the way down it was on, or
   * (`to`) on a new way down from the mothership. A call made while an earlier start is still loading is refused (it
   * resolves at once and changes nothing).
   */
  async start(p: PlanetData, bytes: Uint8Array, to: { x: number; z: number; stand?: boolean } | null = null): Promise<void> {
    if (this.starting) return;
    this.starting = true;
    try {
      await this.begin(p, bytes, to);
    } finally {
      this.starting = false;
    }
  }

  private async begin(p: PlanetData, bytes: Uint8Array, to: { x: number; z: number; stand?: boolean } | null): Promise<void> {
    await this.stop();
    const saved = await this.saves.load(p), first = p.meta.landingAreas[0];
    const near = to ?? (this.ship.leg.kind === 'descent' ? this.ship.leg : this.ship.at);
    const g: GroundRecord = saved.ground ?? {
      v: 1, sites: [], active: 0, drops: [], groundItems: [], wrecks: [],
      // A planet nobody has been to: its day begins at the landing hour, and its sky is the nearest zone's.
      sky: { offset: -this.time, pad: p.meta.landingAreas.reduce((b, a, i, all) => (Math.hypot(a.x - near.x, a.z - near.z) < Math.hypot(all[b].x - near.x, all[b].z - near.z) ? i : b), 0) },
    };
    if (saved.corrupt) this.onMessage('What you left on this planet could not be read. Your digging is kept, and the saved file is set aside.', true);
    this.ores = allOres(p.meta.geology.commodities);
    if (to) {
      this.numberOres(STORE_ORES, this.ores);
      this.ship.leg = to.stand ? { kind: 'ground' } : { kind: 'descent', x: to.x, z: to.z };
      if (to.stand) {
        this.ship.at.x = to.x;
        this.ship.at.z = to.z;
        this.ship.at.y = p.heights.height(to.x, to.z);
      }
    }
    this.planetId = p.meta.id;
    this.sites = g.sites.map((s) => ({ ...s, json: encodeSite(s), view: null }));
    this.planet = p;
    this.ship.wrecks = this.groundWork.arrive(awayFrom(g), g.wrecks);
    markSpecials(this.special, p, awayFrom(g), this.contracts.jobs.flatMap((j) => (j.at && j.world === p.meta.id ? [j.at] : [])));
    this.specialGround.arrive();
    this.site = this.sites[g.active] ?? null;
    const placed = this.ship.leg.kind === 'ground';
    if (!this.site) this.sites.push((this.site = this.blankSite()));
    for (const k of this.sites) this.fitSite(k);
    this.muleAboard = !placed && (siteEmpty(this.site) || muleShipped(this.site));
    this.shipSite = placed ? this.sites.find((k) => siteEmpty(k)) ?? this.sites.reduce((b, k) => (siteDistance(k, this.ship.at.x, this.ship.at.z) < siteDistance(b, this.ship.at.x, this.ship.at.z) ? k : b)) : null;
    this.useSite(this.site);
    if (this.muleAboard && this.mule.kind !== 'machine') this.loadMule();
    this.planet = p;
    this.over = this.crew.left <= 0 || this.ended !== null;
    this.waiting = true;
    // A roll left from the last visit would move a piece of this planet with the same id.
    this.roller.list.length = 0;
    this.liftButtonsRev = -1;
    this.sinceLiftButtons = Infinity;
    if (this.liftOpen !== null) this.closeLift();
    this.dirty = false;
    this.sinceSave = this.sinceHud = 0;
    this.sinceRoof = Infinity;
    this.sinceSurvey = Infinity;
    this.visor = null;
    this.clock = 0;
    this.lastEmpty = -Infinity;
    this.lastProtected = -Infinity;
    this.recordFailed = false;
    this.stepLag = 0;
    this.debugHeld = false;
    this.menuHeld = false;
    this.scene.setHeld(false);
    this.firing = false;
    this.swapLeft = 0;
    this.loadKg = this.loadG = -1;
    this.load = NO_LOAD;
    this.muleReady = false;
    this.muleWasStuck = false;
    this.muleWasTipped = null;
    this.muleWasParked = false;
    this.pad = Math.min(p.meta.landingAreas.length - 1, g.sky.pad);
    this.lander.moveTo(this.ship.at.x, this.ship.at.y, this.ship.at.z, this.ship.yaw);
    this.choosing = this.peek = false;
    this.chase.yaw = 0;
    this.chase.pitch = -0.25;
    if (to?.stand) {
      const s = this.groundAt(this.lander.spawnPoint());
      this.player = new Player(s.x, s.y, s.z);
      this.faceAway();
      this.pitch = 0;
      this.aboard = false;
    }
    // Back on the ground it rose from, with the mule that was put aboard beside it again.
    if (placed && muleShipped(this.site)) {
      this.muleAboard = true;
      this.unloadMule();
    }
    this.saidShot = this.saidFull = false;
    this.caughtUp = this.time - this.site.at < 1;
    this.syncMarks();
    this.base.setWrecks(this.ship.wrecks);
    this.lander.here = this.ship.leg.kind === 'ground' && this.ship.next === null;
    this.base.setLander(this.lander.here && this.baseReaches(this.lander.at) ? { ...this.lander.at } : null, this.lander.yaw, this.ship.id);
    // Loaded or new, the mule settles onto the ground once it is loaded under it (it moves up out of rock or falls).
    this.mule.cargo.extraKg = this.crew.muleKg();
    this.mule.lookAgain();
    this.muleDrawn.x = NaN;
    this.muleDrawn.kg = -1;
    this.tierOverride = null;
    this.batteryWarned = this.laserCharge() <= G.batteryWarn;
    this.selected = this.bag().materials()[0] ?? 0;
    this.shape = this.base.shape();
    this.air = NO_ROOM_AIR;
    this.crossing = null;
    this.builderOpen = false;
    this.closeCargo();
    this.cargoK = 0;
    this.portOpen = false;
    this.storageOpen = null;
    this.closePiece();
    this.roomsDirty = true;
    this.roomsBaseRev = -1;
    this.cells = null;
    this.owedFree = -1;
    if (!this.base.owed.empty()) {
      const kg = this.base.payOwed(this.lander.hold);
      this.owedFree = this.lander.hold.free();
      this.onMessage(`Base part 1 modules came down: ${formatMass(kg)} of their cost is back in the hold${this.base.owed.empty() ? '' : ', the rest as it has room'}`);
    }
    this.sinceBaseScreens = Infinity;
    this.screensRev = this.screensBaseRev = -1;
    this.screenAimed = null;
    const sky = (offset: number) => realSky(p.meta.id, p.meta.seed, typeOf(p).id, this.pad, offset);
    this.skySys = sky(g.sky.offset);
    if (!g.sky.real) {
      // Its parent hangs in the sky for ever: over the base, not under it. A first landing stays by day.
      const by = shiftForParent(this.skySys, !saved.ground);
      if (by) this.skySys = sky(g.sky.offset + by);
      g.sky = { ...g.sky, offset: g.sky.offset + by, real: true };
    }
    this.memory.skies.set(p.meta.id, { seed: p.meta.seed, offset: g.sky.offset });
    this.skyClock = Math.max(0, this.time + g.sky.offset);
    this.skyNow = skyAt(this.skySys, this.skyClock, newSkyNow(this.skySys));
    this.sunOverride = null;
    this.weather = Weather.of(p.meta.seed, typeOf(p).id);
    this.space = { seed: p.meta.seed, force: null };
    this.lastStrike = this.lastStreak = -1;
    this.falling = null;
    this.geysers.length = this.frost.length = this.plumeCount = 0;
    this.sinceGeysers = Infinity;
    this.sinceBury = 0;
    this.lastForecastAt = -Infinity;
    this.sinceMuleRoof = Infinity;
    this.stepWeather(0, p);
    this.sun = this.sunNow();
    this.lastSkyChipAt = -Infinity;

    const s = this.scene;
    const e = this.player.eye();
    s.camera.position.set(e.x, e.y, e.z);
    s.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    s.open(p, { palette: this.ores.map((id) => resource(id)), sky: this.skySys, pads: false, warmLater: true, voxel: { bytes, blocks: saved.blocks, damage: saved.damage, log: (m) => console.warn(m) } });
    // The mule's route planner reads the height field, the dug and placed blocks and the base's shapes (mule path design, 2).
    this.muleGround = new MuleGround(p.heights, s.dig?.blocks ?? null, this.muleCovers);
    // Decor under the base is hidden (surface decor design, 9); a change of decor tells the mule and whatever rests
    // there, and is saved. Restored whatever the pad: the decor belongs to the planet.
    s.setDecorCovers((x, z) => this.sites.some((k) => k.base.shape().covers(x, z, 0.1)));
    // Plumes rise from the live vents near the camera and from the stack top of every running vent tap (design, 8).
    // The vents are looked up again only when the decor changes or the camera has gone `recheck` metres, from the
    // squares' own vent lists; the points are pooled, so a frame allocates nothing.
    const plumes: { x: number; y: number; z: number }[] = [], pool: { x: number; y: number; z: number }[] = [], vents: number[] = [];
    const V = T.decor.vent;
    let atField: DecorField | null = null, atRev = -1, atX = Infinity, atZ = Infinity;
    const put = (x: number, y: number, z: number) => {
      const p = pool[plumes.length] ?? (pool[plumes.length] = { x: 0, y: 0, z: 0 });
      p.x = x;
      p.y = y;
      p.z = z;
      plumes.push(p);
    };
    s.setDecorVents(() => {
      const f = s.decor, c = s.camera.position;
      plumes.length = 0;
      if (f && (f !== atField || f.revision !== atRev || Math.hypot(c.x - atX, c.z - atZ) > V.recheck)) {
        atField = f;
        atRev = f.revision;
        atX = c.x;
        atZ = c.z;
        f.ventsNear(c.x, c.z, V.puffRange + V.recheck, vents);
      }
      if (f) for (const id of vents) if (f.locate(id)) put(f.arr[f.off + X], f.arr[f.off + Y], f.arr[f.off + Z]);
      for (const m of this.base.modules) if (m.kind === 'venttap' && this.base.machineState(m.id) === 'running') put(m.x, m.y + 3.2, m.z);
      return plumes;
    });
    s.setDecorState(g.decor ?? new DecorState());
    // A vent tap has no gas while the vent under it is broken (procedural decor design, 6).
    this.base.ventGas = (x, z) => !s.decor?.state.ventStopped(x, z, T.decor.vent.snap);
    this.watchDecor();
    this.refreshKit();
    s.setChargeSize(this.chargeSize);
    s.setChargeReach(O.chargeReach);
    // Nothing is collected on its own: drops are aimed at and taken with F, so they last until taken and are saved.
    s.setPickup(null);
    s.setDropAim(G.reach);
    s.setDropLife(Infinity);
    s.restoreDrops(g.drops);
    this.yardGround = null;
    this.padSeen.clear();
    this.groundItems = new GroundItems(this.dropSolid, typeOf(p).gravity);
    this.groundItems.restore(g.groundItems);
    this.heaps = g.heaps ?? [];
    this.heapRocks = new HeapRocks();
    this.setChest();

    this.auto = null;
    this.flying = new Flying(this.ship, this.flyHost, p.meta.landingAreas);
    this.flightScene = new FlightScene((o, k) => s.addObject(o, k), (o) => s.detachObject(o), typeOf(p).surface[2]);
    this.landerLights = new LanderLights((o, k) => s.addObject(o, k));
    this.buildShip();
    this.cockpit = new Cockpit(this.ship.id);
    this.placeShip(1);
    this.flightScene.setWrecks(this.ship.wrecks);
    this.screenCache.clear();
    this.fade.cancel();
    this.seatLook = { yaw: 0, pitch: 0 };
    this.showAboard(this.aboard);
    const mats = (this.mats = new ModelMaterials());
    this.astronaut = new Astronaut((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
    this.astronaut.setLook(this.kit.look());
    this.bodies = new BodyMarks((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
    // Both before the first frame, so the spotlight is in the scene when shaders first compile.
    this.fpArms = new FpArms(mats);
    s.addObject(this.fpArms.root, 'figure');
    s.camera.add(this.fpArms.root);
    this.lamp = new HelmetLamp((o, k) => s.addObject(o, k));
    // refreshKit ran before they existed: dress them for the kit now.
    this.fpArms.setLook(this.kit.look());
    s.patchObject(this.fpArms.root, 'figure');
    this.lamp.setRange(this.kit.stats().lampRange);
    // A hatch-screen stand-in and the leak marker go in now, like the helmet lamp, so warmShaders compiles for them.
    // Every base on the planet stands in the scene, the belts' and the builder's models with it, used or not.
    for (const k of this.sites) k.view = this.siteView(k);
    this.useSite(this.site!);
    // This visit's light grid has no lamps yet: the first base step pushes the lit ones.
    this.lampLight.reset();
    // One of each tool, pack and charge stands in the scene while the shaders warm (hold design, 2).
    this.groundView = new GroundItemsView((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
    // The marks of the work here, and the miners to be found, are in the scene from the start.
    this.workMarks = new WorkMarks((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
    this.workMarks.make(this.groundWork.jobs(), this.heightNow);
    this.specialView = new SpecialView((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
    this.specialView.update(0, 0, this.specialGround.props(), this.specialGround.walkers());
    s.setProtected((b) => this.sites.some((k) => k.base.protects(b)));
    // The ghost is in the scene (shown) while the shaders warm, so its see-through material compiles now.
    this.build = new BuildMode((o, k) => s.addObject(o, k), (o) => s.detachObject(o), mats);
    this.menu = new BuildMenu();
    // The aimed piece's outline, shown while the shaders warm like the ghost.
    this.aimGlow = new AimGlow((o, k) => s.addObject(o, k), (o) => s.detachObject(o));
    this.aimed = null;
    this.aimLast.rev = -1;
    // The see-through shaders, compiled now that the cabin and helmet lamps are in the scene (open was told to wait).
    // The outside lander is shown meanwhile, and the cabin's own shaders go with them (overlay.warm): linked on first
    // boarding they would stop the picture.
    if (this.landerModel) this.landerModel.visible = true;
    this.cockpit.show('in');
    this.helmet.reset();
    this.wiper.reset(true);
    this.glass.dustColour = WORLD_LOOKS[typeOf(p).id].rocks.colour;
    s.overlay = this.overlay;
    s.warmShaders();
    // Paint the saved hour now, not at the first unpaused frame: a night save opened in an unfocused window shows night.
    if (this.skyNow) {
      this.sun = this.sunNow();
      s.setSky(this.skyNow, this.weatherNow, this.skyClock);
    }
    for (const k of this.sites) this.siteWarmed(k.view!);
    this.groundView.warmed();
    this.groundView.sync(this.groundItems.items);
    this.build.hide();
    this.aimGlow.warmed();
    this.flightScene.warmed();
    this.showAboard(this.aboard);
    this.drawMule();
    this.drawArms();
    this.drawBodies();
    this.bindInput(s.canvas()!);
    this.bindPage();
    if (this.crew.left <= 0) {
      this.over = true;
      this.endInput();
      this.onRunOver();
    } else if (this.ship.leg.kind === 'descent') {
      this.aboard = true;
      this.flying.descend(this.ship.leg.x, this.ship.leg.z);
      this.followShip();
      this.showAboard(true);
    }
    if (to) this.saveNow();
  }

  /** Closes the visit; resolves once every save has landed. */
  async stop(): Promise<void> {
    // A moving piece goes back where it was before anything closes.
    this.putBackMove();
    this.breathing.stop();
    this.menuHeld = false;
    this.scene.setHeld(false);
    if (this.planet && !this.over) this.saveNow();
    this.input?.dispose();
    this.input = null;
    this.unbindPage?.();
    this.unbindPage = null;
    this.fade.cancel();
    this.setFade();
    this.cockpit?.dispose();
    this.cockpit = null;
    this.landerModel = null;
    this.flightScene?.dispose();
    this.flightScene = null;
    this.engineSound.set(0, true);
    this.choosing = false;
    this.astronaut?.dispose();
    this.bodies?.dispose();
    this.workMarks?.dispose();
    this.workMarks = null;
    this.specialView?.dispose();
    this.specialView = null;
    this.specialGround.close();
    this.onSpecial(null);
    this.build?.dispose();
    this.build = null;
    this.aimGlow?.dispose();
    this.aimGlow = null;
    this.aimed = null;
    for (const k of this.sites) this.dropView(k);
    this.sites = [];
    this.site = null;
    this.baseView = null;
    this.beltView = null;
    this.builderView = null;
    this.arms = null;
    this.moving.setArms([]);
    this.moving.clearMule();
    this.groundView?.dispose();
    this.groundView = null;
    if (this.builderOpen) {
      this.builderOpen = false;
      this.onBuilder(false);
    }
    this.closePiece();
    this.closePort();
    this.scene.setProtected(null);
    this.scene.close();
    this.mats?.dispose();
    this.mats = null;
    this.astronaut = null;
    this.bodies = null;
    this.muleModel = null;
    this.muleGround = null;
    // The camera outlives the visit, so the arms come off it.
    this.fpArms?.root.removeFromParent();
    this.fpArms?.dispose();
    this.fpArms = null;
    this.lamp = null;
    this.landerLights?.dispose();
    this.landerLights = null;
    this.planet = null;
    await this.saves.flush();
  }

  /**
   * Holds the world still while the pause menu is up (back and landing design, 1), as losing the page's focus does:
   * tools stop, a piece being moved goes back and the record is saved; no time passes and keys do nothing. Letting go
   * asks for the mouse again.
   */
  hold(on: boolean): void {
    if (on === this.menuHeld) return;
    this.menuHeld = on;
    this.scene.setHeld(on);
    if (on) {
      this.putBackMove();
      this.breathing.stop();
      this.scene.stopTools();
      this.firing = false;
      this.saveNow();
    } else this.input?.lock();
  }

  /** The debug panel's tool tier, or null to take it from the laser in hand (not saved). */
  setTier(n: number | null): void {
    this.tierOverride = n === null ? null : Math.max(1, Math.min(T.tools.tiers, Math.round(n)));
    this.tierNow = toolTier(this.kit, this.tierOverride);
    this.applyHand();
  }

  /** The kit of the crew member on foot (equipment design, 1). */
  get kit(): Equipment {
    return this.crew.current() ?? NO_KIT;
  }

  /** The tool tier: the debug override, else the laser in the right hand's, else 1. */
  get tier(): number {
    return this.tierNow;
  }

  /** The debug panel's charge size (saved in the record). */
  setChargeSize(n: number): void {
    this.scene.setChargeSize(n);
    this.chargeSize = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(n)));
    this.dirty = true;
  }

  /**
   * J, or Jump on the mule's tab (mule jets design, 1): the mule looks for a place to land toward you and jumps. Null
   * when it starts; else why not, which is also said.
   */
  muleJump(): string | null {
    const why = this.muleReady ? this.mule.jump(this.player) : JET_FAR;
    this.onMessage(why ?? JET_LOOK, why !== null);
    return why;
  }

  /** The mule here and those the ship could give for it; none to choose away from the ship, or with none bought. */
  private mulesHere(): MulesView {
    const { kind, cargo } = this.mule, kg = this.crew.muleLoadKg(cargo);
    return {
      kind,
      others: !this.muleAtLander() ? [] : MULE_KINDS.filter((k) => k !== kind && (k === 'machine' || this.mules[k] > 0))
        .map((k) => ({ kind: k, n: k === 'machine' ? null : this.mules[k], why: swapWhy(this.mules, this.mule, k, kg) })),
    };
  }

  /** The ship gives another mule for the one beside it, load and all (mules design); null when done, else why not. */
  changeMule(kind: MuleKind): string | null {
    const why = this.over || this.waiting || this.muleAboard ? 'Not now' : !this.muleAtLander() ? 'The mule must stand by the ship'
      : swapWhy(this.mules, this.mule, kind, this.crew.muleLoadKg(this.mule.cargo));
    if (why) {
      this.onMessage(why, true);
      return why;
    }
    this.putMule(kind);
    this.onMessage(`The ${MULES[kind].name} is out: it carries ${formatMass(MULES[kind].kg)}`);
    this.saveNow();
    return null;
  }

  /** A mule of `kind` stands where this base's did, which goes into the ship. */
  private putMule(kind: MuleKind): void {
    const k = this.site!, v = k.view;
    this.mule = k.mule = swapMule(this.mules, this.mule, kind);
    k.json = null;
    this.muleReady = this.muleWasStuck = this.muleWasParked = false;
    this.muleWasTipped = null;
    this.muleDrawn.x = NaN;
    this.muleDrawn.kg = -1;
    this.mule.lookAgain();
    if (!v) return;
    const old = v.muleModel;
    this.muleModel = v.muleModel = buildMule(kind);
    this.scene.addObject(v.muleModel.root, 'mule');
    this.drawMule();
    // Bodies in the old one's bed go over to the new one before it is freed.
    this.drawBodies();
    this.scene.removeObject(old.root);
  }

  /** The debug panel's mule jets, 0 (a basic mule) to 3 (saved with the mule). */
  setMuleJets(n: number): void {
    this.mule.jets.tier = Math.max(0, Math.min(MAX_MULE_JETS, Math.round(n)));
    this.dirty = true;
  }

  /** Browser checks: presses J. */
  debugMuleJump(): string | null {
    return this.muleJump();
  }

  /** What the equipment screen works on (equipment design, 5; hold design, 1). */
  equipSource(): EquipSource {
    return {
      view: () => this.equipContext(),
      move: (from, to) => this.equipMove(from, to),
      toggleKeep: (store, i) => this.toggleKeep(store, i),
      moveLoad: (from, to, n) => this.equipLoad(from, to, n),
      setDown: (from, n) => this.setDown(from, n),
      throwOut: (from) => this.throwOut(from),
      muleJump: () => this.muleJump(),
      changeMule: (kind) => this.changeMule(kind),
    };
  }

  /** The body within bodyReach, or null; aboard there is none. */
  private reachBody(): Body | null {
    if (this.aboard) return null;
    const i = this.crew.nearBody(this.chest, O.bodyReach, this.mule);
    return i >= 0 ? this.crew.bodies[i] : null;
  }

  private equipContext(): EquipContext {
    const p = this.planet, bag = this.kit.backpack();
    return {
      me: this.kit,
      body: this.reachBody()?.kit ?? null,
      aboard: this.aboard,
      gravity: p ? typeOf(p).gravity : 0,
      stores: equipStores({
        aboard: this.aboard, atPort: this.portOpen, lander: this.lander, bag, mule: this.muleOpen() ? this.mule.cargo : null,
        storage: this.storageOpen === null ? null : this.base.stores.get(this.storageOpen)?.put ?? null, heap: this.heapHere()?.cargo ?? null,
      }),
      charge: this.chargeOf,
      commodities: this.ores,
      suitLimitKg: this.suitLimit(),
      muleJets: this.muleOpen()
        ? { tier: this.mule.jets.tier, wait: this.mule.jets.wait, busy: this.mule.jets.looking || this.mule.jets.flight !== null }
        : null,
      mules: this.muleOpen() ? this.mulesHere() : null,
    };
  }

  /** A drop on the equipment screen: the move, then everything that follows the kit, and a save. */
  private equipMove(from: SpotRef, to: SpotRef): MoveResult {
    if (this.over || this.waiting) return { ok: false, why: 'Not now' };
    const only = to.kind === 'store' ? loadsOnly(to.store) : null;
    if (only) return { ok: false, why: only };
    const c = this.equipContext();
    const a = resolveSpot(from, c), b = resolveSpot(to, c);
    if (!a || !b) return { ok: false, why: 'Out of reach' };
    // A body in the mule's bed is part of the mule's load: a move to or from it keeps the mule to its limit.
    const cargo = this.mule.cargo, crew = this.crew;
    const load = this.reachBody()?.onMule
      ? { kg: () => crew.muleLoadKg(cargo), limitKg: cargo.limitKg, full: (kg: number) => `Mule full (${formatMass(kg)} of ${formatMass(cargo.limitKg)})` }
      : undefined;
    const r = moveItem(a, b, { me: this.kit, aboard: this.aboard, suitLimitKg: this.suitLimit(), load });
    if (!r.ok) return r;
    // Aboard, a breathing pack taken off or swapped gives its air back to the ship, and the one worn now fills from it.
    if (this.aboard) this.shipAir.resize(this.oxygen, this.kit.stats().airSeconds);
    this.kitChanged();
    if ((from.kind === 'slot' && from.owner === 'body') || (to.kind === 'slot' && to.owner === 'body')) this.drawBodies();
    cargo.extraKg = crew.muleKg();
    this.muleDrawn.kg = -1;
    this.fixSelected();
    this.saveNow();
    return r;
  }

  /** Marks or unmarks a backpack stack "keep" (kept back when unloading into the lander) and saves. */
  toggleKeep(store: StoreId, i: number): void {
    // Only the worn backpack's marks mean anything.
    const bag = store === 'backpack' ? this.kit.backpack() : null, s = bag?.stacks[i];
    if (!bag || !s || this.over) return;
    bag.setKeep(i, !s.keep);
    this.dirty = true;
    this.saveNow();
  }

  /** The mule's tab is open: within muleReach of you outside, within muleUnload of the lander aboard (hold design, 1). */
  private muleOpen(): boolean {
    return this.aboard ? this.muleAtLander() : this.muleNear();
  }

  /** The mule stands within muleUnload of the lander: boarding unloads it, and aboard its load is at hand. */
  private muleAtLander(): boolean {
    const at = this.lander.at, m = this.mule;
    return this.lander.here && Math.hypot(m.x - at.x, m.y - at.y, m.z - at.z) <= G.muleUnload;
  }

  /**
   * After blocks, ore or items moved between stores or to the ground: the load follows, the mule's bed redraws, one save.
   * A pack swap under way goes on unless a tool, pack or charge moved (`kitItems`).
   */
  private storesChanged(kitItems: boolean): void {
    if (kitItems) this.swapLeft = 0;
    // A heap with nothing left is gone.
    this.heaps = this.heaps.filter((h) => !h.cargo.empty());
    this.refreshKit();
    this.muleDrawn.kg = -1;
    this.fixSelected();
    this.saveNow();
  }

  /** A drop of blocks or ore on a store's tab (hold design, 1): n of the stack, or why not. */
  private equipLoad(from: SpotRef, to: StoreId, n: number): MoveResult {
    if (this.over || this.waiting) return { ok: false, why: 'Not now' };
    const r = moveLoadAt(from, to, n, this.equipContext());
    if (r.ok) this.storesChanged(false);
    return r;
  }

  /**
   * A drop on the Set down strip (hold design, 1 and 2): n of a block or ore stack become drops in a pile, or a tool,
   * pack or charge stack becomes an item drop, at the set-down point. The drops go into the world before anything
   * leaves the store, so a refusal loses nothing.
   */
  private setDown(from: SpotRef, n: number): MoveResult {
    if (this.over || this.waiting) return { ok: false, why: 'Not now' };
    if ((from.kind === 'slot' && from.owner === 'body') || (from.kind === 'store' && from.store === 'body')) {
      return { ok: false, why: 'Take it from the body first' };
    }
    const at = this.setDownPoint();
    // The point's ground must be loaded: a drop set on unknown ground would sit in rock that is not there yet.
    if (!this.scene.dig || Number.isNaN(this.solid(at.x, at.y, at.z)) || Number.isNaN(this.solid(at.x, at.y - 1, at.z))) {
      return { ok: false, why: 'Not yet: the ground is loading' };
    }
    const c = this.equipContext();
    let kitItems = false;
    if (loadAt(from, c) && from.kind === 'store') {
      const cargo = storeCargo(from.store, c)!, list = loadPickups(cargo, from.stack, n);
      if (!list.length) return { ok: false, why: 'Nothing to set down' };
      const spots = pileSpots(list.length, at, G.setDown.gap, this.freeGround);
      if (!spots) return { ok: false, why: NO_ROOM };
      if (!this.scene.putDrops(list, spots)) {
        return { ok: false, why: `Too many things lie on this planet (${T.blockDig.maxDrops}): pick some up first` };
      }
      cargo.takeAt(from.stack, list.length);
    } else {
      const spot = resolveSpot(from, c);
      if (!spot) return { ok: false, why: 'Out of reach' };
      const g = groundItemAt(spot, this.aboard);
      if (!g.ok) return g;
      const lie = itemSpot(this.groundItems.items, at, G.setDown.gap, this.freeGround);
      if (!lie) return { ok: false, why: NO_ROOM };
      this.groundItems.put(g.item, lie);
      takeOff(spot);
      kitItems = true;
    }
    this.storesChanged(kitItems);
    return { ok: true };
  }

  /**
   * Where set-down things start (hold design, 2), lift over the ground: aboard, over the lander's spawn point (the foot
   * of the door); outside, ahead of your feet along the view's heading, or at your feet when that spot is solid.
   */
  /** The heap at hand: aboard, one by the ship; on foot, one whose foot is within reach. */
  private heapHere(): Heap | null {
    if (!this.aboard) return heapNear(this.heaps, this.player, G.heap.reach);
    return this.lander.here && !this.flying.up ? heapAt(this.heaps, this.lander.at.x, this.lander.at.y, this.lander.at.z, this.ship.spec.footOut + G.heap.out + G.heap.ring + 1) : null;
  }

  /** The heap E opens: looked at, at hand. */
  private heapAimed(dir: Vec3): Heap | null {
    const h = heapNear(this.heaps, this.player, G.heap.reach);
    return h && heapLooked(h, this.eye, dir) ? h : null;
  }

  /** The ground at (x, z) under `top`, or NaN while it is not loaded. */
  private heapGround(x: number, z: number, top: number): number {
    return this.scene.ready(x, z) ? groundBelow(this.worldSolid, x, z, top, 60) : NaN;
  }

  /**
   * Where things thrown out land (throwing away design): from the ship's stores beside her, on the side away from the
   * port; from any other ahead of your feet. On the heap already there, or where a new one has room; or why nowhere.
   */
  private throwSpot(fromShip: boolean): { heap: Heap } | { at: Vec3 } | string {
    const L = this.lander.at, pl = this.player, new0 = heapRadius(0) + G.heap.ahead;
    const spots = fromShip ? chuteSpots({ x: L.x, z: L.z, yaw: this.lander.yaw }, this.ship.spec.footOut)
      : [0, 0.6, -0.6, 1.2, -1.2, 2, -2, Math.PI].map((a) => ({ x: pl.x - Math.sin(this.yaw + a) * new0, z: pl.z - Math.cos(this.yaw + a) * new0 }));
    const y = fromShip ? L.y : pl.y;
    for (const s of spots) {
      const heap = heapAt(this.heaps, s.x, y, s.z);
      if (heap) return { heap };
    }
    let loading = false;
    for (const s of spots) {
      const g = this.heapGround(s.x, s.z, y + (fromShip ? 6 : 1));
      if (Number.isNaN(g)) loading = true;
      else if (Math.abs(g - y) < (fromShip ? 5 : G.heap.level) && this.freeGround(s.x, s.z)) return { at: { x: s.x, y: g, z: s.z } };
    }
    return loading ? 'Not yet: the ground is loading' : 'No room for a heap here';
  }

  /**
   * A right click on a thing in any inventory (throwing away design): all of it goes out. Blocks and ore go onto the heap;
   * a tool, a pack or charges lie on the ground as when set down.
   */
  private throwOut(from: SpotRef): MoveResult {
    if (this.over || this.waiting) return { ok: false, why: 'Not now' };
    if (from.kind === 'store' && from.store === 'heap') return { ok: false, why: 'It is on the heap already' };
    const fromShip = this.aboard || (from.kind === 'store' && (from.store === 'hold' || from.store === 'locker'));
    if (this.flying.up || (fromShip && !this.lander.here)) return { ok: false, why: 'Not in flight: land first' };
    const c = this.equipContext(), load = loadAt(from, c);
    if (!load || from.kind !== 'store') {
      // Every one of a pile of the same tool, as far as there is room; charges go whole.
      const held = from.kind === 'store' ? storeCargo(from.store, c)?.stacks[from.stack] : null;
      let n = held?.item.kind === 'item' && held.item.id !== 'charge' ? held.count : 1;
      const r = this.setDown(from, 1);
      while (r.ok && --n > 0 && this.setDown(from, 1).ok);
      return r;
    }
    if (from.store === 'body') return { ok: false, why: BODY_LOAD };
    const cargo = storeCargo(from.store, c)!, spot = this.throwSpot(fromShip);
    if (typeof spot === 'string') return { ok: false, why: spot };
    let heap: Heap;
    if ('heap' in spot) heap = spot.heap;
    else this.heaps.push((heap = { ...spot.at, cargo: new Cargo(Infinity) }));
    const n = cargo.moveSome(from.stack, load.count, heap.cargo);
    this.heapRocks.thrown(heap, fromShip ? this.chute() : { x: this.player.x, y: this.player.y + CHEST, z: this.player.z }, n);
    this.storesChanged(false);
    return { ok: true };
  }

  /** The mouth of the ship's chute. */
  private chute(): Vec3 {
    const L = this.lander.at, r = this.ship.spec.shape.pipe[0] + 0.6, c = Math.cos(this.lander.yaw), s = Math.sin(this.lander.yaw);
    return { x: L.x - r * c, y: L.y + this.ship.spec.shape.pipe[1] - 0.3, z: L.z + r * s };
  }

  /** The heaps lie on the ground however it is dug, keep you out of them, and are drawn when they changed. */
  private stepHeaps(dt: number): void {
    if ((this.sinceHeaps += dt) > 0.5) {
      this.sinceHeaps = 0;
      for (const h of this.heaps) {
        const g = this.heapGround(h.x, h.z, h.y + 1);
        if (Number.isFinite(g)) h.y = g;
      }
    }
    if (!this.aboard) {
      const pl = this.player;
      for (const h of this.heaps) {
        const to = outOfHeap(h, pl.x, pl.y, pl.z);
        // Out of it, unless something stands there.
        if (!to || this.stillSolid(to.x, pl.y + 0.6, to.z) > 0 || this.stillSolid(to.x, pl.y + 1.5, to.z) > 0) continue;
        const d = Math.hypot(to.x - pl.x, to.z - pl.z), k = Math.min(1, (6 * dt) / Math.max(1e-6, d));
        pl.x += (to.x - pl.x) * k;
        pl.z += (to.z - pl.z) * k;
      }
    }
    if (this.heapRocks.step(dt, this.heaps)) this.scene.setHeapRocks(this.heapRocks.list);
  }

  /** Ground a set-down thing may lie on: not under a machine, a hatch or the builder, nor by the lander's feet. */
  private readonly freeGround = (x: number, z: number): boolean => {
    const S = G.setDown, l = this.lander.at;
    return !this.shape.covers(x, z, S.clear) && Math.hypot(x - l.x, z - l.z) > S.landerClear && !this.lander.portCovers(x, z, S.clear);
  };

  private setDownPoint(): Vec3 {
    const S = G.setDown;
    if (this.aboard) {
      const g = this.groundAt(this.lander.spawnPoint());
      return { x: g.x, y: g.y + S.lift, z: g.z };
    }
    const pl = this.player, y = pl.y + S.lift;
    // Forward is (-sin yaw, -cos yaw).
    const x = pl.x - Math.sin(this.yaw) * S.ahead, z = pl.z - Math.cos(this.yaw) * S.ahead;
    return this.stillSolid(x, y, z) > 0 ? { x: pl.x, y, z: pl.z } : { x, y, z };
  }

  /** Browser checks: sets the seconds of air left in the tank. */
  debugOxygen(seconds: number): void {
    this.oxygen.left = Math.max(0, Math.min(this.oxygen.capacity, seconds));
    if (this.oxygen.left > 0) this.oxygen.suffocating = 0;
  }

  /** Browser checks: holds the tool down (or lets go) without pointer lock. */
  debugTool(on: boolean): void {
    this.debugHeld = on;
    this.fire(on);
  }

  /** Browser checks: turns the view (radians). */
  debugView(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = Math.max(-O.pitchMax, Math.min(O.pitchMax, pitch));
  }

  /** Browser checks: turns the seated head (radians from straight ahead), held to the cockpit's limits. */
  debugLook(yaw: number, pitch: number): void {
    this.seatLook = clampLook(yaw, pitch);
  }

  /** Browser checks: looks at a cockpit screen (as a click on it would), or back at the seat view with null. */
  debugFocus(id: ScreenId | null): void {
    if (!this.aboard) return;
    if (this.focus === 'stores' && id !== 'stores') this.onStores(false);
    if (id) {
      this.focus = id;
      this.focusOn = true;
      // As a click on it: the stores screen opens its panel.
      if (id === 'stores') this.onStores(true);
    } else this.focusOn = false;
  }

  /**
   * Browser checks (capsule ordering, 11): the order lines (copies), whether each storage unit (by module id) can send
   * down a run to the port, and the hold's free kg.
   */
  debugOrders(): { lines: OrderLine[]; canSend: Record<number, boolean>; holdFreeKg: number } {
    const canSend: Record<number, boolean> = {};
    for (const u of this.storageUnits()) canSend[u.id] = u.canSend;
    return { lines: structuredClone(this.base.orders.lines), canSend, holdFreeKg: this.lander.hold.free() };
  }

  /**
   * Browser checks: orders up to d of an item (as a stack saves it: { kind: 'block', material } or { kind: 'ore', slot })
   * from a storage unit by module id, as clicks on the stores panel would; the panel's note (why fewer or none went in),
   * or null when all d were ordered.
   */
  debugOrder(unit: number, item: unknown, d: number): string | null {
    const it = orderItemOf(item);
    return it ? this.storesSrc.add(unit, it, d).note : 'bad item';
  }

  /** Browser checks: the Base stores panel's state as it would show now (null with no visit). */
  debugStores(): StoresPanelState | null {
    return this.storesSrc.view(null, null);
  }

  /** Browser checks: every cockpit screen's lines, as drawn now. */
  debugCockpit(): Record<ScreenId, ScreenLine[]> {
    const st = this.screenState();
    return Object.fromEntries(SCREEN_IDS.map((id) => [id, SCREENS[id](st)])) as Record<ScreenId, ScreenLine[]>;
  }

  /** Browser checks: sets the ship's oxygen reserve to a share of full. */
  debugShipAir(share: number): void {
    const s = Math.max(0, Math.min(1, Number.isFinite(share) ? share : 0));
    this.shipAir.seconds = s * C.o2Refills * O.o2Seconds;
    this.dirty = true;
  }

  /** Browser checks: presses a key's action (board, camera, pickup, mule, swap and so on). */
  debugPress(a: Action): void {
    this.press(a);
  }

  /** Browser checks: places the chosen material at the aimed face. */
  debugPlace(): void {
    this.place();
  }

  /** Browser checks: the mule's state. */
  debugMule(): { x: number; y: number; z: number; heading: number; mode: string; parked: number | null; stuck: boolean; ready: boolean; plans: number; waiting: boolean; climbing: boolean; jets: number; jetWait: number; jumping: boolean; looking: boolean; speed: number; left: number; right: number; dist: number; kg: number; stacks: { item: ItemKind; count: number; kg: number }[] } {
    const m = this.mule, pl = this.player;
    return {
      x: m.x, y: m.y, z: m.z, heading: m.heading, mode: m.mode, parked: m.parkedOn, stuck: m.stuck, ready: this.muleReady,
      plans: m.plans, waiting: m.waiting, climbing: m.climbing,
      jets: m.jets.tier, jetWait: m.jets.wait, jumping: m.jets.flight !== null, looking: m.jets.looking,
      speed: m.tracks.speed, left: m.tracks.left, right: m.tracks.right,
      dist: Math.hypot(m.x - pl.x, m.y - pl.y, m.z - pl.z), kg: m.cargo.kg(),
      stacks: m.cargo.stacks.map((s) => ({ item: s.item, count: s.count, kg: s.kg })),
    };
  }

  /** Browser checks: adds up to n blocks of a material to the mule; returns how many went in. */
  debugGive(materialId: number, n: number): number {
    const item: ItemKind = { kind: 'block', material: materialId };
    let k = 0;
    while (k < n && this.mule.cargo.add(item, itemKg(item))) k++;
    if (k) this.dirty = true;
    return k;
  }

  /** Browser checks: the base's machines, hatches, rooms, leaks, builder, kit, stores, network and the air here. */
  debugBase(): {
    modules: { id: number; kind: string; x: number; y: number; z: number; yaw: number }[];
    hatches: (Hatch & { status: string })[]; rooms: { key: string; volume: number; fill: number }[];
    leaks: { hatch: number; cell: Cell }[]; builder: ReturnType<BuilderUnit['toJSON']> | null; kit: Record<string, number>;
    water: number; oxygen: number; hopper: number; network: Network;
    air: { room: string | null; breathable: boolean; refill: boolean }; sun: number;
  } {
    const b = this.base;
    // Off the frame path, so the rooms are brought up to date first and each hatch's leak may be searched.
    if (this.roomsDirty) this.recheckRooms();
    return {
      modules: b.modules.map((m) => ({ id: m.id, kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw })),
      hatches: b.hatches.map((h) => ({ ...h, status: this.hatchStatus(h).kind })),
      rooms: b.rooms.map((r) => ({ key: r.key, volume: r.volume, fill: r.fill })),
      leaks: b.leaks.map((l) => ({ hatch: l.hatch, cell: { ...l.cell } })),
      builder: b.builder?.toJSON() ?? null, kit: { ...b.kit },
      water: b.water, oxygen: b.oxygen, hopper: b.hopper, network: b.network,
      air: { room: this.air.room?.key ?? null, breathable: this.air.breathable, refill: this.air.refill }, sun: this.sun,
    };
  }

  /** Browser checks: the builder screen's state (whether or not it is open), or null before the builder arrives. */
  debugBuilder(): BuilderScreenState | null {
    const u = this.base.builder;
    return u ? this.builderState(u, false) : null;
  }

  /**
   * Browser checks: each machine arm's phase, target, claw and hand-out destination (a storage arm's: 'tray', 'spot' or
   * null), what the machines hold from their arms, and each storage unit's store: kg put in, kg counting what rides in
   * and is lent out, and whether its light is amber.
   */
  debugArms(): {
    arms: { key: number; kind: string; phase: string; target: number | null; claw: Vec3; foot: Vec3; handing: 'tray' | 'spot' | 'belt' | null }[];
    builderInput: number; iceIn: number; stores: { id: number; kg: number; inKg: number; full: boolean }[];
  } {
    const list = this.arms?.list ?? [];
    return {
      arms: list.map((a) => ({
        key: a.key, kind: a.kind, phase: a.phase, target: a.target?.id ?? null, claw: { ...a.claw }, foot: { ...a.site.foot }, handing: a.handing,
      })),
      builderInput: this.base.builder?.input.count() ?? 0,
      iceIn: this.base.iceIn.count(),
      stores: [...this.base.stores].map(([id, s]) => ({
        id, kg: s.put.kg(), inKg: s.inKg(), full: storeFull(s),
      })),
    };
  }

  /**
   * Browser checks (mines design, 1): daylight and lamp light, 0 to 1, at a point (the camera by default), and every lit
   * material in the scene that does not read the light grid (should be empty).
   */
  debugLight(x?: number, y?: number, z?: number): { day: number; lamp: number; unlit: string[] } {
    const c = this.scene.camera.position;
    const { day, lamp } = this.scene.lightAt(x ?? c.x, y ?? c.y, z ?? c.z);
    return { day, lamp, unlit: this.scene.unlitMaterials() };
  }

  /**
   * Browser checks (conveyor belts, 13): each belt metre (by index, as the arms' graph has them: its id, cell, direction,
   * next metre, start or end, and its rider's drop id and progress), each end's owner (the arm's key: 0 the builder's,
   * −3 the port's, a storage unit's id; −1 nobody) and run end, and the riders as a save keeps them.
   */
  debugBelts(): {
    belts: { i: number; id: number; x: number; y: number; z: number; dir: Dir; next: number; start: boolean; end: boolean; rider: number | null; progress: number | null }[];
    ends: { i: number; owner: number }[]; runs: { start: number; end: number }[];
    riders: { id: number; item: unknown; progress: number }[];
  } {
    const a = this.arms, net = a?.net, riders = net ? [...net.riders()] : [];
    const byBelt = new Map(riders.map((r) => [r.id, r.progress]));
    const belts = net
      ? Array.from({ length: net.length }, (_, i) => {
        const id = net.idAt(i), b = this.base.belts.find((t) => t.id === id);
        return {
          i, id, x: b?.x ?? NaN, y: b?.y ?? NaN, z: b?.z ?? NaN, dir: b?.dir ?? 0, next: net.next(i), start: net.isStart(i), end: net.isEnd(i),
          rider: net.riderAt(i)?.id ?? null, progress: byBelt.get(id) ?? null,
        };
      })
      : [];
    return {
      belts,
      ends: belts.filter((b) => b.end).map((b) => ({ i: b.i, owner: a!.endOwner(b.i) })),
      runs: belts.filter((b) => b.start).map((b) => ({ start: b.i, end: a!.runEnd(b.i) })),
      riders,
    };
  }

  /**
   * Browser checks: lays a belt metre in a cell pointing `dir` (0 +z, 1 +x, 2 −z, 3 −x) as a click in build mode would,
   * from the kit unless building is free; returns why not, or null once it is laid.
   */
  debugLayBelt(x: number, y: number, z: number, dir: Dir, fork = false): string | null {
    const cells = this.roomWorld();
    if (!cells) return 'Not yet: the ground is loading';
    if (this.base.moving) return MOVING_NOW;
    const cell = { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) };
    const p = planBelt(this.base, cell, (((dir % 4) + 4) % 4) as Dir, {
      world: cells.cell, lander: this.lander.at, bodies: this.standing(), short: this.shortFor, floorAt: this.beltFloor,
    }, fork);
    if (p.why) return p.why;
    this.base.build(p, !this.freeBuild);
    this.saveNow();
    return null;
  }

  /**
   * Browser checks (mines stage 2): the last power step's networks, each lamp (lit, and joined to a pole's area), the
   * wires and the poles.
   */
  debugPower(): { networks: PowerNet[]; lamps: { id: number; lit: boolean; joined: boolean }[]; wires: Wire[]; poles: Pole[] } {
    const b = this.base, unjoined = new Set(b.power.unjoined);
    return {
      networks: b.power.networks.map((n) => ({ ...n })),
      lamps: b.lamps.map((l) => ({ id: l.id, lit: b.lampOn(l.id), joined: !unjoined.has(l.id) })),
      wires: b.wires.map((w) => ({ ...w })),
      poles: b.poles.map((p) => ({ ...p })),
    };
  }

  /**
   * Browser checks: puts a power pole in the cell holding (x, y, z) as a click in build mode would (on a floor, or as a
   * bracket on a wall or ceiling, wired to each network in reach), from the kit unless building is free; returns why
   * not, or null once it stands.
   */
  debugBuildPole(x: number, y: number, z: number): string | null {
    if (![x, y, z].every(Number.isFinite)) return 'Not a cell';
    if (!this.scene.ready(x, z)) return 'Not yet: the ground is loading';
    return this.debugFinish(planPole(this.base, { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) }, this.powerEnv()));
  }

  /** Browser checks: stands an upright belt metre in the cell holding (x, y, z), tipping out toward `dir` (0 +z, 1 +x, 2 −z, 3 −x); why not, or null. */
  debugBuildUpBelt(x: number, y: number, z: number, dir: Dir): string | null {
    if (![x, y, z, dir].every(Number.isFinite)) return 'Not a cell';
    const cells = this.roomWorld();
    if (!cells) return 'Not yet: the ground is loading';
    const cell = { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) };
    const hatch = { world: cells.cell, lander: this.lander.at, bodies: this.standing(), short: this.shortFor };
    return this.debugFinish(planUpBelt(this.base, cell, (((Math.floor(dir) % 4) + 4) % 4) as Dir, { ...hatch, floorAt: this.beltFloor }));
  }

  /**
   * Browser checks: lays a lift from the floor cell holding (x, y, z) up its shaft, as a click in build mode with = would,
   * from the kit unless building is free; why not, or null once it stands. Size 2 lays a big lift, its 2 × 2 running up x
   * and z from that cell.
   */
  debugBuildLift(x: number, y: number, z: number, size: 1 | 2 = 1): string | null {
    if (![x, y, z].every(Number.isFinite)) return 'Not a cell';
    if (!this.planet || !this.scene.ready(x, z)) return 'Not yet: the ground is loading';
    return this.debugFinish(planLift(this.base, { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) }, this.liftEnv(), size === 2 ? 2 : 1));
  }

  /** Browser checks (mines stage 4): each lift's cage height, the stop it is going to, its stops (bottom to top) and power. */
  debugLift(): { lifts: { id: number; size: number; cage: number; target: number | null; stops: number[]; powered: boolean; riding: boolean; mule: boolean }[] } {
    return {
      lifts: this.base.lifts.map((l) => {
        const c = this.cageOf(l);
        return {
          id: l.id, size: l.size, cage: c.y, target: c.target, stops: this.stopsOf(l), powered: this.base.liftPowered(l.id),
          riding: this.onCage(l), mule: this.mule.parkedOn === l.id,
        };
      }),
    };
  }

  /**
   * Browser checks (edit and big lift, 4): puts the mule at (x, y, z), its feet's ground, facing `heading` (rad; left
   * out, as it faces), out of any cage it is parked in, in `mode` ('stay' when left out), and has it settle there. A
   * following mule near a big lift's cage boards it when the cage starts off with you; one on its floor always does.
   */
  debugPutMule(x: number, y: number, z: number, heading?: number, mode: 'follow' | 'stay' = 'stay'): void {
    if (![x, y, z].every(Number.isFinite)) return;
    const m = this.mule;
    m.unpark(x, y, z, heading !== undefined && Number.isFinite(heading) ? heading : m.heading);
    if (m.mode !== mode) m.toggle();
    m.groundChanged();
  }

  /** Browser checks: sends a lift's cage to its stop number `stopIndex` (0 the bottom), as its panel would; why not, or null. */
  debugCallLift(id: number, stopIndex: number): string | null {
    const l = this.base.getLift(id);
    if (!l) return 'No such lift';
    const stops = this.stopsOf(l);
    if (!Number.isInteger(stopIndex) || stopIndex < 0 || stopIndex >= stops.length) return `No such stop: 0 to ${stops.length - 1}`;
    const why = this.base.liftNoPower(l.id);
    if (why) return why;
    this.cageOf(l).target = stops[stopIndex];
    return null;
  }

  /** Browser checks: puts a wall lamp ('lamp') or a pole lamp ('polelamp') in the cell holding (x, y, z); why not, or null. */
  debugBuildLamp(kind: LampKind, x: number, y: number, z: number): string | null {
    if (kind !== 'lamp' && kind !== 'polelamp') return "No such lamp: use 'lamp' or 'polelamp'";
    if (![x, y, z].every(Number.isFinite)) return 'Not a cell';
    if (!this.scene.ready(x, z)) return 'Not yet: the ground is loading';
    return this.debugFinish(planLamp(this.base, kind, { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) }, this.powerEnv()));
  }

  /** Browser checks (reactors): stands a machine of `kind` on the ground at (x, z), as a click in build mode would; why not, or null once built. */
  debugBuildMachine(kind: ModuleKind, x: number, z: number, yaw = 0): string | null {
    if (![x, z, yaw].every(Number.isFinite)) return 'Not a spot';
    if (!this.scene.ready(x, z)) return 'Not yet: the ground is loading';
    const g = groundBelow(this.worldSolid, x, z, this.lander.at.y + 20, 60);
    if (!Number.isFinite(g)) return 'No ground there';
    return this.debugFinish(plan(this.base, kind, { x, y: g, z }, yaw, {
      world: this.worldSolid, lander: this.lander.at, bodies: this.standing(), short: this.shortFor, open: this.powerOpen,
    }));
  }

  /**
   * Browser checks: stands a battery on the ground at (x, z), turned `yaw` (radians, default 0), as a click in build mode
   * would, wired from its mast to each network in reach; why not, or null once it is built.
   */
  debugBuildBattery(x: number, z: number, yaw = 0): string | null {
    if (![x, z, yaw].every(Number.isFinite)) return 'Not a spot';
    if (!this.scene.ready(x, z)) return 'Not yet: the ground is loading';
    const g = groundBelow(this.worldSolid, x, z, this.lander.at.y + 20, 60);
    if (!Number.isFinite(g)) return 'No ground there';
    return this.debugFinish(plan(this.base, 'battery', { x, y: g, z }, yaw, {
      world: this.worldSolid, lander: this.lander.at, bodies: this.standing(), short: this.shortFor, open: this.powerOpen,
    }));
  }

  /**
   * Browser checks (solar rows): stands a solar array on the ground at (x, z), turned `yaw` (radians, default 0), as a
   * click in build mode would: snapped into a row's slot within 3 m of its end; why not, or null once it is built.
   */
  debugBuildSolar(x: number, z: number, yaw = 0): string | null {
    if (![x, z, yaw].every(Number.isFinite)) return 'Not a spot';
    if (!this.scene.ready(x, z)) return 'Not yet: the ground is loading';
    const g = groundBelow(this.worldSolid, x, z, this.lander.at.y + 20, 60);
    if (!Number.isFinite(g)) return 'No ground there';
    return this.debugFinish(planSolar(this.base, { x, y: g, z }, yaw, {
      world: this.worldSolid, lander: this.lander.at, bodies: this.standing(), short: this.shortFor, open: this.powerOpen,
    }));
  }

  /** Browser checks (storage yards): stands a yard with its mast (a crane, its tray) on the column at (x, z), the pad's level y; why not, or null. */
  debugBuildYard(x: number, y: number, z: number, yaw = 0, kind: 'yardarm' | 'railcrane' = 'yardarm'): string | null {
    if (![x, y, z, yaw].every(Number.isFinite)) return 'Not a spot';
    return this.debugFinish(planYard(this.base, { x, y, z }, yaw, {
      world: this.worldSolid, lander: this.lander.at, bodies: this.standing(), short: this.shortFor, open: this.powerOpen, cell: this.padCell,
    }, kind));
  }

  /** Browser checks: lays a rail section to the crane whose far end is near (x, y, z). */
  debugBuildRail(x: number, y: number, z: number): string | null {
    return this.debugFinish(planRail(this.base, { x, y, z }, 0, { world: this.worldSolid, lander: this.lander.at, bodies: this.standing(), short: this.shortFor, cell: this.padCell }));
  }

  /** Browser checks (solar rows): each row's head and its panels along +x. */
  debugRows(): { head: number; panels: number[] }[] {
    return [...this.base.rows().rows].map(([head, panels]) => ({ head, panels: [...panels] }));
  }

  /** Browser checks: why a block may not go in the cell holding (x, y, z) for the base's sake (the block-place hook's check), or null. */
  debugBlockRefusal(x: number, y: number, z: number): string | null {
    if (![x, y, z].every(Number.isFinite)) return 'Not a cell';
    return blockRefusal(this.base, { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) });
  }

  /** Browser checks (equipment screens): each piece's world screen lines now, and how many times it was painted. */
  debugScreens(): { id: number; kind: ScreenKind; lines: string[]; paints: number }[] {
    const out: { id: number; kind: ScreenKind; lines: string[]; paints: number }[] = [], w = this.statusNow();
    for (const id of [...this.base.modules.map((m) => m.id), ...this.base.lifts.map((l) => l.id)]) {
      const st = pieceStatus(this.base, id, w);
      if (st) out.push({ id, kind: st.kind, lines: st.world.map((l) => l.text), paints: this.baseView?.screenPaints(id) ?? 0 });
    }
    return out;
  }

  /** Browser checks: sets the sun's height factor (0 night, 1 overhead) until the next visit, to force a shortage. */
  debugSun(share: number): number {
    this.sun = this.sunOverride = Number.isFinite(share) ? Math.max(0, Math.min(1, share)) : 0;
    return this.sun;
  }

  /** Browser checks: holds this weather, whatever the chain says (null: the chain's again); the weather held. */
  debugWeather(id: WeatherId | null): string | null {
    if (!this.weather) return null;
    this.weather.force = id !== null && id in WEATHER_NAMES ? id : null;
    this.lastSkyChipAt = this.lastForecastAt = -Infinity;
    return this.weather.force;
  }

  /** Browser checks: holds a kind of space weather on; null lets the chain have it again. */
  debugSpace(kind: SpaceKind | null): void {
    this.space.force = kind;
    this.lastSkyChipAt = this.lastForecastAt = -Infinity;
  }

  /** Browser checks: every panel's dust, 0 to 1. */
  debugDust(share: number): void {
    for (const m of this.base.modules) if (m.kind === 'solar') this.base.wipeRow(m.id);
    if (Number.isFinite(share)) this.base.settleDust(share);
  }

  /** Browser checks: jumps the sky clock to this local hour (0-24) today; returns the clock. */
  debugSkyHour(hour: number): number {
    this.lastForecastAt = -Infinity;
    const sys = this.skySys;
    if (!sys || !Number.isFinite(hour)) return this.skyClock;
    const day = Math.floor(this.skyClock / sys.dayLength) * sys.dayLength;
    this.skyClock = day + ((((hour - sys.landHour) % 24) + 24) % 24) / 24 * sys.dayLength;
    if (sys.place) sys.place.offset = this.skyClock - this.time;
    if (this.skyNow) this.scene.setSky(skyAt(sys, this.skyClock, this.skyNow), this.weatherNow, this.skyClock);
    this.lastSkyChipAt = -Infinity;
    return this.skyClock;
  }

  /** Builds a debug helper's placement unless refused, as a click in build mode would. */
  private debugFinish(p: Placement | RailPlacement | PolePlacement | LampPlacement | BeltPlacement | LiftPlacement): string | null {
    if (p.why) return p.why;
    if (this.base.moving) return MOVING_NOW;
    this.base.build(p, !this.freeBuild);
    this.baseView?.sync(this.base, true);
    this.recheckRooms();
    this.saveNow();
    return null;
  }

  /** Browser checks: sets the builder screen's Tray / Belt switch for a recipe (as a click on its card would). */
  debugBuilderOut(r: RecipeId, out: JobOut): void {
    this.builderOuts[r] = out;
  }

  /** Browser checks: sets the base's water and oxygen, kg, held to the stores' sizes. */
  debugFillBase(waterKg: number, oxygenKg: number): void {
    const held = (v: number, max: number) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0);
    this.base.water = held(waterKg, T.base.waterMaxKg);
    this.base.oxygen = held(oxygenKg, T.base.oxygenMaxKg);
    this.dirty = true;
  }

  /** Browser checks: the ghost's placement in build mode, or null. */
  debugPlacement(): BuildPlacement | null {
    return this.build?.open ? this.build.placement : null;
  }

  /** Browser checks: sets the loaded pack's charge (0 to 1). */
  debugBattery(charge: number): void {
    const id = this.loadedPack();
    const p = this.gear.packs.find((q) => q.id === id);
    if (!p) return;
    p.charge = Math.max(0, Math.min(1, charge));
    this.batteryWarned = p.charge <= G.batteryWarn;
    this.dirty = true;
  }

  // ---------- input ----------

  private bindInput(el: HTMLElement): void {
    const input = (this.input = new Input(el));
    input.onLook = (dx, dy) => {
      if (this.outsideView()) {
        const c = this.chase;
        c.yaw -= dx * O.look;
        c.pitch = Math.max(-1.45, Math.min(0.6, c.pitch - dy * O.look));
        return;
      }
      if (this.aboard) {
        // Seated: the head turns within its limits; a focused screen holds the view still.
        if (!this.focusOn && !this.fade.busy()) this.seatLook = clampLook(this.seatLook.yaw - dx * O.look, this.seatLook.pitch - dy * O.look);
        return;
      }
      this.yaw -= dx * O.look;
      this.pitch = Math.max(-O.pitchMax, Math.min(O.pitchMax, this.pitch - dy * O.look));
      this.dirty = true;
    };
    input.onPress = (a) => this.press(a);
    input.onFire = (down) => this.fire(down);
    input.onPlace = () => this.place();
    input.onWheel = (step) => {
      if (!this.build?.open) this.cycleMaterial(step);
      else if (this.build.moving || wheelAction(this.menu, step) === 'turn') this.build.turn(step);
    };
    input.onPause = (paused) => {
      if (paused) {
        this.putBackMove();
        this.breathing.stop();
        this.scene.stopTools();
        this.firing = false;
        this.saveNow();
      }
    };
  }

  /** Saves at once when the page is hidden or left. */
  private bindPage(): void {
    const flush = () => {
      this.saveNow();
      void this.saves.flush();
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    // Esc with the mouse captured only frees it: that also returns from a focused screen (the equipment and stores
    // screens keep their focus while their panels, which free the mouse, are open). Freed otherwise in play, the pause
    // menu may show (back and landing design, 1).
    const lock = () => {
      if (document.pointerLockElement) return;
      const wasFocused = this.focusOn;
      if (this.cargoOpen) return;
      if (this.focusOn && this.focus !== 'equip' && this.focus !== 'stores') this.focusOn = false;
      if (!wasFocused && !this.over && !this.waiting && !this.choosing && !this.fade.busy() && this.planet) this.onMouseFreed();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('pointerlockchange', lock);
    this.unbindPage = () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('pointerlockchange', lock);
    };
  }

  /** Tools may act: the mouse is captured (or a check holds the tool), the crew member is alive and outside. */
  private active(): boolean {
    return (this.debugHeld || !!this.input?.looking()) && !this.over && !this.aboard && !this.cargoOpen && !this.waiting && !this.input?.paused && !this.menuHeld && !this.fade.busy();
  }

  /** Out on foot and able to act (keys work without the mouse captured). */
  private outside(): boolean {
    return !this.over && !this.aboard && !this.waiting && !this.fade.busy();
  }

  private press(a: Action): void {
    if (this.sim && !this.sim.keys.has(a)) return;
    // A hatch crossing holds you still: no key acts until it is done.
    if (this.over || this.crossing || this.menuHeld || this.choosing) return;
    if (this.cargoOpen && !this.cargoKey(a)) return;
    if (this.aboard && a === 'camera') {
      if (this.flying.up) this.flying.outside = !this.flying.outside;
      else this.peek = !this.peek;
      this.showAboard(true);
      return;
    }
    // The autopilot is asked for on the ground and in the air alike.
    if (this.aboard && (a === 'autoFast' || a === 'autoSave')) return this.askAuto(a === 'autoFast' ? 'fast' : 'save');
    if (a === 'lights') return this.switchLights();
    // At the controls the keys fly the ship and do nothing else.
    if (this.flying.up && a !== 'debug') return;
    if (this.build?.open && this.buildKey(a)) return;
    const n = BELT_KEYS.indexOf(a);
    if (n >= 0) {
      this.kit.beltKey(n);
      this.kitChanged();
      return;
    }
    switch (a) {
      case 'camera':
        this.shoulder = !this.shoulder;
        this.dirty = true;
        break;
      case 'board':
        this.board();
        break;
      case 'debug':
        this.onDebug();
        break;
      case 'hands':
        this.kit.swapHands();
        this.kitChanged();
        break;
      case 'equipment':
        // One screen at a time: the builder's and the stores panel close first.
        if (this.builderOpen) {
          this.builderOpen = false;
          this.onBuilder(false);
        }
        this.closePiece();
        this.onStores(false);
        this.onPanel();
        break;
      case 'unfocus':
        this.focusOn = false;
        break;
      case 'pickup':
        if (this.aboard) this.flying.callFuel();
        else this.pickup();
        break;
      case 'muleJump':
        this.muleJump();
        break;
      case 'mule': {
        const m = this.mule.toggle();
        this.onMessage(m === 'follow' ? 'Mule: following' : 'Mule: staying');
        this.dirty = true;
        break;
      }
      case 'wipe':
        if (this.canWipe()) this.wiper.start(this.helmet);
        break;
      case 'swap':
        this.startSwap();
        break;
      case 'build':
        this.openBuild();
        break;
      default:
        break;
    }
  }

  /** The kit changed: a swap under way stops, everything that follows the kit refreshes, and it is saved. */
  private kitChanged(): void {
    this.swapLeft = 0;
    this.refreshKit();
    this.dirty = true;
  }

  /** The worn backpack's contents, or an empty one that takes nothing. */
  private bag(): Cargo {
    return this.kit.backpack() ?? NO_BAG;
  }

  /** The pack loaded in the right hand's laser, or null. */
  private loadedPack(): number | null {
    const r = this.kit.slots.right;
    return r && handTool(r) === 'laser' ? r.pack ?? null : null;
  }

  private laserCharge(): number {
    return this.gear.chargeOf(this.loadedPack());
  }

  /** After any change of kit: the walker's numbers, the tank's size, the load and the tool in hand follow it. */
  private refreshKit(): void {
    moveKit(this.kit, this.walkKit);
    this.kit.badge = badgeOf(this.memory);
    this.oxygen.setCapacity(this.kit.stats().airSeconds);
    this.loadKg = -1;
    this.packsStale = true;
    this.scene.handSpeed = tradeOf(this.crew.you?.id, 'digger', 1);
    this.tierNow = toolTier(this.kit, this.tierOverride);
    this.applyHand();
    this.astronaut?.setLook(this.kit.look());
    if (this.fpArms) {
      // The arms are rebuilt under their added root: their new parts read the light grid too.
      this.fpArms.setLook(this.kit.look());
      this.scene.patchObject(this.fpArms.root, 'figure');
    }
    this.lamp?.setRange(this.kit.stats().lampRange);
  }

  /** Gives the scene the right hand's tool and its tier; none while build mode is open (the tools are away). */
  private applyHand(): void {
    this.firing = false;
    this.scene.setFiring(false);
    this.scene.setTool(this.build?.open ? 'fly' : handTool(this.kit.slots.right));
    this.scene.setTier(this.tier);
  }

  private fire(down: boolean): void {
    this.firing = down && this.active() && !this.crossing;
    if (this.crossing) {
      this.scene.setFiring(false);
      return;
    }
    if (this.build?.open) {
      // In build mode the tools are away and a click builds.
      this.firing = false;
      if (!down || !this.active()) return;
      if (this.build.moving) this.setDownMove();
      else if (clickAction(this.menu) === 'place') this.buildHere();
      return;
    }
    if (this.aboard) {
      if (down && !this.over) this.clickCockpit();
      return;
    }
    if (!this.firing) {
      this.scene.setFiring(false);
      return;
    }
    const g = handTool(this.kit.slots.right);
    if (g === 'laser') {
      if (this.swapLeft <= 0 && this.laserCharge() <= EMPTY) this.emptyNote(true);
      this.scene.setFiring(true);
    } else if (g === 'charge') {
      if (this.scene.useTool(O.chargeReach) && this.kit.useCharge()) {
        this.dirty = true;
        if (!this.kit.slots.right) this.kitChanged(); // the last charge: the hand is empty
      }
    }
  }

  /** R: loads the fullest pack from the hands, belt or backpack over swapSeconds, with no firing meanwhile. */
  private startSwap(): void {
    if (!this.outside() || this.swapLeft > 0) return;
    if (!this.kit.canSwapPack(this.chargeOf)) {
      this.onMessage(swapRefusal(this.kit, this.chargeOf), true);
      return;
    }
    this.swapLeft = G.swapSeconds;
    this.onMessage('Swapping the laser pack…');
  }

  /** F at a body with the mule within muleReach: onto the mule (equipment design, 7). */
  private loadBody(): void {
    this.eyeAt(this.eye);
    const dir = this.scene.camera.getWorldDirection(this.ray);
    const i = aimedBody(this.crew.bodies, this.eye, dir, G.reach, T.equip.bodyAim);
    if (i < 0) return;
    if (!this.muleNear()) {
      this.onMessage(`Bring the mule within ${G.muleReach} m to carry the body`, true);
      return;
    }
    const kg = this.crew.bodyKg(i), cargo = this.mule.cargo;
    if (kg > cargo.free()) {
      this.onMessage(`Mule full (${formatMass(cargo.kg())} of ${formatMass(cargo.limitKg)})`, true);
      return;
    }
    this.crew.loadOnMule(i);
    cargo.extraKg = this.crew.muleKg();
    this.muleDrawn.kg = -1;
    this.drawBodies();
    this.onMessage(`Body onto the mule (${formatMass(kg)})`);
    this.saveNow();
  }

  /**
   * F: an aimed item drop to the hands, the belt or the backpack (hold design, 1); a body onto the mule; an aimed block
   * or ore lump onto a belt within T.belts.fReach, else into the mule within muleReach, else it stays (F to belt). Blocks
   * and lumps never go into the backpack.
   */
  private pickup(): void {
    const p = this.planet;
    if (!p || !this.outside()) return;
    const aim = this.aimedThing(), what = fTarget(aim);
    if (what === 'item') {
      this.pickItem(aim!.item!);
      return;
    }
    if (what === 'body') {
      this.loadBody();
      return;
    }
    const d = aim?.drop ?? null;
    if (what === 'none' || !d) return;
    const item: ItemKind = d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot };
    const kg = itemKg(item, d.tonnes), cargo = this.mule.cargo, f = this.dropRoute(d, kg);
    if (f.route === 'belt') {
      const drops = this.scene.dig?.drops;
      if (!drops || !this.arms?.net.hop(d, f.metre, drops)) return;
      this.dirty = true;
    } else if (f.route === 'mule') {
      // The mule is checked before the drop leaves the world, so a refusal never loses it.
      if (!cargo.canAdd(item, kg) || !this.scene.takeDrop(d.id)) return;
      cargo.add(item, kg);
      if (!this.selected && item.kind === 'block') this.selected = item.material;
      this.dirty = true;
    }
    const m = dropMessage(f.route, itemName(item, this.ores), cargo.kg(), cargo.limitKg, kg);
    this.onMessage(m.text, m.warn);
  }

  /**
   * Where F sends the lying drop `d` of `kg` (F to belt), with the belt metre it would hop to (−1 when not the belt): the
   * free metre on the run of the metre nearest you within T.belts.fReach (BeltNet.freeNear), for a drop no arm has
   * claimed. Written into one shared object, so the HUD asking each frame allocates nothing.
   */
  private dropRoute(d: Drop, kg: number): { route: DropRoute; metre: number } {
    const net = this.arms?.net, drops = this.scene.dig?.drops, pl = this.player, cargo = this.mule.cargo;
    const metre = net && drops && drops.owner(d.id) === NO_OWNER ? net.freeNear(pl.x, pl.y, pl.z, T.belts.fReach) : -1;
    const c = DROP_CHECK;
    c.kg = kg;
    c.beltFree = metre >= 0;
    c.muleNear = this.muleNear();
    c.muleFreeKg = cargo.free();
    c.muleLimitKg = cargo.limitKg;
    DROP_ROUTE.route = routeDrop(c);
    DROP_ROUTE.metre = metre;
    return DROP_ROUTE;
  }

  /**
   * What F would take (hold design, 1): the aimed drop or the aimed item drop, whichever is nearer the camera. Item drops
   * are aimed within the same reach as drops: theirs plus the shoulder camera's bonus.
   */
  private aimedThing(): { drop: Drop | null; item: GroundItem | null } | null {
    const d = this.scene.aimedDrop(), g = this.aimedItem(d);
    if (g) return { drop: null, item: g };
    return d ? { drop: d, item: null } : null;
  }

  /** The aimed item drop when it is nearer the camera than the aimed drop `d` (or there is none), else null. */
  private aimedItem(d: Drop | null): GroundItem | null {
    if (!this.groundItems.items.length) return null;
    const cam = this.scene.camera, o = cam.position;
    const g = this.groundItems.aimed(o, cam.getWorldDirection(this.ray), G.reach + this.reachBonus);
    return g && (!d || g.dist < Math.hypot(d.x - o.x, d.y - o.y, d.z - o.z)) ? g.item : null;
  }

  /** Whether an item drop is what F would take now, so the block drop's outline would point at the wrong thing. */
  private itemWinsF(): boolean {
    return !!this.aimedItem(this.scene.aimedDrop());
  }

  /** F on an item drop: a free hand, then the belt, then the backpack, or why not (hold design, 1). */
  private pickItem(g: GroundItem): void {
    const s = stowItem(this.kit, g.item, this.suitLimit());
    if (!s.ok) {
      this.onMessage(s.why, true);
      return;
    }
    this.groundItems.take(g.id);
    this.onMessage(stowText(g.item, s.where));
    this.kitChanged();
    this.saveNow();
  }

  /**
   * A right click places the chosen block (base part 1b, 4 and 5): not in a machine's, the builder's or a hatch's
   * footprint, not where you stand, and a loose or porous block not in or beside a closed room nor in a leak shown for
   * a hatch near it. Not while a hatch crossing holds you still.
   */
  private place(): void {
    if (this.build?.open) {
      // A right click in build mode backs out of the build bar (and closes from its first row).
      if (!this.active() || this.crossing) return;
      if (this.build.moving) this.putBackMove();
      else if (backAction(this.menu) === 'close') this.closeBuild();
      return;
    }
    if (!this.active() || this.crossing) return;
    // The leaks shown are the ones a loose block is refused at: found against the world as it is now.
    if (this.roomsDirty) this.recheckRooms();
    const why = { text: '' }, m = this.selected, leaks = !this.roomsDirty;
    const r = this.scene.placeAimed(m, placeFrom(this.bag(), this.muleIfNear), (b) => {
      const decor = this.scene.decor ? decorBlockRefusal(this.scene.decor, b) : null, base = decor ?? blockRefusal(this.base, b);
      if (base) why.text = base;
      else if (!seals(m) && this.base.refusesLeaky(b, leaks)) why.text = 'That block leaks: use brick, glass or cut stone';
      else if (this.player.overlaps(b)) why.text = "Can't place a block where you stand";
      else return false;
      return true;
    });
    if (!r) return;
    if (!r.ok && r.reason === 'player') this.onMessage(why.text, true);
    if (r.ok) {
      this.dirty = true;
      this.fixSelected();
    }
  }

  /** Keeps the chosen material one that is at hand (backpack or near mule), else the first that is, else none. */
  private fixSelected(): void {
    const near = this.muleIfNear(), bag = this.bag();
    if (this.selected && bag.count(this.selected) + (near?.count(this.selected) ?? 0) > 0) return;
    this.selected = placeMaterials(bag, near)[0] ?? 0;
  }

  private cycleMaterial(step: number): void {
    const mats = placeMaterials(this.bag(), this.muleIfNear());
    if (!mats.length) {
      this.selected = 0;
      return;
    }
    const i = mats.indexOf(this.selected);
    this.selected = i < 0 ? mats[step > 0 ? 0 : mats.length - 1] : mats[(i + step + mats.length) % mats.length];
  }

  private muleNear(): boolean {
    return !this.muleAboard && this.mule.near(this.player, G.muleReach);
  }

  /** The suit's load: the hands, the belt and the backpack's contents (equipment design, 3). */
  private suitKg(): number {
    return this.kit.carriedKg();
  }

  /** What the worn suit bears on this planet. */
  private suitLimit(): number {
    return this.planet ? suitLimitKg(typeOf(this.planet).gravity, this.bearN()) : Infinity;
  }

  /** "Laser battery empty: press R", at most every fullNoteEvery seconds unless `now`. */
  private emptyNote(now = false): void {
    if (!now && this.clock - this.lastEmpty < O.fullNoteEvery) return;
    this.lastEmpty = this.clock;
    this.onMessage('Laser battery empty: press R', true);
  }

  /**
   * "Protected by a module" (or what keeps it: a belt, a power pole or a lamp, `digRefusal`), at most every
   * fullNoteEvery seconds while firing at such a block.
   */
  private protectedNote(b: Vec3): void {
    if (this.clock - this.lastProtected < O.fullNoteEvery) return;
    this.lastProtected = this.clock;
    this.onMessage(digRefusal(this.base, b), true);
  }

  // ---------- boarding, bodies, blasts and death ----------

  /**
   * E: boards the lander or steps back out (each behind a fade to black); on foot, in a room the hatch comes first, then
   * the lander (unless you are nearer the builder unit's box, within its reach), a hatch, the builder unit (E closes its
   * open screen too) and a nearby body's tab of the equipment screen.
   */
  private board(): void {
    if (this.podNear()) {
      this.ship.pod = null;
      this.ship.carried = true;
      this.onMessage('You have the fuel: board the ship and it goes into the tank');
      this.saveNow();
      return;
    }
    // Beside a bent leg E is held to mend it (stepFlight).
    if (this.waiting || this.fade.busy() || this.flying.up || (!this.aboard && this.flying.atLeg(this.player))) return;
    if (this.aboard) {
      const why = stepOutRefusal(this.kit);
      if (why) {
        this.onMessage(why, true);
        return;
      }
      this.startFade('leave');
      return;
    }
    this.eyeAt(this.eye);
    this.setChest();
    const hs = this.base.hatchNear(this.chest), u = this.base.builder, dir = this.scene.camera.getWorldDirection(this.ray);
    const i = this.crew.nearBody(this.chest, O.bodyReach, this.mule);
    const screen = this.screenLookedNow(dir), dusty = this.dustyNow(dir);
    if (this.minerPrompt(screen, hs !== null) && (this.groundWork.use() || this.specialGround.use())) return;
    // A lift (mines stage 4), unless a screen is open to close first: standing in its cage, its panel; looking at it
    // from a stop, a call (looking at its tower's screen opens that instead).
    if (!this.builderOpen && !this.portOpen && this.storageOpen === null && this.pieceOpen === null && this.liftE(dir, screen)) return;
    // An open screen closes first (the builder and the port stand within boarding distance); a piece's screen looked
    // at opens next (equipment screens); in a room the hatch comes next; then the port, the lander, a hatch outside,
    // the builder and a body (logistics design, 1 and 3).
    switch (whatE({
      builderOpen: this.builderOpen, portOpen: this.portOpen || this.storageOpen !== null, hatch: !!hs, inRoom: !!this.air.room,
      canBoard: this.lander.canBoard(this.eye), portLooked: this.lander.portLooked(this.eye, dir),
      screenOpen: this.pieceOpen !== null, screenLooked: screen !== null,
      builderLooked: !!u && builderLooked(u, this.eye, dir), nearBuilder: !!u && this.nearBuilder(u), nearBody: i >= 0,
      wreck: this.wreckNear() >= 0 || this.shipWreckNear() >= 0, muleTipped: this.byTippedMule(), dusty: dusty !== null, heap: this.heapAimed(dir) !== null,
    })) {
      case 'heap':
        this.onPanel('heap');
        break;
      case 'closeScreen':
        this.closePiece();
        break;
      case 'closeBuilder':
        this.builderOpen = false;
        this.onBuilder(false);
        break;
      case 'closePort':
        this.closePort();
        break;
      case 'hatch':
        this.cycleHatch(hs!);
        break;
      case 'port':
        this.openCargo();
        break;
      case 'screen':
        this.pieceOpen = screen;
        this.onScreen(true);
        break;
      case 'board':
        this.firing = false;
        this.scene.setFiring(false);
        this.startFade('board');
        break;
      case 'builder':
        this.builderOpen = true;
        this.onBuilder(true);
        break;
      case 'body':
        this.onPanel('body');
        break;
      case 'wreck':
        if (this.shipWreckNear() >= 0) this.searchShipWreck(this.shipWreckNear());
        else this.searchWreck(this.wreckNear());
        break;
      case 'right':
        this.mule.right();
        this.muleDrawn.x = NaN;
        this.dirty = true;
        this.onMessage('The mule is back on its tracks');
        break;
      case 'wipe':
        this.base.wipeRow(dusty!);
        this.dirty = true;
        this.onMessage('Panels wiped clean');
        break;
      default:
        break;
    }
  }

  /** What E does at a miner here, or null: nothing nearer to hand, and no screen open. */
  private minerPrompt(screen: number | null, hatch: boolean): string | null {
    if (this.aboard || screen !== null || hatch || this.builderOpen || this.portOpen || this.storageOpen !== null || this.pieceOpen !== null || this.lander.canBoard(this.eye)) return null;
    return this.groundWork.prompt() ?? this.specialGround.prompt();
  }

  /**
   * The port's or a storage unit's screen closes (E there, or walking off): the hold goes back to aboard only, the
   * unit's column goes.
   */
  private closePort(): void {
    if (!this.portOpen && this.storageOpen === null) return;
    this.closeCargo();
    this.portOpen = false;
    this.storageOpen = null;
    this.onPanelClose();
  }

  /** The piece whose screen is looked at within screens.reach on foot, now (E's look), or null. */
  private screenLookedNow(dir: Vec3): number | null {
    if (this.aboard) return null;
    const e = this.eye, r = T.screens.reach;
    return screenOverDust(this.base, screenLooked(this.base, e, dir, r, this.scene.dig?.aim(e, dir, r)?.dist ?? Infinity), this.dustyNow(dir), e, dir);
  }

  /** The prompt's name for a piece with a screen: its build name in lower case. */
  private screenName(id: number): string | null {
    const m = this.base.get(id);
    if (m) return SCREEN_NAMES[m.kind];
    const l = this.base.getLift(id);
    return l ? SCREEN_NAMES[l.size === 2 ? 'biglift' : 'lift'] : null;
  }

  /** A piece's full screen closes (E there, walking off, boarding, the piece gone or picked up). */
  private closePiece(): void {
    if (this.pieceOpen === null) return;
    this.pieceOpen = null;
    this.onScreen(false);
  }

  /** The piece's full screen closed itself (Esc, the pointer lock back, or a null view). */
  pieceClosed(): void {
    this.pieceOpen = null;
  }

  /** What a piece's full screen works on (made once). */
  pieceScreenSource(): PieceScreenSource {
    return this.pieceSrc;
  }

  private readonly pieceSrc: PieceScreenSource = {
    view: () => {
      const id = this.pieceOpen, b = this.base;
      if (id === null || this.aboard) return null;
      const at = screenPoint(b, id, this.screenAt), pl = this.player;
      if (!at || Math.hypot(at.x - pl.x, at.y - pl.y, at.z - pl.z) > T.screens.near) return null;
      const st = pieceStatus(b, id, this.statusNow()), set = b.settingsOf(id);
      if (!st || !set) return null;
      const l = b.getLift(id);
      const y = b.yards.get(id), ids = this.ores;
      return pieceScreenState(id, st, set, l ? { stops: this.stopsOf(l), cage: this.cageOf(l) } : null,
        y ? yardView(y, this.yardWork.hasOut(b, id), (i) => itemName(i, ids), (i) => itemColour(i, ids)) : null);
    },
    // A storage yard's Send and Cancel (storage yard design).
    yardAsk: (item, n) => {
      const id = this.pieceOpen;
      if (id === null) return null;
      this.dirty = true;
      return askYard(this.base, id, this.yardWork.hasOut(this.base, id), item, n);
    },
    yardCancel: () => {
      if (this.pieceOpen !== null) this.base.yards.get(this.pieceOpen)?.cancel();
      this.dirty = true;
    },
    commodity: (slot) => this.ores[slot - 1],
    set: (key, value) => {
      const id = this.pieceOpen;
      if (id === null) return;
      if (!this.base.setSetting(id, key, value)) {
        // A reactor's Start refused while its core is hot (reactors design): say why.
        const why = key === 'run' ? this.base.startRefusal(id) : null;
        if (why) this.onMessage(why, true);
        return;
      }
      this.dirty = true;
    },
    send: (y) => {
      const id = this.pieceOpen, l = id === null ? undefined : this.base.getLift(id);
      if (!l) return NO_STOP;
      const why = sendTo({ stops: this.stopsOf(l), cage: this.cageOf(l), powered: this.base.liftPowered(l.id), why: this.base.liftNoPower(l.id) ?? undefined }, y);
      if (why === LIFT_HERE_NOW) {
        this.onMessage(why);
        return null;
      }
      return why;
    },
    contents: () => {
      const id = this.pieceOpen;
      if (id === null || this.base.get(id)?.kind !== 'storage') return;
      this.closePiece();
      this.storageOpen = id;
      this.onPanel('storage');
    },
    // Reactors (reactors design): Load fuel from the backpack at a reactor, Take fuel into it at an enricher.
    fuel: () => {
      const id = this.pieceOpen, m = id === null ? undefined : this.base.get(id), bag = this.kit.backpack();
      if (!m) return null;
      if (!bag) return 'No backpack to carry fuel in';
      if (isReactor(m.kind)) {
        const s = this.base.reactors.get(m.id);
        if (!s) return null;
        const n = loadFuel(bag, s, tankKg(m.kind));
        if (n === 0) return s.fuel > tankKg(m.kind) - 1 ? 'Its tank is full' : 'No fuel canisters in your backpack';
        this.kitChanged();
        this.dirty = true;
        return `Loaded ${n} kg of fuel`;
      }
      if (m.kind !== 'enricher') return null;
      const end = loadEnd('backpack', this.equipContext());
      const n = end ? takeFuel(this.base.fuelReady, bag, end.freeKg) : 0;
      if (n === 0) return this.base.fuelReady < 1 ? 'No fuel ready yet' : end?.full ?? 'No room';
      this.base.fuelReady = trayLeft(this.base.fuelReady, n);
      this.kitChanged();
      this.dirty = true;
      return `Took ${n} kg of fuel`;
    },
  };

  /** Browser checks: opens a piece's full screen as E at its screen would (false for a piece with no screen). */
  debugOpenScreen(id: number): boolean {
    if (this.aboard || this.base.screenKindOf(id) === null) return false;
    this.closePort();
    if (this.builderOpen) {
      this.builderOpen = false;
      this.onBuilder(false);
    }
    this.pieceOpen = id;
    this.onScreen(true);
    return true;
  }

  /** Browser checks: sets a piece's setting, as a click on its full screen would (false when refused). */
  debugSetting(id: number, key: string, value: SettingValue): boolean {
    if (!this.base.setSetting(id, key, value)) return false;
    this.dirty = true;
    return true;
  }

  /**
   * Stands the port on the highest ground under it and makes it solid (a collision piece of the base, so the walker,
   * the mule and its planner keep off it). Waits, a frame at a time, until the ground at its middle and every corner
   * has loaded; loaded ground with nothing under it leaves it at the pad's height. Once a visit: the piece is not saved.
   */
  private placePort(): void {
    const at = this.lander.at, g = portGround(this.portProbe, at, this.lander.yaw);
    if (!g) return;
    this.lander.setPortFoot(g.top);
    this.base.setPort(this.lander.portShape());
    const m = this.landerModel, rig = m?.getObjectByName('loadingPortRig');
    if (!m || !rig) return;
    fitPort(m, g.top - at.y, g.low - at.y);
    // Upright on its own ground, however the ship leans.
    rig.quaternion.copy(shipTurn(0, this.ship.tiltF, this.ship.tiltR, this.shipQuat)).invert();
    rig.visible = true;
  }

  /** The ground under a point of the port, NaN while it is not loaded (made once: no allocation while waiting). */
  private readonly portProbe = (x: number, z: number): number =>
    this.scene.ready(x, z) ? groundBelow(this.worldSolid, x, z, this.lander.at.y + 20, 60) : NaN;

  /** What the cargo screen works on. */
  private readonly cargoDesk = new CargoDesk({
    hold: () => this.lander.hold,
    bag: () => this.kit.backpack() ?? null,
    mule: () => (this.muleOpen() ? this.mule.cargo : null),
    nameOf: (i) => itemName(i, this.ores),
    fit: (from, stack, to) => fitLoad({ kind: 'store', store: from, stack }, to, this.equipContext()),
    move: (from: DeskStore, stack, to, n) => this.equipLoad({ kind: 'store', store: from, stack }, to, n).ok,
    throwOut: (from, stack) => this.throwOut({ kind: 'store', store: from, stack }),
    unload: (from) => {
      const c = from === 'mule' ? this.mule.cargo : this.kit.backpack(), r = c ? c.moveInto(this.lander.hold, false, isLoad) : { moved: 0, left: 0 };
      if (r.moved) this.storesChanged(false);
      return r;
    },
    sending: () => this.base.sending,
    outClaw: () => this.arms?.outClaw() ?? null,
    ways: () => (this.arms?.outWays() ?? []).map((k) => this.wayName(k)),
    canGoOut: (i) => this.arms?.canGoOut(i) ?? false,
    stores: () => {
      this.cargoStores = true;
      this.onStores(true);
    },
    changed: () => {
      this.dirty = true;
    },
  });
  private readonly cargoView = new CargoScreenView((i) => ({
    src: i.kind === 'block' ? this.loadPics.blocks[i.material] : this.loadPics.ores[this.ores[i.slot - 1] ?? ''],
    colour: hex(itemColour(i, this.ores)),
  }));
  /** The pictures of blocks and ore (main.ts makes them). */
  loadPics: LoadIcons = { blocks: {}, ores: {} };

  /** What a belt out of the port leads to, as the cargo screen names it. */
  private wayName(key: number): string {
    if (key === BUILDER_ARM) return 'the builder';
    const m = this.base.get(key);
    if (!m) return 'an open end';
    return m.kind === 'storage' ? this.storageUnits().find((u) => u.id === key)?.name ?? 'a storage unit' : 'the yard';
  }

  /** E at the port: its screen comes close and the mouse is free over it. */
  private openCargo(): void {
    this.portOpen = this.cargoOpen = true;
    this.cargoDesk.opened();
    this.fire(false);
    if (this.input) this.input.free = (kind, e) => this.cargoMouse(kind, e);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** Steps back from the screen; `play` takes the mouse again. */
  private closeCargo(play = false): void {
    if (!this.cargoOpen) return;
    this.cargoOpen = this.portOpen = false;
    if (this.cargoStores) this.onStores(false);
    this.cargoStores = false;
    if (this.input) this.input.free = null;
    const el = this.scene.canvas();
    if (el) el.style.cursor = '';
    if (play) this.input?.lock();
  }

  /** A key at the cargo screen: whether it goes on to do what it does elsewhere. */
  private cargoKey(a: Action): boolean {
    switch (a) {
      case 'debug': return true;
      case 'unfocus':
        // Esc closes the Base stores list first.
        if (this.cargoStores) this.onStores(false);
        else if (!this.storesShut) this.closeCargo();
        return false;
      case 'equipment':
        this.closeCargo();
        return true;
      case 'board': case 'forward': case 'back': case 'left': case 'right': case 'jump':
        this.closeCargo(true);
        return false;
      default: return false;
    }
  }

  private cargoMouse(kind: 'move' | 'press' | 'wheel', e: MouseEvent): void {
    const el = this.scene.canvas();
    if (!el || this.menuHeld) return;
    if (this.cargoStores) {
      // A click on the view beside the list closes it.
      if (kind === 'press') this.onStores(false);
      return;
    }
    const p = e.target === el || kind !== 'move' ? this.cargoView.point(this.scene.camera, { x: e.clientX, y: e.clientY }, el.getBoundingClientRect()) : null, d = this.cargoDesk;
    if (kind === 'move') el.style.cursor = p && d.hover(p.x, p.y) ? 'pointer' : 'default';
    else if (p && kind === 'press' && e.button === 0) d.press(p.x, p.y, e.shiftKey);
    else if (p && kind === 'press' && e.button === 2) d.toss(p.x, p.y);
    else if (p && kind === 'wheel' && (e as WheelEvent).deltaY) d.wheel(p.x, p.y, (e as WheelEvent).deltaY > 0 ? 1 : -1);
    this.sinceCargo = Infinity;
  }

  /** The port's screen, drawn again when what it shows changed: pictures from near by, one big number from afar. */
  private drawCargo(dt: number): void {
    const S = T.loadingPort.screen, port = this.base.port, pl = this.player;
    this.sinceCargo += dt;
    if (this.aboard || !port || this.sinceCargo < 1 / C.screenHz) return;
    const off = Math.hypot(pl.x - port.x, pl.y - port.y, pl.z - port.z);
    if (off > S.far) return;
    const s = this.cargoDesk.state();
    this.cargoDesk.step(this.sinceCargo === Infinity ? 0 : this.sinceCargo, s);
    this.sinceCargo = 0;
    this.cargoView.draw(s, off <= S.near ? this.cargoDesk.ui : null);
  }

  /** The view's way to the port's screen and back. */
  private leanIn(dt: number, cam: THREE.PerspectiveCamera): void {
    const step = C.focusEase > 0 ? dt / C.focusEase : 1;
    this.cargoK = Math.max(0, Math.min(1, this.cargoK + (this.cargoOpen ? step : -step)));
    const to = this.cargoK > 0 ? this.cargoView.pose(cam) : null;
    if (!to) return;
    const p = blendPose({ eye: { x: cam.position.x, y: cam.position.y, z: cam.position.z }, yaw: this.yaw, pitch: this.pitch }, to, ease(this.cargoK));
    cam.position.set(p.eye.x, p.eye.y, p.eye.z);
    cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
  }

  /** Browser checks: what the port's cargo screen shows and where its things are. */
  debugCargo(): { open: boolean; k: number; state: CargoState; ui: CargoUi; hits: CargoHit[]; stores: boolean } {
    const state = this.cargoDesk.state();
    return { open: this.cargoOpen, k: this.cargoK, state, ui: this.cargoDesk.ui, hits: cargoHits(state, this.cargoDesk.ui), stores: this.cargoStores };
  }

  /**
   * The equipment screen closed itself (Tab, Esc, or a click on the view): if it was open at the port or a storage unit,
   * it is no longer.
   */
  equipClosed(): void {
    this.portOpen = false;
    this.storageOpen = null;
  }

  /**
   * The port (logistics design, 1): stood on its ground once that is loaded, then its screen closes once you are aboard
   * or more than its close distance from it. A storage unit's (logistics design, 3) closes the same way past its own
   * close distance, and when the unit is taken back.
   */
  private stepPort(): void {
    if (!this.base.port && this.lander.here) this.placePort();
    if (this.aboard) this.closePiece();
    if (this.portOpen && (this.aboard || !this.lander.nearPort(this.player))) this.closePort();
    const id = this.storageOpen;
    if (id === null) return;
    const m = this.base.get(id);
    if (this.aboard || !m || m.kind !== 'storage' || !this.base.stores.has(id) || distToRect(rectOf(m), this.player) > T.base.storage.closeReach) {
      this.closePort();
    }
  }

  /** E at a hatch (base part 1b, 4): it cycles for `cycle` s, holding you still, then you stand beyond its far face. */
  private cycleHatch(hs: HatchSide): void {
    const h = this.base.getHatch(hs.id);
    if (!h || this.crossing) return;
    const to: Side = hs.side === 0 ? 1 : 0;
    if (!this.bodyFits(beyond(h, to))) {
      this.onMessage('No room to stand beyond the hatch', true);
      return;
    }
    this.crossing = { id: h.id, to, left: T.base.cycle };
    this.firing = false;
    this.scene.setFiring(false);
    this.onMessage('Cycling the hatch');
  }

  /** Whether the walker would stand clear with its feet at `p` (the world with the base). */
  private bodyFits(p: Vec3): boolean {
    const r = O.radius;
    for (const up of T.base.hatch.fitProbes)
      for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]])
        if (!(this.solid(p.x + ox, p.y + up, p.z + oz) <= 0)) return false;
    return true;
  }

  /** The hatch cycling: once its time is up, you stand beyond it. */
  private stepCrossing(dt: number): void {
    const c = this.crossing;
    if (!c) return;
    c.left -= dt;
    if (c.left > 0) return;
    this.crossing = null;
    const h = this.base.getHatch(c.id);
    if (!h || this.aboard) return;
    const at = beyond(h, c.to), pl = this.player;
    pl.x = at.x;
    pl.y = at.y;
    pl.z = at.z;
    pl.vx = pl.vy = pl.vz = 0;
    this.stepLag = 0;
    if (pl.unstick(this.stillSolid) === 'stuck') this.placeAt(this.lander.spawnPoint());
    this.dirty = true;
    this.saveNow();
  }

  /** Whether E boards the lander here: within boarding distance, looking at neither the builder unit nor the loading port. */
  private boardsLander(): boolean {
    const u = this.base.builder, dir = this.scene.camera.getWorldDirection(this.ray);
    return boards({ canBoard: this.lander.canBoard(this.eye), portLooked: this.lander.portLooked(this.eye, dir), builderLooked: !!u && builderLooked(u, this.eye, dir) });
  }

  /** Whether you are within the builder's reach of its box. */
  private nearBuilder(u: BuilderUnit): boolean {
    const [w, , d] = T.base.builder.size;
    return distToRect({ x: u.x, z: u.z, yaw: u.yaw, hx: w / 2, hz: d / 2 }, this.player) <= T.base.builder.reach;
  }

  /**
   * Where the builder takes blocks from, in order: what its arm brought (machine arms design, 2), then (base part 1b, 3)
   * the backpack (you beside it), the mule, the hold.
   */
  private builderSources(u: BuilderUnit): Cargo[] {
    const out: Cargo[] = [u.input.put], bag = this.kit.backpack(), m = this.mule, l = this.lander.at;
    if (this.alone) return Math.hypot(m.x - u.x, m.z - u.z) <= G.muleReach ? [u.input.put, m.cargo] : out;
    if (bag && !this.aboard && this.nearBuilder(u)) out.push(bag);
    if (Math.hypot(m.x - u.x, m.z - u.z) <= G.muleReach) out.push(m.cargo);
    if (Math.hypot(l.x - u.x, l.z - u.z) <= T.base.builder.landerReach && this.lander.here) out.push(this.lander.hold);
    return out;
  }

  /** The machines' arms (machine arms design, 2): each takes what its machine needs from the drops within its reach. */
  private stepArms(dt: number): void {
    const drops = this.scene.dig?.drops;
    // The belts move their riders inside this step; the port's arm puts into the hold.
    if (this.arms) this.arms.bought = this.armSteps;
    if (drops && this.arms) this.arms.step(dt, this.base, drops, this.armWaits, this.armGround, this.lander.hold, this.armGuard);
    if (this.arms) this.moving.setArms(this.arms.list);
    if (drops && this.arms) this.stepYards(dt, this.arms.net, drops);
    if (drops && this.arms && stepLaunchers(dt, this.base, this.arms.net, drops, this.shootPod)) this.dirty = true;
  }

  /** The base is running through time nobody was at it. */
  private alone = false;
  private readonly aloneSky = { sky: null as SkyNow | null, weather: newWeatherNow() };

  /** The sun's share the panels got at an hour of this planet's clock. */
  private sunAt(clock: number): number {
    if (!this.skySys) return 0;
    const a = this.aloneSky, sky = (a.sky = skyAt(this.skySys, clock, a.sky ?? newSkyNow(this.skySys)));
    const loss = this.weather ? this.weather.at(clock, a.weather).loss : 0;
    return sky.solar * (1 - loss) * (1 + T.space.solar.power * spaceNow(this.space, 'solar', clock));
  }

  /**
   * Runs the base through the time it was alone (flight design, part 3), as much as fits into this picture, with the
   * same steps as when you stand there. Falling rocks and storms leave it alone.
   */
  private catchUp(): void {
    const k = this.site!, arms = this.arms, drops = this.scene.dig?.drops, A = T.away;
    if (this.roomsDirty || !arms || !drops) return;
    k.at = Math.max(k.at, this.time - A.most);
    const run = (this.awayRun ??= new AwayRun());
    if (run.site !== k) run.begin(k, k.at);
    const until = performance.now() + (this.flying.up ? A.msAir : A.msGround), offset = this.skyClock - this.time;
    this.alone = true;
    arms.bought = this.armSteps;
    run.go(this.time, until, {
      sun: (t) => this.sunAt(t + offset),
      power: (dt, sun) => this.base.step(dt, sun, this.feed, this.feedU),
      work: (dt) => {
        const u = this.base.builder;
        if (u && (u.job || u.queue.length)) u.step(dt, this.builderSources(u));
        arms.step(dt, this.base, drops, null, this.armGround, this.lander.hold, this.armGuard);
        this.stepYards(dt, arms.net, drops);
        stepLaunchers(dt, this.base, arms.net, drops, this.shootPod);
        drops.step(dt, OUT_OF_REACH);
      },
      sign: () => workSign(this.base, arms, drops.revision),
    });
    this.alone = false;
    if (k.at < this.time) return;
    this.caughtUp = true;
    const s = run.ran;
    this.awayRun = null;
    this.moving.setArms(arms.list);
    if (s >= 120 && this.base.modules.length) this.onMessage(`Your base ran on for ${s >= 5400 ? `${(s / 3600).toFixed(1)} hours` : `${Math.round(s / 60)} minutes`} while you were away`);
    this.dirty = true;
  }
  private awayRun: AwayRun | null = null;

  /** Pods that circle each world (cargo launcher design). */
  private orbits: Orbits = new Map();
  /** Her hold was full when last looked, and that has been said; the first pod of a visit has been spoken of. */
  private saidFull = false;
  private saidShot = false;
  /** A pod leaves a launcher: it circles this world, and the mothership takes in what she has room for. */
  private readonly shootPod = (pod: Cargo): void => {
    const id = this.planetId, kg = pod.kg();
    if (!id) return;
    let c = this.orbits.get(id);
    if (!c) this.orbits.set(id, (c = new Cargo(Infinity)));
    renumber(pod, this.ores, STORE_ORES);
    pod.moveInto(c, true);
    const g = this.gatherPods();
    if (g.left > 0 && !this.saidFull) this.onMessage(`The mothership's hold is full. ${formatMass(g.left)} in pods wait in orbit until she has room`, true);
    else if (g.left <= 0 && !this.saidShot && !this.alone) this.onMessage(`${formatMass(kg)} shot up to the mothership`);
    this.saidFull = g.left > 0;
    this.saidShot = true;
  };
  /** The mothership takes in the pods round the world she circles, as her hold has room. */
  gatherPods(): { kg: number; left: number } {
    const y = this.voyage;
    return y.mode === 'orbit' ? gather(this.orbits, y.at.id, this.stores) : { kg: 0, left: 0 };
  }
  private readonly podsHere = (): number => (this.planetId && this.orbits.get(this.planetId)?.kg()) || 0;

  /** What is in a launcher's pod is let go beside it, as ordinary drops, when it is taken down. */
  private spillPod(p: Piece): void {
    const m = p.kind === 'module' ? p.module : null, l = m && this.base.launchers.get(m.id), drops = this.scene.dig?.drops;
    if (!m || !l || !drops || l.pod.empty()) return;
    const items = l.pod.stacks.flatMap((s) => Array.from({ length: s.count }, (): Pickup => (s.item.kind === 'block' ? { kind: 'block', material: s.item.material, slot: 0, tonnes: 0 }
      : { kind: 'ore', material: 0, slot: s.item.kind === 'ore' ? s.item.slot : 0, tonnes: s.kg / s.count / 1000 })));
    drops.put(items, items.map((_, i) => ({ x: m.x + (i % 4) - 1.5, y: m.y + 1 + 0.8 * Math.floor(i / 16), z: m.z + (Math.floor(i / 4) % 4) - 1.5 })), true);
    l.pod.stacks.length = 0;
  }

  /** The storage yards at work (storage yard design), after the belts have moved. */
  private yardWork = new YardWork();
  private readonly yardBodies: Vec3[] = [];
  private readonly yardCell = { x: 0, y: 0, z: 0 };
  private yardGround: YardGround | null = null;

  private stepYards(dt: number, net: BeltNet, drops: Drops): void {
    const dig = this.scene.dig;
    if (!dig || !this.base.yards.size) return;
    const g = (this.yardGround ??= {
      blocks: dig.blocks,
      natural: (x, y, z) => {
        const c = this.yardCell;
        c.x = x; c.y = y; c.z = z;
        return this.scene.dig?.info(c)?.exists ?? null;
      },
      ready: (x, z) => this.scene.ready(x, z),
      surface: (x, z) => this.planet?.heights.height(x, z) ?? 0,
      setLayer: (at, materials) => this.scene.dig?.setLayer(at, materials) ?? false,
      takeLayer: (at) => this.scene.dig?.takeLayer(at) ?? false,
      bodies: this.yardBodies, wind: 0,
    });
    const who = this.yardBodies;
    who.length = 0;
    who.push(this.aboard ? OUT_OF_REACH : this.player, this.mule);
    for (const b of this.crew.bodies) if (!b.onMule) who.push(b);
    g.wind = this.weather ? this.weatherNow.wind : 0;
    if (this.yardWork.step(dt, this.base, net, drops, g, this.armSteps)) this.dirty = true;
    for (const [id, y] of this.base.yards) y.spec.crane ? this.shape.setBridge(id, y.r) : this.shape.setMast(id, y.mast);
  }

  /** What a storage yard holds in its claw and on its tray is let go over the tray, as ordinary drops. */
  private spillYard(p: Piece): void {
    const m = p.kind === 'module' ? p.module : null, y = m && this.base.yards.get(m.id), drops = this.scene.dig?.drops;
    if (!m || !y || !drops) return;
    const items = y.spill();
    if (!items.length) return;
    const t = y.spec.tray;
    drops.put(items.map(pickupOf), items.map((_, i) => {
      const c = toWorld(m, t.x + (i % 3) - 1, 0, t.z + (Math.floor(i / 3) % 3) - 1);
      return { x: c.x + 0.5, y: c.y + 0.6, z: c.z + 0.5 };
    }), true);
  }

  /**
   * How a storage yard's pad reads a cell (storage yard design, "The pad"). What the undug ground is there never
   * changes, so it is sampled once: a ghost on the move asks for hundreds of cells.
   */
  private readonly padCell = (x: number, y: number, z: number): PadCell => {
    const dig = this.scene.dig;
    if (!dig) return 'unknown';
    const st = dig.blocks.state(x, y, z);
    if (st !== 0) return st >= PLACED ? 'block' : 'open';
    const key = ((x + 32768) * 65536 + z + 32768) * 2048 + y + 1024, seen = this.padSeen.get(key);
    if (seen) return seen;
    const c = this.yardCell;
    c.x = x; c.y = y; c.z = z;
    const b = dig.info(c);
    if (!b) return 'unknown';
    if (this.padSeen.size > 50000) this.padSeen.clear();
    const cell = !b.exists ? 'open' : b.surface ? 'part' : 'full';
    this.padSeen.set(key, cell);
    return cell;
  };
  private readonly padSeen = new Map<number, PadCell>();

  private readonly yardColour = (i: YardItem): number => itemColour(i, this.ores);

  /**
   * The ground under a point near the base, for a storage arm's hand-off spot (logistics design, 3): NaN while it is not
   * loaded, −∞ with nothing under it. Looked for down from over the builder (or the lander when there is none). Made
   * once: no allocation per call.
   */
  private readonly armGround = (x: number, z: number): number => {
    const u = this.base.builder, top = (u ? u.y : this.lander.at.y) + 20;
    return this.scene.ready(x, z) ? groundBelow(this.worldSolid, x, z, top, 60) : NaN;
  };

  /** The builder (base part 1b, 3): unloaded the first time you are outside, then it works; its screen closes when you walk off. */
  private stepBuilder(dt: number): void {
    // At a planet's first place at once; elsewhere when something is built, so a mere stop is not made a base.
    if (!this.aboard && !this.base.builder && this.lander.here && (this.sites.length === 1 || this.base.modules.length)) this.unloadBuilder();
    const u = this.base.builder;
    if (!u) return;
    // Idle (no job, nothing queued), a step does nothing: the sources are listed only while it has work.
    if (u.job || u.queue.length) {
      const queued = u.queue.length, done = u.step(dt, this.builderSources(u)).length;
      // A job started takes its inputs: the block chosen for placing may be gone.
      if (u.queue.length < queued) this.fixSelected();
      if (done || u.queue.length < queued) this.dirty = true;
    }
    if (this.builderOpen && (this.aboard || !this.nearBuilder(u))) {
      this.builderOpen = false;
      this.onBuilder(false);
    }
  }

  /**
   * The lander unloads the builder once the ground where it goes is loaded (base part 1b, 3). The spot is searched on whole
   * world metres, kept clear of the lander's real point.
   */
  private unloadBuilder(): void {
    // Nothing else changes the base while a piece is moving.
    if (this.base.moving) return;
    const at = this.lander.at;
    if (!this.scene.ready(at.x, at.z + T.base.builder.fromLander)) return;
    const spot = builderSpot((x, z) => groundBelow(this.worldSolid, x, z, at.y + 20, 60), at, (p) => builderFits(this.base, p));
    if (!spot) return;
    this.base.setBuilder(new BuilderUnit(spot.x, spot.y, spot.z, spot.yaw));
    this.builderView?.sync(this.base.builder);
    this.onMessage('The lander unloaded the builder unit');
    this.saveNow();
  }

  /** The builder screen closed itself (Esc, or a click on the view). */
  builderClosed(): void {
    this.builderOpen = false;
  }

  private builderState(u: BuilderUnit, fetching: boolean): BuilderScreenState {
    return builderScreenState(u, this.builderSources(u), baseScreen(this.base.screenState(this.sun)), fetching, this.builderOuts, this.arms?.missing() ?? null);
  }

  /** What the builder screen works on. */
  builderSource(): BuilderSource {
    return {
      view: () => {
        const u = this.base.builder;
        return u && this.builderOpen
          ? this.builderState(u, this.arms?.fetching() ?? false)
          : null;
      },
      make: (r, n) => this.builderMake(r, n),
      takeAll: () => this.builderTakeAll(),
      clear: () => {
        if (this.base.builder?.clear()) this.dirty = true;
      },
      setOut: (r, out) => {
        this.builderOuts[r] = out;
      },
      flip: (i) => {
        const u = this.base.builder;
        if (!u || !this.builderOpen) return;
        u.flip(i);
        this.dirty = true;
      },
    };
  }

  /** "Make 1", "Make 10" or "Make all": jobs onto the builder's queue, to its limit. */
  private builderMake(r: RecipeId, n: number | 'all'): void {
    const u = this.base.builder;
    if (!u || !this.builderOpen) return;
    const want = n === 'all' ? canMake(r, this.builderSources(u)) : n;
    if (u.enqueue(r, want, this.builderOuts[r]) < want) this.onMessage('The builder queue is full', true);
    this.dirty = true;
  }

  /**
   * "Take all": as F does with a block (F to belt), each onto a free metre of a belt within T.belts.fReach of you,
   * hopping from the builder's top, then into the near mule; never the backpack, which is for gear.
   */
  private builderTakeAll(): void {
    const u = this.base.builder;
    if (!u || !this.builderOpen) return;
    const cargo = this.mule.cargo, net = this.arms?.net, drops = this.scene.dig?.drops, pl = this.player;
    const top = { x: u.x, y: u.y + T.base.builder.size[1], z: u.z };
    const n = u.takeAll((item, kg) => {
      if (net && drops && item.kind === 'block') {
        const i = net.freeNear(pl.x, pl.y, pl.z, T.belts.fReach);
        if (i >= 0 && net.hopNew(item.material, top, i, drops)) return true;
      }
      return this.muleNear() && cargo.add(item, kg);
    });
    if (n) {
      this.fixSelected();
      this.saveNow();
    }
    const say = takeAllText(n, u.takeable());
    if (say) this.onMessage(say.text, say.warn);
  }

  /** The planet's cells for room checks, made once per dig session. */
  private roomWorld(): RoomWorld | null {
    const d = this.scene.dig;
    if (!d) return null;
    if (this.cells?.dig !== d) this.cells = { dig: d, world: worldCells(d.field, d.blocks, (x, y, z) => this.base.hatchAt(x, y, z)) };
    return this.cells.world;
  }

  /**
   * Checks every room now (base part 1b, 4). The first check waits until the ground under every hatch is loaded; later
   * ones run, a side that meets unloaded ground keeping its room as it was.
   */
  private recheckRooms(): void {
    // A room's key holds its hatches' ids: while a hatch is moving its room would be wrongly lost. Checked once it is
    // set down or put back.
    if (this.base.moving?.piece.kind === 'hatch') {
      this.roomsDirty = true;
      return;
    }
    const w = this.roomWorld();
    if (!w || (!this.base.checked && !this.base.hatches.every((h) => this.scene.ready(h.x, h.z)))) {
      this.roomsDirty = true;
      return;
    }
    this.roomsDirty = false;
    if (this.base.recheck(w) > 0) this.onMessage('Room depressurised', true);
    this.dirty = true;
  }

  /**
   * A hatch's room as the HUD tells it. While the rooms wait to be checked again, a hatch in no room shows nothing:
   * its leak is searched only against the world the last check saw.
   */
  private hatchStatus(h: Hatch): RoomStatus {
    if (this.roomsDirty && !this.base.rooms.some((r) => r.sides.some((q) => q.id === h.id))) return { kind: 'none' };
    return this.base.status(h);
  }

  /**
   * The leak marker (base part 1b, 4): the nearest hatch within room.near, while building or within leakShow of it; its
   * leak alone is searched, and none while the rooms wait to be checked again.
   */
  private showLeak(): void {
    const v = this.baseView;
    if (!v) return;
    let cell: Cell | null = null;
    if (!this.aboard && !this.roomsDirty) {
      const h = this.base.nearestHatch(this.chest, T.base.room.near), pl = this.player;
      if (h && (this.build?.open || Math.hypot(pl.x - (h.x + 0.5), pl.z - (h.z + 0.5)) <= T.base.room.leakShow)) cell = this.base.leakOf(h);
    }
    v.leak.show(cell, this.clock);
  }

  /** The room line: the nearest hatch's room within room.near, with the distance to its leak. */
  private roomLine(): HudState['room'] {
    if (this.aboard) return null;
    const h = this.base.nearestHatch(this.chest, T.base.room.near);
    if (!h) return null;
    const status = this.hatchStatus(h);
    if (status.kind === 'none') return null;
    const c = status.kind === 'leaks' ? status.cell : null;
    return { status, dist: c ? Math.hypot(this.chest.x - (c.x + 0.5), this.chest.y - (c.y + 0.5), this.chest.z - (c.z + 0.5)) : 0 };
  }

  /** B on foot (base design, 5): build mode opens and the tools are put away. */
  private openBuild(): void {
    const b = this.build;
    if (!b || !this.outside()) return;
    this.swapLeft = 0;
    this.closePiece();
    this.menu.open();
    b.start(this.yaw);
    // The screen looked at on foot is forgotten while build mode aims its own pieces.
    this.screenAimed = null;
    this.hideAim();
    this.applyHand();
  }

  /** B or Esc: build mode closes and the tool in hand comes back. */
  private closeBuild(): void {
    if (!this.build?.open) return;
    this.putBackMove();
    this.build.close();
    this.hideAim();
    // Looked for again at the next HUD update.
    this.screenAimed = null;
    this.applyHand();
  }

  /**
   * A key while build mode is open: R turns, X takes back, B or Esc close; V, G and the
   * backquote act as usual (false: not handled here); the rest wait until build mode closes.
   */
  private buildKey(a: Action): boolean {
    switch (a) {
      case 'build':
      case 'unfocus':
        // While a piece is moving, B or Esc puts it back and build mode stays open.
        if (this.base.moving) this.putBackMove();
        else this.closeBuild();
        return true;
      case 'swap':
        // R turns the ghost as the wheel does.
        if (this.build?.moving || turnKeyTurns(this.menu)) this.build?.turn(1);
        return true;
      case 'remove':
        // X does nothing while a piece is moving.
        if (!this.base.moving) this.removeAimed();
        return true;
      case 'move':
        this.moveAimed();
        return true;
      case 'camera':
      case 'mule':
      case 'muleJump':
      case 'debug':
        return false;
      default:
        return true;
    }
  }

  /** A click on a group cell of the build bar. */
  chooseGroup(g: number): void {
    if (this.build?.open) this.menu.enterGroup(g);
  }

  /** A click on a piece cell of the current group. */
  choosePiece(i: number): void {
    if (this.build?.open && this.menu.phase !== 'groups') this.menu.pickPiece(i);
  }

  /** Each step in build mode: closed on going aboard or dying; else the ghost follows the aim. */
  private stepBuild(dt: number): void {
    const b = this.build;
    if (!b?.open) return;
    if (!this.outside()) {
      this.closeBuild();
      return;
    }
    this.stepAim();
    // A moving piece is planned as its own kind, not the menu's.
    const kind = b.moving ?? this.menu.kind;
    if (!kind) {
      // The groups phase: no ghost, nothing to place.
      b.placement = null;
      b.hide();
      // So that going into a group with the same kind and aim plans at once, not up to a recheck later.
      b.recheck();
      return;
    }
    const at = BUILD_KINDS.indexOf(kind);
    if (!b.moving && b.chosen !== at) b.choose(at);
    // A moving piece is not taken from the kit: the kit's count does not refuse it.
    const short = b.moving ? NOT_SHORT : this.shortFor;
    const cam = this.scene.camera, dir = cam.getWorldDirection(this.ray), cells = this.roomWorld(), bodies = this.standing();
    const hatch = { world: cells ? cells.cell : () => UNKNOWN, lander: this.lander.at, bodies, short };
    // Aimed at the still world: a preview never lands on the mule or a beam.
    b.update(dt, this.base, cam.position, dir, this.stillSolid, {
      // A source's wires see the world as poles and lamps do.
      place: { world: this.worldSolid, lander: this.lander.at, bodies, short, open: this.powerOpen },
      hatch,
      power: { ...this.powerEnv(bodies), short },
      belt: { ...hatch, floorAt: this.beltFloor },
      lift: { ...this.liftEnv(), short },
      padCell: this.padCell,
      // Big decor refuses a piece; the vent tap alone stands over a vent (surface decor design, 9).
      decor: (p) => {
        const f = this.scene.decor;
        return f ? decorRefusal(f, placementBox(p, this.footBox), placementKind(p) === 'venttap') : null;
      },
      vent: (at) => {
        const f = this.scene.decor, id = f ? f.ventNear(at.x, at.z, T.decor.vent.snap) : -1;
        if (!f || id < 0 || !f.locate(id)) return null;
        return { x: f.arr[f.off + X], y: f.arr[f.off + Y], z: f.arr[f.off + Z] };
      },
      aimCell: () => this.scene.dig?.aim(cam.position, dir, T.base.reach)?.place ?? null,
      // Where a block would go: the aimed partial ground itself, unless it is kept for a piece (conveyor belts, 2); the
      // metre then rests on top of that ground.
      beltCell: () => this.groundCell(cam.position, dir),
      upBeltCell: () => {
        const d = this.scene.dig, a = d?.aim(cam.position, dir, T.base.reach);
        return aimUpBeltCell(this.base, cam.position, dir, T.base.reach, d && a ? d.placeTarget(a, this.keepBlock).at : null, a?.dist ?? Infinity);
      },
    });
  }

  private readonly footBox: FootBox = { x0: 0, z0: 0, x1: 0, z1: 0, y0: 0, y1: 0 };

  /** What laying a lift needs: open cells, the planet's undug ground, partial ground as for belts, and the kit. */
  private liftEnv(): LiftEnv {
    const heights = this.planet?.heights;
    return { open: this.powerOpen, surface: (x, z) => heights?.height(x, z) ?? 0, floorAt: this.beltFloor, short: this.shortFor, lander: this.lander.at };
  }

  // ---------- the lift (mines stage 4) ----------

  /** A lift's cage, made at its saved height the first time it is met. */
  private cageOf(l: Lift): LiftCage {
    let c = this.cages.get(l.id);
    if (!c) {
      c = new LiftCage(l.cage);
      this.cages.set(l.id, c);
    }
    return c;
  }

  /** A lift's stops as the world is now, bottom to top. */
  private stopsOf(l: Lift): number[] {
    return liftStops(l, this.powerOpen);
  }

  /** Whether the feet rest on a lift's cage floor: inside its cell, within lift.ride of the floor. */
  private onCage(l: Lift): boolean {
    return !this.aboard && ridesCage(this.player, l);
  }

  /** Whether the player stands in a lift's cage (on its floor, or just over it in a hop). */
  private inCage(l: Lift): boolean {
    const pl = this.player;
    return !this.aboard && pl.x >= l.x && pl.x <= l.x + l.size && pl.z >= l.z && pl.z <= l.z + l.size && pl.y >= l.cage - 0.1 && pl.y <= l.cage + 0.6;
  }

  /**
   * Each frame (mines stage 4): every cage snaps to its nearest stop once the ground round it has loaded; then the
   * lifts step (`stepLifts`: power, keeping the rider in, carrying the rider, drops and ground items on the floor, the
   * collision shape). A cage waiting for someone under it says so now and then. The call buttons follow the stops when
   * the blocks or the base change, and every couple of seconds as the ground loads.
   */
  private stepLifts(dt: number): void {
    const b = this.base;
    if (this.cages.size > b.lifts.length) for (const id of [...this.cages.keys()]) if (!b.getLift(id)) this.cages.delete(id);
    if (this.liftOpen !== null && !b.getLift(this.liftOpen)) this.closeLift();
    if (!b.lifts.length) return;
    this.sinceLiftButtons += dt;
    if (this.blocksChanged || b.revision !== this.liftButtonsRev || this.sinceLiftButtons >= 2) this.placeLiftButtons();
    for (const l of b.lifts) {
      // The tunnel cells beside the shaft decide its stops: wait for those columns too.
      if (this.snapped.has(l.id) || !this.scene.ready(l.x + 0.5, l.z + 0.5)) continue;
      if (!this.scene.ready(l.x + l.size - 0.5, l.z + l.size - 0.5) || liftSides(l).some((c) => !this.scene.ready(c.x + 0.5, c.z + 0.5))) continue;
      this.snapped.add(l.id);
      const c = this.cageOf(l);
      if (c.target !== null) continue;
      c.y = nearestStop(this.stopsOf(l), c.y);
      l.cage = c.y;
      this.shape.setCage(l.id, c.y);
      // A mule saved parked in a big lift (the save keeps no parked state) is parked again and stepped off at this stop;
      // with no way out it stays parked, and the next ride carries it.
      const m = this.mule;
      if (muleSavedParked(l, m)) {
        m.park(l.id, l.x + 1, c.y, l.z + 1, m.heading);
        stepOff(m, l, c.y, this.powerOpen, this.aboard ? null : this.player);
      }
    }
    this.sinceClear += dt;
    const wait = stepLifts(dt, this.liftWorld);
    if (wait && this.sinceClear >= 2) {
      this.sinceClear = 0;
      this.onMessage(wait === 'mule' ? 'The mule is under the lift' : 'Stand clear of the lift', true);
    }
  }

  /** What the lift step works on: the session's own pieces, read when it runs (made once, so the step allocates nothing). */
  private readonly liftWorld: LiftStepWorld = (() => {
    const self = this;
    return {
      get lifts() { return self.base.lifts; },
      get wants() { return self.base.liftWants; },
      powered: (id: number) => self.base.liftPowered(id),
      cage: (l: Lift) => self.cageOf(l),
      setCage: (id: number, y: number) => void self.shape.setCage(id, y),
      get rider() { return self.aboard ? null : self.player; },
      get drops() { return self.scene.dig?.drops.items ?? null; },
      get items() { return self.groundItems.items; },
      // The mule rides a big lift (edit and big lift, 4) while it is stepped.
      get mule() { return self.muleReady && self.mule.jets.flight === null ? self.mule : null; },
      open: (x: number, y: number, z: number) => self.powerOpen(x, y, z),
      muleTrapped: () => self.onMessage("The mule can't get out here", true),
      // A lift set to wait at the surface (equipment screens) goes back to its top stop (y1, the last of its stops) once
      // its cage has been snapped to a stop this visit.
      home: (l: Lift) => (self.snapped.has(l.id) && self.base.setting(l.id, 'lift').waitsAt === 'surface' ? l.y1 : null),
      unstick: () => {
        if (self.player.unstick(self.stillSolid) === 'moved') self.stepLag = 0;
      },
    };
  })();

  /**
   * Each lift's call buttons: one at every stop, on the first cell beside the footprint (a big lift's 8: liftSides)
   * that opens onto a floor there, on the shaft's outer side toward it.
   */
  private placeLiftButtons(): void {
    this.liftButtonsRev = this.base.revision;
    this.sinceLiftButtons = 0;
    const view = this.baseView, open = this.powerOpen;
    for (const l of this.base.lifts) {
      const out: CallButton[] = [];
      for (const y of this.stopsOf(l)) {
        for (const { x, z, dx, dz } of liftSides(l)) {
          if (open(x, y, z) && open(x, y + 1, z) && !open(x, y - 1, z)) {
            out.push({ y, x, z, dx, dz });
            break;
          }
        }
      }
      // The screen stands beside the top stop's button; the opening is kept for E on it.
      const top = out.find((b) => b.y === l.y1) ?? null;
      this.base.setLiftOpening(l.id, top);
      const spot = liftScreenSpot(l, top, open);
      this.base.setLiftScreenSpot(l.id, spot);
      view?.setLiftButtons(l.id, out, liftScreenMount(l, spot, { x: 0, y: 0, z: 0, yaw: 0 }));
    }
  }

  /**
   * The lift the view meets within lift.callReach, from outside its run, when it is the nearest thing looked at: no
   * other base piece, no ground (rock hiding a shaft), no loading port and no builder unit is met before it. Null else.
   */
  private liftLooked(dir: Vec3): Lift | null {
    const hit = pickPiece(this.base, this.eye, dir, T.lift.callReach);
    if (hit?.kind !== 'lift') return null;
    const l = hit.lift, e = this.eye, o = [e.x, e.y, e.z], v = [dir.x, dir.y, dir.z];
    // Its run and its power tower, as it is picked.
    const t = rayBox(o, v, [l.x, l.y0, l.z], [l.x + l.size, liftRoomTop(l) + 1, l.z + l.size], Infinity);
    const ground = this.scene.dig?.aim(e, dir, T.lift.callReach)?.dist ?? Infinity;
    const pt = this.base.port, pe = extent('port');
    const port = pt ? rayBox(o, v, [pt.x - pe.hx, pt.y, pt.z - pe.hz], [pt.x + pe.hx, pt.y + pe.height, pt.z + pe.hz], Infinity) : Infinity;
    const u = this.base.builder;
    let builder = Infinity;
    if (u) {
      // Its footprint's bounding box however it is turned: a little generous, so the builder wins a close call.
      const [w, h, d] = T.base.builder.size, c = Math.abs(Math.cos(u.yaw)), sn = Math.abs(Math.sin(u.yaw));
      const hx = (c * w + sn * d) / 2, hz = (sn * w + c * d) / 2;
      builder = rayBox(o, v, [u.x - hx, u.y, u.z - hz], [u.x + hx, u.y + h, u.z + hz], Infinity);
    }
    return liftNearest(t, ground, port, builder) ? l : null;
  }

  /**
   * E at a lift: with its panel open, E closes it; standing in its cage opens its panel; looking at it (the nearest
   * thing looked at) from a stop calls the cage to the stop nearest your feet ("No power" without). False when no lift
   * is concerned, or you are not at a stop, so E goes on to the rest.
   */
  private liftE(dir: Vec3, screen: number | null): boolean {
    if (this.liftOpen !== null) {
      this.closeLift();
      return true;
    }
    const b = this.base;
    if (!b.lifts.length) return false;
    for (const l of b.lifts) {
      if (!this.inCage(l)) continue;
      this.liftOpen = l.id;
      this.onLift(true);
      return true;
    }
    const l = this.liftLooked(dir);
    if (!l || screen === l.id) return false;
    const stops = this.stopsOf(l), feet = this.player.y, stop = nearestStop(stops, feet);
    if (!stops.length || Math.abs(stop - feet) > T.lift.stopReach) return false;
    const why = b.liftNoPower(l.id);
    if (why) {
      this.onMessage(why, true);
      return true;
    }
    const c = this.cageOf(l);
    if (c.target === null && Math.abs(c.y - stop) < 1e-6) {
      this.onMessage(LIFT_HERE_NOW);
      return true;
    }
    c.target = stop;
    this.onMessage('Lift called');
    return true;
  }

  /** The lift the open panel works on, while the player still stands in its cage; null otherwise. */
  private liftRide(): LiftRide | null {
    const id = this.liftOpen, l = id === null ? undefined : this.base.getLift(id);
    if (!l || !this.inCage(l)) return null;
    return { stops: this.stopsOf(l), cage: this.cageOf(l), powered: this.base.liftPowered(l.id), why: this.base.liftNoPower(l.id) ?? undefined };
  }

  /** What the lift's panel works on. */
  liftPanelSource(): LiftSource {
    return this.liftSrc;
  }

  /** The lift's panel closed itself (a click on a stop, Esc, a click on the view, or leaving the cage). */
  liftClosed(): void {
    this.liftOpen = null;
  }

  private closeLift(): void {
    this.liftOpen = null;
    this.onLift(false);
  }

  /** The cell a block would go into where the ray meets the ground, or null. */
  private groundCell(eye: Vec3, dir: Vec3): Cell | null {
    const d = this.scene.dig, a = d?.aim(eye, dir, T.base.reach);
    return d && a ? d.placeTarget(a, this.keepBlock).at : null;
  }

  /** A block a piece stands on or in: digging and placing leave it whole. */
  private readonly keepBlock = (b: Vec3): boolean => this.base.protects(b);

  /**
   * How far up a cell of partial ground (the block rules' `replacesGround`) a belt metre laid there would rest: the
   * smooth ground's top at the cell's middle, over the cell's bottom (conveyor belts, 1; `cellFloor`). 1 when the ground
   * fills the middle to the top, 0 when the middle is clear down to the bottom; null where the cell is not partial ground.
   */
  private readonly beltFloor: NonNullable<BeltEnv['floorAt']> = (c) =>
    replacesGround(this.scene.dig?.info(c) ?? null) ? cellFloor(this.worldSolid, c) : null;

  /** What planning a pole or lamp needs: open cells, the kit, and who stands about. */
  private powerEnv(bodies: readonly Vec3[] = this.standing()): PowerEnv {
    return { open: this.powerOpen, short: this.shortFor, bodies };
  }

  /** Who no module may be built on: the player, the mule and the bodies lying on the ground (feet). */
  private standing(): Vec3[] {
    const out: Vec3[] = [this.player, this.mule];
    for (const b of this.crew.bodies) if (!b.onMule) out.push({ x: b.x, y: b.y - CHEST, z: b.z });
    return out;
  }

  /** A click in build mode: the ghost is placed if it can be; a kit piece leaves the kit and a machine unfolds. */
  private buildHere(): void {
    const b = this.build;
    if (!b) return;
    // The placement now, not the one cached up to a recheck ago: a mule may have walked in, or a click just built here.
    b.recheck();
    this.stepBuild(0);
    if (!b.open) return;
    const p = b.placement;
    if (!p) {
      this.onMessage(`Aim within ${T.base.reach} m`, true);
      return;
    }
    if (p.why) {
      this.onMessage(p.why, true);
      return;
    }
    // A belt metre on partial ground rests on top of it: the ground stays.
    this.base.build(p, !this.freeBuild);
    this.baseView?.sync(this.base, true);
    this.recheckRooms();
    b.recheck();
    this.onMessage(`${BUILD_NAMES[placementKind(p)]} placed`);
    this.saveNow();
  }

  /**
   * X in build mode: the aimed machine, hatch or belt metre comes back into the kit (base part 1b, 5), unless it may
   * not; what rode the metre is let go there, an ordinary drop.
   */
  private removeAimed(): void {
    if (this.base.moving) return;
    const hit = this.pieceInSight();
    if (!hit) {
      this.onMessage('Aim at a machine, a hatch, a belt, a pole, a lamp or a lift to take it back', true);
      return;
    }
    this.setChest();
    // What stands in an end section's places is read again now, not when the crane next looks.
    const end = hit.kind === 'module' && hit.section !== undefined ? this.base.yards.get(hit.module.id) : undefined;
    if (hit.kind === 'module' && end) this.yardWork.lookAtEnd(hit.module, end, 2);
    const why = takeBackRefusal(this.base, hit, this.chest) ?? muleRefusal(hit, this.mule);
    if (why) {
      this.onMessage(why, true);
      return;
    }
    this.dropRider(hit);
    if (!end) this.spillYard(hit);
    this.spillPod(hit);
    const { kind, fromKit } = this.base.takeBack(hit);
    this.baseView?.sync(this.base, false);
    this.recheckRooms();
    this.onMessage(fromKit ? `${BUILD_NAMES[kind]} back in the kit` : `${BUILD_NAMES[kind]} taken back`);
    this.saveNow();
  }

  /** The piece the view meets within reach, not through the ground (a lift's run or a machine behind rock is not). */
  private pieceInSight(): Piece | null {
    const cam = this.scene.camera, dir = cam.getWorldDirection(this.ray);
    const ground = this.scene.dig?.aim(cam.position, dir, T.base.reach)?.dist ?? Infinity;
    return pickPieceInSight(this.base, cam.position, dir, T.base.reach, ground);
  }

  /** A belt metre leaving its place lets go of what rides it there, an ordinary drop. */
  private dropRider(p: Piece): void {
    const drops = this.scene.dig?.drops;
    // Before the belts are loaded with this visit's drops (no metre in the net yet), the rider is the metre's saved one.
    if (p.kind === 'belt' && drops) letGoRider(p.belt, this.arms?.net ?? null, drops, (o) => this.base.orders.onLost(o));
  }

  /**
   * Each step in build mode (edit and big lift, 1): the built piece aimed at, looked for again only when the eye moves
   * or the view turns more than a little, or the base changed, with its outline fitted round it. None while moving.
   */
  private stepAim(): void {
    const g = this.aimGlow, l = this.aimLast;
    if (this.base.moving) {
      if (this.aimed) this.hideAim();
      return;
    }
    const cam = this.scene.camera, e = cam.position, d = cam.getWorldDirection(this.ray), rev = this.base.revision;
    if (rev === l.rev && Math.hypot(e.x - l.x, e.y - l.y, e.z - l.z) <= T.base.aimMove && d.x * l.dx + d.y * l.dy + d.z * l.dz >= AIM_COS) return;
    l.x = e.x;
    l.y = e.y;
    l.z = e.z;
    l.dx = d.x;
    l.dy = d.y;
    l.dz = d.z;
    l.rev = rev;
    const ground = this.scene.dig?.aim(e, d, T.base.reach)?.dist ?? Infinity;
    const hit = (this.aimed = pickPieceInSight(this.base, e, d, T.base.reach, ground));
    if (hit) g?.fit(pieceBox(this.base, hit, this.aimBox));
    else g?.hide();
  }

  /** No piece aimed: the outline and the tag go, and the next step looks again. */
  private hideAim(): void {
    this.aimed = null;
    this.aimGlow?.hide();
    this.aimLast.rev = -1;
  }

  /**
   * M in build mode (edit and big lift, 3): the aimed piece is picked up, unless it may not be, and its ghost follows the
   * aim. A belt metre's rider is let go at its old place. A storage unit whose arm is at work is refused (nothing it
   * holds or hands out is let go), and one whose column is open, or a lift whose panel is, has it closed first.
   */
  private moveAimed(): void {
    const b = this.build;
    if (!b?.open || this.base.moving) return;
    const hit = this.pieceInSight();
    if (!hit) {
      this.onMessage('Aim at a machine, a hatch, a belt, a pole, a lamp or a lift to move it', true);
      return;
    }
    this.setChest();
    const id = pieceId(hit);
    const why = moveRefusal(this.base, hit, this.chest) ?? muleRefusal(hit, this.mule) ?? (hit.kind === 'module' && this.arms?.storeBusy(id) ? ARM_BUSY : null);
    if (why) {
      this.onMessage(why, true);
      return;
    }
    if (hit.kind === 'module' && this.storageOpen === id) this.closePort();
    if (hit.kind === 'lift' && this.liftOpen === id) this.closeLift();
    if (this.pieceOpen === id) this.closePiece();
    this.dropRider(hit);
    this.spillYard(hit);
    this.base.pickUp(hit);
    b.startMove(hit);
    this.hideAim();
    this.baseView?.sync(this.base, false);
  }

  /** A click while moving: the piece is set down where its ghost is green, with its wires planned there. */
  private setDownMove(): void {
    const b = this.build;
    if (!b?.moving || !this.base.moving) return;
    // The placement now, not the one cached up to a recheck ago.
    b.recheck();
    this.stepBuild(0);
    if (!b.moving || !this.base.moving) return;
    const p = b.placement;
    if (!p) {
      this.onMessage(`Aim within ${T.base.reach} m`, true);
      return;
    }
    if (p.why !== null) {
      this.onMessage(p.why, true);
      return;
    }
    const kind = b.moving;
    this.base.setDown(p);
    b.endMove();
    this.baseView?.sync(this.base, false);
    this.recheckRooms();
    this.onMessage(`${BUILD_NAMES[kind]} moved`);
    this.saveNow();
  }

  /**
   * The moving piece goes back exactly where it was, with its old wires (right click, Esc or B; and before build mode
   * closes any other way, going aboard, dying, a pause or the visit's end). Nothing when no piece is moving.
   */
  private putBackMove(): void {
    const mv = this.base.moving;
    if (!mv) return;
    this.base.putBack();
    // Its cage was let go while it was away: it settles on its nearest stop again.
    if (mv.piece.kind === 'lift') this.snapped.delete(mv.piece.lift.id);
    this.build?.endMove();
    this.baseView?.sync(this.base, false);
    this.recheckRooms();
  }

  /** Build mode on the HUD: the chosen kind, each kind's count in the kit, and the ghost's reason. */
  private buildHud(b: BuildMode): BuildHud {
    const p = b.placement;
    const m = this.menu, moving = b.moving, kind = moving ?? m.kind;
    return {
      // A moving piece folds the bar to the placing cell, with its picture and name.
      phase: moving ? 'placing' : m.phase,
      group: m.group,
      piece: m.piece,
      chosen: kind ? BUILD_KINDS.indexOf(kind) : -1,
      free: this.freeBuild,
      counts: BUILD_KINDS.map((k) => (this.freeBuild ? null : this.base.left(k))),
      why: !kind ? null : p ? p.why : `Aim within ${T.base.reach} m`,
      moving: !!moving,
      tag: !moving && this.aimed ? aimTag(pieceKind(this.aimed)) : null,
    };
  }

  private startFade(then: 'board' | 'leave'): void {
    this.fadeThen = then;
    this.fade.start();
  }

  /**
   * At the fade's black: into the seat (unload the backpack and a near mule into the hold, refill the suit from the
   * ship's oxygen), or back out beside the lander.
   */
  private fadeSwap(): void {
    if (this.fadeThen === 'leave') {
      if (!this.aboard) return;
      this.aboard = false;
      this.showAboard(false);
      this.placeAt(this.lander.spawnPoint());
      this.dirty = true;
      this.saveNow();
      return;
    }
    if (this.aboard) return;
    this.enter();
  }

  private enter(): void {
    this.aboard = true;
    this.peek = false;
    this.firing = false;
    this.swapLeft = 0;
    this.scene.setFiring(false);
    this.seatLook = { yaw: 0, pitch: 0 };
    this.showAboard(true);
    const r = this.lander.unload(this.bag());
    this.packsStale = true;
    const m = this.mule;
    let fromMule = 0;
    if (this.muleAtLander()) {
      const u = this.lander.unload(m.cargo);
      fromMule = u.moved;
      r.left += u.left;
      m.lookAgain();
      this.muleDrawn.kg = -1;
      const home = this.crew.bringAboard(this.lander.locker, this.lander.hold);
      if (home.brought) {
        m.cargo.extraKg = this.crew.muleKg();
        this.drawBodies();
        this.packsStale = true;
        const n = home.brought;
        this.onMessage(`Brought ${n === 1 ? 'a crew member' : `${n} crew members`} home; their kit is in the locker`);
        if (home.toLocker) this.onMessage(`${home.toLocker} items from their backpacks didn't fit in the hold and are in the locker`, true);
      }
    }
    this.fixSelected();
    const moved = r.moved + fromMule;
    this.onMessage(`Boarded: unloaded ${moved} items${fromMule ? ` (${fromMule} from the mule)` : ''}`);
    if (r.left) this.onMessage(`${r.left} items didn't fit in the hold (${formatMass(this.lander.hold.kg())} of ${formatMass(this.lander.hold.limitKg)}) and stay where they were`, true);
    // The suit takes from the ship's oxygen only what its tank lacks.
    const air = this.shipAir;
    if (air.seconds <= 0) this.onMessage("Ship's oxygen is empty", true);
    else {
      air.refill(this.oxygen);
      this.onMessage(`Suit refilled: ${Math.round(this.oxygen.share() * 100)}% (ship's oxygen ${Math.floor(air.seconds / O.o2Seconds)} refills left)`);
    }
    this.saveNow();
  }

  /** Shows the cabin and hides the outside lander while aboard, or the other way round; a screen focus ends. */
  private showAboard(on: boolean): void {
    const out = this.outsideView();
    if (this.landerModel) this.landerModel.visible = !on || out;
    this.cockpit?.show(!on ? null : !out ? 'in' : this.flying.up ? 'out' : null);
    this.onStores(false);
    this.focus = null;
    this.focusOn = false;
    this.focusK = 0;
    this.sinceScreens = Infinity;
  }

  /** A click aboard: back to the seat view from a focused screen, or focus the screen at the crosshair. */
  private clickCockpit(): void {
    const c = this.cockpit;
    if (!c || this.fade.busy() || this.flying.up || this.peek) return;
    if (this.focusOn) {
      this.focusOn = false;
      if (this.focus === 'stores') this.onStores(false);
      return;
    }
    const cam = this.scene.camera;
    const d = cam.getWorldDirection(this.ray);
    const id = c.pick(cam.position, d);
    if (!id) return;
    this.focus = id;
    this.focusOn = true;
    // The equipment screen also opens the panel on the locker (or switches an open one to it).
    if (id === 'equip') this.onPanel('locker');
    // The stores screen opens the Base stores panel, with the mouse free.
    if (id === 'stores') this.onStores(true);
  }

  /** The Base stores panel closed itself (Esc, or a click on the view): the stores screen's focus ends. */
  storesClosed(): void {
    if (this.cargoStores) this.storesShut = true;
    this.cargoStores = false;
    if (this.focus === 'stores') this.focusOn = false;
  }

  /** What the Base stores panel works on: only while aboard or at the port's cargo screen (it closes otherwise). */
  storesPanelSource(): StoresSource {
    const s = this.storesSrc;
    return { ...s, view: (hot, refusal) => (this.aboard || this.cargoStores ? s.view(hot, refusal) : null) };
  }

  /** The base's storage units in the order they were built, named "Unit 1", "Unit 2"..., with whether each can send. */
  private storageUnits(): StoresUnit[] {
    const out: StoresUnit[] = [], arms = this.arms;
    for (const m of this.base.modules) {
      if (m.kind !== 'storage') continue;
      const s = this.base.stores.get(m.id);
      if (s) out.push({ id: m.id, name: `Unit ${out.length + 1}`, store: s.put, canSend: arms?.canSend(m.id) ?? false });
    }
    return out;
  }

  /** A charge went off: a blast within its sphere plus blastPushRange pushes the player away from it, and a little up. */
  private blasted(at: Vec3, size: number): void {
    if (this.aboard || this.over) return;
    const c = this.chest;
    const dx = c.x - at.x, dy = c.y - at.y, dz = c.z - at.z, d = Math.hypot(dx, dy, dz);
    if (d > size / 2 + O.blastPushRange) return;
    const k = d > 1e-6 ? O.blastPush / d : 0;
    this.player.push(dx * k, Math.max(dy * k, O.blastLift), dz * k);
  }

  /** The tank ran out and suffocation ended: a body where they fell, and the next crew member or the end of the run. */
  private die(): void {
    this.closeBuild();
    this.closePort();
    this.closePiece();
    if (this.builderOpen) {
      this.builderOpen = false;
      this.onBuilder(false);
    }
    this.fade.cancel();
    this.crossing = null;
    if (this.flying.mode === 'up') {
      // Nobody at the controls: the ship goes down with its pilot.
      this.crash();
      return;
    }
    if (this.flying.mode === 'next') this.flying.arriveNow();
    if (this.aboard) {
      this.aboard = false;
      this.showAboard(false);
    }
    this.groundWork.leave();
    this.specialGround.each('leave');
    this.setChest();
    const outcome = this.lose({ x: this.chest.x, y: this.chest.y, z: this.chest.z });
    this.selected = 0;
    this.firing = false;
    this.swapLeft = 0;
    this.scene.setFiring(false);
    this.drawBodies();
    if (outcome === 'over') {
      this.over = true;
      this.endInput();
      this.saveNow();
      this.onRunOver();
      return;
    }
    this.onMessage('Crew member lost. The next one is stepping out of the lander.', true);
    const s = this.groundAt(this.lander.spawnPoint());
    this.player = new Player(s.x, s.y, s.z);
    this.faceAway();
    this.oxygen = new Oxygen();
    this.refreshKit();
    this.oxygen.refill();
    this.stepLag = 0;
    this.waiting = true;
    this.mule.lookAgain();
    this.saveNow();
  }

  /** Turns the view away from the lander (the way a crew member steps out), so it does not fill the screen. */
  private faceAway(): void {
    const dx = this.player.x - this.lander.at.x, dz = this.player.z - this.lander.at.z;
    // Forward is (−sin yaw, −cos yaw).
    this.yaw = dx === 0 && dz === 0 ? 0 : Math.atan2(-dx, -dz);
  }

  /** Frees the mouse and stops listening (the run is over, so the panel's buttons can be clicked). */
  private endInput(): void {
    this.input?.dispose();
    this.input = null;
    this.firing = false;
    this.scene.setFiring(false);
  }

  /** Puts the player on the ground at a point (stepping out of the lander), clear of rock where possible. */
  private placeAt(at: Vec3): void {
    const s = this.groundAt(at), pl = this.player;
    pl.x = s.x;
    pl.y = s.y;
    pl.z = s.z;
    pl.vx = pl.vy = pl.vz = 0;
    this.stepLag = 0;
    pl.unstick(this.stillSolid);
  }

  /** A point moved down or up onto the old ground surface. */
  private groundAt(at: Vec3): Vec3 {
    const h = this.planet?.heights.height(at.x, at.z);
    return { x: at.x, y: h ?? at.y, z: at.z };
  }

  /** Whether the player or the mule stands where a vent would grow back (procedural decor design, 6). */
  private readonly ventBlocked = (x: number, z: number): boolean => {
    const c = T.decor.vent.clear;
    return Math.hypot(this.player.x - x, this.player.z - z) < c + T.onFoot.radius || Math.hypot(this.mule.x - x, this.mule.z - z) < c + 3;
  };

  /**
   * A change of decor (a break, a move, a ground or base change; surface decor design, 4 and 11) has the mule look at
   * its ground again, whatever rests there settle again, and is saved. A box of more than DECOR_CELLS metre cells (a
   * base change reaches about ±170 m) tells the mule that its ground changed anywhere, without a list of every cell.
   */
  private watchDecor(): void {
    const f = this.scene.decor;
    if (!f) return;
    const base = f.onChange;
    f.onChange = (x0, z0, x1, z1) => {
      base(x0, z0, x1, z1);
      const i0 = Math.floor(x0), i1 = Math.floor(x1), k0 = Math.floor(z0), k1 = Math.floor(z1);
      if ((i1 - i0 + 1) * (k1 - k0 + 1) > DECOR_CELLS) this.mule.groundChanged();
      else {
        const at: { x: number; z: number }[] = [];
        for (let x = i0; x <= i1; x++) for (let z = k0; z <= k1; z++) at.push({ x, z });
        this.mule.groundChanged(at);
      }
      this.groundItems.groundChanged();
      this.scene.dig?.drops.groundChanged();
      this.dirty = true;
    };
  }

  /**
   * The weather each frame (day and night design, 6 and 7): the state now, the wind, the devils about, and the dust it
   * lays on the panels.
   */
  private stepWeather(dt: number, p: PlanetData): void {
    const type = typeOf(p), w = this.weatherNow;
    if (this.weather) this.weather.at(this.skyClock, w);
    else Object.assign(w, NO_WEATHER);
    // A world without weather keeps its steady breath of wind.
    const own = this.sim?.wind, gust = gustAt(this.clock);
    const g = own ? (own.push / T.flight.wind) * (own.steady ? 0.85 + 0.15 * gust : gust) : type.wind * (this.weather ? w.wind : 1) * gust;
    this.blow.x = type.windDir[0] * g;
    this.blow.z = type.windDir[1] * g;
    const D = T.weather.devils, at = this.player;
    this.devilCount = devilsNear(p.meta.seed, type.id, this.skyClock, w.devils, at.x, at.z, D.range, this.devils);
    if (dt <= 0) return;
    this.base.settleDust((dt * w.settle) / T.weather.dustFull);
    // Those round the base, wherever you are.
    const l = this.site?.marks[0] ?? this.lander.at, n = devilsNear(p.meta.seed, type.id, this.skyClock, w.devils, l.x, l.z, T.base.range + D.radius, this.baseDevils);
    for (let i = 0; i < n; i++) {
      const d = this.baseDevils[i];
      this.base.blowDust(d.x, d.z, D.radius, dt * D.clean * d.strength);
    }
  }

  /** The sun's share the panels get: its height and cover, the weather, and a little more in a solar storm. */
  private sunNow(): number {
    if (this.sunOverride !== null) return this.sunOverride;
    return (this.skyNow?.solar ?? 0) * (1 - this.weatherNow.loss) * (1 + T.space.solar.power * spaceNow(this.space, 'solar', this.skyClock));
  }

  /** Space weather, geysers and burying each frame (day and night design, 9). */
  private stepSpace(dt: number, p: PlanetData): void {
    // Radiation: out in the open only. Those waiting aboard lose theirs.
    const open = !this.aboard && !this.roofed && !this.air.room;
    const doses = this.crew.doses, e = doses[0]?.step(dt, Math.max(open ? spaceNow(this.space, 'solar', this.skyClock) : 0, this.specialGround.dose())) ?? null;
    for (let i = 1; i < doses.length; i++) doses[i].step(dt, 0);
    this.stepMeteors(dt, p);
    if (typeOf(p).id === 'ice') this.stepGeysers(dt, p);
    this.sinceBury += dt;
    if (this.sinceBury >= 1) {
      const share = (this.sinceBury * this.weatherNow.settle * (this.weatherNow.dust > 0.5 ? 1 : 0)) / T.space.bury.full;
      if (share > 0) this.groundItems.bury(share, (g) => !this.roofOver(p, g.x, g.y + 0.3, g.z));
      this.sinceBury = 0;
    }
    if (e) this.doseEvent(e);
  }

  private doseEvent(e: DoseEvent): void {
    if (e === 'half') this.onMessage('Radiation 50%: get under rock or into the lander', true);
    else if (e === 'high') this.onMessage('Radiation 75%: get under cover now', true);
    else if (e === 'limit') this.onMessage('Radiation past the limit: it will kill you unless you get under cover', true);
    else if (e === 'sick') this.onMessage('Radiation sickness: get under cover', true);
    else if (e === 'dying') this.onMessage('Radiation sickness: you will die within minutes out here', true);
    else if (e === 'safe') this.onMessage('Radiation back under the limit');
    else this.die();
  }

  /** Shooting stars, and now and then an impact near you, never near anything of yours. */
  private stepMeteors(dt: number, p: PlanetData): void {
    const M = T.space.meteors, v = this.scene.spaceView, f = this.falling;
    if (f) {
      f.left -= dt;
      if (f.left <= 0) {
        this.falling = null;
        // Looked at again: you may have run that way meanwhile.
        if (this.strikeClear(f.at.x, f.at.z) && this.scene.ready(f.at.x, f.at.z)) this.scene.impact(f.at, f.size);
      }
    }
    const k = spaceNow(this.space, 'meteors', this.skyClock);
    if (k <= 0) return;
    const seed = this.space.seed, streak = Math.floor(this.skyClock / M.streak), strike = Math.floor(this.skyClock / M.strike);
    if (streak !== this.lastStreak) {
      this.lastStreak = streak;
      // By day through air they are faint, and thick weather hides them.
      const seen = this.scene.starsSeen();
      if (hash3(seed, streak, 3511) < k && seen > 0.05) v?.shoot(this.scene.camera.position, 0.3 + 0.7 * seen);
    }
    if (strike === this.lastStrike) return;
    const first = this.lastStrike < 0;
    this.lastStrike = strike;
    if (first || hash3(seed, strike, 3517) >= k) return;
    for (let i = 0; i < 6; i++) {
      const a = hash3(seed + i, strike, 3527) * Math.PI * 2, r = M.range[0] + (M.range[1] - M.range[0]) * hash3(seed + i, strike, 3529);
      const x = this.player.x + Math.cos(a) * r, z = this.player.z + Math.sin(a) * r;
      if (!this.strikeClear(x, z) || !this.scene.ready(x, z)) continue;
      const y = groundBelow(this.worldSolid, x, z, p.heights.height(x, z) + 30, 60);
      if (!Number.isFinite(y)) continue;
      this.falling = { at: { x, y, z }, size: Math.round(M.size[0] + (M.size[1] - M.size[0]) * hash3(seed, strike, 3533)), left: M.falls };
      this.scene.meteor(this.falling.at, M.falls);
      return;
    }
  }

  /** Whether (x, z) is at least meteors.clear m from you, the lander, the mule, every body and every piece of the base. */
  private strikeClear(x: number, z: number): boolean {
    // Pieces are measured from their middles, so a big one's half and the crater's go on top.
    const M = T.space.meteors, far = (o: { x: number; z: number }) => Math.hypot(o.x - x, o.z - z) >= M.clear + M.size[1] + 10;
    const b = this.base, f = this.scene.decor;
    // Nor near a wreck not searched yet: its loot would go with its ground.
    if (f) for (const id of f.wreckIds()) if (!f.state.searched.has(id) && f.live(id) && f.locate(id) && !far({ x: f.arr[f.off + X], z: f.arr[f.off + Z] })) return false;
    return far(this.player) && far(this.lander.at) && far(this.mule) && this.crew.bodies.every(far) && b.modules.every(far) && b.hatches.every(far)
      && b.belts.every(far) && b.poles.every(far) && b.lamps.every(far) && b.lifts.every(far) && (!b.builder || far(b.builder)) && this.groundItems.items.every(far);
  }

  /** The ice moon's geysers: their plumes and frost for the scene, and the ice they leave. */
  private stepGeysers(dt: number, p: PlanetData): void {
    const G = T.space.geyser, f = this.scene.decor, pl = this.player, seed = this.space.seed, clock = this.skyClock;
    this.sinceGeysers += dt;
    if (f && this.sinceGeysers >= 2) {
      this.sinceGeysers = 0;
      const old = this.geysers.slice();
      this.geysers.length = 0;
      for (const id of f.ventsNear(pl.x, pl.z, G.range, this.ventIds)) {
        if (!f.locate(id)) continue;
        const x = f.arr[f.off + X], y = f.arr[f.off + Y], z = f.arr[f.off + Z];
        // A tapped vent gives its gas to the tap.
        if (this.base.modules.some((m) => m.kind === 'venttap' && Math.hypot(m.x - x, m.z - z) < T.decor.vent.snap)) continue;
        const was = old.find((g) => g.x === x && g.z === z);
        // One seen first in mid-eruption has left its ice already.
        this.geysers.push(was ?? { x, y, z, last: eruptionOf(seed, x, z, clock), id: '', erupts: NaN, white: 0, dist: 0 });
      }
      for (const g of this.geysers) g.dist = Math.hypot(g.x - pl.x, g.z - pl.z);
      this.geysers.sort((a, b) => a.dist - b.dist);
    }
    let n = 0;
    this.frost.length = 0;
    for (const g of this.geysers) {
      const k = geyserAt(seed, g.x, g.z, clock), e = eruptionOf(seed, g.x, g.z, clock);
      if (k > 0) {
        const o = this.plumes[n] ?? (this.plumes[n] = { x: 0, y: 0, z: 0, strength: 0 });
        o.x = g.x;
        o.y = g.y;
        o.z = g.z;
        o.strength = k;
        n++;
        if (e !== g.last && k >= 1) {
          g.last = e;
          if (g.dist <= G.dropRange) this.dropIce(g, e, p);
        }
      }
      if (e !== g.erupts) {
        g.erupts = e;
        g.id = `${g.x},${g.z},${e}`;
      }
      g.white = frostOf(seed, g.x, g.z, clock);
      if (g.white > 0 && this.frost.length < 4) this.frost.push(g);
    }
    this.plumeCount = n;
  }
  private plumeCount = 0;

  /** Loose water ice an eruption throws out round its vent, unless enough lies about already. */
  private dropIce(g: { x: number; y: number; z: number }, e: number, p: PlanetData): void {
    const G = T.space.geyser, lying = this.scene.dig?.drops.items;
    if (!lying) return;
    let near = 0;
    for (const d of lying) if (d.kind === 'block' && d.material === ICE && Math.hypot(d.x - g.x, d.z - g.z) < G.frost * 2) near++;
    if (near >= G.dropMost) return;
    const at: Vec3[] = [], list: Pickup[] = [];
    for (let i = 0; i < G.drops; i++) {
      const a = hash3(Math.round(g.x), e, 3541 + i) * Math.PI * 2, r = 3 + (G.frost - 5) * hash3(Math.round(g.z), e, 3547 + i);
      const x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r;
      if (!this.scene.ready(x, z)) continue;
      at.push({ x, y: Math.max(g.y, p.heights.height(x, z)) + 6, z });
      list.push({ kind: 'block', material: ICE, slot: 0, tonnes: 0 });
    }
    if (list.length && this.scene.putDrops(list, at)) this.dirty = true;
  }

  /** Draws the space weather, after the camera. */
  private drawSpace(dt: number): void {
    const p = this.planet, now = this.skyNow;
    if (!p || !now) return;
    const light = Math.min(1, Math.max(now.night, Math.max(0, Math.min(1, now.suns[0].height * 6)) * (1 - now.suns[0].covered)));
    this.scene.spaceView?.update(dt, this.plumes, this.plumeCount, this.frost, light, this.frostGround, this.scene.pictureHeight);
  }
  private readonly frostGround = (x: number, z: number, y: number): number => {
    const g = this.scene.ready(x, z) ? groundBelow(this.worldSolid, x, z, y + 8, 20) : NaN;
    return Number.isFinite(g) ? g : this.planet?.heights.height(x, z) ?? NaN;
  };

  /** The wind at a point, m/s²: the wind and the swirl of any dust devil it stands in, into `out`. */
  private windAt(x: number, z: number, out: { x: number; z: number }): void {
    const D = T.weather.devils;
    out.x = this.blow.x;
    out.z = this.blow.z;
    for (let i = 0; i < this.devilCount; i++) {
      const d = this.devils[i], dx = x - d.x, dz = z - d.z, r = Math.hypot(dx, dz);
      if (r >= D.radius || r < 1e-3) continue;
      const k = (D.push * d.strength * (1 - r / D.radius)) / r;
      // Round it, and a little inward.
      out.x += (-dz - dx * 0.3) * k;
      out.z += (dx - dz * 0.3) * k;
    }
  }

  /** Whether rock (or ground not loaded: unknown counts as solid) stands anywhere straight above a point. */
  private roofOver(p: PlanetData, x: number, y: number, z: number): boolean {
    const R = O.roofRay, up = Math.max(R.min, p.heights.height(x, z) - y + R.above);
    for (let t = R.step; t <= up + 1e-9; t += R.step) if (!(this.stillSolid(x, y + t, z) <= 0)) return true;
    return false;
  }

  /** Beside the mule lying on its side, on foot. */
  private byTippedMule(): boolean {
    const m = this.mule, pl = this.player;
    return !this.aboard && m.tipped !== 0 && Math.hypot(m.x - pl.x, m.y - pl.y, m.z - pl.z) <= T.weather.rightReach;
  }

  /** The dusty row looked at within reach on foot, or null. */
  private dustyNow(dir: Vec3): number | null {
    if (this.aboard) return null;
    const r = T.weather.wipeReach;
    return dustyLooked(this.base, this.eye, dir, this.scene.dig?.aim(this.eye, dir, r)?.dist ?? Infinity);
  }

  /** The forecast page's lines, worked out again every few seconds. */
  private forecastLinesNow(): readonly ScreenLine[] {
    const sys = this.skySys;
    if (!sys) return [];
    if (this.clock - this.lastForecastAt >= 5 || this.clock < this.lastForecastAt) {
      this.lastForecastAt = this.clock;
      this.forecastPage = forecastLines(this.weather, sys, this.skyClock, MAX_SCREEN_LINES, this.space);
    }
    return this.forecastPage;
  }

  /** Once the ground is loaded: out of any rock, or back to the lander when there is no room. */
  private settle(): void {
    if (this.player.unstick(this.stillSolid) !== 'stuck') return;
    this.placeAt(this.lander.spawnPoint());
  }

  // ---------- flying (flight design, part 1) ----------

  /** The ship's solid world: all that stands still but the ship itself. */
  private readonly flySolid: Solidity = (x, y, z) =>
    (this.shape.solid(x, y, z, 'ship') || this.scene.decor?.solidAt(x, y, z) || this.specialGround.solid(x, y, z) ? 1 : (this.scene.dig?.solidAt(x, y, z) ?? NaN));

  /** What stands under a point at height y, looked for 45 m down and past that the land as it was made; from very high, all there is. */
  private flyGround(x: number, z: number, y: number): number {
    // No planet yet: the ship made with the session itself.
    if (!this.planet) return 0;
    const h = this.planet.heights.height(x, z);
    if (!this.scene.ready(x, z)) return h;
    const top = y > 5000 ? h + 60 : y + 0.5, deep = y > 5000 ? 120 : 45, g = groundBelow(this.flySolid, x, z, top, deep);
    if (Number.isNaN(g)) return top;
    return Number.isFinite(g) ? g : Math.min(h, top - deep);
  }

  private makeFlyHost(): FlyingHost {
    const self = this;
    return {
      wind: { x: 0, z: 0 },
      get gravity() {
        return self.planet ? typeOf(self.planet).gravity : 1;
      },
      get air() {
        return self.weather !== null;
      },
      get size() {
        return self.planet?.meta.size ?? 1;
      },
      solid: (x, y, z) => this.flySolid(x, y, z),
      ground: (x, z, y) => this.flyGround(x, z, y),
      cargoKg: () => this.sim?.cargoKg ?? this.lander.hold.kg(), help: () => this.sim?.help ?? tradeOf(this.crew.you?.id, 'pilot', 0),
      dead: () => !!this.sim?.dead || (!this.sim && !!this.specialGround?.fault()?.dead),
      clear: (x, z) => !this.shape.covers(x, z, this.ship.spec.footOut + 2) && (this.aboard || Math.hypot(this.player.x - x, this.player.z - z) > 9) && Math.hypot(this.mule.x - x, this.mule.z - z) > 6,
      say: (text, warn) => this.onMessage(text, warn),
      tookOff: () => this.tookOff(),
      landed: (t, onMark, bends) => this.landed(t, onMark, bends),
      // Away or lost, its autopilot's work is done: a new way down begins in your hands.
      wrecked: (t) => {
        this.autoOff();
        if (this.sim) return this.sim.crashed(t);
        this.crash(t);
      },
      away: () => {
        this.autoOff();
        if (this.sim) return this.sim.away();
        this.leavePlanet();
      },
      arrived: () => {
        this.standShip();
        this.onMessage(`${this.ship.spec.name}: down`);
        this.saveNow();
      },
    };
  }

  private makeWorkHost(): GroundHost {
    const self = this;
    return {
      get contracts() { return self.contracts; }, get planet() { return self.planet; }, get ores() { return self.ores; }, get base() { return self.base; }, get mule() { return self.mule; }, get player() { return self.player; },
      muleOut: () => !this.muleAboard && this.muleReady && this.mule.tipped === 0,
      walking: () => !this.aboard && !this.over,
      shuttle: () => (this.lander.here && this.flying.mode === 'ground' ? this.lander.at : null),
      solid: (x, y, z) => this.stillSolid(x, y, z), ground: (x, z, y) => this.flyGround(x, z, y),
      level: (x, z) => groundBelow(this.worldSolid, x, z, this.heightNow(x, z) + 6, 14),
      ready: (x, z) => this.scene.ready(x, z), gravity: () => (this.planet ? typeOf(this.planet).gravity : 1),
      aboard: () => [this.stores, this.station], here: () => [this.lander.hold, this.mule.cargo, this.bag()],
      time: () => this.time, say: (text, warn) => this.onMessage(text, warn), save: () => this.saveNow(),
    };
  }

  private sinceLook = 0;
  private readonly inWay: number[] = [];
  /** Where a house or a reactor of special work stands, no boulder does. */
  private clearWork(dt: number): void {
    const f = this.scene.decor;
    if (!f || (this.sinceLook += dt) < 0.5) return;
    this.sinceLook = 0;
    this.specialGround.clear((x, z, r) => {
      if (![[-r, -r], [r, -r], [-r, r], [r, r]].every(([a, b]) => f.indexedAt(x + a, z + b))) return false;
      for (const id of f.near(x, z, r, this.inWay).slice()) if (f.live(id)) f.breakGroup(f.groupOf(id));
      return true;
    });
  }
  /** What special work on the ground sees of the game (special contracts design). */
  private makeActHost(): ConstructorParameters<typeof SpecialGround>[0] {
    const self = this, env = { gravity: 1, wind: { x: 0, z: 0 }, roofed: true };
    return {
      get special() { return self.special; }, get planet() { return self.planet; }, get player() { return self.player; }, get base() { return self.base; }, get memory() { return self.memory; }, get ores() { return self.ores; },
      get env() {
        env.gravity = self.planet ? typeOf(self.planet).gravity : 1;
        return env;
      },
      walking: () => !this.aboard && !this.over, aboard: () => this.aboard, shuttle: () => (this.lander.here && this.flying.mode === 'ground' ? this.lander.at : null),
      flight: () => {
        const f = this.flying.flight;
        return this.flying.up ? { x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, tilt: f.tilt() } : null;
      },
      ship: () => this.fleet.flying.n,
      solid: (x, y, z) => this.stillSolid(x, y, z), ground: (x, z, y) => this.flyGround(x, z, y), height: (x, z) => this.planet?.heights.height(x, z) ?? 0, ready: (x, z) => this.scene.ready(x, z),
      time: () => this.time, held: () => !this.aboard && !!this.input?.frameHeld().has('board'), here: () => [this.lander.hold, this.mule.cargo, this.bag()],
      say: (text, warn) => this.onMessage(text, warn), save: () => this.saveNow(), hurt: (why) => this.hurtYou(why), blownUp: () => this.blownUp(), pay: (cr) => {
        this.market.money += cr;
      },
      end: (j, won, share) => this.run.end(j, won, share),
    };
  }
  /** The asteroid breaks under you: the shuttle goes with it, and whoever was there. */
  private blownUp(): void {
    if (this.over || this.flying.mode === 'away') return;
    this.onMessage('The asteroid breaks apart', true);
    if (this.flying.mode !== 'up') this.flying.flight.rest(this.lander.at, this.lander.yaw);
    this.fade.cancel();
    this.crossing = null;
    this.aboard = true;
    this.crash();
  }

  /** The view is from outside the ship while you sit in it. */
  private outsideView(): boolean {
    return this.aboard && (this.flying.up ? this.flying.outside : this.peek);
  }

  /** P or O at the shuttle's controls: its autopilot takes it, changes its way, or at the same key again lets it go. */
  private askAuto(mode: PilotMode): void {
    if (!this.aboard || this.fade.busy() || this.over) return;
    const f = this.flying, s = this.ship;
    if (f.mode !== 'ground' && f.mode !== 'up') return;
    if (!s.parts.autopilot) return this.onMessage(`An autopilot for this shuttle is sold at the station: ${credits(partCost(s.id, 'autopilot', 0)!)}`);
    if (this.auto?.mode === mode) return this.autoOff('Autopilot off: you fly');
    if (this.auto) this.auto.mode = mode;
    else {
      if (f.mode === 'ground') {
        if (s.bent >= 0) return this.onMessage('A leg is bent: mend it before you take off', true);
        if (f.short) return this.onMessage('There is not enough fuel to get away', true);
      }
      this.auto = new ShuttlePilot(mode, s, this.flyHost);
      // What is held now is no wish to fly it by hand.
      this.autoHeld = true;
    }
    this.onMessage(`Autopilot: ${mode === 'fast' ? 'fast' : 'saving fuel'}, ${this.auto.goal ? 'down to your place' : 'up to the mothership'}`);
  }

  private autoOff(say = ''): void {
    this.auto = null;
    if (say) this.onMessage(say);
  }

  /** The keys the ship flies by: yours, or its autopilot's until you touch one that flies. */
  private autoKeys(k: FlightInput): Readonly<FlightInput> {
    const a = this.auto, f = this.flying;
    if (!a) return k;
    const touched = k.engine || !!k.forward || !!k.right || !!k.left;
    if (!touched) this.autoHeld = false;
    // Out of the seat, or down, or away: its work is done.
    if (!this.aboard || (f.mode !== 'ground' && f.mode !== 'up') || (f.mode === 'ground' && (a.goal || f.flight.fuel <= 0))) this.autoOff();
    else if (touched && !this.autoHeld) this.autoOff('Autopilot off: you fly');
    return this.auto ? a.fly(f.flight, this.ship, this.flyHost) : k;
  }
  private auto: ShuttlePilot | null = null;
  private autoHeld = false;

  private stepFlight(dt: number): void {
    if (this.sim?.still) return;
    const f = this.flying, k = this.flyKeys, held = this.input?.frameHeld() ?? NO_KEYS, pl = this.player;
    const seated = this.aboard && !this.fade.busy() && !this.focusOn;
    k.engine = held.has('jump');
    k.forward = (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0);
    k.right = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    k.left = (held.has('hands') ? 1 : 0) - (held.has('board') ? 1 : 0);
    if (f.up) this.windAt(f.flight.x, f.flight.z, this.flyHost.wind);
    // A ship that is being tested has something wrong with it (special contracts design).
    const odd = this.sim || !f.up ? null : this.specialGround.fault();
    if (odd?.push) this.flyHost.wind.x += odd.push / T.flight.wind;
    if (odd?.leak) f.flight.fuel = Math.max(0.12, f.flight.fuel - odd.leak * dt);
    const flown = this.autoKeys(k), keys = odd ? { ...flown, right: odd.swapped ? -flown.right : flown.right, left: Math.max(-1, Math.min(1, flown.left + (odd.turn ?? 0))) } : flown;
    const cut = (this.sim?.coughs || odd?.coughs) && f.up && coughAt(this.clock);
    f.step(dt, cut ? { ...keys, engine: false } : keys, seated || (this.auto !== null && this.aboard));
    this.lander.here = f.here;
    if (f.up) this.followShip();
    if (this.aboard || !held.has('board') || !f.atLeg(pl)) return;
    this.dirty = true;
    if (!f.mend(dt)) return;
    if (this.landerModel) setLegs(this.landerModel, -1);
    this.onMessage(`The leg is straight again. ${this.ship.kits} repair kits left`);
    this.saveNow();
  }

  /** You and the lander's place go where the ship goes. */
  private followShip(): void {
    const f = this.flying.flight, pl = this.player;
    pl.x = f.x;
    pl.y = f.y + 1.5;
    pl.z = f.z;
    pl.vx = pl.vy = pl.vz = 0;
    this.lander.moveTo(f.x, f.y, f.z, f.yaw);
  }

  /** The ship stands where its state says: the base knows it again, and its port looks for its ground. */
  private standShip(): void {
    const s = this.ship;
    this.lander.moveTo(s.at.x, s.at.y, s.at.z, s.yaw);
    this.lander.here = true;
    if (this.landerModel) setLegs(this.landerModel, s.bent);
    this.arriveAt(s.at.x, s.at.z);
    this.base.setPort(null);
    this.base.setLander({ ...s.at }, s.yaw, s.id);
    this.followShape();
  }

  private tookOff(): void {
    if (this.sim) return this.showAboard(true);
    const at = this.ship.at, R = T.base.range, b = this.base, marks = this.site!.marks;
    // The place a base's first lander stood is marked: something is built within reach of here and of no other mark.
    const mine = (o: { x: number; z: number }) => Math.hypot(o.x - at.x, o.z - at.z) <= R && !marks.some((m) => Math.hypot(o.x - m.x, o.z - m.z) <= R);
    if ((b.builder && mine(b.builder)) || b.modules.some(mine) || b.hatches.some(mine) || b.belts.some(mine) || b.lifts.some(mine)) marks.push({ ...at, yaw: this.ship.yaw });
    this.syncMarks();
    this.shipSite = null;
    this.closePort();
    this.groundWork.leave();
    this.specialGround.each('leave');
    this.lander.here = false;
    b.setPort(null);
    b.sending.clear();
    b.setLander(null);
    this.followShape();
    const rig = this.landerModel?.getObjectByName('loadingPortRig');
    if (rig) rig.visible = false;
    // Nothing is left here: the mule comes along. Else it stays with the base.
    if (siteEmpty(this.site!)) this.loadMule();
    else if (this.mule.mode === 'follow') {
      this.mule.toggle();
      this.onMessage('The mule waits here');
    }
    this.chase.yaw = 0;
    this.onStores(false);
    this.showAboard(true);
    this.saveNow();
  }

  /** Down on its feet; `bends`: a leg that was whole is bent now. */
  private landed(t: Touch, onMark: boolean, bends: boolean): void {
    if (this.sim) {
      this.peek = this.flying.outside;
      this.simLegs(this.ship.bent);
      this.showAboard(true);
      return this.sim.landed(t);
    }
    // The view stays as it was in the air.
    this.peek = this.flying.outside;
    const brought = this.muleAboard;
    this.standShip();
    this.showAboard(true);
    // The base has its mule already: those you bought are there to change it for.
    const inShip = SOLD_MULES.filter((m) => this.mules[m] > 0).map((m) => MULES[m].name);
    if (!brought && inShip.length) this.onMessage(`In the ship: ${inShip.join(' and ')}. Change mules on the mule's tab, with it by the ship`);
    this.memory.add('did.land', 1, this.time);
    eat(this.memory, 'world', this.time);
    const spare = [this.lander.hold, this.lander.locker].some((c) => c.stacks.some((s) => s.item.kind === 'item' && s.item.id.startsWith('breath')));
    this.laws.landed({ hurt: !!this.crew.you?.hurt, spare }, this.time);
    if (this.planetId && !isRock(this.planetId)) this.sawWorld(this.planetId);
    this.specialGround.landed(bends);
    // Owed as it happens, once for each leg bent: mending it, or a ship renewed, takes nothing back (flight office design).
    const s = this.fleet.flying;
    if (bends && this.office.damaged(s.n, `${SHIPS[s.id].name}: a bent leg`, legCharge(s.id))) this.onMessage(`The ${SHIPS[s.id].name} is rented: mending its leg is paid with the next flight`, true);
    if (t.verdict === 'hard') this.onMessage('Hard landing: a leg is bent. Step out and hold E at it to mend it', true);
    else this.onMessage(onMark ? 'Landed on the mark: the loading port meets your belts' : 'Landed');
    this.saveNow();
  }

  /**
   * The ship breaks up where it is (flight design, "Touching down"): what it carried lies round it, the rest stays in the
   * wreck. The pilot dies, always, and no other lander comes by itself: the next of the crew is aboard her, and goes down in
   * another one if she has it, or fetches one at the station.
   */
  private crash(t?: Touch): void {
    // A rented one's wreck is owed now, while it is still rented and the one that flies (flight office design).
    const lost = this.fleet.flying;
    this.office.damaged(lost.n, `${SHIPS[lost.id].name}: wrecked`, wreckCharge(lost.id, lost.parts));
    // The lost ship's fuel is lost with it.
    this.ship.fuel = 0;
    const f = this.flying.flight, x = f.x, z = f.z, y = this.flyGround(x, z, f.y), cargo = new Cargo(Infinity);
    this.lander.hold.moveInto(cargo, true);
    this.lander.locker.moveInto(cargo, true);
    this.spill(cargo, x, z);
    this.ship.wrecks.push({ x, y, z, yaw: f.yaw, cargo, ship: this.ship.id });
    this.groundWork.thrownOut(x, z);
    this.specialGround.each('crashed');
    this.memory.add('did.wreck', 1, this.time);
    this.base.setWrecks(this.ship.wrecks);
    this.base.setLander(null);
    this.base.setPort(null);
    this.flightScene?.setWrecks(this.ship.wrecks);
    this.lander = new Lander({ x, y, z });
    this.lander.here = false;
    if (this.landerModel) setLegs(this.landerModel, -1);
    this.shipAir = ShipAir.full();
    this.packsStale = true;
    // Out behind the wreck, where the hatch was.
    const out = { x: x + Math.sin(f.yaw) * 5, y, z: z + Math.cos(f.yaw) * 5 };
    out.y = this.flyGround(out.x, out.z, 1e4);
    const how = t ? `${t.down.toFixed(1)} m/s down, ${t.side.toFixed(1)} sideways, tilted ${Math.round(t.tilt)}°, on ground sloping ${Math.round(t.slope)}°` : '';
    const dead = this.crew.you, spare = this.spareShuttle();
    const outcome = this.lose({ x: out.x, y: out.y + CHEST, z: out.z });
    this.selected = 0;
    this.drawBodies();
    if (outcome === 'over') {
      this.aboard = false;
      this.showAboard(false);
      this.over = true;
      this.endInput();
      this.saveNow();
      this.onRunOver();
      return;
    }
    this.oxygen = new Oxygen();
    this.refreshKit();
    this.oxygen.refill();
    this.followShape();
    const who = (m: Member | null) => (m ? nameOf(m.id) : 'The pilot');
    this.deadNote = `The lander is lost${how ? `: ${how}` : ''}. ${who(dead)} died in it. ${spare ? `${who(this.crew.you)} goes down next, in your ${spare}` : 'There is no other lander aboard: fly to the station for one'}.`;
    this.flying.awayAgain();
  }
  private deadNote: string | null = null;

  /** Blocks and ore thrown out round a wreck, as many as may lie about; what is left stays in `cargo`. */
  private spill(cargo: Cargo, x: number, z: number): void {
    let n = 0;
    for (let i = 0; i < cargo.stacks.length && n < SPILL;) {
      const list = cargo.stacks[i].item.kind === 'item' ? [] : loadPickups(cargo, i, Math.min(cargo.stacks[i].count, SPILL - n));
      const at = list.map((_, k) => {
        const a = (n + k) * 2.399, r = 3.5 + 0.75 * Math.sqrt(n + k), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        return { x: px, y: this.flyGround(px, pz, 1e4) + 1, z: pz };
      });
      if (!list.length || !this.scene.putDrops(list, at)) {
        i++;
        continue;
      }
      const all = list.length >= cargo.stacks[i].count;
      cargo.takeAt(i, list.length);
      n += list.length;
      if (!all) i++;
    }
  }

  /** The wreck within reach, or −1. */
  private shipWreckNear(): number {
    const pl = this.player;
    return this.ship.wrecks.findIndex((w) => Math.hypot(w.x - pl.x, w.z - pl.z) <= T.flight.wreckReach && Math.abs(w.y - pl.y) < 4);
  }

  /** What a wreck holds goes into your backpack and a mule near by, as it fits; one with nothing left is cleared away, and its place is free. */
  private searchShipWreck(i: number): void {
    this.groundWork.found(this.ship.wrecks[i].job);
    const from = this.ship.wrecks[i].cargo;
    let moved = from.moveInto(this.bag(), true).moved;
    const mule = this.muleIfNear();
    if (mule) moved += from.moveInto(mule, true).moved;
    const left = from.stacks.reduce((n, s) => n + s.count, 0);
    this.storesChanged(true);
    if (!left) {
      this.ship.wrecks.splice(i, 1);
      this.base.setWrecks(this.ship.wrecks);
      this.flightScene?.setWrecks(this.ship.wrecks);
      this.followShape();
      this.onMessage(moved ? `Took ${moved} things from the wreck. It is empty: you cleared it away` : 'The wreck is empty: you cleared it away');
      this.saveNow();
      return;
    }
    this.onMessage(moved ? `Took ${moved} things from the wreck, ${left} are left` : `No room for the ${left} things in the wreck: bring the mule`, !moved);
  }

  /** The prompt beside a bent leg. */
  private mendLine(): string | null {
    const f = this.flying;
    if (this.podNear()) return 'E: take the fuel';
    if (this.aboard || !f.atLeg(this.player)) return null;
    return `Hold E: mend the leg · ${Math.ceil(f.mendSeconds() - this.ship.mended)} s${this.ship.kits ? '' : ' (no repair kit left: slower)'}`;
  }

  private podNear(): boolean {
    const p = this.ship.pod, pl = this.player;
    return !this.aboard && !!p && Math.hypot(p.x - pl.x, p.z - pl.z) <= T.flight.podReach && Math.abs(this.heightNow(p.x, p.z) - pl.y) < 6;
  }

  /** What is said in the seat while the ship can't get away. */
  private callLine(): string | null {
    const s = this.ship;
    if (!this.aboard || !this.flying.short) return null;
    if (s.relief !== null) return `Fuel comes in ${s.relief > 60 ? `${Math.ceil(s.relief / 60)} min` : `${Math.ceil(s.relief)} s`}`;
    return s.pod ? 'The fuel is down: fetch it' : 'Too little fuel to get away · F: call the mothership for some';
  }

  private readonly hosed = (id: number): number | null => (this.hoseFrom()?.id === id ? this.flying.flight.fuel : null);

  /** The fuel maker whose hose reaches the standing ship: the nearest, or null. */
  private hoseFrom(): Base['modules'][number] | null {
    const at = this.lander.at, R = T.fuelMaker.reach;
    let best: Base['modules'][number] | null = null, d: number = R;
    if (this.flying.mode === 'ground' && this.lander.here) {
      for (const m of this.base.modules) {
        if (m.kind !== 'fuelmaker') continue;
        const k = Math.hypot(m.x - at.x, m.z - at.z);
        if (k <= d) {
          d = k;
          best = m;
        }
      }
    }
    return best;
  }

  /** A fuel maker in reach fills the ship (flight design, part 4), and the hose is drawn; the fuel sent lies where it came down. */
  private stepFuel(dt: number): void {
    const F = T.fuelMaker, b = this.base, m = this.hoseFrom(), f = this.flying, l = this.lander.at, tank = shipTankKg(this.ship.spec), p = this.ship.pod;
    if (m && f.flight.fuel < 1 && b.shipFuel > 0) {
      const kg = Math.min(F.kgPerS * dt, b.shipFuel, (1 - f.flight.fuel) * tank);
      b.shipFuel -= kg;
      f.refuel(kg / tank);
      if (f.flight.fuel >= 1) this.onMessage("The ship's tank is full");
    }
    if (this.aboard && this.ship.carried) {
      f.pour();
      this.saveNow();
    }
    if (m) {
      const c = Math.cos(m.yaw), s = Math.sin(m.yaw), out = MODULES.fuelmaker.half.x, a = this.hoseA, e = this.hoseB;
      a.x = m.x + c * out;
      a.y = m.y + 0.7;
      a.z = m.z - s * out;
      const d = Math.max(0.1, Math.hypot(a.x - l.x, a.z - l.z));
      const r = this.ship.spec.shape.pipe[0] + 0.15;
      e.x = l.x + ((a.x - l.x) / d) * r;
      e.y = l.y + this.ship.spec.shape.pipe[1];
      e.z = l.z + ((a.z - l.z) / d) * r;
      this.flightScene?.setHose(a, e);
    } else this.flightScene?.setHose(null, null);
    const q = this.podAt;
    if (p) {
      q.x = p.x;
      q.z = p.z;
      q.y = this.flyGround(p.x, p.z, 1e4);
    }
    this.flightScene?.setPod(p ? q : null);
  }
  private readonly hoseA = { x: 0, y: 0, z: 0 };
  private readonly hoseB = { x: 0, y: 0, z: 0 };
  private readonly podAt = { x: 0, y: 0, z: 0 };

  /** Renumbers the ore that goes where the ship goes, from one list of ores to another. */
  private numberOres(from: readonly string[], to: readonly string[]): void {
    renumber(this.lander.hold, from, to);
    renumber(this.lander.locker, from, to);
    for (const k of this.crew.kits) renumberKit(k, from, to);
  }

  /** The ship is away: it docks, and what it carried goes into the stores. The planet stays open below, held still. */
  private leavePlanet(): void {
    const docked = !this.deadNote;
    this.groundWork.docked();
    if (docked) this.specialGround.each('docked');
    this.choosing = true;
    this.aboard = true;
    this.lander.here = false;
    this.scene.setHeld(true);
    this.breathing.stop();
    this.engineSound.set(0, true);
    this.numberOres(this.ores, STORE_ORES);
    const kg = this.lander.hold.kg(), { left } = this.lander.hold.moveInto(this.stores, true), kept = this.lander.hold.kg();
    // Her air, her power and her fuel.
    this.shipAir = ShipAir.full();
    this.oxygen.refill();
    this.gear.reserveKWh = G.reserveKWh;
    if (this.landerModel) setLegs(this.landerModel, -1);
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
    // The shuttle is back aboard her.
    this.topUp();
    const full = `The air is full; the tank is ${Math.round(this.ship.fuel * 100)}%`;
    this.saveNow();
    this.onMothership(this.deadNote ?? (left ? `${formatMass(kg - kept)} came aboard. Her hold is full: ${formatMass(kept)} stay in the shuttle` : kg > 0 ? `${formatMass(kg)} came aboard from the hold. ${full}` : full), docked);
    this.deadNote = null;
  }

  /** The place was chosen, on the planet still open below: down you go. */
  comeDown(x: number, z: number): void {
    if (!this.choosing || !this.planet) return;
    const no = this.descentRefusal(this.flyHost.gravity);
    // Still aboard, the place still to be chosen.
    if (no) return this.onMothership(no, false);
    this.choosing = false;
    this.numberOres(STORE_ORES, this.ores);
    this.scene.setHeld(false);
    this.chase.yaw = 0;
    this.chase.pitch = -0.25;
    this.seatLook = { yaw: 0, pitch: 0 };
    this.kitChanged();
    this.autoOff();
    this.flying.descend(x, z);
    this.nearestSite(x, z);
    this.followShip();
    this.showAboard(true);
    this.saveNow();
    this.input?.lock();
  }

  /**
   * Why the shuttle can't go down on a world of `gravity`, or null (leasing design): it needs the fuel a careful way down
   * takes, from the lander tanks when its own is short.
   */
  descentRefusal(gravity: number): string | null {
    if (this.noLander) return 'There is no lander aboard: fly to the station for one';
    if (this.voyage.mode === 'orbit' && this.voyage.at.broken) return 'There is nothing left of it to land on';
    const need = (): number => fuelToLand(this.ship.spec, gravity, this.lander.hold.kg());
    if (this.ship.fuel >= need()) return null;
    this.topUp();
    this.saveNow();
    if (this.ship.fuel >= need()) return null;
    return `The shuttle’s tank is ${this.ship.fuel < 0.005 ? 'empty' : 'too low to land'}: buy lander tanks at the flight office`;
  }

  /** What the map shows of this planet. */
  placesHere(): DescentPlaces {
    return { sites: this.sites.filter((s) => !siteEmpty(s)).map(siteInfo), wrecks: this.ship.wrecks.filter((w) => !w.job), work: this.workPlaces(this.planet!) };
  }
  /** The marked places of the work on a world, and where to come down by each; `ground`: what is there, for one not open. */
  workPlaces(p: PlanetData, ground?: GroundRecord | null): WorkPlace[] {
    if (ground !== undefined && [markPlaces(this.contracts, p, awayFrom(ground)), markSpecials(this.special, p, awayFrom(ground), this.contracts.jobs.flatMap((j) => (j.at && j.world === p.meta.id ? [j.at] : [])))].some(Boolean)) this.saveNow();
    return [...this.contracts.on(p.meta.id).filter((j) => j.at && (j.work.kind === 'miner' ? j.miner === 'waits' : !j.done)).map((j) => ({ ...j.at!, name: jobName(j), land: landingBy(p, j.at!) })), ...specialPlaces(this.special, this.memory, p)];
  }

  // ---------- the bases of a planet (flight design, part 2) ----------

  /** A place with nothing on it, its mule still in the ship. */
  private blankSite(): Site {
    const base = new Base();
    // It builds with what the journey has.
    base.kit = noMachines();
    base.gifts = false;
    const s: Site = { base, mule: new Mule(0, -1e5, 0), bodies: [], marks: [], at: this.time, json: null, view: null };
    this.fitSite(s);
    return s;
  }
  /** The journey's machines, and its jets, are there at every base. */
  private fitSite(k: Site): void {
    k.base.stock = this.stock;
    k.mule.jets.tier = Math.max(k.mule.jets.tier, this.jets);
  }

  /** A site's models and its machines' working. All are in the scene from the start: going from one base to another makes nothing. */
  private siteView(k: Site): SiteView {
    const s = this.scene, mats = this.mats!, add = (o: THREE.Object3D, key: string) => s.addObject(o, key), detach = (o: THREE.Object3D) => s.detachObject(o);
    const v: SiteView = {
      baseView: new BaseView(add, detach, mats), beltView: new BeltView(add, detach, mats), builderView: new BuilderView(add, detach, mats),
      muleModel: buildMule(k.mule.kind), arms: new BaseArms(this.ores), yardWork: new YardWork(), cages: new Map(), snapped: new Set(), shape: k.base.shape(),
    };
    s.addObject(v.muleModel.root, 'mule');
    v.baseView.sync(k.base, false);
    v.beltView.sync(k.base);
    v.builderView.sync(k.base.builder);
    k.base.setWrecks(this.ship.wrecks);
    k.base.ventGas = (x, z) => !s.decor?.state.ventStopped(x, z, T.decor.vent.snap);
    return v;
  }

  private siteWarmed(v: SiteView): void {
    v.baseView.warmed();
    v.beltView.warmed();
    v.builderView.warmed();
  }

  private dropView(k: Site): void {
    const v = k.view;
    if (!v) return;
    v.baseView.dispose();
    v.beltView.dispose();
    v.builderView.dispose();
    this.scene.removeObject(v.muleModel.root);
    k.view = null;
  }

  /** Puts a site's parts into the fields the game works on. */
  private useSite(k: Site): void {
    this.site = k;
    this.base = k.base;
    this.mule = k.mule;
    this.crew.bodies = k.bodies;
    k.base.marks = k.marks;
    const v = k.view;
    if (v) {
      this.baseView = v.baseView;
      this.beltView = v.beltView;
      this.builderView = v.builderView;
      this.muleModel = v.muleModel;
      this.arms = v.arms;
      this.yardWork = v.yardWork;
      this.cages = v.cages;
      this.snapped = v.snapped;
      this.shape = v.shape;
    }
    this.muleDrawn.x = NaN;
    this.muleDrawn.kg = -1;
    this.mule.cargo.extraKg = this.crew.muleKg();
  }

  /** Goes over to another base of this planet: the one left stops where it is, and catches up when you are back (flight design, part 3). */
  private enterSite(k: Site): void {
    const old = this.site;
    if (k === old) return;
    this.closeBuild();
    this.closePiece();
    this.closePort();
    if (this.liftOpen !== null) this.closeLift();
    this.crossing = null;
    if (old) {
      this.arms?.keepRiders(this.base);
      // On foot the mule at your side stays yours, and the one here goes with the base you left.
      if (!this.aboard && !this.muleAboard && Math.hypot(this.mule.x - this.player.x, this.mule.z - this.player.z) < 60) {
        [old.mule, k.mule] = [k.mule, old.mule];
        if (old.view && k.view) [old.view.muleModel, k.view.muleModel] = [k.view.muleModel, old.view.muleModel];
        // Bodies ride on the mule they were loaded on.
        const mine = old.bodies.filter((b) => b.onMule), theirs = k.bodies.filter((b) => b.onMule);
        old.bodies = [...old.bodies.filter((b) => !b.onMule), ...theirs];
        k.bodies = [...k.bodies.filter((b) => !b.onMule), ...mine];
      }
      old.at = this.caughtUp ? this.time : old.at;
      old.json = encodeSite(old);
      if (siteEmpty(old) && old !== this.shipSite) {
        if (old.mule.kind !== 'machine') this.mules[old.mule.kind]++;
        this.dropView(old);
        this.sites.splice(this.sites.indexOf(old), 1);
      }
    }
    if (!k.view) {
      k.view = this.siteView(k);
      this.siteWarmed(k.view);
    }
    if (!siteEmpty(k)) this.muleAboard = muleShipped(k);
    k.base.setWrecks(this.ship.wrecks);
    this.useSite(k);
    this.caughtUp = this.time - k.at < 1;
    this.syncMarks();
    this.muleReady = this.muleWasStuck = this.muleWasParked = false;
    this.muleWasTipped = null;
    this.mule.lookAgain();
    this.muleGround?.setShape(this.muleCovers);
    this.roomsDirty = true;
    this.roomsBaseRev = -1;
    this.cells = null;
    this.liftButtonsRev = this.screensRev = this.screensBaseRev = -1;
    this.sinceLiftButtons = this.sinceBaseScreens = Infinity;
    this.screenAimed = null;
    this.hideAim();
    this.aimLast.rev = -1;
    this.lampLight.reset();
    this.groundItems.groundChanged();
    this.moving.setArms([]);
    this.drawMule();
    this.drawArms();
    this.drawBodies();
  }

  /** The bases' marks, all together, for the ship. */
  private syncMarks(): void {
    this.ship.marks = this.sites.flatMap((s) => s.marks);
  }

  private baseReaches(at: { x: number; z: number }): boolean {
    return !!this.site && (siteEmpty(this.site) || siteDistance(this.site, at.x, at.z) <= T.base.range + 20);
  }

  /** The place the ship stands at: it stays one while the ship is there, with nothing built too. */
  private shipSite: Site | null = null;
  private farFrom(k: Site, x: number, z: number): number {
    const l = this.lander, ship = k === this.shipSite && l.here ? Math.hypot(l.at.x - x, l.at.z - z) : Infinity;
    return siteEmpty(k) ? ship : Math.min(ship, siteDistance(k, x, z));
  }

  /** The nearest base to a place becomes the one you are at, once it is clearly nearer. */
  private nearestSite(x: number, z: number): void {
    if (this.sites.length < 2) return;
    let best: Site | null = null, bestD = this.site ? this.farFrom(this.site, x, z) - 30 : Infinity;
    for (const k of this.sites) {
      if (k === this.site) continue;
      const d = this.farFrom(k, x, z);
      if (d < bestD) {
        best = k;
        bestD = d;
      }
    }
    if (best) this.enterSite(best);
  }

  /** The ship stands at a place: at the base there, or at the start of a new one with the mule it brought. */
  private arriveAt(x: number, z: number): void {
    this.shipSite = null;
    this.nearestSite(x, z);
    if (!siteEmpty(this.site!) && siteDistance(this.site!, x, z) > T.base.range) {
      const k = this.blankSite();
      this.sites.push(k);
      this.muleAboard = true;
      this.enterSite(k);
    }
    this.shipSite = this.site;
    this.unloadMule();
  }

  private loadMule(): void {
    this.muleAboard = true;
    this.muleReady = false;
    // One you bought waits among those in the ship: whatever becomes of this place, it is not lost.
    if (this.mule.kind !== 'machine') this.putMule('machine');
    this.mule.y = -1e5;
  }

  /** The mule the ship brought stands beside it. */
  private unloadMule(): void {
    if (!this.muleAboard && this.mule.y > -1e4) return;
    this.muleAboard = false;
    const best = this.sim ? 'machine' : bestMule(this.mules);
    if (this.mule.kind === 'machine' && best !== 'machine') {
      this.putMule(best);
      this.onMessage(`The ${MULES[best].name} comes out of the ship`);
    }
    const s = this.lander.spawnPoint(), c = Math.cos(this.lander.yaw), n = Math.sin(this.lander.yaw);
    const at = this.groundAt({ x: s.x + c * G.muleStart, y: s.y, z: s.z - n * G.muleStart });
    this.mule.x = at.x;
    this.mule.y = at.y;
    this.mule.z = at.z;
    this.mule.lookAgain();
    this.muleDrawn.x = NaN;
  }

  /** Puts the ship's model and the cabin where it is. */
  private placeShip(dt: number): void {
    const f = this.flying, p = f.pose, q = this.shipQuat, m = this.landerModel, c = this.cabin;
    if (m) {
      m.position.set(p.x, p.y, p.z);
      shipTurn(p.yaw, p.tiltF, p.tiltR, m.quaternion);
    }
    // Standing, the cabin's floor is level whatever the ground is.
    const k = 1 - Math.exp(-dt / 0.06), wf = f.up ? p.tiltF : 0, wr = f.up ? p.tiltR : 0;
    c.f += (wf - c.f) * k;
    c.r += (wr - c.r) * k;
    if (!f.up && Math.abs(c.f) + Math.abs(c.r) < 1e-3) c.f = c.r = 0;
    shipTurn(p.yaw, c.f, c.r, q);
    const s = this.seatVec.set(C.seat[0], C.seat[1], C.seat[2]).applyQuaternion(q);
    s.x += p.x;
    s.y += p.y;
    s.z += p.z;
    this.cockpit?.place(s, p.yaw, q);
  }

  /** The view from behind the ship: it turns with it, and the mouse looks round it. */
  private chaseCamera(cam: THREE.PerspectiveCamera): void {
    const V = T.flight.chase, p = this.flying.pose, yaw = p.yaw + this.chase.yaw, cp = Math.cos(this.chase.pitch);
    const ty = p.y + V.look, x = p.x + Math.sin(yaw) * cp * V.back, z = p.z + Math.cos(yaw) * cp * V.back;
    const low = (this.planet?.heights.height(x, z) ?? -Infinity) + V.min;
    const y = Math.max(low, ty - Math.sin(this.chase.pitch) * V.back);
    cam.position.set(x, y, z);
    cam.rotation.set(Math.atan2(ty - y, Math.hypot(p.x - x, p.z - z)), yaw, 0, 'YXZ');
  }

  /** The ship, its flame and dust, the marks and the instruments, each picture. */
  private drawFlight(dt: number): void {
    const f = this.flying, h = this.planet?.heights;
    if (!h) return;
    const inside = this.aboard && !this.outsideView();
    this.flightScene?.update(dt, f, this.ship.marks, this.heightNow);
    this.flightScene?.showJets(f.flight.steer, this.clock);
    this.engineSound.set(dt > 0 ? f.flight.throttle : 0, inside);
    this.showDash(dt, inside);
  }
  private readonly heightNow = (x: number, z: number): number => this.planet?.heights.height(x, z) ?? 0;
  /** The land's height as it looks from the eye: on past the surveyed land, and dropping away on a small round world. */
  private readonly heightSeen = (x: number, z: number): number => {
    const h = this.planet?.heights, R = this.scene.curveRadius;
    return h ? farHeight(h, x, z) - (R > 0 ? ((x - this.eye.x) ** 2 + (z - this.eye.z) ** 2) / (2 * R) : 0) : 0;
  };

  /** For browser checks: the ship, its state and the ground it knows. */
  debugFlight(): { flying: Flying; ship: ShipState; host: FlyingHost; choosing: boolean; aboard: boolean; lander: Lander } {
    return { flying: this.flying, ship: this.ship, host: this.flyHost, choosing: this.choosing, aboard: this.aboard, lander: this.lander };
  }

  // ---------- each frame ----------

  private frame(dt: number): void {
    const p = this.planet;
    if (!p) return;
    const paused = !!this.input?.paused || this.menuHeld || this.choosing;
    if (!paused && !this.over) {
      this.clock += dt;
      if (this.skySys && this.skyNow) {
        this.skyClock += dt;
        this.time += dt;
        skyAt(this.skySys, this.skyClock, this.skyNow);
        this.stepWeather(dt, p);
        this.sun = this.sunNow();
        this.scene.setSky(this.skyNow, this.weatherNow, this.skyClock);
        this.lookNow.sheltered = (this.aboard && !this.outsideView()) || (!this.aboard && this.roofed) || !!this.air.room;
        this.lookNow.dust = this.weatherNow.dust;
        this.lookNow.rain = this.weatherNow.rain;
        this.lookNow.devilCount = this.devilCount;

      }
      if (this.fade.step(dt)) this.fadeSwap();
      // The decor squares round you and the mule (surface decor design, 12): before the walk, so it meets them.
      const f = this.scene.decor, D = T.decor.game;
      if (f) {
        f.want(this.player.x, this.player.z, D.player);
        f.want(this.mule.x, this.mule.z, D.mule);
        f.work(D.ms);
        f.tick(dt, this.ventBlocked);
      }
      if (this.waiting) {
        const pl = this.player;
        if (this.scene.ready(pl.x, pl.z)) {
          this.waiting = false;
          this.settle();
        }
      } else {
        if (this.blocksChanged && !this.aboard) {
          // A block changed nearby: out of rock if the body is in it (unstick does nothing when it is free).
          const r = this.player.unstick(this.stillSolid);
          if (r === 'stuck') this.placeAt(this.lander.spawnPoint());
          else if (r === 'moved') this.stepLag = 0;
        }
        this.stepFlight(dt);
        // The cages move first, carrying whoever stands on one, then the walker steps from there.
        this.stepLifts(dt);
        // Held still while the view goes dark for boarding, and while a hatch cycles.
        if (!this.aboard && !this.fade.closing() && !this.crossing) {
          this.leaveMoving();
          this.walk(dt, p);
        }
        if (f && this.roller.list.length) {
          this.rollWorld.body = this.aboard ? null : this.player;
          this.rollWorld.gravity = typeOf(p).gravity;
          this.roller.step(f, this.rollWorld, dt, this.rollStopped);
        }
        this.stepGear(dt);
        this.stepMule(dt, typeOf(p).gravity);
        // Its shape where it now stands, for the walker and the camera (solid things); none while it waits unloaded.
        // Parked in a big lift's cage it rides as a passenger: no shape (solid things, final review).
        this.moving.syncMule(this.muleReady ? this.mule : null);
        this.groundItems.slide(dt, this.carryAt);
        this.groundItems.step(dt);
        this.stepHeaps(dt);
        // A hatch placed or taken (the base changed) has the rooms checked again; at most one check a frame, before the
        // room air, the leak marker and the HUD read them.
        if (this.base.revision !== this.roomsBaseRev) {
          this.roomsBaseRev = this.base.revision;
          this.roomsDirty = true;
          // A machine placed or taken changes the ground item drops lie on.
          this.groundItems.groundChanged();
        }
        if (this.roomsDirty) this.recheckRooms();
        // A base that was alone first runs through the time it missed; its belts and arms go on from there.
        const live = this.caughtUp ? dt : 0;
        this.stepBase(live);
        this.stepBuild(dt);
        this.stepBuilder(live);
        if (this.caughtUp) this.stepArms(dt);
        else this.catchUp();
        this.stepPort();
        this.stepFuel(dt);
        this.groundWork.step(dt);
        this.specialGround.step(dt);
        this.clearWork(dt);
        this.stepCrossing(dt);
        // Aboard, the crew breathes the ship's oxygen; in a full room, the room's (the store pays while it has any, and
        // the suit tank never drains there: base part 1b, 4).
        const cabinAir = this.aboard ? this.shipAir.breathe(dt) : this.air.breathable && this.base.breathe(dt, true);
        if (this.shipAir.warned()) this.onMessage(`Ship's oxygen ${Math.round(C.o2Warn * 100)}%`, true);
        this.choked = Math.max(this.choked, this.oxygen.suffocating / O.suffocateSeconds);
        // The hurt use more air; how long one lives without it is the same.
        for (const e of this.oxygen.step(dt * (this.crew.you?.hurt && this.oxygen.left > 0 ? HURT.air : 1) * (this.oxygen.left > 0 && isFed(this.memory) ? T.stationLife.foodAir : 1), cabinAir)) this.oxygenEvent(e);
        if (this.choked && !this.oxygen.suffocating) {
          if (this.choked >= HURT.air0 && !this.over) this.hurtYou('by the want of air');
          this.choked = 0;
        }
        if (!this.over && !this.waiting) this.stepSpace(dt, p);
        this.dirty = true;
      }
    } else this.scene.setToolPowered(false);
    this.blocksChanged = false;
    this.input?.endFrame();
    this.storesShut = false;
    if (!paused && !this.over && !this.waiting) this.stepHelmet(dt, p);
    this.setChest();
    this.placeCamera(dt);
    this.lookThroughGlass(paused ? 0 : dt);
    this.drawFlight(paused ? 0 : dt);
    this.workMarks?.update(paused ? 0 : dt, this.clock, this.groundWork.jobs(), this.groundWork.miners);
    this.specialView?.update(paused ? 0 : dt, this.clock, this.specialGround.props(), this.specialGround.walkers());
    // After the camera, which the dust and rain are drawn round.
    if (!paused && !this.over) {
      this.scene.setWeather(dt, this.lookNow);
      this.drawSpace(dt);
    }
    this.sinceSurvey += dt;
    if (this.sinceSurvey >= T.equip.surveyEvery) {
      this.sinceSurvey = 0;
      const depth = this.kit.stats().survey, hit = this.scene.aimed(), dig = this.scene.dig;
      // An aimed decor piece is named with any helmet; the survey helmet adds where its hint points (design, 6).
      const dh = this.scene.decorAimed(), f = this.scene.decor, p = this.planet;
      if (dh && f && p && !this.aboard && f.locate(dh.id)) {
        const a = f.arr, o = f.off;
        this.visor = decorHint(a[o + KIND_AT], standOf(a, o), a[o + X], a[o + Z], {
          typeId: p.meta.typeId, deposits: p.meta.geology.deposits, palette: p.meta.geology.commodities,
          survey: depth > 0, searched: f.state.searched.has(dh.id),
        });
      } else {
        this.visor = depth > 0 && hit && dig && !this.aboard
          ? surveyText(surveyColumn(hit.block, hit.normal, depth, (b) => dig.info(b), this.surveyIds), (id) => material(id).name)
          : null;
      }
    }
    this.setFade();
    this.drawMule();
    this.drawArms(dt);
    this.beltView?.update(this.base, this.clock);
    this.groundView?.sync(this.groundItems.items);
    // One cue for F: while an item drop wins it, the block drop's outline is not drawn.
    this.scene.setDropOutline(!this.itemWinsF());
    this.drawScreens(dt);
    this.drawCargo(dt);
    this.drawBaseScreens(dt);
    this.drawPieceScreens(dt);
    this.scene.setActive(this.active());
    this.sinceHud += dt;
    if (this.sinceHud >= O.hudEvery) {
      this.sinceHud = 0;
      this.tend();
      this.onHud(this.hud());
      this.onSpecial(this.sim ? null : this.specialGround.hud());
    }
    this.sinceSave += dt;
    if (this.dirty && this.sinceSave >= O.saveEvery && !this.over) this.saveNow();
    this.sinceSite += paused ? 0 : dt;
    if (this.sinceSite >= 0.5 && !this.over && !this.waiting) {
      this.sinceSite = 0;
      if (this.flying.mode === 'up' || !this.aboard) this.nearestSite(this.player.x, this.player.z);
    }
  }

  /**
   * Batteries (gear design, 8): solar refills the reserve, the packs aboard charge, a swap runs its course, and the laser
   * has power only while its pack drains (no power during a swap or with an empty pack).
   */
  private stepGear(dt: number): void {
    const g = this.gear;
    g.solar(dt);
    if (this.aboard) {
      if (this.packsStale) {
        this.packsStale = false;
        this.packsAboard.clear();
        for (const id of this.kit.packIds()) this.packsAboard.add(id);
        for (const id of packIdsIn(this.lander.locker)) this.packsAboard.add(id);
      }
      g.charge(dt, this.packsAboard);
    }
    if (this.swapLeft > 0) {
      this.swapLeft -= dt;
      if (this.swapLeft <= 0) {
        this.swapLeft = 0;
        if (this.kit.swapPack(this.chargeOf) !== null) {
          this.dirty = true;
          this.onMessage(`Laser pack swapped: ${Math.round(this.laserCharge() * 100)}%`);
        }
        this.batteryWarned = this.laserCharge() <= G.batteryWarn;
      }
    }
    // Charged again (aboard): the warning shows again the next time the pack runs low.
    if (this.laserCharge() > G.batteryWarn) this.batteryWarned = false;
    let powered = this.swapLeft <= 0 && this.laserCharge() > EMPTY;
    // Firing at a block or a decor piece drains the pack; the scene digs (after this) only while it has power. The aim is last frame's.
    const s = this.scene, laser = handTool(this.kit.slots.right) === 'laser';
    const aim = s.aimed();
    if (powered && this.firing && laser && this.active() && aim && s.aimedBlock()?.exists && this.base.protects(aim.block)) {
      // The beam does nothing to a block a module stands on, so the pack is not drained for it.
      this.protectedNote(aim.block);
    } else if (powered && this.firing && laser && this.active() && ((aim && s.aimedBlock()?.exists) || s.decorCuttable())) {
      // A decor piece aimed (in front of any block) drains the pack as a block does, unless the beam is refused on it
      // (a vent, or too hard for this laser): then it does nothing and costs nothing.
      powered = g.drain(this.loadedPack(), dt, this.tier);
      const c = this.laserCharge();
      if (c <= G.batteryWarn && c > EMPTY && !this.batteryWarned) {
        this.batteryWarned = true;
        this.onMessage(`Laser battery ${Math.round(G.batteryWarn * 100)}%`, true);
      }
    }
    if (this.firing && laser && this.swapLeft <= 0 && this.laserCharge() <= EMPTY) this.emptyNote();
    s.setToolPowered(powered);
  }

  private readonly beltCarry = { x: 0, z: 0 };
  private readonly muleCarry = { x: 0, z: 0 };

  /** The mule follows the player once the ground under it is loaded; it waits (and is not stepped) while it is not. */
  private stepMule(dt: number, gravity: number): void {
    const m = this.mule;
    if (this.muleAboard) {
      this.muleReady = false;
      return;
    }
    const ready = this.scene.ready(m.x, m.z);
    if (!ready) {
      this.muleReady = false;
      return;
    }
    if (!this.muleReady) {
      this.muleReady = true;
      m.lookAgain();
      // Drawn level while its ground was unknown: tilt it to the ground now.
      this.muleDrawn.x = NaN;
    }
    const ground = this.muleGround;
    if (!ground) return;
    m.blockers = this.muleBlock;
    const pl = this.player, riding = !this.aboard && this.moving.onMule(pl.x, pl.y, pl.z), x0 = m.x, z0 = m.z;
    // Jets (mule jets design, 2 and 6): no jump starts while you stand on it; none lands on the base or in a lift.
    m.jetVeto = riding ? ON_MULE : null;
    m.noLand = this.muleNoLand;
    // The wind on it (day and night design, 7): none under a roof.
    this.sinceMuleRoof += dt;
    if (this.sinceMuleRoof >= O.roofCheck && this.planet) {
      this.sinceMuleRoof = 0;
      this.muleRoofed = this.roofOver(this.planet, m.x, m.y + G.muleHeight, m.z);
    }
    if (this.muleRoofed) m.wind.x = m.wind.z = 0;
    else this.windAt(m.x, m.z, m.wind);
    m.step(dt, pl, this.stillSolid, ground, gravity);
    const net = this.arms?.net;
    if (net && net.carryAt(m.x, m.y, m.z, this.muleCarry)) m.carryAlong(this.stillSolid, this.muleCarry.x * dt, this.muleCarry.z * dt);
    this.moving.syncMule(m);
    // Parked, or just stepped off a cage (a jump of a metre or two): it does not nudge or carry you (final review).
    const nudges = muleNudges(m.parked, this.muleWasParked) && m.jets.flight === null;
    this.muleWasParked = m.parked;
    if (!this.aboard && nudges) this.afterMule(dt, riding, m.x - x0, m.z - z0);
    // Jets (mule jets design, 7): a take-off and a look that found nowhere are said once; a stuck mule whose jets are
    // starting says so as it jumps instead of the old message.
    const jets = m.jets, news = jets.take();
    if (news === 'jumped') this.onMessage(jets.auto ? (m.lookStuck ? AUTO_JUMP : WAIT_JUMP) : JUMPED);
    else if (news === 'nowhere') this.onMessage(jets.auto ? (m.lookStuck ? NOWHERE_AUTO : NOWHERE_WAIT) : NOWHERE, true);
    if (m.stuck && !this.muleWasStuck && !jets.looking && jets.flight === null) this.onMessage('Mule stuck: dig a way, build a ramp, or go back to it', true);
    this.muleWasStuck = m.stuck;
    if (m.tipped !== 0 && this.muleWasTipped === false) {
      this.onMessage('The wind tipped the mule over: E beside it rights it', true);
      this.dirty = true;
    }
    this.muleWasTipped = m.tipped !== 0;
  }

  /**
   * You after the mule moved (solid things): carried by its move while standing on it (not turned), then nudged clear
   * of it; with no room left (it climbed onto you) lifted out on top of it. The carry is checked against everything
   * (the mule where it now is holds you up); the nudge against everything but the mule, which is what pushes.
   */
  private afterMule(dt: number, riding: boolean, dx: number, dz: number): void {
    const pl = this.player;
    if (riding && (dx !== 0 || dz !== 0)) pl.shove(this.solid, dx, dz);
    const r = this.moving.mulePushNow(pl.x, pl.y, pl.z, dt, this.push);
    if (r === 'clear') return;
    if (r === 'push') {
      const mm = this.moving.mule;
      mm.on = false;
      const done = pl.shove(this.solid, this.push.x, this.push.z);
      mm.on = true;
      if (done) return;
    }
    if (pl.unstick(this.solid) === 'moved') this.stepLag = 0;
  }

  /**
   * The base each step (base design, 3; base part 1b, 4): the rooms fill and the network runs, its oxygen tops up the
   * lander's reserve, the collision shapes follow the base (the player is moved out of a wall, the mule looks at its
   * ground again), the room air where the chest is, the suit tank refilling near a full room's hatch, the old-save
   * refund, the view and the leak marker.
   */
  private stepBase(dt: number): void {
    const b = this.base;
    // An old save's lifts get their wires once the world is loaded over their wire reach (lift power tower).
    if (b.oldLifts.length) b.wireOldLifts(this.powerEnv(), (x, z) => this.scene.ready(x, z));
    b.step(dt, this.sun, this.feed, this.feedU);
    // The lit lamps light the mine through the light grid, pushed only when the lit set changed.
    this.lampLight.sync(b, this.pushLamps);
    if (this.atBase()) b.topUp(this.shipAir);
    this.followShape();
    // Reactors (reactors design): their radiators looked up over once the shapes follow the base (at once when one was
    // placed or moved, else every reactor.skyEvery s); the base's news (a SCRAM, the big reactor) shown once each.
    b.skyStep(dt, this.stillSolid);
    if (b.takeNews(this.sayNews)) this.dirty = true;
    this.setChest();
    this.air = this.aboard ? NO_ROOM_AIR : b.roomAir(this.chest);
    if (this.air.refill) b.refill(this.oxygen);
    // What base part 1 owes goes into the hold as it fits (base part 1b, 6): tried again only when the hold's room changed.
    if (!b.owed.empty() && this.lander.here) {
      const free = this.lander.hold.free();
      if (free !== this.owedFree) {
        b.payOwed(this.lander.hold);
        this.owedFree = this.lander.hold.free();
        this.dirty = true;
      }
    }
    this.baseView?.update(b, dt);
    this.showLeak();
  }

  /**
   * Takes the base's solid shapes as they are now: you are moved out of one that came over you, and the decor and the
   * mule look at their ground again.
   */
  private followShape(): void {
    const shape = this.base.shape();
    if (shape === this.shape) return;
    this.shape = shape;
    if (this.site?.view) this.site.view.shape = shape;
    if (!this.aboard) {
      const r = this.player.unstick(this.stillSolid);
      if (r === 'stuck') this.placeAt(this.lander.spawnPoint());
      else if (r === 'moved') this.stepLag = 0;
    }
    this.muleGround?.setShape(this.muleCovers);
    const l = this.lander.at, m = T.base.range + 20;
    if (this.lander.here) this.scene.decorGroundChanged(l.x - m, l.z - m, l.x + m, l.z + m);
    for (const k of this.ship.marks) {
      if (this.lander.here && Math.hypot(k.x - l.x, k.z - l.z) < 20) continue;
      this.scene.decorGroundChanged(k.x - m, k.z - m, k.x + m, k.z + m);
    }
    this.mule.groundChanged();
    this.muleDrawn.x = NaN;
  }

  /** The hatch screens, on foot, at most screenHz times a second. */
  private drawBaseScreens(dt: number): void {
    const v = this.baseView;
    if (!v || this.aboard || !v.hasScreens()) return;
    this.sinceBaseScreens += dt;
    if (this.sinceBaseScreens < 1 / C.screenHz) return;
    this.sinceBaseScreens = 0;
    // The two pages take turns: the base's, then the forecast (day and night design, 8).
    const [a, f] = C.basePages, page = this.clock % (a + f) < a;
    v.drawScreens(page ? baseScreen(this.base.screenState(this.sun)) : forecastScreen({ forecast: this.forecastLinesNow() }));
  }

  /** The status world for the lines now: the sun, and the ice waiting in the base's input and the hold. */
  private statusNow(): StatusWorld {
    const w = this.statusWorld;
    w.sun = this.sun;
    const commodities = this.ores;
    w.holdIce = this.base.iceIn.count() + iceCount(this.baseHold(), commodities);
    w.hosed = this.hosed;
    w.inOrbit = this.podsHere;
    w.holdUranium = this.base.uraniumIn.count() + uraniumCount(this.baseHold(), commodities);
    return w;
  }

  /**
   * The pieces' status screens (equipment screens), on foot: at most screens.hz times a second, or at once when a
   * setting or the base changed, each within screens.near of the player painted when its text changed. Far screens keep
   * their last picture.
   */
  private drawPieceScreens(dt: number): void {
    const v = this.baseView;
    if (!v || this.aboard) return;
    const b = this.base, fire = this.screenPacer.step(dt);
    if (!fire && b.settingsRevision === this.screensRev && b.revision === this.screensBaseRev) return;
    this.screensRev = b.settingsRevision;
    this.screensBaseRev = b.revision;
    for (const id of b.yards.keys()) {
      const m = v.yardOf(id);
      if (m) setYardLight(m, b.setting(id, 'yard').mode === 'off' ? 'off' : yardLine(b, id, NO_NAME).warn ? 'warn' : 'ok');
    }
    const w = this.statusNow();
    for (const m of b.modules) this.drawPieceScreen(v, m.id, w);
    for (const l of b.lifts) this.drawPieceScreen(v, l.id, w);
  }

  private drawPieceScreen(v: BaseView, id: number, w: StatusWorld): void {
    const at = screenPoint(this.base, id, this.screenAt), pl = this.player;
    if (!at || Math.hypot(at.x - pl.x, at.y - pl.y, at.z - pl.z) > T.screens.near) return;
    const st = pieceStatus(this.base, id, w);
    if (!st) return;
    let key = '';
    for (const l of st.world) key += `${l.warn ? '!' : ''}${l.text}\n`;
    v.drawPieceScreen(id, st.world, key);
  }

  /**
   * The screen looked at on foot outside build mode (equipment screens), at the HUD's rate: the aim glow fitted round
   * it, else hidden. Build mode's aim keeps the glow while it is open.
   */
  private stepScreenAim(): void {
    if (this.build?.open) return;
    let id: number | null = null;
    // A panel open over the view (a piece's screen, the builder's, the lift's) hides the aim behind it.
    if (!this.aboard && !this.panelOpen()) {
      const dir = this.scene.camera.getWorldDirection(this.ray), e = this.eye, r = T.screens.reach;
      const ground = this.scene.dig?.aim(e, dir, r)?.dist ?? Infinity;
      id = screenOverDust(this.base, screenLooked(this.base, e, dir, r, ground), this.dustyNow(dir), e, dir);
    }
    this.screenAimed = id;
    const box = id === null ? null : screenBox(this.base, id, this.screenBoxOut);
    if (box) this.aimGlow?.fit(box);
    else this.aimGlow?.hide();
  }

  /** A panel is open over the view: a piece's full screen, the builder screen or the lift's panel. */
  private panelOpen(): boolean {
    return this.pieceOpen !== null || this.builderOpen || this.liftOpen !== null;
  }

  /** The player stands in some lift's cage (E there opens its stop panel). */
  private inAnyCage(): boolean {
    for (const l of this.base.lifts) if (this.inCage(l)) return true;
    return false;
  }

  /** A storage unit's light: amber once it has no room for a light block (logistics design, 3). */
  private readonly drawStore = (s: ArmInput, id: number): void => {
    this.baseView?.setStoreFull(id, storeFull(s));
  };

  /**
   * Poses each arm's model where its arm is; an extractor's or a storage unit's shows once posed and its machine has
   * unfolded (the builder's shows with the builder, the port's once posed). Sets each storage unit's light. Allocates
   * nothing.
   */
  private drawArms(dt = 0): void {
    this.base.stores.forEach(this.drawStore);
    const a = this.arms, v = this.baseView;
    if (v) for (const [id, l] of this.base.launchers) v.poseLauncher(id, l, dt);
    if (v) for (const [id, y] of this.base.yards) {
      v.poseYard(id, y, dt, this.yardColour);
      const root = v.rootOf(id);
      if (root) this.coat(root, y.spec.crane ? 'railcrane' : 'yardarm');
    }
    if (!a) return;
    for (let i = 0; i < a.list.length; i++) {
      const arm = a.list[i];
      if (arm.key === BUILDER_ARM) {
        if (this.builderView) {
          poseArm(this.builderView.arm, arm, this.armPose);
          this.coat(this.builderView.arm.root, arm.kind);
        }
        continue;
      }
      if (arm.kind === 'port') {
        if (!v) continue;
        poseArm(v.portArm, arm, this.armPose);
        this.coat(v.portArm.root, arm.kind);
        v.portArm.root.visible = true;
        continue;
      }
      const m = v?.armOf(arm.key);
      if (!m || !v) continue;
      poseArm(m, arm, this.armPose);
      this.coat(m.root, arm.kind);
      m.root.visible = !v.unfolding(arm.key);
    }
  }

  /** An arm with both its upgrades is the new white one. */
  private coat(root: THREE.Object3D, id: ArmId): void {
    if (this.mats) coatArm(root, this.mats, whiteArm(this.armSteps[id]));
  }

  /**
   * Places the mule's model: tilted to the ground under its front and back, or on a climb in the climb's pose (its bed,
   * load and any body tilting with it); its arms; its tracks running; its load redrawn when it changes.
   */
  private drawMule(): void {
    const md = this.muleModel, m = this.mule, d = this.muleDrawn;
    if (!md) return;
    md.root.visible = !this.muleAboard;
    if (this.muleAboard) return;
    md.setJets(m.jets.flame);
    if (m.jets.flight) {
      // In the air (mule jets design, 3): level, facing the way it flies; tilted to the ground again once down.
      md.root.position.set(m.x, m.y, m.z);
      md.root.rotation.set(0, m.heading, 0);
      d.x = NaN;
    } else if (m.climbing) {
      md.root.position.set(m.x, m.y, m.z);
      md.root.rotation.set(m.pose.pitch, m.heading, 0);
      // Tilted to the ground again once it is down.
      d.x = NaN;
    } else {
      if (m.x !== d.x || m.y !== d.y || m.z !== d.z || m.heading !== d.heading) {
        d.x = m.x;
        d.y = m.y;
        d.z = m.z;
        d.heading = m.heading;
        d.rise = this.muleReady ? m.rise(this.stillSolid) : 0;
      }
      // The higher end rests at the mule's height; the model pitches nose up for a rise. After a climb stopped it eases
      // from the pose it stopped in to that tilt as it settles.
      const g = 1 - m.settling;
      md.root.position.set(m.x, m.y - (Math.abs(d.rise) / 2) * g, m.z);
      md.root.rotation.set(m.pose.pitch + Math.atan2(d.rise, G.muleLength) * g, m.heading, 0);
      if (m.tipped !== 0) {
        // On its side (day and night design, 7): rolled over, its lower side on the ground, its middle where it stood.
        const h = m.heading, side = (-m.tipped * G.muleHeight) / 2;
        md.root.rotation.z = -m.tipped * 1.45;
        md.root.position.set(m.x + Math.cos(h) * side, m.y + G.muleWidth / 2, m.z - Math.sin(h) * side);
      }
    }
    md.setArms(m.pose.arm);
    // Each track's tread and wheels by how far it has run (mule tracks design, 2).
    md.setTracks(m.tracks.runL, m.tracks.runR);
    const c = m.cargo, kg = c.kg();
    if (kg !== d.kg || c.stacks.length !== d.stacks) {
      d.kg = kg;
      d.stacks = c.stacks.length;
      const ids = this.ores;
      md.setLoad(c.stacks.map((s) => itemColour(s.item, ids)), c.stacks.map((s) => s.kg), c.limitKg);
    }
  }

  /**
   * Solid things: a body already in an arm (one that moved while you were placed, carried or loaded into it, or the
   * frame's lag) is pushed out sideways against the still world and the mule, never lifted or sent to the lander as
   * from rock.
   */
  private leaveMoving(): void {
    const pl = this.player, m = this.moving;
    if (m.capCount === 0) return;
    if (capsPush(m.caps, 0, m.capCount, pl.x, pl.y, pl.z, this.push) !== 'push') return;
    // Out against the still world and the mule, never into it.
    m.skipArm = ALL_ARMS;
    pl.shove(this.solid, this.push.x, this.push.z);
    m.skipArm = -1;
  }

  private walk(dt: number, p: PlanetData): void {
    const pl = this.player, type = typeOf(p), env = this.env;
    this.sinceRoof += dt;
    if (this.sinceRoof >= O.roofCheck) {
      this.sinceRoof = 0;
      this.roofed = this.roofOver(p, pl.x, pl.y + O.height, pl.z);
    }
    env.gravity = type.gravity;
    this.windAt(pl.x, pl.z, env.wind);
    env.roofed = this.roofed;
    // The suit's load slows the walker (worked out again only when the load or the gravity changes).
    const kg = this.suitKg();
    if (kg !== this.loadKg || type.gravity !== this.loadG) {
      this.loadKg = kg;
      this.loadG = type.gravity;
      this.load = loadEffect(kg, type.gravity, this.bearN());
    }
    const wasGround = pl.onGround, y0 = pl.y;
    // In a full room the jetpack gives no lift (its fuel is kept).
    let load = this.load;
    if (this.air.breathable) {
      Object.assign(this.noJet, this.load);
      this.noJet.canJet = false;
      load = this.noJet;
    }
    const held = this.cargoOpen ? NO_KEYS : this.input?.frameHeld() ?? NO_KEYS, jump = held.has('jump');
    if (jump && !this.jumpWas && pl.onGround && load.over) {
      this.onMessage(`Too heavy to jump: ${Math.round(kg)} of ${Math.round(this.suitLimit())} kg. Put something down (Tab)`, true);
    }
    this.jumpWas = jump;
    // Still in a moving thing (no push took you out), you can step out of it, never further in or through.
    const net = this.arms?.net;
    env.carry = net && net.carryAt(pl.x, pl.y, pl.z, this.beltCarry) ? this.beltCarry : undefined;
    const m = this.moving, input = moveInput(held, this.yaw, this.move);
    // Knee-high rocks ahead roll aside (surface decor design, 4).
    const decor = this.scene.decor;
    if (decor && pl.onGround) {
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const wx = fx * input.forward + rx * input.strafe, wz = fz * input.forward + rz * input.strafe, len = Math.hypot(wx, wz);
      if (len > 1e-6) {
        const speed = (input.run && !load.over ? O.run : O.walk) * this.walkKit.speed * load.move;
        this.rollWorld.gravity = type.gravity;
        this.roller.nudge(decor, this.rollWorld, pl.x, pl.y, pl.z, wx / len, wz / len, speed, dt);
      }
    }
    if (m.capCount > 0 || m.mule.on) pl.stepLeaving(dt, input, env, this.stillSolid, this.solid, load, this.walkKit);
    else pl.step(dt, input, env, this.solid, load, this.walkKit);
    // A step-up on the ground lifts the feet at once; the drawn eye eases after them. Slopes are followed as they are.
    const rise = pl.y - y0;
    if (wasGround && pl.onGround && rise > O.stepEaseMin) this.stepLag = Math.max(-this.walkKit.stepUp, this.stepLag - rise);
  }

  private oxygenEvent(e: 'warn20' | 'warn10' | 'empty' | 'dead'): void {
    if (e === 'warn20') this.onMessage('Oxygen 20%', true);
    else if (e === 'warn10') this.onMessage('Oxygen 10%', true);
    else if (e === 'empty') this.onMessage(this.aboard ? "Suffocating: the ship's oxygen is empty" : this.air.breathable ? "Suffocating: the base's oxygen is empty" : 'Suffocating: get to the lander', true);
    else this.die();
  }

  private setChest(): void {
    const pl = this.player;
    this.chest.x = pl.x;
    this.chest.y = pl.y + CHEST;
    this.chest.z = pl.z;
  }

  private eyeAt(out: Vec3): Vec3 {
    const pl = this.player;
    out.x = pl.x;
    out.y = pl.y + O.eye;
    out.z = pl.z;
    return out;
  }

  /** The helmet you look out of, 1 to 3; 0 in the ship, over the shoulder and without one. */
  private glassTier(): number {
    const h = this.kit.slots.helmet;
    return h && this.planet && !this.aboard && !this.shoulder && !this.cargoOpen && !this.over && !this.waiting ? ITEMS[h.id].tier : 0;
  }

  /** The glass is before your eyes and your arms in view. */
  private canWipe(): boolean {
    return this.glassTier() > 0 && !this.build?.open && this.cargoK <= 0;
  }

  /** The breath, frost and dust in the helmet, and the sound of breathing (helmet design). */
  private stepHelmet(dt: number, p: PlanetData): void {
    const i = this.helmetIn, pl = this.player, w = this.weatherNow, limit = this.suitLimit();
    const open = !this.aboard && !this.roofed && !this.air.room;
    i.speed = !this.aboard && pl.onGround ? Math.hypot(pl.vx, pl.vz) : 0;
    i.jetting = !this.aboard && pl.jetting;
    i.digging = !this.aboard && this.firing && handTool(this.kit.slots.right) === 'laser';
    i.load = Number.isFinite(limit) && limit > 0 ? this.suitKg() / limit : 0;
    i.hurt = !!this.crew.you?.hurt;
    i.oxygen = this.oxygen.share();
    i.suffocating = this.oxygen.left <= 0 ? Math.max(1e-6, this.oxygen.suffocating / O.suffocateSeconds) : 0;
    i.cold = coldOf(airTemp(p.meta.geology.params.surfaceTemp, open ? this.sun : 0.5, !WORLD_LOOKS[typeOf(p).id].atmosphere.stars));
    i.dust = open ? w.dust : 0;
    i.rain = open ? w.rain : 0;
    i.inside = this.aboard || this.air.breathable;
    const h = this.helmet;
    h.step(dt, i);
    if (this.aboard) this.wiper.reset(false);
    else if (this.wiper.step(dt, h, this.canWipe(), glassHalf(this.scene.camera.fov)) && !this.wipeTold) {
      this.wipeTold = true;
      this.onMessage('Z: wipe the glass yourself');
    }
    // Aboard the helmet is off: only the want of air is heard there.
    if (h.started && (!this.aboard || i.suffocating > 0)) this.breathing.breathe(h.started);
  }

  /** What the glass shows from here, after the camera: the sun on it, how light it is, and the lag of the readings. */
  private lookThroughGlass(dt: number): void {
    const g = this.glass, h = this.helmet, tier = this.glassTier();
    g.tier = tier;
    if (!tier) return;
    g.fog = h.fog;
    g.frost = h.frost;
    g.dust = h.dust;
    g.old = h.old;
    const k = 1 - Math.exp(-dt / T.helmet.glare.ease), day = this.roofed ? 0.25 : 0.02 + 0.98 * Math.sqrt(Math.min(1, Math.max(0, this.sun * 1.6)));
    g.day += (day - g.day) * k;
    const s = this.mainSun();
    this.sinceGlare += dt;
    if (this.sinceGlare >= T.helmet.glare.every) {
      this.sinceGlare = 0;
      this.glareSeen = !!s && sunSeen(this.eye, s.dir, this.solid, this.heightSeen);
    }
    let on = 0;
    if (s) {
      const cam = this.scene.camera, v = this.sunVec.set(s.dir[0], s.dir[1], s.dir[2]), w = this.weatherNow;
      cam.updateMatrixWorld();
      const ahead = v.dot(cam.getWorldDirection(this.lookVec));
      if (ahead > 0.05) {
        v.multiplyScalar(cam.far * 0.5).add(cam.position).project(cam);
        g.sun.x = v.x * 0.5 + 0.5;
        g.sun.y = v.y * 0.5 + 0.5;
        // Just out of view it still lights the edge of the glass.
        const off = Math.max(Math.abs(v.x), Math.abs(v.y));
        if (this.glareSeen) on = Math.min(1, s.light) * (1 - w.loss) * (1 - w.murk) * Math.min(1, Math.max(0, (1.45 - off) / 0.45));
      }
    }
    g.sun.on += (on - g.sun.on) * k;
    this.sway.step(dt, this.yaw, this.pitch);
    this.onSway(this.sway.x, this.sway.y);
  }

  private readonly lookVec = new THREE.Vector3();
  private readonly overlay = {
    warm: (r: THREE.WebGLRenderer) => {
      this.cockpit?.warm(r);
      this.helmetView.warm(r);
    },
    draw: (r: THREE.WebGLRenderer) => {
      this.cockpit?.render(r, this.scene.camera, this.dashLit, this.dashDt);
      if (this.planet && this.glass.tier) this.helmetView.draw(r, this.glass);
    },
  };

  /** For browser checks: what the glass holds; what is given is set. */
  debugHelmet(set: Partial<Pick<Helmet, 'fog' | 'frost' | 'dust' | 'old' | 'effort'>> = {}): { wipe: number | null; fog: number; frost: number; dust: number; old: number; effort: number; tier: number; cold: number; glare: number } {
    const h = Object.assign(this.helmet, set);
    return { wipe: this.wiper.t, fog: h.fog, frost: h.frost, dust: h.dust, old: h.old, effort: h.effort, tier: this.glass.tier, cold: this.helmetIn.cold, glare: this.glass.sun.on };
  }

  /** First person at the (eased) eye, or the shoulder camera behind and to the right, pulled in before rock. */
  private placeCamera(dt: number): void {
    const cam = this.scene.camera, pl = this.player;
    this.stepLag *= Math.exp(-dt / O.eyeEase);
    const eye = this.eyeAt(this.eye);
    eye.y += this.stepLag;
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const shoulder = this.shoulder && !this.aboard;
    const d = this.dir, cp = Math.cos(this.pitch);
    d.x = -Math.sin(this.yaw) * cp;
    d.y = Math.sin(this.pitch);
    d.z = -Math.cos(this.yaw) * cp;
    this.placeShip(dt);
    if (this.outsideView()) {
      this.chaseCamera(cam);
      this.reachBonus = 0;
    } else if (this.aboard && this.cockpit) {
      this.seatCamera(dt, this.cockpit);
      this.reachBonus = 0;
    } else if (!shoulder) {
      cam.position.set(eye.x, eye.y, eye.z);
      this.reachBonus = 0;
    } else {
      const S = O.shoulder, side = this.side;
      side.x = Math.cos(this.yaw) * S.right;
      side.y = S.up;
      side.z = -Math.sin(this.yaw) * S.right;
      const dist = shoulderDistance(eye, d, this.solid, S.back, S.near, side);
      const c = shoulderPoint(eye, d, S.back, dist, side, this.cam);
      cam.position.set(c.x, c.y, c.z);
      this.reachBonus = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z);
    }
    if (!this.aboard) this.leanIn(dt, cam);
    this.scene.setReachBonus(this.reachBonus);
    const a = this.astronaut;
    if (a) {
      a.visible = shoulder && !this.over;
      if (a.visible) {
        const f = this.figureNow;
        f.x = pl.x;
        f.y = pl.y + this.stepLag;
        f.z = pl.z;
        f.yaw = this.yaw;
        f.speed = Math.hypot(pl.vx, pl.vz);
        f.onGround = pl.onGround;
        f.jetting = pl.jetting;
        f.firing = this.firing && handTool(this.kit.slots.right) === 'laser';
        f.aim = this.pitch;
        f.time = this.clock;
        a.update(dt, f);
      }
    }
    const fp = this.fpArms;
    if (fp) {
      fp.root.visible = !shoulder && !this.aboard && !this.over && !this.build?.open && this.cargoK <= 0;
      const speed = pl.onGround ? Math.hypot(pl.vx, pl.vz) : 0;
      fp.update(this.fpGait.step(dt, speed), speed / O.walk);
      fp.wipe(this.wiper.t);
    }
    this.placeLights(eye);
    this.placeMuzzle(shoulder);
  }

  /** The helmet's lamp and the lander's lights, by the daylight where each is. */
  private placeLights(eye: Readonly<Vec3>): void {
    const day = (x: number, y: number, z: number): number => this.sun * this.scene.lightAt(x, y, z).day;
    const f = this.flying, p = f.pose, m = this.landerModel, out = !this.aboard && !this.over;
    this.lampSwitch.look(day(eye.x, eye.y, eye.z));
    this.landerSwitch.look(f.up ? this.sun : day(p.x, p.y + 3, p.z));
    this.lamp?.place(eye, this.dir, out && this.lampSwitch.on);
    if (this.muleModel) setSheen(this.muleModel.root, day(this.mule.x, this.mule.y + 1, this.mule.z));
    if (!m) return;
    setSheen(m, f.up ? this.sun : day(p.x, p.y + 3, p.z));
    // No lights without shadows through the rock into a mine under it.
    const under = out && eye.y < p.y - 1 && this.scene.lightAt(eye.x, eye.y, eye.z).day < 0.1;
    this.landerLights?.place(m, { on: this.landerSwitch.on && f.mode !== 'away' && !under, seen: m.visible, up: f.mode !== 'ground' });
    if (this.lightsTold || !(this.aboard ? this.landerSwitch : this.lampSwitch).on || this.over || this.choosing) return;
    this.lightsTold = true;
    this.onMessage('L: lights off or on');
  }

  /** L: the lander's lights from its seat, your helmet's lamp on foot. */
  private switchLights(): void {
    if (this.aboard) return this.onMessage(`Lander’s lights ${this.landerSwitch.press() ? 'on' : 'off'}`);
    if (!this.kit.stats().lampRange) return this.onMessage('No lamp: you wear no helmet');
    this.onMessage(`Helmet lamp ${this.lampSwitch.press() ? 'on' : 'off'}`);
  }

  /** Seated: the clamped head turn, eased toward a focused screen's pose and back. */
  private seatCamera(dt: number, c: Cockpit): void {
    const cam = this.scene.camera;
    const step = C.focusEase > 0 ? dt / C.focusEase : 1;
    this.focusK = Math.max(0, Math.min(1, this.focusK + (this.focusOn ? step : -step)));
    if (!this.focusOn && this.focusK <= 0) this.focus = null;
    if (this.flying.up || this.cabin.f !== 0 || this.cabin.r !== 0) {
      // The head turns in a cabin that leans.
      const e = c.seatEye();
      cam.position.set(e.x, e.y, e.z);
      cam.quaternion.copy(this.shipQuat).multiply(this.headQuat.setFromEuler(this.headTurn.set(this.seatLook.pitch, this.seatLook.yaw, 0)));
      return;
    }
    let pose: Pose = { eye: c.seatEye(), yaw: this.lander.yaw + this.seatLook.yaw, pitch: this.seatLook.pitch };
    if (this.focus) pose = blendPose(pose, c.focusPose(this.focus), ease(this.focusK));
    cam.position.set(pose.eye.x, pose.eye.y, pose.eye.z);
    cam.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
  }

  /** Tells the HUD the fade's black when it changed. */
  private setFade(): void {
    const v = this.fade.opacity();
    if (v === this.fadeShown) return;
    this.fadeShown = v;
    this.onFade(v);
  }

  /** Aboard, at most screenHz times a second: each screen whose lines changed is redrawn. */
  private drawScreens(dt: number): void {
    const c = this.cockpit;
    if (!c || !this.aboard) return;
    this.sinceScreens += dt;
    if (this.sinceScreens < 1 / C.screenHz) return;
    this.sinceScreens = 0;
    const st = this.screenState();
    this.fillCabin(st);
    for (const id of SCREEN_IDS) {
      const lines = SCREENS[id](st);
      if (this.screenCache.changed(id, lines)) c.draw(id, lines);
    }
  }

  private readonly relief = new Relief();
  private readonly downSeen = restingDown(this.relief);
  private readonly cabinSeen = restingCabin();
  private readonly dashLit: Lit = { day: 1, sun: new THREE.Vector3(0, 1, 0), glow: true };
  private dashDt = 0;

  /** The ship's own instruments, inside and under the view from outside, each picture (ship looks design). */
  private showDash(dt: number, inside: boolean): void {
    const c = this.cockpit, f = this.flying, up = f.mode === 'up';
    if (!c) return;
    const mode = inside ? 'in' : this.aboard && up ? 'out' : null;
    c.show(mode);
    this.dashDt = dt;
    if (!mode) return;
    const s = this.downSeen, l = this.dashLit;
    s.t = this.cabinSeen.t = this.clock;
    fillDown(s, f, inside ? 0 : this.chase.yaw, Math.min(this.ship.spec.seats, Math.max(1, this.crew.left)), this.flyHost.cargoKg());
    this.relief.step(this.heightNow, s.x, s.z, s.h * 1.1 + 34);
    l.day = 0.02 + 0.98 * Math.sqrt(Math.min(1, Math.max(0, this.sun * 1.6)));
    l.glow = loadQuality() === 'high';
    const sun = this.mainSun();
    if (sun) l.sun.set(sun.dir[0], sun.dir[1], sun.dir[2]);
    c.update(s, this.cabinSeen, this.focus, ease(this.focusK), dt);
  }

  /** The strongest sun over the horizon, or null. */
  private mainSun(): SunNow | null {
    let s: SunNow | null = null;
    for (const v of this.skyNow?.suns ?? []) if (v.height > 0 && (!s || v.light > s.light)) s = v;
    return s;
  }

  /** What the seven things in the cabin show. */
  private fillCabin(st: ScreenState): void {
    const o = this.cabinSeen, h = this.lander.hold, p = this.planet, w = this.weatherNow, ids = this.ores;
    const byKg = (all: Cargo['stacks']) => {
      const kg = new Map<number, number>();
      for (const s of all) kg.set(itemColour(s.item, ids), (kg.get(itemColour(s.item, ids)) ?? 0) + s.kg);
      return [...kg].sort((a, b) => b[1] - a[1]);
    };
    o.hold = byKg(h.stacks).slice(0, 8).map(([colour, kg]) => ({ colour, share: h.limitKg > 0 ? kg / h.limitKg : 0 }));
    o.stores = byKg([...this.base.stores.values()].flatMap((s) => s.put.stacks)).slice(0, 8).map(([c]) => c);
    o.air = st.shipAir.share;
    o.airLow = o.air <= st.shipAir.warnShare;
    o.suit = st.suitTank;
    o.water = st.base ? st.base.waterKg / st.base.waterMaxKg : null;
    o.power = st.power.maxKWh > 0 ? st.power.reserveKWh / st.power.maxKWh : 0;
    o.into = st.power.solarKW * Math.min(1, this.sun);
    // What it charges is what it gives.
    o.used = o.power > 0 ? 0.5 + st.packs.filter((k) => k.charge < 1).length * 3 : 0;
    o.tools = st.worn.slice(6);
    if (p) o.world.colour = typeOf(p).surface[2];
    o.world.size = [...st.planet.name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 97, 7);
    const sun = this.skyNow?.suns[0], next = this.weather ? callsAhead(this.weather, this.skyClock, 1200)[0] : undefined;
    if (sun) o.world.sun.set(sun.dir[0], sun.dir[1], sun.dir[2]);
    o.sky.now = Math.min(1, Math.max(w.loss, w.murk, w.rain, w.dust));
    o.sky.next = next ? (next.id === 'duststorm' || next.id === 'rainstorm' ? 1 : 0.6) : 0;
    o.sky.wait = next ? next.in : null;
    o.sky.dust = w.dust > 0.1 || (w.rain < 0.1 && (next?.id === 'duststorm' || next?.id === 'devils'));
    o.sky.day = Math.min(1, Math.max(0, this.sun * 2));
  }

  /**
   * In first person the muzzle is the held laser's on the arms (none without one: the scene's default then; only a held
   * laser fires anyway); in the shoulder view it is the astronaut's right hand, ahead of the body along the view.
   */
  private placeMuzzle(shoulder: boolean): void {
    const m = this.muzzle;
    if (!this.fpArms) return;
    if (shoulder) {
      if (!this.astronaut?.muzzle(m)) {
        const H = O.laserHand, pl = this.player;
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
        m.set(pl.x + rx * H.right + fx * H.forward, pl.y + this.stepLag + H.up, pl.z + rz * H.right + fz * H.forward);
      }
    } else if (!this.fpArms.muzzle(m)) {
      this.scene.setMuzzle(null);
      return;
    }
    this.scene.setMuzzle(m);
  }

  /** One marker per body: lying where they fell (the chest point stored, less the chest height), with its beacon. */
  private drawBodies(): void {
    this.bodies?.set(this.crew.bodies.map((b) => ({ x: b.x, y: b.y - CHEST, z: b.z, look: { ...b.kit.look(), badge: badgeOf(this.memory) }, onMule: b.onMule })), this.muleModel?.bed ?? null);
  }

  /**
   * Distance and bearing (radians, positive to the right) to a point: from the player and the view on foot, from the
   * seat and the cabin's straight ahead aboard.
   */
  private bearingTo(x: number, z: number, y: number): { dist: number; bearing: number } {
    const seat = this.aboard ? this.cockpit?.seatEye() : undefined;
    const from = seat ?? this.player, yaw = seat ? this.lander.yaw : this.yaw;
    const dx = x - from.x, dz = z - from.z;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    return { dist: Math.hypot(dx, y - from.y, dz), bearing: Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) };
  }

  private lines(c: Cargo, ids: readonly string[]): CargoLine[] {
    return c.stacks.map((s) => ({
      name: itemName(s.item, ids), colour: itemColour(s.item, ids), count: s.count, kg: s.kg, keep: s.keep,
      material: s.item.kind === 'block' ? s.item.material : 0,
    }));
  }

  /**
   * Where each body is from here: where it fell, or for one on the mule where the mule is now (it rides there; it is
   * still listed, so the count of bodies to bring home stays right).
   */
  private bodyBearings(): { dist: number; bearing: number }[] {
    const m = this.mule;
    return this.crew.bodies.map((b) => (b.onMule ? this.bearingTo(m.x, m.z, m.y) : this.bearingTo(b.x, b.z, b.y - CHEST)));
  }

  /** What the cockpit screens show (cockpit design, 3). */
  private screenState(): ScreenState {
    const p = this.planet, g = this.gear, l = this.lander.at, m = this.mule;
    const type = p ? typeOf(p) : null;
    const ids = this.ores;
    const area = p?.meta.landingAreas[this.pad];
    const mb = this.bearingTo(m.x, m.z, m.y);
    const where = { laser: 'in the laser', spare: 'carried', lander: this.aboard ? 'charging' : 'in the lander' } as const;
    const kit = this.kit, loaded = this.loadedPack(), onMe = new Set(kit.packIds()), inLocker = new Set(packIdsIn(this.lander.locker));
    return {
      hold: { stacks: this.lander.hold.stacks.map((s) => ({ name: itemName(s.item, ids), count: s.count, kg: s.kg })), limitKg: this.lander.hold.limitKg },
      mule: {
        near: this.muleAtLander(), kg: m.cargo.kg(), limitKg: m.cargo.limitKg, dist: mb.dist, bearing: mb.bearing,
      },
      shipAir: { share: this.shipAir.share(), refills: this.shipAir.seconds / O.o2Seconds, warnShare: C.o2Warn },
      suitTank: this.oxygen.share(),
      crew: { aboard: this.aboard ? 1 : 0, left: this.crew.left },
      power: { reserveKWh: g.reserveKWh, maxKWh: G.reserveKWh, solarKW: G.solarKW },
      packs: g.packs.filter((k) => k.id !== loaded && (onMe.has(k.id) || inLocker.has(k.id)))
        .map((k) => ({ charge: k.charge, where: where[onMe.has(k.id) ? 'spare' : 'lander'] })),
      laserCharge: this.laserCharge(),
      worn: SLOT_IDS.map((s) => kit.slots[s]?.id ?? null),
      spares: {
        packs: onMe.size - (loaded !== null ? 1 : 0),
        charges: HAND_SLOTS.reduce((n, h) => n + (kit.slots[h]?.id === 'charge' ? kit.slots[h]!.count ?? 0 : 0), 0),
      },
      suit: { loadKg: this.suitKg(), limitKg: this.suitLimit() },
      planet: { name: p?.meta.id ?? '', type: type?.name ?? '', gravity: type?.gravity ?? 0 },
      pad: { index: this.pad + 1, difficulty: area ? DIFFICULTY_LABELS[area.difficulty] : '' },
      lander: this.bearingTo(l.x, l.z, l.y),
      bodies: this.bodyBearings(),
      surfaceSeconds: this.clock,
      forecast: this.forecastLinesNow(),
      base: this.base.modules.length || this.base.hatches.length
        ? { waterKg: this.base.water, waterMaxKg: T.base.waterMaxKg, oxygenKg: this.base.oxygen, oxygenMaxKg: T.base.oxygenMaxKg }
        : undefined,
      stores: this.storesState(ids),
    };
  }

  /** The Base stores screen's numbers (capsule ordering, 9): the units, what they hold in all, and each open order. */
  private storesState(ids: readonly string[]): NonNullable<ScreenState['stores']> {
    let units = 0, kg = 0;
    for (const s of this.base.stores.values()) {
      units++;
      kg += s.put.kg();
    }
    const arms = this.arms;
    const room = (kg: number) => arms?.sendRoom(kg) ?? false;
    const lines = this.base.orders.open().map((l) => ({
      name: itemName(l.item, ids), n: l.n, aboard: l.aboard, waiting: lineWait(l, !l.gone && (arms?.canSend(l.unit) ?? false), room),
    }));
    return { units, kg, lines };
  }

  private hud(): HudState {
    const s = this.scene, a = s.aimed(), info = s.aimedBlock(), damage = s.dig?.damage;
    const panel = this.panelOpen();
    const aim = this.aboard || panel ? null : this.aimedThing(), d = aim?.drop ?? null, lying = aim?.item?.item ?? null;
    const pl = this.player, l = this.lander.at, m = this.mule;
    const ids = this.ores;
    const limit = this.suitLimit(), bag = this.bag();
    this.eyeAt(this.eye);
    this.stepScreenAim();
    this.fixSelected();
    const near = this.muleIfNear();
    const dropItem: ItemKind | null = d ? (d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot }) : null;
    const mb = this.bearingTo(m.x, m.z, m.y);
    return {
      helmet: this.glassTier(),
      closeUp: this.cargoOpen,
      oxygen: this.oxygen.share(),
      // The view closes in for radiation sickness too, late on.
      suffocating: Math.min(1, Math.max(this.oxygen.suffocating / O.suffocateSeconds, ((this.crew.doses[0]?.sick ?? 0) / T.space.dose.sicken) ** 3)),
      dose: this.crew.doses[0]?.share ?? 0,
      jet: this.walkKit.jetSeconds > 0 ? pl.jet / this.walkKit.jetSeconds : 0,
      jetLocked: pl.jetLocked,
      suitKg: this.suitKg(),
      suitLimitKg: limit,
      battery: this.laserCharge(),
      swapping: this.swapLeft > 0 ? 1 - this.swapLeft / G.swapSeconds : 0,
      hands: handsView(this.kit, this.chargeOf),
      pack: this.lines(bag, ids),
      selected: this.selected
        ? { name: material(this.selected).name, count: bag.count(this.selected) + (near?.count(this.selected) ?? 0), material: this.selected, leaks: !seals(this.selected) }
        : null,
      tier: this.tier,
      chargeSize: this.chargeSize,
      crewLeft: this.crew.left, hurt: (this.crew.you?.hurt ?? 0) > 0,
      aboard: this.aboard,
      flying: this.flying.up, auto: this.auto?.mode ?? (this.ship.parts.autopilot ? 'can' : null),
      shipWreck: !this.aboard && this.shipWreckNear() >= 0,
      miner: this.minerPrompt(this.screenAimed, !!this.base.hatchNear(this.chest)),
      work: [...this.groundWork.lines(), ...this.specialGround.lines()].map((l) => ({ text: l.text, late: l.late, to: l.at && this.bearingTo(l.at.x, l.at.z, l.at.y) })),
      pod: this.ship.pod && this.bearingTo(this.ship.pod.x, this.ship.pod.z, this.player.y),
      call: this.callLine(), sim: this.sim ? (this.peek ? 'out' : 'in') : null,
      mend: this.mendLine(),
      canBoard: !this.aboard && this.boardsLander(),
      heap: !this.aboard && this.heaps.length > 0 && this.heapAimed(this.scene.camera.getWorldDirection(this.ray)) !== null,
      nearBody: !this.aboard && this.crew.nearBody(this.chest, O.bodyReach, this.mule) >= 0,
      wreck: !this.aboard && (this.wreckNear() >= 0 || this.shipWreckNear() >= 0),
      dropF: d && dropItem && !d.held ? dropPrompt(this.dropRoute(d, itemKg(dropItem, d.tonnes)).route) : '',
      bodyAimed: !this.aboard && this.muleNear() && aimedBody(this.crew.bodies, this.eye, this.scene.camera.getWorldDirection(this.ray), G.reach, T.equip.bodyAim) >= 0,
      lander: this.bearingTo(l.x, l.z, l.y),
      bodies: this.bodyBearings(),
      mule: {
        state: this.muleAboard ? 'Aboard' : m.jets.flight ? 'Jumping' : m.tipped !== 0 ? 'Tipped' : m.gusted && m.mode === 'follow' ? 'Gust' : m.stuck ? 'Stuck' : m.waiting ? 'Waiting' : m.mode === 'follow' ? 'Following' : 'Staying',
        kg: m.cargo.kg(), dist: mb.dist, bearing: mb.bearing, near: !!near, load: this.lines(m.cargo, ids),
      },
      aimed: !panel && a && info?.exists && damage
        ? { name: material(info.material).name, crack: crackStage(damage.get(a.block), health(info.hardness, info.fractured)) }
        : null,
      drop: lying ? `${itemTitle(slotView(lying, this.chargeOf)!)} · ${formatMass(itemMass(lying))}`
        : d && dropItem ? `${itemName(dropItem, ids)} · ${formatMass(itemKg(dropItem, d.tonnes))}` : null,
      visor: this.visor,
      // Every full room is breathable, whatever the store holds (base part 1b, 4).
      baseAir: this.air.breathable,
      inRoom: !!this.air.room,
      hatch: !this.aboard && !!this.base.hatchNear(this.chest),
      builder: !this.aboard && !!this.base.builder && this.nearBuilder(this.base.builder),
      port: portHint({ aboard: this.aboard, portOpen: this.portOpen || this.storageOpen !== null, portLooked: this.lander.portLooked(this.eye, this.scene.camera.getWorldDirection(this.ray)) }),
      screen: screenHint({
        aboard: this.aboard,
        open: this.portOpen || this.storageOpen !== null || panel,
        // In a cage E opens its stop panel, whatever screen the aim box catches.
        screen: this.screenAimed === null || this.inAnyCage() ? null : this.screenName(this.screenAimed),
      }),
      room: this.roomLine(),
      muleTipped: !panel && this.byTippedMule(),
      dusty: !panel && !this.aboard && this.dustyNow(this.scene.camera.getWorldDirection(this.ray)) !== null,
      sky: this.skyChipNow(),
      forecast: this.forecastNow,
      build: this.build?.open ? this.buildHud(this.build) : null,
    };
  }

  /** The sky chip, worked out again at most twice a second of session clock. */
  private skyChipNow(): HudState['sky'] {
    const sys = this.skySys, now = this.skyNow;
    if (!sys || !now) return null;
    if (this.clock - this.lastSkyChipAt >= 0.5) {
      this.lastSkyChipAt = this.clock;
      this.skyChip = { text: skyChipText(sys, this.skyClock, now), night: !anySunUp(now), title: dayLengthText(sys) };
      this.forecastNow = forecastChip(this.weather, sys, this.skyClock, this.space);
    }
    return this.skyChip;
  }

  /**
   * The journey now, as bytes, so a write landing later saves this moment. Every save comes through here and `ground`:
   * the belts' riders are written into the base first (each is a held drop, not among the saved drops, so it is saved
   * once), and the hold is saved with what the port's arm carries to it.
   */
  private journey(): Uint8Array {
    this.syncClock();
    const pl = this.player, at = this.flying.up ? this.ship.at : pl, held = this.planet ? this.arms?.holdJSON() : null;
    return encodeJourney({
      v: 1, clock: this.time, planet: this.planetId, x: at.x, y: at.y, z: at.z, yaw: this.yaw, pitch: this.pitch, shoulder: this.shoulder, aboard: this.aboard,
      jet: pl.jet, gear: this.gear, crew: this.crew, stores: this.stores, hold: held ? Cargo.fromJSON(held) : this.lander.hold, locker: this.lander.locker,
      oxygen: this.oxygen, shipAir: this.shipAir, ship: this.ship, chargeSize: this.chargeSize, voyage: this.voyage.toRecord(), station: this.station, market: this.market, office: this.office, fleet: this.fleet, stock: this.stock, mules: this.mules, her: this.her, orbits: this.orbits, hull: this.hull, jets: this.jets, arms: this.armSteps, contracts: this.contracts, special: this.special, memory: this.memory, surveys: this.surveys, ended: this.ended,
    });
  }

  /** This planet's ground now, as bytes. */
  private ground(): Uint8Array {
    const k = this.site!;
    this.arms?.keepRiders(this.base);
    k.bodies = this.crew.bodies;
    if (this.caughtUp) k.at = this.time;
    // One with nothing on it and its mule in the ship is no place yet.
    const list = this.sites.filter((s) => s !== k || !this.muleAboard || !siteEmpty(s));
    k.json = encodeSite(k);
    // A record that would not read again is never written.
    decodeSite(JSON.parse(k.json));
    return encodeGround({
      v: 1, sites: [], active: Math.max(0, list.indexOf(k)), drops: this.scene.savedDrops(), groundItems: this.groundItems.saved(), wrecks: this.ship.wrecks, heaps: this.heaps,
      sky: { offset: this.skyClock - this.time, pad: this.pad, real: true }, decor: this.scene.decor?.state,
    }, list.map((s) => (s.json ??= encodeSite(s))));
  }

  /** Queues the journey for writing now, and the ground it is on. */
  saveNow(): void {
    try {
      const ground = this.planet ? this.ground() : null, journey = this.journey();
      decodeJourney(journey);
      this.saves.save(journey, this.planet?.meta.id ?? null, ground);
    } catch (err) {
      console.warn(`The journey could not be saved: ${err instanceof Error ? err.message : String(err)}`);
      // Said once per visit, so saving can never stop without a word.
      if (!this.recordFailed) this.onMessage('Your progress could not be saved: the record could not be built.', true);
      this.recordFailed = true;
    }
    this.dirty = false;
    this.sinceSave = 0;
  }
}

/** m from a point to the nearest thing of yours on a world. */
const awayFrom = (g: GroundRecord | null) => (x: number, z: number): number =>
  Math.min(Infinity, ...(g?.sites ?? []).map((s) => siteDistance(s, x, z)), ...(g?.wrecks ?? []).map((w) => Math.hypot(w.x - x, w.z - z)));

/** A base with its models and its machines' working while its planet is open. */
interface Site extends SiteRecord { json: string | null; view: SiteView | null }
interface SiteView {
  baseView: BaseView;
  beltView: BeltView;
  builderView: BuilderView;
  muleModel: MuleModel;
  arms: BaseArms;
  yardWork: YardWork;
  cages: Map<number, LiftCage>;
  snapped: Set<number>;
  shape: BaseShape;
}
