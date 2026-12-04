import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { BLOB_ID, type BlobStore } from './blobStore';
import { NodeFileStore } from './nodeFileStore';

/** The parts of Node's request and response the handler uses (kept small so tests can fake them). */
export interface MiniRequest extends AsyncIterable<Uint8Array | string> {
  method?: string;
  url?: string;
}
export interface MiniResponse {
  statusCode: number;
  setHeader(name: string, value: string | number): void;
  end(data?: Uint8Array | string): void;
}

const PREFIX = '/api/blobs';
const MAX_BYTES = 64 * 1024 * 1024;

async function readBody(req: MiniRequest): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of req) {
    const c = typeof chunk === 'string' ? new TextEncoder().encode(chunk) : chunk;
    total += c.length;
    if (total > MAX_BYTES) throw new Error('Blob too large');
    parts.push(c);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function send(res: MiniResponse, status: number, body?: Uint8Array | string, type?: string): void {
  res.statusCode = status;
  if (type) res.setHeader('Content-Type', type);
  res.end(body);
}

/** Connect-style middleware serving GET /api/blobs, GET /api/blobs/:id and PUT /api/blobs/:id. */
export function createBlobHandler(store: BlobStore) {
  return (req: MiniRequest, res: MiniResponse, next: () => void): void => {
    const path = (req.url ?? '').split('?')[0];
    if (path !== PREFIX && !path.startsWith(PREFIX + '/')) return next();
    const id = path.slice(PREFIX.length + 1);
    void (async () => {
      try {
        if (!id) {
          if (req.method !== 'GET') return send(res, 405, 'Method not allowed');
          return send(res, 200, JSON.stringify(await store.list()), 'application/json');
        }
        if (!BLOB_ID.test(id)) return send(res, 400, 'Invalid blob id');
        if (req.method === 'GET') {
          const bytes = await store.get(id);
          return bytes ? send(res, 200, bytes, 'application/octet-stream') : send(res, 404, 'Not found');
        }
        if (req.method === 'PUT') {
          await store.put(id, await readBody(req));
          return send(res, 204);
        }
        send(res, 405, 'Method not allowed');
      } catch (err) {
        console.error('Blob API error:', err);
        send(res, 500, String(err instanceof Error ? err.message : err));
      }
    })();
  };
}

/** Vite dev-server plugin: serves planet blobs from ./planets on disk. */
export function devBlobPlugin(dir = 'planets'): Plugin {
  return {
    name: 'deepcore-dev-blobs',
    configureServer(server) {
      const store = new NodeFileStore(resolve(server.config.root, dir));
      const handler = createBlobHandler(store);
      server.middlewares.use((req, res, next) => handler(req as unknown as MiniRequest, res as unknown as MiniResponse, next));
    },
  };
}
