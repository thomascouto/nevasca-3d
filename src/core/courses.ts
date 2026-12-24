import type { Course, Gate } from './course'
import type { Obstacle, ObstacleKind } from './obstacles'

type GateRow = readonly [d: number, x: number, width: number]
type PlacementRow = readonly [kind: ObstacleKind, d: number, x: number]

const START_AT = 14

const toGates = (rows: readonly GateRow[]): Gate[] => rows.map(([d, x, width]) => ({ d, x, width }))

const toPlacements = (rows: readonly PlacementRow[]): Obstacle[] =>
  rows.map(([kind, d, x]) => ({ kind, d, x, scale: 1, rotation: kind === 'kicker' ? 0 : d }))

/** Gate slalom: opens gently, tightens into a flush, then releases into long arcs. */
export const FLAG_VALLEY: Course = {
  startAt: START_AT,
  finishAt: 640,
  missPenalty: 3,
  timeLimit: null,
  halfWidth: 15,
  placements: [],
  gates: toGates([
    [55, 4, 8],
    [92, -4, 8],
    [128, -10, 7.5],
    [164, -3, 7.5],
    [198, 6, 7],
    [232, 12, 7],
    [262, 5, 6.5],
    [290, -2, 6.5],
    [316, 3, 6.5],
    [342, -3, 6.5],
    [368, 3, 6.5],
    [404, -7, 7],
    [442, -15, 7],
    [482, -6, 7],
    [522, 6, 7],
    [562, 14, 7],
    [602, 4, 7.5],
  ]),
}

/** Long technical course: traverses, narrow doors and rocks guarding the short lines. */
export const WIND_GORGE: Course = {
  startAt: START_AT,
  finishAt: 1420,
  missPenalty: 4,
  timeLimit: null,
  halfWidth: 13,
  placements: toPlacements([
    ['boulder', 118, -2],
    ['boulder', 246, 6],
    ['mogul', 330, -14],
    ['mogul', 338, -11],
    ['boulder', 415, -3],
    ['boulder', 421, 0],
    ['stump', 540, 14],
    ['boulder', 640, 4],
    ['mogul', 745, -8],
    ['mogul', 751, -5],
    ['mogul', 757, -9],
    ['boulder', 868, 10],
    ['stump', 965, -8],
    ['boulder', 1082, 0],
    ['boulder', 1088, 3],
    ['stump', 1190, 4],
    ['boulder', 1296, -4],
  ]),
  gates: toGates([
    [50, -5, 7],
    [90, -14, 6.5],
    [136, 2, 6],
    [170, 9, 6],
    [204, 15, 5.5],
    [238, 15, 5.5],
    [282, 0, 6],
    [318, -10, 6],
    [352, -16, 5.5],
    [386, -10, 5.5],
    [430, 6, 6],
    [460, 11, 5.5],
    [488, 7, 5],
    [516, 11, 5],
    [560, 20, 6],
    [604, 8, 6],
    [650, -8, 6],
    [688, -16, 5.5],
    [722, -12, 5.5],
    [766, -2, 6],
    [796, 3, 5],
    [824, -1, 5],
    [852, 3, 5],
    [896, 17, 6],
    [940, 4, 6],
    [986, -12, 6],
    [1024, -19, 5.5],
    [1062, -10, 5.5],
    [1108, 6, 6],
    [1140, 10, 5],
    [1170, 14, 5],
    [1212, 0, 6],
    [1254, -13, 6],
    [1286, -16, 5.5],
    [1326, -3, 6],
    [1360, 4, 5.5],
    [1392, 0, 6],
  ]),
}

/** Freestyle run: no gates, a braided line of kickers to be linked before time runs out. */
export const BACKFLIP_YARD: Course = {
  startAt: START_AT,
  finishAt: 980,
  missPenalty: 0,
  timeLimit: 75,
  halfWidth: 17,
  gates: [],
  placements: toPlacements([
    ['kicker', 70, 0],
    ['kicker', 150, -8],
    ['kicker', 150, 8],
    ['mogul', 200, -2],
    ['mogul', 206, 2],
    ['kicker', 265, 0],
    ['snowman', 300, 7],
    ['kicker', 345, -10],
    ['kicker', 372, 6],
    ['stump', 420, 0],
    ['kicker', 450, -3],
    ['kicker', 535, 9],
    ['kicker', 540, -9],
    ['mogul', 590, 0],
    ['mogul', 597, -4],
    ['mogul', 597, 4],
    ['kicker', 655, 0],
    ['snowman', 700, -6],
    ['kicker', 735, 7],
    ['kicker', 760, -7],
    ['kicker', 845, 0],
    ['kicker', 925, -5],
    ['kicker', 925, 5],
  ]),
}
