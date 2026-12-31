import type { SpecialKind } from '../data/special';

type G = CanvasRenderingContext2D;
type XY = readonly [number, number];
/** Every picture is drawn on this many units. */
export const ART = { w: 640, h: 360 } as const;
const TAU = Math.PI * 2;
const rnd = (n: number): number => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const poly = (g: G, p: readonly XY[], c: string) => {
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = c;
  g.fill();
};
const line = (g: G, p: readonly XY[], c: string, w: number) => {
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = c;
  g.lineWidth = w;
  g.stroke();
};
const box = (g: G, x: number, y: number, w: number, h: number, c: string) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
const disc = (g: G, x: number, y: number, r: number, c: string) => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = c;
  g.fill();
};
const ringed = (g: G, x: number, y: number, r: number, c: string, w: number) => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.strokeStyle = c;
  g.lineWidth = w;
  g.stroke();
};
const glow = (g: G, x: number, y: number, r: number, c: string) => {
  const k = g.createRadialGradient(x, y, 0, x, y, r);
  k.addColorStop(0, c);
  k.addColorStop(1, 'transparent');
  g.fillStyle = k;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};
const at = (g: G, x: number, y: number, s: number, a: number, draw: () => void) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(s, s);
  draw();
  g.restore();
};

function space(g: G): void {
  box(g, 0, 0, ART.w, ART.h, '#070a12');
  for (let i = 0; i < 110; i++) {
    g.globalAlpha = 0.3 + 0.7 * rnd(i + 300);
    box(g, rnd(i) * ART.w, rnd(i + 99) * ART.h, 1.8, 1.8, '#dfe9ff');
  }
  g.globalAlpha = 1;
}
function ground(g: G, y: number, a: string, b: string, seed: number): void {
  const p: XY[] = [[0, ART.h]];
  for (let i = 0; i <= 16; i++) p.push([i * 40, y + (rnd(i + seed) - 0.5) * 26]);
  poly(g, [...p, [ART.w, ART.h]], a);
  for (let i = 0; i < 16; i++) {
    const x = rnd(i + seed + 40) * 620, h = 5 + rnd(i + 7) * 9, yy = y + 30 + rnd(i + seed + 70) * 90;
    poly(g, [[x, yy], [x + h, yy - h], [x + h * 2.2, yy]], b);
  }
}
const person = (g: G, x: number, y: number, s: number, c = '#e8eef5') => at(g, x, y, s, 0, () => {
  box(g, -9, -20, 7, 20, '#8894a3');
  box(g, 2, -20, 7, 20, '#aab5c2');
  box(g, -13, -47, 26, 29, c);
  box(g, -19, -45, 6, 22, '#aab5c2');
  box(g, 13, -45, 6, 22, c);
  box(g, -8, -40, 12, 7, '#d3563d');
  disc(g, 0, -56, 11, c);
  disc(g, 3, -56, 6.5, '#ffb347');
});
const ship = (g: G, x: number, y: number, s: number, a: number) => at(g, x, y, s, a, () => {
  box(g, -90, -6, 180, 12, '#5a6675');
  poly(g, [[88, -18], [122, -9], [122, 9], [88, 18]], '#cfd8e3');
  poly(g, [[108, -8], [121, -5], [121, 3], [108, 3]], '#14202b');
  for (let i = 0; i < 4; i++) {
    const q = i * 36;
    poly(g, [[-60 + q, -20], [-32 + q, -20], [-28 + q, 0], [-32 + q, 20], [-60 + q, 20], [-64 + q, 0]], i % 2 ? '#98a4b3' : '#cfd8e3');
    box(g, -64 + q, 0, 36, 20, '#00000033');
  }
  poly(g, [[-90, -14], [-112, -22], [-112, 22], [-90, 14]], '#465261');
});
const lander = (g: G, x: number, y: number, s: number, a = 0, fire = 0) => at(g, x, y, s, a, () => {
  if (fire) {
    glow(g, 0, 42, 40, '#ffb34788');
    poly(g, [[-9, 24], [9, 24], [0, 24 + 34 * fire]], '#ffe0a0');
  }
  line(g, [[-20, 12], [-38, 38]], '#8894a3', 4);
  line(g, [[20, 12], [38, 38]], '#8894a3', 4);
  poly(g, [[-28, 18], [28, 18], [30, -4], [18, -30], [-18, -30], [-30, -4]], '#e2e8ef');
  poly(g, [[4, 18], [28, 18], [30, -4], [18, -30], [4, -30]], '#a9b4c1');
  poly(g, [[-15, -25], [15, -25], [20, -9], [-20, -9]], '#173447');
  box(g, -30, 4, 60, 5, '#e08a3c');
});
const house = (g: G, x: number, y: number, s: number, c: string) => at(g, x, y, s, 0, () => {
  box(g, 0, -46, 54, 46, c);
  box(g, 34, -46, 20, 46, '#00000033');
  for (let i = 0; i < 4; i++) box(g, 7 + (i % 2) * 18, -37 + (i >> 1) * 19, 9, 9, '#ffe2a0');
});

