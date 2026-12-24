import * as THREE from 'three';

/**
 * A small jet's fade, to be its `map`: black at v = 0, full at v = 1. A cone's point has v = 1, so a jet with its point
 * at the nozzle is bright there and dies away; black adds nothing under additive blending.
 */
export function jetFade(n = 32): THREE.DataTexture {
  const px = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const k = Math.round(255 * (i / (n - 1)) ** 1.6);
    px.set([k, k, k, 255], i * 4);
  }
  const t = new THREE.DataTexture(px, 1, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
