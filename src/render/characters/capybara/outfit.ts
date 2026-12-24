import * as THREE from 'three'
import type { OrganicPart } from '../../sculpture/organic'
import { type Shape, ellipsoid, limb, mirrored, pillow, ring } from '../../sculpture/shapes'
import { type SolidPart, solidPair } from '../../sculpture/solids'
import { TAIL_SEGMENTS, TAIL_SEGMENT_LENGTH } from './joints'

export interface OutfitColors {
  jacket: number
  trim: number
  pants: number
  knit: number
  knitStripe: number
  mittens: number
  boots: number
  pack: number
  lens: number
  skis: number
  skiStripe: number
}

export type Headwear = 'beanie' | 'helmet'

const jacket = ({ jacket: color, trim }: OutfitColors): OrganicPart[] => {
  const torso = { bone: 'chest', color, quilt: { step: 0.115, depth: 0.026 } }
  return [
    {
      surface: 'soft',
      cell: 0.022,
      shapes: [
        ellipsoid([0, 1.24, 0.03], [0.315, 0.29, 0.27], torso),
        ellipsoid([0, 1.0, 0], [0.355, 0.29, 0.325], { ...torso, bone: 'hips', blend: 0.12 }),
        ...mirrored(
          limb([0.25, 1.31, 0.02], [0.46, 1.12, 0], 0.125, 0.105, { bone: 'armUpperR', color, blend: 0.08, quilt: { step: 0.095, depth: 0.02 } }),
          limb([0.46, 1.12, 0], [0.585, 0.98, -0.072], 0.105, 0.088, { bone: 'armLowerR', color, blend: 0.05, quilt: { step: 0.09, depth: 0.017 } }),
        ),
      ],
    },
    {
      surface: 'soft',
      cell: 0.018,
      shapes: [
        ring([0, 0.83, 0.01], 0.3, 0.05, { bone: 'hips', color: trim, depth: 0.94, height: 1.1, ribs: { count: 28, depth: 0.014 } }),
      ],
    },
    {
      surface: 'gloss',
      cell: 0.012,
      shapes: [
        limb([0, 1.36, -0.212], [0, 1.18, -0.262], 0.016, 0.016, { bone: 'chest', color: trim }),
        limb([0, 1.18, -0.262], [0, 0.98, -0.332], 0.016, 0.016, { bone: 'hips', color: trim, blend: 0.02 }),
        limb([0, 0.98, -0.332], [0, 0.86, -0.315], 0.016, 0.016, { bone: 'hips', color: trim, blend: 0.02 }),
        pillow([0, 1.315, -0.245], [0.016, 0.035, 0.012], 0.01, { bone: 'chest', color: 0xf4efe6, blend: 0 }),
        ...mirrored(
          limb([0.15, 1.02, -0.292], [0.245, 0.93, -0.22], 0.013, 0.013, { bone: 'hips', color: trim }),
        ),
      ],
    },
  ]
}

const pants = ({ pants: color }: OutfitColors): OrganicPart => ({
  surface: 'soft',
  cell: 0.022,
  shapes: [
    ellipsoid([0, 0.8, 0.03], [0.315, 0.2, 0.295], { bone: 'hips', color }),
    ...mirrored(
      limb([0.16, 0.78, 0.03], [0.19, 0.53, -0.03], 0.165, 0.125, { bone: 'legUpperR', color, blend: 0.08 }),
      limb([0.19, 0.53, -0.03], [0.19, 0.3, 0.03], 0.125, 0.12, { bone: 'legLowerR', color, blend: 0.06 }),
    ),
  ],
})

const mittens = ({ mittens: color, knitStripe }: OutfitColors): OrganicPart => ({
  surface: 'soft',
  cell: 0.017,
  shapes: mirrored(
    ellipsoid([0.635, 0.905, -0.115], [0.082, 0.1, 0.09], { bone: 'handR', color }, [0.3, 0, 0.55]),
    limb([0.6, 0.93, -0.17], [0.575, 0.875, -0.2], 0.036, 0.032, { bone: 'handR', color, blend: 0.03 }),
    ring([0.597, 0.968, -0.08], 0.062, 0.032, { bone: 'handR', color: knitStripe, blend: 0.012, height: 1.1 }, [0.35, 0, 0.72]),
  ),
})

