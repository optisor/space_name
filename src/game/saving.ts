import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import { BlockGrids } from '../voxel/blocks';
import { BlockDamage } from '../voxel/damage';
import { laterSave, type LaterSave, type SaveTarget } from '../voxel/laterSave';
import { SaveQueue } from '../voxel/saveQueue';
import { DigStore } from '../voxel/store';
import type { PlayerRecord } from './save';

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** What a planet has saved for the game page. */
export interface LoadedGame {
  blocks: BlockGrids;
  damage: BlockDamage;
  record: PlayerRecord | null;
  /** A player record was saved but could not be read. */
  corrupt: boolean;
  /** The store failed reading the player record (not a decode error): it may hold progress, so it is not saved over. */
  unread: boolean;
}

/**
 * The game page's saves (on-foot design, 4.8): block grids through a SaveQueue, block damage and the player record
 * through laterSave, as the viewer saves its grids and damage. Everything is kept per run, a planet's landing zone
 * (back and landing design, 3). `onNoSave` hears of a missing or failing store.
 */
export class GameSaves {
  onNoSave: () => void = () => {};
  private readonly grids: SaveQueue;
  private readonly damage: LaterSave<BlockDamage>;
  private readonly player: LaterSave<PlayerRecord>;
  /** The open planet's saved damage could not be read: it is not saved, so an empty one never overwrites it. */
  private damageUnread = false;
  /** The same for the open planet's player record. */
  private playerUnread = false;
  /** The open run's id (the planet and a landing zone); empty until a run is loaded, and nothing is written then. */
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
    this.player = laterSave<PlayerRecord>(store, 'the player', (ds, id, _version, r) => ds.savePlayer(id, r), noSave);
  }

  /**
   * Reads the run of planet `p` at landing zone `pad`: its grids, damage and player record, after any write still
   * landing. Every later write goes to this run.
   */
  async load(p: PlanetData, pad: number): Promise<LoadedGame> {
    const out: LoadedGame = { blocks: new BlockGrids(), damage: new BlockDamage(), record: null, corrupt: false, unread: false };
    this.damageUnread = false;
    this.playerUnread = false;
    this.run = DigStore.runId(p.meta.id, pad);
    const ds = await this.store;
    if (!ds) return out;
    const id = this.run, version = p.meta.generatorVersion;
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
    try {
      await this.player.flush();
      const r = await ds.loadPlayer(id, p.meta.landingAreas);
      out.record = r.record;
      out.corrupt = r.corrupt;
    } catch (err) {
      console.warn(`Could not load the player: ${errText(err)}`);
      out.unread = this.playerUnread = true;
    }
    return out;
  }

  /** The open run as laterSave's target: its id with the planet's generator version. */
  private target(p: PlanetData): SaveTarget {
    return { meta: { id: this.run, generatorVersion: p.meta.generatorVersion } };
  }

  queueGrids(p: PlanetData, blocks: BlockGrids, keys: string[]): void {
    if (this.run) this.grids.queue(this.run, p.meta.generatorVersion, blocks, keys);
  }

  queueDamage(p: PlanetData, damage: BlockDamage): void {
    if (this.run && !this.damageUnread) this.damage.queue(this.target(p), damage);
  }

  /** Writes the player record now (after earlier writes); never over a record that could not be read this visit. */
  savePlayer(p: PlanetData, r: PlayerRecord): void {
    if (!this.run || this.playerUnread) return;
    this.player.queue(this.target(p), r);
    void this.player.flush();
  }

  /** Writes everything waiting; resolves when every write has landed. */
  async flush(): Promise<void> {
    await Promise.all([this.grids.flush(), this.damage.flush(), this.player.flush()]);
  }
}
