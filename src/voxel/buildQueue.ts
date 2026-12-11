export interface BuildJob<W> {
  key: string;
  urgent: boolean;
  /** Everyone waiting for this chunk's mesh; one build answers them all. */
  waiters: W[];
}

/**
 * Chunks waiting to be meshed, one job per chunk: urgent jobs (re-meshes after a carve) first, oldest first within
 * each kind. Asking again for a queued chunk joins its job, and an urgent ask moves a normal job up to the urgent ones.
 */
export class BuildQueue<W> {
  private readonly jobs: BuildJob<W>[] = [];

  get length(): number {
    return this.jobs.length;
  }

  add(key: string, urgent: boolean, waiter: W): void {
    const at = this.jobs.findIndex((j) => j.key === key);
    if (at >= 0) {
      const job = this.jobs[at];
      job.waiters.push(waiter);
      if (!urgent || job.urgent) return;
      this.jobs.splice(at, 1);
      job.urgent = true;
      this.insertUrgent(job);
      return;
    }
    const job = { key, urgent, waiters: [waiter] };
    if (urgent) this.insertUrgent(job);
    else this.jobs.push(job);
  }

  /** The next job to build, taken off the queue. */
  next(): BuildJob<W> | undefined {
    return this.jobs.shift();
  }

  /** Takes a chunk's job off the queue; its waiters, or none. */
  drop(key: string): W[] {
    const at = this.jobs.findIndex((j) => j.key === key);
    return at < 0 ? [] : this.jobs.splice(at, 1)[0].waiters;
  }

  /** Empties the queue; every waiter. */
  clear(): W[] {
    return this.jobs.splice(0).flatMap((j) => j.waiters);
  }

  private insertUrgent(job: BuildJob<W>): void {
    let i = 0;
    while (i < this.jobs.length && this.jobs[i].urgent) i++;
    this.jobs.splice(i, 0, job);
  }
}
