import { ofText } from './mass';
import type { OrderItem } from './orders';

/**
 * The cargo screen on the loading port (outside cargo screen): what it shows, where each thing on it lies and how it is
 * drawn. Sizes are in the screen's own units, W by H, whatever the canvas behind it. No state is kept here.
 */
export const CARGO_W = 960, CARGO_H = 640;

/** The boxes of pictures: the hold, what you carry, the mule's bed, and what is on its way out. */
export type CargoBox = 'hold' | 'you' | 'mule' | 'out';
export type CargoPage = 'hold' | 'send';
export interface CargoTile { key: string; item: OrderItem; name: string; n: number; kg: number }
/** A box's pictures; `dim`: why it can't be used now. */
export interface BoxState { tiles: CargoTile[]; sub: string; dim?: string }

export interface CargoState {
  kg: number;
  limitKg: number;
  boxes: Record<CargoBox, BoxState>;
  /** Where the belts out of the port lead. */
  ways: string;
}

export type CargoAct =
  | { kind: 'tile'; box: CargoBox; tile: CargoTile }
  | { kind: 'unload'; from: 'you' | 'mule' }
  | { kind: 'page'; page: CargoPage }
  | { kind: 'stores' }
  | { kind: 'cancel' };

export interface CargoUi {
  page: CargoPage;
  /** The id of what the mouse is over. */
  hot: string | null;
  note: string;
  bad: boolean;
  /** Rows each box is scrolled down. */
  scroll: Record<CargoBox, number>;
}
export const NEW_UI = (): CargoUi => ({ page: 'hold', hot: null, note: '', bad: false, scroll: { hold: 0, you: 0, mule: 0, out: 0 } });

type R = readonly [x: number, y: number, w: number, h: number];
export interface CargoHit { id: string; act: CargoAct; r: R; label: string }

const TILE = 92, GAP = 8;
interface BoxPlace { box: CargoBox; title: string; x: number; y: number; w: number; cols: number; rows: number }
const PAGES: Record<CargoPage, readonly BoxPlace[]> = {
  hold: [
    { box: 'hold', title: 'Hold', x: 20, y: 84, w: 524, cols: 5, rows: 4 },
    { box: 'you', title: 'You', x: 562, y: 84, w: 378, cols: 3, rows: 1 },
    { box: 'mule', title: 'Mule', x: 562, y: 264, w: 378, cols: 3, rows: 2 },
  ],
  send: [
    { box: 'hold', title: 'Hold', x: 20, y: 84, w: 524, cols: 5, rows: 4 },
    { box: 'out', title: 'Going out', x: 562, y: 84, w: 378, cols: 3, rows: 4 },
  ],
};
const boxH = (p: BoxPlace): number => p.rows * (TILE + GAP) + 62;
const BUTTONS: Record<CargoPage, readonly { id: string; text: string; x: number; w: number; act: CargoAct }[]> = {
  hold: [
    { id: 'send', text: 'Send out by belt', x: 20, w: 257, act: { kind: 'page', page: 'send' } },
    { id: 'stores', text: 'Order from the base', x: 287, w: 257, act: { kind: 'stores' } },
    { id: 'allmule', text: 'Mule → hold', x: 562, w: 184, act: { kind: 'unload', from: 'mule' } },
    { id: 'allyou', text: 'You → hold', x: 756, w: 184, act: { kind: 'unload', from: 'you' } },
  ],
  send: [
    { id: 'back', text: '← Back', x: 20, w: 257, act: { kind: 'page', page: 'hold' } },
    { id: 'cancel', text: 'Send nothing', x: 562, w: 378, act: { kind: 'cancel' } },
  ],
};
const BUTTON_Y = 554, BUTTON_H = 40;

/** The most rows a box can be scrolled down. */
export const mostScroll = (p: { cols: number; rows: number }, n: number): number => Math.max(0, Math.ceil(n / p.cols) - p.rows);

/** Everything on the screen that can be pressed, for the page that is up. */
export function cargoHits(s: CargoState, ui: Pick<CargoUi, 'page' | 'scroll'>): CargoHit[] {
  const out: CargoHit[] = [];
  for (const p of PAGES[ui.page]) {
    const tiles = s.boxes[p.box].tiles, from = Math.min(ui.scroll[p.box], mostScroll(p, tiles.length)) * p.cols;
    for (let k = 0; k < p.cols * p.rows; k++) {
      const t = tiles[from + k];
      if (!t) break;
      const r: R = [p.x + 14 + (k % p.cols) * (TILE + GAP), p.y + 50 + Math.floor(k / p.cols) * (TILE + GAP), TILE, TILE];
      out.push({ id: `${p.box}:${t.key}`, act: { kind: 'tile', box: p.box, tile: t }, r, label: t.name });
    }
  }
  for (const b of BUTTONS[ui.page]) out.push({ id: b.id, act: b.act, r: [b.x, BUTTON_Y, b.w, BUTTON_H], label: b.text });
  return out;
}

const inside = (r: R, x: number, y: number): boolean => x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
export const hitAt = (hits: readonly CargoHit[], x: number, y: number): CargoHit | null => hits.find((h) => inside(h.r, x, y)) ?? null;

/** The box under a point and how far it can be scrolled. */
export function boxAt(s: CargoState, page: CargoPage, x: number, y: number): { box: CargoBox; most: number } | null {
  const p = PAGES[page].find((b) => inside([b.x, b.y, b.w, boxH(b)], x, y));
  return p ? { box: p.box, most: mostScroll(p, s.boxes[p.box].tiles.length) } : null;
}

