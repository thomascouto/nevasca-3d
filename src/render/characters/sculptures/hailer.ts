import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp } from '../../../core/math'
import type { CharacterSpec } from '../../sculpture/build'
import { type Shape, ellipsoid, limb, mirrored, pillow, ring } from '../../sculpture/shapes'
import type { SolidPart } from '../../sculpture/solids'

const FROST = 0xe4f1ff
const SHADOW = 0x6d86cf
const HOLLOW = 0x243063
const ICE = 0x86dcf2
const BARK = 0x5d3f3a
const STRAP = 0x4b2c5e
const FLAG = 0xe2457f
const FLAG_TRIM = 0xffe3a8
const SIGN = 0xf6b93b
const SIGN_INK = 0x33224a
const METAL = 0x8f96b8

export const TAIL_SEGMENTS = 5
export const TAIL_LENGTH = 0.26
const tailAt = (index: number) => [0.3, 1.86 - index * TAIL_LENGTH, 0.42] as const

const JOINTS = {
  board: { parent: null, at: [0, 0.1, 0] },
  base: { parent: 'board', at: [0, 0.2, 0] },
  belly: { parent: 'base', at: [0, 1.05, 0] },
  head: { parent: 'belly', at: [0, 1.88, -0.04] },
  jaw: { parent: 'head', at: [0, 2.12, -0.2] },
  browR: { parent: 'head', at: [0.2, 2.56, -0.4] },
  browL: { parent: 'head', at: [-0.24, 2.6, -0.4] },
  eyeR: { parent: 'head', at: [0.2, 2.4, -0.4] },
  eyeL: { parent: 'head', at: [-0.21, 2.42, -0.38] },
  armR: { parent: 'belly', at: [0.46, 1.58, 0] },
  foreR: { parent: 'armR', at: [1.12, 1.42, -0.04] },
  handR: { parent: 'foreR', at: [1.56, 1.72, -0.18] },
  armL: { parent: 'belly', at: [-0.46, 1.57, 0] },
  foreL: { parent: 'armL', at: [-1.05, 1.28, -0.12] },
  tail1: { parent: 'belly', at: tailAt(0) },
  tail2: { parent: 'tail1', at: tailAt(1) },
  tail3: { parent: 'tail2', at: tailAt(2) },
  tail4: { parent: 'tail3', at: tailAt(3) },
  tail5: { parent: 'tail4', at: tailAt(4) },
} as const

type HailerJoint = keyof typeof JOINTS

export const TAIL_JOINTS = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'] as const

export const packed = (x: number, y: number, z: number): number =>
  0.022 * Math.sin(x * 7 + 1) * Math.sin(y * 8 + 2) * Math.sin(z * 7.4) +
  0.008 * Math.sin(x * 21) * Math.sin(y * 23 + 1) * Math.sin(z * 19 + 2)

const twig = (bone: string, from: [number, number, number], to: [number, number, number], start: number, end: number): Shape =>
  limb(from, to, start, end, { bone, color: BARK, blend: 0.04, ribs: { count: 5, depth: 0.005 } })

const shard = () => {
  const crystal = new THREE.CylinderGeometry(0.015, 0.13, 1, 5, 1).translate(0, 0.5, 0).toNonIndexed()
  crystal.computeVertexNormals()
  return crystal
}

const crown = (): SolidPart[] => {
  const crystal = shard()
  const white = new THREE.Color(0xffffff)
  const spikes: [at: [number, number, number], turn: [number, number, number], size: number][] = [
    [[0, 2.72, -0.3], [-0.5, 0, 0.08], 0.42],
    [[0.03, 2.8, -0.14], [-0.15, 0, -0.1], 0.62],
    [[-0.02, 2.82, 0.04], [0.25, 0, 0.1], 0.72],
    [[0.03, 2.74, 0.22], [0.65, 0, -0.08], 0.58],
    [[-0.01, 2.58, 0.36], [1.05, 0, 0.06], 0.42],
    [[0.16, 2.74, 0.02], [0.1, 0, -0.55], 0.34],
    [[-0.17, 2.74, 0.08], [0.2, 0, 0.55], 0.36],
  ]
  return spikes.map(([at, turn, size]) => ({
    surface: 'gloss',
    bone: 'head',
    color: ICE,
    geometry: crystal,
    at,
    turn,
    scale: [size * 1.1, size, size * 1.1],
    tint: (color, p) => color.lerp(white, clamp((p.y - at[1]) / size, 0, 1) * 0.75),
  }))
}

