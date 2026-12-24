import * as THREE from 'three'
import type { CharacterSpec } from '../../sculpture/build'
import { ellipsoid, limb, mirrored, pillow } from '../../sculpture/shapes'
import { type SolidPart, solidPair } from '../../sculpture/solids'

const SNOW = 0xeef3ff
const DRIFT = 0x8f93d8
const HOLLOW = 0x54407c
const THROAT = 0x3a1747
const GUMS = 0xa8446f
const TONGUE = 0xe0678a
const ICE = 0xa9e4f2
const PINE = 0x1f6a66
const BARK = 0x6b463c
const ROCK = 0x6d6589

const JOINTS = {
  body: { parent: null, at: [0, 1.4, 1.4] },
  face: { parent: 'body', at: [0, 2.4, 0.3] },
  jaw: { parent: 'face', at: [0, 1.5, -0.5] },
  browR: { parent: 'face', at: [1.05, 3.5, -1.6] },
  browL: { parent: 'face', at: [-1.05, 3.5, -1.6] },
  eyeR: { parent: 'face', at: [0.98, 2.74, -1.42] },
  eyeL: { parent: 'face', at: [-0.98, 2.74, -1.42] },
  crest1: { parent: 'body', at: [0, 3.9, 1.2] },
  crest2: { parent: 'crest1', at: [0, 5, 1.2] },
  crest3: { parent: 'crest2', at: [0, 5.75, 0] },
  shoulderR: { parent: 'body', at: [2.4, 1.6, 1.4] },
  shoulderL: { parent: 'body', at: [-2.4, 1.6, 1.4] },
  waveR: { parent: 'shoulderR', at: [4.3, 1.1, 1.5] },
  waveL: { parent: 'shoulderL', at: [-4.3, 1.1, 1.5] },
} as const

/** Snow clods: broad lumps with a finer grain on top. */
const clods = (x: number, y: number, z: number): number =>
  0.09 * Math.sin(x * 2.3 + 0.6) * Math.sin(y * 2.7 + 1.9) * Math.sin(z * 2.5 + 0.3) +
  0.035 * Math.sin(x * 6.7 + 2) * Math.sin(y * 7.3) * Math.sin(z * 6.1 + 1)

/** Curved icicle, pointing down from its base. */
const icicle = (): THREE.BufferGeometry => {
  const profile = Array.from({ length: 10 }, (_, index) => {
    const t = 1 - index / 9
    return new THREE.Vector2(0.17 * (1 - t) ** 0.75 + 0.004, -t)
  })
  const geometry = new THREE.LatheGeometry(profile, 14)
  const positions = geometry.getAttribute('position')
  for (let index = 0; index < positions.count; index++) {
    const y = positions.getY(index)
    positions.setZ(index, positions.getZ(index) + y * y * 0.14)
  }
  geometry.computeVertexNormals()
  return geometry
}

const teeth = (): SolidPart[] => {
  const white = new THREE.Color(0xffffff)
  const geometry = icicle()
  const upper = [-1.3, -0.92, -0.52, -0.16, 0.2, 0.56, 0.95, 1.32].map((x, index): SolidPart => ({
    surface: 'gloss',
    bone: 'face',
    color: ICE,
    geometry,
    at: [x, 2.06 - x * x * 0.06, -2.02 + x * x * 0.3],
    turn: [0.1, 0, x * 0.1],
    scale: [1.05, [0.7, 1, 0.66, 1.12, 0.84, 1.06, 0.72, 0.82][index], 1.05],
    tint: (color, p) => color.lerp(white, Math.max(0, Math.min(1, (p.y - 1.4) * 1.5))),
  }))
  const lower = [-1.05, -0.62, -0.2, 0.24, 0.66, 1.08].map((x, index): SolidPart => ({
    surface: 'gloss',
    bone: 'jaw',
    color: ICE,
    geometry,
    at: [x, 0.74 + x * x * 0.16, -2.05 + x * x * 0.32],
    turn: [Math.PI - 0.1, 0, x * 0.1],
    scale: [0.95, [0.6, 0.8, 0.54, 0.86, 0.58, 0.7][index], 0.95],
    tint: (color, p) => color.lerp(white, Math.max(0, Math.min(1, (1.35 - p.y) * 1.2))),
  }))
  return [...upper, ...lower]
}

