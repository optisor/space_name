### Task 3: The cabin (Three.js)

**Files:** create `src/game/cockpit.ts`, test `tests/game/cockpit.test.ts` (pure parts: screen layout, picking a
screen from a ray against screen rectangles, look clamping).

```ts
export type ScreenId = 'hold' | 'life' | 'power' | 'equip' | 'planet';
export class Cockpit {
  constructor(add: (o: THREE.Object3D, key: string) => void, remove: (o: THREE.Object3D) => void); // scene.addObject/removeObject
  place(at: Vec3, yaw: number): void;      // seat eye position and facing (the lander's)
  seatEye(): Vec3;                         // camera position when seated
  show(on: boolean): void;
  draw(id: ScreenId, lines: ScreenLine[]): void;  // redraws that screen's canvas texture
  pick(origin: Vec3, dir: Vec3): ScreenId | null;
  focusPose(id: ScreenId): { eye: Vec3; yaw: number; pitch: number };
  dispose(): void;
}
export function clampLook(yaw: number, pitch: number): { yaw: number; pitch: number }; // relative to straight ahead, tuning limits
```
The cabin per spec 2; screens per spec 3 as planes with CanvasTextures (MeshBasicMaterial, not lit), Pixelify Sans
green on dark with bars. Created once, hidden when not aboard. Commit: `feat(game): the lander's cockpit`.

