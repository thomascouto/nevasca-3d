import { describe, expect, it, vi } from 'vitest'
import { PlayerInput } from '../src/platform/input'
import { runFrameLoop } from '../src/platform/frameLoop'
import { type KeyValueStore, ScoreBoard } from '../src/platform/scoreBoard'

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = new Map(Object.entries(initial))
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) }
}

describe('ScoreBoard', () => {
  it('ranks times ascending and scores descending, keeping five', () => {
    const board = new ScoreBoard(memoryStore(), () => 1)
    expect(board.submit('slalom', 40)).toBe(1)
    expect(board.submit('slalom', 38)).toBe(1)
    expect(board.submit('slalom', 41)).toBe(3)
    for (const value of [10, 30, 20, 50, 40]) board.submit('free', value)
    expect(board.best('free').map((entry) => entry.value)).toEqual([50, 40, 30, 20, 10])
    expect(board.submit('free', 5)).toBeNull()
    expect(board.best('slalom').map((entry) => entry.value)).toEqual([38, 40, 41])
  })

  it('persists between instances and dates entries with the injected clock', () => {
    const store = memoryStore()
    new ScoreBoard(store, () => 1234).submit('gorge', 90)
    expect(new ScoreBoard(store, () => 0).best('gorge')).toEqual([{ value: 90, at: 1234 }])
  })

  it('survives corrupt data and a store that refuses writes', () => {
    expect(new ScoreBoard(memoryStore({ 'nevasca:recordes': '{oops' }), () => 0).best('free')).toEqual([])
    expect(new ScoreBoard(memoryStore({ 'nevasca:recordes': '{"free":7}' }), () => 0).best('free')).toEqual([])
    const readOnly: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(new ScoreBoard(readOnly, () => 0).submit('free', 10)).toBe(1)
  })
})

describe('PlayerInput', () => {
  const setup = () => {
    const keys = new EventTarget()
    const surface = new EventTarget()
    const onAction = vi.fn()
    const input = new PlayerInput({
      keys,
      surface,
      viewport: () => ({ width: 1000, height: 1000 }),
      isPlaying: () => true,
      onAction,
    })
    const send = (target: EventTarget, type: string, fields: object) =>
      target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields))
    return { input, keys, surface, onAction, send }
  }

  it('maps held keys and releases them', () => {
    const { input, keys, send } = setup()
    send(keys, 'keydown', { code: 'ArrowLeft' })
    send(keys, 'keydown', { code: 'ShiftLeft' })
    expect(input.read(false)).toMatchObject({ steer: -1, turbo: true, aim: null })
    send(keys, 'keyup', { code: 'ArrowLeft' })
    expect(input.read(false).steer).toBe(0)
  })

  it('aims at the pointer until a steering key takes over', () => {
    const { input, keys, surface, send } = setup()
    send(surface, 'pointermove', { clientX: 500, clientY: 100 })
    expect(input.read(false).aim).toBeCloseTo(0)
    send(surface, 'pointermove', { clientX: 900, clientY: 620 })
    expect(input.read(false).aim).toBeCloseTo(Math.PI / 2)
    send(keys, 'keydown', { code: 'KeyD' })
    expect(input.read(false)).toMatchObject({ aim: null, steer: 1 })
  })

  it('turns a held click plus pointer offset into tricks only in the air', () => {
    const { input, surface, send } = setup()
    send(surface, 'pointerdown', { button: 0, clientX: 900, clientY: 620 })
    expect(input.read(false).steer).toBe(0)
    expect(input.read(true)).toMatchObject({ steer: 1, action: true })
  })

  it('reports menu actions once per press', () => {
    const { keys, onAction, send } = setup()
    send(keys, 'keydown', { code: 'KeyP' })
    send(keys, 'keydown', { code: 'KeyP', repeat: true })
    expect(onAction.mock.calls).toEqual([['pause']])
  })
})

describe('runFrameLoop', () => {
  it('reports elapsed seconds and caps long stalls', () => {
    let time = 0
    let next = () => {}
    const deltas: number[] = []
    runFrameLoop({ now: () => time, requestFrame: (callback) => (next = callback) }, (dt) => deltas.push(dt))
    for (const at of [16, 5000]) {
      time = at
      next()
    }
    expect(deltas).toEqual([0.016, 0.1])
  })
})
