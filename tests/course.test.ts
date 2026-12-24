import { describe, expect, it } from 'vitest'
import { type Course, CourseProgress, isOnPiste, pisteCentre } from '../src/core/course'
import { MODES } from '../src/core/modes'

const course: Course = {
  startAt: 10,
  finishAt: 100,
  gates: [
    { x: 0, d: 30, width: 6 },
    { x: 10, d: 60, width: 6 },
  ],
  placements: [],
  missPenalty: 3,
  timeLimit: null,
  halfWidth: 8,
}

describe('CourseProgress', () => {
  it('reports start, passed and missed gates, and finish in order', () => {
    const progress = new CourseProgress(course)
    expect(progress.advance({ x: 0, d: 9 }, { x: 0, d: 11 })).toEqual([{ type: 'started' }])
    expect(progress.advance({ x: 0, d: 29 }, { x: 0, d: 31 })).toEqual([{ type: 'gatePassed', index: 0 }])
    expect(progress.advance({ x: 0, d: 59 }, { x: 0, d: 61 })).toEqual([{ type: 'gateMissed', index: 1 }])
    expect(progress.advance({ x: 0, d: 99 }, { x: 0, d: 100 })).toEqual([{ type: 'finished' }])
    expect(progress).toMatchObject({ passed: 1, missed: 1, finished: true })
  })

  it('judges the gate where its line was crossed, not where the step ended', () => {
    const progress = new CourseProgress(course)
    const [, signal] = progress.advance({ x: -4, d: 20 }, { x: 8, d: 50 })
    expect(signal).toEqual({ type: 'gatePassed', index: 0 })
  })

  it('counts every gate skipped by one long step', () => {
    const progress = new CourseProgress(course)
    progress.advance({ x: 0, d: 0 }, { x: 0, d: 120 })
    expect(progress.passed + progress.missed).toBe(2)
    expect(progress.finished).toBe(true)
  })
})

describe('piste', () => {
  it('interpolates its centre between gates', () => {
    expect(pisteCentre(course, 45)).toBeCloseTo(5)
    expect(isOnPiste(course, 5, 45)).toBe(true)
    expect(isOnPiste(course, 20, 45)).toBe(false)
  })
})

describe('course data', () => {
  const courses = Object.entries(MODES).flatMap(([id, mode]) => (mode.course ? [[id, mode.course] as const] : []))

  it('offers three courses', () => expect(courses).toHaveLength(3))

  it.each(courses)('%s has ordered gates between start and finish', (_, { gates, startAt, finishAt }) => {
    const distances = [startAt, ...gates.map((gate) => gate.d), finishAt]
    expect(distances).toEqual(distances.toSorted((a, b) => a - b))
  })
})
