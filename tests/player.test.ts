import { describe, expect, it } from 'vitest'
import { type Controls, NEUTRAL_CONTROLS } from '../src/core/controls'
import {
  CRUISE_SPEED,
  MAX_HEADING,
  TURBO_SPEED,
  crash,
  createPlayer,
  launch,
  stepPlayer,
} from '../src/core/player'

const DT = 1 / 60
const controls = (partial: Partial<Controls> = {}): Controls => ({ ...NEUTRAL_CONTROLS, ...partial })

function run(player: ReturnType<typeof createPlayer>, seconds: number, input = controls()) {
  const signals = []
  for (let t = 0; t < seconds; t += DT) signals.push(...stepPlayer(player, input, DT))
  return signals
}

describe('skiing', () => {
  it('stays put while standing sideways', () => {
    const player = createPlayer()
    run(player, 2)
    expect(player).toMatchObject({ x: 0, d: 0, speed: 0 })
  })

  it('approaches cruise speed straight down without exceeding it', () => {
    const player = createPlayer()
    run(player, 12, controls({ tuck: true }))
    expect(player.heading).toBe(0)
    expect(player.speed).toBeGreaterThan(CRUISE_SPEED * 0.97)
    expect(player.speed).toBeLessThanOrEqual(CRUISE_SPEED)
  })

  it('stops when turned fully sideways', () => {
    const player = createPlayer()
    run(player, 8, controls({ tuck: true }))
    run(player, 7, controls({ steer: -1 }))
    expect(player.heading).toBeCloseTo(-MAX_HEADING)
    expect(player.speed).toBe(0)
  })

  it('brakes faster than it coasts and never reverses', () => {
    const player = createPlayer()
    run(player, 8, controls({ tuck: true }))
    run(player, 1.5, controls({ brake: true }))
    expect(player.speed).toBe(0)
  })

  it('follows an absolute aim from the mouse', () => {
    const player = createPlayer()
    run(player, 1, controls({ aim: -0.4 }))
    expect(player.heading).toBeCloseTo(-0.4)
  })

  it('exceeds cruise speed with turbo until the charge runs out', () => {
    const player = createPlayer()
    run(player, 8, controls({ tuck: true }))
    run(player, 4, controls({ tuck: true, turbo: true }))
    expect(player.speed).toBeGreaterThan(CRUISE_SPEED + 8)
    expect(player.speed).toBeLessThanOrEqual(TURBO_SPEED)
    run(player, 1.1, controls({ tuck: true, turbo: true }))
    expect(player.turboActive).toBe(false)
  })
})

describe('air and recovery', () => {
  it('hops once per press', () => {
    const player = createPlayer()
    const signals = run(player, 3, controls({ action: true }))
    expect(signals.filter((signal) => signal.type === 'hopped')).toHaveLength(1)
    expect(signals.filter((signal) => signal.type === 'landed')).toHaveLength(1)
  })

  it('cannot steer the trajectory while airborne', () => {
    const player = createPlayer()
    run(player, 5, controls({ tuck: true }))
    const { x } = player
    launch(player, 8, controls())
    run(player, 0.5, controls({ steer: 1 }))
    expect(player.heading).toBe(0)
    expect(player.x).toBe(x)
  })

  it('gets up after a crash with a temporary shield', () => {
    const player = createPlayer()
    crash(player)
    const signals = run(player, 1.6)
    expect(signals).toContainEqual({ type: 'recovered' })
    expect(player.phase).toBe('skiing')
    expect(player.shield).toBeGreaterThan(0)
  })
})
