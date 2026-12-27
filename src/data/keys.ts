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
  hands: ['KeyQ'],
  swap: ['KeyR'],
  pickup: ['KeyF'],
  wipe: ['KeyZ'],
  lights: ['KeyL'],
  mule: ['KeyG'],
  muleJump: ['KeyJ'],
  unfocus: ['Escape'],
  build: ['KeyB'],
  remove: ['KeyX'],
  move: ['KeyM'],
  autoFast: ['KeyP'],
  autoSave: ['KeyO'],
} as const;

export type Action = keyof typeof KEYS;

/** The action a key code is bound to, or null. */
export function keyAction(code: string): Action | null {
  for (const [a, codes] of Object.entries(KEYS)) if ((codes as readonly string[]).includes(code)) return a as Action;
  return null;
}

/** The mothership's own keys, while she is flown (space flight design). */
export const SPACE_KEYS = {
  engine: ['KeyW'],
  back: ['KeyS'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  up: ['Space'],
  down: ['KeyC'],
  noseUp: ['ArrowUp'],
  noseDown: ['ArrowDown'],
  noseLeft: ['KeyA'],
  noseRight: ['KeyD'],
  rollLeft: ['KeyQ'],
  rollRight: ['KeyE'],
  flip: ['KeyF'],
  target: ['Tab'],
  outside: ['KeyV'],
  time: ['KeyT'],
  tug: ['KeyG'],
  goBack: ['KeyR'],
  autoFast: ['KeyP'],
  autoSave: ['KeyO'],
  help: ['KeyH'],
} as const;

export type SpaceAction = keyof typeof SPACE_KEYS;

export function spaceAction(code: string): SpaceAction | null {
  for (const [a, codes] of Object.entries(SPACE_KEYS)) if ((codes as readonly string[]).includes(code)) return a as SpaceAction;
  return null;
}
