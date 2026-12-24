import * as THREE from 'three'
import type { CharacterSpec } from '../../sculpture/build'
import { ellipsoid, limb, mirrored } from '../../sculpture/shapes'
import { solidPair } from '../../sculpture/solids'

const FUR = 0xfdf8ff
const SHADE = 0xcdc3e6
const BACK = 0xb79f9f
const PINK = 0xf0a3b2
const INK = 0x2a2038

const JOINTS = {
  body: { parent: null, at: [0, 0.34, 0.05] },
  hips: { parent: 'body', at: [0, 0.34, 0.16] },
  chest: { parent: 'body', at: [0, 0.36, -0.06] },
  head: { parent: 'chest', at: [0, 0.5, -0.2] },
  tail: { parent: 'hips', at: [0, 0.42, 0.36] },
  earR: { parent: 'head', at: [0.055, 0.7, -0.2] },
  earL: { parent: 'head', at: [-0.055, 0.7, -0.2] },
  earTipR: { parent: 'earR', at: [0.075, 0.88, -0.18] },
  earTipL: { parent: 'earL', at: [-0.075, 0.88, -0.18] },
  frontR: { parent: 'chest', at: [0.085, 0.3, -0.12] },
  frontL: { parent: 'chest', at: [-0.085, 0.3, -0.12] },
  thighR: { parent: 'hips', at: [0.13, 0.32, 0.17] },
  thighL: { parent: 'hips', at: [-0.13, 0.32, 0.17] },
  footR: { parent: 'thighR', at: [0.15, 0.09, 0.27] },
  footL: { parent: 'thighL', at: [-0.15, 0.09, 0.27] },
} as const

export const hareSculpture = (): CharacterSpec<keyof typeof JOINTS> => {
  const white = { color: FUR }
  const shade = new THREE.Color(SHADE)
  const ink = new THREE.Color(INK)
  const back = new THREE.Color(BACK)
  return {
    joints: JOINTS,
    scale: 0.6,
    organic: [
      {
        surface: 'soft',
        cell: 0.022,
        shapes: [
          ellipsoid([0, 0.36, 0.16], [0.175, 0.185, 0.215], { ...white, bone: 'hips' }),
          ellipsoid([0, 0.38, -0.08], [0.14, 0.155, 0.19], { ...white, bone: 'chest', blend: 0.12 }),
          ellipsoid([0, 0.42, -0.18], [0.105, 0.125, 0.09], { ...white, bone: 'chest', blend: 0.05 }),
          limb([0, 0.44, -0.16], [0, 0.56, -0.24], 0.09, 0.085, { ...white, bone: 'head', blend: 0.07 }),
          ellipsoid([0, 0.61, -0.27], [0.115, 0.11, 0.14], { ...white, bone: 'head', blend: 0.05 }),
          ellipsoid([0, 0.575, -0.375], [0.06, 0.052, 0.055], { ...white, bone: 'head', blend: 0.05 }),
          ...mirrored(
            ellipsoid([0.06, 0.57, -0.31], [0.055, 0.05, 0.06], { ...white, bone: 'head', blend: 0.04 }),
            limb([0.085, 0.31, -0.13], [0.085, 0.08, -0.17], 0.052, 0.036, { ...white, bone: 'frontR', blend: 0.05 }),
            ellipsoid([0.085, 0.045, -0.2], [0.042, 0.036, 0.065], { ...white, bone: 'frontR', blend: 0.03 }),
            ellipsoid([0.135, 0.28, 0.18], [0.09, 0.15, 0.14], { ...white, bone: 'thighR', blend: 0.06 }, [0.3, 0, 0]),
            limb([0.15, 0.09, 0.29], [0.15, 0.045, 0.06], 0.05, 0.042, { ...white, bone: 'footR', blend: 0.04 }),
          ),
        ],
        tint: (color, p, n) => {
          color.lerp(shade, Math.max(0, -n.y) * 0.55 + Math.max(0, 0.16 - p.y) * 1.2)
          color.lerp(back, 0.75 * Math.max(0, n.y - 0.1) * Math.min(1, Math.max(0, p.y - 0.3) * 5))
        },
      },
      {
        surface: 'soft',
        cell: 0.014,
        shapes: mirrored(
          ellipsoid([0.062, 0.79, -0.19], [0.048, 0.13, 0.026], { ...white, bone: 'earR' }, [-0.1, 0.25, -0.12]),
          ellipsoid([0.08, 0.94, -0.17], [0.042, 0.125, 0.024], { ...white, bone: 'earTipR', blend: 0.05 }, [-0.1, 0.25, -0.12]),
          ellipsoid([0.066, 0.85, -0.214], [0.026, 0.15, 0.022], { bone: 'earTipR', color: PINK, blend: 0.012, cut: true }, [-0.1, 0.25, -0.12]),
        ),
        tint: (color, p) => void (p.y > 0.985 && color.copy(ink)),
      },
      {
        surface: 'soft',
        cell: 0.018,
        shapes: [ellipsoid([0, 0.43, 0.385], [0.075, 0.075, 0.07], { ...white, bone: 'tail' })],
        bumps: (x, y, z) => 0.01 * Math.sin(x * 80) * Math.sin(y * 76) * Math.sin(z * 83),
      },
      {
        surface: 'gloss',
        cell: 0.01,
        shapes: [ellipsoid([0, 0.598, -0.428], [0.022, 0.015, 0.015], { bone: 'head', color: PINK })],
      },
    ],
    solids: [
      ...solidPair({ surface: 'lens', bone: 'head', color: INK, geometry: new THREE.SphereGeometry(0.036, 18, 14), at: [0.09, 0.635, -0.325] }),
      ...solidPair({ surface: 'glow', bone: 'head', color: 0xffffff, geometry: new THREE.SphereGeometry(0.009, 8, 6), at: [0.107, 0.65, -0.352] }),
    ],
  }
}
