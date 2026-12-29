/**
 * Esc is ignored this long after the menu opens: some browsers deliver the Esc that freed the mouse to the page after
 * the lock is lost, and it would close the menu it just opened.
 */
export const ESC_GRACE_MS = 300;

/** A panel the pause menu must not open over. */
export interface OpenCheck {
  isOpen(): boolean;
}

/** The pause menu shows when the mouse was freed in play, unless the menu layer already shows something or a panel is open. */
export function wantsPauseMenu(menuShown: boolean, panels: readonly OpenCheck[]): boolean {
  return !menuShown && !panels.some((p) => p.isOpen());
}

/**
 * The pause menu (back and landing design, 1): Resume, or Save and leave. It draws into the page's menu layer
 * (`#menu`, which dims the view). Resume, Esc after ESC_GRACE_MS, or a click on the dimmed view round it resume.
 */
export class PauseMenu {
  onResume: () => void = () => {};
  onLeave: () => void = () => {};
  /** Opens the ground survey you have of this world (survey design); null without one. */
  survey: () => (() => void) | null = () => null;
  /** Other choices in place of the usual ones, as in the simulator; null for those. */
  own: () => { name: string; go: () => void }[] | null = () => null;
  private shown = false;
  private openedAt = -Infinity;
  private readonly unbind: () => void;

  constructor(private readonly root: HTMLElement, private readonly now: () => number = () => performance.now()) {
    const key = (e: KeyboardEvent) => {
      if (!this.shown || e.code !== 'Escape' || this.now() - this.openedAt < ESC_GRACE_MS) return;
      e.preventDefault();
      this.resume();
    };
    const backdrop = (e: MouseEvent) => {
      if (this.shown && e.target === this.root) this.resume();
    };
    window.addEventListener('keydown', key);
    root.addEventListener('mousedown', backdrop);
    this.unbind = () => {
      window.removeEventListener('keydown', key);
      root.removeEventListener('mousedown', backdrop);
    };
  }

  isOpen(): boolean {
    return this.shown;
  }

  open(): void {
    const own = this.own(), survey = own ? null : this.survey();
    this.root.innerHTML = `<div class="panel pause"><h2>Paused</h2>
      <div class="list"><button type="button" data-resume><b>Resume</b></button>${survey ? '<button type="button" data-survey><b>Ground survey</b></button>' : ''}<button type="button" data-leave><b>Save and leave</b></button></div></div>`;
    this.root.hidden = false;
    this.shown = true;
    this.openedAt = this.now();
    this.root.querySelector<HTMLButtonElement>('[data-resume]')!.onclick = () => this.resume();
    this.root.querySelector<HTMLButtonElement>('[data-leave]')!.onclick = () => this.leave();
    if (own) {
      const list = this.root.querySelector('.list')!;
      this.root.querySelector('[data-leave]')!.remove();
      for (const c of own) {
        const b = list.appendChild(document.createElement('button'));
        b.type = 'button';
        b.innerHTML = '<b></b>';
        b.firstElementChild!.textContent = c.name;
        b.onclick = () => {
          this.close();
          c.go();
        };
      }
    }
    if (survey) this.root.querySelector<HTMLButtonElement>('[data-survey]')!.onclick = () => {
      this.close();
      survey();
    };
  }

  /** Hides the menu without telling anyone (a start, a stop or a run over closes it). */
  close(): void {
    if (!this.shown) return;
    this.shown = false;
    this.root.hidden = true;
    this.root.innerHTML = '';
  }

  dispose(): void {
    this.close();
    this.unbind();
  }

  private resume(): void {
    this.close();
    this.onResume();
  }

  private leave(): void {
    this.close();
    this.onLeave();
  }
}
