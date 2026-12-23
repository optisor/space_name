import { RECIPES, RECIPE_IDS, type RecipeId } from '../data/recipes';
import { TUNING as T } from '../data/tuning';
import { material } from '../geology/materials';
import { BuilderUnit, canMake, held, type JobOut } from './builderUnit';
import type { Cargo } from './cargo';
import { el, hex, setTitle } from './dom';
import type { BlockIcons } from './itemIcons';
import type { ScreenLine } from './screens';

export interface BuilderCard {
  recipe: RecipeId;
  output: number;
  count: number;
  seconds: number;
  /** Each block material it takes, and how many the sources hold. */
  inputs: { material: number; have: number }[];
  canMake: number;
  /** Where jobs queued from this card send their blocks: its Tray / Belt switch (conveyor belts, 10). */
  out: JobOut;
}

export interface BuilderScreenState {
  cards: BuilderCard[];
  job: { recipe: RecipeId; share: number } | null;
  queue: RecipeId[];
  /** Each queued job's way out, as `queue`: a Belt job's picture has an arrow badge. */
  outs: JobOut[];
  /** The job under way sends its block to the belt. */
  jobToBelt: boolean;
  tray: Record<RecipeId, number>;
  /** Finished blocks waiting for the arm to put them on a belt (the outbox). */
  toBelt: number;
  /** What Take all would hand back: the tray, and with no job queued what the arm brought. */
  takeable: number;
  /** Jobs are queued but none could start: their inputs are not at hand. */
  waiting: boolean;
  /** The builder's arm is bringing it a block (machine arms design, 2). */
  fetching: boolean;
  /** The names of what it waits for that no store joined to it has; empty when that is not why. */
  none: string[];
  /** The base network, as the hatch screens show it. */
  network: ScreenLine[];
}

/**
 * What the builder screen shows now (base part 1b, 3), whether its arm is fetching a block, and each card's Tray / Belt
 * switch (`outs`, the session's; where unset, Belt when a belt leads from the builder to a store, else Tray).
 */
export function builderScreenState(
  u: BuilderUnit, sources: readonly Cargo[], network: ScreenLine[], fetching = false, outs: Readonly<Partial<Record<RecipeId, JobOut>>> = {}, missing: readonly number[] | null = null,
): BuilderScreenState {
  const way = (out: JobOut | undefined): JobOut => (u.goesOut(out) ? 'belt' : 'tray');
  let toBelt = 0;
  for (const st of u.outbox.put.stacks) toBelt += st.count;
  return {
    cards: RECIPE_IDS.map((r) => {
      const rc = RECIPES[r];
      return {
        recipe: r, output: rc.output, count: rc.count, seconds: rc.seconds,
        inputs: rc.takes.map((m) => ({ material: m, have: held(m, sources) })), canMake: canMake(r, sources), out: way(outs[r]),
      };
    }),
    job: u.job ? { recipe: u.job.recipe, share: 1 - u.job.left / RECIPES[u.job.recipe].seconds } : null,
    queue: [...u.queue],
    outs: u.out.map(way),
    jobToBelt: !!u.job && u.goesOut(u.job.out),
    tray: { ...u.tray },
    toBelt,
    takeable: u.takeable(),
    waiting: !u.job && u.queue.length > 0,
    fetching,
    none: (missing ?? []).map((m) => material(m).name.toLowerCase()),
    network,
  };
}

/** What Take all says once it has moved `took` blocks and `left` remain to take (none when nothing was there). */
export function takeAllText(took: number, left: number): { text: string; warn: boolean } | null {
  if (left > 0) return { text: took ? `Took ${took} blocks; no room for the rest` : 'No belt or mule near with room for the blocks', warn: true };
  return took ? { text: `Took ${took} blocks`, warn: false } : null;
}

/**
 * "25% · 2 waiting" (the job's block is shown as a picture beside it), "Arm fetching blocks · 2 queued" (its arm brings
 * them), "Waiting for blocks · 2 queued" or, with none in any store joined to it, "No sand, regolith or sandstone in any store · 2 queued", "Idle"; then " · 3 to belt" while finished blocks wait for the belt.
 */
export function statusText(s: BuilderScreenState): string {
  const belt = s.toBelt > 0 ? ` · ${s.toBelt} to belt` : '';
  if (s.job) return `${Math.round(s.job.share * 100)}%${s.queue.length ? ` · ${s.queue.length} waiting` : ''}${belt}`;
  if (s.waiting) return `${s.fetching ? 'Arm fetching blocks' : s.none.length ? `No ${s.none.join(', ').replace(/, ([^,]*)$/, ' or $1')} in any store` : 'Waiting for blocks'} · ${s.queue.length} queued${belt}`;
  return `Idle${belt}`;
}

/**
 * What a redraw depends on: everything shown except the job's progress and the base network's lines, which are
 * updated in place (the stores change every network step).
 */
export function structureKey(s: BuilderScreenState): string {
  return JSON.stringify({ ...s, job: s.job ? s.job.recipe : null, network: null });
}

/** What the screen asks the session to do. */
export interface BuilderSource {
  view(): BuilderScreenState | null;
  make(r: RecipeId, n: number | 'all'): void;
  takeAll(): void;
  clear(): void;
  /** A card's Tray / Belt switch set. */
  setOut(r: RecipeId, out: JobOut): void;
  /** A click on queued job i's picture: it goes the other way. */
  flip(i: number): void;
}

/**
 * The builder unit's screen (base part 1b, 3): the three recipe cards as block pictures, the queue and the tray as
 * pictures, the buttons, the status line and the base network. Opening frees the mouse; Esc or clicking the view closes.
 * Rebuilt only when what it shows changed.
 */
