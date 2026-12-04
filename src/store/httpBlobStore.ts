import { checkId, type BlobInfo, type BlobStore } from './blobStore';

/**
 * Talks to a blob API: GET {base} lists, GET {base}/{id} fetches, PUT {base}/{id} stores.
 * The dev server provides this API from ./planets; a cloud backend can provide the same routes later.
 */
export class HttpBlobStore implements BlobStore {
  constructor(private base: string, private fetchFn: typeof fetch = (...a) => fetch(...a)) {}

  async list(): Promise<BlobInfo[]> {
    const res = await this.fetchFn(this.base);
    if (!res.ok) throw new Error(`Listing blobs failed: ${res.status}`);
    return (await res.json()) as BlobInfo[];
  }

  async get(id: string): Promise<Uint8Array | null> {
    checkId(id);
    const res = await this.fetchFn(`${this.base}/${id}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Fetching blob ${id} failed: ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }

  async put(id: string, bytes: Uint8Array): Promise<void> {
    checkId(id);
    const res = await this.fetchFn(`${this.base}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: bytes as BodyInit,
    });
    if (!res.ok) throw new Error(`Storing blob ${id} failed: ${res.status}`);
  }
}
