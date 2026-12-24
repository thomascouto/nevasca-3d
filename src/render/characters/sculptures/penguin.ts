import * as THREE from 'three'
import type { CharacterSpec } from '../../sculpture/build'
import type { OrganicPart } from '../../sculpture/organic'
import { ellipsoid, limb, mirrored, pillow, ring } from '../../sculpture/shapes'
import { solidPair } from '../../sculpture/solids'

const COAT = 0x33305c
const BELLY = 0xfff8ee
const BEAK = 0xff8a2f
const GOLD = 0xffc04a
const INK = 0x17101f

const JOINTS = {
  body: { parent: null, at: [0, 0.12, 0] },
  chest: { parent: 'body', at: [0, 0.5, 0] },
  head: { parent: 'chest', at: [0, 0.8, 0] },
  beak: { parent: 'head', at: [0, 0.905, -0.15] },
  flipperR: { parent: 'chest', at: [0.19, 0.68, 0] },
  flipperL: { parent: 'chest', at: [-0.19, 0.68, 0] },
  footR: { parent: null, at: [0.115, 0.07, 0.02] },
  footL: { parent: null, at: [-0.115, 0.07, 0.02] },
  scarf: { parent: 'chest', at: [0.1, 0.72, 0.17] },
} as const

export type PenguinJoint = keyof typeof JOINTS
export type Accessory = 'scarf' | 'beanie'

const ACCESSORIES: Record<Accessory, OrganicPart[]> = {
  scarf: [
    {
      surface: 'soft',
      cell: 0.02,
      shapes: [
        ring([0, 0.755, 0], 0.152, 0.052, { bone: 'chest', color: 0x15a39e, height: 0.95, ribs: { count: 18, depth: 0.01 } }, [0.08, 0, 0.05]),
        pillow([0.1, 0.6, 0.215], [0.05, 0.14, 0.022], 0.02, { bone: 'scarf', color: 0x15a39e, blend: 0.03 }, [0.15, 0, 0.1]),
        pillow([0.11, 0.515, 0.23], [0.054, 0.02, 0.026], 0.015, { bone: 'scarf', color: BELLY, blend: 0.004 }, [0.15, 0, 0.1]),
      ],
    },
  ],
  beanie: [
    {
      surface: 'soft',
      cell: 0.02,
      shapes: [
        ellipsoid([0, 1.04, 0.02], [0.165, 0.15, 0.165], { bone: 'head', color: 0xff6a3d, ribs: { count: 14, depth: 0.012 } }),
        pillow([0, 0.91, 0.02], [0.25, 0.1, 0.25], 0.02, { bone: 'head', color: 0xff6a3d, blend: 0.01, cut: true }),
        ring([0, 1.02, 0.015], 0.153, 0.032, { bone: 'head', color: BELLY, blend: 0.006, height: 1.2, ribs: { count: 18, depth: 0.011 } }),
        ellipsoid([0.02, 1.205, 0.03], [0.055, 0.052, 0.055], { bone: 'head', color: BELLY, blend: 0.006 }),
      ],
    },
  ],
}

export const penguinSculpture = (accessory: Accessory): CharacterSpec<PenguinJoint> => ({
  joints: JOINTS,
  scale: 0.7,
  organic: [
    {
      surface: 'soft',
      cell: 0.021,
      shapes: [
        ellipsoid([0, 0.38, 0.02], [0.262, 0.32, 0.25], { bone: 'body', color: COAT }),
        ellipsoid([0, 0.62, 0.01], [0.195, 0.24, 0.185], { bone: 'chest', color: COAT, blend: 0.12 }),
        ellipsoid([0, 0.91, 0], [0.17, 0.165, 0.172], { bone: 'head', color: COAT, blend: 0.07 }),
        limb([0, 0.2, 0.2], [0, 0.12, 0.33], 0.075, 0.03, { bone: 'body', color: COAT, blend: 0.07 }),
        ellipsoid([0, 0.4, -0.075], [0.215, 0.285, 0.198], { bone: 'body', color: BELLY, blend: 0.015 }),
        ellipsoid([0, 0.62, -0.06], [0.148, 0.2, 0.152], { bone: 'chest', color: BELLY, blend: 0.05 }),
        ...mirrored(
          ellipsoid([0.066, 0.915, -0.085], [0.085, 0.098, 0.1], { bone: 'head', color: BELLY, blend: 0.012 }),
          ellipsoid([0.125, 0.79, -0.04], [0.055, 0.07, 0.07], { bone: 'head', color: GOLD, blend: 0.03 }),
        ),
      ],
    },
    {
      surface: 'soft',
      cell: 0.018,
      shapes: mirrored(
        ellipsoid([0.262, 0.53, 0.01], [0.034, 0.215, 0.09], { bone: 'flipperR', color: COAT }, [0, 0, 0.3]),
      ),
    },
    {
      surface: 'gloss',
      cell: 0.014,
      shapes: [
        limb([0, 0.915, -0.15], [0, 0.89, -0.285], 0.052, 0.016, { bone: 'head', color: BEAK }),
        limb([0, 0.878, -0.15], [0, 0.866, -0.25], 0.034, 0.013, { bone: 'beak', color: 0xe06a1c, blend: 0.004 }),
      ],
    },
    {
      surface: 'gloss',
      cell: 0.017,
      shapes: mirrored(
        ellipsoid([0.115, 0.05, 0], [0.062, 0.042, 0.075], { bone: 'footR', color: BEAK }),
        ...[-0.05, 0, 0.05].map((x) =>
          limb([0.115 + x * 0.4, 0.04, -0.03], [0.115 + x, 0.026, -0.14], 0.03, 0.022, { bone: 'footR', color: BEAK, blend: 0.03 }),
        ),
      ),
    },
    ...ACCESSORIES[accessory],
  ],
  solids: [
    ...solidPair({ surface: 'lens', bone: 'head', color: INK, geometry: new THREE.SphereGeometry(0.031, 18, 14), at: [0.08, 0.945, -0.158] }),
    ...solidPair({ surface: 'glow', bone: 'head', color: 0xffffff, geometry: new THREE.SphereGeometry(0.009, 8, 6), at: [0.089, 0.959, -0.185] }),
    ...solidPair({ surface: 'soft', bone: 'head', color: 0xffa2a2, geometry: new THREE.SphereGeometry(0.026, 14, 10), at: [0.118, 0.89, -0.148], scale: [1, 0.7, 0.5], turn: [0, -0.6, 0] }),
  ],
})
