import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Triple = readonly [number, number, number]

interface Placement {
  at?: Triple
  turn?: Triple
  scale?: Triple | number
}

/** One coloured primitive, ready to be merged with others. */
export function part(
  shape: THREE.BufferGeometry,
  color: number,
  { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Placement = {},
): THREE.BufferGeometry {
  const geometry = shape.index ? shape.toNonIndexed() : shape
  const size: Triple = typeof scale === 'number' ? [scale, scale, scale] : scale
  geometry.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(...size),
    ),
  )
  const tint = new THREE.Color(color)
  const count = geometry.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let index = 0; index < count; index++) tint.toArray(colors, index * 3)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

/** Merges parts into a single draw call. */
export function sculpt(...parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(parts)
}

export const box = (width: number, height: number, depth: number) =>
  new THREE.BoxGeometry(width, height, depth)

export const cone = (radius: number, height: number, sides = 7) =>
  new THREE.ConeGeometry(radius, height, sides)

export const tube = (top: number, bottom: number, height: number, sides = 7) =>
  new THREE.CylinderGeometry(top, bottom, height, sides)

export const ball = (radius: number, detail = 1) => new THREE.IcosahedronGeometry(radius, detail)

export const PAINT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })

/** Mesh using the shared vertex-coloured material. */
export function painted(geometry: THREE.BufferGeometry): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, PAINT)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
