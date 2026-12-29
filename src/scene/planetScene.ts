import * as THREE from 'three';
import { buildFarLand } from '../render/farLand';
import { TUNING as T } from '../data/tuning';
import { DecorField, type DecorHit } from '../decor/field';
import { KIND, KINDS, WORLD_ROCK } from '../decor/kinds';
import { BIG, perSide, SMALL } from '../decor/scatter';
import { H, KIND_AT, LIFT, reachOf, standOf, STRIDE, topOf, X, Y, Z } from '../decor/shape';
import { decorPickups, lumpSpots } from '../decor/yield';
import type { DecorState } from '../decor/state';
import { REGOLITH } from '../geology/materials';
import { tileCount, tileRect } from '../geology/volume';
import type { PlanetData } from '../planetgen/generate';
import type { HeightField } from '../planetgen/heightField';
import { AtmosphereRig } from '../render/atmosphere';
import { SkyView } from '../render/skyView';
import { SpaceView } from '../render/spaceView';
import { WeatherView, type WeatherLook } from '../render/weatherView';
import type { WeatherNow } from '../weather/weather';
import type { StarSystem } from '../sky/system';
import type { SkyNow } from '../sky/sky';
import { buildChunkData } from '../render/chunkGeometry';
import { lookOf, WORLD_LOOKS } from '../render/presets';
import { loadQuality, QUALITY, saveQuality, type Quality } from '../render/quality';
import { isLit, LightTexture } from '../render/lightShader';
import { patchObjectMaterial, type PatchOptions } from '../render/objectPatch';
import { anchorOf, drawSome, newOuts, type DrawJob, type MeshOut } from '../decor/mesh';
import {
  buildLooseMeshes, buildUniqueMeshes, createDecorKit, disposeDecorMesh, disposeRolling, hideInstance, InstanceBatch, rollingMesh,
  VentPuffs, type DecorKit, type DecorMesh,
} from '../render/decorView';
import type { SiteFn } from '../render/rocks';
import { SurfaceSampler, type SurfaceSample } from '../render/surfaceSampler';
import {
  createCurveDepthMaterial, createHoleDepthMaterial, createHoleUniforms, createTerrainMaterial, createWorldUniforms, holeMaterial,
  type HoleUniforms, type WorldUniforms,
} from '../render/terrainMaterial';
import type { AimHit } from '../voxel/aim';
import type { BlockInfo } from '../voxel/blockInfo';
import { PLACED, columnKey, type BlockGrids } from '../voxel/blocks';
import { voxelWorld, type BuiltMesh } from '../voxel/builder';
import { ChunkStreamer } from '../voxel/chunks';
import { LightGrid, type LampCell } from '../voxel/light';
import { VoxelClient } from '../voxel/client';
import { chargeDamage, crackStage, health, tierDamage, type BlockDamage } from '../voxel/damage';
import type { Drop, Pickup, SavedDrop } from '../voxel/drops';
import type { PlaceSource } from '../voxel/inventory';
import { CHUNK as VOXEL_CHUNK, raycastSolid, type Vec3 } from '../voxel/solidity';
import {
  borerLayer, chargeBlocks, mergeReports, newReport, vehicleSlice,
  type BlockPos, type BrokenBlock, type DigReport, type PlaceResult, type ToolId,
} from '../voxel/tools';
import { borerStep, type Borer } from '../viewer/borer';
import { CarvableLayer, CarveBatch } from '../viewer/carvable';
import type { ReportLine } from '../viewer/digReport';
import type { OreCell, OrePalette } from '../viewer/geoRender';
import { DIFFICULTY_COLORS, typeOf } from '../viewer/model';
import { DigSession, type DigChange } from './digSession';
import { LaserBeam } from './laserBeam';

/** Chunks are CHUNK × CHUNK grid cells; every LOD step below divides CHUNK. */
const CHUNK = 100;
/** Level of detail by distance from the camera: [max distance in metres, cell step]. */
const LODS: [number, number][] = [[260, 1], [600, 2], [1300, 4], [Infinity, 10]];

/** Numbers for checking the digging budgets from the browser console. */
export interface DigStats {
  chunks: number;
  meshMsMedian: number;
  lastCarveFrames: number;
  usingWorker: boolean;
  /** Frames drawn since the view opened. */
  frames: number;
}

/** The 3D bar's tool choice: flying only, or one of the four block tools. */
export type DigTool = 'fly' | ToolId;
/** A taker that refuses every drop. */
const NEVER = (): boolean => false;

export interface SceneOptions {
  /** The world's star system (day and night design): the sky moves with setSky. Without it the sun stands still (the viewer). */
  sky?: StarSystem;
  /** Viewer only: see-through ground. */
  ghost?: boolean;
  /** Viewer only: ore boxes for the x-ray view. */
  ore?: OreCell[];
  palette: OrePalette;
  /** Draw pad rings and beacons (both pages). */
  pads?: boolean;
  /** Block digging; absent means a look-only scene. */
  voxel?: { bytes: Uint8Array; blocks: BlockGrids; damage: BlockDamage; log?: (m: string) => void };
  /** The owner adds its lights after open and then calls warmShaders, so open leaves the shaders to that. */
  warmLater?: boolean;
}

interface Chunk {
  ci: number;
  ck: number;
  step: number;
  mesh: THREE.Mesh | null;
  /** The decor drawn on this chunk (the big pass). */
  decor: DecorMesh[];
  /** The ring the meshes were built for; -1 when unbuilt or to be rebuilt. */
  ring: number;
  /**
   * A build in progress, spread over frames: the next square to join (k), the square whose pieces are being added
   * (job), and what they go to: unique pieces for the near ring (outs), pool instances beyond (batch); its vents.
   */
  pending: {
    ring: number; k: number; min: number; job: DrawJob | null; outs: MeshOut[] | null; batch: InstanceBatch | null;
    vents: { id: number; x: number; y: number; z: number }[];
  } | null;
  /** The vents drawn here (ring 0 only), for the plumes. */
  vents: { id: number; x: number; y: number; z: number }[];
  material: THREE.MeshStandardMaterial | null;
}

/** What the rock scatterer needs to know about a ground point: height, slope in degrees and surface material. */
export function rockSite(p: PlanetData, sampler: SurfaceSampler): SiteFn {
  const tmp: SurfaceSample = { material: 0, under: 0 };
  const f: HeightField = p.heights;
  return (x, z) => {
    const height = f.height(x, z);
    const dx = (f.height(x + 1, z) - f.height(x - 1, z)) / 2;
    const dz = (f.height(x, z + 1) - f.height(x, z - 1)) / 2;
    const slope = (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI;
    sampler.sample(x, height, z, tmp);
    return { material: tmp.material, slope, height, under: tmp.under };
  };
}

/** Clones of a sky group's parts, sharing its geometry and materials, for the compile stand scene (adding the live group would pull it out of the scene). */
export function skyStandIns(group: THREE.Object3D): THREE.Object3D[] {
  return group.children.map((c) => c.clone());
}

/**
 * s from the last frame to this one, 0 to 0.1. Opening a world holds the page up for seconds, and the first frame after it
 * can carry a stamp from before: time never runs back (a clock below 0 would be saved, and dropped as broken on loading).
 */
export const frameStep = (now: number, last: number): number => Math.max(0, Math.min(0.1, (now - last) / 1000));

/** The surface hemisphere light follows the rig's present sky (day and night design). */
export function paintSurfaceHemi(rig: AtmosphereRig): void {
  const h = rig.surfaceHemi;
  rig.hemi.intensity = h.intensity;
  rig.hemi.color.copy(h.sky);
  rig.hemi.groundColor.copy(h.ground);
}

/** Surface background, fog and sky light from the rig's present sky. */
export function paintSurfaceSky(rig: AtmosphereRig, scene: THREE.Scene, rigFog: THREE.Scene['fog']): void {
  (scene.background instanceof THREE.Color ? scene.background : (scene.background = new THREE.Color())).copy(rig.horizonColour());
  scene.fog = rigFog;
  paintSurfaceHemi(rig);
}

/**
 * How to draw the view from where the camera is:
 * - surface: above the ground;
 * - pit: below the old ground in open space that is open to the sky (a crater, pit or shaft): solid ground, surface sky;
 * - cave: in open space with rock overhead (a natural cave or a tunnel): solid ground lit by the lamp, underground sky;
 * - xray: inside rock, or with Ghost ground on: the see-through view.
 * Solidity is NaN until the underground is unpacked; NaN <= 0 is false, so that reads as rock (preflight D15).
 */
export type ViewMode = 'surface' | 'pit' | 'cave' | 'xray';
export function viewMode(under: boolean, ghost: boolean, solidity: number, roofed: boolean): ViewMode {
  if (ghost) return 'xray';
  if (!under) return 'surface';
  if (!(solidity <= 0)) return 'xray';
  return roofed ? 'cave' : 'pit';
}

/**
 * Stand-in meshes for shader warming, one per solid material: plain meshes for `plain`, and one-instance meshes with a
 * per-instance colour for `instanced` (the rocks and drops are drawn so, and that colour is part of the program).
 * Missing materials are skipped.
 */
export function solidStandIns(geo: THREE.BufferGeometry, plain: THREE.Material[], instanced: (THREE.Material | undefined)[]): THREE.Mesh[] {
  const out: THREE.Mesh[] = plain.map((m) => new THREE.Mesh(geo, m));
  for (const m of instanced) {
    if (!m) continue;
    const mesh = new THREE.InstancedMesh(geo, m, 1);
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    out.push(mesh);
  }
  return out;
}

/** Adds a list's pieces to a batch of pool instances while `more()` allows, at least one each call; true when all are in. */
function addSome(job: DrawJob, batch: InstanceBatch, minSize: number, more: () => boolean): boolean {
  for (let first = true; job.i < job.ids.length && (first || more()); first = false) batch.add(job.data, job.ids, job.i++, minSize);
  return job.i >= job.ids.length;
}

/** About the most one generated piece costs (detail 2), ms: the margin the build budget keeps for the next piece. */
const PIECE_MS = 0.12;

/** The vents among joined pieces, with the top of each for its plume. */
function ventsIn(data: Float32Array, ids: Float64Array): { id: number; x: number; y: number; z: number }[] {
  const out: { id: number; x: number; y: number; z: number }[] = [];
  for (let i = 0; i < ids.length; i++) {
    const o = i * STRIDE;
    if (data[o + KIND_AT] === KIND.vent) out.push({ id: ids[i], x: data[o + X], y: topOf(data, o), z: data[o + Z] });
  }
  return out;
}

/** Checks for rock over the camera in open space come every T.voxel.roofCheck seconds; one probes up to the old ground. */
const UP = { x: 0, y: 1, z: 0 };
/** Scratch for drawing the drops each frame without allocating. */
const DROP_SCRATCH = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), at: new THREE.Vector3(), sc: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };

/**
 * The drawn planet shared by the viewer and the game: terrain chunks whose detail follows the camera, the carvable
 * block layer, rocks, sky and light, the block tools, charges and their blast, and the drops. The owner moves the
 * camera in `onFrame`; the scene then steps the tools, follows the camera and draws.
 * Going below the surface turns the ground into a faint ceiling so the buried ore can be seen.
 */
