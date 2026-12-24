import type { Contactable } from './obstacles'
import { type Random, between } from './random'

export interface Mover {
  id: number
  kind: MoverKind
  x: number
  d: number
  h: number
  heading: number
  speed: number
  /** -1 or 1: the side it is crossing towards. */
  side: number
  age: number
  /** Seconds left lying in the snow after being hit. */
  fallen: number
}

export interface MoverSpec extends Contactable {
  /** Relative spawn frequency at a given distance. */
  weight: (distance: number) => number
  speed: readonly [min: number, max: number]
  group: number
  /** Where it enters, relative to the skier. */
  entry: (random: Random, side: number) => { x: number; d: number }
  move: (mover: Mover, dt: number) => void
}

/** Radians per second of the hare's hop; one hop lasts half a turn. */
export const HARE_HOP_RATE = 11

/** Hares dash, then stop to look around. */
export const isHareSprinting = (age: number): boolean => age % 2.4 < 1.5

const crossing = (random: Random, side: number) => ({
  x: -side * between(random, 6, 22),
  d: between(random, 130, 190),
})

/** Everything that moves on its own. A new kind needs an entry here and a mesh in `render/models`. */
export const MOVERS = {
  novice: {
    radius: 0.5,
    height: 1.7,
    effect: 'crash',
    weight: () => 4,
    speed: [8, 13],
    group: 1,
    entry: (random) => ({ x: between(random, -26, 26), d: between(random, 90, 170) }),
    move: (mover, dt) => {
      mover.heading = Math.sin(mover.age * 1.3) * 0.95 * mover.side
      mover.x += Math.sin(mover.heading) * mover.speed * dt
      mover.d += Math.cos(mover.heading) * mover.speed * dt
    },
  },
  hare: {
    radius: 0.35,
    height: 0.7,
    effect: 'stumble',
    weight: () => 2.5,
    speed: [6, 10],
    group: 1,
    entry: crossing,
    move: (mover, dt) => {
      const sprinting = isHareSprinting(mover.age)
      mover.heading = mover.side * (Math.PI / 2 - 0.4 * Math.sin(mover.age))
      mover.h = sprinting ? Math.abs(Math.sin(mover.age * HARE_HOP_RATE)) * 0.45 : 0
      if (!sprinting) return
      mover.x += Math.sin(mover.heading) * mover.speed * dt
      mover.d += Math.cos(mover.heading) * mover.speed * dt
    },
  },
  penguin: {
    radius: 0.4,
    height: 0.9,
    effect: 'crash',
    weight: (distance) => (distance > 300 ? 2 : 0),
    speed: [1.4, 1.4],
    group: 5,
    entry: crossing,
    move: (mover, dt) => {
      mover.heading = (mover.side * Math.PI) / 2
      mover.x += mover.side * mover.speed * dt
    },
  },
  groomer: {
    radius: 2.3,
    height: 2.7,
    effect: 'crash',
    weight: (distance) => (distance > 600 ? 1 : 0),
    speed: [3, 4],
    group: 1,
    entry: (random) => ({ x: between(random, -18, 18), d: between(random, 170, 210) }),
    move: (mover, dt) => {
      mover.heading = Math.PI
      mover.d -= mover.speed * dt
    },
  },
} as const satisfies Record<string, MoverSpec>

export type MoverKind = 'novice' | 'hare' | 'penguin' | 'groomer'

export const MOVER_KINDS = Object.keys(MOVERS) as MoverKind[]

/** How long a mover stays down after being hit. */
export const FALLEN_SECONDS = 2.5
const GROUP_SPACING = 1.5
const KEEP_BEHIND = 45
const KEEP_AHEAD = 260
const KEEP_ASIDE = 90
const MAX_MOVERS = 18

export function knockDown(mover: Mover): void {
  mover.fallen = FALLEN_SECONDS
}

/** Spawns, moves and retires the slope's other users. */
export class Traffic {
  movers: Mover[] = []

  private untilNext = 1
  private nextId = 1

  constructor(private readonly random: Random) {}

  step(focus: { x: number; d: number }, dt: number): void {
    this.untilNext -= dt
    if (this.untilNext <= 0) {
      this.untilNext = between(this.random, 1.6, 3.6)
      if (this.movers.length < MAX_MOVERS) this.spawn(focus)
    }
    for (const mover of this.movers) {
      if (mover.fallen > 0) {
        mover.fallen -= dt
        continue
      }
      mover.age += dt
      MOVERS[mover.kind].move(mover, dt)
    }
    this.movers = this.movers.filter(
      ({ x, d }) =>
        d > focus.d - KEEP_BEHIND && d < focus.d + KEEP_AHEAD && Math.abs(x - focus.x) < KEEP_ASIDE,
    )
  }

  private spawn(focus: { x: number; d: number }): void {
    const kind = this.pickKind(focus.d)
    const spec: MoverSpec = MOVERS[kind]
    const side = this.random() < 0.5 ? -1 : 1
    const entry = spec.entry(this.random, side)
    const speed = between(this.random, spec.speed[0], spec.speed[1])
    for (let index = 0; index < spec.group; index++) {
      this.movers.push({
        id: this.nextId++,
        kind,
        x: focus.x + entry.x - side * index * GROUP_SPACING,
        d: focus.d + entry.d,
        h: 0,
        heading: 0,
        speed,
        side,
        age: index * 0.3,
        fallen: 0,
      })
    }
  }

  private pickKind(distance: number): MoverKind {
    const weights = MOVER_KINDS.map((kind) => MOVERS[kind].weight(distance))
    let ticket = this.random() * weights.reduce((sum, weight) => sum + weight, 0)
    const index = weights.findIndex((weight) => (ticket -= weight) < 0)
    return MOVER_KINDS[Math.max(0, index)]
  }
}