export class BuilderScreen {
  onClose: () => void = () => {};
  private readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private key = '';
  private statusText: HTMLElement | null = null;
  private net: HTMLElement | null = null;
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly icons: BlockIcons, private readonly source: BuilderSource) {
    const r = (this.root = el('div', 'builder-screen', parent));
    r.hidden = true;
    el('div', 'bs-title', r, 'BUILDER UNIT');
    this.body = el('div', 'bs-body', r);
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
    this.root.hidden = false;
    this.key = '';
    if (document.pointerLockElement) document.exitPointerLock();
    this.refresh();
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.onClose();
  }

  /** Redraws when anything shown changed; the session calls it at the HUD's rate while open. */
  refresh(): void {
    if (!this.isOpen()) return;
    const s = this.source.view();
    if (!s) {
      this.close();
      return;
    }
    const k = structureKey(s);
    if (k !== this.key) {
      this.key = k;
      this.draw(s);
    }
    if (this.statusText) this.statusText.textContent = statusText(s);
    if (this.net) this.drawNet(this.net, s);
  }

  /** The base network's lines, rewritten in place: a line is added or dropped only when their count changes. */
  private drawNet(net: HTMLElement, s: BuilderScreenState): void {
    while (net.children.length > s.network.length) net.lastElementChild!.remove();
    while (net.children.length < s.network.length) el('div', 'bs-line', net);
    s.network.forEach((l, i) => {
      const row = net.children[i] as HTMLElement, cls = l.warn ? 'bs-line warn' : 'bs-line';
      if (row.className !== cls) row.className = cls;
      if (row.textContent !== l.text) row.textContent = l.text;
    });
  }

  dispose(): void {
    this.unbind();
    this.root.remove();
  }

  /** A block's picture, or its colour where no picture could be drawn; its name in the tooltip. */
  private pic(parent: HTMLElement, m: number, cls: string, count?: number): HTMLElement {
    const box = el('span', `bs-pic ${cls}`, parent);
    setTitle(box, material(m).name);
    const src = this.icons[m];
    if (src) {
      const img = el('img', '', box);
      img.alt = '';
      img.src = src;
    } else box.style.background = hex(material(m).color);
    if (count !== undefined) el('span', 'bs-count', box, String(count));
    return box;
  }

  /** A Belt job's arrow badge on its picture. */
  private badge(pic: HTMLElement, belt: boolean): void {
    if (belt) el('span', 'bs-badge', pic, '⟶');
  }

  private button(parent: HTMLElement, text: string, on: () => void, disabled = false): void {
    const b = el('button', 'bs-btn', parent, text);
    b.type = 'button';
    b.disabled = disabled;
    b.onclick = on;
  }

  private draw(s: BuilderScreenState): void {
    const b = this.body;
    b.textContent = '';
    const cards = el('div', 'bs-cards', b);
    for (const c of s.cards) {
      const card = el('div', 'bs-card', cards);
      this.pic(card, c.output, 'bs-out');
      el('div', 'bs-time', card, `${c.seconds} s · ${c.count} →1`);
      const ins = el('div', 'bs-ins', card);
      for (const i of c.inputs) this.pic(ins, i.material, i.have > 0 ? 'bs-in' : 'bs-in bs-none', i.have);
      const tog = el('div', 'bs-row bs-tog', card);
      for (const [out, text] of [['tray', 'Tray'], ['belt', 'Belt ⟶']] as const) {
        const b = el('button', c.out === out ? 'bs-btn on' : 'bs-btn', tog, text);
        b.type = 'button';
        setTitle(b, out === 'tray' ? 'Jobs queued from here go to the tray' : 'Jobs queued from here go out by belt');
        b.onclick = () => this.source.setOut(c.recipe, out === 'tray' ? 'keep' : 'belt');
      }
      const row = el('div', 'bs-row', card);
      this.button(row, 'Make 1', () => this.source.make(c.recipe, 1));
      this.button(row, 'Make 10', () => this.source.make(c.recipe, 10));
      this.button(row, `Make all (${c.canMake})`, () => this.source.make(c.recipe, 'all'), c.canMake === 0);
    }
    const side = el('div', 'bs-side', b);
    const status = el('div', 'bs-status', side);
    if (s.job) this.pic(status, RECIPES[s.job.recipe].output, 'bs-making');
    this.statusText = el('span', '', status, statusText(s));
    const queue = el('div', 'bs-queue', side);
    if (s.job) this.badge(this.pic(queue, RECIPES[s.job.recipe].output, 'bs-job'), s.jobToBelt);
    const shown = T.base.builder.queueShown;
    s.queue.slice(0, shown).forEach((r, i) => {
      const p = this.pic(queue, RECIPES[r].output, 'bs-q bs-flip');
      this.badge(p, s.outs[i] === 'belt');
      setTitle(p, `${material(RECIPES[r].output).name}: ${s.outs[i] === 'belt' ? 'out by belt' : 'to the tray'} (click to change)`);
      p.onclick = () => this.source.flip(i);
    });
    if (s.queue.length > shown) el('span', 'bs-more', queue, `+${s.queue.length - shown}`);
    this.button(side, 'Clear queue', () => this.source.clear(), s.queue.length === 0);
    el('div', 'bs-label', side, 'Tray');
    const tray = el('div', 'bs-tray', side);
    for (const r of RECIPE_IDS) if (s.tray[r] > 0) this.pic(tray, RECIPES[r].output, 'bs-in', s.tray[r]);
    this.button(side, 'Take all', () => this.source.takeAll(), s.takeable === 0);
    this.drawNet((this.net = el('div', 'bs-net', side)), s);
  }
}