const boots = ({ boots: color, trim }: OutfitColors): OrganicPart => ({
  surface: 'gloss',
  cell: 0.018,
  shapes: mirrored(
    limb([0.19, 0.39, 0.02], [0.19, 0.26, 0.045], 0.125, 0.112, { bone: 'legLowerR', color }),
    ellipsoid([0.19, 0.19, 0.055], [0.108, 0.11, 0.115], { bone: 'footR', color, blend: 0.08 }),
    pillow([0.19, 0.145, -0.02], [0.105, 0.085, 0.19], 0.075, { bone: 'footR', color, blend: 0.07 }),
    pillow([0.19, 0.085, -0.01], [0.108, 0.026, 0.2], 0.02, { bone: 'footR', color: trim, blend: 0.008 }),
    ring([0.19, 0.41, 0.018], 0.106, 0.028, { bone: 'legLowerR', color: trim, blend: 0.01 }),
    pillow([0.19, 0.32, -0.09], [0.08, 0.014, 0.02], 0.01, { bone: 'legLowerR', color: 0xd8dbe6, blend: 0.004 }),
    pillow([0.19, 0.215, -0.1], [0.085, 0.014, 0.018], 0.01, { bone: 'footR', color: 0xd8dbe6, blend: 0.004 }),
  ),
})

const HEADWEAR: Record<Headwear, (colors: OutfitColors) => OrganicPart[]> = {
  beanie: ({ knit, knitStripe }) => [
    {
      surface: 'soft',
      cell: 0.019,
      shapes: [
        ellipsoid([0, 1.85, 0.05], [0.246, 0.215, 0.25], { bone: 'head', color: knit, ribs: { count: 20, depth: 0.018 } }, [0.12, 0, 0]),
        pillow([0, 1.67, 0.05], [0.4, 0.16, 0.4], 0.02, { bone: 'head', color: knit, blend: 0.01, cut: true }, [0.12, 0, 0]),
        ring([0, 1.86, 0.048], 0.232, 0.042, { bone: 'head', color: knitStripe, blend: 0.008, height: 1.35, ribs: { count: 24, depth: 0.017 } }, [0.12, 0, 0]),
      ],
    },
    {
      surface: 'soft',
      cell: 0.016,
      shapes: [ellipsoid([0, 2.1, 0.065], [0.085, 0.082, 0.085], { bone: 'pompom', color: knitStripe })],
      bumps: (x, y, z) => 0.013 * Math.sin(x * 75 + 1) * Math.sin(y * 71) * Math.sin(z * 78 + 2),
    },
  ],
  helmet: ({ knit, knitStripe }) => [
    {
      surface: 'gloss',
      cell: 0.013,
      shapes: [
        ellipsoid([0, 1.84, 0.05], [0.285, 0.25, 0.3], { bone: 'head', color: knit }, [0.1, 0, 0]),
        ...mirrored(
          ellipsoid([0.255, 1.7, 0.07], [0.05, 0.12, 0.1], { bone: 'head', color: knit, blend: 0.05 }),
        ),
        pillow([0, 1.6, -0.06], [0.24, 0.22, 0.42], 0.06, { bone: 'head', color: 0x2a2038, blend: 0.03, cut: true }),
      ],
      tint: (color, p, n) => {
        const across = Math.abs(p.x)
        if (n.y > 0.1 && across > 0.035 && across < 0.085) color.set(knitStripe)
      },
    },
  ],
}

const scarf = ({ knit, knitStripe }: OutfitColors): OrganicPart[] => {
  const stripe = new THREE.Color(knitStripe)
  const tail = (letter: 'A' | 'B', x: number, z: number): Shape[] =>
    Array.from({ length: TAIL_SEGMENTS }, (_, index) =>
      pillow(
        [x, 1.38 - TAIL_SEGMENT_LENGTH * (index + 0.5), z],
        [0.062 + index * 0.004, TAIL_SEGMENT_LENGTH * 0.6, 0.02],
        0.018,
        { bone: `tail${letter}${index + 1}`, color: knit, blend: 0.03 },
      ),
    )
  const fringe = (letter: 'A' | 'B', x: number, z: number): Shape[] =>
    [-0.052, -0.018, 0.018, 0.052].map((offset) =>
      limb([x + offset, 0.79, z], [x + offset, 0.725, z], 0.012, 0.009, {
        bone: `tail${letter}4`,
        color: knitStripe,
        blend: 0.006,
      }),
    )
  const knitted = { bone: 'chest', color: knit, ribs: { count: 22, depth: 0.015 } }
  return [
    {
      surface: 'soft',
      cell: 0.02,
      shapes: [
        ring([0, 1.44, 0.01], 0.2, 0.066, { ...knitted, height: 0.95 }, [0.12, 0, 0.05]),
        ring([0, 1.395, 0], 0.225, 0.064, { ...knitted, blend: 0.012, height: 0.9 }, [0.2, 0, -0.07]),
        ellipsoid([0.14, 1.4, 0.23], [0.075, 0.07, 0.055], { ...knitted, ribs: undefined, blend: 0.02 }),
      ],
    },
    {
      surface: 'soft',
      cell: 0.016,
      shapes: [...tail('A', 0.1, 0.27), ...fringe('A', 0.1, 0.27)],
      tint: (color, p) => void (Math.abs(p.y - 0.86) < 0.022 || Math.abs(p.y - 0.945) < 0.022 ? color.copy(stripe) : color),
    },
    {
      surface: 'soft',
      cell: 0.016,
      shapes: [...tail('B', 0.2, 0.24), ...fringe('B', 0.2, 0.24)],
      tint: (color, p) => void (Math.abs(p.y - 0.86) < 0.022 || Math.abs(p.y - 0.945) < 0.022 ? color.copy(stripe) : color),
    },
  ]
}

