import type { Obstacle } from './obstacles'

export interface Gate {
  /** Centre of the opening. */
  x: number
  d: number
  width: number
}

export interface Course {
  startAt: number
  finishAt: number
  /** Ordered by distance. */
  gates: readonly Gate[]
  placements: readonly Obstacle[]
  /** Seconds added to the clock for each missed gate. */
  missPenalty: number
  /** The run ends when the clock reaches this many seconds. */
  timeLimit: number | null
  /** Half-width of the groomed strip kept free of random obstacles. */
  halfWidth: number
}

export type CourseSignal =
  | { type: 'started' }
  | { type: 'gatePassed'; index: number }
  | { type: 'gateMissed'; index: number }
  | { type: 'finished' }

interface Point {
  x: number
  d: number
}

/** Centre of the piste at a distance, interpolated between gates. */
export function pisteCentre(course: Course, d: number): number {
  let previous: Point = { x: 0, d: course.startAt }
  for (const gate of [...course.gates, { x: 0, d: course.finishAt }]) {
    if (d <= gate.d) {
      const span = gate.d - previous.d
      const ratio = span > 0 ? Math.max(0, (d - previous.d) / span) : 0
      return previous.x + (gate.x - previous.x) * ratio
    }
    previous = gate
  }
  return 0
}

export const isOnPiste = (course: Course, x: number, d: number): boolean =>
  d <= course.finishAt + 40 && Math.abs(x - pisteCentre(course, d)) <= course.halfWidth

/** Tracks one run through a course from the skier's successive positions. */
export class CourseProgress {
  started = false
  finished = false
  passed = 0
  missed = 0

  constructor(private readonly course: Course) {}

  get nextGate(): number {
    return this.passed + this.missed
  }

  advance(from: Point, to: Point): CourseSignal[] {
    if (this.finished) return []
    const signals: CourseSignal[] = []
    if (!this.started && to.d >= this.course.startAt) {
      this.started = true
      signals.push({ type: 'started' })
    }
    while (this.nextGate < this.course.gates.length) {
      const index = this.nextGate
      const gate = this.course.gates[index]
      if (to.d < gate.d) break
      const ratio = to.d === from.d ? 1 : Math.max(0, (gate.d - from.d) / (to.d - from.d))
      const crossingX = from.x + (to.x - from.x) * ratio
      const inside = Math.abs(crossingX - gate.x) <= gate.width / 2
      if (inside) this.passed += 1
      else this.missed += 1
      signals.push({ type: inside ? 'gatePassed' : 'gateMissed', index })
    }
    if (to.d >= this.course.finishAt) {
      this.finished = true
      signals.push({ type: 'finished' })
    }
    return signals
  }
}
