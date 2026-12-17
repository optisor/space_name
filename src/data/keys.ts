/** Every key binding of the game, by action (on-foot design, 4.2 to 4.4; gear design, 7; equipment design, 4; base design, 5). */
export const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  board: ['KeyE'],
  camera: ['KeyV'],
  equipment: ['Tab'],
  debug: ['Backquote'],
  belt1: ['Digit1'], belt2: ['Digit2'], belt3: ['Digit3'], belt4: ['Digit4'],
  /** The fifth kind on the build strip (storage units design): 1 to 4 are the belt keys, which choose the first four. */
  build5: ['Digit5'],
  /** The sixth, Belt (conveyor belts, 1). */
  build6: ['Digit6'],
  /** Power pole, Battery, Wall lamp and Pole lamp (mines stage 2). */
  build7: ['Digit7'], build8: ['Digit8'], build9: ['Digit9'], build10: ['Digit0'],
  /** Upright belt and Lift (mines stages 3 and 4): the strip labels them "−" and "=". */
  build11: ['Minus'], build12: ['Equal'],
  hands: ['KeyQ'],
  swap: ['KeyR'],
  pickup: ['KeyF'],
  mule: ['KeyG'],
  unfocus: ['Escape'],
  build: ['KeyB'],
  remove: ['KeyX'],
} as const;

export type Action = keyof typeof KEYS;

/** The action a key code is bound to, or null. */
export function keyAction(code: string): Action | null {
  for (const [a, codes] of Object.entries(KEYS)) if ((codes as readonly string[]).includes(code)) return a as Action;
  return null;
}
