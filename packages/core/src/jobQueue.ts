/* ============================================================================
 * Local Async Job Queue (@synadex/core/job-queue)
 * Concurrency-capped background task queue with retry, exponential backoff,
 * cancellation, and progress listeners — zero server dependencies.
 * ============================================================================ */

export type JobStatus = 'pending' | 'running' | 'done' | 'failed' | 'cancelled';

export interface QueueJob<T = unknown> {
  id: string;
  label: string;
  status: JobStatus;
  attempts: number;
  maxRetries: number;
  error?: string;
  result?: T;
  createdAt: number;
}

interface InternalJob {
  meta: QueueJob<unknown>;
  run: (signal: AbortSignal) => Promise<unknown>;
  ctrl: AbortController;
  resolve: (val: unknown) => void;
  reject: (err: unknown) => void;
}

export class LocalJobQueue {
  private readonly items: InternalJob[] = [];
  private active = 0;
  private listeners = new Set<(jobs: QueueJob[]) => void>();
  private seq = 0;

  constructor(private readonly concurrency = 2) {}

  subscribe(fn: (jobs: QueueJob[]) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  snapshot(): QueueJob[] {
    return this.items.map((i) => ({ ...i.meta }));
  }

  enqueue<T>(label: string, run: (signal: AbortSignal) => Promise<T>, maxRetries = 1): Promise<T> {
    const id = `job-${++this.seq}-${Date.now().toString(36)}`;
    return new Promise<T>((resolve, reject) => {
      const ctrl = new AbortController();
      this.items.unshift({
        meta: {
          id,
          label,
          status: 'pending',
          attempts: 0,
          maxRetries,
          createdAt: Date.now()
        },
        run: run as (signal: AbortSignal) => Promise<unknown>,
        ctrl,
        resolve: resolve as (val: unknown) => void,
        reject
      });
      if (this.items.length > 30) this.items.length = 30;
      this.emit();
      this.pump();
    });
  }

  cancel(id: string): void {
    const found = this.items.find((j) => j.meta.id === id);
    if (!found || found.meta.status === 'done' || found.meta.status === 'failed') return;
    found.ctrl.abort();
    found.meta.status = 'cancelled';
    found.reject(new Error('Job cancelled.'));
    this.emit();
  }

  private emit(): void {
    const snap = this.snapshot();
    for (const fn of this.listeners) fn(snap);
  }

  private pump(): void {
    while (this.active < this.concurrency) {
      const next = this.items.find((j) => j.meta.status === 'pending');
      if (!next) break;
      this.active++;
      void this.execJob(next);
    }
  }

  private async execJob(job: InternalJob): Promise<void> {
    job.meta.status = 'running';
    this.emit();
    try {
      while (job.meta.attempts <= job.meta.maxRetries) {
        if (job.ctrl.signal.aborted) {
          throw new Error('Job cancelled.');
        }
        job.meta.attempts++;
        try {
          const result = await job.run(job.ctrl.signal);
          job.meta.status = 'done';
          job.meta.result = result;
          job.resolve(result);
          return;
        } catch (err) {
          if (job.ctrl.signal.aborted || job.meta.attempts > job.meta.maxRetries) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 80 * 2 ** (job.meta.attempts - 1)));
        }
      }
    } catch (err) {
      if (!job.ctrl.signal.aborted) {
        job.meta.status = 'failed';
        job.meta.error = err instanceof Error ? err.message : String(err);
        job.reject(err);
      }
    } finally {
      this.active--;
      this.emit();
      this.pump();
    }
  }
}

export const sharedJobQueue = new LocalJobQueue(2);
