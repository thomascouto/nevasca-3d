import * as THREE from 'three'
import type { Vec3 } from './shapes'
import type { SurfaceName } from './surfaces'
import type { Tint } from './organic'

/** A machined piece (ski, lens, buckle) that follows one bone rigidly. */
export interface SolidPart {
  surface: SurfaceName
  bone: string
  color: number
  geometry: THREE.BufferGeometry
  at?: Vec3
  turn?: Vec3
  scale?: Vec3 | number
  tint?: Tint
}

/** Places a solid in the bind pose and gives it the attributes shared by every part. */
export function buildSolid(part: SolidPart, boneIndex: (name: string) => number): THREE.BufferGeometry {
  const { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, tint } = part
  const size: Vec3 = typeof scale === 'number' ? [scale, scale, scale] : scale
  const source = part.geometry.clone()
  source.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(...size),
    ),
  )
  const positions = source.getAttribute('position')
  const normals = source.getAttribute('normal')
  const { count } = positions
  const colors = new Float32Array(count * 3)
  const skinIndices = new Uint16Array(count * 4)
  const skinWeights = new Float32Array(count * 4)
  const bone = boneIndex(part.bone)
  const color = new THREE.Color()
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let vertex = 0; vertex < count; vertex++) {
    color.set(part.color)
    tint?.(color, p.fromBufferAttribute(positions, vertex), n.fromBufferAttribute(normals, vertex))
    color.toArray(colors, vertex * 3)
    skinIndices[vertex * 4] = bone
    skinWeights[vertex * 4] = 1
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute('normal', normals)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4))
  geometry.setIndex(source.index ?? Array.from({ length: count }, (_, index) => index))
  return geometry
}

/** The part and its mirror image on the left-side bone. */
export function solidPair(part: SolidPart): SolidPart[] {
  const { at = [0, 0, 0], turn = [0, 0, 0] } = part
  return [
    part,
    {
      ...part,
      bone: part.bone.replace(/R(\d*)$/, 'L$1'),
      at: [-at[0], at[1], at[2]],
      turn: [turn[0], -turn[1], -turn[2]],
    },
  ]
}
