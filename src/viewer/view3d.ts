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
import { voxelWorld, type BuiltMesh } from '../voxel/builder';
import { ChunkStreamer } from '../voxel/chunks';
import { VoxelClient } from '../voxel/client';
import { columnKey, type BlockGrids as DigGrids } from '../voxel/blocks';
import type { ToolId } from '../voxel/tools';
import { CHUNK as VOXEL_CHUNK, SolidityField, raycastSolid } from '../voxel/solidity';
import { applyCut, borerCut, chargeCut, laserCut, mergeReports, shapeBounds, vehicleCut, type Cut, type DigReport } from '../voxel/tools';
import { borerStep } from './borer';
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

/** What carvable digging needs from the viewer: the planet blob (for the worker) and the planet's dig grids. */
export interface VoxelOptions {
  bytes: Uint8Array;
  digs: DigGrids;
  log?: (message: string) => void;
}

/** Numbers for checking the digging budgets from the browser console. */
export interface DigStats {
  chunks: number;
  meshMsMedian: number;
  lastCarveFrames: number;
  usingWorker: boolean;
}

/** The 3D bar's tool choice: flying only, or one of the four dig tools. */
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
  /** A cut's report, or the running total of a borer shaft or a vehicle drive; `note` says why the borer stopped. */
  onDug: (r: DigReport, note?: ReportLine) => void = () => {};
  private hole: HoleUniforms | null = null;
  private holeDepth: THREE.MeshDepthMaterial | null = null;
  private field: SolidityField | null = null;
  private client: VoxelClient | null = null;
  private carvable: CarvableLayer | null = null;
  private seamMat: THREE.MeshStandardMaterial | null = null;
  private digs: DigGrids | null = null;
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
  private chargeSize = (T.tools.charge.minSize + T.tools.charge.maxSize) / 2;
  /** The mouse button is held with a tool selected (the laser keeps cutting). */
  private firing = false;
  private laserTimer = 0;
  /**
   * The shaft being bored: its axis, top, cut bottom, the depth it is heading for, its deepest point, the running report
   * and the incomplete steps in a row.
   */
  private borer: { x: number; z: number; top: number; bottom: number; target: number; floor: number; report: DigReport | null; retries: number } | null = null;
  /** Where the vehicle last cut while F is held, and the drive's running report. */
  private drive: THREE.Vector3 | null = null;
  private driveReport: DigReport | null = null;
  private readonly ahead = new THREE.Vector3();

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
      this.digs = voxel.digs;
      this.dugColumns = voxel.digs.columns();
      this.dugChunks = voxel.digs.meshKeys();
      this.field = new SolidityField(p.heights, p.volume, p.meta.seed, voxel.digs);
      this.client = new VoxelClient({ bytes: voxel.bytes, world: voxelWorld(p), digs: voxel.digs, log: voxel.log });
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
    this.digs = null;
    this.dugColumns = new Set();
    this.dugChunks = new Set();
    this.pendingCarve.clear();
    this.carves.clear();
    this.carveFrame = this.lastCarveFrames = -1;
    this.firing = false;
    this.borer = null;
    this.drive = null;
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
        rocks = keepRocks(rocks, (x, y, z) => field.solidity(x, y, z), (x, z) => p.heights.height(x, z), (x, z) => this.isDug(x, z));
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

  /** Rebuilds the rocks of height chunks a cut reached, without the rocks whose ground is gone. */
  private cutRocks(cut: Cut): void {
    const kit = this.rockKit, field = this.field, p = this.planet;
    if (!kit || !field || !p) return;
    const { min, max } = shapeBounds(cut.shape);
    const span = CHUNK * p.heights.spacing;
    const inside = (x: number, z: number) => x >= min.x - 1 && x <= max.x + 1 && z >= min.z - 1 && z <= max.z + 1;
    for (const c of this.chunks) {
      if (!c.rockData || !c.rocks.length) continue;
      if (max.x < c.ci * span || min.x > (c.ci + 1) * span || max.z < c.ck * span || min.z > (c.ck + 1) * span) continue;
      const kept = keepRocks(c.rockData, (x, y, z) => field.solidity(x, y, z), (x, z) => p.heights.height(x, z), inside);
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

  /**
   * Cuts the ground: applies the cut to the dig grids, sends the changed grids to the worker, asks for urgent
   * re-meshes, removes rocks over cut ground and reports what was removed. Null when digging is not available.
   */
  carve(cut: Cut, emit = true): DigReport | null {
    const p = this.planet;
    if (!p || !this.field || !this.digs || !this.client || !this.carvable) return null;
    const r = applyCut(cut, this.field, this.digs, p.meta.geology.commodities.length);
    if (r.changed.length) {
      // The frame count starts at the first cut of a batch.
      if (this.carves.add(r.changed, r.remesh)) this.carveFrame = this.frame;
      this.cutRocks(cut);
    }
    if (emit) this.onDug(r);
    return r;
  }

  /** The re-meshes of one batch of carves, after its grids went to the worker. */
  private remeshCarved(keys: string[]): void {
    if (!this.carvable || !this.digs) return;
    this.dugColumns = this.digs.columns();
    this.dugChunks = this.digs.meshKeys();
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
    };
  }

  setTool(t: DigTool): void {
    this.tool = t;
    this.firing = false;
    this.borer = null;
    this.drive = null;
    this.driveReport = null;
  }

  setTier(n: number): void {
    this.tier = Math.max(1, Math.min(T.tools.tiers, Math.round(n)));
  }

  /** Charge diameter in metres, kept within the charge's size range. */
  setChargeSize(m: number): void {
    this.chargeSize = Math.max(T.tools.charge.minSize, Math.min(T.tools.charge.maxSize, m));
  }

  /** Where the crosshair meets solid ground within reach, as the collision query sees it; leaves the view direction in `aim`. */
  private aimHit(reach: number) {
    if (!this.field) return null;
    return raycastSolid(this.field, this.camera.position, this.camera.getWorldDirection(this.aim), reach);
  }

  /** Fires the selected tool once at the crosshair (the borer starts, or stops when it is already boring). */
  useTool(): void {
    switch (this.tool) {
      case 'laser': {
        const hit = this.aimHit(T.dig.reach);
        if (hit) this.carve(laserCut(hit, this.tier));
        break;
      }
      case 'charge': {
        const hit = this.aimHit(T.tools.charge.reach);
        if (!hit) break;
        // The charge sits part of its radius into the rock, along the line of sight.
        const d = this.aim, push = (this.chargeSize / 2) * T.tools.charge.depth;
        this.carve(chargeCut({ x: hit.x + d.x * push, y: hit.y + d.y * push, z: hit.z + d.z * push }, this.chargeSize, this.tier));
        break;
      }
      case 'borer': {
        if (this.borer) {
          this.borer = null;
          break;
        }
        const hit = this.aimHit(T.tools.borer.reach);
        if (!hit || !this.planet) break;
        const top = hit.y + T.tools.borer.startAbove;
        const floor = Math.max(this.planet.volume.grid.yBottom, top - T.tools.borer.maxDepth);
        this.borer = { x: hit.x, z: hit.z, top, bottom: top, target: top, floor, report: null, retries: 0 };
        break;
      }
      default:
        break;
    }
  }

  /**
   * Bores the shaft down; each step re-cuts a little above its new bottom so the walls stay smooth. A step that waited
   * for the underground to load keeps the bottom where it was, so the next step cuts that slice again.
   */
  private stepBorer(dt: number): void {
    const b = this.borer;
    if (!b) return;
    b.target = Math.max(b.floor, b.target - T.tools.borer.rate * dt);
    if (b.bottom - b.target < T.tools.borer.step && b.target > b.floor) return;
    const r = this.carve(borerCut(b.x, b.z, Math.min(b.top, b.bottom + T.tools.borer.recut), b.target, this.tier), false);
    if (!r) {
      this.borer = null;
      return;
    }
    b.report = b.report ? mergeReports(b.report, r) : r;
    // The running total is incomplete only while the latest step is: a retried slice that went through is whole.
    b.report.incomplete = r.incomplete;
    const next = borerStep(r, b.target, b.floor, b.retries);
    if (next === 'retry') {
      b.retries++;
      b.target = b.bottom;
    } else {
      b.retries = 0;
      b.bottom = b.target;
    }
    let note: ReportLine | undefined;
    if (next === 'floor') note = { text: "Reached the bottom of the shaft's range" };
    else if (next === 'loading') note = { text: 'Borer stopped: the underground below is still loading', warn: true };
    if (next !== 'retry' && next !== 'advance') this.borer = null;
    this.onDug(b.report, note);
  }

  /** The mouse is captured by the 3D view, as the laser and the vehicle need. */
  private locked(): boolean {
    return !!this.renderer && document.pointerLockElement === this.renderer.domElement;
  }

  /** While F is held with the vehicle, sweeps a 4 m tunnel along the camera's path, a little ahead of it. */
  private stepDrive(): void {
    if (this.tool !== 'vehicle' || !this.keys.has('KeyF') || !this.field || !this.locked()) {
      this.drive = null;
      this.driveReport = null;
      return;
    }
    const at = this.ahead.copy(this.camera.position).addScaledVector(this.camera.getWorldDirection(this.aim), T.tools.vehicle.ahead);
    if (this.drive && this.drive.distanceTo(at) < T.tools.vehicle.step) return;
    const from = this.drive ?? at;
    const r = this.carve(vehicleCut(from, at, this.tier), false);
    this.drive = (this.drive ?? new THREE.Vector3()).copy(at);
    if (!r) return;
    this.driveReport = this.driveReport ? mergeReports(this.driveReport, r) : r;
    this.onDug(this.driveReport);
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
      if (e.button !== 0) return;
      if (document.pointerLockElement === el && this.tool !== 'fly') {
        this.firing = true;
        this.laserTimer = 0;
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
    // Freeing the mouse or leaving the window stops the tools: the laser, and a borer that would bore on unseen.
    const stopTools = () => {
      this.firing = false;
      this.borer = null;
    };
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
    el.addEventListener('wheel', wheel, { passive: false });
    this.unbind = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('pointerlockchange', lockChange);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', release);
      el.removeEventListener('mousedown', press);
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
    if (this.firing && this.tool === 'laser' && this.locked()) {
      this.laserTimer += dt;
      while (this.laserTimer >= T.dig.interval) {
        this.laserTimer -= T.dig.interval;
        this.useTool();
      }
    }
    this.stepBorer(dt);
    this.stepDrive();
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
