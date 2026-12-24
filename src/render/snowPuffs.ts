import * as THREE from 'three'
import { between, createRandom } from '../core/random'
import { PALETTE } from './palette'
import { ball } from './sculpt'

const CAPACITY = 420
const GRAVITY = 7

interface Puff {
  position: THREE.Vector3
  velocity: THREE.Vector3
  life: number
  span: number
  size: number
}

/** Pool of tumbling snow clumps for sprays, landings and the avalanche's wake. */
export class SnowPuffs {
  readonly mesh = new THREE.InstancedMesh(
    ball(0.12, 0),
    new THREE.MeshLambertMaterial({ color: PALETTE.white, flatShading: true }),
    CAPACITY,
  )

  private readonly puffs: Puff[] = []
  private readonly random = createRandom(77)
  private readonly pose = new THREE.Object3D()

  constructor() {
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }

  burst(origin: THREE.Vector3, count: number, power: number, spread: number, size = 1): void {
    const swing = () => between(this.random, -1, 1)
    for (let index = 0; index < count && this.puffs.length < CAPACITY; index++) {
      const span = between(this.random, 0.35, 0.95)
      this.puffs.push({
        position: origin.clone().add(new THREE.Vector3(swing() * spread, 0.1, swing() * spread)),
        velocity: new THREE.Vector3(swing() * power, between(this.random, 0.4, 1) * power, swing() * power),
        life: span,
        span,
        size: size * between(this.random, 0.6, 1.5),
      })
    }
  }

  update(dt: number): void {
    let kept = 0
    for (const puff of this.puffs) {
      puff.life -= dt
      if (puff.life <= 0) continue
      puff.velocity.y -= GRAVITY * dt
      puff.position.addScaledVector(puff.velocity, dt)
      this.puffs[kept] = puff
      this.pose.position.copy(puff.position)
      this.pose.rotation.set(puff.life * 6, puff.life * 4, 0)
      this.pose.scale.setScalar((puff.size * puff.life) / puff.span)
      this.pose.updateMatrix()
      this.mesh.setMatrixAt(kept++, this.pose.matrix)
    }
    this.puffs.length = kept
    this.mesh.count = kept
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
