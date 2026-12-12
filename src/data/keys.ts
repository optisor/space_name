/** Every key binding of the game, by action (on-foot design, 4.2 to 4.4; gear design, 7). */
export const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  board: ['KeyE'],
  camera: ['KeyV'],
  backpack: ['Tab'],
  debug: ['Backquote'],
  slot1: ['Digit1'], slot2: ['Digit2'], slot3: ['Digit3'], slot4: ['Digit4'],
  swap: ['KeyR'],
  pickup: ['KeyF'],
  mule: ['KeyG'],
  unfocus: ['Escape'],
} as const;

export type Action = keyof typeof KEYS;

/** The action a key code is bound to, or null. */
export function keyAction(code: string): Action | null {
  for (const [a, codes] of Object.entries(KEYS)) if ((codes as readonly string[]).includes(code)) return a as Action;
  return null;
}