const C = { bg: '#071218', box: '#0d2029', line: '#23505f', tile: '#132c37', ink: '#e8f6fa', dim: '#9bb7c0', cyan: '#8fe9ff', track: '#12303a', fill: '#2f8fa8', full: '#c98544', warn: '#ffb36b', bad: '#ff8a7a' };
const font = (px: number, w = 600): string => `${w} ${px}px system-ui, "Segoe UI", sans-serif`;
/** The share of the hold past which it shows as nearly full. */
const NEARLY = 0.9;

type Ctx = CanvasRenderingContext2D;
function text(x: Ctx, t: string, a: number, b: number, f: string, c: string, align: CanvasTextAlign = 'left', most?: number): void {
  x.font = f;
  x.fillStyle = c;
  x.textAlign = align;
  x.textBaseline = 'middle';
  x.fillText(t, a, b, most);
}

/** The view from afar: how much is in the hold, and nothing else. */
export function drawAfar(x: Ctx, kg: number, limitKg: number): void {
  const share = limitKg > 0 ? Math.min(1, kg / limitKg) : 0, c = share > NEARLY ? C.warn : C.cyan;
  x.fillStyle = C.bg;
  x.fillRect(0, 0, CARGO_W, CARGO_H);
  text(x, `${(kg / 1000).toFixed(1)} t`, CARGO_W / 2, 220, font(200, 700), c, 'center', CARGO_W - 60);
  text(x, `of ${Number((limitKg / 1000).toFixed(1))} t in the hold`, CARGO_W / 2, 380, font(56), C.dim, 'center');
  x.fillStyle = C.track;
  x.fillRect(80, 470, 800, 74);
  x.fillStyle = c;
  x.fillRect(80, 470, 800 * share, 74);
}

/** The view from near by, with a picture for each thing (`picture`: null while there is none, its colour then). */
export function drawNear(x: Ctx, s: CargoState, ui: CargoUi, picture: (i: OrderItem) => CanvasImageSource | string): void {
  const share = s.limitKg > 0 ? Math.min(1, s.kg / s.limitKg) : 0, hits = cargoHits(s, ui);
  x.fillStyle = C.bg;
  x.fillRect(0, 0, CARGO_W, CARGO_H);
  x.fillStyle = C.track;
  x.fillRect(20, 20, 920, 46);
  x.fillStyle = share > NEARLY ? C.full : C.fill;
  x.fillRect(20, 20, 920 * share, 46);
  text(x, 'CAPSULE HOLD', 36, 44, font(26, 700), C.ink);
  text(x, ofText(s.kg, s.limitKg), 924, 44, font(26, 700), '#fff', 'right');
  for (const p of PAGES[ui.page]) {
    const b = s.boxes[p.box], h = boxH(p), most = mostScroll(p, b.tiles.length), at = Math.min(ui.scroll[p.box], most);
    x.fillStyle = C.box;
    x.fillRect(p.x, p.y, p.w, h);
    x.strokeStyle = C.line;
    x.lineWidth = 2;
    x.strokeRect(p.x, p.y, p.w, h);
    text(x, p.title, p.x + 14, p.y + 26, font(26, 700), b.dim ? C.dim : C.ink);
    text(x, b.dim ?? b.sub, p.x + p.w - 14, p.y + 26, font(22), C.dim, 'right', p.w - 150);
    for (let k = 0; k < p.cols * p.rows; k++) {
      x.fillStyle = C.tile;
      x.globalAlpha = b.dim ? 0.4 : 1;
      x.fillRect(p.x + 14 + (k % p.cols) * (TILE + GAP), p.y + 50 + Math.floor(k / p.cols) * (TILE + GAP), TILE, TILE);
    }
    x.globalAlpha = 1;
    if (most > 0) {
      const top = p.y + 50, all = p.rows * (TILE + GAP) - GAP, part = p.rows / (p.rows + most);
      x.fillStyle = C.track;
      x.fillRect(p.x + p.w - 9, top, 5, all);
      x.fillStyle = C.cyan;
      x.fillRect(p.x + p.w - 9, top + all * (1 - part) * (at / most), 5, all * part);
    }
  }
  for (const h of hits) {
    const [a, b, w, hh] = h.r, hot = ui.hot === h.id;
    if (h.act.kind === 'tile') {
      const pic = picture(h.act.tile.item);
      if (typeof pic === 'string') {
        x.fillStyle = pic;
        x.fillRect(a + 20, b + 14, w - 40, hh - 50);
      } else x.drawImage(pic, a + 8, b + 2, w - 16, hh - 16);
      x.fillStyle = '#000b';
      x.fillRect(a, b + hh - 26, w, 26);
      text(x, `× ${h.act.tile.n}`, a + w - 8, b + hh - 12, font(20, 700), '#fff', 'right');
      if (hot) {
        x.strokeStyle = '#fff';
        x.lineWidth = 4;
        x.strokeRect(a - 1, b - 1, w + 2, hh + 2);
      }
    } else {
      x.fillStyle = hot ? '#2a9a5e' : '#1f7a4a';
      x.fillRect(a, b, w, hh);
      text(x, h.label, a + w / 2, b + hh / 2 + 1, font(22, 700), '#eafff2', 'center');
    }
  }
  text(x, ui.note, 20, 616, font(22), ui.bad ? C.bad : C.cyan, 'left', CARGO_W - 40);
}
