import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { textureAverage } from '../../src/people/kit';

afterEach(() => vi.unstubAllGlobals());

/** A 64×64 picture whose left half is black and right half white, sRGB, read through a stand-in canvas. */
function halves(): void {
  const S = 64, data = new Uint8ClampedArray(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) data.fill(x < S / 2 ? 0 : 255, (y * S + x) * 4, (y * S + x) * 4 + 3), (data[(y * S + x) * 4 + 3] = 255);
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() {
      return { drawImage: () => {}, getImageData: () => ({ data }) };
    }
  });
}

describe('a texture\'s average colour', () => {
  it('is averaged in linear light: half black and half white is half the light, not a dark grey', () => {
    halves();
    // One vertex on each half.
    const geo = new THREE.BufferGeometry().setAttribute('uv', new THREE.Float32BufferAttribute([0.25, 0.5, 0.75, 0.5], 2));
    const c = textureAverage(Object.assign(new THREE.Texture(), { image: { width: 64, height: 64 } }), geo, () => true)!;
    expect(c).not.toBeNull();
    // Linear 0.5 (sRGB 0.735); averaging the picture's numbers gives sRGB 0.5, linear 0.214.
    for (const k of ['r', 'g', 'b'] as const) expect(c[k]).toBeCloseTo(0.5, 3);
    expect(c.getHexString(THREE.SRGBColorSpace)).toBe('bcbcbc');
  });

  it('gives a plain colour back as it is', () => {
    halves();
    const geo = new THREE.BufferGeometry().setAttribute('uv', new THREE.Float32BufferAttribute([0.9, 0.1], 2));
    const c = textureAverage(Object.assign(new THREE.Texture(), { image: { width: 64, height: 64 } }), geo, () => true)!;
    expect(c.r).toBeCloseTo(1, 5);
  });
});
