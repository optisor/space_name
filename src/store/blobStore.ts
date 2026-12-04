export interface BlobInfo {
  id: string;
  size: number;
  /** ISO time of the last write. */
  modified: string;
}

/** Where planet blobs live. Local files during development, cloud blob storage later; the game only sees this. */
export interface BlobStore {
  list(): Promise<BlobInfo[]>;
  get(id: string): Promise<Uint8Array | null>;
  put(id: string, bytes: Uint8Array): Promise<void>;
}

/** Blob ids are "<type>-<seed>", which also keeps them safe as file names and URL parts. */
export const BLOB_ID = /^[a-z]+-[0-9]+$/;

export function checkId(id: string): void {
  if (!BLOB_ID.test(id)) throw new Error(`Invalid blob id "${id}" (expected "<type>-<seed>")`);
}

export class MemoryBlobStore implements BlobStore {
  private blobs = new Map<string, { bytes: Uint8Array; modified: string }>();

  async list(): Promise<BlobInfo[]> {
    return [...this.blobs].map(([id, b]) => ({ id, size: b.bytes.length, modified: b.modified }));
  }

  async get(id: string): Promise<Uint8Array | null> {
    checkId(id);
    const b = this.blobs.get(id);
    return b ? b.bytes.slice() : null;
  }

  async put(id: string, bytes: Uint8Array): Promise<void> {
    checkId(id);
    this.blobs.set(id, { bytes: bytes.slice(), modified: new Date().toISOString() });
  }
}
