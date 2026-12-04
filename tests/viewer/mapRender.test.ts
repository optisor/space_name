import { describe, expect, it } from 'vitest';
import { HeightField } from '../../src/planetgen/heightField';
import { shadeHeights, slopeMask } from '../../src/viewer/mapRender';

const colors = [0x000000, 0x555555, 0xaaaaaa, 0xffffff];

function field(fn: (x: number, z: number) => number): HeightField {
  const f = new HeightField(40, 2);
  for (let k = 0; k < f.n; k++) for (let i = 0; i < f.n; i++) f.setHeight(i, k, fn(i * 2, k * 2));
  return f;
}
const px = (r: { width: number; data: Uint8ClampedArray }, x: number, y: number) => {
  const o = (y * r.width + x) * 4;
  return [r.data[o], r.data[o + 1], r.data[o + 2], r.data[o + 3]];
};
const brightness = (p: number[]) => p[0] + p[1] + p[2];

describe('shadeHeights', () => {
  it('makes one opaque pixel per sample, or per step', () => {
    const f = field(() => 0);
    const r = shadeHeights(f, colors);
    expect([r.width, r.height]).toEqual([21, 21]);
    expect(r.data.length).toBe(21 * 21 * 4);
    expect(px(r, 5, 5)[3]).toBe(255);
    expect(shadeHeights(f, colors, 2).width).toBe(11);
  });
  it('colours higher ground with the later palette colours', () => {
    const r = shadeHeights(field((x) => x), colors);
    expect(brightness(px(r, 18, 10))).toBeGreaterThan(brightness(px(r, 2, 10)));
  });
  it('lights slopes facing north-west more than slopes facing south-east', () => {
    // A ridge along z: the west face (x < 20) rises toward +x and faces west.
    const r = shadeHeights(field((x) => 10 - Math.abs(x - 20)), [0x808080, 0x808080, 0x808080, 0x808080]);
    expect(brightness(px(r, 5, 10))).toBeGreaterThan(brightness(px(r, 15, 10)));
  });
});

describe('slopeMask', () => {
  it('marks only ground steeper than the limit', () => {
    const steep = field((x) => (x < 20 ? 0 : (x - 20) * 1.5));
    const r = slopeMask(steep, 22);
    expect(px(r, 3, 10)[3]).toBe(0);
    expect(px(r, 17, 10)[3]).toBeGreaterThan(0);
  });
});
