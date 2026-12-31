import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Makes one mesh of all the parts of a thing that wear the same paint: a ship on show is hundreds of parts, and each part
 * drawn costs as much as a whole wall. Only for what stands still; what is hidden, moves on its own or is no plain mesh stays.
 */
export function still(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert(), sorts = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  const walk = (o: THREE.Object3D) => {
    if (!o.visible) return;
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !(o instanceof THREE.SkinnedMesh) && !Array.isArray(o.material) && !(o.material as THREE.Material).transparent && !Object.keys(o.geometry.morphAttributes).length && !o.children.length) {
      const names = Object.entries(o.geometry.attributes as Record<string, THREE.BufferAttribute>).map(([n, a]) => `${n}${a.itemSize}${a.array.constructor.name}${a.normalized}`).sort(), key = `${o.material.uuid} ${o.castShadow} ${o.receiveShadow} ${o.renderOrder} ${names}`;
      sorts.set(key, [...(sorts.get(key) ?? []), o]);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  for (const all of sorts.values()) {
    if (all.length < 2) continue;
    const one = mergeGeometries(all.map((m) => {
      const g = m.geometry.clone(), to = back.clone().multiply(m.matrixWorld), n = g.attributes.position.count;
      g.applyMatrix4(to);
      g.morphAttributes = {};
      const i = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, k) => k), last = i.slice(g.drawRange.start, Number.isFinite(g.drawRange.count) ? g.drawRange.start + g.drawRange.count : undefined);
      // Mirrored parts keep their faces outward.
      if (to.determinant() < 0) for (let k = 0; k + 2 < last.length; k += 3) [last[k + 1], last[k + 2]] = [last[k + 2], last[k + 1]];
      return g.setIndex(last);
    }));
    if (!one) continue;
    const m = new THREE.Mesh(one, all[0].material);
    m.castShadow = all[0].castShadow;
    m.receiveShadow = all[0].receiveShadow;
    m.renderOrder = all[0].renderOrder;
    for (const o of all) o.removeFromParent();
    root.add(m);
  }
}
