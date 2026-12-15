import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlockGrids } from '../../src/voxel/blocks';
import { SaveQueue } from '../../src/voxel/saveQueue';
import { DigStore } from '../../src/voxel/store';

type Call = { id: string; keys: string[]; done: () => void; fail: (e: Error) => void };

/** A store whose saves stay open until the test finishes or fails them. */
function fakeStore(): { ds: DigStore; calls: Call[]; running: () => number } {
  const calls: Call[] = [];
  let live = 0, peak = 0;
  const ds = {
    save: (id: string, _v: number, _d: BlockGrids, keys: Iterable<string>) =>
      new Promise<void>((resolve, reject) => {
        live++;
        peak = Math.max(peak, live);
        calls.push({ id, keys: [...keys], done: () => { live--; resolve(); }, fail: (e) => { live--; reject(e); } });
      }),
  } as unknown as DigStore;
  return { ds, calls, running: () => peak };
}
const opts = (onNoSave = vi.fn()) => ({ delayMs: 100, maxWaitMs: 500, retries: 2, onNoSave });
const tick = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

describe('save queue', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('runs flushes one after another', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1']);
    const first = q.flush();
    q.queue('a', 1, d, ['2,2,2']);
    const second = q.flush();
    await tick();
    expect(f.calls.length).toBe(1);
    f.calls[0].done();
    await tick();
    expect(f.calls.length).toBe(2);
    expect(f.calls[1].keys).toEqual(['2,2,2']);
    f.calls[1].done();
    await Promise.all([first, second]);
    expect(f.running()).toBe(1);
  });

  it('puts the keys of a failed write back and writes them again', async () => {
    const f = fakeStore(), onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(f.ds), opts(onNoSave)), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1', '2,2,2']);
    void q.flush();
    await tick();
    f.calls[0].fail(new Error('quota'));
    await tick();
    expect(onNoSave).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(f.calls.length).toBe(2);
    expect(f.calls[1].keys.sort()).toEqual(['1,1,1', '2,2,2']);
    f.calls[1].done();
    await tick();
  });

  it('reports once a write keeps failing', async () => {
    const f = fakeStore(), onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(f.ds), opts(onNoSave)), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1']);
    void q.flush();
    for (let i = 0; i < 3; i++) {
      await vi.advanceTimersByTimeAsync(5000);
      f.calls[i].fail(new Error('closed'));
      await tick();
    }
    expect(onNoSave).toHaveBeenCalledTimes(1);
  });

  it('writes during continuous cutting once the maximum wait passes', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new BlockGrids();
    for (let i = 0; i < 12; i++) {
      q.queue('a', 1, d, [`${i},0,0`]);
      await vi.advanceTimersByTimeAsync(60);
    }
    expect(f.calls.length).toBeGreaterThan(0);
  });

  it('says so when there is no store', async () => {
    const onNoSave = vi.fn(), q = new SaveQueue(Promise.resolve(null), opts(onNoSave));
    q.queue('a', 1, new BlockGrids(), ['1,1,1']);
    await q.flush();
    expect(onNoSave).toHaveBeenCalledTimes(1);
  });

  it('drain waits for grids put back after a failed write, on their backoff', async () => {
    const f = fakeStore(), q = new SaveQueue(Promise.resolve(f.ds), opts()), d = new BlockGrids();
    q.queue('a', 1, d, ['1,1,1']);
    void q.flush();
    await tick();
    let drained = false;
    void q.drain().then(() => (drained = true));
    f.calls[0].fail(new Error('busy'));
    await tick();
    // Not retried at once: the backoff timer holds it.
    expect(f.calls.length).toBe(1);
    expect(drained).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(f.calls.length).toBe(2);
    f.calls[1].done();
    await tick();
    expect(drained).toBe(true);
  });

  it('keeps reporting, not wedged, after onNoSave throws', async () => {
    const onNoSave = vi.fn(() => { throw new Error('ui gone'); });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const q = new SaveQueue(Promise.resolve(null), opts(onNoSave));
    q.queue('a', 1, new BlockGrids(), ['1,1,1']);
    await q.flush();
    q.queue('a', 1, new BlockGrids(), ['2,2,2']);
    await q.flush();
    expect(onNoSave).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
