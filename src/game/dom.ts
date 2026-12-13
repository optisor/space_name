/** Small page helpers shared by the HUD and the equipment screen. */

/** "#3a4360" from 0x3a4360. */
export const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** A new element with a class (and text), appended to `parent` when given. */
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
};

/** Sets text only when it changed (the HUD updates ten times a second). */
export const setText = (e: HTMLElement, t: string): void => {
  if (e.textContent !== t) e.textContent = t;
};

/** Sets a tooltip only when it changed: rewriting it makes an open tooltip flicker. */
export const setTitle = (e: HTMLElement, t: string): void => {
  if (e.title !== t) e.title = t;
};
