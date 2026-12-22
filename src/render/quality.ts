export type Quality = 'high' | 'low';

export interface QualitySettings {
  /** Rocks are drawn within this many metres of the camera. */
  rockRange: number;
  /** Smallest rock drawn as a mesh, metres; smaller ones are left to the shader. */
  rockMin: number;
  /** Width of the sun's shadow box, metres. */
  shadowRange: number;
  shadowMap: number;
  /** How many suns cast shadows (the choice counts from the next visit). */
  shadowSuns: number;
  pixelRatio: number;
}

export const QUALITY: Record<Quality, QualitySettings> = {
  high: { rockRange: 300, rockMin: 0.5, shadowRange: 600, shadowMap: 4096, shadowSuns: 2, pixelRatio: 2 },
  low: { rockRange: 150, rockMin: 0.8, shadowRange: 300, shadowMap: 2048, shadowSuns: 1, pixelRatio: 1 },
};

const KEY = 'look.quality';

export function loadQuality(store?: Pick<Storage, 'getItem'>): Quality {
  try {
    // Reading localStorage itself can throw (blocked cookies, sandboxed frames), so it stays inside the try.
    const v = (store ?? globalThis.localStorage)?.getItem(KEY);
    return v === 'low' || v === 'high' ? v : 'high';
  } catch {
    return 'high';
  }
}

export function saveQuality(q: Quality, store?: Pick<Storage, 'setItem'>): void {
  try {
    (store ?? globalThis.localStorage)?.setItem(KEY, q);
  } catch {
    // Private mode or storage disabled: the choice lasts for this visit only.
  }
}
