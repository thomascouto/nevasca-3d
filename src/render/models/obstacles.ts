import type * as THREE from 'three'
import type { ObstacleKind } from '../../core/obstacles'
import { PALETTE as C } from '../palette'
import { ball, box, cone, part, sculpt, tube } from '../sculpt'

export interface ObstacleModel {
  build: () => THREE.BufferGeometry
  /** Lies flat on the slope instead of standing upright. */
  onSlope?: boolean
}

/** Meshes are modelled with +Z uphill and the origin on the snow. */
export const OBSTACLE_MODELS: Record<ObstacleKind, ObstacleModel> = {
  pine: {
    build: () =>
      sculpt(
        part(tube(0.18, 0.26, 1.1, 6), C.bark, { at: [0, 0.4, 0] }),
        part(cone(1.55, 1.9), C.pineDeep, { at: [0, 1.7, 0] }),
        part(cone(1.25, 1.7), C.pine, { at: [0.06, 2.7, 0], turn: [0, 0.5, 0.05] }),
        part(cone(0.9, 1.5), C.pineDeep, { at: [-0.05, 3.65, 0], turn: [0, 1, -0.04] }),
        part(cone(0.6, 1.3), C.snow, { at: [0, 4.55, 0], turn: [0, 0.3, 0.06] }),
        part(ball(0.45, 0), C.snow, { at: [0.75, 1.75, 0.4], scale: [1, 0.35, 1] }),
        part(ball(0.4, 0), C.snow, { at: [-0.55, 2.7, 0.45], scale: [1, 0.35, 1] }),
      ),
  },
  larch: {
    build: () =>
      sculpt(
        part(tube(0.13, 0.24, 3.4, 6), C.bark, { at: [0, 1.6, 0] }),
        part(ball(1.1, 0), C.larch, { at: [0, 3, 0], scale: [1, 1.25, 1] }),
        part(ball(0.75, 0), C.larchDeep, { at: [0.55, 2.3, 0.2] }),
        part(ball(0.7, 0), C.larch, { at: [-0.55, 2.5, -0.2] }),
        part(ball(0.6, 0), C.larchDeep, { at: [0, 4.3, 0], scale: [1, 1.3, 1] }),
      ),
  },
  boulder: {
    build: () =>
      sculpt(
        part(ball(1.05, 0), C.rock, { at: [0, 0.3, 0], scale: [1.1, 0.85, 0.95], turn: [0.3, 0.4, 0] }),
        part(ball(0.6, 0), C.rockLight, { at: [0.65, 0.2, 0.45], turn: [1, 0, 0.5] }),
        part(ball(0.7, 0), C.snow, { at: [-0.1, 0.95, 0], scale: [1.1, 0.4, 1] }),
      ),
  },
  stump: {
    build: () =>
      sculpt(
        part(tube(0.42, 0.58, 0.6, 8), C.bark, { at: [0, 0.25, 0] }),
        part(tube(0.38, 0.38, 0.06, 8), C.woodCut, { at: [0, 0.56, 0] }),
        part(tube(0.18, 0.18, 0.08, 8), C.wood, { at: [0, 0.57, 0] }),
        part(ball(0.35, 0), C.snow, { at: [0.45, 0.1, 0.2], scale: [1, 0.5, 1] }),
      ),
  },
  snowman: {
    build: () =>
      sculpt(
        part(ball(0.68), C.white, { at: [0, 0.5, 0] }),
        part(ball(0.48), C.snow, { at: [0, 1.3, 0] }),
        part(tube(0.5, 0.42, 0.14, 8), C.teal, { at: [0, 0.98, 0] }),
        part(tube(0.28, 0.4, 0.42, 6), C.mustard, { at: [0, 1.82, 0], turn: [0, 0, 0.15] }),
        part(cone(0.09, 0.45, 5), C.orange, { at: [0, 1.3, 0.62], turn: [Math.PI / 2, 0, 0] }),
        part(ball(0.06, 0), C.black, { at: [0.17, 1.45, 0.42] }),
        part(ball(0.06, 0), C.black, { at: [-0.17, 1.45, 0.42] }),
        part(tube(0.04, 0.04, 1, 4), C.bark, { at: [0.8, 1, 0], turn: [0, 0, -1] }),
        part(tube(0.04, 0.04, 1, 4), C.bark, { at: [-0.8, 1, 0], turn: [0, 0, 1] }),
      ),
  },
  mogul: {
    onSlope: true,
    build: () => sculpt(part(ball(1.45), C.snowShade, { scale: [1, 0.32, 0.9] })),
  },
  kicker: {
    onSlope: true,
    build: () =>
      sculpt(
        part(box(3.4, 0.22, 3.6), C.wood, { at: [0, 0.5, 0], turn: [0.3, 0, 0] }),
        part(box(0.5, 0.24, 3.62), C.teal, { at: [0, 0.51, 0], turn: [0.3, 0, 0] }),
        part(box(3.42, 0.26, 0.3), C.mustard, { at: [0, 0.98, -1.6], turn: [0.3, 0, 0] }),
        part(box(3, 0.9, 0.3), C.bark, { at: [0, 0.45, -1.45] }),
        part(tube(0.05, 0.05, 1.7, 5), C.plum, { at: [1.85, 0.9, -1.5] }),
        part(tube(0.05, 0.05, 1.7, 5), C.plum, { at: [-1.85, 0.9, -1.5] }),
        part(ball(0.16, 0), C.orange, { at: [1.85, 1.8, -1.5] }),
        part(ball(0.16, 0), C.orange, { at: [-1.85, 1.8, -1.5] }),
      ),
  },
  liftTower: {
    build: () =>
      sculpt(
        part(box(1.7, 1, 1.7), C.rockLight, { at: [0, 0.3, 0] }),
        part(tube(0.28, 0.5, 11, 8), C.steel, { at: [0, 5.5, 0] }),
        part(box(5.6, 0.3, 0.4), C.plum, { at: [0, 10.9, 0] }),
        part(box(0.5, 0.35, 1.8), C.mustard, { at: [2.6, 10.85, 0] }),
        part(box(0.5, 0.35, 1.8), C.mustard, { at: [-2.6, 10.85, 0] }),
      ),
  },
}
