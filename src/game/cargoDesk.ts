import { boxAt, cargoHits, hitAt, NEW_UI, type BoxState, type CargoBox, type CargoState, type CargoTile, type CargoUi } from './cargoScreen';
import type { Cargo } from './cargo';
import type { LoadFit, MoveResult } from './equipment';
import type { HoldSend } from './holdSend';
import { formatMass, ofText } from './mass';
import { heldIn, orderItemKey, sameOrderItem, type OrderItem } from './orders';

export type DeskStore = 'hold' | 'backpack' | 'mule';

/** What the cargo screen works on: the session's stores and arms. */
export interface CargoWorld {
  hold(): Cargo;
  /** The worn backpack; null with none. */
  bag(): Cargo | null;
  /** The mule's bed; null while it is not near. */
  mule(): Cargo | null;
  nameOf(item: OrderItem): string;
  /** How many of a store's stack fit in another, or why none. */
  fit(from: DeskStore, stack: number, to: DeskStore): LoadFit;
  move(from: DeskStore, stack: number, to: DeskStore, n: number): boolean;
  /** All of a store's stack goes out onto the heap (throwing away design). */
  throwOut(from: DeskStore, stack: number): MoveResult;
  /** All but what is kept goes into the hold. */
  unload(from: 'backpack' | 'mule'): { moved: number; left: number };
  sending(): HoldSend;
  /** The thing in the port's claw on its way out. */
  outClaw(): OrderItem | null;
  /** Where belts out of the port lead, by name. */
  ways(): string[];
  canGoOut(item: OrderItem): boolean;
  /** Opens the Base stores list. */
  stores(): void;
  changed(): void;
}

const NO_WAY = 'No belt leads away from here';
const HINT = {
  hold: 'Click: move one. Shift-click: all of it. Right-click: throw it out. E: step back.',
  send: 'Click: send one more. Shift-click: all of it. Click what is going out to keep it here.',
};
const things = (n: number): string => (n === 1 ? '1 thing' : `${n} things`);

/** The cargo screen's behaviour (outside cargo screen): what a press does and what is said about it. */
export class CargoDesk {
  readonly ui: CargoUi = NEW_UI();
  /** What was last said, over the hint and the name under the mouse. */
  private said = '';
  private bad = false;
  private saidFor = 0;

  constructor(private readonly w: CargoWorld) {}

  opened(): void {
    Object.assign(this.ui, NEW_UI());
    this.said = '';
  }

  private box(c: Cargo | null, sub: string, dim: string): BoxState {
    if (!c) return { tiles: [], sub: '', dim };
    const tiles: CargoTile[] = [];
    for (const s of c.stacks) if (s.item.kind !== 'item') tiles.push({ key: orderItemKey(s.item), item: s.item, name: this.w.nameOf(s.item), n: s.count, kg: s.kg });
    return { tiles, sub };
  }

  state(): CargoState {
    const w = this.w, hold = w.hold(), bag = w.bag(), mule = w.mule(), send = this.ui.page === 'send', ways = send ? w.ways() : [];
    const out = send ? w.sending().lines.map((l): CargoTile => ({ key: orderItemKey(l.item), item: l.item, name: w.nameOf(l.item), n: l.n, kg: 0 })) : [];
    return {
      kg: hold.kg(), limitKg: hold.limitKg, ways: ways.join(', '),
      boxes: {
        hold: this.box(hold, send ? 'click: send out' : 'click: take out', ''),
        you: this.box(bag, bag ? formatMass(bag.kg()) : '', 'no backpack'),
        mule: this.box(mule, mule ? ofText(mule.kg(), mule.limitKg) : '', 'too far away'),
        out: { tiles: out, sub: ways.length ? `to ${ways.join(', ')}` : '', ...(send && !ways.length ? { dim: 'no belt' } : {}) },
      },
    };
  }

  /** Counts down what was said; a line for the foot of the screen. */
  step(dt: number, s: CargoState): void {
    const ui = this.ui;
    if ((this.saidFor -= dt) <= 0) this.said = '';
    const hit = ui.hot ? cargoHits(s, ui).find((h) => h.id === ui.hot) : undefined;
    if (!hit) ui.hot = null;
    const t = hit?.act.kind === 'tile' ? hit.act.tile : null;
    ui.bad = !!this.said && this.bad;
    if (this.said) ui.note = this.said;
    else if (t) ui.note = `${t.name} × ${t.n}${t.kg ? ` · ${formatMass(t.kg)}` : ''}`;
    else if (ui.page === 'send' && !s.ways) (ui.note = `${NO_WAY}. Start one beside this box, pointing off.`, (ui.bad = true));
    else {
      const stuck = ui.page === 'send' ? this.w.sending().lines.find((l) => !this.w.canGoOut(l.item)) : undefined;
      ui.note = stuck ? `${this.w.nameOf(stuck.item)} waits: nothing the belts lead to takes it now` : HINT[ui.page];
    }
  }

