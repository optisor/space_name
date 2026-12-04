import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkId, type BlobInfo, type BlobStore } from './blobStore';

const EXT = '.planet';

/** Blobs as `<dir>/<id>.planet` files. Used by the command line, the dev server and tests. */
export class NodeFileStore implements BlobStore {
  constructor(private dir: string) {}

  async list(): Promise<BlobInfo[]> {
    let names: string[];
    try {
      names = await readdir(this.dir);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw err;
    }
    const out: BlobInfo[] = [];
    for (const name of names) {
      if (!name.endsWith(EXT)) continue;
      const id = name.slice(0, -EXT.length);
      try {
        checkId(id);
      } catch {
        continue;
      }
      const s = await stat(join(this.dir, name));
      out.push({ id, size: s.size, modified: s.mtime.toISOString() });
    }
    return out.sort((a, b) => b.modified.localeCompare(a.modified));
  }

  async get(id: string): Promise<Uint8Array | null> {
    checkId(id);
    try {
      return new Uint8Array(await readFile(join(this.dir, id + EXT)));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw err;
    }
  }

  async put(id: string, bytes: Uint8Array): Promise<void> {
    checkId(id);
    await mkdir(this.dir, { recursive: true });
    // Write to a temporary file first so a crash never leaves half a blob behind.
    const tmp = join(this.dir, `${id}${EXT}.tmp`);
    await writeFile(tmp, bytes);
    await rename(tmp, join(this.dir, id + EXT));
  }
}
