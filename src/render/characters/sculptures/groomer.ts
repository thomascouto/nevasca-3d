import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { CharacterSpec } from '../../sculpture/build'
import { pillow } from '../../sculpture/shapes'
import { type SolidPart, solidPair } from '../../sculpture/solids'

const PAINT = 0xff6a3d
const PAINT_DEEP = 0xd94c26
const CREAM = 0xfff3e2
const MUSTARD = 0xf6b93b
export const METAL = 0xb9bfd2
const DARK = 0x2f2942
const RUBBER = 0x3a3350
const LAMP = 0xfff0b8

export const TRACK = { x: 1.35, width: 0.95, low: 0.1, radius: 0.48, front: -1.75, back: 1.75 }
export const WHEELS = [-1.75, -0.95, -0.2, 0.55, 1.75] as const

const JOINTS = {
  chassis: { parent: null, at: [0, 0.6, 0] },
  blade: { parent: 'chassis', at: [0, 0.75, -2] },
  tiller: { parent: 'chassis', at: [0, 0.55, 2.55] },
  beacon: { parent: 'chassis', at: [0, 2.95, 0.05] },
  ...Object.fromEntries(
    WHEELS.map((z, index) => [`wheel${index}`, { parent: null, at: [0, TRACK.low + TRACK.radius, z] }]),
  ),
} as Record<'chassis' | 'blade' | 'tiller' | 'beacon' | `wheel${number}`, { parent: string | null; at: [number, number, number] }>

export const rounded = (width: number, height: number, depth: number, radius = 0.08) =>
  new RoundedBoxGeometry(width, height, depth, 3, radius)

const across = (radius: number, length: number, sides = 24) =>
  new THREE.CylinderGeometry(radius, radius, length, sides).rotateZ(Math.PI / 2)

/** Point and tilt at a distance along the loop a track runs around. */
export function onTrack(distance: number, inset = 0): { y: number; z: number; angle: number } {
  const straight = TRACK.back - TRACK.front
  const radius = TRACK.radius - inset
  const bend = Math.PI * TRACK.radius
  const total = 2 * (straight + bend)
  const middle = TRACK.low + TRACK.radius
  let s = ((distance % total) + total) % total
  if (s < straight) return { y: middle - radius, z: TRACK.front + s, angle: Math.PI }
  s -= straight
  if (s < bend) {
    const angle = (s / bend) * Math.PI
    return { y: middle - Math.cos(angle) * radius, z: TRACK.back + Math.sin(angle) * radius, angle: Math.PI - angle }
  }
  s -= bend
  if (s < straight) return { y: middle + radius, z: TRACK.back - s, angle: 0 }
  s -= straight
  const angle = (s / bend) * Math.PI
  return { y: middle + Math.cos(angle) * radius, z: TRACK.front - Math.sin(angle) * radius, angle: -angle }
}

export const TRACK_LENGTH = 2 * (TRACK.back - TRACK.front + Math.PI * TRACK.radius)

function beltGeometry(): THREE.BufferGeometry {
  const loop = (inset: number) =>
    Array.from({ length: 72 }, (_, index) => {
      const { y, z } = onTrack((index / 72) * TRACK_LENGTH, inset)
      return new THREE.Vector2(z, y)
    })
  const shape = new THREE.Shape(loop(0.035))
  shape.holes.push(new THREE.Path(loop(0.11)))
  return new THREE.ExtrudeGeometry(shape, { depth: TRACK.width - 0.06, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 2, steps: 1 })
    .translate(0, 0, -(TRACK.width - 0.06) / 2)
    .rotateY(-Math.PI / 2)
}

function bladeGeometry(): THREE.BufferGeometry {
  const profile = new THREE.Shape()
  const outer = Array.from({ length: 13 }, (_, index) => {
    const angle = -0.75 + (index / 12) * 1.5
    return new THREE.Vector2(-Math.cos(angle) * 0.75 + 0.75, Math.sin(angle) * 0.75)
  })
  profile.setFromPoints([...outer, ...outer.toReversed().map((point) => new THREE.Vector2(point.x + 0.09, point.y * 0.97))])
  return new THREE.ExtrudeGeometry(profile, { depth: 3.9, bevelSize: 0.025, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 12 })
    .translate(0, 0, -1.95)
    .rotateY(-Math.PI / 2)
    .rotateY(Math.PI)
}

