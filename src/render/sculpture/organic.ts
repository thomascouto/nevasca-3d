import * as THREE from 'three'
import { type Box, meshField } from './mesher'
import type { Shape } from './shapes'
import type { SurfaceName } from './surfaces'

/** Adjusts a vertex colour from its position and normal in the bind pose. */
export type Tint = (color: THREE.Color, position: THREE.Vector3, normal: THREE.Vector3) => void

/** A continuous skin melted together from several shapes. */
export interface OrganicPart {
  surface: SurfaceName
  /** Grid size in metres; smaller is finer. */
  cell: number
  shapes: readonly Shape[]
  tint?: Tint
  /** Extra bumps pushed out of the surface. */
  bumps?: (x: number, y: number, z: number) => number
}

const SKIN_SOFTNESS = 0.05
const COLOR_SOFTNESS = 0.007
const OCCLUSION_STEPS = [0.03, 0.07, 0.13]
const OCCLUSION_STRENGTH = 1.5

const smoothMin = (a: number, b: number, k: number): number => {
  if (k <= 0) return Math.min(a, b)
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - (h * h * k) / 4
}

/** Cheap rejection of volumes too far away to change the distance found so far. */
function isIrrelevant({ centre, reach, blend, cut }: Shape, distance: number, x: number, y: number, z: number) {
  const limit = reach + blend + (cut ? Math.max(0, -distance) : distance)
  if (limit === Infinity) return false
  const dx = x - centre[0]
  const dy = y - centre[1]
  const dz = z - centre[2]
  return limit < 0 || dx * dx + dy * dy + dz * dz > limit * limit
}

function combine(shapes: readonly Shape[], x: number, y: number, z: number): number {
  let distance = Infinity
  for (const shape of shapes) {
    if (isIrrelevant(shape, distance, x, y, z)) continue
    const own = shape.distance(x, y, z)
    distance = shape.cut
      ? -smoothMin(-distance, own, shape.blend)
      : distance === Infinity
        ? own
        : smoothMin(distance, own, shape.blend)
  }
  return distance
}

function boundsOf(shapes: readonly Shape[], margin: number): Box {
  const box: Box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
  for (const { centre, reach, cut } of shapes) {
    if (cut) continue
    for (let axis = 0; axis < 3; axis++) {
      box.min[axis] = Math.min(box.min[axis], centre[axis] - reach - margin)
      box.max[axis] = Math.max(box.max[axis], centre[axis] + reach + margin)
    }
  }
  return box
}

function isNear(shapes: readonly Shape[], distance: number, x: number, y: number, z: number): boolean {
  for (const { centre, reach } of shapes) {
    const limit = reach + distance
    const dx = x - centre[0]
    const dy = y - centre[1]
    const dz = z - centre[2]
    if (dx * dx + dy * dy + dz * dz < limit * limit) return true
  }
  return false
}

/** How open the space around a point is, from 0 (buried) to 1, considering the whole character. */
function openness(all: readonly (readonly Shape[])[], p: THREE.Vector3, n: THREE.Vector3, scale: number): number {
  let blocked = 0
  let weight = 1
  for (const step of OCCLUSION_STEPS) {
    const reach = step * scale
    const x = p.x + n.x * reach
    const y = p.y + n.y * reach
    const z = p.z + n.z * reach
    let nearest = reach
    for (const shapes of all) {
      if (isNear(shapes, nearest, x, y, z)) nearest = Math.min(nearest, combine(shapes, x, y, z))
    }
    blocked += (weight * (reach - Math.max(nearest, 0))) / reach
    weight *= 0.6
  }
  return Math.max(0, 1 - (blocked / 1.96) * OCCLUSION_STRENGTH * 0.6)
}

interface OrganicContext {
  boneIndex: (name: string) => number
  /** Every organic part of the character, used for contact shading. */
  neighbours: readonly OrganicPart[]
  /** Size relative to a human-sized character; stretches the shading radius. */
  scale: number
  detail: number
}

/** Builds a skinned, vertex-coloured geometry from an organic part. */
export function buildOrganic(part: OrganicPart, context: OrganicContext): THREE.BufferGeometry {
  const { shapes, tint, bumps } = part
  const cell = part.cell * context.detail
  const field = bumps
    ? (x: number, y: number, z: number) => combine(shapes, x, y, z) - bumps(x, y, z)
    : (x: number, y: number, z: number) => combine(shapes, x, y, z)
  const { positions, normals, indices } = meshField(field, boundsOf(shapes, 0.05 * context.scale), cell)

  const count = positions.length / 3
  const colors = new Float32Array(count * 3)
  const skinIndices = new Uint16Array(count * 4)
  const skinWeights = new Float32Array(count * 4)
  const palette = shapes.map((shape) => new THREE.Color(shape.color))
  const bones = shapes.map((shape) => context.boneIndex(shape.bone))
  const all = context.neighbours.map((neighbour) => neighbour.shapes)
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  const color = new THREE.Color()
  const gaps = new Float64Array(shapes.length)
  const influence = new Map<number, number>()

  for (let vertex = 0; vertex < count; vertex++) {
    p.fromArray(positions, vertex * 3)
    n.fromArray(normals, vertex * 3)
    let closest = Infinity
    for (let index = 0; index < shapes.length; index++) {
      gaps[index] = Math.abs(shapes[index].distance(p.x, p.y, p.z))
      closest = Math.min(closest, gaps[index])
    }

    color.setRGB(0, 0, 0)
    let colorTotal = 0
    influence.clear()
    for (let index = 0; index < shapes.length; index++) {
      const gap = gaps[index] - closest
      const share = Math.exp(-gap / (COLOR_SOFTNESS * context.scale))
      color.r += palette[index].r * share
      color.g += palette[index].g * share
      color.b += palette[index].b * share
      colorTotal += share
      if (shapes[index].cut) continue
      const pull = Math.exp(-gap / (SKIN_SOFTNESS * context.scale))
      influence.set(bones[index], (influence.get(bones[index]) ?? 0) + pull)
    }
    color.multiplyScalar(1 / colorTotal)
    tint?.(color, p, n)
    color.multiplyScalar(0.42 + 0.58 * openness(all, p, n, context.scale))
    color.toArray(colors, vertex * 3)

    const strongest = [...influence].sort((a, b) => b[1] - a[1]).slice(0, 4)
    const total = strongest.reduce((sum, [, weight]) => sum + weight, 0)
    strongest.forEach(([bone, weight], slot) => {
      skinIndices[vertex * 4 + slot] = bone
      skinWeights[vertex * 4 + slot] = weight / total
    })
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4))
  geometry.setIndex(indices)
  return geometry
}
