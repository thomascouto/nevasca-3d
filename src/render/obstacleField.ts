import * as THREE from 'three'
import { OBSTACLE_KINDS, type Obstacle, type ObstacleKind } from '../core/obstacles'
import { OBSTACLE_MODELS } from './models/obstacles'
import { PAINT } from './sculpt'
import { SLOPE_TILT, heightAt } from './terrain'

const CAPACITY = 900
const FALLEN_TURN = -1.35

/** Draws every static obstacle with one instanced mesh per kind. */
export class ObstacleField {
  readonly group = new THREE.Group()

  private readonly meshes = new Map<ObstacleKind, THREE.InstancedMesh>()
  private shown: readonly Obstacle[] = []
  private readonly pose = new THREE.Object3D()

  constructor() {
    for (const kind of OBSTACLE_KINDS) {
      const mesh = new THREE.InstancedMesh(OBSTACLE_MODELS[kind].build(), PAINT, CAPACITY)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.count = 0
      this.meshes.set(kind, mesh)
      this.group.add(mesh)
    }
  }

  /** Rebuilds the instances when the visible window changes or something was knocked over. */
  sync(visible: readonly Obstacle[], isToppled: (obstacle: Obstacle) => boolean, force: boolean): void {
    if (visible === this.shown && !force) return
    this.shown = visible
    for (const mesh of this.meshes.values()) mesh.count = 0
    for (const obstacle of visible) {
      const mesh = this.meshes.get(obstacle.kind)
      if (!mesh || mesh.count >= CAPACITY) continue
      this.pose.position.set(obstacle.x, heightAt(obstacle.x, obstacle.d), -obstacle.d)
      const flat = OBSTACLE_MODELS[obstacle.kind].onSlope
      const tilt = isToppled(obstacle) ? FALLEN_TURN : flat ? SLOPE_TILT : 0
      this.pose.rotation.set(tilt, flat ? 0 : obstacle.rotation, 0)
      this.pose.scale.setScalar(obstacle.scale)
      this.pose.updateMatrix()
      mesh.setMatrixAt(mesh.count++, this.pose.matrix)
    }
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true
  }
}