const chassis = (part: Omit<SolidPart, 'bone' | 'surface'> & { surface?: SolidPart['surface'] }): SolidPart => ({
  surface: 'gloss',
  bone: 'chassis',
  ...part,
})

const lamps = (): SolidPart[] =>
  [-0.66, -0.22, 0.22, 0.66].flatMap((x) => [
    chassis({ color: DARK, geometry: new THREE.CylinderGeometry(0.13, 0.1, 0.14, 18).rotateX(Math.PI / 2), at: [x, 2.98, -0.72] }),
    chassis({ surface: 'glow', color: LAMP, geometry: new THREE.SphereGeometry(0.105, 18, 10), at: [x, 2.98, -0.78], scale: [1, 1, 0.4] }),
  ])

export const groomerSculpture = (): CharacterSpec<keyof typeof JOINTS> => {
  const cream = new THREE.Color(CREAM)
  const deep = new THREE.Color(PAINT_DEEP)
  const belt = beltGeometry()
  return {
    joints: JOINTS,
    scale: 2.4,
    organic: [
      {
        surface: 'gloss',
        cell: 0.05,
        shapes: [
          pillow([0, 2.2, -0.05], [1.02, 0.74, 0.86], 0.24, { bone: 'chassis', color: PAINT }),
          pillow([0, 2.2, -0.05], [0.92, 0.64, 0.76], 0.18, { bone: 'chassis', color: 0x6b5a7a, blend: 0.01, cut: true }),
          pillow([0, 2.34, -0.9], [0.84, 0.42, 0.3], 0.12, { bone: 'chassis', color: DARK, blend: 0.02, cut: true }),
          pillow([0, 2.4, 0.85], [0.66, 0.28, 0.3], 0.12, { bone: 'chassis', color: DARK, blend: 0.02, cut: true }),
          pillow([1.05, 2.36, -0.12], [0.3, 0.4, 0.6], 0.12, { bone: 'chassis', color: DARK, blend: 0.02, cut: true }),
          pillow([-1.05, 2.36, -0.12], [0.3, 0.4, 0.6], 0.12, { bone: 'chassis', color: DARK, blend: 0.02, cut: true }),
        ],
        tint: (color, p) => void (p.y > 2.83 && color.lerp(cream, 0.95)),
      },
    ],
    solids: [
      chassis({ surface: 'glass', color: 0xbfe6f2, geometry: rounded(1.96, 1.3, 1.64, 0.2), at: [0, 2.2, -0.05] }),
      chassis({
        color: PAINT,
        geometry: rounded(2.35, 0.72, 3.9, 0.2),
        at: [0, 1.25, 0.05],
        tint: (color, p, n) => {
          if (Math.abs(n.x) > 0.8 && p.y > 1.2 && p.y < 1.36) color.copy(cream)
          else if (p.y < 1.02) color.copy(deep)
        },
      }),
      chassis({ color: DARK, geometry: rounded(1.6, 0.5, 4.2, 0.15), at: [0, 0.75, 0.05] }),
      chassis({ color: PAINT, geometry: rounded(1.9, 0.55, 1.15, 0.16), at: [0, 1.75, 1.42] }),
      ...[0, 1, 2, 3, 4].map((slat) =>
        chassis({ color: DARK, geometry: rounded(1.3, 0.045, 0.08, 0.02), at: [0, 1.62 + slat * 0.085, 2] }),
      ),
      ...solidPair(chassis({ color: METAL, geometry: new THREE.CylinderGeometry(0.075, 0.075, 1.15, 18), at: [0.75, 2.4, 1.3] })),
      ...solidPair(chassis({ color: DARK, geometry: new THREE.CylinderGeometry(0.1, 0.1, 0.55, 18), at: [0.75, 2.25, 1.3] })),
      ...solidPair(chassis({ color: METAL, geometry: new THREE.CapsuleGeometry(0.028, 1, 4, 10), at: [1.12, 2.1, 0.85], turn: [0.1, 0, 0] })),
      ...solidPair(chassis({ color: DARK, geometry: new THREE.CapsuleGeometry(0.025, 0.3, 4, 8), at: [1.16, 2.35, -0.88], turn: [0, 0, 1.2] })),
      ...solidPair(chassis({ color: DARK, geometry: rounded(0.16, 0.34, 0.08, 0.035), at: [1.33, 2.4, -0.9] })),
      ...solidPair(chassis({ color: DARK, geometry: new THREE.CylinderGeometry(0.17, 0.14, 0.12, 20).rotateX(Math.PI / 2), at: [0.82, 1.32, -1.9] })),
      ...solidPair(chassis({ surface: 'glow', color: LAMP, geometry: new THREE.SphereGeometry(0.14, 20, 12), at: [0.82, 1.32, -1.95], scale: [1, 1, 0.35] })),
      ...[-0.3, -0.1, 0.1, 0.3].map((x) =>
        chassis({ color: DARK, geometry: rounded(0.09, 0.28, 0.06, 0.03), at: [x, 1.3, -1.9] }),
      ),
      ...solidPair(chassis({ color: PAINT_DEEP, geometry: rounded(0.98, 0.1, 4.1, 0.05), at: [1.38, 1.22, 0] })),
      chassis({ color: DARK, geometry: rounded(1.75, 0.09, 0.14, 0.04), at: [0, 2.97, -0.62] }),
      ...lamps(),
      { surface: 'gloss', bone: 'beacon', color: DARK, geometry: new THREE.CylinderGeometry(0.14, 0.16, 0.08, 20), at: [0.55, 2.98, 0.35] },
      { surface: 'glow', bone: 'beacon', color: 0xffa21f, geometry: new THREE.CapsuleGeometry(0.1, 0.1, 6, 16), at: [0.55, 3.08, 0.35] },
      ...solidPair({ surface: 'soft', bone: 'chassis', color: RUBBER, geometry: belt, at: [TRACK.x, 0, 0] }),
      ...WHEELS.flatMap((z, index) =>
        [-1, 1].flatMap((side): SolidPart[] => [
          { surface: 'gloss', bone: `wheel${index}`, color: DARK, geometry: across(0.35, 0.6), at: [side * TRACK.x, TRACK.low + TRACK.radius, z] },
          { surface: 'gloss', bone: `wheel${index}`, color: MUSTARD, geometry: across(0.22, 0.72), at: [side * TRACK.x, TRACK.low + TRACK.radius, z] },
          ...[0, 1, 2, 3, 4].map((bolt): SolidPart => ({
            surface: 'gloss',
            bone: `wheel${index}`,
            color: DARK,
            geometry: across(0.032, 0.76, 10),
            at: [
              side * TRACK.x,
              TRACK.low + TRACK.radius + Math.cos((bolt / 5) * Math.PI * 2) * 0.13,
              z + Math.sin((bolt / 5) * Math.PI * 2) * 0.13,
            ],
          })),
        ]),
      ),
      {
        surface: 'gloss',
        bone: 'blade',
        color: MUSTARD,
        geometry: bladeGeometry(),
        at: [0, 0.68, -2.95],
        tint: (color, p) => void (p.y < 0.28 && color.set(METAL)),
      },
      ...solidPair({ surface: 'gloss', bone: 'blade', color: DARK, geometry: new THREE.CapsuleGeometry(0.075, 0.85, 4, 12), at: [0.7, 0.72, -2.35], turn: [Math.PI / 2, 0, 0] }),
      ...solidPair({ surface: 'gloss', bone: 'blade', color: METAL, geometry: new THREE.CapsuleGeometry(0.045, 0.7, 4, 12), at: [0.4, 0.98, -2.35], turn: [Math.PI / 2 - 0.25, 0, 0] }),
      { surface: 'gloss', bone: 'tiller', color: PAINT, geometry: rounded(3.5, 0.18, 0.7, 0.08), at: [0, 0.72, 2.6], turn: [0.12, 0, 0] },
      { surface: 'gloss', bone: 'tiller', color: METAL, geometry: across(0.2, 3.3), at: [0, 0.42, 2.5] },
      { surface: 'soft', bone: 'tiller', color: RUBBER, geometry: rounded(3.5, 0.06, 0.8, 0.03), at: [0, 0.3, 3.15], turn: [0.45, 0, 0] },
      ...solidPair({ surface: 'gloss', bone: 'tiller', color: DARK, geometry: new THREE.CapsuleGeometry(0.07, 0.6, 4, 12), at: [0.6, 0.85, 2.2], turn: [Math.PI / 2 + 0.2, 0, 0] }),
    ],
  }
}
