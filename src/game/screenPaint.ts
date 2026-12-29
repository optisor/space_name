import type { ItemId } from '../data/items';
import type { ScreenLine } from './screens';
import { worldScreenLayout } from './screenMounts';

/** Screen colours: text and bar green on dark, amber for a warning. */
const INK = { bg: '#04140b', text: '#5dff8f', title: '#b4ffcb', warn: '#ffb030', track: '#0f3a1f', warnTrack: '#3a2a0c', rule: '#1d5a33' };
const FONT = '"Pixelify Sans", monospace';

/** Whether a picture can be drawn: an image still loading or broken would throw. */
function imageReady(img: CanvasImageSource): boolean {
  return !(typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement) || (img.complete && img.naturalWidth > 0);
}

/** A canvas when there is a page to make one (none in node tests). */
export function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Paints a screen's lines onto a canvas (the first line is the title): the hatch screens. False when the canvas gives no 2D context.
 */
export function paintScreen(canvas: HTMLCanvasElement, lines: readonly ScreenLine[], icons: Readonly<Partial<Record<ItemId, CanvasImageSource>>> | null): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const W = canvas.width, H = canvas.height, pad = Math.round(H * 0.06);
  ctx.fillStyle = INK.bg;
  ctx.fillRect(0, 0, W, H);
  // Each line takes a row; a line with a bar takes a little more for the bar under it, one with pictures
  // the label's row, the pictures (1.6 rows) and a gap (0.2).
  const units = lines.reduce((n, l) => n + (l.pics ? 2.8 : l.bar !== undefined ? 1.5 : 1), 0) || 1;
  const row = Math.min(H * 0.12, (H - 2 * pad) / units);
  const px = Math.max(8, Math.floor(row * 0.78));
  const width = W - 2 * pad;
  ctx.textBaseline = 'top';
  let y = pad;
  lines.forEach((l, i) => {
    const title = i === 0;
    ctx.font = `${title ? 700 : 500} ${px}px ${FONT}`;
    ctx.fillStyle = l.warn ? INK.warn : title ? INK.title : INK.text;
    ctx.fillText(l.text, pad, y + (row - px) / 2, width);
    y += row;
    if (title) {
      ctx.fillStyle = INK.rule;
      ctx.fillRect(pad, y - 2, width, 2);
    }
    if (l.bar !== undefined) {
      const bh = Math.max(4, Math.round(row * 0.3)), share = Math.max(0, Math.min(1, Number.isFinite(l.bar) ? l.bar : 0));
      ctx.fillStyle = l.warn ? INK.warnTrack : INK.track;
      ctx.fillRect(pad, y, width, bh);
      ctx.fillStyle = l.warn ? INK.warn : INK.text;
      ctx.fillRect(pad, y, Math.round(width * share), bh);
      y += row * 0.5;
    }
    if (l.pics) {
      const size = Math.min(row * 1.6, width / l.pics.length - 6);
      l.pics.forEach((id, k) => {
        const x = pad + k * (size + 6);
        ctx.fillStyle = INK.track;
        ctx.fillRect(x, y, size, size);
        const img = id ? icons?.[id] : null;
        if (img && imageReady(img)) ctx.drawImage(img, x, y, size, size);
        else {
          ctx.strokeStyle = INK.rule;
          ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
        }
      });
      y += size + row * 0.2;
    }
  });
  return true;
}

/**
 * Paints a piece's world screen (equipment screens): the title and its status lines as 4 rows filling the canvas
 * (`worldScreenLayout`), each line's text shrunk to fit the width, a bar thin under its row's text. Big enough to read
 * from a few metres. False when the canvas gives no 2D context.
 */
export function paintWorldScreen(canvas: HTMLCanvasElement, lines: readonly ScreenLine[]): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const W = canvas.width, H = canvas.height, L = worldScreenLayout(W, H, 4);
  ctx.fillStyle = INK.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'top';
  lines.slice(0, 4).forEach((l, i) => {
    const title = i === 0, top = L.pad + i * L.row, weight = title ? 700 : 500;
    let px = title ? L.titlePx : L.px;
    ctx.font = `${weight} ${px}px ${FONT}`;
    const fitted = L.fit(px, ctx.measureText(l.text).width);
    if (fitted !== px) ctx.font = `${weight} ${(px = fitted)}px ${FONT}`;
    ctx.fillStyle = l.warn ? INK.warn : title ? INK.title : INK.text;
    // Without a bar the text sits in the middle of its row; with one, over the bar at the row's foot.
    const textTop = l.bar !== undefined ? top + L.gap : top + (L.row - px) / 2;
    ctx.fillText(l.text, L.pad, textTop, L.width);
    if (title) {
      ctx.fillStyle = INK.rule;
      ctx.fillRect(L.pad, top + L.row - 2, L.width, 2);
    }
    if (l.bar !== undefined) {
      const share = Math.max(0, Math.min(1, Number.isFinite(l.bar) ? l.bar : 0)), by = top + L.row - L.gap - L.bar;
      ctx.fillStyle = l.warn ? INK.warnTrack : INK.track;
      ctx.fillRect(L.pad, by, L.width, L.bar);
      ctx.fillStyle = l.warn ? INK.warn : INK.text;
      ctx.fillRect(L.pad, by, Math.round(L.width * share), L.bar);
    }
  });
  return true;
}