  private say(t: string, bad = false): void {
    this.said = t;
    this.bad = bad;
    this.saidFor = 4;
  }

  /** The mouse is over a point of the screen; whether something there can be pressed. */
  hover(x: number, y: number): boolean {
    this.ui.hot = hitAt(cargoHits(this.state(), this.ui), x, y)?.id ?? null;
    return this.ui.hot !== null;
  }

  wheel(x: number, y: number, step: number): void {
    const b = boxAt(this.state(), this.ui.page, x, y);
    if (b) this.ui.scroll[b.box] = Math.max(0, Math.min(b.most, Math.min(this.ui.scroll[b.box], b.most) + step));
  }

  press(x: number, y: number, all: boolean): void {
    const act = hitAt(cargoHits(this.state(), this.ui), x, y)?.act;
    if (!act) return;
    switch (act.kind) {
      case 'page':
        this.ui.page = act.page;
        this.said = '';
        break;
      case 'stores':
        this.w.stores();
        break;
      case 'unload': {
        const from = act.from === 'you' ? 'backpack' : 'mule';
        if (!(from === 'mule' ? this.w.mule() : this.w.bag())) return this.say(from === 'mule' ? 'The mule is too far away' : 'You wear no backpack', true);
        const r = this.w.unload(from);
        this.say(r.left ? `${things(r.moved)} moved into the hold, no room for ${r.left} more` : r.moved ? `${things(r.moved)} moved into the hold` : 'Nothing to move', !!r.left);
        break;
      }
      case 'cancel':
        this.w.sending().clear();
        this.w.changed();
        this.say('Everything stays here');
        break;
      default:
        this.tile(act.box, act.tile, all);
    }
  }

  /** A right click: all of what is under it is thrown out; of what is going out by belt, none goes. */
  toss(x: number, y: number): void {
    const act = hitAt(cargoHits(this.state(), this.ui), x, y)?.act;
    if (act?.kind !== 'tile') return;
    if (act.box === 'out') return this.tile('out', act.tile, true);
    const from = act.box === 'you' ? 'backpack' : act.box, i = this.stackOf(from, act.tile.item);
    const r: MoveResult = i < 0 ? { ok: false, why: 'Nothing to throw out' } : this.w.throwOut(from, i);
    this.say(r.ok ? `${act.tile.name} × ${act.tile.n} thrown out onto the heap` : r.why, !r.ok);
  }

  private stackOf(from: DeskStore, item: OrderItem): number {
    const c = from === 'hold' ? this.w.hold() : from === 'mule' ? this.w.mule() : this.w.bag();
    return c?.stacks.findIndex((s) => s.item.kind !== 'item' && sameOrderItem(s.item, item)) ?? -1;
  }

  private tile(box: CargoBox, t: CargoTile, all: boolean): void {
    if (box === 'out') {
      const s = this.w.sending();
      if (all) s.cancel(t.item);
      else s.less(t.item);
      this.w.changed();
      return this.say(`${t.name} stays here`);
    }
    if (box === 'hold') return this.ui.page === 'send' ? this.send(t, all) : this.takeOut(t, all);
    const from = box === 'you' ? 'backpack' : 'mule', r = this.shift(from, t.item, 'hold', all ? t.n : 1);
    this.say(r.n ? `${t.name} × ${r.n} into the hold` : r.why, !r.n);
  }

  private send(t: CargoTile, all: boolean): void {
    if (!this.w.ways().length) return this.say(NO_WAY, true);
    const claw = this.w.outClaw(), held = heldIn(this.w.hold(), t.item) + (claw && sameOrderItem(claw, t.item) ? 1 : 0);
    const n = this.w.sending().add(t.item, all ? t.n : 1, held);
    if (n) this.w.changed();
    this.say(n ? `${t.name} × ${n} to go out` : 'All of it is going out already', !n);
  }

  /** To you as far as you can carry it, the rest to the mule. */
  private takeOut(t: CargoTile, all: boolean): void {
    const want = all ? t.n : 1, you = this.w.bag() ? this.shift('hold', t.item, 'backpack', want) : { n: 0, why: 'You wear no backpack' };
    const rest = want - you.n, mule = rest && this.w.mule() ? this.shift('hold', t.item, 'mule', rest) : { n: 0, why: '' };
    const got = [you.n ? `${you.n} to you` : '', mule.n ? `${mule.n} to the mule` : ''].filter(Boolean).join(', ');
    this.say(got ? `${t.name}: ${got}` : mule.why || `${you.why}, and the mule is not near`, !got);
  }

  private shift(from: DeskStore, item: OrderItem, to: DeskStore, n: number): { n: number; why: string } {
    const i = this.stackOf(from, item);
    if (i < 0) return { n: 0, why: 'Nothing to move' };
    const f = this.w.fit(from, i, to);
    if (!f.ok) return { n: 0, why: f.why };
    const k = Math.min(n, f.n);
    return this.w.move(from, i, to, k) ? { n: k, why: '' } : { n: 0, why: 'No room' };
  }
}
