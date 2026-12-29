import { STORY_IDS, type StoryId } from '../data/stories';
import { WORLDS } from '../data/worlds';
import { CRAFT, craftName, isShuttle, type Craft } from './licences';
import { css, worldColours, worldName } from './workCards';

/** What hangs on your wall (station design, "Your room"): stars, the worlds you landed on, whom you lost, and a keepsake of every story. */
export interface WallOf { stars: number; worlds: readonly string[]; lost: readonly string[]; /** How each story ended, by its id: 1 to 3, or 0. */ ends: Readonly<Partial<Record<StoryId, number>>>; /** The ships you have a licence for, a ship's picture or '', and whether you have the flying school's diploma. */ licences: readonly Craft[]; picture(id: Craft): string; diploma: boolean }
/** What is written under each keepsake, by how the story ended. */
export const KEEPSAKES: Readonly<Record<StoryId, readonly [string, string, string]>> = {
  oskar: ['Ilse and Oskar', 'The tin box', 'What Oskar told'], pip: ['Pilot of ours', 'Station tug', 'Next year'], noor: ['Free for all', 'Half and half', 'The shelter'],
  rui: ['Four wrong notes', 'Six strings', 'Six strings'], edda: ['One apple', 'A cutting', 'Mister Leaf'], viktor: ['Read aloud', 'The last card', 'Card 1184'],
};
export const WALL_PX = { w: 1500, h: 540 } as const;
export const WALL_M = { w: 5, h: 1.8 } as const;

type G = CanvasRenderingContext2D;
const line = (g: G, colour: string, w: number, ...p: readonly (readonly [number, number])[]) => {
  g.strokeStyle = colour;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const blob = (g: G, colour: string, x: number, y: number, rx: number, ry = rx, turn = 0) => {
  g.fillStyle = colour;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  g.fill();
};
const box = (g: G, colour: string, x: number, y: number, w: number, h: number, r = 4) => {
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
/** Each drawn about the middle, some 130 across; `end`: how it came out. */
const DRAW: Readonly<Record<StoryId, (g: G, end: number) => void>> = {
  oskar: (g, end) => {
    box(g, '#7c8794', -52, -8, 104, 46, 6);
    box(g, '#96a2b0', -56, end === 2 ? -44 : -22, 112, 18, 6);
    if (end !== 3) {
      box(g, '#efe6cf', -30, -4, 34, 24, 2);
      box(g, '#c8a040', 12, 0, 22, 22, 11);
    }
    line(g, '#5c6672', 4, [-52, 14], [52, 14]);
    if (end === 1) blob(g, '#d9484f', 0, -42, 8);
  },
  pip: (g, end) => {
    const c = end === 3 ? '#9aa4b2' : '#d9b04a';
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) line(g, c, 9, [s * 14, -8 + i * 9], [s * (62 - i * 11), -26 + i * 15]);
    blob(g, end === 2 ? '#c98a32' : '#35597a', 0, 2, 17);
    blob(g, '#ffffff', 0, 2, 6);
  },
  noor: (g, end) => {
    blob(g, '#dbeaf2', 0, 42, 66, 10);
    g.fillStyle = '#9fb4c2';
    g.beginPath();
    g.arc(0, 40, 46, Math.PI, 0);
    g.fill();
    box(g, '#2d333c', -11, 12, 22, 28, 3);
    const c = end === 1 ? '#ff6a5a' : end === 2 ? '#ffb06a' : '#e6edf3';
    box(g, c, -5, -32, 10, 30, 1);
    box(g, c, -15, -22, 30, 10, 1);
    for (const x of [-60, 60]) line(g, '#35597a', 7, [x - 10, 28], [x + 10, 18]);
  },
  rui: (g, end) => {
    g.save();
    g.rotate(0.7);
    box(g, '#5a3a22', -5, -72, 10, 66, 2);
    blob(g, '#b5692e', 0, 4, 24, 20);
    blob(g, '#b5692e', 0, 34, 32, 27);
    blob(g, '#3a2214', 0, 18, 9);
    for (let i = 0; i < 6; i++) line(g, '#f0ead8', 1, [-4 + i * 1.6, -66], [-4 + i * 1.6, 44]);
    g.restore();
    if (end === 1) blob(g, '#d9484f', 46, -38, 9);
  },
  edda: (g, end) => {
    line(g, '#6b4a2a', end === 1 ? 11 : 6, [0, 34], [2, -10]);
    line(g, '#6b4a2a', 4, [1, 8], [20, -14]);
    for (const [x, y, r] of end === 1 ? [[-20, -20, 26], [22, -24, 25], [0, -40, 24]] : [[-12, -16, 14], [16, -22, 15]]) blob(g, '#4f8a48', x, y, r);
    if (end === 1) blob(g, '#d9484f', 24, -14, 8);
    g.fillStyle = '#b0603a';
    g.beginPath();
    g.moveTo(-26, 28);
    g.lineTo(26, 28);
    g.lineTo(19, 58);
    g.lineTo(-19, 58);
    g.fill();
  },
  viktor: (g, end) => {
    g.save();
    g.rotate(end === 3 ? 0.1 : -0.06);
    box(g, '#efe6cf', -34, -46, 68, 92, 5);
    blob(g, '#c9ccd0', 0, -16, 13);
    box(g, '#c9ccd0', -17, -4, 34, 18, 8);
    for (const y of [24, 33]) line(g, '#8a8f9a', 3, [-22, y], [22, y]);
    if (end !== 3) line(g, end === 1 ? '#2f8f55' : '#d9484f', 6, ...(end === 1 ? ([[-14, 4], [-2, 16], [24, -20]] as const) : ([[-24, -36], [24, 36]] as const)));
    g.restore();
  },
};

/** The board of licences across from the wall: eleven places, and a twelfth for the flying school's diploma. */
export const LICENCES_PX = { w: 1560, h: 540 } as const;
export const LICENCES_M = { w: 5.2, h: 1.8 } as const;
/** `pictures`: the ships, as they have loaded. */
export function drawLicences(c: HTMLCanvasElement, has: readonly Craft[], diploma: boolean, pictures: ReadonlyMap<Craft, CanvasImageSource>): void {
  c.width = LICENCES_PX.w;
  c.height = LICENCES_PX.h;
  const g = c.getContext('2d');
  if (!g) return;
  const W = 240, H = 250, text = (s: string, x: number, y: number, size: number, colour: string, weight = 600) => {
    g.font = `${weight} ${size}px 'Work Sans', system-ui, sans-serif`;
    g.fillStyle = colour;
    g.fillText(s, x, y, W - 40);
  };
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...CRAFT, null].forEach((id, i) => {
    const x = 10 + (i % 6) * 260, y = 10 + Math.floor(i / 6) * 270, m = x + W / 2, own = id ? has.includes(id) : diploma, name = id ? craftName(id) : 'Flying school';
    if (!own) {
      // An empty place, and what will hang there.
      box(g, 'rgba(12,16,26,.55)', x, y, W, H, 6);
      g.strokeStyle = '#66708a';
      g.lineWidth = 3;
      g.setLineDash([10, 9]);
      g.strokeRect(x + 6, y + 6, W - 12, H - 12);
      g.setLineDash([]);
      return text(name, m, y + H / 2, 28, '#8a94ad');
    }
    frame(g, x, y, W, H, '#f3ecd9');
    g.strokeStyle = id ? (isShuttle(id) ? '#c8702a' : '#2f86a8') : '#c8a040';
    g.lineWidth = 4;
    g.strokeRect(x + 17, y + 17, W - 34, H - 34);
    const pic = id && pictures.get(id);
    if (pic) {
      box(g, '#141a28', x + 28, y + 28, W - 56, 122, 4);
      // A mothership's picture is wider than high.
      const wide = isShuttle(id) ? 118 : 184;
      g.drawImage(pic, m - wide / 2, y + 89 - (isShuttle(id) ? 59 : 57.5), wide, isShuttle(id) ? 118 : 115);
    } else text('★', m, y + 90, 90, '#94464a', 700);
    text(name, m, y + 178, 30, '#24333f', 700);
    text(id ? 'Licence' : 'Diploma', m, y + 212, 22, '#35597a');
  });
}

