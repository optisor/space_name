import * as THREE from 'three';
import { COMMODITY_LIST } from '../data/resources';
import { ITEMS, ITEM_IDS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { SLOT_IDS, type Look, type SlotId } from './equipment';
import { HULL_IDS, type HullId, type Parts, type ShipId } from '../data/ships';
import { buildMothership, noseOf } from '../space/models';
import { MULE_KINDS, type MuleKind } from '../data/mules';
import { buildMule } from './muleModel';
import { buildFigure, disposeFigure, type Figure } from './figure';
import { buildLander, buildWreck } from './landerModel';
import { ModelMaterials, buildItem, buildOreLump, disposeGeometry } from './itemModels';
import { BUILD_KINDS, type BuildKind } from '../data/modules';
import { GLASS, MATERIALS } from '../geology/materials';
import { buildBeltMetre, buildFork, buildUpBeltMetre } from './beltView';
import { buildRailBundle, poseSample } from './yardModel';
import { kitNow } from '../people/kitNow';
import { BUILD_VIEW, buildHatch, buildLiftCage, buildLiftRun, buildLiftTower, buildModule, buildPole, buildPoleLamp, buildWallLamp, lampGlass, mountOn, setLegs } from './moduleModels';

/**
 * Item pictures (equipment design, 1 and 9): every item rendered once at start from its own model, on an offscreen
 * stage lit as the approved mockup was. The stage is kept for the equipment screen's figures; it is its own WebGL
 * context, so nothing here touches the planet scene's shaders.
 */
export type IconView = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots' | 'laser' | 'pack' | 'charge' | 'fuel';

/** The direction each kind of item is pictured from (the mockup's ICON_DIR). */
export const ICON_VIEW: Readonly<Record<IconView, readonly [number, number, number]>> = {
  suit: [0.6, 0.25, -1], helmet: [0.7, 0.3, -1], breath: [0.8, 0.5, 1], jet: [0.9, 0.4, 1], backpack: [0.8, 0.5, 1],
  boots: [0.9, 0.6, -0.8], laser: [1, 0.6, 0.2], pack: [0.6, 0.4, -1], charge: [0.6, 0.9, -1], fuel: [0.7, 0.5, -1],
};

export function iconView(id: ItemId): IconView {
  const slot = ITEMS[id].slot;
  if (slot !== 'hand') return slot;
  return id === 'pack' || id === 'charge' || id === 'fuel' ? id : 'laser';
}

/** How far a camera of vertical fov (degrees) and aspect sits from a box's centre to fit it, with `pad` to spare. */
export function fitDistance(size: { x: number; y: number; z: number }, fov: number, aspect: number, pad: number): number {
  const r = Math.max(size.x, size.y, size.z) * 0.5 * pad;
  return r / Math.sin((fov * Math.PI) / 360) / Math.min(1, aspect);
}

export type Icons = Readonly<Record<ItemId, string>>;
/** With no WebGL the slots show blank pictures; the tooltips still name every item. */
export const NO_ICONS: Icons = Object.fromEntries(ITEM_IDS.map((id) => [id, ''])) as Record<ItemId, string>;

/** The lamps every picture is taken under: sky and ground, a key from in front and a rim from behind. */
export function stageLights(): THREE.Light[] {
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(2, 4, -4);
  const rim = new THREE.DirectionalLight(0xbfd0ff, 1.2);
  rim.position.set(-2, 3, 4);
  return [new THREE.HemisphereLight(0xdfe6f0, 0x2a2622, 1.0), key, rim];
}

export class Stage {
  readonly mats = new ModelMaterials();
  readonly camera = new THREE.PerspectiveCamera(28, 1, 0.01, 50);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly box = new THREE.Box3();
  private readonly centre = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private fig: { key: string; f: Figure } | null = null;
  private readonly at = new THREE.Vector3();

  constructor() {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
    r.setClearColor(0x000000, 0);
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene.add(...stageLights());
  }

  /** Renders an object w x h CSS pixels from a direction, framed to fit with `pad` to spare. */
  shoot(obj: THREE.Object3D, dir: readonly [number, number, number], w: number, h: number, fov: number, pad: number): void {
    const cam = this.camera;
    cam.fov = fov;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    obj.updateMatrixWorld(true);
    this.box.setFromObject(obj).getCenter(this.centre);
    this.box.getSize(this.size);
    const d = fitDistance(this.size, fov, w / h, pad);
    cam.position.set(dir[0], dir[1], dir[2]).normalize().multiplyScalar(d).add(this.centre);
    cam.lookAt(this.centre);
    this.render(obj, w, h);
  }

  /** Renders an object w x h CSS pixels with the camera as it is. */
  render(obj: THREE.Object3D, w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.scene.add(obj);
    this.renderer.render(this.scene, this.camera);
    this.scene.remove(obj);
  }

  /**
   * Draws a figure as the equipment screen shows it, w × h CSS pixels: built once per look, turned by yaw (half a
   * turn more for the back view), the camera in front as in the mockup. Returns every slot anchor's pixel.
   */
  figure(look: Look, yaw: number, back: boolean, w: number, h: number): Record<SlotId, [number, number]> {
    const key = JSON.stringify(look);
    // Drawn before the real people came, it is built again.
    if (this.fig?.key !== key || (!this.fig.f.rig && kitNow())) {
      if (this.fig) disposeFigure(this.fig.f);
      this.fig = { key, f: buildFigure(look, this.mats) };
    }
    const f = this.fig.f, cam = this.camera;
    f.root.rotation.y = yaw + (back ? Math.PI : 0);
    f.root.updateMatrixWorld(true);
    cam.fov = 30;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cam.position.set(-0.6, 1.2, -4.7);
    cam.lookAt(0, 0.93, 0);
    cam.updateMatrixWorld(true);
    this.render(f.root, w, h);
    const out = {} as Record<SlotId, [number, number]>;
    for (const s of SLOT_IDS) {
      const a = f.anchors[s];
      this.at.copy(a.at);
      a.obj.localToWorld(this.at).project(cam);
      out[s] = [((this.at.x + 1) / 2) * w, ((1 - this.at.y) / 2) * h];
    }
    return out;
  }

  canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  dispose(): void {
    if (this.fig) disposeFigure(this.fig.f);
    this.fig = null;
    this.mats.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** An item's picture (a suit as a figure wearing only it), as a data URL. */
function itemPicture(stage: Stage, id: ItemId): string {
  const px = T.equip.iconPx, suit = ITEMS[id].slot === 'suit';
  const fig = suit ? buildFigure({ suit: id }, stage.mats) : null, obj = fig ? fig.root : buildItem(id, stage.mats)!;
  stage.shoot(obj, ICON_VIEW[iconView(id)], px, px, 28, suit ? 1.05 : 1.3);
  const src = stage.canvas().toDataURL();
  if (fig) disposeFigure(fig);
  else disposeGeometry(obj);
  return src;
}

/** Every item's picture. */
export function makeIcons(stage: Stage): Icons {
  const out = {} as Record<ItemId, string>;
  for (const id of ITEM_IDS) out[id] = itemPicture(stage, id);
  return out;
}

/** The suits' pictures drawn again (the real people have come), into the same object, which the screens hold. */
export function redrawSuitIcons(stage: Stage, icons: Icons): void {
  for (const id of ITEM_IDS) if (ITEMS[id].slot === 'suit') (icons as Record<ItemId, string>)[id] = itemPicture(stage, id);
}

/** Every block's picture (base part 1b: the builder's cards, the HUD's chosen block), by material; none without WebGL. */
export type BlockIcons = Readonly<Record<number, string>>;
export const NO_BLOCK_ICONS: BlockIcons = {};
/** The direction a block is pictured from. */
export const BLOCK_VIEW = [1, 0.9, 1.25] as const;

/** Every solid material: what can be a block. */
export function blockMaterials(): number[] {
  return Object.values(MATERIALS).filter((m) => m.solid).map((m) => m.id);
}

/** Renders a 1 m cube of each solid material in its colour; glass a little glossy. */
export function makeBlockIcons(stage: Stage): BlockIcons {
  const px = T.equip.iconPx, out: Record<number, string> = {}, geo = new THREE.BoxGeometry(1, 1, 1);
  for (const id of blockMaterials()) {
    const mesh = new THREE.Mesh(geo, stage.mats.get(MATERIALS[id].color, { rough: id === GLASS ? 0.25 : 0.85 }));
    stage.shoot(mesh, BLOCK_VIEW, px, px, 28, 1.25);
    out[id] = stage.canvas().toDataURL();
  }
  geo.dispose();
  return out;
}

/** The build bar's pictures (groups row, pieces row and placing cell): the machines, the hatch, the storage unit and a belt metre (base part 1b, 5); '' without WebGL. */
export type BuildIcons = Readonly<Record<BuildKind, string>>;
export const NO_BUILD_ICONS: BuildIcons = Object.fromEntries(BUILD_KINDS.map((k) => [k, ''])) as Record<BuildKind, string>;

/** A piece as its picture shows it: a hatch, a metre of belt, a machine on short legs. */
export function buildMachine(k: BuildKind, mats: ModelMaterials): THREE.Object3D {
  let root: THREE.Object3D;
  if (k === 'hatch') root = buildHatch(mats).root;
  else if (k === 'belt') root = buildBeltMetre(mats);
  else if (k === 'fork') root = buildFork(mats);
  else if (k === 'upbelt') root = buildUpBeltMetre(mats);
  // The lift (mines stage 4): its cage at the top stop, a metre of rails below it and its power tower over it (lift
  // power tower); the big lift (edit and big lift, 4) its 2 × 2 one.
  else if (k === 'lift' || k === 'biglift') {
    const n = k === 'biglift' ? 2 : 1, run = buildLiftRun(mats, 1 + Math.ceil(T.lift.cageHeight), n);
    run.position.y = -1;
    root = new THREE.Group();
    root.add(run, buildLiftCage(mats, n), buildLiftTower(mats, n));
  }
  else if (k === 'pole') root = buildPole(mats, false).root;
  else if (k === 'lamp' || k === 'polelamp') {
    // Pictured lit; a wall lamp fixed to a wall behind it (−z), its glass facing the view.
    const m = k === 'lamp' ? buildWallLamp(mats) : buildPoleLamp(mats);
    if (k === 'lamp') mountOn(m.root, 4);
    if (m.glass) m.glass.material = lampGlass(mats).lit;
    root = m.root;
  } else if (k === 'rail') root = buildRailBundle(mats);
  else {
    const m = buildModule(k, mats);
    setLegs(m, [0.4, 0.4, 0.4, 0.4]);
    if (m.yard) poseSample(m.yard, mats, 0x9a9186);
    root = m.root;
  }
  return root;
}

export function makeBuildIcons(stage: Stage): BuildIcons {
  const px = T.equip.iconPx, out = {} as Record<BuildKind, string>;
  for (const k of BUILD_KINDS) {
    const root = buildMachine(k, stage.mats);
    stage.shoot(root, BUILD_VIEW[k], px, px, 28, 1.15);
    out[k] = stage.canvas().toDataURL();
    disposeGeometry(root);
  }
  return out;
}

/** A shuttle as it is now, or broken. */
export function shipPicture(stage: Stage, id: ShipId, parts: Readonly<Parts>, wrecked: boolean, px: number): string {
  const root = wrecked ? buildWreck(id, parts) : buildLander(id, parts);
  root.getObjectByName('loadingPortRig')?.removeFromParent();
  stage.shoot(root, [0.55, 0.28, 1], px, px, 28, 1.1);
  const src = stage.canvas().toDataURL();
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
  });
  disposeGeometry(root);
  return src;
}

/** The mules, each from its front corner. */
export function mulePictures(stage: Stage): Record<MuleKind, string> {
  return Object.fromEntries(MULE_KINDS.map((kind) => {
    const { root } = buildMule(kind);
    root.traverse((o) => {
      if (o.name === 'jet') o.visible = false;
    });
    stage.shoot(root, [1, 0.5, -0.8], 192, 128, 28, 0.95);
    const src = stage.canvas().toDataURL();
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
    });
    disposeGeometry(root);
    return [kind, src];
  })) as Record<MuleKind, string>;
}

