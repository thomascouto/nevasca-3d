import { describe, expect, it } from 'vitest'
import { CHASERS, createChaser, gapTo, stepChaser } from '../src/core/chaser'
import { type Controls, NEUTRAL_CONTROLS } from '../src/core/controls'
import { createPlayer, stepPlayer } from '../src/core/player'

const DT = 1 / 60
const FIRST_WAKE_DISTANCE = CHASERS.rumbler.firstWake

function hunt(controlsAt: (seconds: number) => Partial<Controls>) {
  const player = createPlayer()
  const chaser = createChaser('rumbler', 300)
  let sinceWake = 0
  for (let t = 0; t < 120; t += DT) {
    const partial = chaser.phase === 'hunting' ? controlsAt(sinceWake) : {}
    stepPlayer(player, { ...NEUTRAL_CONTROLS, tuck: true, ...partial }, DT)
    const signal = stepChaser(chaser, player, DT)
    if (chaser.phase === 'hunting') sinceWake += DT
    if (signal === 'caught' || signal === 'escaped') return { signal, sinceWake, player, chaser }
  }
  throw new Error('the hunt never ended')
}

describe('rumbler', () => {
  it('sleeps until the threshold distance', () => {
    const chaser = createChaser('rumbler')
    expect(stepChaser(chaser, { x: 0, d: FIRST_WAKE_DISTANCE - 1, h: 0 }, DT)).toBeNull()
    expect(stepChaser(chaser, { x: 7, d: FIRST_WAKE_DISTANCE, h: 0 }, DT)).toBe('woke')
    expect(chaser.x).toBe(7)
    expect(gapTo(chaser, { d: FIRST_WAKE_DISTANCE })).toBeGreaterThan(40)
  })

  it('catches a skier who only cruises', () => {
    expect(hunt(() => ({})).signal).toBe('caught')
  })

  it('is outrun by a well-used turbo', () => {
    const result = hunt(() => ({ turbo: true }))
    expect(result.signal).toBe('escaped')
    expect(result.chaser.wakeAt).toBeGreaterThan(result.player.d + 500)
  })

  it('catches a skier who stops', () => {
    const result = hunt(() => ({ brake: true }))
    expect(result.signal).toBe('caught')
    expect(result.sinceWake).toBeLessThan(5)
  })

  it('comes back faster on the next hunt', () => {
    const chaser = createChaser('rumbler', 0)
    stepChaser(chaser, { x: 0, d: 0, h: 0 }, DT)
    const firstSpeed = chaser.speed
    stepChaser(chaser, { x: 0, d: 500, h: 0 }, DT)
    expect(chaser.phase).toBe('asleep')
    stepChaser(chaser, { x: 0, d: 5000, h: 0 }, DT)
    expect(chaser.speed).toBeGreaterThan(firstSpeed)
  })

  it('misses a skier flying above it and stays quiet once fed', () => {
    const chaser = createChaser('rumbler', 0)
    stepChaser(chaser, { x: 0, d: 0, h: 0 }, DT)
    chaser.d = 0
    expect(stepChaser(chaser, { x: 0, d: 0, h: 5 }, DT)).toBeNull()
    expect(stepChaser(chaser, { x: 0, d: 0, h: 0 }, DT)).toBe('caught')
    expect(stepChaser(chaser, { x: 0, d: 0, h: 0 }, DT)).toBeNull()
  })
})