/** Clusters of blue ice breaking through the crest. */
const shards = (): SolidPart[] => {
  const frost = new THREE.Color(0xffffff)
  const crystal = new THREE.CylinderGeometry(0.02, 0.3, 1, 6, 1).translate(0, 0.5, 0).toNonIndexed()
  crystal.computeVertexNormals()
  const clusters: [bone: string, at: [number, number, number], turn: [number, number, number], size: number][] = [
    ['crest1', [0.75, 5, 1.9], [0.55, 0, -0.35], 1.9],
    ['crest1', [-0.6, 4.9, 2], [0.7, 0, 0.4], 1.6],
    ['crest1', [-1.7, 4.5, 1.5], [0.35, 0, 0.65], 1.3],
    ['shoulderR', [2.6, 3.2, 1.8], [0.4, 0, -0.5], 1.7],
    ['shoulderR', [3.1, 3, 2], [0.6, 0, -0.85], 1.2],
    ['shoulderL', [-2.4, 3.1, 2.1], [0.6, 0, 0.35], 1.5],
    ['waveL', [-4.6, 1.9, 1.9], [0.4, 0, 0.6], 1.3],
    ['waveR', [5.3, 1.7, 1.9], [0.35, 0, -0.9], 1],
  ]
  return clusters.map(([bone, at, turn, size]) => ({
    surface: 'gloss',
    bone,
    color: 0x7fcbe8,
    geometry: crystal,
    at,
    turn,
    scale: [size * 0.85, size, size * 0.85],
    tint: (color, p) => color.lerp(frost, Math.min(1, Math.max(0, (p.y - at[1]) / size)) * 0.7),
  }))
}

/** A young pine ripped out on the way down. */
const uprooted = (bone: string, at: [number, number, number], turn: [number, number, number], size: number): SolidPart[] => {
  const tree = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))
  const along = (height: number): [number, number, number] => {
    const { x, y, z } = new THREE.Vector3(0, height * size, 0).applyMatrix4(tree)
    return [at[0] + x, at[1] + y, at[2] + z]
  }
  const frost = new THREE.Color(SNOW)
  return [
    { surface: 'soft', bone, color: BARK, geometry: new THREE.CylinderGeometry(0.07, 0.12, 1.3, 10), at: along(0.35), turn, scale: size },
    ...[0.62, 0.46, 0.3].map((radius, tier): SolidPart => ({
      surface: 'soft',
      bone,
      color: PINE,
      geometry: new THREE.ConeGeometry(radius, 0.95, 20, 5),
      at: along(1.15 + tier * 0.5),
      turn,
      scale: size,
      tint: (color, _, n) => color.lerp(frost, Math.max(0, n.y - 0.35) * 0.9),
    })),
  ]
}

const eye = (): SolidPart[] => {
  const amber = new THREE.Color(0xff9a1f)
  const core = new THREE.Color(0xffef9a)
  return [
    ...solidPair({
      surface: 'glow',
      bone: 'eyeR',
      color: 0xffc22e,
      geometry: new THREE.SphereGeometry(0.44, 28, 20),
      at: [0.98, 2.74, -1.42],
      tint: (color, p) => {
        const radius = Math.hypot(Math.abs(p.x) - 0.93, p.y - 2.68) / 0.44
        color.copy(core).lerp(amber, Math.min(1, radius * 1.15) ** 1.6)
      },
    }),
    ...solidPair({ surface: 'lens', bone: 'eyeR', color: 0x1c0d22, geometry: new THREE.SphereGeometry(0.17, 20, 16), at: [0.9, 2.68, -1.79], scale: [0.62, 1.15, 0.5] }),
    ...solidPair({ surface: 'glow', bone: 'eyeR', color: 0xffffff, geometry: new THREE.SphereGeometry(0.055, 12, 10), at: [1.03, 2.84, -1.82] }),
  ]
}

