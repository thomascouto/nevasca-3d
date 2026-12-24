import { clamp } from './math'

/** What touching something does to the skier. */
export type ContactEffect = 'crash' | 'stumble' | 'bump' | 'ramp'

export interface Contactable {
  /** Footprint radius in metres at scale 1. */
  radius: number
  /** Skiers flying higher than this pass over it. */
  height: number
  effect: ContactEffect
}

export interface ObstacleSpec extends Contactable {
  /** Average count per 1000 m² of open slope at a given distance. */
  density: (distance: number) => number
  scale: readonly [min: number, max: number]
}

const never = () => 0
const steady = (value: number) => () => value
const growing = (start: number, end: number, over: number) => (distance: number) =>
  start + (end - start) * clamp(distance / over, 0, 1)

/** Every static obstacle. A new kind needs an entry here and a mesh in `render/models`. */
export const OBSTACLES = {
  pine: { radius: 0.75, height: 6, effect: 'crash', density: growing(1.6, 3, 4000), scale: [0.8, 1.35] },
  larch: { radius: 0.65, height: 6, effect: 'crash', density: growing(0.7, 1.4, 4000), scale: [0.85, 1.3] },
  boulder: { radius: 1.05, height: 1.1, effect: 'crash', density: growing(0.4, 1.1, 3000), scale: [0.7, 1.2] },
  stump: { radius: 0.55, height: 0.5, effect: 'crash', density: growing(0.35, 0.8, 3000), scale: [0.85, 1.15] },
  snowman: { radius: 0.7, height: 1.7, effect: 'stumble', density: steady(0.12), scale: [0.9, 1.1] },
  mogul: { radius: 1.3, height: 0.4, effect: 'bump', density: steady(0.6), scale: [0.8, 1.3] },
  kicker: { radius: 1.9, height: 0.9, effect: 'ramp', density: steady(0.25), scale: [1, 1] },
  liftTower: { radius: 0.9, height: 12, effect: 'crash', density: never, scale: [1, 1] },
} as const satisfies Record<string, ObstacleSpec>

export type ObstacleKind = keyof typeof OBSTACLES

export const OBSTACLE_KINDS = Object.keys(OBSTACLES) as ObstacleKind[]

export interface Obstacle {
  kind: ObstacleKind
  x: number
  d: number
  scale: number
  rotation: number
}
