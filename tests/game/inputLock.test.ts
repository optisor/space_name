// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { Input } from '../../src/game/input';

describe('asking for the mouse again (back and landing design, 1)', () => {
  it('requests the lock, and looks without it when the browser refuses', async () => {
    const el = document.createElement('div');
    const request = vi.fn(() => Promise.reject(new Error('too soon after Esc')));
    Object.assign(el, { requestPointerLock: request });
    const input = new Input(el);
    expect(input.looking()).toBe(false);
    input.lock();
    expect(request).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    await Promise.resolve();
    expect(input.looking()).toBe(true);
    input.dispose();
  });
});
