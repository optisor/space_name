import * as THREE from 'three';
import { PLANET_TYPES } from '../data/planetTypes';
import { ballRows } from './models';
import type { Body } from './system';

const W = 1024, H = 512;
interface Ball { canvas: HTMLCanvasElement; used: Set<THREE.Texture> }
const balls = new Map<string, Ball>(), queue: (() => boolean)[] = [];
let running = false;

/** Paints a little at a time, so that nobody waits for it. */
function run(): void {
  const until = performance.now() + 6;
  while (queue.length && performance.now() < until) if (queue[0]()) queue.shift();
  running = queue.length > 0;
  if (running) setTimeout(run, 4);
}

function ballOf(b: Body): Ball {
  const had = balls.get(b.id);
  if (had) return had;
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d'), ball: Ball = { canvas, used: new Set() };
  canvas.width = W;
  canvas.height = H;
  balls.set(b.id, ball);
  if (!x) return ball;
  x.fillStyle = `#${PLANET_TYPES[b.type!].surface[2].toString(16).padStart(6, '0')}`;
  x.fillRect(0, 0, W, H);
  const px = new Uint8ClampedArray(W * H * 4), seed = Number(b.id.split('-')[1]) || 0;
  let j = 0;
  queue.push(() => {
    ballRows(b.type!, W, H, seed, px, j, j + 2);
    j += 2;
    if (j < H) return false;
    x.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);
    for (const t of ball.used) t.needsUpdate = true;
    return true;
  });
  if (!running) {
    running = true;
    setTimeout(run, 50);
  }
  return ball;
}

/**
 * A world's picture, to wrap round a ball: one colour until its rows are painted. Each world is painted once, for the
 * mothership's window and the skies on the ground alike.
 */
export function ballTexture(b: Body): THREE.CanvasTexture {
  const ball = ballOf(b), t = new THREE.CanvasTexture(ball.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  ball.used.add(t);
  t.addEventListener('dispose', () => ball.used.delete(t));
  return t;
}

/** rad a world's ball has turned at `t` s of the journey's clock. */
export const ballTurn = (b: Body, t: number): number => -t * 0.0012 * (1 + 8 / b.R);
/** Its rings: inner and outer edge in its radii, colour, how thick they look; and how far they lean, rad. */
export const RINGS = [[1.35, 1.75, 0xe0b890, 0.5], [1.82, 2.1, 0xb88f70, 0.33]] as const;
export const RING_LEAN = 0.3;
/** How far out its air is seen, in its radii. */
export const AIR_OUT = 1.045;