/** A frame with a picture in it, its corner at (x, y). */
function frame(g: G, x: number, y: number, w: number, h: number, back: string): void {
  g.shadowColor = 'rgba(0,0,0,.45)';
  g.shadowBlur = 12;
  g.shadowOffsetY = 5;
  box(g, '#8a6428', x, y, w, h, 5);
  g.shadowColor = 'transparent';
  box(g, back, x + 9, y + 9, w - 18, h - 18, 2);
}

export function drawWall(c: HTMLCanvasElement, w: WallOf): void {
  c.width = WALL_PX.w;
  c.height = WALL_PX.h;
  const g = c.getContext('2d');
  if (!g) return;
  const text = (s: string, x: number, y: number, size: number, colour: string, wide: number, weight = 600) => {
    g.font = `${weight} ${size}px 'Work Sans', system-ui, sans-serif`;
    g.fillStyle = colour;
    g.fillText(s, x, y, wide);
  };
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // The worlds, as balls on the dark; those you were not on are only a ring.
  frame(g, 10, 14, 720, 330, '#0b1020');
  WORLDS.forEach((o, i) => {
    const x = 105 + (i % 4) * 176 + (i > 3 ? 88 : 0), y = i > 3 ? 250 : 98, been = w.worlds.includes(o.id), r = 44, [c0, c1, c2] = worldColours(o.id);
    if (been) {
      const b = g.createRadialGradient(x - 15, y - 16, 4, x, y, r);
      b.addColorStop(0, css(c2));
      b.addColorStop(0.6, css(c1));
      b.addColorStop(1, css(c0));
      g.fillStyle = b;
    } else g.strokeStyle = '#33405c';
    g.lineWidth = 3;
    g.setLineDash(been ? [] : [7, 8]);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    if (been) g.fill();
    else g.stroke();
    g.setLineDash([]);
    text(worldName(o.id), x, y + 62, 22, been ? '#dfe6f2' : '#4a5878', 168);
  });
  // Your stars, and below them those who did not come home.
  frame(g, 10, 372, 340, 150, '#1c2436');
  text('★'.repeat(w.stars), 180, 446, 54, '#ffd24f', 300, 700);
  if (!w.stars) text('No star yet', 180, 446, 26, '#5b6885', 300);
  if (w.lost.length) {
    frame(g, 372, 372, 358, 150, '#efe9dc');
    const last = w.lost.slice(-3);
    last.forEach((n, i) => text(n, 551, 446 + (i - (last.length - 1) / 2) * 36, 27, '#3a3f4a', 316));
  }
  // A keepsake for each story, once it is over.
  STORY_IDS.forEach((id, i) => {
    const end = w.ends[id] ?? 0, x = 770 + (i % 3) * 242, y = 14 + Math.floor(i / 3) * 262;
    if (!end) return;
    frame(g, x, y, 224, 246, '#e4dcc8');
    g.save();
    g.translate(x + 112, y + 102);
    DRAW[id](g, end);
    g.restore();
    text(KEEPSAKES[id][end - 1], x + 112, y + 210, 23, '#3a3f4a', 196);
  });
}