export class PlanetScene {
  readonly camera = new THREE.PerspectiveCamera(65, 1, 0.2, 9000);
  /** Lines of picture, fewer than the window has, as on the simulator's old screen; 0: as sharp as the quality says. */
  lines = 0;
  /** The digging logic; null when closed or look-only. */
  dig: DigSession | null = null;
  /** Runs before the scene steps each frame: the owner moves the camera here. */
  onFrame: (dt: number) => void = () => {};
  /** Runs after the scene stepped each frame, before it draws. */
  afterFrame: (dt: number) => void = () => {};
  /** Drawn over the finished picture (the helmet's glass), not while the scene is covered; `warm` compiles it ahead. */
  overlay: { warm(r: THREE.WebGLRenderer): void; draw(r: THREE.WebGLRenderer): void } | null = null;
  /** A break's report, or the running total of a borer shaft or a vehicle drive; `note` says why the borer stopped. */
  onDug: (r: DigReport, note?: ReportLine) => void = () => {};
  /** Chunks whose block grids changed (a break or a placement), for saving and the map, and the blocks changed. */
  onBlocks: (changed: string[], at: BlockPos[]) => void = () => {};
  /** The blocks a tool broke, whoever held it. */
  onBroken: (blocks: readonly BrokenBlock[]) => void = () => {};
  /** Block damage changed (a tool wore a block down, or a block broke or was placed), for saving. */
  onDamage: () => void = () => {};
  /** A charge went off: its centre and sphere diameter in blocks. */
  onBlast: (at: Vec3, size: number) => void = () => {};
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private planet: PlanetData | null = null;
  private chunks: Chunk[] = [];
  /** Skirts hide cracks between detail levels; they are hidden whenever the ground is see-through. */
  private skirtMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  private rig: AtmosphereRig | null = null;
  /**
   * Light underground (mines design, 1): one grid and its texture per scene, not per visit, for the window's arrays
   * are large. A cell is open where the ground's solidity at its middle is at most 0; with no dig session, or not yet
   * loaded (NaN), it is closed.
   */
  private readonly lightGrid = new LightGrid({
    open: (ix, iy, iz) => (this.dig?.solidAt(ix + 0.5, iy + 0.5, iz + 0.5) ?? NaN) <= 0,
    ground: (x, z) => this.planet?.heights.height(x, z) ?? 0,
  });
  private readonly lightTex = new LightTexture(this.lightGrid);
  /** The underground tiles the light grid has seen loaded (1), so a tile that loads later lights its part of the window. */
  private lightTiles = new Uint8Array(0);
  /** The volume's load revision the light grid last looked at. */
  private lightLoaded = -1;
  /** The grid has not been worked out for this visit yet (open defers it to the first frame). */
  private lightStale = true;
  private world: WorldUniforms = createWorldUniforms(WORLD_LOOKS.moon, this.lightTex.uniforms);
  private sampler!: SurfaceSampler;
  private decorKit: DecorKit | null = null;
  /** The planet's decor as the game and the renderer see it; null when closed. */
  decor: DecorField | null = null;
  private puffs: VentPuffs | null = null;
  /** The small pass of every square within rings.near of the camera, and its build in progress. */
  private near: DecorMesh[] = [];
  /** The squares to draw (pairs of indices), the next to look at, and the square being drawn now. */
  private nearBuild: { list: number[]; k: number; job: (DrawJob & { sq: number; outs: MeshOut[] }) | null } | null = null;
  /** The near layer's meshes by square (this.near holds them all), kept so a new camera square draws only what is new. */
  private nearParts = new Map<number, DecorMesh[]>();
  /** Drawn squares to draw again (the ground changed, or a visit's state came); their meshes stay until then. */
  private readonly nearStale = new Set<number>();
  /**
   * What joining a square costs, ms (measured), so a frame can tell if it fits: one the field has built (a copy of its
   * live pieces, smoothed), and one it must build first (a slowly falling maximum).
   */
  private joinMs = 0.2;
  private squareMs = 1.5;
  /** The decor shadow programs' stand-ins and the frames they have been drawn (warmDecorShadow). */
  private shadowWarm: { meshes: THREE.Mesh[]; frames: number } | null = null;
  /** Frames in a row a chunk build waited for time: at 3 the near layer gives way for a frame. */
  private chunkIdle = 0;
  private nearKey = '';
  private nearDirty = true;
  /** The decor pieces moved from where the scatter put them, and the wrecks. */
  private moved: DecorMesh[] = [];
  private movedState: DecorState | null = null;
  private movedRevision = -1;
  private movedDirty = true;
  /** Where the camera was when the moved layer was built: it holds rolled pieces within rings.mid of there. */
  private readonly movedAt = new THREE.Vector3(Infinity, 0, Infinity);
  /** Set while decorGroundChanged runs, so redrawDecor can tell a ground change from a break or a move. */
  private groundChange = false;
  /** Pieces rolling now, each drawn by its own mesh until it stops (procedural decor design, 4). */
  private readonly rolling = new Map<number, THREE.Group>();
  private readonly anchor = [0, 0, 0];
  private readonly ventList: { id: number; x: number; y: number; z: number }[] = [];
  /** The chunks nearest the camera first, sorted when it crosses into another chunk. */
  private byDistance: Chunk[] = [];
  private orderKey = '';
  /** The session set the decor state: it builds the decor round the player and the mule; the viewer builds its own. */
  private decorManaged = false;
  private decorCovers: (x: number, z: number) => boolean = () => false;
  private decorVents: () => readonly { x: number; y: number; z: number }[] = () => this.ventsDrawn();
  private curveDepth: THREE.MeshDepthMaterial | null = null;
  private quality: Quality = 'high';
  private rigFog: THREE.Scene["fog"] = null;
  private underFog = new THREE.Fog(0x000000, 15, 220);
  private skyView: SkyView | null = null;
  private weatherView: WeatherView | null = null;
  /** Meteors, and the ice moon's geysers (day and night design, 9). */
  spaceView: SpaceView | null = null;
  private readonly darkBg = new THREE.Color();
  private readonly hemiUnderSky = new THREE.Color(0xffffff);
  private readonly hemiUnderGround = new THREE.Color(0x888888);
  private see = false;
  private readonly focus = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  /** Number of chunks updateDecor may start building on its next call; reset to 1 after each call. */
  private rockBudget = 1;
  private ore: THREE.InstancedMesh | null = null;
  private orePalette: OrePalette = [];
  private lamp = new THREE.PointLight(0xfff2dd, 0, 60, 1.2);
  private plain: THREE.Mesh | null = null;
  /** The land past the survey's edge, out to the horizon of a ship in the air. */
  private farLand: THREE.Mesh | null = null;
  private ghost = false;
  private underground = false;
  private running = false;
  /** Bumped by every open and close, so a loop from an earlier open stops even when the scene reopened within one frame. */
  private loopToken = 0;
  private last = 0;
  private sinceLod = 0;
  private resizeObs = new ResizeObserver(() => this.resize());
  private hole: HoleUniforms | null = null;
  private holeDepth: THREE.MeshDepthMaterial | null = null;
  private client: VoxelClient | null = null;
  private carvable: CarvableLayer | null = null;
  private seamMat: THREE.MeshStandardMaterial | null = null;
  private dropMesh: THREE.InstancedMesh | null = null;
  /** The rocks of the heaps of thrown-out things, under the drops' own material so nothing new compiles. */
  private heapMesh: THREE.InstancedMesh | null = null;
  /** The drops revision the instance colours were last written for, and the colour per material or ore slot. */
  private dropRevision = -1;
  private dropColours = new Map<number, THREE.Color>();
  /** The beam's colour on each decor kind. */
  private decorColours = new Map<number, THREE.Color>();
  /** The damage revision onDamage was last called for. */
  private damageRevision = 0;
  /** The block the tool points at, and what it is. */
  private aimedHit: AimHit | null = null;
  private aimedInfo: BlockInfo | null = null;
  /** The decor piece the tool points at, in front of any block (it then clears aimedHit). */
  private decorHit: DecorHit | null = null;
  private readonly decorOut: DecorHit = { id: -1, dist: 0, x: 0, y: 0, z: 0 };
  /** The decor groups a tool reaches this step (reused, so a step allocates nothing). */
  private readonly decorGroups: number[] = [];
  /** A broken decor group's floats, the tool and how many lumps it dropped (the session spills a wreck, says what happened). */
  onDecorBroken: (members: Float32Array, tool: ToolId, lumps: number) => void = () => {};
  private outline: THREE.LineSegments | null = null;
  private faceMark: THREE.Mesh | null = null;
  /** While true no game time passes here: fuses, the blast effect and drops stand still (the pause menu). Drawing goes on. */
  private held = false;

  /** Another picture lies over the whole view: nothing is drawn behind it. */
  covered = false;
  /** Holds or releases the scene's own game time (set by the session while its pause menu is up). */
  setHeld(on: boolean): void {
    this.held = on;
  }

  /** Charges set and burning: the block each sits on, the face it sits on, its size, its tier and the seconds left on its fuse. */
  private charges: { at: BlockPos; normal: Vec3; size: number; tier: number; fuse: number; mark: THREE.Mesh }[] = [];
  /** Whether tools may act (setActive). */
  private activeOn = false;
  /** The hand laser has power (setToolPowered): without it the beam does not show and nothing is dug. */
  private powered = true;
  /** The vehicle's drive key is held (setDriving). */
  private driving = false;
  /** Extra metres added to every reach (setReachBonus). */
  private reachBonus = 0;
  /** How far a charge is set (setChargeReach): the viewer's default, the game's throw. */
  private chargeReach: number = T.tools.charge.reach;
  /** What collects the drops, how near they must come, and the point they fly to (null: the camera). */
  private take: ((p: Pickup) => boolean) | null = null;
  private pickupRadius: number | undefined = undefined;
  private pickupPoint: Vec3 | null = null;
  /** How far drops may be aimed at (setDropAim; null: not aimed), the one aimed this frame and its outline. */
  private dropReach: number | null = null;
  private dropHit: Drop | null = null;
  private dropOutline: THREE.LineSegments | null = null;
  private dropOutlineOn = true;
  private chargeMark: THREE.Mesh | null = null;
  /**
   * The blast effect: a light pulse and a shock ring, kept in the scene for the whole visit (a light added or
   * removed later would recompile every lit material), and the seconds since the last blast with its sphere size.
   */
  private blastLight: THREE.PointLight | null = null;
  private blastShock: THREE.Mesh | null = null;
  private blast: { t: number; size: number } | null = null;
  /** The laser's beam, built with the block marks; its light stays in the scene like the blast's. */
  private beam: LaserBeam | null = null;
  /** Where the beam starts (setMuzzle); null: a point offset from the camera (laserBeam.muzzle). */
  private muzzle: Vec3 | null = null;
  private readonly muzzleAt = new THREE.Vector3();
  private readonly blastAxis = new THREE.Vector3();
  private dugColumns = new Set<string>();
  /** Chunks whose mesh reads a dig grid; kept carvable as far out as their dug columns. */
  private dugChunks = new Set<string>();
  private cave = false;
  private mode: ViewMode = 'surface';
  private hasRoof = false;
  private roofAge = Infinity;
  private frame = 0;
  private carveFrame = -1;
  private lastCarveFrames = -1;
  private readonly pendingCarve = new Set<string>();
  /** The carves of this task, sent together from a microtask: grids first, then one urgent re-mesh per chunk. */
  private readonly carves = new CarveBatch({
    sendGrids: (keys) => this.client?.sendGrids(keys),
    remesh: (keys) => this.remeshCarved(keys),
  });
  private tool: DigTool = 'fly';
  private tier = 1;
  private chargeSize = Math.round((T.blockDig.chargeMin + T.blockDig.chargeMax) / 2);
  /** The mouse button is held with a tool selected (the laser breaks the aimed block). */
  private firing = false;
  /** The shaft being bored, and its running report. */
  private borer: Borer | null = null;
  private borerReport: DigReport | null = null;
  /** The vehicle drive's running report while its drive key is held. */
  private driveReport: DigReport | null = null;
  /** Seconds since a running report was last shown. */
  private sinceReport = 0;
  /** Blocks the owner keeps whole (the game's module footprints): no tool damages them. */
  private protect: ((b: BlockPos) => boolean) | null = null;

  constructor(private host: HTMLElement) {}

  /** The canvas drawn into; null while closed. */
  canvas(): HTMLCanvasElement | null {
    return this.renderer?.domElement ?? null;
  }

  /** Opens a planet. Set the camera's position before: the first detail levels are built round it. */
  open(p: PlanetData, opts: SceneOptions): void {
    this.close();
    const voxel = opts.voxel;
    this.planet = p;
    this.ghost = opts.ghost ?? false;
    const type = typeOf(p);
    const look = WORLD_LOOKS[type.id];
    this.quality = loadQuality();
    const q = QUALITY[this.quality];
    this.world = createWorldUniforms(look, this.lightTex.uniforms);
    this.sampler = new SurfaceSampler(p.volume);
    this.underground = false;
    this.cave = false;
    this.mode = 'surface';
    this.hasRoof = false;
    this.roofAge = Infinity;
    this.see = false;
    const f = p.heights;
    const { min } = f.minMax();

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(q.pixelRatio, window.devicePixelRatio));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.host.appendChild(r.domElement);
    r.domElement.tabIndex = 0;
    this.resizeObs.observe(this.host);

    this.scene = new THREE.Scene();
    // In the scene so the owner can hang objects on it (the game's tool in first person).
    this.scene.add(this.camera);
    this.rig = new AtmosphereRig(this.scene, look.atmosphere, q, opts.sky?.suns.length ?? 1);
    this.rigFog = this.scene.fog;
    if (opts.sky) {
      this.skyView = new SkyView(opts.sky, !look.atmosphere.stars);
      this.scene.add(this.skyView.group);
      this.spaceView = new SpaceView(type.id === 'ice');
      this.scene.add(this.spaceView.group);
      if (!look.atmosphere.stars) {
        this.weatherView = new WeatherView();
        this.scene.add(this.weatherView.group);
      }
    }
    this.skirtMat.color.set(lookOf(REGOLITH, type.id).color);
    // The skirt material lives as long as the scene: last visit's patch and mark go.
    this.skirtMat.userData = {};
    this.skirtMat.onBeforeCompile = () => {};
    this.skirtMat.customProgramCacheKey = () => 'skirt-flat';
    if (voxel) this.hole = createHoleUniforms();
    if (this.hole) holeMaterial(this.skirtMat, this.hole, this.world, 'skirt', this.lightTex.uniforms);
    else this.curved(this.skirtMat);
    this.skirtMat.needsUpdate = true;
    this.decorKit = createDecorKit(p.meta.seed, p.meta.typeId, this.world);
    this.warmDecorShadow();
    const g = p.meta.geology;
    this.decor = new DecorField({
      seed: p.meta.seed, typeId: p.meta.typeId, size: p.heights.size, style: look.rocks, site: rockSite(p, this.sampler),
      height: (x, z) => p.heights.height(x, z), landforms: g.landforms, deposits: g.deposits, palette: g.commodities,
      pads: p.meta.landingAreas,
    });
    this.decor.onChange = (x0, z0, x1, z1) => this.redrawDecor(x0, z0, x1, z1);
    this.decor.onRoll = (id, q) => this.rollDrawn(id, q);
    // A regrown vent (procedural decor design, 6) is drawn again: its chunk and the near layer are built again.
    this.decor.onReturn = (x0, z0, x1, z1) => {
      this.groundChange = true;
      try {
        this.redrawDecor(x0, z0, x1, z1);
      } finally {
        this.groundChange = false;
      }
    };
    this.puffs = new VentPuffs(this.scene);
    this.decorManaged = false;
    this.decorCovers = () => false;
    this.near = [];
    this.nearBuild = null;
    this.nearParts.clear();
    this.nearStale.clear();
    this.nearDirty = true;
    this.byDistance = [];
    this.moved = [];
    this.freeRolling();
    this.movedState = null;
    this.movedDirty = true;
    this.curveDepth = this.world.uCurve.value > 0 ? createCurveDepthMaterial(this.world) : null;
    if (voxel && this.hole) {
      this.damageRevision = voxel.damage.revision;
      this.dugColumns = voxel.blocks.columns();
      this.dugChunks = voxel.blocks.meshKeys();
      const dig = (this.dig = new DigSession(
        { heights: p.heights, volume: p.volume, seed: p.meta.seed, commodities: p.meta.geology.commodities.length, gravity: type.gravity },
        voxel.blocks, voxel.damage,
      ));
      dig.onChange = (c) => this.blocksChanged(c);
      dig.onBroken = (b) => this.onBroken(b);
      const field = dig.field, decor = this.decor;
      decor.setGround({
        // The old keepRocks rule (design, 9): half a metre under a dug column's ground must still be solid (NaN keeps it).
        holds: (x, y, z) => !this.isDug(x, z) || !(field.solidity(x, y - 0.5, z) <= 0),
        covered: (x, y, z) => this.placedAt(x, y, z) || this.decorCovers(x, z),
      });
      this.client = new VoxelClient({ bytes: voxel.bytes, world: voxelWorld(p), blocks: voxel.blocks, log: voxel.log });
      this.buildBlockMarks();
      // Flat worlds get it too, or height tiles over a dug pit would cast their shadow into it.
      this.holeDepth = createHoleDepthMaterial(this.world, this.hole);
      // The seam skirt wears the regolith look of the terrain material (same program), not a flat colour.
      this.seamMat = createTerrainMaterial(this.world, [REGOLITH], type.id);
      this.carvable = new CarvableLayer({
        scene: this.scene, streamer: new ChunkStreamer(p.heights, p.volume.grid.yBottom), heights: p.heights, client: this.client,
        material: (slots, surface) => {
          const m = surface && this.hole ? createTerrainMaterial(this.world, slots, type.id, this.hole, -1) : createTerrainMaterial(this.world, slots, type.id);
          this.styleTerrain(m);
          return m;
        },
        seamMaterial: this.seamMat, hole: this.hole, depthMaterial: this.curveDepth,
        onInstalled: (r, urgent) => this.onVoxelMesh(r, urgent),
        log: voxel.log,
      });
    }
    this.lamp = new THREE.PointLight(0xfff2dd, 0, 60, 1.2);
    this.scene.add(this.lamp);

