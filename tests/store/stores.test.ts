import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { MemoryBlobStore, type BlobStore } from '../../src/store/blobStore';
import { CachedBlobStore, MemoryByteCache } from '../../src/store/cachedBlobStore';
import { createBlobHandler, type MiniRequest, type MiniResponse } from '../../src/store/devBlobPlugin';
import { HttpBlobStore } from '../../src/store/httpBlobStore';
import { NodeFileStore } from '../../src/store/nodeFileStore';

const bytes = (...v: number[]) => new Uint8Array(v);
const dirs: string[] = [];
afterAll(async () => {
  for (const d of dirs) await rm(d, { recursive: true, force: true });
});

/** Routes fetch calls to the dev plugin's handler, so the HTTP store is tested against the real server code. */
function fetchThrough(store: BlobStore): typeof fetch {
  const handler = createBlobHandler(store);
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const body = init?.body ? new Uint8Array(await new Response(init.body).arrayBuffer()) : null;
    const req: MiniRequest = {
      method: init?.method ?? 'GET',
      url: url.pathname,
      async *[Symbol.asyncIterator]() {
        if (body) yield body;
      },
    };
    let status = 200;
    const headers: Record<string, string> = {};
    const result = await new Promise<Response>((resolve) => {
      const res: MiniResponse = {
        set statusCode(s: number) {
          status = s;
        },
        get statusCode() {
          return status;
        },
        setHeader: (k, v) => void (headers[k] = String(v)),
        end: (data?: Uint8Array | string) => resolve(new Response(status === 204 ? null : (data ?? null) as BodyInit | null, { status, headers })),
      };
      handler(req, res, () => resolve(new Response('not handled', { status: 599 })));
    });
    return result;
  }) as typeof fetch;
}

function contract(name: string, make: () => Promise<BlobStore>) {
  describe(`${name} store`, () => {
    it('stores, lists and returns blobs', async () => {
      const s = await make();
      expect(await s.list()).toEqual([]);
      expect(await s.get('moon-1')).toBeNull();
      await s.put('moon-1', bytes(1, 2, 3));
      await s.put('storm-22', bytes(9));
      expect(await s.get('moon-1')).toEqual(bytes(1, 2, 3));
      const list = await s.list();
      expect(list.map((b) => b.id).sort()).toEqual(['moon-1', 'storm-22']);
      expect(list.find((b) => b.id === 'moon-1')?.size).toBe(3);
    });
    it('overwrites a blob with the same id', async () => {
      const s = await make();
      await s.put('moon-1', bytes(1));
      await s.put('moon-1', bytes(2, 2));
      expect(await s.get('moon-1')).toEqual(bytes(2, 2));
    });
    it('rejects ids that are not "type-seed"', async () => {
      const s = await make();
      await expect(s.put('../evil', bytes(1))).rejects.toThrow(/invalid blob id/i);
      await expect(s.get('Moon 1')).rejects.toThrow(/invalid blob id/i);
    });
  });
}

contract('memory', async () => new MemoryBlobStore());
contract('node file', async () => {
  const d = await mkdtemp(join(tmpdir(), 'deepcore-'));
  dirs.push(d);
  return new NodeFileStore(join(d, 'planets'));
});
contract('http', async () => new HttpBlobStore('/api/blobs', fetchThrough(new MemoryBlobStore())));

describe('dev blob handler', () => {
  it('passes other urls on', async () => {
    const handler = createBlobHandler(new MemoryBlobStore());
    let passed = false;
    handler({ method: 'GET', url: '/src/main.ts', async *[Symbol.asyncIterator]() {} }, {} as MiniResponse, () => (passed = true));
    expect(passed).toBe(true);
  });
});

describe('CachedBlobStore', () => {
  it('downloads once, then serves the local copy', async () => {
    const remote = new MemoryBlobStore();
    await remote.put('giant-5', bytes(4, 5));
    let gets = 0;
    const counting: BlobStore = { list: () => remote.list(), put: (i, b) => remote.put(i, b), get: (i) => (gets++, remote.get(i)) };
    const cache = new MemoryByteCache();
    const s = new CachedBlobStore(counting, cache);
    expect(await s.isCached('giant-5')).toBe(false);
    expect(await s.get('giant-5')).toEqual(bytes(4, 5));
    expect(await s.get('giant-5')).toEqual(bytes(4, 5));
    expect(gets).toBe(1);
    expect(await s.isCached('giant-5')).toBe(true);
  });
  it('returns null for blobs that exist nowhere', async () => {
    const s = new CachedBlobStore(new MemoryBlobStore(), new MemoryByteCache());
    expect(await s.get('moon-404')).toBeNull();
  });
  it('writes through to the remote and the cache', async () => {
    const remote = new MemoryBlobStore();
    const s = new CachedBlobStore(remote, new MemoryByteCache());
    await s.put('moon-3', bytes(7));
    expect(await remote.get('moon-3')).toEqual(bytes(7));
    expect(await s.isCached('moon-3')).toBe(true);
  });
});
