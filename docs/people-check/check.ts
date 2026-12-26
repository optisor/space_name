import * as THREE from 'three';
import { loadKit } from '/src/people/kit';
import type { Person3D } from '/src/people/person3d';

const q = new URLSearchParams(location.search), view = q.get('view') ?? 'row';
const W = 1800, H = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8f8a82);
scene.add(new THREE.HemisphereLight(0xdfe8f5, 0x8a8278, 1.7));
const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
key.position.set(3, 6, -5);
scene.add(key);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x6e6e6c, roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const kit = await loadKit('/people/');
const S = { pale: 0xe2bf9a, tan: 0xa87a52, dark: 0x5e3e2a };
const man = { body: 'man' as const, cloth: 0x3f6f9a, trim: 0x2d333c, skin: S.tan, hair: 0x1c1a19, style: 'short' as const, tall: 1 };
const woman = { body: 'woman' as const, cloth: 0x8a4b32, trim: 0x474e5a, skin: S.pale, hair: 0x8a3a1c, style: 'long' as const, tall: 1 };
const out: Record<string, unknown> = {};
const place = (p: Person3D, x: number, move: string, t: number, sitAt?: number) => {
  p.hold(move as never, t);
  // They face −z: turn them to the camera (+z).
  p.root.rotation.y = Math.PI + (x < 0 ? -0.35 : 0.35) * (view === 'row' ? 1 : 0);
  p.root.position.x = x;
  if (sitAt !== undefined) {
    p.root.position.y = sitAt - p.seat;
    const back = new THREE.Vector3(0, 0, -p.back).applyQuaternion(p.root.quaternion);
    p.root.position.add(back);
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, sitAt, 16), new THREE.MeshStandardMaterial({ color: 0x3b4048 }));
    stool.position.set(x, sitAt / 2, 0);
    scene.add(stool);
  }
  scene.add(p.root);
};
const people: [Person3D, string][] = [];
if (view === 'row' || view === 'faces') {
  const row: [Person3D, string, number, boolean][] = [
    [kit.person(man, 1), 'man', -3.2, false], [kit.person(woman, 2), 'woman', -2, false], [kit.astronaut(1), 'astro', -0.8, false],
    [kit.person(man, 1), 'man sit', 0.6, true], [kit.person(woman, 2), 'woman sit', 1.8, true], [kit.astronaut(1), 'astro sit', 3.0, true],
  ];
  for (const [p, n, x, sit] of row) {
    place(p, x, sit ? 'Sitting_Idle_Loop' : 'Idle', 0.5, sit ? 0.47 : undefined);
    people.push([p, n]);
  }
} else {
  const row: [Person3D, string, number, boolean][] = [
    [kit.person({ ...man, apron: 0x7a2a2a, glasses: true }, 5), 'apron', -2.4, false], [kit.person({ ...woman, coat: true, glasses: true }, 6), 'coat', -1.2, false],
    [kit.person({ ...man, skin: S.dark, style: 'cap', beard: 1 }, 7), 'cap', 0, false], [kit.person({ ...woman, skin: S.tan, style: 'bun' }, 8), 'bun', 1.2, false],
    [kit.person({ ...man, apron: 0x7a2a2a }, 9), 'apron sit', 2.4, true],
  ];
  for (const [p, n, x, sit] of row) {
    place(p, x, sit ? 'Sitting_Idle_Loop' : 'Walk', 0.3, sit ? 0.47 : undefined);
    people.push([p, n]);
  }
}
const cam = new THREE.PerspectiveCamera(view === 'faces' ? 12 : 30, W / H, 0.05, 100);
if (view === 'faces') {
  cam.position.set(-2, 1.55, 6.5);
  cam.lookAt(-2, 1.45, 0);
} else {
  cam.position.set(0, 1.3, 7.5);
  cam.lookAt(0, 0.9, 0);
}
renderer.render(scene, cam);
out.seat = people.map(([p, n]) => `${n}:${p.seat.toFixed(3)}/${p.back.toFixed(3)}`);
out.walk = kit.walkSpeeds;
(window as unknown as { done: unknown }).done = out;