    // Plain around the survey area, matching the height field's flat surroundings.
    const plainMat = new THREE.MeshLambertMaterial({ color: lookOf(REGOLITH, type.id).color });
    if (this.hole) holeMaterial(plainMat, this.hole, null, 'plain', this.lightTex.uniforms);
    else this.curved(plainMat);
    const plain = (this.plain = new THREE.Mesh(new THREE.PlaneGeometry(f.size + 16000, f.size + 16000), plainMat));
    plain.rotation.x = -Math.PI / 2;
    plain.position.set(f.size / 2, min - 0.3, f.size / 2);
    // A flat quad cannot follow the curved horizon, so curved worlds go without it.
    plain.visible = this.world.uCurve.value <= 0;
    this.scene.add(plain);
    this.addFarLand(p);

    const per = f.size / f.spacing / CHUNK;
    for (let ck = 0; ck < per; ck++) for (let ci = 0; ci < per; ci++) this.chunks.push({ ci, ck, step: 0, mesh: null, decor: [], ring: -1, pending: null, vents: [], material: null });

    this.orePalette = opts.palette;
    if (opts.ore) this.buildOre(opts.ore, opts.palette, p.meta.geology.grid.cell);
    if (opts.pads) this.buildPads(p);

    // The light grid is worked out on the first frame, round wherever the owner has put the camera by then, once.
    this.lightTiles = new Uint8Array(tileCount(p.volume.grid));
    this.lightLoaded = p.volume.loadRevision;
    for (let t = 0; t < this.lightTiles.length; t++) this.lightTiles[t] = p.volume.isLoaded(t) ? 1 : 0;
    this.lightStale = true;

    this.updateLod(Infinity);
    this.applyMode(true);
    if (!opts.warmLater) this.prewarm();
    this.resize();
    this.running = true;
    this.last = performance.now();
    const token = ++this.loopToken;
    const loop = (now: number) => {
      if (token !== this.loopToken || !this.running || !this.renderer) return;
      const dt = frameStep(now, this.last);
      this.last = now;
      this.frame++;
      this.onFrame(dt);
      if (token !== this.loopToken || !this.running || !this.renderer) return;
      this.step(dt);
      this.afterFrame(dt);
      if (!this.covered) {
        this.renderer.render(this.scene, this.camera);
        this.overlay?.draw(this.renderer);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** Stand-in materials that keep the see-through shader variants compiled; freed in close. */
  private warm: THREE.Material[] = [];
  private warmGeo: THREE.BufferGeometry | null = null;
  private warmOre: THREE.InstancedMesh[] = [];

  /**
   * Compiles the see-through variants once the owner has added its lights (the game's cabin and helmet lamps): a program
   * is built for the scene's count of lights, so ones compiled before them would be built again on first use.
   */
  warmShaders(): void {
    this.prewarm();
    if (this.renderer) this.overlay?.warm(this.renderer);
  }

  /**
   * Compiles the see-through (ghost and underground) shader variants in the background. Compiled on first use
   * instead, they froze the view for seconds on Windows the first time the camera went under the ground.
   */
  private prewarm(): void {
    const r = this.renderer, p = this.planet;
    // Without parallel compiling, compiling ahead would itself block, so leave it to first use.
    if (!r || !p || !r.extensions.has('KHR_parallel_shader_compile')) return;
    let g = this.warmGeo;
    if (!g) {
      g = this.warmGeo = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
      g.setAttribute('aW0', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
      g.setAttribute('aW1', new THREE.BufferAttribute(new Float32Array(12), 4));
      g.setAttribute('aUnder', new THREE.BufferAttribute(new Float32Array(12), 4));
      g.setAttribute('aCut', new THREE.BufferAttribute(new Float32Array(12), 4));
      g.setAttribute('aGlint', new THREE.BufferAttribute(new Float32Array(12), 4));
      g.setIndex([0, 1, 2]);
    }
    const slots = [REGOLITH]; // any material: the slot uniforms do not change the compiled program
    const terrain = (under: boolean) => {
      const m = createTerrainMaterial(this.world, slots, p.meta.typeId);
      m.transparent = true;
      m.depthWrite = false;
      m.opacity = under ? 0.16 : 0.4;
      m.side = under ? THREE.DoubleSide : THREE.FrontSide;
      this.warm.push(m);
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      return mesh;
    };
    const fog = this.scene.fog;
    const compile = (fogNow: THREE.Scene['fog'], meshes: THREE.Object3D[]) => {
      const stand = new THREE.Scene();
      stand.add(...meshes);
      this.scene.fog = fogNow;
      r.compileAsync(stand, this.camera, this.scene).catch(() => undefined);
    };
    // The solid materials, as they are drawn in a cave (and around the x-ray ground): opaque terrain, the seam skirt and
    // the instanced rocks and drops. Those not yet in the scene when this runs are stood in for under both fogs.
    const solids = () => {
      const m = createTerrainMaterial(this.world, slots, p.meta.typeId);
      this.warm.push(m);
      // The decor materials draw both instanced (the pool, far) and plain (the merged near pieces): both programs warm.
      const decorMats = this.decorKit ? this.decorKit.materials : [];
      const out = solidStandIns(g, [m, ...(this.seamMat ? [this.seamMat] : []), ...decorMats], [...decorMats, this.dropMesh?.material as THREE.Material | undefined]);
      for (const o of out) if (o instanceof THREE.InstancedMesh) this.warmOre.push(o);
      return out;
    };
    const underMeshes: THREE.Object3D[] = [terrain(true), ...solids()];
    if (this.ore) {
      const ore = new THREE.InstancedMesh(g, this.ore.material, 1);
      this.warmOre.push(ore);
      underMeshes.push(ore);
    }
    // The laser's beam fires above and below ground: its materials compile under both fogs, ahead of the first firing.
    if (this.beam) underMeshes.push(...this.beam.standIns(g));
    compile(this.underFog, underMeshes);
    // Everything already in the scene (the owner's figure, arms, mule and lander, the height tiles, skirt and plain) is
    // compiled with the underground fog too: the first step under a roof or into the x-ray view drew them all with it,
    // and building those programs then froze the view for about 2 s.
    this.scene.fog = this.underFog;
    r.compileAsync(this.scene, this.camera).catch(() => undefined);
    // And under the surface fog, for what the owner shows only later (the game's cabin, shown while this runs): what is
    // on screen now would compile on the first frame anyway, so this links nothing more for it.
    this.scene.fog = this.rigFog;
    r.compileAsync(this.scene, this.camera).catch(() => undefined);
    // The seam skirt first shows a few seconds in, when the first carvable columns are ready. The skirt and plain with
    // the hole are on screen from the first frame; compiling them here lets them link in parallel with the rest.
    // The hole shadow depth is used by every height tile, so the first frame's shadow pass compiles it.
    const surface: THREE.Object3D[] = [terrain(false), new THREE.Mesh(g, this.skirtMat), ...solids(), ...(this.skyView ? skyStandIns(this.skyView.group) : []), ...(this.weatherView ? skyStandIns(this.weatherView.group) : []), ...(this.spaceView ? skyStandIns(this.spaceView.group) : [])];
    if (this.plain?.visible) surface.push(new THREE.Mesh(g, this.plain.material as THREE.Material));
    if (this.beam) surface.push(...this.beam.standIns(g));
    compile(this.rigFog, surface);
    this.scene.fog = fog;
  }

  setGhost(on: boolean): void {
    this.ghost = on;
    this.applyMode(true);
  }

  close(): void {
    this.running = false;
    this.loopToken++;
    this.resizeObs.disconnect();
    if (document.pointerLockElement) document.exitPointerLock();
    for (const c of this.chunks) {
      this.freeDecor(c);
      c.material?.dispose();
    }
    this.freeMeshes(this.near);
    this.freeMeshes(this.moved);
    this.near = [];
    this.moved = [];
    this.freeRolling();
    this.nearBuild = null;
    this.nearParts.clear();
    this.nearStale.clear();
    this.puffs?.dispose();
    this.puffs = null;
    this.decor = null;
    if (this.spaceView) {
      this.scene.remove(this.spaceView.group);
      this.spaceView.dispose();
      this.spaceView = null;
    }
    if (this.weatherView) {
      this.scene.remove(this.weatherView.group);
      this.weatherView.dispose();
      this.weatherView = null;
    }
    if (this.skyView) {
      this.scene.remove(this.skyView.group);
      this.skyView.dispose();
      this.skyView = null;
    }
    this.rig?.dispose();
    this.rig = null;
    this.freeDecorShadowWarm();
    this.decorKit?.dispose();
    this.decorKit = null;
    this.curveDepth?.dispose();
    this.curveDepth = null;
    this.skirtMat.dispose();
    for (const m of this.warm) m.dispose();
    this.warm = [];
    for (const o of this.warmOre) o.dispose();
    this.warmOre = [];
    this.warmGeo?.dispose();
    this.warmGeo = null;
    this.carvable?.dispose();
    this.carvable = null;
    this.client?.dispose();
    this.client = null;
    this.hole?.uHole.value.dispose();
    this.hole = null;
    this.holeDepth?.dispose();
    this.holeDepth = null;
    this.seamMat?.dispose();
    this.seamMat = null;
    (this.farLand?.material as THREE.Material | undefined)?.dispose();
    this.farLand = null;
    this.dig = null;
    this.dropMesh = null;
    this.heapMesh = null;
    this.dropRevision = -1;
    this.dropColours.clear();
    this.decorColours.clear();
    // The scene sweep below frees meshes only (the blast's shock sphere among them): the outline is a LineSegments and
    // the charge template is never added.
    this.outline?.geometry.dispose();
    (this.outline?.material as THREE.Material | undefined)?.dispose();
    this.outline = null;
    this.dropOutline?.geometry.dispose();
    (this.dropOutline?.material as THREE.Material | undefined)?.dispose();
    this.dropOutline = null;
    this.dropHit = null;
    this.dropReach = null;
    this.faceMark = null;
    this.chargeMark?.geometry.dispose();
    (this.chargeMark?.material as THREE.Material | undefined)?.dispose();
    this.chargeMark = null;
    this.blastLight = null;
    this.blastShock = null;
    this.blast = null;
    this.beam?.dispose();
    this.beam = null;
    this.aimedHit = null;
    this.aimedInfo = null;
    this.decorHit = null;
    this.charges = [];
    this.world.uCrack.value.set(0, 0, 0, 0);
    this.dugColumns = new Set();
    this.dugChunks = new Set();
    this.pendingCarve.clear();
    this.carves.clear();
    this.carveFrame = this.lastCarveFrames = -1;
    this.firing = this.activeOn = this.driving = false;
    this.powered = true;
    // The owner's settings start clean on the next open.
    this.take = null;
    this.pickupRadius = undefined;
    this.pickupPoint = null;
    this.muzzle = null;
    this.reachBonus = 0;
    this.chargeReach = T.tools.charge.reach;
    this.borer = null;
    this.borerReport = null;
    this.driveReport = null;
    this.scene.background = null;
    this.scene.fog = null;
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (!Array.isArray(o.material)) (o.material as THREE.Material).dispose();
      }
    });
    this.chunks = [];
    if (this.ore) this.ore.dispose();
    this.ore = null;
    this.planet = null;
    // Frees the light texture's copy on the graphics card; the scene keeps the texture, and the next visit uploads it.
    this.lightTex.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
  }

  // ---------- building ----------