export const rumblerSculpture = (): CharacterSpec<keyof typeof JOINTS> => {
  const snow = { color: SNOW }
  const drift = new THREE.Color(DRIFT)
  const shading = (color: THREE.Color, p: THREE.Vector3, n: THREE.Vector3) => {
    const isHollow = color.r < 0.4
    if (!isHollow) color.lerp(drift, Math.min(0.9, Math.max(0, 0.35 - n.y) * 0.55 + Math.max(0, 2.6 - p.y) * 0.17))
  }
  return {
    joints: JOINTS,
    scale: 5,
    organic: [
      {
        surface: 'snow',
        cell: 0.13,
        bumps: clods,
        tint: shading,
        shapes: [
          ellipsoid([0, 1.6, 2.2], [3.6, 2.2, 2.2], { ...snow, bone: 'body' }),
          ellipsoid([0, 2.55, 0.35], [2.45, 2.1, 2.05], { ...snow, bone: 'face', blend: 0.9 }),
          ellipsoid([0, 4.3, 1.5], [2.1, 1.7, 1.25], { ...snow, bone: 'crest1', blend: 0.9 }),
          limb([-1.3, 5.1, 1], [0.15, 5.85, 0.95], 0.75, 1, { ...snow, bone: 'crest2', blend: 0.7 }),
          limb([0.15, 5.85, 0.95], [1.4, 5.15, 1], 1, 0.75, { ...snow, bone: 'crest2', blend: 0.5 }),
          limb([-1.4, 5.45, 0.1], [0.15, 6.3, 0], 0.5, 0.68, { ...snow, bone: 'crest2', blend: 0.5 }),
          limb([0.15, 6.3, 0], [1.5, 5.45, 0.1], 0.68, 0.5, { ...snow, bone: 'crest2', blend: 0.4 }),
          limb([-1.45, 5.3, -0.6], [0.1, 5.95, -0.85], 0.36, 0.46, { ...snow, bone: 'crest3', blend: 0.4 }),
          limb([0.1, 5.95, -0.85], [1.5, 5.3, -0.6], 0.46, 0.36, { ...snow, bone: 'crest3', blend: 0.3 }),
          limb([0.1, 5.8, -1], [0.15, 4.95, -1.45], 0.42, 0.1, { ...snow, bone: 'crest3', blend: 0.3 }),
          limb([-0.95, 5.5, -0.8], [-1.05, 4.95, -1.2], 0.38, 0.09, { ...snow, bone: 'crest3', blend: 0.3 }),
          limb([1.1, 5.5, -0.8], [1.25, 5, -1.15], 0.36, 0.09, { ...snow, bone: 'crest3', blend: 0.3 }),
          ...mirrored(
            limb([1.7, 3.5, 1.4], [2.75, 4.45, 0.8], 1.1, 0.68, { ...snow, bone: 'crest1', blend: 0.7 }),
            limb([2.75, 4.45, 0.8], [2.95, 4.05, -0.85], 0.66, 0.12, { ...snow, bone: 'crest2', blend: 0.3 }),
            ellipsoid([2.9, 1.75, 1.4], [1.9, 1.75, 1.7], { ...snow, bone: 'shoulderR', blend: 0.8 }),
            limb([3.3, 2.8, 1.3], [4.05, 3.35, -0.35], 1, 0.14, { ...snow, bone: 'shoulderR', blend: 0.6 }),
            ellipsoid([4.75, 0.95, 1.7], [1.5, 1.25, 1.5], { ...snow, bone: 'waveR', blend: 0.7 }),
            limb([4.9, 1.7, 1.6], [5.6, 2.05, 0.1], 0.75, 0.12, { ...snow, bone: 'waveR', blend: 0.5 }),
            ellipsoid([1.72, 1.95, -1.15], [0.8, 0.62, 0.78], { ...snow, bone: 'face', blend: 0.6 }),
            limb([0.36, 3.02, -1.98], [2, 3.72, -1.4], 0.36, 0.25, { ...snow, bone: 'browR', blend: 0.3 }),
            ellipsoid([0.98, 2.72, -1.8], [0.62, 0.5, 0.6], { bone: 'eyeR', color: HOLLOW, blend: 0.16, cut: true }),
          ),
          ellipsoid([0, 2.32, -1.8], [0.36, 0.22, 0.28], { ...snow, bone: 'face', blend: 0.4 }),
          pillow([0, 1.38, -1.75], [1.7, 0.72, 1.3], 0.55, { bone: 'jaw', color: THROAT, blend: 0.16, cut: true }),
        ],
      },
      {
        surface: 'snow',
        cell: 0.11,
        bumps: clods,
        tint: shading,
        shapes: [
          limb([-1.72, 1, -1.05], [-0.75, 0.55, -2], 0.36, 0.34, { ...snow, bone: 'jaw' }),
          limb([-0.75, 0.55, -2], [0.75, 0.55, -2], 0.34, 0.34, { ...snow, bone: 'jaw', blend: 0.25 }),
          limb([0.75, 0.55, -2], [1.72, 1, -1.05], 0.34, 0.36, { ...snow, bone: 'jaw', blend: 0.25 }),
          ellipsoid([0, 0.45, -1.3], [1.5, 0.42, 1.1], { ...snow, bone: 'jaw', blend: 0.3 }),
        ],
      },
      {
        surface: 'gloss',
        cell: 0.08,
        shapes: [
          ellipsoid([0, 0.93, -1.45], [0.78, 0.2, 0.8], { bone: 'jaw', color: TONGUE }, [0.15, 0, 0]),
          limb([0, 1.13, -1.95], [0, 1.1, -1], 0.05, 0.05, { bone: 'jaw', color: GUMS, blend: 0.1, cut: true }),
        ],
      },
    ],
    solids: [
      ...eye(),
      ...shards(),
      ...teeth(),
      ...uprooted('crest1', [1.55, 4.3, 1.7], [0.15, 0.4, -0.55], 1.1),
      ...uprooted('shoulderL', [-3.4, 2.9, 1.6], [0.2, 0, 0.6], 1.25),
      ...uprooted('waveR', [4.8, 1.7, 1.9], [0.3, 0, -0.5], 0.9),
      ...[
        ['shoulderR', 3.5, 2.95, 1.9, 0.5],
        ['crest1', -1.3, 5, 1.5, 0.42],
        ['waveL', -5.3, 1.6, 1.1, 0.46],
      ].map(([bone, x, y, z, radius]): SolidPart => ({
        surface: 'soft',
        bone: bone as string,
        color: ROCK,
        geometry: new THREE.IcosahedronGeometry(radius as number, 2),
        at: [x as number, y as number, z as number],
        scale: [1.2, 0.85, 1],
        turn: [0.4, 0.8, 0.2],
      })),
      ...[-0.14, 0.14].map((offset): SolidPart => ({
        surface: 'gloss',
        bone: 'shoulderL',
        color: 0xff6a3d,
        geometry: new THREE.CapsuleGeometry(0.09, 2.3, 4, 12),
        at: [-2.6 + offset, 3.9, 1.5],
        turn: [0.25, 0, 0.5 + offset * 2],
        scale: [1, 1, 0.35],
      })),
    ],
  }
}

/** Loose snowball rolling ahead of the wave. */
export const looseSnowballSculpture = (): CharacterSpec<'core'> => ({
  joints: { core: { parent: null, at: [0, 0, 0] } },
  scale: 2.5,
  organic: [
    {
      surface: 'snow',
      cell: 0.11,
      bumps: (x, y, z) => clods(x * 1.5, y * 1.5, z * 1.5),
      tint: (color, _, n) => color.lerp(new THREE.Color(DRIFT), 0.25 + 0.25 * Math.sin(n.x * 4 + n.y * 3)),
      shapes: [
        ellipsoid([0, 0, 0], [0.9, 0.86, 0.88], { bone: 'core', color: SNOW }),
        ellipsoid([0.45, 0.35, 0.3], [0.5, 0.45, 0.5], { bone: 'core', color: SNOW, blend: 0.3 }),
        ellipsoid([-0.4, -0.3, -0.35], [0.52, 0.5, 0.45], { bone: 'core', color: SNOW, blend: 0.3 }),
      ],
    },
  ],
})