const backpack = ({ pack, trim, knitStripe }: OutfitColors): OrganicPart[] => [
  {
    surface: 'soft',
    cell: 0.02,
    shapes: [
      pillow([-0.03, 1.09, 0.345], [0.185, 0.2, 0.105], 0.085, { bone: 'chest', color: pack }),
      pillow([-0.03, 1.2, 0.36], [0.19, 0.095, 0.112], 0.07, { bone: 'chest', color: trim, blend: 0.01 }, [0.12, 0, 0]),
      pillow([-0.03, 1.0, 0.44], [0.115, 0.085, 0.045], 0.036, { bone: 'chest', color: pack, blend: 0.015 }),
      limb([-0.24, 0.875, 0.34], [0.18, 0.875, 0.34], 0.07, 0.07, { bone: 'chest', color: knitStripe, blend: 0.008 }),
      ...[-0.13, 0.07].map((x) =>
        ring([x, 0.875, 0.34], 0.071, 0.012, { bone: 'chest', color: pack, blend: 0.004 }, [0, 0, Math.PI / 2]),
      ),
    ],
  },
  {
    surface: 'soft',
    cell: 0.016,
    shapes: mirrored(
      limb([0.17, 1.5, 0.12], [0.19, 1.47, -0.12], 0.026, 0.026, { bone: 'chest', color: pack }),
      limb([0.19, 1.47, -0.12], [0.215, 1.27, -0.235], 0.026, 0.026, { bone: 'chest', color: pack, blend: 0.03 }),
      limb([0.215, 1.27, -0.235], [0.3, 1.08, -0.13], 0.024, 0.022, { bone: 'chest', color: pack, blend: 0.03 }),
    ),
  },
]

/** Curved visor lens cut from a sphere, plus its frame and strap. */
const goggles = ({ lens, trim, pack }: OutfitColors): SolidPart[] => {
  const width = 1.75
  const top = 1.32
  const height = 0.46
  const radius = 0.335
  const at = [0, 1.76, 0.02] as const
  const scale = [0.86, 1, 0.92] as const
  const visor = new THREE.SphereGeometry(radius, 36, 12, Math.PI * 1.5 - width / 2, width, top, height)
  const outline = new THREE.CatmullRomCurve3(
    Array.from({ length: 40 }, (_, index) => {
      const angle = (index / 40) * Math.PI * 2
      const squash = (value: number) => Math.sign(value) * Math.abs(value) ** 0.45
      const phi = Math.PI * 1.5 + (squash(Math.cos(angle)) * width) / 2
      const theta = top + height / 2 + (squash(Math.sin(angle)) * height) / 2
      return new THREE.Vector3(
        -radius * Math.cos(phi) * Math.sin(theta),
        radius * Math.cos(theta),
        radius * Math.sin(phi) * Math.sin(theta),
      )
    }),
    true,
  )
  const glare = new THREE.Color(0xffd98a)
  const base = { bone: 'goggles', at, scale }
  return [
    {
      ...base,
      surface: 'lens',
      color: lens,
      geometry: visor,
      tint: (color, p) => color.lerp(glare, Math.min(1, Math.max(0, (p.y - 1.7) * 6))),
    },
    { ...base, surface: 'gloss', color: trim, geometry: new THREE.TubeGeometry(outline, 90, 0.026, 10, true) },
    {
      ...base,
      surface: 'soft',
      color: pack,
      geometry: new THREE.TorusGeometry(radius * 0.99, 0.024, 8, 40, Math.PI * 1.32),
      turn: [Math.PI / 2, 0, -Math.PI * 0.16],
      scale: [0.86, 0.94, 1.7],
      at: [0, 1.775, 0.02],
    },
  ]
}