  private buildChunk(c: Chunk, step: number): void {
    const p = this.planet!;
    const typeId = p.meta.typeId;
    const d = buildChunkData(p.heights, this.sampler, typeId, c.ci, c.ck, step, CHUNK);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(d.normals, 3));
    g.setAttribute('aW0', new THREE.BufferAttribute(d.weights0, 4));
    g.setAttribute('aW1', new THREE.BufferAttribute(d.weights1, 4));
    g.setAttribute('aUnder', new THREE.BufferAttribute(d.under, 4));
    g.setAttribute('aCut', new THREE.BufferAttribute(d.cut, 4));
    g.setAttribute('aGlint', new THREE.BufferAttribute(d.glint, 4));
    g.setIndex(new THREE.BufferAttribute(d.index, 1));
    g.addGroup(0, d.surfaceCount, 0);
    g.addGroup(d.surfaceCount, d.index.length - d.surfaceCount, 1);
    g.computeBoundingSphere();
    const mat = createTerrainMaterial(this.world, d.slots, typeId, this.hole ?? undefined);
    this.styleTerrain(mat);
    if (c.mesh) {
      c.mesh.geometry.dispose();
      c.material?.dispose();
      c.mesh.geometry = g;
      c.mesh.material = [mat, this.skirtMat];
    } else {
      c.mesh = new THREE.Mesh(g, [mat, this.skirtMat]);
      c.mesh.castShadow = c.mesh.receiveShadow = true;
      const depth = this.holeDepth ?? this.curveDepth;
      if (depth) c.mesh.customDepthMaterial = depth;
      this.scene.add(c.mesh);
    }
    c.material = mat;
    c.step = step;
    this.sampler.clear();
  }

  /** Applies the current see-through state to a terrain material. */
  private styleTerrain(mat: THREE.MeshStandardMaterial): void {
    mat.transparent = this.see;
    mat.opacity = !this.see ? 1 : this.underground ? 0.16 : 0.4;
    mat.depthWrite = !this.see;
    mat.side = this.see && this.underground ? THREE.DoubleSide : THREE.FrontSide;
    mat.needsUpdate = true;
  }

  private freeMeshes(list: readonly DecorMesh[]): void {
    for (const d of list) {
      this.scene.remove(d.mesh);
      disposeDecorMesh(d);
    }
  }

  /**
   * On curved worlds the decor casts shadows through the curve depth material, drawn plain (merged near pieces) and
   * instanced (the pool): a stand-in of each, invisible, stays in the scene for the first frames so their shadow
   * programs compile while the planet opens, not when the first decor comes into the shadow box.
   */
  private warmDecorShadow(): void {
    const kit = this.decorKit;
    if (!kit?.depth) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(9), 3));
    const plain = new THREE.Mesh(geo, kit.materials[0]), inst = new THREE.InstancedMesh(geo, kit.materials[0], 1);
    inst.setColorAt(0, new THREE.Color(1, 1, 1));
    for (const m of [plain, inst]) {
      m.castShadow = m.receiveShadow = true;
      m.customDepthMaterial = kit.depth;
      m.frustumCulled = false;
      this.scene.add(m);
    }
    this.shadowWarm = { meshes: [plain, inst], frames: 0 };
  }

  private freeDecorShadowWarm(): void {
    const w = this.shadowWarm;
    if (!w) return;
    for (const m of w.meshes) this.scene.remove(m);
    w.meshes[0].geometry.dispose();
    (w.meshes[1] as THREE.InstancedMesh).dispose();
    this.shadowWarm = null;
  }

  /** Frees the meshes of rolling pieces (a planet closes, or a visit's state comes). */
  private freeRolling(): void {
    for (const g of this.rolling.values()) {
      this.scene.remove(g);
      disposeRolling(g);
    }
    this.rolling.clear();
  }

  private addMeshes(list: readonly DecorMesh[]): void {
    for (const d of list) {
      d.mesh.visible = !this.see;
      this.scene.add(d.mesh);
    }
  }

  private freeDecor(c: Chunk): void {
    this.freeMeshes(c.decor);
    c.decor = [];
    c.ring = -1;
    c.pending = null;
    c.vents = [];
  }

  /** Marks a chunk to be built again (its meshes stay until the new ones are whole). */
  private dirtyChunk(c: Chunk): void {
    c.ring = -1;
    c.pending = null;
  }

  /** The see-through view hides every decor mesh, as it hid the rocks. */
  private showDecor(on: boolean): void {
    for (const c of this.chunks) for (const d of c.decor) d.mesh.visible = on;
    for (const d of this.near) d.mesh.visible = on;
    for (const d of this.moved) d.mesh.visible = on;
    for (const g of this.rolling.values()) g.visible = on;
  }

  /**
   * Draws the decor from the field in three rings by a chunk's nearest edge (design, 12): ring 0 within rings.near with
   * every piece, ring 1 within rings.mid without the smallest, ring 2 within the quality's range with only the large.
   * A chunk whose ring changed is built again, at most one started a frame and its squares joined 25 a frame; the near
   * layer (the small pass round the camera) and the moved layer follow the same way.
   */
  private updateDecor(): void {
    const p = this.planet, kit = this.decorKit, decor = this.decor;
    if (!p || !kit || !decor) return;
    if (this.shadowWarm && ++this.shadowWarm.frames > 10) this.freeDecorShadowWarm();
    const q = QUALITY[this.quality], R = T.decor.rings, S = T.decor.square, cam = this.camera.position;
    if (!this.decorManaged) {
      // No session builds the decor here (the viewer): build what the game would see.
      decor.want(cam.x, cam.z, R.near);
      decor.work(T.decor.game.ms);
    }
    const span = CHUNK * p.heights.spacing, per = Math.round(span / S), sides = perSide(decor.world);
    // The build budget (T.decor.game.ms a frame) is checked before each piece and each square, on what that step will
    // cost: a piece at most PIECE_MS, joining a square joinMs, or squareMs when the field must build it first.
    const B = T.decor.game.ms, t0 = performance.now();
    // A little is kept back for what follows a step unchecked (a square's meshes made, timer grain).
    const room = (end: number, cost = PIECE_MS) => performance.now() - t0 + cost <= end - 0.15;
    const joinCost = (si: number, sk: number) => (decor.ready(si, sk) ? this.joinMs : this.squareMs);
    const join = (si: number, sk: number, pass: typeof BIG | typeof SMALL) => {
      const built = decor.ready(si, sk), t = performance.now(), r = decor.liveSquare(si, sk, pass), ms = performance.now() - t;
      if (built) this.joinMs = this.joinMs * 0.7 + ms * 0.3;
      // Square builds vary a lot (0.3 to 5 ms on a dense world), so their cost is taken as a slowly falling maximum.
      else this.squareMs = Math.max(ms, this.squareMs * 0.9, 0.5);
      return r;
    };
    let starts = this.rockBudget;
    this.rockBudget = 1;
    const at = `${Math.floor(cam.x / span)},${Math.floor(cam.z / span)}`;
    if (at !== this.orderKey || this.byDistance.length !== this.chunks.length) {
      this.orderKey = at;
      const dist = (c: Chunk) => Math.hypot(cam.x - Math.max(c.ci * span, Math.min((c.ci + 1) * span, cam.x)), cam.z - Math.max(c.ck * span, Math.min((c.ck + 1) * span, cam.z)));
      this.byDistance = [...this.chunks].sort((a, b) => dist(a) - dist(b));
    }
    // The near layer: the small pass of every square within rings.near of the camera, a merged mesh per square. It
    // goes first, with half the budget, and keeps the squares it drew across camera squares.
    const key = `${Math.floor(cam.x / S)},${Math.floor(cam.z / S)}`;
    if (key !== this.nearKey) {
      this.nearKey = key;
      this.nearDirty = true;
    }
    if (this.nearDirty) {
      this.nearDirty = false;
      const list: number[] = [], inList = new Set<number>();
      for (let i = Math.floor((cam.x - R.near) / S); i <= Math.floor((cam.x + R.near) / S); i++) {
        for (let k = Math.floor((cam.z - R.near) / S); k <= Math.floor((cam.z + R.near) / S); k++) {
          if (i < 0 || k < 0 || i >= sides || k >= sides) continue;
          const dx = Math.max(i * S - cam.x, 0, cam.x - (i + 1) * S), dz = Math.max(k * S - cam.z, 0, cam.z - (k + 1) * S);
          if (Math.hypot(dx, dz) <= R.near) {
            list.push(i, k);
            inList.add(i * sides + k);
          }
        }
      }
      let gone = false;
      for (const [sq, meshes] of this.nearParts) {
        if (inList.has(sq)) continue;
        this.freeMeshes(meshes);
        this.nearParts.delete(sq);
        this.nearStale.delete(sq);
        gone = true;
      }
      if (gone) this.near = [...this.nearParts.values()].flat();
      // A square half drawn carries on if it is still in range.
      const job = this.nearBuild?.job;
      this.nearBuild = { list, k: 0, job: job && inList.has(job.sq) ? job : null };
    }
    // After three frames of a chunk build waiting, the near layer sits a frame out so the chunks get the whole budget.
    const nearEnd = this.chunkIdle >= 3 ? 0 : B / 2;
    let worked = false;
    for (let nb = this.nearBuild; nb && nearEnd > 0;) {
      if (!nb.job) {
        while (nb.k < nb.list.length) {
          const sq = nb.list[nb.k] * sides + nb.list[nb.k + 1];
          if (!this.nearParts.has(sq) || this.nearStale.has(sq)) break;
          nb.k += 2;
        }
        if (nb.k >= nb.list.length) {
          this.nearBuild = null;
          break;
        }
        const si = nb.list[nb.k], sk = nb.list[nb.k + 1];
        if (worked && !room(nearEnd, joinCost(si, sk))) break;
        const r = join(si, sk, SMALL);
        nb.k += 2;
        nb.job = { data: r.data, ids: r.ids, i: 0, sq: si * sides + sk, outs: newOuts() };
        worked = true;
      }
      const job = nb.job;
      if (worked && !room(nearEnd)) break;
      worked = true;
      if (!drawSome(job, kit.seed, kit.round, kit.paint, job.outs, () => room(nearEnd))) break;
      // The square is drawn: its meshes replace any it had.
      const old = this.nearParts.get(job.sq);
      if (old) this.freeMeshes(old);
      const meshes = buildUniqueMeshes(job.outs, kit);
      this.hideMoved(meshes);
      this.addMeshes(meshes);
      this.nearParts.set(job.sq, meshes);
      this.nearStale.delete(job.sq);
      this.near = [...this.nearParts.values()].flat();
      nb.job = null;
    }

    // The chunks: each frame goes on with the nearest builds in the rest of the budget, a piece at a time. A square the
    // field must build cannot be split, so it may always go first in a frame with nothing else done; and one step is
    // forced after three frames without any, so the rings always progress.
    let forced = this.chunkIdle >= 3, waited = false, moved = false;
    const go = (cost: number) => {
      if (forced || (!worked && !moved)) {
        forced = false;
        return true;
      }
      return room(B, cost);
    };
    for (const c of this.byDistance) {
      const nx = Math.max(c.ci * span, Math.min((c.ci + 1) * span, cam.x));
      const nz = Math.max(c.ck * span, Math.min((c.ck + 1) * span, cam.z));
      const d = Math.hypot(cam.x - nx, cam.z - nz);
      const want = d <= R.near ? 0 : d <= R.mid ? 1 : d <= q.rockRange ? 2 : -1;
      if (want < 0) {
        if (c.decor.length || c.pending || c.ring >= 0) this.freeDecor(c);
        continue;
      }
      if (!c.mesh) continue;
      if (c.ring === want) {
        c.pending = null;
        continue;
      }
      if (!c.pending || c.pending.ring !== want) {
        if (starts <= 0) continue;
        starts--;
        const near = want === 0, min = near ? 0 : Math.max(q.rockMin, want === 1 ? R.midMin : R.farMin);
        c.pending = { ring: want, k: 0, min, job: null, outs: near ? newOuts() : null, batch: near ? null : new InstanceBatch(), vents: [] };
      }
      const pend = c.pending;
      waited = true;
      let all = false;
      for (;;) {
        if (!pend.job) {
          if (pend.k >= per * per) {
            all = true;
            break;
          }
          const si = c.ci * per + Math.floor(pend.k / per), sk = c.ck * per + (pend.k % per);
          if (si >= sides || sk >= sides) {
            pend.k++;
            continue;
          }
          if (!go(joinCost(si, sk))) break;
          const r = join(si, sk, BIG);
          pend.k++;
          moved = true;
          if (want === 0) pend.vents.push(...ventsIn(r.data, r.ids));
          pend.job = { data: r.data, ids: r.ids, i: 0 };
        }
        if (!go(PIECE_MS)) break;
        moved = true;
        const more = () => room(B);
        // The near ring's pieces are generated one by one as their squares join; the rings beyond gather pool instances.
        if (!(pend.outs ? drawSome(pend.job, kit.seed, kit.round, kit.paint, pend.outs, more) : addSome(pend.job, pend.batch!, pend.min, more))) break;
        pend.job = null;
      }
      // Making the meshes from what was gathered: views of the lists with bounds from their box (near), or the pool
      // instances' buffers filled (about 0.15 µs an instance).
      if (!all || !go(pend.batch ? 0.2 + pend.batch.count * 1.5e-4 : 0.3)) continue;
      moved = true;
      this.freeMeshes(c.decor);
      c.decor = pend.outs ? buildUniqueMeshes(pend.outs, kit) : pend.batch!.finish(kit);
      this.hideMoved(c.decor);
      this.addMeshes(c.decor);
      c.vents = pend.vents;
      c.ring = want;
      c.pending = null;
    }
    this.chunkIdle = waited && !moved ? this.chunkIdle + 1 : 0;

    // The moved layer: pieces rolled from their places, drawn with their saved turn. Built again on a change of the
    // saved decor (a roll settling, a break, a search) and when the camera has gone half the middle ring.
    if (this.movedDirty || decor.state !== this.movedState || decor.state.revision !== this.movedRevision
      || Math.hypot(cam.x - this.movedAt.x, cam.z - this.movedAt.z) > R.mid / 2) this.rebuildMoved(decor, kit, cam);
  }

  private rebuildMoved(decor: DecorField, kit: DecorKit, cam: THREE.Vector3): void {
    this.movedDirty = false;
    this.movedState = decor.state;
    this.movedRevision = decor.state.revision;
    this.movedAt.copy(cam);
    // A piece that stopped rolling leaves its own mesh and joins the moved layer; one that stopped past the layer's reach
    // keeps its mesh till the camera comes near (mountain decor design, 1), the latest roll cap of them at most.
    const range = T.decor.rings.mid, past = (id: number) =>
      decor.live(id) && decor.locate(id) && Math.hypot(decor.arr[decor.off + X] - cam.x, decor.arr[decor.off + Z] - cam.z) > range;
    let drop = -T.decor.roll.mesh;
    for (const id of this.rolling.keys()) if (!decor.isRolling(id) && past(id)) drop++;
    for (const [id, g] of this.rolling) {
      if (decor.isRolling(id)) continue;
      if (past(id) && drop-- <= 0) continue;
      this.scene.remove(g);
      disposeRolling(g);
      this.rolling.delete(id);
    }
    this.freeMeshes(this.moved);
    // Rolled pieces within the middle ring of the camera (they are knee-high at most), and every wreck.
    this.moved = buildLooseMeshes(decor, kit, cam.x, cam.z, T.decor.rings.mid, (id) => this.rolling.has(id));
    this.addMeshes(this.moved);
  }

  /**
   * A step of a roll: the piece is drawn by its own mesh, moved and turned each step. On its first step the mesh is
   * made and the piece is hidden where the chunks, the near layer or the moved layer draw it.
   */
  private rollDrawn(id: number, q: readonly number[]): void {
    const decor = this.decor, kit = this.decorKit;
    if (!decor || !kit || !decor.locate(id)) return;
    let g = this.rolling.get(id);
    if (!g) {
      for (const c of this.chunks) hideInstance(c.decor, id);
      hideInstance(this.near, id);
      hideInstance(this.moved, id);
      g = rollingMesh(decor.arr, decor.off, id, kit);
      g.visible = !this.see;
      this.scene.add(g);
      this.rolling.set(id, g);
    }
    anchorOf(decor.arr, decor.off, this.anchor);
    g.position.set(this.anchor[0], this.anchor[1], this.anchor[2]);
    g.quaternion.set(q[0], q[1], q[2], q[3]);
  }

  /** Zeroes the drawn pieces centred in the box that are no longer there (broken, moved away, or over lost ground). */
  private hideGone(list: readonly DecorMesh[], x0: number, z0: number, x1: number, z1: number): void {
    const decor = this.decor;
    if (!decor) return;
    const gone: number[] = [];
    for (const d of list) {
      for (let slot = 0; slot < d.ids.length; slot++) {
        const x = d.xz[2 * slot], z = d.xz[2 * slot + 1];
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        const id = d.ids[slot];
        if (decor.state.moved.has(id) || !decor.live(id)) gone.push(id);
      }
    }
    for (const id of gone) hideInstance(list, id);
  }

  /**
   * Hides the pieces of new meshes moved since their squares were joined (a roll began while the build went on); a
   * break or a ground change meanwhile starts the build again (redrawDecor), so only moves need looking at.
   */
  private hideMoved(list: readonly DecorMesh[]): void {
    const decor = this.decor;
    if (!decor) return;
    for (const d of list) for (let s = 0; s < d.ids.length; s++) if (decor.state.moved.has(d.ids[s])) hideInstance([d], d.ids[s]);
  }

  /** Draws the decor again where it changed: a break or a move hides the gone pieces, a ground change builds again. */
  private redrawDecor(x0: number, z0: number, x1: number, z1: number): void {
    const p = this.planet;
    if (!p || !this.decor) return;
    const S = T.decor.square, span = CHUNK * p.heights.spacing, cam = this.camera.position, nr = T.decor.rings.near;
    const m = this.groundChange ? S / 2 : 0;
    x0 -= m;
    z0 -= m;
    x1 += m;
    z1 += m;
    for (const c of this.chunks) {
      if (x1 < c.ci * span || x0 > (c.ci + 1) * span || z1 < c.ck * span || z0 > (c.ck + 1) * span) continue;
      this.hideGone(c.decor, x0, z0, x1, z1);
      if (this.groundChange || c.pending) this.dirtyChunk(c);
    }
    if (x1 >= cam.x - nr - S && x0 <= cam.x + nr + S && z1 >= cam.z - nr - S && z0 <= cam.z + nr + S) {
      // A ground change makes the drawn squares in the box stale (drawn again, their meshes kept till then); a break or
      // a move is hidden where it is drawn. A square half drawn starts again, so it holds no gone piece.
      if (this.groundChange) {
        for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) {
          for (let k = Math.floor(z0 / S); k <= Math.floor(z1 / S); k++) {
            const sq = i * perSide(this.decor.world) + k;
            if (this.nearParts.has(sq)) this.nearStale.add(sq);
          }
        }
      }
      this.hideGone(this.near, x0, z0, x1, z1);
      if (this.nearBuild) this.nearBuild.job = null;
      if (this.groundChange || this.nearBuild) this.nearDirty = true;
    }
    if (this.groundChange) this.movedDirty = true;
  }

  /** The live vents among ring 0's pieces, for the plumes. */
  private ventsDrawn(): readonly { x: number; y: number; z: number }[] {
    const out = this.ventList, decor = this.decor;
    out.length = 0;
    if (!decor) return out;
    for (const c of this.chunks) if (c.ring === 0) for (const v of c.vents) if (decor.live(v.id)) out.push(v);
    return out;
  }

  /**
   * The saved decor changes of this visit (the session's record; the viewer leaves the empty one). Once this is called
   * the scene no longer builds squares itself: the caller must drive decor.want and decor.work every frame.
   */
  setDecorState(s: DecorState): void {
    this.decor?.useState(s);
    this.freeRolling();
    for (const sq of this.nearParts.keys()) this.nearStale.add(sq);
    if (this.nearBuild) this.nearBuild.job = null;
    this.decorManaged = true;
    for (const c of this.chunks) this.dirtyChunk(c);
    this.nearDirty = true;
    this.movedDirty = true;
  }

  /** What hides decor under the base (design, 9): set by the session; base changes call decorGroundChanged. */
  setDecorCovers(f: (x: number, z: number) => boolean): void {
    this.decorCovers = f;
  }

  decorGroundChanged(x0: number, z0: number, x1: number, z1: number): void {
    this.groundChange = true;
    try {
      this.decor?.groundChanged(x0, z0, x1, z1);
    } finally {
      this.groundChange = false;
    }
  }

  /** Where vent plumes rise: the live vents near the camera and the vent taps (set by the session). */
  setDecorVents(f: () => readonly { x: number; y: number; z: number }[]): void {
    this.decorVents = f;
  }

  private isDug(x: number, z: number): boolean {
    return this.dugColumns.has(columnKey(Math.floor(x / VOXEL_CHUNK), Math.floor(z / VOXEL_CHUNK)));
  }

  /** Whether a placed block fills the point (a rock there would poke through it). */
  private readonly placedAt = (x: number, y: number, z: number): boolean =>
    (this.dig?.blocks.state(Math.floor(x), Math.floor(y), Math.floor(z)) ?? 0) >= PLACED;

  /**
   * Sends changed block grids and their re-meshes in one batch, tells the decor the ground changed, and tells the
   * page. The dig session has already told the drops the ground changed.
   */
  private blocksChanged({ changed, remesh, at }: DigChange): void {
    if (!changed.length) return;
    // The frame count starts at the first change of a batch.
    if (this.carves.add(changed, remesh)) this.carveFrame = this.frame;
    this.relight(at);
    if (at.length) {
      const x0 = Math.min(...at.map((b) => b.x)), z0 = Math.min(...at.map((b) => b.z));
      const x1 = Math.max(...at.map((b) => b.x)) + 1, z1 = Math.max(...at.map((b) => b.z)) + 1;
      this.decorGroundChanged(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    }
    this.onBlocks(changed, at);
  }

  /** Works the light out again round the blocks a break or placement changed. */
  private relight(at: BlockPos[]): void {
    if (!at.length) return;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const b of at) {
      if (b.x < x0) x0 = b.x;
      if (b.x > x1) x1 = b.x;
      if (b.y < y0) y0 = b.y;
      if (b.y > y1) y1 = b.y;
      if (b.z < z0) z0 = b.z;
      if (b.z > z1) z1 = b.z;
    }
    this.lightGrid.changed(x0, y0, z0, x1, y1, z1);
  }

  /**
   * The underground loads tile by tile (the viewer opens the 3D view while it unpacks; the worker-less mesher loads
   * tiles on demand): until then solidity there is NaN and the light grid reads it as closed. When the volume's load
   * revision rises (every decode, also once memory is full and each load drops a tile), each newly loaded tile in the
   * window is worked out again, a cell wider for the blend across its edge.
   * A tile dropped from memory is forgotten, so it is worked out again when it comes back.
   */
  private lightTilesCheck(): void {
    const v = this.planet?.volume;
    if (!v || v.loadRevision === this.lightLoaded) return;
    this.lightLoaded = v.loadRevision;
    const g = v.grid, L = this.lightGrid;
    for (let t = 0; t < this.lightTiles.length; t++) {
      const now = v.isLoaded(t) ? 1 : 0;
      if (now === this.lightTiles[t]) continue;
      this.lightTiles[t] = now;
      if (!now) continue;
      const r = tileRect(g, t);
      const x0 = Math.floor((r.ci0 - 1) * g.cell), x1 = Math.ceil((r.ci0 + r.w + 1) * g.cell);
      const z0 = Math.floor((r.ck0 - 1) * g.cell), z1 = Math.ceil((r.ck0 + r.h + 1) * g.cell);
      if (x1 < L.ox || z1 < L.oz || x0 >= L.ox + L.sx || z0 >= L.oz + L.sz) continue;
      L.changed(x0, L.oy, z0, x1, L.oy + L.sy - 1, z1);
    }
  }

  /**
   * Deals `amount` damage points to blocks with a tool at a tier, breaking those worn through (the dig session does the
   * rest), and emits the report unless `emit` is false. Null when digging is not available.
   */
  private hit(tool: ToolId, at: BlockPos[], amount: number, emit: boolean, tier = this.tier): DigReport | null {
    if (!this.planet || !this.dig || !this.carvable) return null;
    const keep = this.protect, list = keep ? at.filter((b) => !keep(b)) : at;
    if (!list.length) return null;
    const report = this.dig.hit(tool, list, amount, tier);
    if (emit) this.onDug(report);
    return report;
  }

  /**
   * Places `material` from `source` within the hand's reach: in place of the aimed block when it is partial ground
   * outside the protected footprints (its ground gone), else in front of the aimed face. Null when nothing is aimed or no material
   * is given.
   */
  placeAimed(material: number, source: PlaceSource, blocked?: (b: BlockPos) => boolean): PlaceResult | null {
    // Placing reaches as far as the hand, whatever the tool: the charge and the borer aim much farther.
    const reach = T.blockDig.reach + this.reachBonus;
    const a = this.aimedHit && this.aimedHit.dist <= reach ? this.aimedHit : this.aimNow(reach);
    if (!a || !this.dig || !material) return null;
    const t = this.dig.placeTarget(a, this.protect ?? undefined);
    return this.dig.place(t.at, material, this.camera.position, source, blocked, t.replace);
  }

  /** Blocks no tool may damage (the game's module footprints), or null for none. */
  setProtected(fn: ((b: BlockPos) => boolean) | null): void {
    this.protect = fn;
  }

  /** The re-meshes of one batch of block changes, after its grids went to the worker. */
  private remeshCarved(keys: string[]): void {
    const blocks = this.dig?.blocks;
    if (!this.carvable || !blocks) return;
    this.dugColumns = blocks.columns();
    this.dugChunks = blocks.meshKeys();
    const asked = this.carvable.remesh(keys);
    // Each batch starts a new count, so a re-mesh lost to a dropped chunk cannot hold the count open.
    this.pendingCarve.clear();
    for (const k of asked) this.pendingCarve.add(k);
    if (!asked.length) this.carveFrame = -1;
    this.carvable.update(this.camera.position, this.dugColumns, undefined, this.dugChunks);
  }

  /** Counts the frames from a carve to its last urgent re-mesh landing in the scene. */
  private onVoxelMesh(r: BuiltMesh, urgent: boolean): void {
    if (!urgent || !this.pendingCarve.delete(r.key)) return;
    if (!this.pendingCarve.size && this.carveFrame >= 0) {
      this.lastCarveFrames = this.frame - this.carveFrame;
      this.carveFrame = -1;
    }
  }

  digStats(): DigStats {
    const t = [...(this.carvable?.meshTimes ?? [])].sort((a, b) => a - b);
    return {
      chunks: this.carvable?.count() ?? 0,
      meshMsMedian: t.length ? t[t.length >> 1] : 0,
      lastCarveFrames: this.lastCarveFrames,
      usingWorker: this.client?.usingWorker ?? false,
      frames: this.frame,
    };
  }

  setTool(t: DigTool): void {
    this.tool = t;
    this.firing = false;
    this.borer = null;
    this.driveReport = null;
  }

  setTier(n: number): void {
    this.tier = Math.max(1, Math.min(T.tools.tiers, Math.round(n)));
  }

  currentTier(): number {
    return this.tier;
  }

  /** Charge sphere diameter in blocks, kept within the charge's size range. */
  setChargeSize(n: number): void {
    this.chargeSize = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(n)));
  }

  /** Whether tools may act (the viewer: pointer locked or held by a check; the game: pointer locked and alive). */
  setActive(on: boolean): void {
    this.activeOn = on;
  }

  /** Whether the hand laser has power (the game's battery pack; the viewer never turns it off). */
  setToolPowered(on: boolean): void {
    this.powered = on;
  }

  /** The tool's button is held (the laser breaks the aimed block while it is). */
  setFiring(on: boolean): void {
    this.firing = on;
  }

  /** The vehicle's drive key is held. */
  setDriving(on: boolean): void {
    this.driving = on;
  }

  /** Extra metres added to every reach, so a shoulder camera behind the head reaches as far as the eyes. */
  setReachBonus(m: number): void {
    this.reachBonus = m;
  }

  /** How far a charge is set, before the reach bonus (the viewer keeps tools.charge.reach; the game throws onFoot.chargeReach). */
  setChargeReach(m: number): void {
    this.chargeReach = m;
  }

  /** Drops collected each frame: the viewer passes its stock's add (never refuses), the game its backpack. Null: none. */
  setPickup(take: ((p: Pickup) => boolean) | null, radius?: number): void {
    this.take = take;
    this.pickupRadius = radius;
  }

  /**
   * Aim at drops: each frame the one the camera ray meets within `reach` (before the reach bonus) is found and outlined.
   * Null: no drop is aimed and no outline drawn (the viewer's automatic pickup needs none).
   */
  setDropAim(reach: number | null): void {
    this.dropReach = reach;
  }

  /** Shows or hides the aimed drop's outline (the game hides it while F would take something else). */
  setDropOutline(on: boolean): void {
    this.dropOutlineOn = on;
  }

  /** A meteor strikes the ground at a point (day and night design, 9): a crater `size` m across, as a strong charge's, its rock blown to dust (no drops). */
  impact(at: Vec3, size: number): void {
    const cell = { x: Math.floor(at.x), y: Math.floor(at.y - 0.5), z: Math.floor(at.z) };
    const drops = this.dig?.drops;
    if (drops) drops.muted = true;
    try {
      this.hit('charge', chargeBlocks(cell, size), chargeDamage(T.tools.tiers), true, T.tools.tiers);
      this.decorBlast(at.x, at.y, at.z, size / 2 + 0.5);
    } finally {
      if (drops) drops.muted = false;
    }
    this.startBlast(this.impactAt.set(at.x, at.y, at.z), { x: 0, y: 1, z: 0 }, size);
    this.onBlast(at, size);
  }
  private readonly impactAt = new THREE.Vector3();

  /** Shows a meteor coming down on a point, there in `seconds`; on a curved world, where the ground there is drawn. */
  meteor(at: Vec3, seconds: number): void {
    const R = this.world.uCurve.value, c = this.camera.position, d2 = (at.x - c.x) ** 2 + (at.z - c.z) ** 2;
    this.spaceView?.fall({ x: at.x, y: at.y - (R > 0 ? d2 / (2 * R) : 0), z: at.z }, seconds);
  }

  /** How plainly the stars show now, 0 to 1. */
  starsSeen(): number {
    return this.rig?.starOpacity() ?? 0;
  }

  /** m, the radius the ground is drawn dropping away by; 0 on a flat world. */
  get curveRadius(): number {
    return this.world.uCurve.value;
  }
  /** The height of the picture, pixels. */
  get pictureHeight(): number {
    return this.renderer?.domElement.height ?? 720;
  }

  /** The drop aimed at this frame (setDropAim); null when none or aiming is off. */
  aimedDrop(): Drop | null {
    return this.dropHit;
  }

  /** Takes a drop out of the world and returns what it held; null when it is gone. Its colours redraw next frame. */
  takeDrop(id: number): Pickup | null {
    const got = this.dig?.takeDrop(id) ?? null;
    if (got && this.dropHit?.id === id) this.dropHit = null;
    return got;
  }

  /** Seconds a drop lies before it vanishes, for this visit (the viewer keeps dropLife; the game passes Infinity). */
  setDropLife(seconds: number): void {
    this.dig?.drops.setLife(seconds);
  }

  /** The drops lying now, as the game saves them. */
  savedDrops(): SavedDrop[] {
    return this.dig?.drops.saved() ?? [];
  }

  /** Puts saved drops back (the game, on opening a visit). */
  restoreDrops(list: readonly SavedDrop[]): void {
    this.dig?.drops.restore(list);
  }

  /**
   * Lays set-down blocks and ore as drops at the points given (the game's hold design, 2); false, adding none, past
   * maxDrops. With `evict` (decor lumps) the oldest drops go instead, as digging does.
   */
  putDrops(list: readonly Pickup[], at: readonly Vec3[], evict = false): boolean {
    return this.dig?.drops.put(list, at, evict) ?? false;
  }

  /** The point drops fly to (the camera by default; the game passes the player's chest). */
  setPickupPoint(p: Vec3 | null): void {
    this.pickupPoint = p;
  }

  /**
   * Where the laser's beam starts: the game passes its tool's tip or the astronaut's hand. Null: a point below and
   * right of the camera (laserBeam.muzzle in camera space).
   */
  setMuzzle(p: Vec3 | null): void {
    this.muzzle = p;
  }

  /** The block the tool aims at this frame. */
  aimed(): AimHit | null {
    return this.aimedHit;
  }

  /** The decor piece in front of the crosshair this frame (null when a block or nothing is nearer). */
  decorAimed(): DecorHit | null {
    return this.decorHit;
  }

  /** Whether the hand laser cuts the aimed decor piece: one is aimed and still there (every kind breaks, with any laser). */
  decorCuttable(): boolean {
    const d = this.decorHit, f = this.decor;
    return !!d && !!f && this.tool === 'laser' && f.locate(d.id);
  }

  /** What the aimed block is (null when nothing is aimed). */
  aimedBlock(): BlockInfo | null {
    return this.aimedInfo;
  }

  /**
   * Adds an owner's object (the game's lander, astronaut and bodies) to the drawn scene; its lit materials read the
   * light grid (unless `opts.light` is false: the lander's cabin), and all get the curved horizon of curved worlds.
   * `key` names the owner; programs are shared by every owner (patchObjectMaterial). The scene frees its meshes on
   * close. An owner that later rebuilds children under an added root must call patchObject on it.
   */
  addObject(o: THREE.Object3D, key: string, opts: PatchOptions = {}): void {
    this.patchObject(o, key, opts);
    this.scene.add(o);
  }

  /**
   * Patches the materials of an object (addObject does this). Owners rebuilding children under an already added root
   * must call it afterwards (the game's first-person arms after a change of kit). Marked materials are skipped.
   */
  patchObject(o: THREE.Object3D, _key: string, opts: PatchOptions = {}): void {
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      const list = Array.isArray(c.material) ? (c.material as THREE.Material[]) : [c.material as THREE.Material];
      for (const m of list) this.curved(m, opts);
    });
  }

  /** Takes an object added with addObject out of the scene and frees its meshes. */
  removeObject(o: THREE.Object3D): void {
    this.scene.remove(o);
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      c.geometry.dispose();
      if (!Array.isArray(c.material)) (c.material as THREE.Material).dispose();
    });
  }

  /** Takes an object added with addObject out of the scene; nothing is freed (the owner frees the geometry). */
  detachObject(o: THREE.Object3D): void {
    o.removeFromParent(); // a body may lie in the mule's bed
  }

  /** The block the crosshair meets within reach, as the collision query sees it; leaves the view direction in `aim`. */
  private aimNow(reach: number): AimHit | null {
    if (!this.dig) return null;
    return this.dig.aim(this.camera.position, this.camera.getWorldDirection(this.aim), reach);
  }

  /** How far the current tool reaches. */
  private reach(): number {
    return (this.tool === 'charge' ? this.chargeReach : this.tool === 'borer' ? T.tools.borer.reach : T.blockDig.reach) + this.reachBonus;
  }

  /**
   * Fires the selected tool once at the crosshair: a charge is set on the aimed block with a fuse; the borer starts
   * on the aimed block's column, or stops when it is already boring. The laser breaks by holding (stepHand). Returns
   * whether a charge was set or the borer started or stopped.
   */
  useTool(reach?: number): boolean {
    const p = this.planet;
    if (!p) return false;
    switch (this.tool) {
      case 'charge': {
        const a = this.aimNow((reach ?? this.chargeReach) + this.reachBonus);
        if (!a || !this.chargeMark) return false;
        const mark = new THREE.Mesh(this.chargeMark.geometry, this.chargeMark.material);
        mark.position.set(a.block.x + 0.5 + a.normal.x * 0.5, a.block.y + 0.5 + a.normal.y * 0.5, a.block.z + 0.5 + a.normal.z * 0.5);
        this.scene.add(mark);
        this.charges.push({ at: a.block, normal: a.normal, size: this.chargeSize, tier: this.tier, fuse: T.blockDig.chargeFuse, mark });
        return true;
      }
      case 'borer': {
        if (this.borer) {
          this.borer = null;
          return true;
        }
        const a = this.aimNow(T.tools.borer.reach + this.reachBonus);
        if (!a) return false;
        const floor = Math.max(p.volume.grid.yBottom, a.block.y - T.tools.borer.maxDepth);
        this.borer = { x: a.block.x, z: a.block.z, y: a.block.y, floor, retries: 0 };
        this.borerReport = null;
        return true;
      }
      default:
        return false;
    }
  }

  /** Stops the tools (the mouse was freed or the window left): a running borer reports why it stopped; block damage stays. */
  stopTools(): void {
    this.firing = false;
    const p = this.planet;
    if (this.borer && p) {
      this.borer = null;
      this.onDug(this.borerReport ?? newReport('borer', this.tier, p.meta.geology.commodities.length), { text: 'Borer stopped: the view lost focus', warn: true });
    }
    this.borer = null;
  }

  /**
   * The aimed block and its outline and entry face, shown while a block tool is chosen and the view is active. The decor
   * piece in front of the block is found for every tool (the visor reads it), but takes the aim only for the laser:
   * then its box is outlined and no face is marked. Placing, charges and the borer aim at the block behind it.
   */
  private updateAim(): void {
    const on = this.tool !== 'fly' && this.activeOn && !!this.dig;
    this.aimedHit = on ? this.aimNow(this.reach()) : null;
    const cam = this.camera.position, dir = this.aim;
    this.decorHit = on && this.decor
      ? this.decor.aim(cam.x, cam.y, cam.z, dir.x, dir.y, dir.z, Math.min(this.reach(), T.decor.reach + this.reachBonus), this.decorOut)
      : null;
    if (this.decorHit && this.aimedHit && this.aimedHit.dist < this.decorHit.dist) this.decorHit = null;
    const laser = this.tool === 'laser';
    if (this.decorHit && laser) {
      this.aimedHit = null;
      this.aimedInfo = null;
    }
    const a = this.aimedHit;
    this.aimedInfo = a && this.dig ? this.dig.info(a.block) : null;
    const o = this.outline, f = this.faceMark;
    if (!o || !f) return;
    const d = laser ? this.decorHit : null, decor = this.decor;
    if (d && decor && decor.locate(d.id)) {
      // Round the part that stands over the ground (a piece sunk into a slope from its middle's ground up).
      const ar = decor.arr, k = decor.off, w = reachOf(ar, k) * 2, h = standOf(ar, k);
      o.visible = true;
      f.visible = false;
      o.position.set(ar[k + X], ar[k + Y] + Math.max(0, ar[k + LIFT]) + h / 2, ar[k + Z]);
      o.scale.set(w, h, w);
      return;
    }
    o.visible = f.visible = !!a;
    if (!a) return;
    o.scale.set(1, 1, 1);
    o.position.set(a.block.x + 0.5, a.block.y + 0.5, a.block.z + 0.5);
    f.position.set(a.block.x + 0.5 + a.normal.x * 0.501, a.block.y + 0.5 + a.normal.y * 0.501, a.block.z + 0.5 + a.normal.z * 0.501);
    f.lookAt(f.position.x + a.normal.x, f.position.y + a.normal.y, f.position.z + a.normal.z);
  }

  /** The drop under the crosshair and its outline, scaled like the drop and turning with it. */
  private updateDropAim(): void {
    const reach = this.dropReach, o = this.dropOutline;
    this.dropHit = reach !== null && this.dig ? this.dig.aimDrop(this.camera.position, this.camera.getWorldDirection(this.aim), reach + this.reachBonus) : null;
    if (!o) return;
    const a = this.dropHit;
    o.visible = !!a && this.dropOutlineOn;
    if (!a) return;
    const s = a.kind === 'ore' ? T.blockDig.oreDropScale : 1;
    o.position.set(a.x, a.y, a.z);
    o.rotation.y = a.spin;
    o.scale.set(s, s, s);
  }

  /** Times its tier's rate the hand laser works at: a digger's is over 1. */
  handSpeed = 1;
  /** The hand laser damages the aimed block at its tier's rate while held; a block worn through breaks and reports. */
  private stepHand(dt: number): void {
    // A decor piece aimed takes the damage as one group (surface decor design, 5), at any tier.
    const d = this.tool === 'laser' && this.firing && this.activeOn && this.powered ? this.decorHit : null;
    if (d && this.decor && this.planet) {
      const f = this.decor;
      if (!f.locate(d.id)) {
        this.decorHit = null;
        return;
      }
      if (f.wear(d.id, tierDamage(this.tier) * this.handSpeed * dt)) {
        this.breakDecor('laser', d.id);
        this.decorHit = null;
      }
      return;
    }
    const a = this.tool === 'laser' ? this.aimedHit : null;
    if (!a || !this.aimedInfo?.exists || !this.firing || !this.activeOn || !this.powered) return;
    const r = this.hit('laser', [a.block], tierDamage(this.tier) * this.handSpeed * dt, false);
    if (r && Object.keys(r.removed).length) this.onDug(r);
  }

  /** Breaks a decor group with a tool (procedural decor design, 5): its lumps pop out where it stood, as a dug block's. */
  private breakDecor(tool: ToolId, id: number): void {
    const f = this.decor, p = this.planet;
    if (!f || !p) return;
    const members = f.breakGroup(id), list = decorPickups(tool, members, p.meta.typeId, p.meta.geology.commodities), drops = this.dig?.drops;
    if (list.length && drops) drops.burst(list, lumpSpots(members, list.length));
    this.onDecorBroken(members, tool, list.length);
  }

  /** A charge's blast breaks every decor group its sphere reaches, at once, whatever its hardness (procedural decor design, 5). */
  private decorBlast(x: number, y: number, z: number, r: number): void {
    const f = this.decor;
    if (!f) return;
    for (const g of f.blast(x, y, z, r, this.decorGroups)) this.breakDecor('charge', g);
  }

  /**
   * The borer or the vehicle on the decor groups a box touches, at its tier's rate (procedural decor design, 5): the
   * vehicle crushes a group no taller than decor.crush at once. True while a group it grinds still stands.
   */
  private grindDecor(tool: ToolId, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, dt: number): boolean {
    const f = this.decor;
    if (!f) return false;
    let standing = false;
    for (const g of f.touching(x0, y0, z0, x1, y1, z1, this.decorGroups)) {
      if ((tool === 'vehicle' && f.tallest(g) <= T.decor.crush) || f.wear(g, tierDamage(this.tier) * dt)) this.breakDecor(tool, g);
      else standing = true;
    }
    return standing;
  }

  /** The vehicle meets the decor in a slice of its tunnel; true when a tall group there stops it while it grinds. */
  private driveDecor(slice: readonly BlockPos[], dt: number): boolean {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const b of slice) {
      x0 = Math.min(x0, b.x);
      y0 = Math.min(y0, b.y);
      z0 = Math.min(z0, b.z);
      x1 = Math.max(x1, b.x + 1);
      y1 = Math.max(y1, b.y + 1);
      z1 = Math.max(z1, b.z + 1);
    }
    return this.grindDecor('vehicle', x0, y0, z0, x1, y1, z1, dt);
  }

  /**
   * The beam shows while the hand laser fires at a block or a decor piece (as stepHand damages it) and hides at once
   * otherwise.
   */
  private stepBeam(dt: number): void {
    const beam = this.beam, a = this.aimedHit, info = this.aimedInfo, d = this.decorHit, decor = this.decor;
    if (!beam) return;
    const onDecor = !!d && !!decor && decor.locate(d.id);
    if (this.tool !== 'laser' || (!onDecor && (!a || !info?.exists)) || !this.firing || !this.activeOn || !this.powered) {
      beam.hide();
      return;
    }
    let from = this.muzzle;
    if (!from) {
      // The owner moved the camera this frame; its world matrix is brought up to date before use.
      const [x, y, z] = T.laserBeam.muzzle;
      this.camera.updateMatrixWorld();
      from = this.muzzleAt.set(x, y, z).applyMatrix4(this.camera.matrixWorld);
    }
    const gravity = typeOf(this.planet!).gravity;
    if (onDecor) beam.showTo(from, d!, dt, gravity, this.decorColour(decor!.arr[decor!.off + KIND_AT]));
    else beam.show(from, a!.block, dt, gravity, this.dropColour(info!.material));
  }

  /** Cracks on the aimed block from its stored damage, whichever tool aims at it (after this frame's damage). */
  private updateCrack(): void {
    const a = this.aimedHit, b = this.aimedInfo, crack = this.world.uCrack.value, damage = this.dig?.damage;
    const stage = a && b?.exists && damage ? crackStage(damage.get(a.block), health(b.hardness, b.fractured)) : 0;
    if (a && stage > 0) crack.set(a.block.x, a.block.y, a.block.z, stage);
    else crack.w = 0;
  }

  /** Burns down the charges' fuses; each blast deals its tier's health to its sphere of blocks, with a flash and a shock ring. */
  private stepCharges(dt: number): void {
    for (let i = this.charges.length - 1; i >= 0; i--) {
      const c = this.charges[i];
      c.fuse -= dt;
      if (c.fuse > 0) continue;
      this.charges.splice(i, 1);
      this.scene.remove(c.mark);
      this.hit('charge', chargeBlocks(c.at, c.size), chargeDamage(c.tier), true, c.tier);
      // Decor in the blast shatters at once: the blocks' sphere, plus half a block.
      const across = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(c.size)));
      this.decorBlast(c.at.x + 0.5, c.at.y + 0.5, c.at.z + 0.5, across / 2 + 0.5);
      this.startBlast(c.mark.position, c.normal, c.size);
      const at = c.mark.position;
      this.onBlast({ x: at.x, y: at.y, z: at.z }, c.size);
    }
  }

  /** Starts the blast effect at a charge: the light pulse, and the shock ring lying on the face the charge sat on (the latest blast takes them over). */
  private startBlast(at: THREE.Vector3, normal: Vec3, size: number): void {
    const light = this.blastLight, ring = this.blastShock;
    if (!light || !ring) return;
    light.position.copy(at).addScaledVector(this.blastAxis.set(normal.x, normal.y, normal.z), 0.6);
    ring.position.copy(at).addScaledVector(this.blastAxis, 0.3);
    ring.lookAt(ring.position.x + normal.x, ring.position.y + normal.y, ring.position.z + normal.z);
    this.blast = { t: 0, size };
  }

  /** Plays the blast effect: the light fades over blastFlash; the ring grows past the blast's sphere and fades over blastRing. */
  private stepBlast(dt: number): void {
    const b = this.blast, light = this.blastLight, ring = this.blastShock;
    if (!b || !light || !ring) return;
    const d = T.blockDig;
    b.t += dt;
    light.intensity = d.blastFlashIntensity * Math.max(0, 1 - b.t / d.blastFlash);
    const k = Math.min(1, b.t / d.blastRing), grow = 1 - (1 - k) ** 2;
    ring.visible = k < 1;
    ring.scale.setScalar((0.2 + grow) * b.size * 0.9);
    (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k) ** 1.5;
    if (k >= 1 && b.t >= d.blastFlash) {
      light.intensity = 0;
      this.blast = null;
    }
  }

  /** The borer damages its 3 x 3 layer at its tier's rate on every block at once, and moves down once the layer is broken. */
  private stepBorer(dt: number): void {
    const b = this.borer, dig = this.dig, p = this.planet;
    if (!b || !dig || !p) return;
    const layer = borerLayer(b.x, b.z, b.y);
    const loaded = layer.every((q) => dig.info(q) !== null);
    const step = borerStep(b, loaded);
    if (step === 'retry') return;
    if (step === 'dig') {
      // Decor on the layer is ground with it; the borer goes down once both are gone (procedural decor design, 5).
      const side = T.blockDig.borerSize, lo = -Math.floor((side - 1) / 2);
      const grinding = this.grindDecor('borer', b.x + lo, b.y, b.z + lo, b.x + lo + side, b.y + 1, b.z + lo + side, dt);
      const r = this.hit('borer', layer, tierDamage(this.tier) * dt, false);
      if (!r) return;
      const standing = Object.values(r.damaged).reduce((s, v) => s + v, 0);
      if (standing === 0 && !grinding && !r.incomplete) b.y--;
      if (standing || Object.keys(r.removed).length) {
        this.borerReport = this.borerReport ? mergeReports(this.borerReport, r) : r;
        this.emitRunning(this.borerReport, r, dt);
      }
      return;
    }
    const note: ReportLine = step === 'floor'
      ? { text: "Reached the bottom of the shaft's range" }
      : { text: 'Borer stopped: the underground below is still loading', warn: true };
    this.borer = null;
    this.onDug(this.borerReport ?? newReport('borer', this.tier, p.meta.geology.commodities.length), note);
  }

  /**
   * While the drive key is held with the vehicle, damages the tunnel ahead one 4 x 4 slice at a time at its tier's rate
   * on every block: the nearest slice (up to vehicleAhead) with a block in it, so it slows in hard rock.
   */
  private stepDrive(dt: number): void {
    const dig = this.dig;
    if (this.tool !== 'vehicle' || !this.driving || !dig || !this.activeOn) {
      this.driveReport = null;
      return;
    }
    const eye = this.camera.position, dir = this.camera.getWorldDirection(this.aim);
    for (let n = 1; n <= T.blockDig.vehicleAhead; n++) {
      const slice = vehicleSlice(eye, dir, n);
      if (this.driveDecor(slice, dt)) return;
      const infos = slice.map((q) => dig.info(q));
      if (infos.some((i) => i === null)) return;
      if (!infos.some((i) => i!.exists)) continue;
      const r = this.hit('vehicle', slice, tierDamage(this.tier) * dt, false);
      if (r) {
        this.driveReport = this.driveReport ? mergeReports(this.driveReport, r) : r;
        this.emitRunning(this.driveReport, r, dt);
      }
      return;
    }
  }

  /**
   * Shows a borer's or vehicle's running report: at once when this step broke something, else at most every
   * runningReport seconds, so the damage progress updates without touching the panel every frame.
   */
  private emitRunning(running: DigReport, step: DigReport, dt: number): void {
    this.sinceReport += dt;
    if (!Object.keys(step.removed).length && this.sinceReport < T.blockDig.runningReport) return;
    this.sinceReport = 0;
    this.onDug(running);
  }

  /** Moves the drops, offers what comes near the pickup point to the taker (setPickup), and draws them. */
  private stepDrops(dt: number): void {
    const dig = this.dig;
    if (!dig) return;
    // With no taker, no drop is offered (a radius below zero), so nothing flies and nothing is allocated for it.
    dig.stepDrops(dt, this.pickupPoint ?? this.camera.position, this.take ?? NEVER, this.take ? this.pickupRadius : -1);
    this.drawDrops();
  }

  /**
   * One instance per drop: a small cube in its material's colour, or a smaller lump in its commodity's colour. The
   * drops are capped at the instance count (maxDrops), so every live drop draws. Matrices are written every frame while
   * any drop lies (they turn); colours only when drops came or went.
   */
  private drawDrops(): void {
    const d = this.dig?.drops, mesh = this.dropMesh, p = this.planet;
    if (!d || !mesh || !p) return;
    const n = Math.min(d.items.length, mesh.instanceMatrix.count);
    if (n === 0 && mesh.count === 0) return;
    const recolour = d.revision !== this.dropRevision;
    this.dropRevision = d.revision;
    const { m, q, at, sc, up } = DROP_SCRATCH;
    for (let i = 0; i < n; i++) {
      const it = d.items[i], s = it.kind === 'ore' ? T.blockDig.oreDropScale : 1;
      mesh.setMatrixAt(i, m.compose(at.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.spin), sc.set(s, s, s)));
      if (recolour) mesh.setColorAt(i, this.dropColour(it.kind === 'ore' ? -it.slot : it.material));
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (recolour && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** Draws the rocks of the heaps from now on (throwing away design); past what is drawn at once the last are left out. */
  setHeapRocks(list: readonly { x: number; y: number; z: number; size: number; turn: number; key: number }[]): void {
    const mesh = this.heapMesh;
    if (!mesh || !this.planet) return;
    const n = (mesh.count = Math.min(list.length, mesh.instanceMatrix.count)), { m, q, at, sc, up } = DROP_SCRATCH;
    for (let i = 0; i < n; i++) {
      const r = list[i];
      up.set(Math.sin(r.turn), 0.4, Math.cos(r.turn)).normalize();
      mesh.setMatrixAt(i, m.compose(at.set(r.x, r.y, r.z), q.setFromAxisAngle(up, r.turn * 3), sc.set(r.size, r.size * 0.8, r.size * 1.1)));
      mesh.setColorAt(i, this.dropColour(r.key));
    }
    up.set(0, 1, 0);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** A drop's colour, cached: a material's look for a block (key = material), a commodity's colour for ore (key = −slot). */
  /** The beam's spark colour on a decor kind: its display colour, a rock its world's rock's. */
  private decorColour(kind: number): THREE.Color {
    let c = this.decorColours.get(kind);
    if (!c) {
      const typeId = this.planet!.meta.typeId;
      c = new THREE.Color(KINDS[kind].colour || lookOf(WORLD_ROCK[typeId], typeId).color);
      this.decorColours.set(kind, c);
    }
    return c;
  }

  private dropColour(key: number): THREE.Color {
    let c = this.dropColours.get(key);
    if (!c) {
      c = new THREE.Color(key < 0 ? (this.orePalette[-key - 1]?.color ?? 0xffffff) : lookOf(key, this.planet!.meta.typeId).color);
      this.dropColours.set(key, c);
    }
    return c;
  }

  /** The aim outline, the entry-face highlight, the charge marker, the blast, the laser's beam and the drop instances. */
  private buildBlockMarks(): void {
    const box = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.outline = new THREE.LineSegments(box, this.curved(new THREE.LineBasicMaterial({ color: 0xffffff })));
    this.faceMark = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      this.curved(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false })),
    );
    this.chargeMark = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), this.curved(new THREE.MeshBasicMaterial({ color: 0xff5533 })));
    this.blastShock = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1, 48),
      this.curved(
        new THREE.MeshBasicMaterial({ color: 0xffd8a8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
      ),
    );
    this.blastShock.visible = false;
    this.blastLight = new THREE.PointLight(0xffc27a, 0, 30, 2);
    this.beam = new LaserBeam((m) => this.curved(m));
    const size = T.blockDig.dropSize;
    this.dropMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), this.curved(new THREE.MeshLambertMaterial()), T.blockDig.maxDrops);
    this.dropMesh.count = 0;
    this.dropMesh.frustumCulled = false;
    this.heapMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), this.dropMesh.material, T.gear.heap.drawn);
    this.heapMesh.count = 0;
    this.heapMesh.frustumCulled = false;
    const DO = T.blockDig.dropOutline, ds = size * DO.scale;
    const dropBox = new THREE.EdgesGeometry(new THREE.BoxGeometry(ds, ds, ds));
    this.dropOutline = new THREE.LineSegments(dropBox, this.curved(new THREE.LineBasicMaterial({ color: DO.colour })));
    this.dropOutline.visible = false;
    this.outline.visible = this.faceMark.visible = false;
    this.scene.add(this.dropOutline, this.outline, this.faceMark, this.dropMesh, this.heapMesh, this.blastShock, this.blastLight, this.beam.group, this.beam.light);
  }

  /** For browser checks: the aimed block now, the ground height under the camera and the drops lying. */
  probe(): { aimed: AimHit | null; ground: number; drops: number } {
    const c = this.camera.position;
    return { aimed: this.aimNow(this.reach()), ground: this.planet?.heights.height(c.x, c.z) ?? NaN, drops: this.dig?.drops.items.length ?? 0 };
  }

  /** For browser checks: a block's state (0 untouched, 1 broken, 2 + material placed); −1 without digging. */
  blockState(x: number, y: number, z: number): number {
    return this.dig?.blocks.state(x, y, z) ?? -1;
  }

  /** Terrain and underground loaded at this column: the field gives a number, not NaN, at ground height. False without digging. */
  ready(x: number, z: number): boolean {
    const field = this.dig?.field, p = this.planet;
    if (!field || !p) return false;
    return !Number.isNaN(field.naturalAt(x, p.heights.height(x, z), z));
  }

  /** Rock over the camera (the cave check). */
  roofed(): boolean {
    return this.hasRoof;
  }

  /** The camera is below the ground (as of the last mode check). */
  isUnderground(): boolean {
    return this.underground;
  }

  /** The camera is below the surface in open carvable space (a natural cave or a dug tunnel). */
  inCave(): boolean {
    return this.cave;
  }

  /** See-through ground is on. */
  isGhost(): boolean {
    return this.ghost;
  }

  setQuality(qn: Quality): void {
    saveQuality(qn);
    this.quality = qn;
    if (!this.renderer || !this.rig) return;
    this.rig.setQuality(QUALITY[qn]);
    this.renderer.setPixelRatio(Math.min(QUALITY[qn].pixelRatio, window.devicePixelRatio));
    this.resize();
    for (const c of this.chunks) this.freeDecor(c);
    this.rockBudget = 12;
  }

  /**
   * Patches a material the scene draws (patchObjectMaterial): a lit one reads the light grid, on flat worlds too; on a
   * curved world every one gets the horizon drop. Safe to call again on a shared material.
   */
  private curved<M extends THREE.Material>(mat: M, opts?: PatchOptions): M {
    return patchObjectMaterial(mat, this.world, this.lightTex.uniforms, opts);
  }

  /** The lit lamps' light cells (world cells), passed on to the light grid; it works the lamp light out again near a change. */
  setLamps(cells: readonly LampCell[]): void {
    this.lightGrid.setLamps(cells);
  }

  /** For browser checks: daylight and lamp light at a point, 0 to 1, from the light grid. */
  lightAt(x: number, y: number, z: number): { day: number; lamp: number } {
    return { day: this.lightGrid.day(x, y, z), lamp: this.lightGrid.lamp(x, y, z) };
  }

  /**
   * For browser checks: each lit material in the scene that does not read the light grid, as
   * "<object name or type>: <material type>", once each. Empty when everything lit reads it.
   */
  unlitMaterials(): string[] {
    const out = new Set<string>();
    this.scene.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!mat) return;
      for (const m of Array.isArray(mat) ? mat : [mat]) if (isLit(m) && !m.userData.lit && !m.userData.noLight) out.add(`${o.name || o.type}: ${m.type}`);
    });
    return [...out];
  }

  private addFarLand(p: PlanetData): void {
    const d = buildFarLand(p.heights, this.sampler!, p.meta.typeId), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(d.normals, 3));
    g.setAttribute('aW0', new THREE.BufferAttribute(d.weights0, 4));
    g.setAttribute('aW1', new THREE.BufferAttribute(d.weights1, 4));
    g.setAttribute('aUnder', new THREE.BufferAttribute(d.under, 4));
    g.setAttribute('aCut', new THREE.BufferAttribute(d.zero, 4));
    g.setAttribute('aGlint', new THREE.BufferAttribute(d.zero, 4));
    g.setIndex(new THREE.BufferAttribute(d.index, 1));
    const m = (this.farLand = new THREE.Mesh(g, createTerrainMaterial(this.world, d.slots, p.meta.typeId)));
    m.name = 'farLand';
    m.receiveShadow = true;
    // It lies all round the camera.
    m.frustumCulled = false;
    this.scene.add(m);
  }

  private updateLod(budget: number): void {
    const f = this.planet!.heights;
    const cam = this.camera.position;
    // From high above, the land below is as far off as it is seen.
    const up = Math.max(0, cam.y - f.height(cam.x, cam.z) - 20);
    const span = CHUNK * f.spacing;
    const wanted = this.chunks.map((c) => {
      const dx = Math.max(0, Math.abs(cam.x - (c.ci + 0.5) * span) - span / 2);
      const dz = Math.max(0, Math.abs(cam.z - (c.ck + 0.5) * span) - span / 2);
      const d = Math.hypot(dx, dz, up);
      return { c, d, step: LODS.find(([lim]) => d < lim)![1] };
    });
    wanted.sort((a, b) => a.d - b.d);
    for (const w of wanted) {
      if (budget <= 0) break;
      if (w.c.step !== w.step) {
        this.buildChunk(w.c, w.step);
        budget--;
      }
    }
  }

  /** One box per ore cell, sized by grade and coloured by resource. */
  private buildOre(ore: OreCell[], palette: OrePalette, cell: number): void {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = this.curved(new THREE.MeshLambertMaterial({ emissive: 0x222222 }));
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, ore.length));
    mesh.count = ore.length;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), at = new THREE.Vector3();
    const colour = new THREE.Color();
    ore.forEach((o, i) => {
      const size = cell * (0.3 + (o.grade / 15) * 0.6);
      sc.set(size, size, size);
      at.set(o.x, o.y, o.z);
      mesh.setMatrixAt(i, m.compose(at, q, sc));
      mesh.setColorAt(i, colour.set(palette[o.slot - 1].color));
    });
    mesh.renderOrder = 3;
    this.ore = mesh;
    this.scene.add(mesh);
  }

  private buildPads(p: PlanetData): void {
    for (const a of p.meta.landingAreas) {
      const colour = DIFFICULTY_COLORS[a.difficulty];
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(a.radius - 0.5, a.radius, 40),
        this.curved(new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide })),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(a.x, a.y + 0.1, a.z);
      this.scene.add(ring);
      // Beacon so pads can be found from the air.
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 120, 6, 1, true),
        this.curved(new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.35, depthWrite: false })),
      );
      beacon.position.set(a.x, a.y + 60, a.z);
      this.scene.add(beacon);
    }
  }

  // ---------- each frame ----------

  /**
   * Steps the tools, follows the camera and updates the view mode and detail, after the owner moved the camera
   * (onFrame). The shadow box leads the camera along its yaw: the owner sets the camera's rotation in 'YXZ' order.
   */
  private step(dt: number): void {
    const p = this.planet!;
    const f = p.heights;
    const cam = this.camera.position;
    this.updateAim();
    this.stepHand(dt);
    this.stepBeam(dt);
    const live = this.held ? 0 : dt;
    this.stepCharges(live);
    this.stepBorer(dt);
    this.stepDrive(dt);
    this.stepBlast(live);
    this.updateCrack();
    const damage = this.dig?.damage;
    if (damage && damage.revision !== this.damageRevision) {
      this.damageRevision = damage.revision;
      this.onDamage();
    }
    this.stepDrops(live);
    this.updateDropAim();
    this.lamp.position.copy(cam);
    this.world.uEye.value.copy(cam);
    // Far from the window's middle (a respawn or a jump), work it out afresh rather than crawl there a step a frame.
    const L = this.lightGrid;
    if (this.lightStale || Math.abs(cam.x - (L.ox + L.sx / 2)) > L.sx / 2 || Math.abs(cam.y - (L.oy + L.sy / 2)) > L.sy / 2 || Math.abs(cam.z - (L.oz + L.sz / 2)) > L.sz / 2) {
      L.reset(cam.x, cam.y, cam.z);
      this.lightStale = false;
    } else L.follow(cam.x, cam.y, cam.z);
    this.lightTilesCheck();
    this.lightTex.update(this.lightGrid);
    const ahead = QUALITY[this.quality].shadowRange * 0.4;
    const yaw = this.camera.rotation.y;
    const gx = cam.x - Math.sin(yaw) * ahead, gz = cam.z - Math.cos(yaw) * ahead;
    let gy = f.height(gx, gz);
    const curve = this.world.uCurve.value;
    if (curve > 0) gy -= ((gx - cam.x) ** 2 + (gz - cam.z) ** 2) / (2 * curve);
    this.rig!.follow(this.focus.set(gx, gy, gz));

    this.applyMode();
    this.sinceLod += dt;
    if (this.sinceLod > 0.2) {
      this.sinceLod = 0;
      this.updateLod(8);
      this.carvable?.update(cam, this.dugColumns, undefined, this.dugChunks);
    }
    this.roofAge += dt;
    this.updateDecor();
    this.puffs?.update(dt, this.decorVents(), cam);
  }

  // ---------- modes ----------

  private applyMode(force = false): void {
    const p = this.planet;
    if (!p) return;
    const cam = this.camera.position;
    const ground = p.heights.height(cam.x, cam.z);
    const under = cam.y < ground - 0.3;
    // In open carvable space below the surface the walls stay solid. Until the underground is unpacked solidity is
    // NaN, and NaN <= 0 is false, so that counts as rock (preflight D15).
    const field = this.dig?.field;
    const solidity = under && !this.ghost && field ? field.solidity(cam.x, cam.y, cam.z) : NaN;
    if (solidity <= 0 && field && (this.roofAge >= T.voxel.roofCheck || this.mode === 'surface' || this.mode === 'xray')) {
      // Rock anywhere above the camera, up to just over the old ground, makes it a cave rather than an open pit.
      this.hasRoof = raycastSolid(field, cam, UP, Math.max(0, ground - cam.y) + 1, 0.5) !== null;
      this.roofAge = 0;
    }
    const mode = viewMode(under, this.ghost, solidity, this.hasRoof);
    if (under === this.underground && mode === this.mode && !force) return;
    this.underground = under;
    this.mode = mode;
    this.cave = mode === 'cave' || mode === 'pit';
    const type = typeOf(p);
    const see = mode === 'xray';
    this.see = see;
    for (const c of this.chunks) if (c.material) this.styleTerrain(c.material);
    this.carvable?.restyle((m) => this.styleTerrain(m));
    this.carvable?.setSeamVisible(!see);
    this.showDecor(!see);
    this.skirtMat.visible = !see;
    // Ore boxes are the x-ray view's markers; opaque ground used to hide them, but a dig would now lay them bare.
    if (this.ore) this.ore.visible = see;
    // The plain sits at the lowest ground height, above the deepest ore, so it would hide that ore.
    if (this.plain) this.plain.visible = !see && this.world.uCurve.value <= 0;
    if (this.farLand) this.farLand.visible = !see;
    this.paintSky();
  }

  /** Moves the sky to this moment (day and night design): suns, sky colour, sky light, stars and the sky's discs. */
  setSky(now: SkyNow, weather?: WeatherNow, clock = 0): void {
    const rig = this.rig;
    if (!rig) return;
    rig.apply(now, weather);
    this.skyView?.update(now, this.camera.position, rig.skyColour(), rig.horizonColour(), weather?.murk ?? 0, clock);
    this.paintSky();
  }

  private readonly heightAt = (x: number, z: number): number => this.planet?.heights.height(x, z) ?? NaN;

  /** Blows the dust, the rain and the dust devils on by dt (day and night design, 6); nothing on a world without air. */
  setWeather(dt: number, look: WeatherLook): void {
    const v = this.weatherView;
    if (!v || !this.rig) return;
    v.update(dt, look, this.camera.position, this.rig.horizonColour(), this.heightAt, this.renderer?.domElement.height ?? 720);
  }

  /** Sets background, fog, sky light and lamp for the current mode from the rig's present sky. */
  private paintSky(): void {
    const rig = this.rig;
    const p = this.planet;
    if (!rig || !p) return;
    const type = typeOf(p);
    const mode = this.mode;
    const see = this.see;
    // An open pit keeps the surface sky, fog and light; caves and the x-ray view get the underground ones.
    const darkSky = mode === 'cave' || (this.underground && mode === 'xray');
    if (darkSky) {
      const bg = this.darkBg.set(type.rock[1]).multiplyScalar(0.35);
      this.scene.background = bg;
      this.underFog.color.copy(bg);
      this.scene.fog = this.underFog;
    } else {
      paintSurfaceSky(rig, this.scene, this.rigFog);
    }
    // The x-ray lamp lights a faint, far ceiling. In a pit or cave the light grid darkens the ground, so there is no
    // camera lamp (pitch black where no daylight reaches) and the sky light keeps its surface strength and colours.
    const xrayUnder = this.underground && see;
    this.lamp.intensity = xrayUnder ? 40 : 0;
    if (xrayUnder) {
      rig.hemi.intensity = 1.6;
      rig.hemi.color.copy(this.hemiUnderSky);
      rig.hemi.groundColor.copy(this.hemiUnderGround);
    } else if (darkSky) {
      paintSurfaceHemi(rig);
    }
    if (this.skyView) {
      this.skyView.group.visible = !darkSky && !see;
      rig.stars.visible = !darkSky && rig.starOpacity() > 0;
    }
    if (this.weatherView) this.weatherView.group.visible = !darkSky && !see;
    if (this.spaceView) this.spaceView.group.visible = !darkSky && !see;
    this.lightTex.setOn(!see);
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    if (this.lines) this.renderer.setPixelRatio(Math.min(1, this.lines / h));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