/**
 * A mothership for the office's cards: framed so that the carrier fills the picture and the smaller ones stand smaller
 * in it, so they read as bigger and smaller.
 */
/** `alone`: she fills the picture; else she is as big beside the others as she is. */
export function herPicture(stage: Stage, hull: HullId, px: number, alone = false): string {
  const m = buildMothership(hull), most = Math.min(...HULL_IDS.map(noseOf)), cam = stage.camera, { near, far } = cam;
  // Her flame is taken off, not hidden: the framing would count it.
  m.flame.removeFromParent();
  // She is over a hundred metres long: the stage's camera sees only as far as an item needs.
  cam.near = 1;
  cam.far = 2000;
  stage.shoot(m.root, [0.8, 0.35, 0.6], Math.round(px * 1.6), px, 28, alone ? 1.05 : 0.7 * (most / noseOf(hull)));
  cam.near = near;
  cam.far = far;
  const src = stage.canvas().toDataURL();
  for (const o of [m.root, m.jetRoot, m.flame]) {
    o.traverse((c) => {
      if (c instanceof THREE.Mesh) (c.material as THREE.Material).dispose();
    });
    disposeGeometry(o);
  }
  return src;
}

/** A level square with a lamp at each corner, for the cards of work. */
export function padPicture(stage: Stage, px: number): string {
  const root = new THREE.Group(), slab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 4.4), stage.mats.get(0xb8b2a2, { rough: 0.95 }));
  slab.position.y = -0.15;
  root.add(slab);
  for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const l = buildMachine('polelamp', stage.mats);
    l.position.set(x * 1.8, 0, z * 1.8);
    root.add(l);
  }
  stage.shoot(root, [0.6, 0.55, 1], px, px, 28, 1.05);
  const src = stage.canvas().toDataURL();
  disposeGeometry(root);
  return src;
}

/** Somebody in a suit, whole, for the cards of work (contracts design). */
export function minerPicture(stage: Stage, px: number): string {
  const fig = buildFigure({ suit: 'suit2', helmet: 'helmet2', boots: 'boots1', breath: 'breath1' }, stage.mats);
  stage.shoot(fig.root, [0.5, 0.15, -1], px, px, 28, 1.05);
  const src = stage.canvas().toDataURL();
  disposeFigure(fig);
  return src;
}

/** Every commodity's ore lump picture (hold design, 1), by commodity id; none without WebGL. */
export type OreIcons = Readonly<Record<string, string>>;
export const NO_ORE_ICONS: OreIcons = {};

export function makeOreIcons(stage: Stage): OreIcons {
  const px = T.equip.iconPx, out: Record<string, string> = {};
  for (const r of COMMODITY_LIST) {
    const lump = buildOreLump(r.color, stage.mats);
    stage.shoot(lump, BLOCK_VIEW, px, px, 28, 1.3);
    out[r.id] = stage.canvas().toDataURL();
    disposeGeometry(lump);
  }
  return out;
}
