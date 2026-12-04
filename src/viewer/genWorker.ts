import { planetToBlob } from '../blob/planetBlob';
import type { PlanetTypeId } from '../data/planetTypes';
import { generatePlanet } from '../planetgen/generate';

export interface GenRequest {
  seed: number;
  typeId?: PlanetTypeId;
}

export type GenMessage =
  | { kind: 'progress'; done: number; total: number }
  | { kind: 'done'; id: string; bytes: Uint8Array }
  | { kind: 'error'; message: string };

const post = (m: GenMessage, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

/** Generates and encodes a planet off the main thread, so the viewer stays responsive. */
self.onmessage = async (e: MessageEvent<GenRequest>) => {
  try {
    const p = generatePlanet(e.data.seed, e.data.typeId, { onProgress: (done, total) => post({ kind: 'progress', done, total }) });
    const bytes = await planetToBlob(p);
    post({ kind: 'done', id: p.meta.id, bytes }, [bytes.buffer as ArrayBuffer]);
  } catch (err) {
    post({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
