import * as THREE from 'three';

/** Points along a side of the picture of the ground, and how many are looked up at a time. */
const N = 64, AT_ONCE = 512;

/**
 * The ground round the ship as the instruments show it: a square of heights, looked up a little each picture and shown
 * when it is whole. Heights are over `zero`.
 */
export class Relief {
  private front = new Float32Array(N * N);
  private back = new Float32Array(N * N);
  readonly map = new THREE.DataTexture(this.front, N, N, THREE.RedFormat, THREE.FloatType);
  /** The corner of the square, and m between its points. */
  readonly at = new THREE.Vector2();
  cell = 1;
  private readonly next = { x: 0, z: 0, cell: 0, i: N * N };
  private whole = false;

  constructor() {
    this.map.minFilter = this.map.magFilter = THREE.NearestFilter;
    this.map.needsUpdate = true;
  }

  /** m the square is long that covers `span` m round a ship while it moves on. */
  private static cellFor(span: number): number {
    return 2 ** Math.ceil(Math.log2((span * 1.35) / N));
  }

  step(ground: (x: number, z: number) => number, x: number, z: number, span: number): void {
    const q = this.next;
    // Far from where it was looked up, or none yet: all of it now, or an old place would be shown.
    const lost = !this.whole || Math.abs(x - this.at.x - (this.cell * N) / 2) > (this.cell * N) / 2 || Math.abs(z - this.at.y - (this.cell * N) / 2) > (this.cell * N) / 2;
    if (q.i >= N * N || lost) {
      q.cell = Relief.cellFor(span);
      // On whole points, so that the land does not shimmer as she moves.
      q.x = Math.round(x / q.cell - N / 2) * q.cell;
      q.z = Math.round(z / q.cell - N / 2) * q.cell;
      q.i = 0;
    }
    const to = lost ? N * N : Math.min(N * N, q.i + AT_ONCE);
    for (; q.i < to; q.i++) {
      const h = ground(q.x + (q.i % N) * q.cell, q.z + Math.floor(q.i / N) * q.cell);
      this.back[q.i] = Number.isFinite(h) ? h : 0;
    }
    if (q.i < N * N) return;
    [this.front, this.back] = [this.back, this.front];
    this.at.set(q.x, q.z);
    this.cell = q.cell;
    this.whole = true;
    this.map.image.data = this.front as unknown as Uint8Array;
    this.map.needsUpdate = true;
  }

  /** The ground's height there as it is shown. */
  height(x: number, z: number): number {
    const a = Math.max(0, Math.min(N - 1.001, (x - this.at.x) / this.cell)), b = Math.max(0, Math.min(N - 1.001, (z - this.at.y) / this.cell));
    const i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, h = this.front, k = j * N + i;
    return (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) + (h[k + N] * (1 - f) + h[k + N + 1] * f) * g;
  }

  dispose(): void {
    this.map.dispose();
  }
}
/** The same in a shader: `relief(world)`; needs the uniforms rm (the map), ra (its corner) and rc (m between points). */
export const RELIEF = /* glsl */ `
uniform sampler2D rm;uniform vec2 ra;uniform float rc;
float relief(vec2 w){vec2 q=clamp((w-ra)/rc,0.,${(N - 1.001).toFixed(3)});ivec2 i=ivec2(q);vec2 f=q-vec2(i);
return mix(mix(texelFetch(rm,i,0).r,texelFetch(rm,i+ivec2(1,0),0).r,f.x),mix(texelFetch(rm,i+ivec2(0,1),0).r,texelFetch(rm,i+ivec2(1,1),0).r,f.x),f.y);}
`;
