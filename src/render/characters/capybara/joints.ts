import type { JointSpec } from '../../sculpture/build'

const pair = <Name extends string>(name: Name, right: JointSpec) =>
  ({
    [`${name}R`]: right,
    [`${name}L`]: {
      parent: right.parent?.replace(/R$/, 'L') ?? null,
      at: [-right.at[0], right.at[1], right.at[2]],
    },
  }) as Record<`${Name}R` | `${Name}L`, JointSpec>

export const TAIL_SEGMENTS = 4
export const TAIL_SEGMENT_LENGTH = 0.15

/** Skeleton of a skiing capybara, standing on the snow at Y = 0 and facing -Z. */
export const CAPYBARA_JOINTS = {
  pivot: { parent: null, at: [0, 0.85, 0] },
  hips: { parent: 'pivot', at: [0, 0.84, 0.03] },
  chest: { parent: 'hips', at: [0, 1.12, 0.02] },
  head: { parent: 'chest', at: [0, 1.46, 0] },
  jaw: { parent: 'head', at: [0, 1.54, -0.1] },
  goggles: { parent: 'head', at: [0, 1.76, 0.02] },
  pompom: { parent: 'head', at: [0, 2.06, 0.05] },
  ...pair('ear', { parent: 'head', at: [0.2, 1.84, 0.09] }),
  ...pair('lid', { parent: 'head', at: [0.165, 1.745, -0.185] }),
  ...pair('brow', { parent: 'head', at: [0.15, 1.83, -0.2] }),
  ...pair('armUpper', { parent: 'chest', at: [0.27, 1.3, 0.01] }),
  ...pair('armLower', { parent: 'armUpperR', at: [0.46, 1.12, 0] }),
  ...pair('hand', { parent: 'armLowerR', at: [0.61, 0.95, -0.09] }),
  ...pair('legUpper', { parent: 'hips', at: [0.17, 0.8, 0.03] }),
  ...pair('legLower', { parent: 'legUpperR', at: [0.19, 0.53, -0.03] }),
  ...pair('foot', { parent: 'pivot', at: [0.19, 0.25, 0.04] }),
  tailA1: { parent: 'chest', at: [0.1, 1.38, 0.27] },
  tailA2: { parent: 'tailA1', at: [0.1, 1.23, 0.27] },
  tailA3: { parent: 'tailA2', at: [0.1, 1.08, 0.27] },
  tailA4: { parent: 'tailA3', at: [0.1, 0.93, 0.27] },
  tailB1: { parent: 'chest', at: [0.2, 1.38, 0.24] },
  tailB2: { parent: 'tailB1', at: [0.2, 1.23, 0.24] },
  tailB3: { parent: 'tailB2', at: [0.2, 1.08, 0.24] },
  tailB4: { parent: 'tailB3', at: [0.2, 0.93, 0.24] },
} as const satisfies Record<string, JointSpec>

export type CapybaraJoint = keyof typeof CAPYBARA_JOINTS
