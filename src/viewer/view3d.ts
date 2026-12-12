import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import { REGOLITH } from '../geology/materials';
import type { PlanetData } from '../planetgen/generate';
import type { HeightField } from '../planetgen/heightField';
import { AtmosphereRig } from '../render/atmosphere';
import { buildChunkData } from '../render/chunkGeometry';
import { lookOf, WORLD_LOOKS } from '../render/presets';
import { loadQuality, QUALITY, saveQuality, type Quality } from '../render/quality';
import { buildRockMeshes, createRockKit, scatterRocks, type RockKit, type SiteFn } from '../render/rocks';
import { SurfaceSampler, type SurfaceSample } from '../render/surfaceSampler';
import {
  createCurveDepthMaterial, createHoleDepthMaterial, createHoleUniforms, createTerrainMaterial, curveVertex, createWorldUniforms, holeMaterial,
  type HoleUniforms, type WorldUniforms,
} from '../render/terrainMaterial';
import { aimBlock, type AimHit } from '../voxel/aim';
import { blockInfo, type BlockInfo } from '../voxel/blockInfo';
import { PLACED, columnKey, type BlockGrids } from '../voxel/blocks';
import { voxelWorld, type BuiltMesh } from '../voxel/builder';
import { ChunkStreamer } from '../voxel/chunks';
import { VoxelClient } from '../voxel/client';
import { chargeDamage, crackStage, health, tierDamage, type BlockDamage } from '../voxel/damage';
import { Drops } from '../voxel/drops';
import { CHUNK as VOXEL_CHUNK, SolidityField, raycastSolid, type Vec3 } from '../voxel/solidity';
import type { Stock } from '../voxel/stock';
import {
  borerLayer, chargeBlocks, damageBlocks, mergeReports, newReport, vehicleSlice,
  type BlockPos, type DigReport, type PlaceResult, type ToolId,
} from '../voxel/tools';
import { materialForKey, placeFromStock } from './blockUi';
import { borerStep, type Borer } from './borer';
import { CarvableLayer, CarveBatch, keepRocks } from './carvable';
import type { ReportLine } from './digReport';
import type { OreCell, OrePalette } from './geoRender';
import { aimedPoint, DIFFICULTY_COLORS, TIER_NAMES, typeOf } from './model';

/** Chunks are CHUNK × CHUNK grid cells; every LOD step below divides CHUNK. */
const CHUNK = 100;
/** Level of detail by distance from the camera: [max distance in metres, cell step]. */
const LODS: [number, number][] = [[260, 1], [600, 2], [1300, 4], [Infinity, 10]];
const BASE_SPEED = 40; // m/s
const LOOK = 0.0022; // radians per pixel
const TURN = 1.6; // radians per second with the arrow keys

export interface FlyStatus {
  x: number;
  z: number;
  /** Height above the ground (negative when underground). */
  above: number;
  speed: number;
  underground: boolean;
  /** Below the surface in open carvable space (a natural cave or a dug tunnel). */
  cave: boolean;
  target: { name: string; tier: string; grade: number; depth: number; dist: number; system: string | null } | null;
}

/** What block digging needs from the viewer: the planet blob (for the worker), its block grids, the stock and the block damage. */
export interface VoxelOptions {
  bytes: Uint8Array;
  blocks: BlockGrids;
  stock: Stock;
  damage: BlockDamage;
  log?: (message: string) => void;
}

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

interface Chunk {
  ci: number;
  ck: number;
  step: number;
  mesh: THREE.Mesh | null;
  rocks: THREE.InstancedMesh[];
  /** The scattered rocks the meshes were built from, so a cut can drop the ones over cut ground. */
  rockData: Float32Array | null;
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
    return { material: tmp.material, slope, height };
  };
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

/** Checks for rock over the camera in open space come every T.voxel.roofCheck seconds; one probes up to the old ground. */
const UP = { x: 0, y: 1, z: 0 };
/** Scratch for drawing the drops each frame without allocating. */
const DROP_SCRATCH = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), at: new THREE.Vector3(), sc: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };

/**
 * Free-flight 3D view of the whole planet. The terrain is split into chunks whose detail follows the camera.
 * Flying below the surface turns the ground into a faint ceiling so the buried ore can be seen.
 */
