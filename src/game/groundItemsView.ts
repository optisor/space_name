import * as THREE from 'three';
import type { ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { MODULE_KEY } from './baseView';
import type { GroundItem } from './groundItems';
import { buildItem, disposeGeometry, type ModelMaterials } from './itemModels';
import { dropSpin } from '../voxel/drops';

type Add = (o: THREE.Object3D, key: string) => void;
type Detach = (o: THREE.Object3D) => void;

/** What can lie on the ground as an item drop (hold design, 2): the hand items. */
export const GROUND_ITEM_IDS: readonly ItemId[] = ['laser1', 'laser2', 'laser3', 'pack', 'charge', 'fuel'];

interface Shown { obj: THREE.Group; lift: number; high: number; mark: number; dust: THREE.Mesh }

/**
 * Tools, packs and charges lying on the ground (hold design, 2), each drawn with its own item model on the shared
 * materials under the figure key. One of each stands in the scene while the shaders warm, then hides, so nothing here
 * compiles in play. A model is built when an item first lies and freed when it is taken; items lie still, turned by a
 * hash of their place, their lowest point on the ground.
 */
export class GroundItemsView {
  readonly standIns: THREE.Group[] = [];
  private readonly shown = new Map<number, Shown>();
  private readonly box = new THREE.Box3();
  private mark = 0;

  constructor(private readonly add: Add, private readonly detach: Detach, private readonly mats: ModelMaterials) {
    for (const id of GROUND_ITEM_IDS) {
      const g = buildItem(id, mats)!;
      g.add(this.mound());
      this.standIns.push(g);
      add(g, MODULE_KEY);
    }
  }

  /** The dust over a buried item: half a ball, flattened as it is drawn. */
  private mound(): THREE.Mesh {
    return new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.get(T.space.bury.colour, { rough: 1 }));
  }

  /** The shaders are warm: the stand-ins hide. */
  warmed(): void {
    for (const g of this.standIns) g.visible = false;
  }

  /** Draws the items lying now; builds or frees models only when items came or went. */
  sync(items: readonly GroundItem[]): void {
    const m = ++this.mark;
    for (const it of items) {
      let s = this.shown.get(it.id);
      if (!s) {
        const obj = buildItem(it.item.id, this.mats)!;
        this.box.setFromObject(obj, true);
        s = { obj, lift: -this.box.min.y, high: this.box.max.y - this.box.min.y, mark: m, dust: this.mound() };
        // With the item from the start, hidden: the scene patches and warms what an object holds as it is added.
        s.dust.visible = false;
        obj.add(s.dust);
        this.shown.set(it.id, s);
        this.add(obj, MODULE_KEY);
      }
      s.mark = m;
      const sunk = it.buried * T.space.bury.sink * s.high;
      s.obj.position.set(it.x, it.y + s.lift - sunk, it.z);
      s.dust.visible = it.buried > 0.02;
      if (s.dust.visible) {
        // The dust drifted over it: a low mound at ground level, the model sunk into it.
        s.dust.position.y = sunk - s.lift - 0.02;
        s.dust.scale.set(0.4 + it.buried * 0.35, it.buried * s.high * 0.9, 0.4 + it.buried * 0.25);
      }
      s.obj.rotation.y = dropSpin(it.x, it.z);
    }
    // Items are told apart by id: a take and a put between syncs leave a newcomer, so the sizes differ and the taken one is freed.
    if (this.shown.size === items.length) return;
    for (const [id, s] of this.shown) {
      if (s.mark === m) continue;
      this.detach(s.obj);
      disposeGeometry(s.obj);
      this.shown.delete(id);
    }
  }

  /** Item models drawn now (browser checks). */
  count(): number {
    return this.shown.size;
  }

  dispose(): void {
    for (const s of this.shown.values()) {
      this.detach(s.obj);
      disposeGeometry(s.obj);
    }
    this.shown.clear();
    for (const g of this.standIns) {
      this.detach(g);
      disposeGeometry(g);
    }
  }
}
