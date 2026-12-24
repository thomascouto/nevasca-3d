import { describe, expect, it } from 'vitest'
import { CHASER_KINDS } from '../src/core/chaser'
import { type PoolWorker, WorkerPool } from '../src/platform/workerPool'
import { Casting } from '../src/render/casting'
import { deliver, modelOf } from '../src/render/characters/library'

class FakeWorker implements PoolWorker<string, string> {
  onmessage: ((event: MessageEvent<string>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  jobs: string[] = []
  isClosed = false

  postMessage(job: string): void {
    this.jobs.push(job)
  }
  terminate(): void {
    this.isClosed = true
  }
  finish(): void {
    this.onmessage?.({ data: `${this.jobs.at(-1)} done` } as MessageEvent<string>)
  }
  fail(): void {
    this.onerror?.({} as ErrorEvent)
  }
}

function crew(size: number) {
  const hired: FakeWorker[] = []
  const pool = new WorkerPool<string, string>(() => {
    const worker = new FakeWorker()
    hired.push(worker)
    return worker
  }, size)
  return { hired, pool }
}

describe('WorkerPool', () => {
  it('spreads jobs over its workers and closes them when done', async () => {
    const { hired, pool } = crew(2)
    const results = ['a', 'b', 'c'].map((job) => pool.run(job))
    expect(hired.map(({ jobs }) => jobs)).toEqual([['a'], ['b']])
    hired[1].finish()
    expect(hired[1].jobs).toEqual(['b', 'c'])
    hired[0].finish()
    hired[1].finish()
    expect(await Promise.all(results)).toEqual(['a done', 'b done', 'c done'])
    expect(hired.every(({ isClosed }) => isClosed)).toBe(true)
  })

  it('rejects a failed job and carries on with a new worker', async () => {
    const { hired, pool } = crew(1)
    const [first, second] = [pool.run('a'), pool.run('b')]
    hired[0].fail()
    await expect(first).rejects.toThrow('Worker failed')
    expect(hired[0].isClosed).toBe(true)
    expect(hired[1].jobs).toEqual(['b'])
    hired[1].finish()
    expect(await second).toBe('b done')
  })

  it('rejects when workers are not available', async () => {
    const pool = new WorkerPool<string, string>(() => {
      throw new Error('blocked')
    }, 2)
    await expect(pool.run('a')).rejects.toThrow('Could not start a worker')
  })
})

describe('casting', () => {
  it('still gets a model when the sculptor fails', async () => {
    await deliver('looseSnowball', () => Promise.reject(new Error('no workers')))
    expect(modelOf('looseSnowball').geometry.getAttribute('position').count).toBeGreaterThan(100)
  })

  it('opens with the hero and the traffic, and gets the chasers ready afterwards', async () => {
    const steps: string[] = []
    const casting = new Casting({
      sculptor: () => Promise.reject(new Error('no workers')),
      compile: async () => void steps.push('compile'),
      enterHero: async () => void steps.push('hero'),
    })
    expect(casting.isOpen).toBe(false)
    expect(casting.progress).toBe(0)
    await casting.opening
    expect(casting.isOpen).toBe(true)
    expect(casting.progress).toBe(1)
    expect(steps[0]).toBe('hero')
    const compiled = steps.length
    await casting.everyone
    expect(steps).toHaveLength(compiled + CHASER_KINDS.length)
  }, 60000)
})
