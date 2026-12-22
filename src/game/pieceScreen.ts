import { el, setText } from './dom';
import { liftPanelState, type LiftStopView } from './liftPanel';
import { SETTING_ROWS, type PieceSettings, type ScreenKind, type SettingValue } from './pieceSettings';
import type { PieceStatus } from './pieceStatus';
import type { ScreenLine } from './screens';
import type { OrderItem } from './orders';
import { YardPanel, type YardIcons, type YardView } from './yardScreen';

/**
 * A piece's full screen (equipment screens, "The full screen (E)"): E at a piece's screen opens a panel in the builder
 * screen's style with its status lines and its controls as rows of buttons, the chosen one lit. A lift adds its "Send
 * the cage to" buttons, a storage unit its Contents button. The state is pure (`pieceScreenState`); the DOM is
 * `PieceScreen`.
 */

export interface ControlChoice { value: SettingValue; label: string; on: boolean }
export interface ControlRow { key: string; label: string; choices: ControlChoice[] }
export interface PieceScreenState {
  id: number;
  kind: ScreenKind;
  title: string;
  status: ScreenLine[];
  rows: ControlRow[];
  /** A lift's "Send the cage to" buttons, top first, with liftPanelState's marks; null for any other piece. */
  stops: LiftStopView[] | null;
  /** A storage unit's Contents button. */
  contents: boolean;
  /** A reactor's Load fuel button, an enricher's Take fuel button (reactors design); null for any other piece. */
  fuel?: 'load' | 'take' | null;
  /** A storage yard's map, what it holds and what it sends (storage yard design); null for any other piece. */
  yard?: YardView | null;
}

/** What the panel shows for piece `id`: its status's full lines, its settings' rows, and a lift's stops. */
export function pieceScreenState(
  id: number, st: PieceStatus, s: Readonly<PieceSettings>,
  lift: { stops: readonly number[]; cage: { y: number; target: number | null } } | null, yard: YardView | null = null,
): PieceScreenState {
  const r = s as unknown as Record<string, SettingValue>;
  return {
    id,
    kind: st.kind,
    title: st.name.toUpperCase(),
    status: st.full,
    rows: SETTING_ROWS[st.kind].map((row) => ({
      key: row.key, label: row.label, choices: row.choices.map((c) => ({ value: c.value, label: c.label, on: r[row.key] === c.value })),
    })),
    stops: lift ? liftPanelState(lift.stops, lift.cage, true).stops : null,
    contents: st.kind === 'storage',
    fuel: st.kind === 'reactor' ? 'load' : st.kind === 'enricher' ? 'take' : null,
    yard,
  };
}

/** Rebuilt only when this changes: the id, the rows' keys and labels, the stops' names, contents, the fuel button. */
export const pieceStructureKey = (s: PieceScreenState): string => {
  let k = `${s.id}|${s.contents ? 'c' : ''}|f:${s.fuel ?? ''}${s.yard ? '|y' : ''}`;
  for (const r of s.rows) k += `|${r.key}:${r.label}:${r.choices.map((c) => c.label).join(',')}`;
  if (s.stops) for (const t of s.stops) k += `|@${t.y}:${t.name}`;
  return k;
};

/** What the panel works on. */
export interface PieceScreenSource {
  /** Null closes it. */
  view(): PieceScreenState | null;
  set(key: string, value: SettingValue): void;
  /** A refusal for the HUD, or null. */
  send(y: number): string | null;
  /** A storage unit's column opens (the panel closes first). */
  contents(): void;
  /** The fuel button (reactors design): loads fuel at a reactor, takes it at an enricher; a note for the HUD, or null. */
  fuel?: () => string | null;
  /** A storage yard's Send: why not, or null; its Cancel; and the commodity an ore slot is here. */
  yardAsk?: (item: OrderItem, n: number) => string | null;
  yardCancel?: () => void;
  commodity?: (slot: number) => string | undefined;
}

/** The lift's stop row's label. */
const SEND_LABEL = 'Send the cage to';

const setClass = (e: HTMLElement, c: string): void => {
  if (e.className !== c) e.className = c;
};

interface RowEls { label: string; buttons: HTMLButtonElement[] }

/**
 * The panel on the page, styled like the builder screen. Opening frees the mouse; E (through the session), Esc or the
 * pointer lock coming back closes it. Its rows are rebuilt only when `pieceStructureKey` changes; the title, the status
 * lines and the lit buttons change in place. The session's HUD update calls `refresh` while it is open.
 */