export class View3D {
  onStatus: (s: FlyStatus) => void = () => {};
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(65, 1, 0.2, 9000);
  private planet: PlanetData | null = null;
  private chunks: Chunk[] = [];
  /** Skirts hide cracks between detail levels; they are hidden whenever the ground is see-through. */
  private skirtMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  private rig: AtmosphereRig | null = null;
  private world: WorldUniforms = createWorldUniforms(WORLD_LOOKS.moon);
  private sampler!: SurfaceSampler;
  private rockKit: RockKit | null = null;
  private curveDepth: THREE.MeshDepthMaterial | null = null;
  private quality: Quality = 'high';
  private rigFog: THREE.Scene["fog"] = null;
  private underFog = new THREE.Fog(0x000000, 15, 220);
  private hemiNormal = 1;
  private hemiSky = new THREE.Color();
  private hemiGround = new THREE.Color();
  private readonly hemiUnderSky = new THREE.Color(0xffffff);
  private readonly hemiUnderGround = new THREE.Color(0x888888);
  private see = false;
  private readonly fwd = new THREE.Vector3();
  private readonly rightV = new THREE.Vector3();
  private readonly move = new THREE.Vector3();
  private readonly focus = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  /** Number of chunks updateRocks may build on its next call; reset to 2 after each call. */
  private rockBudget = 2;
  private ore: THREE.InstancedMesh | null = null;
  private oreCells: OreCell[] = [];
  private describe: ((x: number, y: number, z: number) => string | null) | null = null;
  /** The deposit system of ore cells already aimed at, by index in oreCells. */
  private systemCache = new Map<number, string | null>();
  private orePalette: OrePalette = [];
  private lamp = new THREE.PointLight(0xfff2dd, 0, 60, 1.2);
  private plain: THREE.Mesh | null = null;
  private ghost = false;
  private underground = false;
  private yaw = 0;
  private pitch = -0.35;
  private speedMul = 1;
  private keys = new Set<string>();
  private dragging = false;
  private running = false;
  private last = 0;
  private sinceLod = 0;
  private sinceStatus = 0;
  private resizeObs = new ResizeObserver(() => this.resize());
  /** A break's report, or the running total of a borer shaft or a vehicle drive; `note` says why the borer stopped. */
  onDug: (r: DigReport, note?: ReportLine) => void = () => {};
  /** Chunks whose block grids changed (a break or a placement), for saving and the map. */
  onBlocks: (changed: string[]) => void = () => {};
  /** The stock changed (a pickup or a placement). */
  onStock: (stock: Stock) => void = () => {};
  /** Block damage changed (a tool wore a block down, or a block broke or was placed), for saving. */
  onDamage: () => void = () => {};
  /** The material chosen for placing changed (keys 1 to 9). */
  onMaterial: (material: number) => void = () => {};
  private hole: HoleUniforms | null = null;
  private holeDepth: THREE.MeshDepthMaterial | null = null;
  private field: SolidityField | null = null;
  private client: VoxelClient | null = null;
  private carvable: CarvableLayer | null = null;
  private seamMat: THREE.MeshStandardMaterial | null = null;
  private blocks: BlockGrids | null = null;
  private stock: Stock | null = null;
  private drops: Drops | null = null;
  private dropMesh: THREE.InstancedMesh | null = null;
  /** The drops revision the instance colours were last written for, and the colour per material or ore slot. */
  private dropRevision = -1;
  private dropColours = new Map<number, THREE.Color>();
  private damage: BlockDamage | null = null;
  /** The damage revision onDamage was last called for. */
  private damageRevision = 0;
  /** The block the tool points at, and what it is. */
  private aimed: AimHit | null = null;
  private aimedInfo: BlockInfo | null = null;
  private outline: THREE.LineSegments | null = null;
  private faceMark: THREE.Mesh | null = null;
  /** The material right-click places; 0 for none. */
  private placeMaterial = 0;
  /** Charges set and burning: the block each sits on, the face it sits on, its size, its tier and the seconds left on its fuse. */
  private charges: { at: BlockPos; normal: Vec3; size: number; tier: number; fuse: number; mark: THREE.Mesh }[] = [];
  /** A browser check holding the tool down without pointer lock (holdTool). */
  private held = false;
  private chargeMark: THREE.Mesh | null = null;
  /**
   * The blast effect: a light pulse and a shock ring, kept in the scene for the whole visit (a light added or
   * removed later would recompile every lit material), and the seconds since the last blast with its sphere size.
   */
  private blastLight: THREE.PointLight | null = null;
  private blastShock: THREE.Mesh | null = null;
  private blast: { t: number; size: number } | null = null;
  private readonly blastAxis = new THREE.Vector3();
  private dugColumns = new Set<string>();
  /** Chunks whose mesh reads a dig grid; kept carvable as far out as their dug columns. */
  private dugChunks = new Set<string>();
  private cave = false;
  private mode: ViewMode = 'surface';
  private roofed = false;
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
  /** The vehicle drive's running report while F is held. */
  private driveReport: DigReport | null = null;
  /** Seconds since a running report was last shown. */
  private sinceReport = 0;

  constructor(private host: HTMLElement) {}

