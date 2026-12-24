import type { ChaserKind } from './chaser'
import type { Course } from './course'
import { BACKFLIP_YARD, FLAG_VALLEY, WIND_GORGE } from './courses'

export type Ranking = 'lowestTime' | 'highestScore'

export interface ModeSpec {
  course: Course | null
  ranking: Ranking
  /** Who hunts the skier in this mode. */
  chasers: readonly ChaserKind[]
  hasTraffic: boolean
  /** Points earned per metre descended. */
  pointsPerMetre: number
  /** Points lost per crash. */
  crashPenalty: number
  /** Points earned per second left on the clock at the finish. */
  pointsPerSecondLeft: number
}

/** Every way to play. A new mode needs an entry here and its texts in `ui/texts`. */
export const MODES = {
  free: {
    course: null,
    ranking: 'highestScore',
    chasers: ['rumbler', 'hailer'],
    hasTraffic: true,
    pointsPerMetre: 1,
    crashPenalty: 0,
    pointsPerSecondLeft: 0,
  },
  slalom: {
    course: FLAG_VALLEY,
    ranking: 'lowestTime',
    chasers: [],
    hasTraffic: false,
    pointsPerMetre: 0,
    crashPenalty: 0,
    pointsPerSecondLeft: 0,
  },
  gorge: {
    course: WIND_GORGE,
    ranking: 'lowestTime',
    chasers: [],
    hasTraffic: false,
    pointsPerMetre: 0,
    crashPenalty: 0,
    pointsPerSecondLeft: 0,
  },
  freestyle: {
    course: BACKFLIP_YARD,
    ranking: 'highestScore',
    chasers: [],
    hasTraffic: false,
    pointsPerMetre: 0,
    crashPenalty: 50,
    pointsPerSecondLeft: 10,
  },
} as const satisfies Record<string, ModeSpec>

export type ModeId = keyof typeof MODES

export const MODE_IDS = Object.keys(MODES) as ModeId[]
