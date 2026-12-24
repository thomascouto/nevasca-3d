import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { type OrganicPart, buildOrganic } from './organic'
import type { Vec3 } from './shapes'
import { type SolidPart, buildSolid } from './solids'
import type { SurfaceName } from './surfaces'

/** Joint position in the bind pose, in character space. */
export interface JointSpec {
  parent: string | null
  at: Vec3
}

export interface CharacterSpec<Joint extends string> {
  joints: Record<Joint, JointSpec>
  organic: readonly OrganicPart[]
  solids?: readonly SolidPart[]
  /** Size relative to a person; scales blending and shading distances. */
  scale?: number
  /** Multiplies every grid size: above 1 is coarser. */
  detail?: number
}

/** Plain vertex data of a finished character, cheap to hand over between threads. */
export interface CharacterData {
  joints: Record<string, JointSpec>
  attributes: Record<string, { array: Float32Array | Uint16Array; itemSize: number }>
  index: Uint16Array | Uint32Array
  groups: { start: number; count: number; materialIndex: number }[]
  /** Surface used by each material index. */
  surfaces: SurfaceName[]
}

/** Sculpts a character. Slow, and free of materials and DOM so it can run in a worker. */
export function buildCharacter<Joint extends string>(spec: CharacterSpec<Joint>): CharacterData {
  const names = Object.keys(spec.joints)
  const boneIndex = (name: string): number => {
    const index = names.indexOf(name)
    if (index < 0) throw new Error(`Unknown joint "${name}"`)
    return index
  }
  const { organic, solids = [], scale = 1, detail = 1 } = spec
  const bySurface = new Map<SurfaceName, THREE.BufferGeometry[]>()
  const add = (surface: SurfaceName, geometry: THREE.BufferGeometry) =>
    bySurface.set(surface, [...(bySurface.get(surface) ?? []), geometry])
  for (const part of organic) {
    add(part.surface, buildOrganic(part, { boneIndex, neighbours: organic, scale, detail }))
  }
  for (const part of solids) add(part.surface, buildSolid(part, boneIndex))

  const merged = mergeGeometries(
    [...bySurface.values()].map((geometries) => mergeGeometries(geometries)),
    true,
  )
  return {
    joints: spec.joints,
    attributes: Object.fromEntries(
      Object.entries(merged.attributes).map(([name, { array, itemSize }]) => [
        name,
        { array: array as Float32Array | Uint16Array, itemSize },
      ]),
    ),
    index: merged.getIndex()?.array as Uint16Array | Uint32Array,
    groups: merged.groups.map(({ start, count, materialIndex = 0 }) => ({ start, count, materialIndex })),
    surfaces: [...bySurface.keys()],
  }
}

/** Buffers that can change threads without being copied. */
export const buffersOf = ({ attributes, index }: CharacterData): ArrayBuffer[] =>
  [...Object.values(attributes).map(({ array }) => array), index].map(({ buffer }) => buffer as ArrayBuffer)