const grin = (): SolidPart[] => {
  const chip = shard()
  const teeth = (bone: string, y: number, spread: readonly number[], sizes: readonly number[], isUpper: boolean): SolidPart[] =>
    spread.map((x, index) => ({
      surface: 'gloss',
      bone,
      color: 0xd5f6ff,
      geometry: chip,
      at: [x, y + Math.abs(x) * 0.16, -0.475 + x * x * 0.9],
      turn: [isUpper ? Math.PI : 0, 0, x * 0.5],
      scale: [0.36, sizes[index], 0.3],
    }))
  return [
    ...teeth('head', 2.235, [-0.25, -0.15, -0.04, 0.08, 0.19, 0.28], [0.1, 0.15, 0.1, 0.16, 0.11, 0.08], true),
    ...teeth('jaw', 2.045, [-0.2, -0.09, 0.03, 0.14, 0.23], [0.09, 0.13, 0.1, 0.14, 0.08], false),
  ]
}

const eye = (bone: 'eyeR' | 'eyeL', at: [number, number, number], radius: number): SolidPart[] => {
  const rim = new THREE.Color(0x19b7dd)
  return [
    {
      surface: 'glow',
      bone,
      color: 0xd9ffff,
      geometry: new THREE.SphereGeometry(radius, 24, 18),
      at,
      tint: (color, p) => {
        color.lerp(rim, clamp(Math.hypot(p.x - at[0], p.y - at[1]) / radius, 0, 1) ** 2)
      },
    },
    { surface: 'lens', bone, color: 0x101a3a, geometry: new THREE.SphereGeometry(radius * 0.42, 16, 12), at: [at[0] * 0.92, at[1] - radius * 0.08, at[2] - radius * 0.8], scale: [1, 1, 0.55] },
    { surface: 'glow', bone, color: 0xffffff, geometry: new THREE.SphereGeometry(radius * 0.13, 10, 8), at: [at[0] * 0.92 + radius * 0.2, at[1] + radius * 0.2, at[2] - radius * 1.02] },
  ]
}

const signboard = (): SolidPart[] => {
  const arrow = new THREE.Shape([
    new THREE.Vector2(-0.52, -1.25),
    new THREE.Vector2(0.52, -1.25),
    new THREE.Vector2(0.52, 0.85),
    new THREE.Vector2(0, 1.6),
    new THREE.Vector2(-0.52, 0.85),
  ])
  const outline = (scale: number, depth: number) =>
    new THREE.ExtrudeGeometry(new THREE.Shape(arrow.getPoints().map((point) => point.clone().multiplyScalar(scale))), {
      depth,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.02,
      bevelSegments: 3,
    }).rotateX(-Math.PI / 2)
  const bolt = new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14)
  return [
    { surface: 'gloss', bone: 'board', color: SIGN_INK, geometry: outline(1, 0.05), at: [0, 0.05, 0] },
    { surface: 'gloss', bone: 'board', color: SIGN, geometry: outline(0.9, 0.05), at: [0, 0.075, 0] },
    ...[-0.82, 0.88].map((z): SolidPart => ({ surface: 'lens', bone: 'board', color: METAL, geometry: bolt, at: [0, 0.165, z] })),
  ]
}

const pole = (): SolidPart[] => {
  const from = new THREE.Vector3(-1.05, 1.28, -0.12)
  const to = new THREE.Vector3(-1.72, 0.42, -0.5)
  const axis = to.clone().sub(from)
  const { x, y, z } = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), axis.clone().normalize()),
  )
  const along = (amount: number): [number, number, number] => {
    const point = from.clone().addScaledVector(axis, amount)
    return [point.x, point.y, point.z]
  }
  return [
    { surface: 'gloss', bone: 'foreL', color: METAL, geometry: new THREE.CapsuleGeometry(0.032, axis.length() * 1.15, 4, 12), at: along(0.45), turn: [x, y, z] },
    { surface: 'gloss', bone: 'foreL', color: FLAG, geometry: new THREE.CapsuleGeometry(0.055, 0.24, 4, 12), at: along(-0.05), turn: [x, y, z] },
    { surface: 'gloss', bone: 'foreL', color: SIGN_INK, geometry: new THREE.TorusGeometry(0.11, 0.022, 8, 24).rotateX(Math.PI / 2), at: along(0.88), turn: [x, y, z] },
  ]
}