const DRAW: Readonly<Record<SpecialKind, (g: G) => void>> = {
  spin(g) {
    space(g);
    disc(g, 560, 430, 200, '#5d7ea6');
    for (let i = 0; i < 12; i++) disc(g, 320 + Math.cos(2.4 + i * 0.08) * (70 + i * 11), 170 + Math.sin(2.4 + i * 0.08) * (70 + i * 11), 2 + i * 0.6, `rgba(223,242,255,${0.9 - i * 0.07})`);
    ship(g, 320, 170, 1.7, 0.5);
    for (const a of [0.9, 4.04]) {
      g.beginPath();
      g.arc(320, 170, 160, a, a + 0.9);
      g.strokeStyle = '#ff6a5a';
      g.lineWidth = 6;
      g.stroke();
    }
  },
  derelict(g) {
    box(g, 0, 0, ART.w, ART.h, '#05080c');
    for (let i = 0; i < 5; i++) {
      const k = 1 - i * 0.17, x = 320 * (1 - k), y = 180 * (1 - k);
      g.strokeStyle = '#2a3d4d';
      g.lineWidth = 4;
      g.strokeRect(x, y, ART.w - 2 * x, ART.h - 2 * y);
    }
    for (const [x, y] of [[0, 0], [640, 0], [0, 360], [640, 360]] as const) line(g, [[x, y], [320 + (x - 320) * 0.32, 180 + (y - 180) * 0.32]], '#1b2833', 3);
    glow(g, 320, 180, 190, '#d8ecff99');
    for (let i = 0; i < 9; i++) at(g, 90 + rnd(i) * 460, 60 + rnd(i + 9) * 240, 1.6, rnd(i + 4) * 6, () => box(g, -7, -5, 14 * (0.5 + rnd(i + 3)), 10, ['#8894a3', '#d3563d', '#e8eef5', '#e0b13c'][i % 4]));
  },
  asteroid(g) {
    space(g);
    at(g, 260, 190, 1, 0.2, () => {
      const p = Array.from({ length: 13 }, (_, i): XY => {
        const q = (i / 13) * TAU, r = 145 * (0.82 + rnd(i + 5) * 0.3);
        return [Math.cos(q) * r, Math.sin(q) * r];
      });
      poly(g, p, '#7c7168');
      p.forEach((v, i) => poly(g, [v, p[(i + 1) % 13], [0, 0]], `rgba(${i % 2 ? '0,0,0' : '255,235,210'},${0.05 + rnd(i) * 0.16})`));
    });
    box(g, 250, 44, 22, 146, '#090807');
    glow(g, 261, 190, 60, '#ffb347');
    disc(g, 261, 190, 11, '#ff6a3d');
    lander(g, 320, 40, 0.6);
    line(g, [[420, 170], [540, 120]], '#ff6a5a', 6);
    poly(g, [[566, 109], [534, 106], [546, 136]], '#ff6a5a');
  },
  reactor(g) {
    box(g, 0, 0, ART.w, ART.h, '#3a2a26');
    for (let i = 0; i < 40; i++) line(g, [[rnd(i) * 700 - 60, rnd(i + 5) * 260], [rnd(i) * 700, rnd(i + 5) * 260 - 8]], '#c98f6a66', 3);
    ground(g, 262, '#5b3d32', '#42291f', 3);
    box(g, 290, 160, 110, 108, '#a7b2be');
    g.beginPath();
    g.arc(345, 160, 55, Math.PI, 0);
    g.fillStyle = '#c6d0da';
    g.fill();
    for (let i = 0; i < 6; i++) box(g, 410 + i * 16, 184, 8, 84, i % 2 ? '#d3563d' : '#8d3b2c');
    glow(g, 316, 196, 60, '#ff5a4f');
    disc(g, 316, 196, 9, '#ff5a4f');
    person(g, 190, 306, 1.7);
  },
  signal(g) {
    box(g, 0, 0, ART.w, ART.h, '#0a0e18');
    ['#7b6a5c', '#665548', '#514339', '#3e332c'].forEach((c, i) => poly(g, [[0, 360], ...Array.from({ length: 17 }, (_, k): XY => [k * 40, 80 + i * 62 + Math.sin(k * 0.6 + i) * 8]), [640, 360]], c));
    poly(g, [[200, 78], [226, 78], [238, 160], [330, 226], [316, 246], [212, 170]], '#0c0a09');
    person(g, 224, 80, 0.9);
    for (let i = 0; i < 4; i++) ringed(g, 400, 280, 26 + i * 30, `rgba(127,243,255,${0.9 - i * 0.2})`, 5);
    glow(g, 400, 280, 50, '#7ff3ff');
  },
  passenger(g) {
    box(g, 0, 0, ART.w, ART.h, '#0b1020');
    glow(g, 330, 110, 160, '#ffdf9a');
    disc(g, 330, 110, 50, '#05070d');
    ground(g, 256, '#4e5665', '#373e4a', 12);
    lander(g, 180, 222, 1.3);
    person(g, 330, 306, 1.8, '#ff8f7a');
    person(g, 410, 308, 1.7);
  },
  test(g) {
    space(g);
    disc(g, 90, 430, 200, '#7a8fae');
    at(g, 320, 180, 1.5, -0.15, () => {
      poly(g, [[150, 0], [20, -34], [-110, -54], [-90, 0], [-110, 54], [20, 34]], '#e08a3c');
      poly(g, [[150, 0], [20, 34], [-110, 54], [-90, 0]], '#a85f22');
      poly(g, [[96, -8], [40, -22], [30, -4], [90, 0]], '#173447');
      glow(g, -110, 26, 70, '#7ff3ffcc');
      glow(g, -110, -26, 60, '#ff5a4f');
    });
  },
  race(g) {
    box(g, 0, 0, ART.w, ART.h, '#d59a68');
    poly(g, [[0, 0], [210, 0], [240, 170], [180, 360], [0, 360]], '#8a4f34');
    poly(g, [[0, 60], [130, 40], [170, 220], [100, 360], [0, 360]], '#6d3a26');
    poly(g, [[640, 0], [430, 0], [400, 170], [470, 360], [640, 360]], '#7b452d');
    poly(g, [[640, 80], [520, 60], [490, 220], [550, 360], [640, 360]], '#5e3120');
    ringed(g, 322, 124, 28, '#7ff3ff', 5);
    ringed(g, 330, 146, 76, '#7ff3ff', 10);
    g.globalAlpha = 0.55;
    lander(g, 350, 150, 0.75, 0.1, 0.8);
    g.globalAlpha = 1;
    lander(g, 300, 270, 1.3, -0.12, 0.8);
  },
  box(g) {
    box(g, 0, 0, ART.w, ART.h, '#171c24');
    box(g, 0, 270, ART.w, 90, '#2a323d');
    poly(g, [[190, 96], [400, 96], [450, 140], [240, 140]], '#7a6c58');
    box(g, 240, 140, 210, 150, '#5b5145');
    poly(g, [[190, 96], [240, 140], [240, 290], [190, 246]], '#453d34');
    box(g, 240, 196, 210, 20, '#d3563d');
    glow(g, 345, 166, 70, '#d9ff7a');
    disc(g, 345, 166, 9, '#d9ff7a');
  },
  town(g) {
    box(g, 0, 0, ART.w, ART.h, '#1a1c34');
    disc(g, 470, 74, 46, '#c88a5a');
    ground(g, 246, '#6d4635', '#523225', 20);
    ['#a8654a', '#8d98a5', '#b98a5c', '#a8654a', '#8d98a5', '#b98a5c'].forEach((c, i) => house(g, 70 + i * 82, 270 + (i % 3) * 20, 1.1 + rnd(i) * 0.6, c));
    for (const [x, c] of [[210, '#ff8f7a'], [330, '#7fc4ff'], [430, '#ffd27a']] as const) person(g, x, 338, 1, c);
  },
};

const made = new Map<SpecialKind, string>();
/** A kind's picture for its card, drawn once; '' where nothing can be drawn. */
export function specialPicture(kind: SpecialKind): string {
  let src = made.get(kind);
  if (src === undefined) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = ART.w;
    c.height = ART.h;
    if (g) DRAW[kind](g);
    src = g ? c.toDataURL() : '';
    made.set(kind, src);
  }
  return src;
}
/** Draws it into part of a card, the middle of it filling the place. */
export function drawSpecial(g: G, kind: SpecialKind, x: number, y: number, w: number, h: number): void {
  const k = Math.max(w / ART.w, h / ART.h);
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 14);
  g.clip();
  g.translate(x + w / 2 - (ART.w * k) / 2, y + h / 2 - (ART.h * k) / 2);
  g.scale(k, k);
  DRAW[kind](g);
  g.restore();
}
