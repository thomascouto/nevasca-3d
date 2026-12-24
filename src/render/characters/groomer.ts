import * as THREE from 'three'
import type { Mover } from '../../core/movers'
import { SURFACES } from '../sculpture/surfaces'
import { type Actor, once } from './actor'
import { modelOf } from './library'
import { spawnPenguin } from './penguin'
import { METAL, TRACK, TRACK_LENGTH, WHEELS, onTrack, rounded } from './sculptures/groomer'

const CLEATS = 30

const cleatGeometry = once(() => rounded(TRACK.width + 0.08, 0.075, 0.1, 0.03))

const cleatMaterial = once(() => {
  const material = (SURFACES.gloss as THREE.MeshPhysicalMaterial).clone()
  material.vertexColors = false
  material.color.set(METAL)
  return material
})

/** Snow groomer crawling uphill, tracks turning, with a penguin at the wheel. */
export function createGroomer(): Actor<Mover> {
  const character = modelOf('groomer').spawn()
  const { joints } = character
  const driver = spawnPenguin('beanie')
  driver.root.position.set(-0.3, 1.52, -0.05)
  driver.root.scale.setScalar(1.05)
  const cleats = new THREE.InstancedMesh(cleatGeometry(), cleatMaterial(), CLEATS * 2)
  cleats.castShadow = true
  cleats.frustumCulled = false
  character.root.add(driver.root, cleats)
  const pose = new THREE.Object3D()

  return {
    root: character.root,
    dispose: () => {
      character.dispose()
      driver.dispose()
      cleats.dispose()
    },
    animate: ({ age, speed }) => {
      const travelled = age * speed
      for (let index = 0; index < CLEATS * 2; index++) {
        const side = index < CLEATS ? 1 : -1
        const { y, z, angle } = onTrack((index % CLEATS) * (TRACK_LENGTH / CLEATS) + travelled)
        pose.position.set(side * TRACK.x, y, z)
        pose.rotation.set(angle, 0, 0)
        pose.updateMatrix()
        cleats.setMatrixAt(index, pose.matrix)
      }
      cleats.instanceMatrix.needsUpdate = true
      WHEELS.forEach((_, index) => (joints[`wheel${index}`].rotation.x = -travelled / TRACK.radius))
      joints.chassis.rotation.set(Math.sin(age * 2.1) * 0.012, 0, Math.sin(age * 23) * 0.003)
      joints.blade.rotation.x = Math.sin(age * 0.9) * 0.06
      joints.beacon.scale.setScalar(1 + Math.max(0, Math.sin(age * 7)) * 0.12)
      driver.joints.head.rotation.set(0, Math.sin(age * 0.8) * 0.5, Math.sin(age * 1.7) * 0.08)
      driver.joints.flipperR.rotation.set(1.2, 0, 0.2 + Math.sin(age * 3) * 0.12)
      driver.joints.flipperL.rotation.set(1.2, 0, -0.2 + Math.sin(age * 3) * 0.12)
    },
  }
}
