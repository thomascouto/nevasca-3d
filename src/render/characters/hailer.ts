import * as THREE from 'three'
import type { Chaser } from '../../core/chaser'
import { clamp, easeTo } from '../../core/math'
import { Streamer } from '../sculpture/streamer'
import { type Actor, once } from './actor'
import { modelOf } from './library'
import { TAIL_JOINTS, TAIL_LENGTH, TAIL_SEGMENTS, packed } from './sculptures/hailer'

/** Lumpy hand-packed snowball, shared by the hand and the ones in flight. */
export const packedSnowball = once(() => {
  const geometry = new THREE.SphereGeometry(0.3, 40, 28)
  const positions = geometry.getAttribute('position')
  const point = new THREE.Vector3()
  for (let index = 0; index < positions.count; index++) {
    point.fromBufferAttribute(positions, index)
    point.multiplyScalar(1 + packed(point.x * 3, point.y * 3, point.z * 3) * 4)
    positions.setXYZ(index, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
  return { geometry, material: new THREE.MeshStandardMaterial({ color: 0xf3f9ff, roughness: 0.7, emissive: 0x5b8fe0, emissiveIntensity: 0.18 }) }
})

const THROW_SECONDS = 0.42
const SIZE = 1.3

/** Hailer: a snowman built from lost gear, surfing downhill on a stolen trail sign. */
export function createHailer(): Actor<Chaser & { isAiming: boolean }> {
  const character = modelOf('hailer').spawn()
  const { root, joints, rest } = character
  root.scale.setScalar(SIZE)
  const { geometry, material } = packedSnowball()
  const held = new THREE.Mesh(geometry, material)
  held.castShadow = true
  held.position.set(0.16, 0.16, -0.16)
  joints.handR.add(held)
  const flag = new Streamer(TAIL_SEGMENTS, TAIL_LENGTH * SIZE, 2)

  let seconds = 0
  let lean = 0
  let windup = 0
  let sinceThrow = THROW_SECONDS
  let wasAiming = false
  let glee = 0

  const blowFlag = (dt: number) => {
    root.updateWorldMatrix(true, true)
    const centre = joints.belly.localToWorld(new THREE.Vector3(0, 0.3, 0))
    if (dt > 0) flag.step(joints.belly.localToWorld(rest.tail1.clone()), { centre, radius: 0.72 * SIZE }, dt)
    const parentTurn = joints.belly.getWorldQuaternion(new THREE.Quaternion())
    TAIL_JOINTS.forEach((name, index) => {
      const direction = flag.points[index + 1].clone().sub(flag.points[index]).normalize()
      direction.applyQuaternion(parentTurn.clone().invert())
      joints[name].quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), direction)
      parentTurn.multiply(joints[name].quaternion)
    })
  }

  return {
    root,
    dispose: character.dispose,
    animate: ({ phase, drift, isAiming }, dt) => {
      seconds += dt
      const isFed = phase === 'fed'
      if (wasAiming && !isAiming && phase === 'hunting') sinceThrow = 0
      wasAiming = isAiming
      sinceThrow = Math.min(THROW_SECONDS, sinceThrow + dt)
      windup = easeTo(windup, isAiming ? 1 : 0, isAiming ? 9 : 16, dt)
      lean = easeTo(lean, isFed ? 0 : clamp(drift / 9, -1, 1), 5, dt)
      glee = easeTo(glee, isFed ? 1 : 0, 5, dt)

      const swing = Math.sin((sinceThrow / THROW_SECONDS) * Math.PI)
      const ride = Math.sin(seconds * 7)
      const laugh = Math.abs(Math.sin(seconds * 11)) * glee
      const squash = 1 + ride * 0.025 - swing * 0.06 - laugh * 0.07

      joints.board.position.copy(rest.board).setY(rest.board.y + Math.max(0, Math.sin(seconds * 3.1)) * 0.05 * (1 - glee))
      joints.board.rotation.set(0.03 * ride, -0.45 - lean * 0.6, -lean * 0.24, 'YXZ')
      joints.base.rotation.set(0, 0.45 + lean * 0.35, -lean * 0.12, 'YXZ')
      joints.base.scale.set(2 - squash, squash, 2 - squash)
      joints.belly.rotation.set(-0.14 + windup * 0.3 - swing * 0.45, -windup * 0.55 + swing * 0.6, lean * 0.2 + ride * 0.02)
      joints.head.rotation.set(
        -0.02 - windup * 0.1 + swing * 0.12 + glee * 0.05 + laugh * 0.2,
        windup * 0.5 - swing * 0.5 + Math.sin(seconds * 1.3) * 0.12,
        Math.sin(seconds * 3.5) * 0.06 + lean * 0.12 + windup * 0.12,
      )
      joints.jaw.rotation.x = -(windup * 0.1 + swing * 0.32 + glee * 0.12 + laugh * 0.3 + Math.max(0, ride) * 0.05)

      joints.armR.rotation.set(
        windup * 0.5,
        windup * -0.5 + swing * 0.9,
        0.05 + ride * 0.08 + windup * 0.75 + swing * 0.55 + lean * 0.3 + glee * (0.5 + laugh * 0.3),
      )
      joints.foreR.rotation.set(-swing * 0.3, 0, 0.1 + windup * 0.9 - swing * 0.3 + glee * 0.3)
      joints.handR.rotation.set(-swing * 0.4, 0, windup * 0.25)
      joints.armL.rotation.set(-windup * 0.7, windup * -0.3, -0.1 - ride * 0.08 - windup * 0.35 + lean * 0.35 - glee * (0.6 + laugh * 0.3))
      joints.foreL.rotation.set(0, 0, -windup * 0.25 + Math.sin(seconds * 2.6) * 0.1)

      const load = clamp(windup * 1.3, 0, 1)
      held.visible = load > 0.05 && isAiming
      held.scale.setScalar(Math.max(0.01, load))

      const squint = seconds % 3.7 < 0.12 ? 0.1 : 1 - laugh * 0.35
      joints.eyeR.scale.y = squint * (1 - windup * 0.35)
      joints.eyeL.scale.y = squint * (1 + windup * 0.08)
      joints.browR.position.copy(rest.browR).setY(rest.browR.y - windup * 0.05 + glee * 0.06)
      joints.browL.position.copy(rest.browL).setY(rest.browL.y + windup * 0.06 + glee * 0.04)
      blowFlag(dt)
    },
  }
}
