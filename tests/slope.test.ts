import { describe, expect, it } from 'vitest'
import { createRandom } from '../src/core/random'
import { Slope } from '../src/core/slope'
import { Traffic } from '../src/core/movers'

describe('Slope', () => {
  it('is deterministic for a seed, whatever the route', () => {
    const direct = new Slope({ seed: 7 })
    direct.focus(0, 960)
    const wandering = new Slope({ seed: 7 })
    for (let d = 0; d <= 960; d += 10) wandering.focus(Math.sin(d) * 60, d)
    wandering.focus(0, 960)
    expect(wandering.visible).toEqual(direct.visible)
  })

  it('differs between seeds', () => {
    const [a, b] = [1, 2].map((seed) => new Slope({ seed }))
    a.focus(0, 500)
    b.focus(0, 500)
    expect(a.visible).not.toEqual(b.visible)
  })

  it('keeps the start clear and gets denser further down', () => {
    const slope = new Slope({ seed: 3 })
    slope.focus(0, 0)
    expect(slope.visible.filter(({ x, d }) => Math.abs(x) < 14 && Math.abs(d) < 28)).toEqual([])
    const atTop = slope.visible.length
    slope.focus(0, 6000)
    expect(slope.visible.length).toBeGreaterThan(atTop)
  })

  it('leaves reserved ground to the course placements', () => {
    const kicker = { kind: 'kicker', x: 0, d: 100, scale: 1, rotation: 0 } as const
    const slope = new Slope({ seed: 3, isReserved: (x) => Math.abs(x) < 20, placements: [kicker] })
    slope.focus(0, 64)
    expect(slope.visible.filter(({ x }) => Math.abs(x) < 20)).toEqual([kicker])
    expect(slope.near(0, 100)).toContain(kicker)
  })
})

describe('Traffic', () => {
  it('keeps a bounded population around the skier', () => {
    const traffic = new Traffic(createRandom(5))
    const kinds = new Set<string>()
    for (let d = 0; d < 4000; d += 0.3) {
      traffic.step({ x: 0, d }, 1 / 60)
      for (const mover of traffic.movers) {
        kinds.add(mover.kind)
        expect(mover.d).toBeGreaterThan(d - 46)
      }
      expect(traffic.movers.length).toBeLessThan(24)
    }
    expect(kinds).toEqual(new Set(['novice', 'hare', 'penguin', 'groomer']))
  })
})
