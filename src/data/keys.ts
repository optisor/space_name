/** Every key binding of the game, by action (on-foot design, 4.2 to 4.5). */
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
  laser: ['Digit1'],
  charge: ['Digit2'],
  place3: ['Digit3'], place4: ['Digit4'], place5: ['Digit5'], place6: ['Digit6'], place7: ['Digit7'], place8: ['Digit8'], place9: ['Digit9'],
} as const;

export type Action = keyof typeof KEYS;

/** The action a key code is bound to, or null. */
export function keyAction(code: string): Action | null {
  for (const [a, codes] of Object.entries(KEYS)) if ((codes as readonly string[]).includes(code)) return a as Action;
  return null;
}
