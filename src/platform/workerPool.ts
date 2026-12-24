/** The part of a `Worker` the pool uses. */
export interface PoolWorker<Job, Result> {
  onmessage: ((event: MessageEvent<Result>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
  postMessage(job: Job): void
  terminate(): void
}

interface Ticket<Job, Result> {
  job: Job
  resolve: (result: Result) => void
  reject: (reason: Error) => void
}

/** Runs jobs in order over a few workers, started on demand and closed as soon as the queue runs dry. */
export class WorkerPool<Job, Result> {
  private readonly queue: Ticket<Job, Result>[] = []
  private running = 0

  constructor(
    private readonly hire: () => PoolWorker<Job, Result>,
    private readonly size: number,
  ) {}

  run(job: Job): Promise<Result> {
    return new Promise((resolve, reject) => {
      this.queue.push({ job, resolve, reject })
      if (this.running < this.size) this.start()
    })
  }

  private start(): void {
    this.running++
    let worker: PoolWorker<Job, Result>
    try {
      worker = this.hire()
    } catch (error) {
      this.running--
      this.queue.shift()?.reject(new Error('Could not start a worker', { cause: error }))
      return
    }
    const next = () => {
      const ticket = this.queue.shift()
      if (!ticket) {
        worker.terminate()
        this.running--
        return
      }
      worker.onmessage = ({ data }) => {
        ticket.resolve(data)
        next()
      }
      worker.onerror = (event) => {
        ticket.reject(new Error('Worker failed', { cause: event }))
        // A worker whose script failed to load never answers again, so it is replaced.
        worker.terminate()
        this.running--
        if (this.queue.length > 0) this.start()
      }
      worker.postMessage(ticket.job)
    }
    next()
  }
}
