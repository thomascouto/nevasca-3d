import * as THREE from 'three'
import type { CharacterData, JointSpec } from './build'
import { SURFACES } from './surfaces'

export interface Character<Joint extends string> {
  root: THREE.Group
  mesh: THREE.SkinnedMesh
  joints: Record<Joint, THREE.Bone>
  /** Where each joint rests relative to its parent. */
  rest: Record<Joint, THREE.Vector3>
  dispose: () => void
}

/** A finished character. Every instance shares its geometry. */
export class CharacterModel<Joint extends string> {
  readonly geometry = new THREE.BufferGeometry()

  private readonly skeleton: Record<Joint, JointSpec>
  private readonly names: Joint[]
  private readonly materials: THREE.Material[]

  constructor({ joints, attributes, index, groups, surfaces }: CharacterData) {
    this.skeleton = joints as Record<Joint, JointSpec>
    this.names = Object.keys(joints) as Joint[]
    this.materials = surfaces.map((surface) => SURFACES[surface])
    for (const [name, { array, itemSize }] of Object.entries(attributes)) {
      this.geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize))
    }
    this.geometry.setIndex(new THREE.BufferAttribute(index, 1))
    for (const { start, count, materialIndex } of groups) this.geometry.addGroup(start, count, materialIndex)
  }

  spawn(): Character<Joint> {
    const joints = {} as Record<Joint, THREE.Bone>
    const rest = {} as Record<Joint, THREE.Vector3>
    const mesh = new THREE.SkinnedMesh(this.geometry, this.materials)
    for (const name of this.names) joints[name] = new THREE.Bone()
    for (const name of this.names) {
      const { parent, at } = this.skeleton[name]
      const origin = parent ? this.skeleton[parent as Joint].at : [0, 0, 0]
      rest[name] = new THREE.Vector3(at[0] - origin[0], at[1] - origin[1], at[2] - origin[2])
      joints[name].position.copy(rest[name])
      ;(parent ? joints[parent as Joint] : mesh).add(joints[name])
    }
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    const skeleton = new THREE.Skeleton(this.names.map((name) => joints[name]))
    mesh.updateMatrixWorld(true)
    skeleton.calculateInverses()
    mesh.bind(skeleton, new THREE.Matrix4())
    const root = new THREE.Group().add(mesh)
    return { root, mesh, joints, rest, dispose: () => skeleton.dispose() }
  }
}