export class PieceScreen {
  onClose: () => void = () => {};
  /** A refused stop, or the fuel button's note, for the HUD. */
  onRefused: (why: string) => void = () => {};
  private readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly status: HTMLElement;
  private readonly rowsEl: HTMLElement;
  private rows: RowEls[] = [];
  private stops: HTMLButtonElement[] = [];
  private contents = false;
  private fuel: HTMLButtonElement | null = null;
  private yard: YardPanel | null = null;
  private key: string | null = null;
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly source: PieceScreenSource, private readonly icons: Pick<YardIcons, 'blocks' | 'ores'> = { blocks: {}, ores: {} }) {
    const r = (this.root = el('div', 'piece-screen', parent));
    r.hidden = true;
    this.title = el('div', 'bs-title', r);
    this.status = el('div', 'ps-status', r);
    this.rowsEl = el('div', 'ps-rows', r);
    el('p', 'bs-hint', r, 'E or Esc closes.');
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && this.isOpen()) this.close();
    };
    const lock = () => {
      if (document.pointerLockElement && this.isOpen()) this.close();
    };
    window.addEventListener('keydown', key);
    document.addEventListener('pointerlockchange', lock);
    this.unbind = () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('pointerlockchange', lock);
    };
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    if (this.isOpen()) return;
    this.root.hidden = false;
    this.key = null;
    if (document.pointerLockElement) document.exitPointerLock();
    this.refresh();
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.onClose();
  }

  /** Rebuilds the rows when the structure changed, then sets the title, status lines and marks in place; null closes. */
  refresh(): void {
    if (!this.isOpen()) return;
    const s = this.source.view();
    if (!s) {
      this.close();
      return;
    }
    const k = pieceStructureKey(s);
    if (k !== this.key) {
      this.key = k;
      this.build(s);
    }
    setText(this.title, s.title);
    this.drawStatus(s.status);
    for (let i = 0; i < s.rows.length; i++) {
      const row = s.rows[i], els = this.rows[i];
      for (let j = 0; j < row.choices.length; j++) setClass(els.buttons[j], row.choices[j].on ? 'bs-btn on' : 'bs-btn');
    }
    if (s.yard) this.yard?.refresh(s.yard);
    if (s.stops) {
      for (let i = 0; i < s.stops.length; i++) {
        const t = s.stops[i];
        setClass(this.stops[i], t.here ? (t.going ? 'bs-btn ps-stop here going' : 'bs-btn ps-stop here') : t.going ? 'bs-btn ps-stop going' : 'bs-btn ps-stop');
      }
    }
  }

  dispose(): void {
    this.unbind();
    this.root.remove();
  }

  /** Browser checks: what the panel shows, read back from the page. */
  debugDom(): { open: boolean; title: string; status: string[]; rows: { label: string; choices: string[]; on: string }[]; stops: string[]; contents: boolean; fuel: string | null } {
    return {
      open: this.isOpen(),
      title: this.title.textContent ?? '',
      status: [...this.status.children].map((c) => c.textContent ?? ''),
      rows: this.rows.map((r) => ({
        label: r.label,
        choices: r.buttons.map((b) => b.textContent ?? ''),
        on: r.buttons.find((b) => b.classList.contains('on'))?.textContent ?? '',
      })),
      stops: this.stops.map((b) => b.textContent ?? ''),
      contents: this.contents,
      fuel: this.fuel?.textContent ?? null,
    };
  }

  /** The status lines, rewritten in place: a line is added or dropped only when their count changes. */
  private drawStatus(lines: readonly ScreenLine[]): void {
    const box = this.status;
    while (box.children.length > lines.length) box.lastElementChild!.remove();
    while (box.children.length < lines.length) el('div', 'ps-line', box);
    for (let i = 0; i < lines.length; i++) {
      const row = box.children[i] as HTMLElement, l = lines[i];
      setClass(row, l.warn ? 'ps-line warn' : 'ps-line');
      setText(row, l.text);
    }
  }

  private build(s: PieceScreenState): void {
    const box = this.rowsEl;
    box.textContent = '';
    this.stops = [];
    this.yard = s.yard ? new YardPanel(box, s.yard, { ...this.icons, commodity: (slot) => this.source.commodity?.(slot) }, {
      ask: (item, n) => {
        const why = this.source.yardAsk?.(item, n) ?? null;
        this.refresh();
        return why;
      },
      cancel: () => {
        this.source.yardCancel?.();
        this.refresh();
      },
      refused: (why) => this.onRefused(why),
    }) : null;
    if (s.stops) {
      el('div', 'bs-label', box, SEND_LABEL);
      const row = el('div', 'bs-row', box);
      this.stops = s.stops.map((t) => {
        const b = el('button', 'bs-btn ps-stop', row, t.name);
        b.type = 'button';
        const y = t.y;
        b.onclick = () => {
          const why = this.source.send(y);
          if (why) this.onRefused(why);
          this.refresh();
        };
        return b;
      });
    }
    this.rows = s.rows.map((r) => {
      el('div', 'bs-label', box, r.label);
      const row = el('div', 'bs-row', box), key = r.key;
      const buttons = r.choices.map((c) => {
        const b = el('button', 'bs-btn', row, c.label);
        b.type = 'button';
        const value = c.value;
        b.onclick = () => {
          this.source.set(key, value);
          this.refresh();
        };
        return b;
      });
      return { label: r.label, buttons };
    });
    this.contents = s.contents;
    if (s.contents) {
      const b = el('button', 'bs-btn ps-contents', box, 'Contents');
      b.type = 'button';
      b.onclick = () => {
        this.source.contents();
        this.close();
      };
    }
    this.fuel = null;
    if (s.fuel) {
      const b = (this.fuel = el('button', 'bs-btn ps-fuel', box, s.fuel === 'load' ? 'Load fuel' : 'Take fuel'));
      b.type = 'button';
      b.onclick = () => {
        const note = this.source.fuel?.() ?? null;
        if (note) this.onRefused(note);
        this.refresh();
      };
    }
  }
}
