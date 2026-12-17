import { BUILD_GROUPS, type BuildGroup, type BuildKind } from '../data/modules';

export type MenuPhase = 'groups' | 'pieces' | 'placing';

/** The build bar's selector: a group row, then the group's pieces, then placing (pure state, no rendering). */
export class BuildMenu {
  phase: MenuPhase = 'groups';
  group = 0;
  piece = 0;
  private lastGroup = 0;
  private readonly lastPiece: number[];

  constructor(private readonly groups: readonly BuildGroup[] = BUILD_GROUPS) {
    this.lastPiece = groups.map(() => 0);
  }

  open(): void {
    this.phase = 'groups';
    this.group = this.lastGroup;
    this.piece = this.lastPiece[this.group];
  }

  /** The wheel in groups/pieces: one step, wrapping. Returns false in placing (the caller turns the ghost). */
  slide(step: number): boolean {
    if (this.phase === 'placing') return false;
    const dir = Math.sign(step);
    if (dir === 0) return true;
    if (this.phase === 'groups') {
      const n = this.groups.length;
      this.group = (this.group + dir + n) % n;
    } else {
      const n = this.groups[this.group].kinds.length;
      this.piece = (this.piece + dir + n) % n;
    }
    return true;
  }

  /** Left click in groups/pieces: true when handled; false in placing (the caller places). */
  click(): boolean {
    if (this.phase === 'groups') {
      this.enterGroup(this.group);
      return true;
    }
    if (this.phase === 'pieces') {
      this.pickPiece(this.piece);
      return true;
    }
    return false;
  }

  /** Right click: 'close' in groups (caller closes build mode), else moves back and returns null. */
  back(): 'close' | null {
    if (this.phase === 'groups') return 'close';
    this.phase = this.phase === 'placing' ? 'pieces' : 'groups';
    return null;
  }

  /** A click on a group cell: goes into that group (pieces phase, its remembered piece). */
  enterGroup(g: number): void {
    if (!Number.isInteger(g) || g < 0 || g >= this.groups.length) return;
    this.group = g;
    this.lastGroup = g;
    this.piece = this.lastPiece[g];
    this.phase = 'pieces';
  }

  /** A click on a piece cell of the current group: chooses it (placing). */
  pickPiece(i: number): void {
    if (!Number.isInteger(i) || i < 0 || i >= this.groups[this.group].kinds.length) return;
    this.piece = i;
    this.lastPiece[this.group] = i;
    this.phase = 'placing';
  }

  /** The piece under the selector or chosen; null in the groups phase. */
  get kind(): BuildKind | null {
    return this.phase === 'groups' ? null : this.groups[this.group].kinds[this.piece];
  }

  /** The ghost should show (pieces or placing). */
  get ghost(): boolean {
    return this.phase !== 'groups';
  }
}

/** What the wheel does while build mode is open: slides the selector, or (placing) turns the ghost. */
export function wheelAction(menu: BuildMenu, step: number): 'slide' | 'turn' {
  return menu.slide(step) ? 'slide' : 'turn';
}

/** What a left click does while build mode is open: chooses (no placing), or (placing) places. */
export function clickAction(menu: BuildMenu): 'choose' | 'place' {
  return menu.click() ? 'choose' : 'place';
}

/** What a right click does while build mode is open: closes it from the groups phase, else steps back. */
export function backAction(menu: BuildMenu): 'close' | 'back' {
  return menu.back() === 'close' ? 'close' : 'back';
}

/** R turns the ghost only while placing. */
export function turnKeyTurns(menu: BuildMenu): boolean {
  return menu.phase === 'placing';
}
