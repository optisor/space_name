// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ESC_GRACE_MS, PauseMenu, wantsPauseMenu } from '../../src/game/pauseMenu';

describe('the pause menu (back and landing design, 1)', () => {
  let root: HTMLElement, t: number, menu: PauseMenu;
  beforeEach(() => {
    root = document.createElement('div');
    root.hidden = true;
    document.body.appendChild(root);
    t = 1000;
    menu = new PauseMenu(root, () => t);
  });
  afterEach(() => {
    menu.dispose();
    root.remove();
  });
  const esc = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
  const buttons = () => [...root.querySelectorAll('button')].map((b) => b.textContent);

  it('shows Resume and Back to the planets, and nothing while closed', () => {
    expect(root.hidden).toBe(true);
    expect(menu.isOpen()).toBe(false);
    menu.open();
    expect(root.hidden).toBe(false);
    expect(menu.isOpen()).toBe(true);
    expect(buttons()).toEqual(['Resume', 'Back to the planets']);
  });

  it('resumes on Resume and leaves on Back, closing either way', () => {
    const resume = vi.fn(), leave = vi.fn();
    menu.onResume = resume;
    menu.onLeave = leave;
    menu.open();
    root.querySelector<HTMLButtonElement>('[data-resume]')!.click();
    expect(resume).toHaveBeenCalledTimes(1);
    expect(root.hidden).toBe(true);
    menu.open();
    root.querySelector<HTMLButtonElement>('[data-leave]')!.click();
    expect(leave).toHaveBeenCalledTimes(1);
    expect(resume).toHaveBeenCalledTimes(1);
    expect(menu.isOpen()).toBe(false);
  });

  it('ignores the Esc that freed the mouse, then resumes on the next one', () => {
    const resume = vi.fn();
    menu.onResume = resume;
    menu.open();
    t += ESC_GRACE_MS - 1;
    esc();
    expect(menu.isOpen()).toBe(true);
    t += 1;
    esc();
    expect(resume).toHaveBeenCalledTimes(1);
    expect(menu.isOpen()).toBe(false);
    esc();
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('resumes on a click on the dimmed view round it, not on one inside it', () => {
    const resume = vi.fn();
    menu.onResume = resume;
    menu.open();
    root.querySelector('h2')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(resume).not.toHaveBeenCalled();
    root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('closes without a word when play starts or the run ends', () => {
    const resume = vi.fn(), leave = vi.fn();
    menu.onResume = resume;
    menu.onLeave = leave;
    menu.open();
    menu.close();
    expect(root.hidden).toBe(true);
    expect(root.innerHTML).toBe('');
    expect(resume).not.toHaveBeenCalled();
    expect(leave).not.toHaveBeenCalled();
  });

  it('opens only when nothing shows in the menu layer and no panel is open', () => {
    const closed = { isOpen: () => false }, open = { isOpen: () => true };
    expect(wantsPauseMenu(false, [closed, closed])).toBe(true);
    expect(wantsPauseMenu(true, [closed])).toBe(false);
    expect(wantsPauseMenu(false, [closed, open])).toBe(false);
  });
});
