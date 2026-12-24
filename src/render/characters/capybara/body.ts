import * as THREE from 'three'
import type { OrganicPart } from '../../sculpture/organic'
import { ellipsoid, limb, mirrored, pillow } from '../../sculpture/shapes'
import { type SolidPart, solidPair } from '../../sculpture/solids'

export interface FurColors {
  base: number
  deep: number
  pale: number
}

const smoothstep = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** Fine directional streaks that read as short fur. */
const streaks = (p: THREE.Vector3): number =>
  Math.sin(p.x * 95 + Math.sin(p.y * 31) * 2.2) * Math.sin(p.z * 24 + p.y * 47 + p.x * 13)

const EYE = { x: 0.165, y: 1.745, z: -0.185, radius: 0.066 }

/** Head: a long, blunt muzzle on a rounded skull, the capybara's signature. */
export function capybaraHead(fur: FurColors): OrganicPart[] {
  const deep = new THREE.Color(fur.deep)
  const pale = new THREE.Color(fur.pale)
  const skin = { bone: 'head', color: fur.base }
  return [
    {
      surface: 'soft',
      cell: 0.021,
      shapes: [
        ellipsoid([0, 1.71, 0.03], [0.245, 0.225, 0.25], skin),
        limb([0, 1.69, -0.08], [0, 1.655, -0.36], 0.195, 0.15, { ...skin, blend: 0.14 }),
        pillow([0, 1.645, -0.42], [0.15, 0.125, 0.12], 0.095, { ...skin, blend: 0.1 }),
        limb([0, 1.5, 0.05], [0, 1.4, 0.03], 0.17, 0.15, { ...skin, blend: 0.12 }),
        ...mirrored(
          ellipsoid([0.115, 1.6, -0.16], [0.135, 0.125, 0.16], { ...skin, blend: 0.1 }),
          ellipsoid([0.075, 1.585, -0.45], [0.075, 0.07, 0.075], { ...skin, blend: 0.06 }),
          ellipsoid([0.15, 1.81, -0.14], [0.085, 0.045, 0.09], { ...skin, blend: 0.08 }, [0, 0.4, -0.2]),
          ellipsoid([EYE.x, EYE.y, EYE.z], [0.072, 0.066, 0.07], { ...skin, color: fur.deep, blend: 0.03, cut: true }),
        ),
        ellipsoid([0, 1.585, -0.56], [0.012, 0.075, 0.035], { ...skin, color: fur.deep, blend: 0.03, cut: true }),
      ],
      tint: (color, p, n) => {
        color.lerp(deep, 0.75 * smoothstep(-0.36, -0.55, p.z) * smoothstep(1.6, 1.7, p.y))
        color.lerp(deep, 0.35 * smoothstep(0.55, 1, n.y))
        color.lerp(pale, 0.6 * smoothstep(1.63, 1.5, p.y))
        color.lerp(pale, 0.35 * smoothstep(0.09, 0.17, Math.abs(p.x)) * smoothstep(-0.05, -0.2, p.z) * smoothstep(1.72, 1.62, p.y))
        color.multiplyScalar(1 + 0.05 * streaks(p))
      },
    },
    {
      surface: 'soft',
      cell: 0.014,
      shapes: mirrored(
        ellipsoid([0.225, 1.87, 0.1], [0.07, 0.085, 0.05], { bone: 'earR', color: fur.deep }, [0, -0.5, -0.35]),
        ellipsoid([0.245, 1.88, 0.055], [0.042, 0.055, 0.035], { bone: 'earR', color: fur.pale, blend: 0.015, cut: true }, [0, -0.5, -0.35]),
      ),
    },
    {
      surface: 'soft',
      cell: 0.016,
      shapes: [
        limb([0, 1.525, -0.12], [0, 1.505, -0.4], 0.1, 0.07, { bone: 'jaw', color: fur.pale }),
        ellipsoid([0, 1.5, -0.42], [0.075, 0.045, 0.06], { bone: 'jaw', color: fur.pale, blend: 0.05 }),
      ],
      tint: (color, p) => color.multiplyScalar(1 + 0.04 * streaks(p)),
    },
    {
      surface: 'gloss',
      cell: 0.013,
      shapes: [
        pillow([0, 1.695, -0.525], [0.082, 0.05, 0.035], 0.033, { bone: 'head', color: 0x3a2028 }),
        ...mirrored(
          ellipsoid([0.043, 1.69, -0.565], [0.02, 0.013, 0.022], { bone: 'head', color: 0x120a10, blend: 0.012, cut: true }, [0, 0, 0.5]),
        ),
      ],
    },
    {
      surface: 'soft',
      cell: 0.012,
      shapes: mirrored(
        limb([0.105, 1.845, -0.225], [0.195, 1.835, -0.175], 0.017, 0.013, { bone: 'browR', color: fur.deep }),
      ),
    },
  ]
}

const lidCap = (): THREE.BufferGeometry =>
  new THREE.SphereGeometry(EYE.radius * 1.13, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)

/** Eyes, lids and the two front teeth. */
export function capybaraFace(fur: FurColors): SolidPart[] {
  const eye = new THREE.SphereGeometry(EYE.radius, 22, 16)
  const spark = new THREE.SphereGeometry(1, 10, 8)
  const tooth = new THREE.CapsuleGeometry(0.021, 0.035, 4, 10)
  return [
    ...solidPair({ surface: 'lens', bone: 'headR', color: 0x170d18, geometry: eye, at: [EYE.x, EYE.y, EYE.z] }),
    ...solidPair({ surface: 'glow', bone: 'headR', color: 0xffffff, geometry: spark, at: [0.187, 1.772, -0.239], scale: 0.014 }),
    ...solidPair({ surface: 'glow', bone: 'headR', color: 0xd9c9ea, geometry: spark, at: [0.165, 1.722, -0.247], scale: 0.007 }),
    ...solidPair({ surface: 'soft', bone: 'lidR', color: fur.deep, geometry: lidCap(), at: [EYE.x, EYE.y, EYE.z] }),
    ...solidPair({ surface: 'gloss', bone: 'headR', color: 0xfff1d6, geometry: tooth, at: [0.0225, 1.515, -0.49], scale: [1, 1, 0.55] }),
  ].map((part) => ({ ...part, bone: part.bone.replace(/^head[RL]$/, 'head') }))
}