/** Monocle made from half of a pair of lost goggles. */
const monocle = (): SolidPart[] => [
  { surface: 'gloss', bone: 'head', color: 0xff6a3d, geometry: new THREE.TorusGeometry(0.185, 0.036, 12, 36), at: [-0.215, 2.42, -0.47], turn: [0.06, 0.32, 0] },
  { surface: 'gloss', bone: 'head', color: STRAP, geometry: new RoundedBoxGeometry(0.1, 0.09, 0.05, 3, 0.02), at: [-0.41, 2.44, -0.37], turn: [0, 1, 0] },
]

export const hailerSculpture = (): CharacterSpec<HailerJoint> => {
  const shade = new THREE.Color(SHADOW)
  const strapTurn = [0.12, 0, -0.62] as const
  const frosty = (color: THREE.Color, p: THREE.Vector3, n: THREE.Vector3) => {
    if (color.b > 0.7 && color.r > 0.6) color.lerp(shade, clamp(Math.max(0, 0.2 - n.y) * 0.5 + Math.max(0, 0.9 - p.y) * 0.35, 0, 0.8))
  }
  const ammo = Array.from({ length: 6 }, (_, index) => {
    const angle = -Math.PI / 2 + (index - 2.5) * 0.36
    const spot = new THREE.Vector3(Math.cos(angle) * 0.76, 0, Math.sin(angle) * 0.75)
    spot.applyEuler(new THREE.Euler(...strapTurn)).add(new THREE.Vector3(0, 1.4, 0))
    return ellipsoid([spot.x, spot.y, spot.z], [0.125, 0.12, 0.12], { bone: 'belly', color: 0xffffff, blend: 0.012 })
  })
  return {
    joints: JOINTS,
    scale: 1.7,
    organic: [
      {
        surface: 'snow',
        cell: 0.05,
        bumps: packed,
        tint: frosty,
        shapes: [
          ellipsoid([0, 0.62, 0.04], [0.86, 0.6, 0.8], { bone: 'base', color: FROST }),
          ...mirrored(ellipsoid([0.38, 0.32, -0.36], [0.3, 0.2, 0.36], { bone: 'base', color: FROST, blend: 0.16 })),
          ellipsoid([0.03, 1.4, 0], [0.68, 0.56, 0.62], { bone: 'belly', color: FROST, blend: 0.12 }),
          ...mirrored(ellipsoid([0.5, 1.62, 0], [0.24, 0.22, 0.24], { bone: 'belly', color: FROST, blend: 0.14 })),
          ellipsoid([0, 2.4, 0], [0.5, 0.46, 0.46], { bone: 'head', color: FROST, blend: 0.08 }),
          limb([-0.2, 2.62, 0.05], [0.12, 2.74, 0.12], 0.26, 0.18, { bone: 'head', color: FROST, blend: 0.2 }),
          ...mirrored(ellipsoid([0.33, 2.22, -0.2], [0.2, 0.17, 0.2], { bone: 'head', color: FROST, blend: 0.12 })),
          limb([0.07, 2.52, -0.5], [0.4, 2.63, -0.34], 0.075, 0.055, { bone: 'browR', color: FROST, blend: 0.05 }),
          limb([-0.06, 2.6, -0.47], [-0.4, 2.72, -0.32], 0.075, 0.055, { bone: 'browL', color: FROST, blend: 0.05 }),
          ellipsoid([0.2, 2.4, -0.44], [0.13, 0.12, 0.12], { bone: 'head', color: HOLLOW, blend: 0.03, cut: true }),
          ellipsoid([-0.21, 2.42, -0.43], [0.17, 0.17, 0.14], { bone: 'head', color: HOLLOW, blend: 0.03, cut: true }),
          pillow([0.02, 2.12, -0.42], [0.36, 0.13, 0.28], 0.12, { bone: 'jaw', color: HOLLOW, blend: 0.04, cut: true }, [0, 0, 0.1]),
        ],
      },
      {
        surface: 'snow',
        cell: 0.04,
        bumps: packed,
        tint: frosty,
        shapes: [
          limb([-0.3, 2.06, -0.26], [0, 1.96, -0.46], 0.1, 0.11, { bone: 'jaw', color: FROST }),
          limb([0, 1.96, -0.46], [0.32, 2.1, -0.26], 0.11, 0.1, { bone: 'jaw', color: FROST, blend: 0.06 }),
          ellipsoid([0, 1.97, -0.24], [0.32, 0.1, 0.24], { bone: 'jaw', color: FROST, blend: 0.08 }),
        ],
      },
      {
        surface: 'soft',
        cell: 0.028,
        shapes: [
          twig('armR', [0.28, 1.62, 0], [1.12, 1.42, -0.04], 0.12, 0.075),
          twig('foreR', [1.12, 1.42, -0.04], [1.56, 1.72, -0.18], 0.075, 0.06),
          twig('foreR', [1.3, 1.54, -0.1], [1.48, 1.42, 0.1], 0.045, 0.032),
          twig('handR', [1.56, 1.72, -0.18], [1.84, 1.8, -0.36], 0.055, 0.036),
          twig('handR', [1.56, 1.72, -0.18], [1.76, 1.98, -0.22], 0.055, 0.036),
          twig('handR', [1.56, 1.72, -0.18], [1.58, 1.98, -0.36], 0.055, 0.036),
          twig('handR', [1.56, 1.72, -0.18], [1.7, 1.66, -0.42], 0.05, 0.034),
        ],
      },
      {
        surface: 'soft',
        cell: 0.028,
        shapes: [
          twig('armL', [-0.28, 1.62, 0], [-1.05, 1.28, -0.12], 0.12, 0.07),
          twig('armL', [-0.78, 1.42, -0.06], [-0.92, 1.66, 0.04], 0.045, 0.032),
          twig('foreL', [-1.05, 1.28, -0.12], [-1.16, 1.18, -0.3], 0.07, 0.038),
          twig('foreL', [-1.05, 1.28, -0.12], [-0.94, 1.14, -0.26], 0.058, 0.036),
          twig('foreL', [-1.05, 1.28, -0.12], [-1.22, 1.32, -0.24], 0.058, 0.036),
        ],
      },
      {
        surface: 'soft',
        cell: 0.03,
        shapes: [
          ellipsoid([0, 2.29, -0.56], [0.085, 0.085, 0.17], { bone: 'head', color: 0x7a4a35, ribs: { count: 9, depth: 0.028 } }, [0.15, 0, 0]),
          ellipsoid([0, 2.27, -0.68], [0.055, 0.055, 0.09], { bone: 'head', color: 0x9b6544, blend: 0.02, ribs: { count: 7, depth: 0.018 } }, [0.15, 0, 0]),
        ],
      },
      {
        surface: 'soft',
        cell: 0.034,
        shapes: [
          ring([0, 1.4, 0], 0.705, 0.05, { bone: 'belly', color: STRAP, depth: 0.97, height: 1.9 }, strapTurn),
          ...ammo,
        ],
      },
      {
        surface: 'soft',
        cell: 0.032,
        shapes: [
          ring([0, 1.9, 0], 0.4, 0.085, { bone: 'belly', color: FLAG, height: 1.15, ribs: { count: 16, depth: 0.018 } }, [0.08, 0, 0.06]),
          ellipsoid([0.3, 1.88, 0.36], [0.13, 0.12, 0.12], { bone: 'belly', color: FLAG, blend: 0.03 }),
          ...TAIL_JOINTS.map((bone, index) => {
            const [x, y, z] = tailAt(index)
            const width = 0.19 - index * 0.024
            return pillow([x, y - TAIL_LENGTH / 2, z], [width, TAIL_LENGTH * 0.58, 0.032], 0.03, { bone, color: index % 2 ? FLAG_TRIM : FLAG, blend: 0.012 })
          }),
        ],
      },
    ],
    solids: [
      ...crown(),
      ...grin(),
      ...eye('eyeR', [0.2, 2.4, -0.37], 0.105),
      ...eye('eyeL', [-0.21, 2.42, -0.35], 0.145),
      ...monocle(),
      ...pole(),
      ...signboard(),
    ],
  }
}