/** Dresses a capybara. */
export function capybaraOutfit(colors: OutfitColors, headwear: Headwear, hasPack: boolean) {
  const organic: OrganicPart[] = [
    ...jacket(colors),
    pants(colors),
    mittens(colors),
    boots(colors),
    ...HEADWEAR[headwear](colors),
    ...scarf(colors),
    ...(hasPack ? backpack(colors) : []),
  ]
  return { organic, solids: goggles(colors) }
}

const SKI_LENGTH = 1.95
const SKI_FRONT = -1.18

/** Shaped ski: wide shovel, narrow waist, rounded curling tip. */
function skiGeometry(): THREE.BufferGeometry {
  const rows = 110
  const across = [-1, -0.92, 0.92, 1]
  const positions: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= rows; row++) {
    const t = row / rows
    const z = SKI_FRONT + t * SKI_LENGTH
    const waist = 0.066 + 0.024 * (2 * t - 1) ** 2
    const nose = Math.sqrt(Math.min(1, t / 0.075))
    const heel = Math.sqrt(Math.min(1, (1 - t) / 0.03))
    const half = Math.max(0.002, waist * nose * heel)
    const curl = 0.2 * Math.max(0, (0.2 - t) / 0.2) ** 2 + 0.04 * Math.max(0, (t - 0.94) / 0.06) ** 2
    for (const layer of [0, 1]) {
      for (const side of across) {
        const edge = Math.abs(side) === 1
        const y = curl + (layer ? 0.045 - (edge ? 0.01 : 0) : 0.008 + (edge ? 0.006 : 0))
        positions.push(side * half, y, z)
      }
    }
  }
  const loop = [0, 1, 2, 3, 7, 6, 5, 4]
  for (let row = 0; row < rows; row++) {
    for (let edge = 0; edge < loop.length; edge++) {
      const a = row * 8 + loop[edge]
      const b = row * 8 + loop[(edge + 1) % loop.length]
      indices.push(a, b, b + 8, a, b + 8, a + 8)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Skis, bindings and poles. */
export function capybaraGear({ skis, skiStripe, trim, boots }: OutfitColors): SolidPart[] {
  const stripe = new THREE.Color(skiStripe)
  const accent = new THREE.Color(trim)
  const base = new THREE.Color(0x2a2038)
  const pole = { bone: 'handR', surface: 'gloss' } as const
  const poleTurn = [0.95, 0, 0] as const
  const grip = new THREE.Vector3(0.628, 0.92, -0.13)
  const shaft = new THREE.Vector3(0, -Math.cos(poleTurn[0]), -Math.sin(poleTurn[0])).multiplyScalar(-1)
  const along = (distance: number): [number, number, number] => [
    grip.x,
    grip.y - Math.abs(shaft.y) * distance,
    grip.z + Math.abs(shaft.z) * distance,
  ]
  const lean = [-poleTurn[0], 0, 0] as const
  return [
    ...solidPair({
      surface: 'gloss',
      bone: 'footR',
      color: skis,
      geometry: skiGeometry(),
      at: [0.19, 0, 0.12],
      tint: (color, p, n) => {
        if (n.y < -0.3) color.copy(base)
        else if (p.z < -0.72 && p.z > -0.86) color.copy(accent)
        else if (p.z < -0.5 || p.z > 0.62) color.copy(stripe)
      },
    }),
    ...solidPair({ surface: 'gloss', bone: 'footR', color: boots, geometry: new THREE.CapsuleGeometry(0.055, 0.07, 4, 12), at: [0.19, 0.065, -0.23], turn: [0, 0, Math.PI / 2], scale: [0.7, 1, 1] }),
    ...solidPair({ surface: 'gloss', bone: 'footR', color: boots, geometry: new THREE.CapsuleGeometry(0.055, 0.07, 4, 12), at: [0.19, 0.075, 0.23], turn: [0, 0, Math.PI / 2], scale: [0.9, 1, 1] }),
    ...solidPair({ ...pole, color: 0xe9ecf5, geometry: new THREE.CylinderGeometry(0.0115, 0.0085, 0.92, 10), at: along(0.5), turn: lean }),
    ...solidPair({ ...pole, color: trim, geometry: new THREE.CylinderGeometry(0.0125, 0.0125, 0.16, 10), at: along(0.45), turn: lean }),
    ...solidPair({ ...pole, color: 0x2a2038, geometry: new THREE.CapsuleGeometry(0.021, 0.2, 4, 10), at: along(-0.05), turn: lean }),
    ...solidPair({ ...pole, color: skis, geometry: new THREE.ConeGeometry(0.06, 0.03, 18), at: along(0.88), turn: lean }),
  ]
}
