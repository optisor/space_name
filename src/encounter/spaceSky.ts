import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { ballTexture } from '../space/ballPaint';
import { bodyOf, MAIN_ID, makeBodies, SUN } from '../space/system';

/** Stars, the sun's light and the giant, for a scene of its own; the scene's measure is the metre. */
export function spaceSky(scene: THREE.Scene, seed: number): void {
  const r = mulberry32(seed), n = 1800, at = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = 2 * r() - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - y * y);
    at.set([Math.cos(a) * q * 9000, y * 9000, Math.sin(a) * q * 9000], i * 3);
  }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)), new THREE.PointsMaterial({ color: 0xdfe6f5, size: 1.6, sizeAttenuation: false, depthWrite: false }));
  stars.frustumCulled = false;
  scene.background = new THREE.Color(0x02030a);
  scene.add(stars, new THREE.AmbientLight(0x53607c, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
  sun.position.set(SUN.x + 0.6, SUN.y + 0.5, -SUN.z);
  scene.add(sun);
  const giant = bodyOf(makeBodies(), MAIN_ID)!, ball = new THREE.Mesh(new THREE.SphereGeometry(1900, 64, 48), new THREE.MeshLambertMaterial({ map: ballTexture(giant) }));
  const a = r() * 0.9 - 0.45;
  ball.position.set(Math.sin(a) * 5200, -1500 + r() * 900, -Math.cos(a) * 5200);
  scene.add(ball);
}

/** Frees all a scene holds. */
export function freeScene(scene: THREE.Scene): void {
  scene.traverse((o) => {
    const m = o as THREE.Mesh<THREE.BufferGeometry, (THREE.Material & { map?: THREE.Texture | null }) | THREE.Material[]>;
    m.geometry?.dispose();
    for (const k of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      (k as { map?: THREE.Texture | null }).map?.dispose();
      k.dispose();
    }
  });
  scene.clear();
}
