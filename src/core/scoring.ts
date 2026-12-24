import type { ModeSpec, Ranking } from './modes'

export interface RunTally {
  distance: number
  stylePoints: number
  crashes: number
  /** Raw clock, without penalties. */
  seconds: number
  gatesMissed: number
  reachedFinish: boolean
}

/** Official time: the clock plus the course's penalty for each missed gate. */
export const officialTime = (mode: ModeSpec, tally: RunTally): number =>
  tally.seconds + tally.gatesMissed * (mode.course?.missPenalty ?? 0)

export function totalScore(mode: ModeSpec, tally: RunTally): number {
  const limit = mode.course?.timeLimit
  const secondsLeft = limit && tally.reachedFinish ? Math.max(0, limit - tally.seconds) : 0
  const points =
    Math.floor(tally.distance) * mode.pointsPerMetre +
    tally.stylePoints -
    tally.crashes * mode.crashPenalty +
    Math.round(secondsLeft * mode.pointsPerSecondLeft)
  return Math.max(0, points)
}

/** The single number a run is ranked by, or null when it does not qualify. */
export function rankedValue(mode: ModeSpec, tally: RunTally): number | null {
  if (mode.ranking === 'highestScore') return totalScore(mode, tally)
  return tally.reachedFinish ? officialTime(mode, tally) : null
}

export const isBetter = (ranking: Ranking, value: number, other: number): boolean =>
  ranking === 'lowestTime' ? value < other : value > other
