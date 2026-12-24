import { describe, expect, it } from 'vitest'
import { type Controls, NEUTRAL_CONTROLS } from '../src/core/controls'
import { TURN } from '../src/core/math'
import { type AirState, judgeLanding, stepAir, takeOff } from '../src/core/tricks'

const controls = (partial: Partial<Controls> = {}): Controls => ({ ...NEUTRAL_CONTROLS, ...partial })
const air = (partial: Partial<AirState> = {}): AirState => ({ ...takeOff(controls()), ...partial })

describe('judgeLanding', () => {
  it('scores nothing for a plain clean jump', () => {
    expect(judgeLanding(air())).toEqual({ clean: true, parts: [], points: 0 })
  })

  it('rejects a landing caught mid-rotation', () => {
    expect(judgeLanding(air({ yaw: TURN / 2 }))).toEqual({ clean: false, parts: [], points: 0 })
    expect(judgeLanding(air({ pitch: -TURN / 3 })).clean).toBe(false)
  })

  it('forgives a slightly short rotation', () => {
    const landing = judgeLanding(air({ yaw: TURN - 0.8 }))
    expect(landing.parts).toEqual([{ kind: 'spin', count: 1, points: 100 }])
  })

  it('pays more per turn for longer rotations, in either direction', () => {
    expect(judgeLanding(air({ yaw: -TURN * 2 })).points).toBe(250)
    expect(judgeLanding(air({ pitch: TURN * 2 })).points).toBe(375)
  })

  it('multiplies combined tricks', () => {
    const landing = judgeLanding(air({ yaw: TURN, pitch: TURN, grabSeconds: 0.5 }))
    expect(landing.parts.map((part) => part.kind)).toEqual(['spin', 'flip', 'grab'])
    expect(landing.points).toBe((100 + 150 + 40) * 2)
  })
})

describe('stepAir', () => {
  it('ignores a turn key held since take-off until it is released', () => {
    const state = takeOff(controls({ steer: 1 }))
    stepAir(state, controls({ steer: 1 }), 0.2)
    expect(state.yaw).toBe(0)
    stepAir(state, controls(), 0.01)
    stepAir(state, controls({ steer: 1 }), 0.2)
    expect(state.yaw).toBeGreaterThan(1)
  })

  it('counts a grab only for a fresh press', () => {
    const state = takeOff(controls({ action: true }))
    stepAir(state, controls({ action: true }), 0.3)
    expect(state.grabSeconds).toBe(0)
    stepAir(state, controls(), 0.01)
    stepAir(state, controls({ action: true }), 0.3)
    expect(state.grabSeconds).toBeCloseTo(0.3)
  })

  it('settles towards the nearest full turn when released', () => {
    const state = air({ yaw: TURN - 1 })
    for (let step = 0; step < 60; step++) stepAir(state, controls(), 1 / 60)
    expect(state.yaw).toBeCloseTo(TURN, 1)
  })
})
