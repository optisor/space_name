/** The suits on the bay's rack: figures that stand as they are built, never posed. */
import type * as THREE from 'three';
import type { ItemId } from '../data/items';
import { buildFigure, disposeFigure, type Figure } from './figure';
import type { ModelMaterials } from './itemModels';

/** Puts a figure where it hangs; returns the object that was added for it. */
type Place = (figure: THREE.Object3D) => THREE.Object3D;

export class RackSuits {
  private readonly hung: { id: ItemId; place: Place; figure: Figure; at: THREE.Object3D }[] = [];

  constructor(private readonly mats: ModelMaterials) {}

  hang(id: ItemId, place: Place): void {
    const figure = buildFigure({ suit: id }, this.mats);
    this.hung.push({ id, place, figure, at: place(figure.root) });
  }

  /** Every suit built and placed again (the real people have come), the old ones freed. */
  redraw(): void {
    for (const h of this.hung) {
      h.at.removeFromParent();
      disposeFigure(h.figure);
      h.figure = buildFigure({ suit: h.id }, this.mats);
      h.at = h.place(h.figure.root);
    }
  }
}
