import { describe, expect, it } from 'vitest';
import type { Action } from '../../src/data/keys';
import { moveInput } from '../../src/game/input';

const held = (...a: Action[]) => new Set<Action>(a);

describe('moveInput', () => {
  it('reads the four directions', () => {
    expect(moveInput(held('forward'), 0)).toMatchObject({ forward: 1, strafe: 0 });
    expect(moveInput(held('back'), 0)).toMatchObject({ forward: -1, strafe: 0 });
    expect(moveInput(held('left'), 0)).toMatchObject({ forward: 0, strafe: -1 });
    expect(moveInput(held('right'), 0)).toMatchObject({ forward: 0, strafe: 1 });
  });

  it('cancels both keys of a pair', () => {
    expect(moveInput(held('forward', 'back', 'left', 'right'), 0)).toMatchObject({ forward: 0, strafe: 0 });
  });

  it('reads run and jump and passes the yaw through', () => {
    const m = moveInput(held('forward', 'run', 'jump'), 1.25);
    expect(m).toEqual({ forward: 1, strafe: 0, run: true, jump: true, yaw: 1.25 });
    expect(moveInput(held(), 0)).toEqual({ forward: 0, strafe: 0, run: false, jump: false, yaw: 0 });
  });
});
