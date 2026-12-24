import { describe, expect, it } from 'vitest'
import { MODES } from '../src/core/modes'
import { type RunTally, isBetter, officialTime, rankedValue, totalScore } from '../src/core/scoring'

const tally = (partial: Partial<RunTally> = {}): RunTally => ({
  distance: 0,
  stylePoints: 0,
  crashes: 0,
  seconds: 0,
  gatesMissed: 0,
  reachedFinish: false,
  ...partial,
})

describe('scoring', () => {
  it('adds distance and style in the free descent', () => {
    expect(totalScore(MODES.free, tally({ distance: 812.9, stylePoints: 250, crashes: 3 }))).toBe(1062)
  })

  it('adds a penalty per missed gate to the clock', () => {
    expect(officialTime(MODES.slalom, tally({ seconds: 40, gatesMissed: 2 }))).toBe(46)
    expect(officialTime(MODES.gorge, tally({ seconds: 90, gatesMissed: 1 }))).toBe(94)
  })

  it('ranks a timed run only when it reaches the finish', () => {
    expect(rankedValue(MODES.slalom, tally({ seconds: 40 }))).toBeNull()
    expect(rankedValue(MODES.slalom, tally({ seconds: 40, reachedFinish: true }))).toBe(40)
  })

  it('rewards time left and punishes crashes in freestyle', () => {
    const base = { stylePoints: 600, crashes: 2, seconds: 55 }
    expect(totalScore(MODES.freestyle, tally(base))).toBe(500)
    expect(totalScore(MODES.freestyle, tally({ ...base, reachedFinish: true }))).toBe(700)
    expect(totalScore(MODES.freestyle, tally({ crashes: 5 }))).toBe(0)
  })

  it('compares by the direction of each ranking', () => {
    expect(isBetter('lowestTime', 39, 40)).toBe(true)
    expect(isBetter('highestScore', 39, 40)).toBe(false)
  })
})
