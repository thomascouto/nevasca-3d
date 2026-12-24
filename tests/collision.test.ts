import { describe, expect, it } from 'vitest'
import { PLAYER_RADIUS, touches } from '../src/core/collision'

const rock = { radius: 1, height: 1.1, effect: 'crash' } as const

describe('touches', () => {
  it('detects overlap up to the sum of the radii', () => {
    const reach = PLAYER_RADIUS + rock.radius
    expect(touches({ x: reach - 0.01, d: 0, h: 0 }, { x: 0, d: 0 }, rock)).toBe(true)
    expect(touches({ x: reach + 0.01, d: 0, h: 0 }, { x: 0, d: 0 }, rock)).toBe(false)
  })

  it('lets a high enough jump pass over', () => {
    expect(touches({ x: 0, d: 0, h: 1 }, { x: 0, d: 0 }, rock)).toBe(true)
    expect(touches({ x: 0, d: 0, h: 1.2 }, { x: 0, d: 0 }, rock)).toBe(false)
  })

  it('scales both footprint and height', () => {
    const large = { x: 0, d: 0, scale: 2 }
    expect(touches({ x: 2.2, d: 0, h: 0 }, large, rock)).toBe(true)
    expect(touches({ x: 0, d: 0, h: 2 }, large, rock)).toBe(true)
  })
})
