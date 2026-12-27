import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import { BlockGrids } from '../voxel/blocks';
import { BlockDamage } from '../voxel/damage';
import { laterSave, type LaterSave, type SaveTarget } from '../voxel/laterSave';
import { SaveQueue } from '../voxel/saveQueue';
import { DigStore } from '../voxel/store';
import { beforeOffice, beforeShips, decodeGround, decodeJourney, type GroundRecord, type JourneyRecord } from './journey';

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** What the journey has on a planet. */
export interface LoadedGround {
  blocks: BlockGrids;
  damage: BlockDamage;
  ground: GroundRecord | null;
  /** A ground was saved but could not be read; its bytes are set aside, never written over. */
  corrupt: boolean;
}

/** The journey as saved: `corrupt` when its bytes made no sense (they are set aside), `unread` when the store failed. */
export interface LoadedJourney { journey: JourneyRecord | null; corrupt: boolean; unread: boolean }

/**
 * The game page's saves (flight design, part 2): one journey, and each planet's ground with every base on it. Block
 * grids go through a SaveQueue, block damage and the records through laterSave; the journey and the ground it is on are
 * always written together, as things move between them. `onNoSave` hears of a missing or failing store.
 */
export class GameSaves {
  onNoSave: () => void = () => {};
  private readonly grids: SaveQueue;
  private readonly damage: LaterSave<BlockDamage>;
  private readonly records: LaterSave<{ planetId: string | null; journey: Uint8Array; ground: Uint8Array | null }>;
  /** The open planet's saved damage could not be read: it is not saved, so an empty one never overwrites it. */
  private damageUnread = false;
  /** The store failed reading the journey or a ground: nothing is written over what it may hold. */
  private unread = false;
  /** The id the open planet's digs are kept under; empty until one is loaded, and nothing is written then. */
  private run = '';

  constructor(readonly store: Promise<DigStore | null>) {
    const noSave = () => this.onNoSave();
    this.grids = new SaveQueue(store, {
      delayMs: T.voxel.saveDelayMs,
      maxWaitMs: T.voxel.saveMaxWaitMs,
      onNoSave: (err) => {
        if (err) console.warn(`Could not save digs: ${errText(err)}`);
        noSave();
      },
    });
    this.damage = laterSave<BlockDamage>(store, 'block damage', (ds, id, version, d) => ds.saveDamage(id, version, d), noSave);
    this.records = laterSave(store, 'the journey', (ds, _id, _version, r) => ds.saveJourney(r.journey, r.planetId, r.ground), noSave);
  }

  async loadJourney(): Promise<LoadedJourney> {
    const ds = await this.store;
    this.unread = false;
    if (!ds) return { journey: null, corrupt: false, unread: false };
    try {
      await this.records.flush();
      const bytes = await ds.loadRecord(DigStore.JOURNEY);
      if (!bytes) return { journey: null, corrupt: false, unread: false };
      try {
        const journey = decodeJourney(bytes);
        if (beforeShips(bytes)) await ds.keepCopy('before-ships');
        if (beforeOffice(bytes)) await ds.keepCopy('before-office');
        return { journey, corrupt: false, unread: false };
      } catch (err) {
        console.warn(errText(err));
        await ds.setAside(DigStore.JOURNEY);
        return { journey: null, corrupt: true, unread: false };
      }
    } catch (err) {
      console.warn(`Could not load the journey: ${errText(err)}`);
      this.unread = true;
      return { journey: null, corrupt: false, unread: true };
    }
  }

  /** A planet's ground, for the map; null for one with none, or that does not read. */
  async ground(planetId: string): Promise<GroundRecord | null> {
    const ds = await this.store;
    if (!ds) return null;
    try {
      await this.records.flush();
      const bytes = await ds.loadRecord(DigStore.groundKey(planetId));
      return bytes ? decodeGround(bytes) : null;
    } catch (err) {
      console.warn(`Could not read the ground of ${planetId}: ${errText(err)}`);
      return null;
    }
  }

  /** Reads planet `p`'s digs, damage and ground, after any write still landing. Every later dig goes there. */
  async load(p: PlanetData): Promise<LoadedGround> {
    const out: LoadedGround = { blocks: new BlockGrids(), damage: new BlockDamage(), ground: null, corrupt: false };
    this.damageUnread = false;
    const id = (this.run = DigStore.groundId(p.meta.id)), version = p.meta.generatorVersion;
    const ds = await this.store;
    if (!ds) return out;
    try {
      await this.grids.drain();
      const r = await ds.load(id, version);
      for (const k of r.grids.keys()) out.blocks.put(k, r.grids.chunk(k)!);
      if (r.corrupt.length) console.warn(`Skipped ${r.corrupt.length} damaged saved dig chunks: ${r.corrupt.join(', ')}`);
      if (r.stale) console.warn(`${r.stale} dug chunks saved under an older version of this planet are set aside.`);
    } catch (err) {
      console.warn(`Could not load saved digs: ${errText(err)}`);
    }
    try {
      await this.damage.flush();
      out.damage = await ds.loadDamage(id, version);
    } catch (err) {
      console.warn(`Could not load block damage: ${errText(err)}`);
      this.damageUnread = true;
    }
    const key = DigStore.groundKey(p.meta.id);
    let bytes: Uint8Array | undefined;
    try {
      await this.records.flush();
      bytes = await ds.loadRecord(key);
    } catch (err) {
      console.warn(`Could not load the ground: ${errText(err)}`);
      this.unread = true;
      throw new Error('its saved ground could not be read from this browser');
    }
    if (!bytes) return out;
    try {
      out.ground = decodeGround(bytes);
    } catch (err) {
      console.warn(errText(err));
      await ds.setAside(key);
      out.corrupt = true;
    }
    return out;
  }

  private target(p: PlanetData): SaveTarget {
    return { meta: { id: this.run, generatorVersion: p.meta.generatorVersion } };
  }

  queueGrids(p: PlanetData, blocks: BlockGrids, keys: string[]): void {
    if (this.run) this.grids.queue(this.run, p.meta.generatorVersion, blocks, keys);
  }

  queueDamage(p: PlanetData, damage: BlockDamage): void {
    if (this.run && !this.damageUnread) this.damage.queue(this.target(p), damage);
  }

  /** Writes the journey, and the ground of the planet it is on, now (after earlier writes); never over what could not be read. */
  save(journey: Uint8Array, planetId: string | null, ground: Uint8Array | null): void {
    if (this.unread) return;
    this.records.queue({ meta: { id: 'journey', generatorVersion: 0 } }, { journey, planetId, ground });
    void this.records.flush();
  }

  /** Forgets the journey, once every write has landed. */
  async clear(): Promise<void> {
    await this.flush();
    this.run = '';
    await (await this.store)?.clearJourney();
  }

  /** Writes everything waiting; resolves when every write has landed. */
  async flush(): Promise<void> {
    await Promise.all([this.grids.flush(), this.damage.flush(), this.records.flush()]);
  }
}
