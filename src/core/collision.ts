import type { Contactable } from './obstacles'

export const PLAYER_RADIUS = 0.4

interface Body {
  x: number
  d: number
  h: number
}

interface Placed {
  x: number
  d: number
  scale?: number
}

/** Circle test on the slope plane, with a height check so jumps clear low things. */
export function touches(body: Body, target: Placed, shape: Pick<Contactable, 'radius' | 'height'>): boolean {
  const scale = target.scale ?? 1
  if (body.h > shape.height * scale) return false
  const reach = PLAYER_RADIUS + shape.radius * scale
  const dx = body.x - target.x
  const dd = body.d - target.d
  return dx * dx + dd * dd <= reach * reach
}