  open(
    p: PlanetData, cx: number, cz: number, ghost: boolean, ore: OreCell[], palette: OrePalette, describe?: (x: number, y: number, z: number) => string | null,
    voxel?: VoxelOptions,
  ): void {
    this.close();
    this.describe = describe ?? null;
    this.systemCache.clear();
    this.planet = p;
    this.ghost = ghost;
    const type = typeOf(p);
    const look = WORLD_LOOKS[type.id];
    this.quality = loadQuality();
    const q = QUALITY[this.quality];
    this.world = createWorldUniforms(look);
    this.sampler = new SurfaceSampler(p.volume);
    this.underground = false;
    this.cave = false;
    this.mode = 'surface';
    this.roofed = false;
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
    this.rig = new AtmosphereRig(this.scene, look.atmosphere, q);
    this.rigFog = this.scene.fog;
    this.hemiNormal = this.rig.hemi.intensity;
    this.hemiSky.copy(this.rig.hemi.color);
    this.hemiGround.copy(this.rig.hemi.groundColor);
    this.skirtMat.color.set(lookOf(REGOLITH, type.id).color);
    this.skirtMat.onBeforeCompile = () => {};
    this.skirtMat.customProgramCacheKey = () => 'skirt-flat';
    if (voxel) this.hole = createHoleUniforms();
    if (this.hole) holeMaterial(this.skirtMat, this.hole, this.world, 'skirt');
    else if (this.world.uCurve.value > 0) this.curve(this.skirtMat, 'skirt-curve');
    this.skirtMat.needsUpdate = true;
    this.rockKit = createRockKit(p.meta.seed, look.rocks, this.world);
    this.curveDepth = this.world.uCurve.value > 0 ? createCurveDepthMaterial(this.world) : null;
    if (voxel && this.hole) {
      this.blocks = voxel.blocks;
      this.stock = voxel.stock;
      this.damage = voxel.damage;
      this.damageRevision = voxel.damage.revision;
      this.dugColumns = voxel.blocks.columns();
      this.dugChunks = voxel.blocks.meshKeys();
      const field = (this.field = new SolidityField(p.heights, p.volume, p.meta.seed, voxel.blocks));
      this.drops = new Drops((x, y, z) => field.solidity(x, y, z), type.gravity);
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
    if (this.hole) holeMaterial(plainMat, this.hole, null, 'plain');
    const plain = (this.plain = new THREE.Mesh(new THREE.PlaneGeometry(f.size + 16000, f.size + 16000), plainMat));
    plain.rotation.x = -Math.PI / 2;
    plain.position.set(f.size / 2, min - 0.3, f.size / 2);
    // A flat quad cannot follow the curved horizon, so curved worlds go without it.
    plain.visible = this.world.uCurve.value <= 0;
    this.scene.add(plain);

    const per = f.size / f.spacing / CHUNK;
    for (let ck = 0; ck < per; ck++) for (let ci = 0; ci < per; ci++) this.chunks.push({ ci, ck, step: 0, mesh: null, rocks: [], rockData: null, material: null });

    this.oreCells = ore;
    this.orePalette = palette;
    this.buildOre(ore, palette, p.meta.geology.grid.cell);
    this.buildPads(p);

    this.camera.position.set(cx - 60, f.height(cx, cz) + 45, cz + 60);
    this.yaw = -Math.PI / 4; // looking towards the chosen point
    this.pitch = -0.4;
    this.updateLod(Infinity);
    this.applyMode(true);
    this.prewarm();
    this.bindInput(r.domElement);
    this.resize();
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running || !this.renderer) return;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.tick(dt);
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** Stand-in materials that keep the see-through shader variants compiled; freed in close. */
  private warm: THREE.Material[] = [];
  private warmGeo: THREE.BufferGeometry | null = null;
  private warmOre: THREE.InstancedMesh | null = null;

  /**
   * Compiles the see-through (ghost and underground) shader variants in the background. Compiled on first use
   * instead, they froze the view for seconds on Windows the first time the camera went under the ground.
   */
  private prewarm(): void {
    const r = this.renderer, p = this.planet;
    // Without parallel compiling, compiling ahead would itself block, so leave it to first use.
    if (!r || !p || !r.extensions.has('KHR_parallel_shader_compile')) return;
    const g = (this.warmGeo = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    g.setAttribute('aW0', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
    g.setAttribute('aW1', new THREE.BufferAttribute(new Float32Array(12), 4));
    g.setAttribute('aUnder', new THREE.BufferAttribute(new Float32Array(12), 4));
    g.setAttribute('aCut', new THREE.BufferAttribute(new Float32Array(12), 4));
    g.setAttribute('aGlint', new THREE.BufferAttribute(new Float32Array(12), 4));
    g.setIndex([0, 1, 2]);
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
    const underMeshes: THREE.Object3D[] = [terrain(true)];
    if (this.ore) underMeshes.push((this.warmOre = new THREE.InstancedMesh(g, this.ore.material, 1)));
    compile(this.underFog, underMeshes);
    // The seam skirt first shows a few seconds in, when the first carvable columns are ready. The skirt and plain with
    // the hole are on screen from the first frame; compiling them here lets them link in parallel with the rest.
    // The hole shadow depth is used by every height tile, so the first frame's shadow pass compiles it.
    const surface: THREE.Object3D[] = [terrain(false), new THREE.Mesh(g, this.skirtMat)];
    if (this.plain?.visible) surface.push(new THREE.Mesh(g, this.plain.material as THREE.Material));
    compile(this.rigFog, surface);
    this.scene.fog = fog;
  }

  setGhost(on: boolean): void {
    this.ghost = on;
    this.applyMode(true);
  }

  close(): void {
    this.running = false;
    this.resizeObs.disconnect();
    this.unbind?.();
    this.unbind = null;
    if (document.pointerLockElement) document.exitPointerLock();
    for (const c of this.chunks) {
      this.freeRocks(c);
      c.material?.dispose();
    }
    this.rig?.dispose();
    this.rig = null;
    this.rockKit?.dispose();
    this.rockKit = null;
    this.curveDepth?.dispose();
    this.curveDepth = null;
    this.skirtMat.dispose();
    for (const m of this.warm) m.dispose();
    this.warm = [];
    this.warmOre?.dispose();
    this.warmOre = null;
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
    this.field = null;
    this.blocks = null;
    this.stock = null;
    this.damage = null;
    this.drops = null;
    this.dropMesh = null;
    this.dropRevision = -1;
    this.dropColours.clear();
    // The scene sweep below frees meshes only (the blast's shock sphere among them): the outline is a LineSegments and
    // the charge template is never added.
    this.outline?.geometry.dispose();
    (this.outline?.material as THREE.Material | undefined)?.dispose();
    this.outline = null;
    this.faceMark = null;
    this.chargeMark?.geometry.dispose();
    (this.chargeMark?.material as THREE.Material | undefined)?.dispose();
    this.chargeMark = null;
    this.blastLight = null;
    this.blastShock = null;
    this.blast = null;
    this.aimed = null;
    this.aimedInfo = null;
    this.charges = [];
    this.world.uCrack.value.set(0, 0, 0, 0);
    this.dugColumns = new Set();
    this.dugChunks = new Set();
    this.pendingCarve.clear();
    this.carves.clear();
    this.carveFrame = this.lastCarveFrames = -1;
    this.firing = this.held = false;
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
    this.oreCells = [];
    this.planet = null;
    this.keys.clear();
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

  private freeRocks(c: Chunk): void {
    for (const m of c.rocks) {
      this.scene.remove(m);
      m.dispose();
    }
    c.rocks = [];
    c.rockData = null;
  }

  /** Builds rocks for chunks near the camera (at most 2 per call) and frees those that are far. */
  private updateRocks(): void {
    const p = this.planet!, kit = this.rockKit;
    if (!kit) return;
    const look = WORLD_LOOKS[p.meta.typeId];
    const q = QUALITY[this.quality];
    const cam = this.camera.position;
    const span = CHUNK * p.heights.spacing;
    let budget = this.rockBudget;
    this.rockBudget = 2;
    for (const c of this.chunks) {
      const nx = Math.max(c.ci * span, Math.min((c.ci + 1) * span, cam.x));
      const nz = Math.max(c.ck * span, Math.min((c.ck + 1) * span, cam.z));
      const near = Math.hypot(cam.x - nx, cam.z - nz) <= q.rockRange;
      if (!near) {
        if (c.rocks.length) this.freeRocks(c);
        continue;
      }
      if (c.rocks.length || budget <= 0 || !c.mesh) continue;
      budget--;
      let rocks = scatterRocks(p.meta.seed, c.ci * span, c.ck * span, span, look.rocks, rockSite(p, this.sampler), p.meta.geology.landforms, q.rockMin);
      if (this.field && this.dugColumns.size) {
        const field = this.field;
        rocks = keepRocks(rocks, (x, y, z) => field.solidity(x, y, z), (x, z) => p.heights.height(x, z), (x, z) => this.isDug(x, z), this.placedAt);
      }
      c.rockData = rocks;
      c.rocks = buildRockMeshes(rocks, kit);
      for (const m of c.rocks) {
        m.visible = !this.see;
        this.scene.add(m);
      }
    }
  }

  private isDug(x: number, z: number): boolean {
    return this.dugColumns.has(columnKey(Math.floor(x / VOXEL_CHUNK), Math.floor(z / VOXEL_CHUNK)));
  }

  /** Whether a placed block fills the point (a rock there would poke through it). */
  private readonly placedAt = (x: number, y: number, z: number): boolean =>
    (this.blocks?.state(Math.floor(x), Math.floor(y), Math.floor(z)) ?? 0) >= PLACED;

  /**
   * Rebuilds the rocks of height chunks round changed blocks, without the rocks whose ground is gone or that a placed
   * block covers.
   */
  private cutRocks(at: BlockPos[]): void {
    const kit = this.rockKit, field = this.field, p = this.planet;
    if (!kit || !field || !p || !at.length) return;
    const min = { x: Math.min(...at.map((b) => b.x)), z: Math.min(...at.map((b) => b.z)) };
    const max = { x: Math.max(...at.map((b) => b.x)) + 1, z: Math.max(...at.map((b) => b.z)) + 1 };
    const span = CHUNK * p.heights.spacing;
    const inside = (x: number, z: number) => x >= min.x - 1 && x <= max.x + 1 && z >= min.z - 1 && z <= max.z + 1;
    for (const c of this.chunks) {
      if (!c.rockData || !c.rocks.length) continue;
      if (max.x < c.ci * span || min.x > (c.ci + 1) * span || max.z < c.ck * span || min.z > (c.ck + 1) * span) continue;
      const kept = keepRocks(c.rockData, (x, y, z) => field.solidity(x, y, z), (x, z) => p.heights.height(x, z), inside, this.placedAt);
      if (kept === c.rockData) continue;
      for (const m of c.rocks) {
        this.scene.remove(m);
        m.dispose();
      }
      c.rockData = kept;
      c.rocks = buildRockMeshes(kept, kit);
      for (const m of c.rocks) {
        m.visible = !this.see;
        this.scene.add(m);
      }
    }
  }

  /** Sends changed block grids and their re-meshes in one batch, drops the rocks it undermines or buries, and tells the page. */
  private blocksChanged(changed: string[], remesh: string[], at: BlockPos[]): void {
    if (!changed.length) return;
    // The frame count starts at the first change of a batch.
    if (this.carves.add(changed, remesh)) this.carveFrame = this.frame;
    this.cutRocks(at);
    this.drops?.groundChanged();
    this.onBlocks(changed);
  }

  /**
   * Deals `amount` damage points to blocks with a tool at a tier (the toolbar's by default), breaking those worn
   * through: block grids, re-meshes, rocks, drops, and the report (emitted unless `emit` is false). Browser checks can
   * pass Infinity to break blocks outright. Null when digging is not available.
   */
  hitBlocks(tool: ToolId, at: BlockPos[], amount: number, emit = true, tier = this.tier): DigReport | null {
    const p = this.planet;
    if (!p || !this.field || !this.blocks || !this.damage || !this.carvable) return null;
    const { report, broken } = damageBlocks(tool, tier, at, amount, this.field, this.blocks, this.damage, p.meta.geology.commodities.length);
    this.blocksChanged(report.changed, report.remesh, broken);
    for (const b of broken) this.drops?.spawn(b);
    if (emit) this.onDug(report);
    return report;
  }

  /** Places the chosen material in front of the aimed face (right click). Null when nothing is aimed or chosen. */
  placeAimed(): PlaceResult | null {
    // Placing reaches as far as the hand, whatever the tool: the charge and the borer aim much farther.
    const a = this.aimed && this.aimed.dist <= T.blockDig.reach ? this.aimed : this.aimNow(T.blockDig.reach);
    const m = this.placeMaterial, s = this.stock;
    if (!a || !this.field || !this.blocks || !this.damage || !s || !m) return null;
    const r = placeFromStock(this.field, this.blocks, a.place, m, this.camera.position, s, this.damage);
    if (r.ok) {
      this.onStock(s);
      this.blocksChanged(r.changed, r.remesh, [a.place]);
    }
    return r;
  }

  /** Chooses the material right-click places (0 for none). */
  selectMaterial(m: number): void {
    this.placeMaterial = m;
    this.onMaterial(m);
  }

  /** The re-meshes of one batch of block changes, after its grids went to the worker. */
  private remeshCarved(keys: string[]): void {
    if (!this.carvable || !this.blocks) return;
    this.dugColumns = this.blocks.columns();
    this.dugChunks = this.blocks.meshKeys();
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

  /** Charge sphere diameter in blocks, kept within the charge's size range. */
  setChargeSize(n: number): void {
    this.chargeSize = Math.max(T.blockDig.chargeMin, Math.min(T.blockDig.chargeMax, Math.round(n)));
  }

  /** The block the crosshair meets within reach, as the collision query sees it; leaves the view direction in `aim`. */
  private aimNow(reach: number): AimHit | null {
    if (!this.field) return null;
    return aimBlock(this.field, this.camera.position, this.camera.getWorldDirection(this.aim), reach);
  }

  /** How far the current tool reaches. */
  private reach(): number {
    return this.tool === 'charge' ? T.tools.charge.reach : this.tool === 'borer' ? T.tools.borer.reach : T.blockDig.reach;
  }

  /**
   * Fires the selected tool once at the crosshair: a charge is set on the aimed block with a fuse; the borer starts
   * on the aimed block's column, or stops when it is already boring. The laser breaks by holding (stepHand).
   */
  useTool(): void {
    const p = this.planet;
    if (!p) return;
    switch (this.tool) {
      case 'charge': {
        const a = this.aimNow(T.tools.charge.reach);
        if (!a || !this.chargeMark) break;
        const mark = new THREE.Mesh(this.chargeMark.geometry, this.chargeMark.material);
        mark.position.set(a.block.x + 0.5 + a.normal.x * 0.5, a.block.y + 0.5 + a.normal.y * 0.5, a.block.z + 0.5 + a.normal.z * 0.5);
        this.scene.add(mark);
        this.charges.push({ at: a.block, normal: a.normal, size: this.chargeSize, tier: this.tier, fuse: T.blockDig.chargeFuse, mark });
        break;
      }
      case 'borer': {
        if (this.borer) {
          this.borer = null;
          break;
        }
        const a = this.aimNow(T.tools.borer.reach);
        if (!a) break;
        const floor = Math.max(p.volume.grid.yBottom, a.block.y - T.tools.borer.maxDepth);
        this.borer = { x: a.block.x, z: a.block.z, y: a.block.y, floor, retries: 0 };
        this.borerReport = null;
        break;
      }
      default:
        break;
    }
  }

  /** The mouse is captured by the 3D view (or a browser check holds the tool), as breaking and the vehicle need. */
  private active(): boolean {
    return this.held || (!!this.renderer && document.pointerLockElement === this.renderer.domElement);
  }

  /** The aimed block and its outline and entry face, shown while a block tool is chosen and the view is active. */
  private updateAim(): void {
    const on = this.tool !== 'fly' && this.active() && !!this.field;
    this.aimed = on ? this.aimNow(this.reach()) : null;
    const a = this.aimed;
    this.aimedInfo = a && this.field && this.blocks ? blockInfo(this.field, this.blocks, a.block.x, a.block.y, a.block.z) : null;
    const o = this.outline, f = this.faceMark;
    if (!o || !f) return;
    o.visible = f.visible = !!a;
    if (!a) return;
    o.position.set(a.block.x + 0.5, a.block.y + 0.5, a.block.z + 0.5);
    f.position.set(a.block.x + 0.5 + a.normal.x * 0.501, a.block.y + 0.5 + a.normal.y * 0.501, a.block.z + 0.5 + a.normal.z * 0.501);
    f.lookAt(f.position.x + a.normal.x, f.position.y + a.normal.y, f.position.z + a.normal.z);
  }

  /** The hand laser damages the aimed block at its tier's rate while held; a block worn through breaks and reports. */
  private stepHand(dt: number): void {
    const a = this.tool === 'laser' ? this.aimed : null;
    if (!a || !this.aimedInfo?.exists || !this.firing || !this.active()) return;
    const r = this.hitBlocks('laser', [a.block], tierDamage(this.tier) * dt, false);
    if (r && Object.keys(r.removed).length) this.onDug(r);
  }

  /** Cracks on the aimed block from its stored damage, whichever tool aims at it (after this frame's damage). */
  private updateCrack(): void {
    const a = this.aimed, b = this.aimedInfo, crack = this.world.uCrack.value;
    const stage = a && b?.exists && this.damage ? crackStage(this.damage.get(a.block), health(b.hardness, b.fractured)) : 0;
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
      this.hitBlocks('charge', chargeBlocks(c.at, c.size), chargeDamage(c.tier), true, c.tier);
      this.startBlast(c.mark.position, c.normal, c.size);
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
    const b = this.borer, field = this.field, blocks = this.blocks, p = this.planet;
    if (!b || !field || !blocks || !p) return;
    const layer = borerLayer(b.x, b.z, b.y);
    const loaded = layer.every((q) => blockInfo(field, blocks, q.x, q.y, q.z) !== null);
    const step = borerStep(b, loaded);
    if (step === 'retry') return;
    if (step === 'dig') {
      const r = this.hitBlocks('borer', layer, tierDamage(this.tier) * dt, false);
      if (!r) return;
      const standing = Object.values(r.damaged).reduce((s, v) => s + v, 0);
      if (standing === 0 && !r.incomplete) b.y--;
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
   * While F is held with the vehicle, damages the tunnel ahead one 4 x 4 slice at a time at its tier's rate on every
   * block: the nearest slice (up to vehicleAhead) with a block in it, so it slows in hard rock.
   */
  private stepDrive(dt: number): void {
    const field = this.field, blocks = this.blocks;
    if (this.tool !== 'vehicle' || !this.keys.has('KeyF') || !field || !blocks || !this.active()) {
      this.driveReport = null;
      return;
    }
    const eye = this.camera.position, dir = this.camera.getWorldDirection(this.aim);
    for (let n = 1; n <= T.blockDig.vehicleAhead; n++) {
      const slice = vehicleSlice(eye, dir, n);
      const infos = slice.map((q) => blockInfo(field, blocks, q.x, q.y, q.z));
      if (infos.some((i) => i === null)) return;
      if (!infos.some((i) => i!.exists)) continue;
      const r = this.hitBlocks('vehicle', slice, tierDamage(this.tier) * dt, false);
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

  /** Moves the drops and hands what reaches the camera to the stock. */
  private stepDrops(dt: number): void {
    const d = this.drops, s = this.stock;
    if (!d || !s) return;
    const got = d.step(dt, this.camera.position);
    if (got.length) {
      for (const g of got) s.add(g);
      this.onStock(s);
    }
    this.drawDrops();
  }

  /**
   * One instance per drop: a small cube in its material's colour, or a smaller lump in its commodity's colour. The
   * drops are capped at the instance count (maxDrops), so every live drop draws. Matrices are written every frame while
   * any drop lies (they turn); colours only when drops came or went.
   */
  private drawDrops(): void {
    const d = this.drops, mesh = this.dropMesh, p = this.planet;
    if (!d || !mesh || !p) return;
    const n = Math.min(d.items.length, mesh.instanceMatrix.count);
    if (n === 0 && mesh.count === 0) return;
    const recolour = d.revision !== this.dropRevision;
    this.dropRevision = d.revision;
    const { m, q, at, sc, up } = DROP_SCRATCH;
    for (let i = 0; i < n; i++) {
      const it = d.items[i], s = it.kind === 'ore' ? 0.7 : 1;
      mesh.setMatrixAt(i, m.compose(at.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.spin), sc.set(s, s, s)));
      if (recolour) mesh.setColorAt(i, this.dropColour(it.kind === 'ore' ? -it.slot : it.material));
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (recolour && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** A drop's colour, cached: a material's look for a block (key = material), a commodity's colour for ore (key = −slot). */
  private dropColour(key: number): THREE.Color {
    let c = this.dropColours.get(key);
    if (!c) {
      c = new THREE.Color(key < 0 ? (this.orePalette[-key - 1]?.color ?? 0xffffff) : lookOf(key, this.planet!.meta.typeId).color);
      this.dropColours.set(key, c);
    }
    return c;
  }

  /** The aim outline, the entry-face highlight, the charge marker and the drop instances. */
  private buildBlockMarks(): void {
    const box = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.outline = new THREE.LineSegments(box, this.curved(new THREE.LineBasicMaterial({ color: 0xffffff }), 'aim-outline-curve'));
    this.faceMark = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      this.curved(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }), 'aim-face-curve'),
    );
    this.chargeMark = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), this.curved(new THREE.MeshBasicMaterial({ color: 0xff5533 }), 'charge-curve'));
    this.blastShock = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1, 48),
      this.curved(
        new THREE.MeshBasicMaterial({ color: 0xffd8a8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
        'blast-curve',
      ),
    );
    this.blastShock.visible = false;
    this.blastLight = new THREE.PointLight(0xffc27a, 0, 30, 2);
    const size = T.blockDig.dropSize;
    this.dropMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), this.curved(new THREE.MeshLambertMaterial(), 'drop-curve'), T.blockDig.maxDrops);
    this.dropMesh.count = 0;
    this.dropMesh.frustumCulled = false;
    this.outline.visible = this.faceMark.visible = false;
    this.scene.add(this.outline, this.faceMark, this.dropMesh, this.blastShock, this.blastLight);
  }

  /** For browser checks: puts the camera at a point, looking along yaw and pitch (radians). */
  setCamera(x: number, y: number, z: number, yaw: number, pitch: number): void {
    this.camera.position.set(x, y, z);
    this.yaw = yaw;
    this.pitch = pitch;
    this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  /** For browser checks: holds the tool down (and F for the vehicle) without pointer lock; false lets go. */
  holdTool(on: boolean): void {
    this.held = this.firing = on;
    if (on && this.tool === 'vehicle') this.keys.add('KeyF');
    if (!on) this.keys.delete('KeyF');
  }

  /** For browser checks: the aimed block now, the ground height under the camera, the stock and the drops lying. */
  probe(): { aimed: AimHit | null; ground: number; stock: Record<number, number>; drops: number } {
    const stock: Record<number, number> = {};
    for (const m of this.stock?.materials() ?? []) stock[m] = this.stock!.count(m);
    const c = this.camera.position;
    return { aimed: this.aimNow(this.reach()), ground: this.planet?.heights.height(c.x, c.z) ?? NaN, stock, drops: this.drops?.items.length ?? 0 };
  }

  /** For browser checks: a block's state (0 untouched, 1 broken, 2 + material placed); −1 without digging. */
  blockState(x: number, y: number, z: number): number {
    return this.blocks?.state(x, y, z) ?? -1;
  }

  setQuality(qn: Quality): void {
    saveQuality(qn);
    this.quality = qn;
    if (!this.renderer || !this.rig) return;
    this.rig.setQuality(QUALITY[qn]);
    this.renderer.setPixelRatio(Math.min(QUALITY[qn].pixelRatio, window.devicePixelRatio));
    this.resize();
    for (const c of this.chunks) this.freeRocks(c);
    this.rockBudget = 12;
  }

  private curved<M extends THREE.Material>(mat: M, key: string): M {
    return this.world.uCurve.value > 0 ? this.curve(mat, key) : mat;
  }

  /** Gives a material the horizon drop of the curved world, with its own shader program key. */
  private curve<M extends THREE.Material>(mat: M, key: string): M {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uCurve: this.world.uCurve, uEye: this.world.uEye });
      shader.vertexShader = curveVertex(shader.vertexShader);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }

  private updateLod(budget: number): void {
    const f = this.planet!.heights;
    const cam = this.camera.position;
    const span = CHUNK * f.spacing;
    const wanted = this.chunks.map((c) => {
      const dx = Math.max(0, Math.abs(cam.x - (c.ci + 0.5) * span) - span / 2);
      const dz = Math.max(0, Math.abs(cam.z - (c.ck + 0.5) * span) - span / 2);
      const d = Math.hypot(dx, dz);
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
    this.updateRocks();
  }

  /** One box per ore cell, sized by grade and coloured by resource. */
  private buildOre(ore: OreCell[], palette: OrePalette, cell: number): void {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    let mat: THREE.Material = new THREE.MeshLambertMaterial({ emissive: 0x222222 });
    if (this.world.uCurve.value > 0) mat = this.curve(mat, 'ore-curve');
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
        this.curved(new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide }), 'pad-ring-curve'),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(a.x, a.y + 0.1, a.z);
      this.scene.add(ring);
      // Beacon so pads can be found from the air.
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 120, 6, 1, true),
        this.curved(new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.35, depthWrite: false }), 'pad-beacon-curve'),
      );
      beacon.position.set(a.x, a.y + 60, a.z);
      this.scene.add(beacon);
    }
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
    const field = this.field;
    const solidity = under && !this.ghost && field ? field.solidity(cam.x, cam.y, cam.z) : NaN;
    if (solidity <= 0 && field && (this.roofAge >= T.voxel.roofCheck || this.mode === 'surface' || this.mode === 'xray')) {
      // Rock anywhere above the camera, up to just over the old ground, makes it a cave rather than an open pit.
      this.roofed = raycastSolid(field, cam, UP, Math.max(0, ground - cam.y) + 1, 0.5) !== null;
      this.roofAge = 0;
    }
    const mode = viewMode(under, this.ghost, solidity, this.roofed);
    if (under === this.underground && mode === this.mode && !force) return;
    this.underground = under;
    this.mode = mode;
    const cave = mode === 'cave';
    const lit = under && mode !== 'xray'; // in open space underground: the lamp is on, at the cave strength
    this.cave = mode === 'cave' || mode === 'pit';
    const type = typeOf(p);
    const see = mode === 'xray';
    this.see = see;
    for (const c of this.chunks) if (c.material) this.styleTerrain(c.material);
    this.carvable?.restyle((m) => this.styleTerrain(m));
    this.carvable?.setSeamVisible(!see);
    for (const c of this.chunks) for (const m of c.rocks) m.visible = !see;
    this.skirtMat.visible = !see;
    // Ore boxes are the x-ray view's markers; opaque ground used to hide them, but a dig would now lay them bare.
    if (this.ore) this.ore.visible = see;
    // The plain sits at the lowest ground height, above the deepest ore, so it would hide that ore.
    if (this.plain) this.plain.visible = !see && this.world.uCurve.value <= 0;
    // An open pit keeps the surface sky, fog and light; caves and the x-ray view get the underground ones.
    const darkSky = mode === 'cave' || (under && mode === 'xray');
    if (darkSky) {
      const bg = new THREE.Color(type.rock[1]).multiplyScalar(0.35);
      this.scene.background = bg;
      this.underFog.color.copy(bg);
      this.scene.fog = this.underFog;
    } else {
      this.scene.background = this.rig!.skyColour();
      this.scene.fog = this.rigFog;
    }
    // The x-ray lamp lights a faint, far ceiling; in a cave the walls are opaque and close, so it is much dimmer.
    this.lamp.intensity = !under ? 0 : lit ? T.carvedLook.caveLamp : 40;
    this.lamp.decay = lit ? T.carvedLook.caveLampDecay : 1.2;
    const hemi = this.rig!.hemi;
    hemi.intensity = !darkSky ? this.hemiNormal : cave ? T.carvedLook.caveAmbient : 1.6;
    hemi.color.copy(darkSky ? this.hemiUnderSky : this.hemiSky);
    hemi.groundColor.copy(darkSky ? this.hemiUnderGround : this.hemiGround);
  }

  // ---------- input and movement ----------

  private unbind: (() => void) | null = null;

  private bindInput(el: HTMLCanvasElement): void {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      this.keys.add(e.code);
      // Keys 1 to 9 choose the material to place, from the stock in material order.
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit && this.stock) this.selectMaterial(materialForKey(this.stock, Number(digit[1])));
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => this.keys.delete(e.code);
    const look = (dx: number, dy: number) => {
      this.yaw -= dx * LOOK;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - dy * LOOK));
    };
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement === el || this.dragging) look(e.movementX, e.movementY);
    };
    const press = (e: MouseEvent) => {
      el.focus();
      if (e.button === 2 && document.pointerLockElement === el) {
        this.placeAimed();
        return;
      }
      if (e.button !== 0) return;
      if (document.pointerLockElement === el && this.tool !== 'fly') {
        this.firing = true;
        this.useTool();
        return;
      }
      if (document.pointerLockElement !== el) {
        this.dragging = true;
        Promise.resolve(el.requestPointerLock?.()).catch(() => {});
      }
    };
    const release = (e: MouseEvent) => {
      this.dragging = false;
      if (e.button === 0) this.firing = false;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      this.speedMul = Math.max(0.1, Math.min(10, this.speedMul * Math.exp(-e.deltaY * 0.001)));
    };
    // Freeing the mouse or leaving the window stops the tools; block damage stays (block-digging design, 4).
    const stopTools = () => {
      this.firing = false;
      const p = this.planet;
      if (this.borer && p) {
        this.borer = null;
        this.onDug(this.borerReport ?? newReport('borer', this.tier, p.meta.geology.commodities.length), { text: 'Borer stopped: the view lost focus', warn: true });
      }
      this.borer = null;
    };
    const menu = (e: MouseEvent) => e.preventDefault();
    const blur = () => {
      this.keys.clear();
      stopTools();
    };
    const lockChange = () => {
      if (document.pointerLockElement !== el) stopTools();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('pointerlockchange', lockChange);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', release);
    el.addEventListener('mousedown', press);
    el.addEventListener('contextmenu', menu);
    el.addEventListener('wheel', wheel, { passive: false });
    this.unbind = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('pointerlockchange', lockChange);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', release);
      el.removeEventListener('mousedown', press);
      el.removeEventListener('contextmenu', menu);
      el.removeEventListener('wheel', wheel);
    };
  }

  private tick(dt: number): void {
    this.frame++;
    const p = this.planet!;
    const f = p.heights;
    const k = this.keys;
    const fwd = this.fwd.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = this.rightV.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const v = this.move.set(0, 0, 0);
    if (k.has('KeyW')) v.add(fwd);
    if (k.has('KeyS')) v.sub(fwd);
    if (k.has('KeyD')) v.add(right);
    if (k.has('KeyA')) v.sub(right);
    // Arrow keys look around, for use without the mouse.
    if (k.has('ArrowLeft')) this.yaw += TURN * dt;
    if (k.has('ArrowRight')) this.yaw -= TURN * dt;
    if (k.has('ArrowUp')) this.pitch = Math.min(1.5, this.pitch + TURN * dt);
    if (k.has('ArrowDown')) this.pitch = Math.max(-1.5, this.pitch - TURN * dt);
    if (k.has('Space') || k.has('KeyE')) v.y += 1;
    if (k.has('KeyC') || k.has('KeyQ')) v.y -= 1;
    // Slower underground, where everything is close.
    const speed = BASE_SPEED * this.speedMul * (k.has('ShiftLeft') || k.has('ShiftRight') ? 5 : 1) * (this.underground ? 0.25 : 1);
    if (v.lengthSq() > 0) this.camera.position.addScaledVector(v.normalize(), speed * dt);
    const cam = this.camera.position;
    const { min } = f.minMax();
    const pad = 3000;
    cam.x = Math.max(-pad, Math.min(f.size + pad, cam.x));
    cam.z = Math.max(-pad, Math.min(f.size + pad, cam.z));
    cam.y = Math.max(min - 40, Math.min(3000, cam.y));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.updateAim();
    this.stepHand(dt);
    this.stepCharges(dt);
    this.stepBorer(dt);
    this.stepDrive(dt);
    this.stepBlast(dt);
    this.updateCrack();
    if (this.damage && this.damage.revision !== this.damageRevision) {
      this.damageRevision = this.damage.revision;
      this.onDamage();
    }
    this.stepDrops(dt);
    this.lamp.position.copy(cam);
    this.world.uEye.value.copy(cam);
    const ahead = QUALITY[this.quality].shadowRange * 0.4;
    const gx = cam.x - Math.sin(this.yaw) * ahead, gz = cam.z - Math.cos(this.yaw) * ahead;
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
    this.sinceStatus += dt;
    if (this.sinceStatus > 0.1) {
      this.sinceStatus = 0;
      this.onStatus(this.status(speed));
    }
  }

  private systemOf(i: number): string | null {
    if (!this.describe) return null;
    if (!this.systemCache.has(i)) {
      const o = this.oreCells[i];
      this.systemCache.set(i, this.describe(o.x, o.y, o.z));
    }
    return this.systemCache.get(i)!;
  }

  private status(speed: number): FlyStatus {
    const p = this.planet!;
    const cam = this.camera.position;
    let target: FlyStatus['target'] = null;
    if (this.underground || this.ghost) {
      const dir = this.camera.getWorldDirection(this.aim);
      const i = aimedPoint(this.oreCells, cam, dir, 80, 0.06);
      if (i >= 0) {
        const o = this.oreCells[i];
        target = {
          name: this.orePalette[o.slot - 1].name,
          tier: TIER_NAMES[this.orePalette[o.slot - 1].tier],
          grade: o.grade,
          depth: p.heights.height(o.x, o.z) - o.y,
          dist: Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z),
          system: this.systemOf(i),
        };
      }
    }
    return { x: cam.x, z: cam.z, above: cam.y - p.heights.height(cam.x, cam.z), speed, underground: this.underground, cave: this.cave, target };
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
